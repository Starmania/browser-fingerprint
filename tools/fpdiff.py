#!/usr/bin/env python3
"""Compare saved session reports, ignoring values that change on every visit.

  fpdiff.py A-session.json B-session.json        one field-by-field diff
  fpdiff.py --matrix BASE-session.json OTHER...  one summary row per file, by layer
"""
import json
import os
import re
import sys

# Values that differ between two visits of the very same browser.
VOLATILE = re.compile("|".join([
    r"^id$", r"^ip$", r"^path$", r"\.path$", r"client_random$", r"tls\.session_id$", r"shared_keys", r"65037",
    r"\.conn$", r"^tcpip\.tcp_syn\.(src_port|ip_id|src_ip|dst_ip|dst_port)$", r"^tcpip\.p0f$",
    r"^client\.(timeline|challenge_page_timeline|intervals|orchestrator)\b",
    r"^client\.resource_timing\.(phases|navigation|request_lead_ms)",
    r"^client\.interaction\.ready_delay_ms$",
    r"^client\.second\.(durations|startup_ms|pending_ms)\b", r"proof_worker|benchmark_worker",
    r"snapshot", r"^client\.probes\.clock_resolution", r"^client\.probes\.performance_entries",
    r"^client\.probes\.dom_mutation", r"^client\.probes\.document_structure",
    r"\.stack\.first", r"^client\.probes\.storage\.quota", r"^client\.probes\.parent_info\.url",
    r"^client\.probes\.network_information\.(rtt|downlink)$", r"priority\.depends_on$",
    # Server-side details of the first connection rather than the browser.
    r"^http_version$", r"^method$",
]))
SID = re.compile(r"[0-9a-f]{32}")
GREASE = re.compile(r"TLS_GREASE \(0x[0-9a-fA-F]+\)")
# The saved human baselines reached the page through the "Run again" link, whereas a script's goto is
# a fresh navigation. These slots say how the page was reached, not what the browser is.
HOW_REACHED = re.compile(r"^(sec-fetch-site|sec-fetch-user|referer)\b")

LAYERS = [
    ("TLS", re.compile(r"^tls\.")),
    ("HTTP/2", re.compile(r"^http2\.")),
    ("Header order", re.compile(r"^requests\..*\.order")),
    ("Priority", re.compile(r"^requests\..*\.priority")),
    ("Identity", re.compile(r"^user_agent|client\.engine|probes\.(environment\.(userAgent|platform|vendor)|worker_navigator\.(userAgent|platform)|high_entropy)")),
    ("Automation flags", re.compile(r"webdriver|environment_audit|native_inspection|console|chrome_object")),
    ("Window and screen", re.compile(r"client\.browser|client\.interaction|environment\.(screen|window|orientation)|parent_info\.(width|height)")),
    ("Language and locale", re.compile(r"environment\.language|worker_navigator\.language|intl|date_parsing|parent_info\.|locale")),
    ("Graphics", re.compile(r"graphics|emoji|audio")),
    ("Media", re.compile(r"facts\.media|probes\.media")),
    ("Layout and fonts", re.compile(r"font_enumeration|computed_style|rects|svg_geometry|stylesheets|checkbox")),
]


def flat(v, prefix=""):
    if isinstance(v, dict):
        for k, x in v.items():
            yield from flat(x, f"{prefix}.{k}" if prefix else k)
    elif isinstance(v, list) and any(isinstance(x, (dict, list)) for x in v):
        for i, x in enumerate(v):
            yield from flat(x, f"{prefix}[{i}]")
    else:
        yield prefix, v


def normalise(s):
    """Reduces a session to comparable leaves."""
    s = json.loads(GREASE.sub("TLS_GREASE", SID.sub(":sid", json.dumps(s))))
    for kind, r in s.get("requests", {}).items():
        r.pop("headers", None)  # `order` holds the same, minus request-specific values
        r.pop("host", None)
        if kind == "navigation":
            r["order"] = [slot for slot in r.get("order", []) if not HOW_REACHED.match(slot)]
    if "http2" in s:
        s["http2"].pop("sent_frames", None)
    if "tls" in s:
        # Chrome shuffles extension order per connection, so only sorted forms are compared.
        ja3 = s["tls"]["ja3"].split(",")
        ja3[2] = "-".join(sorted(ja3[2].split("-")))
        s["tls"]["ja3"] = ",".join(ja3)
        s["tls"].pop("ja3_hash", None)
        s["tls"]["extensions"] = sorted(e["name"] for e in s["tls"]["extensions"] if not e["name"].startswith("TLS_GREASE"))
    return {k: v for k, v in flat(s) if not VOLATILE.search(k)}


def load(path):
    with open(path) as f:
        return normalise(json.load(f))


def diff(a, b):
    return [(k, a.get(k, "<absent>"), b.get(k, "<absent>")) for k in sorted(set(a) | set(b)) if a.get(k, "<absent>") != b.get(k, "<absent>")]


def layer_of(key):
    for name, rx in LAYERS:
        if rx.search(key):
            return name
    return "Other"


def matrix(base_path, paths):
    base = load(base_path)
    names = [n for n, _ in LAYERS] + ["Other"]
    print("| target | " + " | ".join(names) + " | total |")
    print("| --- |" + " --- |" * (len(names) + 1))
    for p in paths:
        rows = diff(base, load(p))
        counts = {n: 0 for n in names}
        for k, _, _ in rows:
            counts[layer_of(k)] += 1
        name = os.path.basename(p).replace("-session.json", "")
        print(f"| {name} | " + " | ".join(str(counts[n] or "·") for n in names) + f" | {len(rows)} |")


if __name__ == "__main__":
    if sys.argv[1] == "--matrix":
        matrix(sys.argv[2], sys.argv[3:])
    else:
        rows = diff(load(sys.argv[1]), load(sys.argv[2]))
        print(f"{len(rows)} differing fields")
        for k, x, y in rows:
            print(f"\n[{layer_of(k)}] {k}\n  A {json.dumps(x)[:500]}\n  B {json.dumps(y)[:500]}")
