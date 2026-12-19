#!/usr/bin/env python3
"""Decrypts a browser's ECH traffic from a pcap and its SSLKEYLOGFILE, then exports HTTP/2 and HTTP/3.

With Encrypted Client Hello, BoringSSL (Chrome) logs each connection's secrets under the random of the
hidden inner ClientHello (tls13_client.cc copies it over client_random once ECH is accepted), and it
writes no ECH_SECRET line. Wireshark looks secrets up by the random it can see, the outer one, so it
can't decrypt those connections. This tool pairs each such connection with its secrets by trial
decryption and writes a key log with the secrets also filed under the outer random.

  ech_rekey.py rekey  CAPTURE.pcap KEYLOG [-o REKEYED.log]
  ech_rekey.py export CAPTURE.pcap KEYLOG [-o requests.json] [--bodies DIR] [--host SUBSTRING]

rekey writes the key log (default: KEYLOG with .rekeyed.log), and says which connections it paired.
export rekeys, then writes one record per HTTP/2 or HTTP/3 request: method, authority, path, status,
headers both ways, and the request and response bodies (response bodies decompressed when the
encoding is gzip, deflate, or br/zstd with their Python modules installed). --bodies also writes each
body to a file. Needs tshark 4.x on PATH. The capture must be libpcap (tcpdump -w); convert pcapng
with `editcap -F pcap`.
"""
import argparse
import base64
import json
import os
import struct
import subprocess
import sys
import tempfile
import zlib
from collections import defaultdict

SECRET_LABELS = ("CLIENT_HANDSHAKE_TRAFFIC_SECRET", "SERVER_HANDSHAKE_TRAFFIC_SECRET",
                 "CLIENT_TRAFFIC_SECRET_0", "SERVER_TRAFFIC_SECRET_0", "EXPORTER_SECRET",
                 "CLIENT_EARLY_TRAFFIC_SECRET")
PACKETS_PER_TRIAL = 400


def tshark(*args, check=True):
    r = subprocess.run(["tshark", *args], capture_output=True, text=True)
    if check and r.returncode not in (0, 2):  # 2: some packets malformed, output still valid
        sys.exit(f"tshark failed: {r.stderr.strip()[:500]}")
    return r.stdout


def read_keylog(path):
    by = defaultdict(list)
    for line in open(path):
        parts = line.split()
        if len(parts) == 3 and parts[0] in SECRET_LABELS:
            by[parts[1].lower()].append((parts[0], parts[2]))
    return by


# --- pcap splitting: the first packets of chosen connections, without a tshark pass each ---------

def _five_tuple(linktype, data):
    """(proto, (addr, port), (addr, port)) of an IPv4/IPv6 TCP or UDP packet, else None."""
    if linktype == 1:  # Ethernet
        off, ethertype = 14, struct.unpack("!H", data[12:14])[0]
        while ethertype == 0x8100 and len(data) >= off + 4:  # VLAN
            ethertype = struct.unpack("!H", data[off + 2:off + 4])[0]; off += 4
    elif linktype in (101, 12, 14):  # raw IP
        off, ethertype = 0, None
    elif linktype == 113:  # Linux cooked v1
        off, ethertype = 16, struct.unpack("!H", data[14:16])[0]
    elif linktype == 276:  # Linux cooked v2
        off, ethertype = 20, struct.unpack("!H", data[0:2])[0]
    else:
        return None
    if len(data) <= off:
        return None
    version = data[off] >> 4
    if version == 4 and ethertype in (None, 0x0800):
        ihl = (data[off] & 0x0F) * 4
        proto, src, dst = data[off + 9], data[off + 12:off + 16], data[off + 16:off + 20]
        l4 = off + ihl
    elif version == 6 and ethertype in (None, 0x86DD):
        proto, src, dst = data[off + 6], data[off + 8:off + 24], data[off + 24:off + 40]
        l4 = off + 40  # extension headers are rare on this traffic; ignored
    else:
        return None
    if proto not in (6, 17) or len(data) < l4 + 4:
        return None
    sport, dport = struct.unpack("!HH", data[l4:l4 + 4])
    return ("tcp" if proto == 6 else "udp", (src, sport), (dst, dport))


def split_connections(pcap, wanted, outdir, limit=PACKETS_PER_TRIAL):
    """Writes the first `limit` packets of each wanted connection (a key from conn_key) to
    outdir/<n>.pcap. Returns {key: path}."""
    with open(pcap, "rb") as f:
        head = f.read(24)
        magic = head[:4]
        if magic in (b"\xd4\xc3\xb2\xa1", b"\x4d\x3c\xb2\xa1"):
            endian = "<"
        elif magic in (b"\xa1\xb2\xc3\xd4", b"\xa1\xb2\x3c\x4d"):
            endian = ">"
        else:
            sys.exit(f"{pcap} is not a libpcap file (pcapng? convert with: editcap -F pcap in out)")
        linktype = struct.unpack(endian + "I", head[20:24])[0]
        files, counts, paths = {}, defaultdict(int), {}
        for i, key in enumerate(wanted):
            paths[key] = os.path.join(outdir, f"{i}.pcap")
            files[key] = open(paths[key], "wb")
            files[key].write(head)
        while True:
            rec = f.read(16)
            if len(rec) < 16:
                break
            incl = struct.unpack(endian + "I", rec[8:12])[0]
            data = f.read(incl)
            t = _five_tuple(linktype, data)
            if not t:
                continue
            key = (t[0],) + tuple(sorted([t[1], t[2]]))
            if key in files and counts[key] < limit:
                files[key].write(rec + data)
                counts[key] += 1
        for fh in files.values():
            fh.close()
    return paths


def conn_key(proto, src, sport, dst, dport):
    import ipaddress
    a = (ipaddress.ip_address(src).packed, int(sport))
    b = (ipaddress.ip_address(dst).packed, int(dport))
    return (proto,) + tuple(sorted([a, b]))


# --- rekeying -------------------------------------------------------------------------------------

def client_hellos(pcap):
    """Each connection's first ClientHello: frame, transport, key, random, SNI, ECH config id."""
    out = tshark("-r", pcap, "-Y", "tls.handshake.type == 1", "-T", "fields", "-E", "separator=\t",
                 "-e", "frame.number", "-e", "ip.src", "-e", "ipv6.src", "-e", "ip.dst", "-e", "ipv6.dst",
                 "-e", "tcp.srcport", "-e", "tcp.dstport", "-e", "udp.srcport", "-e", "udp.dstport",
                 "-e", "tls.handshake.random", "-e", "tls.handshake.extensions_server_name",
                 "-e", "tls.ech.config_id", "-e", "tls.ech.client_hello_type")
    seen, hellos = set(), []
    for line in out.splitlines():
        f = (line.split("\t") + [""] * 13)[:13]
        frame, s4, s6, d4, d6, tsp, tdp, usp, udp_, rnd, sni, cfg, cht = f
        if not rnd:
            continue
        proto = "tcp" if tsp else "udp"
        src, dst = (s4 or s6).split(",")[0], (d4 or d6).split(",")[0]
        sport, dport = (tsp, tdp) if tsp else (usp, udp_)
        key = conn_key(proto, src, sport.split(",")[0], dst, dport.split(",")[0])
        rnd = rnd.replace(":", "").lower().split(",")[0]
        if key in seen:
            continue
        seen.add(key)
        hellos.append({"frame": int(frame), "proto": proto, "key": key, "random": rnd, "sni": sni.split(",")[0],
                       "ech_config": cfg.split(",")[0] or None, "server": f"{dst}:{dport.split(',')[0]}"})
    return hellos


def decrypts(conn_pcap, outer_random, secrets, keyfile):
    with open(keyfile, "w") as k:
        k.writelines(f"{label} {outer_random} {secret}\n" for label, secret in secrets)
    # EncryptedExtensions (type 8) only appears once the handshake secrets work.
    out = tshark("-r", conn_pcap, "-o", f"tls.keylog_file:{keyfile}", "-Y", "tls.handshake.type == 8",
                 "-T", "fields", "-e", "frame.number", check=False)
    return bool(out.strip())


def rekey(pcap, keylog, out_path, log=print):
    keys = read_keylog(keylog)
    hellos = client_hellos(pcap)
    visible = {h["random"] for h in hellos}
    # A connection is decryptable once its handshake secret is filed under its visible random. With
    # 0-RTT, BoringSSL logs CLIENT_EARLY_TRAFFIC_SECRET under the outer random before it knows whether
    # ECH is accepted, so a line under that random alone doesn't make the connection decryptable.
    has_handshake = lambda r: any(l == "CLIENT_HANDSHAKE_TRAFFIC_SECRET" for l, _ in keys.get(r, ()))  # noqa: E731
    todo = [h for h in hellos if not has_handshake(h["random"])]
    order = list(keys)  # the key log's order is roughly connection order
    pool = [r for r in order if r not in visible and has_handshake(r)]
    log(f"{len(hellos)} connections, {len(hellos) - len(todo)} already decryptable, "
        f"{len(todo)} to pair, {len(pool)} unmatched key-log entries")
    paired = {}
    if todo and pool:
        with tempfile.TemporaryDirectory() as tmp:
            paths = split_connections(pcap, [h["key"] for h in todo], tmp)
            keyfile = os.path.join(tmp, "try.log")
            for n, h in enumerate(sorted(todo, key=lambda h: h["frame"])):
                # Nearest candidates first: the n-th unpaired connection likely has the n-th spare entry.
                guess = sorted(range(len(pool)), key=lambda i: abs(i - n * len(pool) / max(len(todo), 1)))
                hit = next((pool[i] for i in guess if decrypts(paths[h["key"]], h["random"], keys[pool[i]], keyfile)), None)
                where = f"{h['proto'].upper()} to {h['server']} (SNI {h['sni'] or '-'}, ECH config {h['ech_config']})"
                if hit:
                    paired[h["random"]] = hit
                    pool.remove(hit)
                    log(f"  paired {where}")
                else:
                    log(f"  no secrets for {where}")
    with open(out_path, "w") as f:
        f.write(open(keylog).read().rstrip("\n") + "\n")
        for outer, inner in paired.items():
            f.writelines(f"{label} {outer} {secret}\n" for label, secret in keys[inner])
    log(f"wrote {out_path}: {len(paired)} connections re-filed")
    return out_path


# --- export ---------------------------------------------------------------------------------------

def _as_list(v):
    return v if isinstance(v, list) else [] if v is None else [v]


def _hexbytes(s):
    return bytes.fromhex(s.replace(":", "")) if s else b""


def _headers(frame, proto):
    out = []
    if proto == "h3":
        for h in _as_list(frame.get("http3.headers.header")):
            name, value = h.get("http3.header.header.name") or h.get("http3.headers.header.name"), h.get("http3.headers.header.value")
            if name is not None:
                out.append((_as_list(name)[0], _as_list(value)[0] if value is not None else ""))
    else:
        for h in _as_list(frame.get("http2.header")):
            name, value = h.get("http2.header.name"), h.get("http2.header.value")
            if name is not None:
                out.append((_as_list(name)[0], _as_list(value)[0] if value is not None else ""))
    return out


def _decode(body, headers):
    enc = next((v for k, v in headers if k.lower() == "content-encoding"), "").strip().lower()
    try:
        if enc in ("gzip", "x-gzip"):
            return zlib.decompress(body, 16 + zlib.MAX_WBITS), None
        if enc == "deflate":
            try:
                return zlib.decompress(body), None
            except zlib.error:
                return zlib.decompress(body, -zlib.MAX_WBITS), None
        if enc == "br":
            import brotli  # pip install brotli
            return brotli.decompress(body), None
        if enc == "zstd":
            import zstandard  # pip install zstandard
            return zstandard.ZstdDecompressor().decompressobj().decompress(body), None
    except ImportError as e:
        return body, f"left {enc}-encoded: {e.name} is not installed"
    except Exception as e:  # noqa: BLE001 - a truncated capture leaves partial bodies
        return body, f"left {enc}-encoded: {e}"
    return body, None


def _varint(b, i):
    n = 1 << (b[i] >> 6)
    v = b[i] & 0x3F
    for k in range(1, n):
        v = (v << 8) | b[i + k]
    return v, i + n


def quic_streams(pcap, keylog):
    """HTTP/3 DATA payloads per (udp.stream, stream id, from_server), rebuilt from the QUIC stream
    frames placed at their offsets, so reordered or retransmitted packets land where they belong."""
    raw = tshark("-r", pcap, "-o", f"tls.keylog_file:{keylog}", "-Y", "quic.stream_data",
                 "-T", "json", "--no-duplicate-keys", "-J", "udp quic")
    chunks = defaultdict(dict)  # key -> {offset: bytes}
    for pkt in json.loads(raw or "[]"):
        L = pkt["_source"]["layers"]
        conn = _as_list(L["udp"]["udp.stream"])[0]
        from_server = _as_list(L["udp"]["udp.srcport"])[0] in ("443", "8443")
        for q in _as_list(L.get("quic")):
            for fr in _as_list(q.get("quic.frame")):
                data = _as_list(fr.get("quic.stream_data"))
                sid = _as_list(fr.get("quic.stream.stream_id"))
                if not data or not sid:
                    continue
                off = int(_as_list(fr.get("quic.stream.offset", "0"))[0])
                chunks[(conn, sid[0], from_server)][off] = _hexbytes(data[0])
    bodies, gaps = {}, {}
    for key, parts in chunks.items():
        buf, end, missing = bytearray(), 0, 0
        for off in sorted(parts):
            piece = parts[off]
            if off > end:
                buf.extend(b"\0" * (off - end))  # a gap the capture missed
                missing += off - end
            buf[off:off + len(piece)] = piece
            end = max(end, off + len(piece))
        sid = int(key[1])
        if sid % 4 != 0:
            continue  # only client-initiated bidirectional streams carry requests
        body, i = bytearray(), 0
        try:
            while i < len(buf):
                ftype, i = _varint(buf, i)
                length, i = _varint(buf, i)
                if ftype == 0:
                    body += buf[i:i + length]
                i += length
        except IndexError:
            pass  # a stream the capture cut off
        bodies[key] = bytes(body)
        if missing:
            gaps[key] = missing
    return bodies, gaps


def export(pcap, keylog, out_path, bodies_dir=None, host_filter=None, log=print):
    rekeyed = rekey(pcap, keylog, keylog + ".rekeyed.log", log=log) if keylog else None
    log("reading HTTP/2 and HTTP/3 frames")
    raw = tshark("-r", pcap, "-o", f"tls.keylog_file:{rekeyed}", "-Y", "http2 or http3.frame",
                 "-T", "json", "--no-duplicate-keys", "-J", "frame tcp udp http2 http3")
    packets = json.loads(raw or "[]")
    streams = defaultdict(lambda: {"req_headers": [], "resp_headers": [], "req_body": b"", "resp_body": b"", "t": None})
    for pkt in packets:
        L = pkt["_source"]["layers"]
        t = float(_as_list(L["frame"]["frame.time_relative"])[0])
        if "udp" in L:
            conn = ("udp", _as_list(L["udp"]["udp.stream"])[0])
            from_server = _as_list(L["udp"]["udp.srcport"])[0] in ("443", "8443")
        else:
            conn = ("tcp", _as_list(L["tcp"]["tcp.stream"])[0])
            from_server = _as_list(L["tcp"]["tcp.srcport"])[0] in ("443", "8443")
        for layer in _as_list(L.get("http3")):
            for st in _as_list(layer.get("http3.stream")):
                for fr in _as_list(st.get("http3.frame")):
                    sid = _as_list(fr.get("http3.frame_streamid"))[0]
                    ftype = int(_as_list(fr.get("http3.frame_type"))[0], 16)
                    s = streams[("h3",) + conn + (sid,)]
                    s["t"] = s["t"] or t
                    if ftype == 1:
                        s["resp_headers" if from_server else "req_headers"] += _headers(fr, "h3")
                    # DATA frames come from quic_streams(): tshark reports each one in the packet that
                    # completes it, which is out of stream order whenever packets were reordered.
        for layer in _as_list(L.get("http2")):
            for st in _as_list(layer.get("http2.stream")):
                sid = _as_list(st.get("http2.streamid"))[0]
                if sid == "0":
                    continue
                ftype = int(_as_list(st.get("http2.type", "-1"))[0])
                s = streams[("h2",) + conn + (sid,)]
                s["t"] = s["t"] or t
                if ftype in (1, 9):  # HEADERS, CONTINUATION
                    s["resp_headers" if from_server else "req_headers"] += _headers(st, "h2")
                elif ftype == 0:
                    s["resp_body" if from_server else "req_body"] += _hexbytes(_as_list(st.get("http2.data.data"))[0] if st.get("http2.data.data") else "")
    h3_bodies, h3_gaps = quic_streams(pcap, rekeyed)
    for (proto, transport, cid, sid), s in streams.items():
        if proto == "h3":
            s["req_body"] = h3_bodies.get((cid, sid, False), b"")
            s["resp_body"] = h3_bodies.get((cid, sid, True), b"")
            s["gaps"] = {d: h3_gaps[(cid, sid, d == "response")] for d in ("request", "response") if (cid, sid, d == "response") in h3_gaps}
    records = []
    for (proto, transport, cid, sid), s in sorted(streams.items(), key=lambda kv: kv[1]["t"] or 0):
        rq, rs = s["req_headers"], s["resp_headers"]
        get = lambda hs, k: next((v for n, v in hs if n == k), None)  # noqa: E731
        if not rq:
            continue  # control streams, or a request whose headers the capture missed
        authority = get(rq, ":authority")
        if host_filter and host_filter not in (authority or ""):
            continue
        body, note = _decode(s["resp_body"], rs)
        rec = {"time": s["t"], "protocol": proto, "connection": f"{transport}.{cid}", "stream": int(sid),
               "method": get(rq, ":method"), "authority": authority, "path": get(rq, ":path"),
               "status": get(rs, ":status"), "request_headers": rq, "response_headers": rs,
               "request_body_b64": base64.b64encode(s["req_body"]).decode(), "request_body_size": len(s["req_body"]),
               "response_body_b64": base64.b64encode(body).decode(), "response_body_size": len(body)}
        if note:
            rec["response_body_note"] = note
        for direction, n in s.get("gaps", {}).items():
            rec[f"{direction}_body_gap"] = f"{n} bytes missing from the capture, filled with zeros"
        records.append(rec)
        if bodies_dir:
            os.makedirs(bodies_dir, exist_ok=True)
            stem = f"{len(records):04d}-{proto}-{(authority or 'unknown')}{(get(rq, ':path') or '/').split('?')[0]}".replace("/", "_")[:150]
            if s["req_body"]:
                open(os.path.join(bodies_dir, stem + ".request"), "wb").write(s["req_body"])
            if body:
                open(os.path.join(bodies_dir, stem + ".response"), "wb").write(body)
    json.dump(records, open(out_path, "w"), indent=1)
    by_proto = defaultdict(int)
    for r in records:
        by_proto[r["protocol"]] += 1
    log(f"wrote {out_path}: {len(records)} requests {dict(by_proto)}, "
        f"{sum(1 for r in records if r['request_body_size'])} with a request body")
    return records


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("rekey", help="write a key log Wireshark can use on ECH connections")
    r.add_argument("pcap"); r.add_argument("keylog"); r.add_argument("-o", "--out")
    e = sub.add_parser("export", help="rekey, then export every HTTP/2 and HTTP/3 request")
    e.add_argument("pcap"); e.add_argument("keylog"); e.add_argument("-o", "--out", default="requests.json")
    e.add_argument("--bodies", help="also write each request and response body to this directory")
    e.add_argument("--host", help="keep only requests whose :authority contains this")
    a = ap.parse_args()
    if a.cmd == "rekey":
        rekey(a.pcap, a.keylog, a.out or a.keylog + ".rekeyed.log")
    else:
        export(a.pcap, a.keylog, a.out, a.bodies, a.host)


if __name__ == "__main__":
    main()
