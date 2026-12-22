#!/usr/bin/env python3
"""The dataset of genuine browser captures: adds, checks and indexes them (dataset/FORMAT.md).

  dataset.py add SESSION.json [flags]   scrubs a saved /api/session/<id> and files it
  dataset.py add REPORT_URL [flags]     the same, read from a running server: https://localhost:8443/report/<id>
  dataset.py validate                   checks every capture and the index
  dataset.py index                      rewrites dataset/index.json

add reads from the session what it proves: browser, versions, engine, system, click, date (the
browser's own clock and time zone) and, for a public address, the network. Flags give the rest. It
lists what is still missing and writes nothing until all of it is given; --display, --network,
--launch, --click and --form take "unknown", stored as null. An old reference/ profile works too: its
missing sections are listed in meta.partial.
"""
import argparse
import datetime
import http.client
import ipaddress
import json
import os
import re
import ssl
import sys
import urllib.parse
import zoneinfo
from concurrent.futures import ProcessPoolExecutor

DATASET = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dataset")
FORMAT = 1

BROWSERS = ("chrome", "chromium", "edge", "brave", "opera", "vivaldi", "firefox", "safari", "webview")
ALLOWED = {
    "channel": ("stable", "beta", "dev", "nightly", "esr", "testing"),
    "engine": ("chromium", "gecko", "webkit"),
    "os": ("linux", "android", "windows", "macos", "ios"),
    "form": ("desktop", "phone", "tablet"),
    "display": ("desktop", "phone", "virtual", "headless"),
    "network": ("loopback", "tunnel", "lan", "internet"),
    "launch": ("manual", "script"),
    "profile": ("fresh", "used", "private"),
    "package": ("official", "deb", "distro", "snap", "flatpak", "playwright"),
    "arch": ("x86_64", "x86", "arm64", "arm"),
    "click": ("pointer", "touch", "keyboard", "auto", "none"),
}
UNKNOWN_OK = ("form", "display", "network", "launch", "click")
META_KEYS = ("browser", "engine", "os", "form", "device", "machine", "display", "network", "launch", "profile",
             "click", "captured", "collector", "partial", "caveats", "source")
BRANDS = {"Google Chrome": "chrome", "Microsoft Edge": "edge", "Brave": "brave", "Opera": "opera",
          "Vivaldi": "vivaldi", "Android WebView": "webview"}
# What the page measures or did. A capture without one of these has it in meta.partial, but for what
# its collector doesn't record (expected_sections).
CLIENT_SECTIONS = ("after_click", "before_click", "browser", "challenge_page_timeline", "chrome", "click", "engine",
                   "gate", "interaction", "intervals", "orchestrator", "partition", "probes", "resource_timing",
                   "second", "timeline", "transport", "vendors")
# Not recorded since collector 2: the widget timings, and the vendor checks but on a server with -checks.
RETIRED_SECTIONS = ("challenge_page_timeline", "intervals", "orchestrator", "timeline", "vendors")
CLICK_SECTIONS = ("after_click", "before_click")
MACHINE = re.compile(r"[a-z][a-z0-9]*")


class Refused(Exception):
    """Why a capture was not added, one reason per line."""


def dig(node, *path):
    for key in path:
        node = node.get(key) if isinstance(node, dict) else None
    return node


# Scrubbing

HOSTS = ("fp.example", "fp-check.example")
PLACEHOLDER_NETS = [ipaddress.ip_network(n) for n in
                    ("192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24", "2001:db8::/32")]
# Not after "Name/" or v=", which introduce a version.
IPV4 = re.compile(r"""(?<![\w.])(?<![A-Za-z]/)(?<!v=")(?<!v=\\")\d{1,3}(?:\.\d{1,3}){3}(?!\w|\.\d)""")
IPV6 = re.compile(r"(?<![\w:.?+])[0-9a-fA-F]{0,4}(?::[0-9a-fA-F]{0,4}){2,7}(?![\w:])")
RUN_TAG = re.compile(r"([?&])run=[^&#\s\"']*(&?)")
MDNS = re.compile(r"\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.local\b")
ICE_PORT = re.compile(r"((?:host\.local|\d+(?:\.\d+){3}|[0-9a-fA-F:]*::?[0-9a-fA-F:]*) )(\d+)(?= typ )")
ICE_RPORT = re.compile(r"(?<=\brport )\d+")
OLD_HEADER = re.compile(r"^cf-chl(-ra)?(?=:|$)")
TCP_PRIVATE = ("src_ip", "dst_ip", "src_port", "dst_port")
TLS_PRIVATE = ("client_random", "session_id")


def real_address(match, key):
    """Whether a match is an address to hide: not a version, 0.0.0.0 or a documentation address."""
    try:
        ip = ipaddress.ip_address(match[0])
    except ValueError:
        return False
    if "version" in key.lower() or ip.is_unspecified or ip.version == 4 and match[0].endswith(".0.0.0"):
        return False
    return not any(ip in net for net in PLACEHOLDER_NETS)


def addresses(text, key=""):
    return [m[0] for pattern in (IPV4, IPV6) for m in pattern.finditer(text) if real_address(m, key)]


def host_pattern(host):
    """A host, with its port if it has one."""
    name = re.sub(r":\d+$", "", host)
    return re.compile(rf"(?<![\w.-]){re.escape(name)}(?::\d+)?(?![\w-]|\.\w)")


def scrub(session):
    """The session made safe to publish, as FORMAT.md defines it."""
    sid = session["id"]
    nav, frame = dig(session, "requests", "navigation", "host"), dig(session, "requests", "iframe", "host")
    names = {"localhost": HOSTS[0], "[::1]": HOSTS[0], "127.0.0.1": HOSTS[1]}
    for real, public in ((nav, HOSTS[0]), (frame, HOSTS[1])):
        if real:
            names[re.sub(r":\d+$", "", real)] = public
    # Longest first, so that a host never matches inside a longer one.
    hosts = [(host_pattern(real), public) for real, public in sorted(names.items(), key=lambda kv: -len(kv[0]))]

    def text(value, key):
        value = OLD_HEADER.sub(lambda m: "x-fp-attempt" if m[1] else "x-fp-token", value)
        if sid != ":sid":
            value = value.replace(sid, ":sid")
            # The page's token is one letter and the start of the report id.
            value = re.sub(rf"^(x-fp-token: \w){re.escape(sid[:8])}$", r"\1:sid", value)
        value = RUN_TAG.sub(lambda m: m[1] if m[2] else "", value)
        value = MDNS.sub("host.local", value)
        if key != "sdp":  # Chrome writes 127.0.0.1 in every SDP: an address to hide below, not the frame's host
            for pattern, public in hosts:
                value = pattern.sub(public, value)
        for pattern, public in ((IPV4, "192.0.2.1"), (IPV6, "2001:db8::1")):
            value = pattern.sub(lambda m: public if real_address(m, key) else m[0], value)
        # Port 9 is the constant a TCP candidate always has.
        value = ICE_PORT.sub(lambda m: m[1] + ("9" if m[2] == "9" else "0"), value)
        return ICE_RPORT.sub("0", value)

    def clean(node, key=""):
        if isinstance(node, dict):
            return {text(k, ""): clean(v, k) for k, v in node.items()}
        if isinstance(node, list):
            return [clean(v, key) for v in node]
        return text(node, key) if isinstance(node, str) else node

    out = dict(session)
    out.pop("ip", None)
    if isinstance(out.get("tls"), dict):
        out["tls"] = {k: v for k, v in out["tls"].items() if k not in TLS_PRIVATE}
    if isinstance(dig(out, "tcpip", "tcp_syn"), dict):
        syn = {k: v for k, v in out["tcpip"]["tcp_syn"].items() if k not in TCP_PRIVATE}
        out["tcpip"] = dict(out["tcpip"], tcp_syn=syn)
    return clean(out)


URL_HOST = re.compile(r"\b(?:https?|wss?)://([^/\s\"'()<>?#]+)")
DOMAIN = re.compile(r"(?<![\w.@/-])(?:[a-z0-9-]+\.)+(?:com|net|org|fr|eu|de|io|me|dev|xyz|app|cloud|site|online|tech|lan|"
                    r"home|internal|local|localdomain)(?::\d+)?(?![\w.-])")
HEX_ID = re.compile(r"(?<![0-9a-zA-Z])[0-9a-f]{32}(?![0-9a-zA-Z])")
HEX_FIELDS = re.compile(r"hash|sdp|data|shared_keys|raw", re.I)


def leftovers(node, key="", path=""):
    """What must not be published and still is: (where, what) pairs."""
    if isinstance(node, dict):
        for k, v in node.items():
            here = f"{path}.{k}" if path else k
            if k in TCP_PRIVATE + TLS_PRIVATE or here == "ip":
                yield here, f"{k} must be removed"
                continue
            yield from leftovers(k, "", f"{here} (key)")
            yield from leftovers(v, k, here)
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from leftovers(v, key, f"{path}[{i}]")
    elif isinstance(node, str):
        for ip in addresses(node, key):
            yield path, f"IP address {ip}"
        for host in URL_HOST.findall(node):
            if host not in HOSTS:
                yield path, f"host {host}"
        for domain in DOMAIN.findall(node) if "://" not in node else ():
            if domain != "host.local":
                yield path, f"host {domain}"
        if key in ("host", "server_name") and node and node not in HOSTS:
            yield path, f"host {node}"
        m = re.match(r":authority: (.*)", node)
        if m and m[1] not in HOSTS:
            yield path, f"host {m[1]}"
        if re.search(r"(?<![\w-])localhost(?![\w-])", node):
            yield path, "host localhost"
        if re.search(r"\bfp(?:-check)?\.example:\d", node):
            yield path, "port"
        if any(m[2] not in ("0", "9") for m in ICE_PORT.finditer(node)):
            yield path, "port of an ICE candidate"
        if re.search(r"[?&]run=", node):
            yield path, "run tag"
        if re.search(r"/c/(?!:sid)[^/\s]+/|^x-fp-token: \w[0-9a-f]{8}$|^cf-chl", node) or (
                HEX_ID.search(node) and not HEX_FIELDS.search(key)):
            yield path, "report id"
        if re.search(r"/home/\w|/Users/\w|[A-Z]:\\Users\\", node):
            yield path, "home directory"


# What a session proves

def user_agent(session):
    for h in dig(session, "requests", "navigation", "headers") or []:
        if h.startswith("user-agent: "):
            return h[12:]
    return session.get("user_agent") or ""


def ua_engine(ua):
    if re.search(r"\b(iPhone|iPad)\b", ua) or "AppleWebKit" in ua and "Chrome/" not in ua:
        return "webkit"
    if re.search(r"\bChrome/\d", ua):
        return "chromium"
    return "gecko" if re.search(r"\bGecko/\S+ Firefox/\d", ua) else None


def brands(session):
    """Client hints' full version list, without the made-up "Not A Brand" entry."""
    found = dig(session, "client", "probes", "high_entropy_user_agent", "high", "fullVersionList") or []
    return {b["brand"]: b["version"] for b in found if not re.match(r"\W*Not\b.*Brand", b["brand"])}


def named_browser(session):
    """The browser a session says it is, with its version. Vivaldi, for one, says Google Chrome."""
    listed, ua = brands(session), user_agent(session)
    if listed:
        others = [b for b in listed if b != "Chromium"]
        if not others:
            return "chromium", listed["Chromium"]
        return (BRANDS[others[0]], listed[others[0]]) if len(others) == 1 and others[0] in BRANDS else (None, None)
    engine = ua_engine(ua)
    if engine == "gecko":
        return "firefox", re.search(r"Firefox/([\d.]+)", ua)[1]
    m = re.search(r"Version/([\d.]+).* Safari/", ua)
    if engine == "webkit" and m and not re.search(r"(CriOS|FxiOS|EdgiOS|OPT)/", ua):
        return "safari", m[1]
    return None, None


def captured(session):
    """The day of the visit, from the browser's clock in its own time zone."""
    ms = dig(session, "client", "second", "facts", "media", "snapshot", "started_ms")
    zone = None

    def find(node):
        nonlocal zone
        for k, v in node.items() if isinstance(node, dict) else ():
            if isinstance(v, str) and re.fullmatch(r"time_?zone", k, re.I):
                zone = zone or v
            find(v)

    find(dig(session, "client", "probes") or {})
    if not isinstance(ms, (int, float)) or not zone:
        return None
    try:
        return datetime.datetime.fromtimestamp(ms / 1000, zoneinfo.ZoneInfo(zone)).date().isoformat()
    except (zoneinfo.ZoneInfoNotFoundError, ValueError, OverflowError, OSError):
        return None


def client_address(session):
    text = dig(session, "tcpip", "tcp_syn", "src_ip") or re.sub(r":\d+$", "", session.get("ip") or "").strip("[]")
    try:
        return ipaddress.ip_address(text)
    except ValueError:
        return None


def click_kind(session):
    click = dig(session, "client", "click") or {}
    if click.get("mode") == "auto":
        return "auto"
    if click.get("via") == "keyboard":
        return "keyboard"
    if click.get("via") == "pointer":
        return {"touch": "touch", "mouse": "pointer", "pen": "pointer"}.get(click.get("pointer_type"))
    # Before the click was recorded, ?auto in the address already said the page sends by itself.
    return "auto" if not click and re.search(r"[?&]auto(&|$)", session.get("path") or "") else None


def architecture(session):
    """The processor, where the browser tells it. Outside Linux, navigator.platform is a fixed name."""
    high = dig(session, "client", "probes", "high_entropy_user_agent", "high")
    named = {("x86", "64"): "x86_64", ("x86", "32"): "x86", ("arm", "64"): "arm64", ("arm", "32"): "arm"}.get(
        (dig(high, "architecture"), dig(high, "bitness")))
    platform = dig(session, "client", "probes", "environment", "platform")
    return named or {"Linux x86_64": "x86_64", "Linux aarch64": "arm64"}.get(platform)


def collector(session):
    """The version of the page's checks. Sessions from before version 2 don't say it."""
    return dig(session, "client", "collector") or 1


def facts(session):
    """Every field of meta the session proves by itself; None for the others."""
    ua, engine = user_agent(session), dig(session, "client", "gate", "engine") or dig(session, "client", "engine")
    if engine not in ALLOWED["engine"]:
        engine = ua_engine(ua)
    name, version = named_browser(session)
    high = dig(session, "client", "probes", "high_entropy_user_agent", "high")
    platform = dig(high, "platformVersion") or ""
    os_name = form = os_version = None
    if "Android" in ua:
        os_name, form = "android", "phone" if "Mobile" in ua else "tablet"
        os_version = re.sub(r"(\.0)+$", "", platform) or None
    elif "iPhone" in ua:
        os_name, form = "ios", "phone"
    elif "iPad" in ua:
        os_name, form = "ios", "tablet"
    elif "Windows NT" in ua:
        os_name, form = "windows", "desktop"
        if re.match(r"\d+\.", platform) and int(platform.split(".")[0]):
            os_version = "11" if int(platform.split(".")[0]) >= 13 else "10"
    elif "Macintosh" in ua:
        # An iPad asks for desktop sites with a Mac's user agent, but has a touch screen.
        if dig(session, "client", "probes", "environment", "maxTouchPoints") == 0:
            os_name, form, os_version = "macos", "desktop", platform or None
    elif re.search(r"\bLinux\b", ua):
        os_name, form = "linux", "desktop"
    engine_version = None  # WebKit's is frozen in the user agent
    if engine == ua_engine(ua):
        engine_version = brands(session).get("Chromium") if engine == "chromium" else version if engine == "gecko" else None
    address = client_address(session)
    return {
        "browser": name, "version": version, "engine": engine, "engine_version": engine_version,
        "os": os_name, "os_version": os_version, "arch": architecture(session), "form": form, "device": dig(high, "model") or None,
        "display": "headless" if "Headless" in ua else None,
        "network": "internet" if address and address.is_global else None,
        "click": click_kind(session), "captured": captured(session),
    }


def expected_sections(client):
    """The sections a visit records: from collector 2 on, not RETIRED_SECTIONS, and the checks around
    the click only on a visit that waited for one."""
    version = client.get("collector")
    if not isinstance(version, int) or version < 2:
        return CLIENT_SECTIONS
    waited = dig(client, "click", "mode") == "click"
    return [k for k in CLIENT_SECTIONS if k not in RETIRED_SECTIONS and (waited or k not in CLICK_SECTIONS)]


def lacking(session):
    """The sections a capture doesn't have, for meta.partial."""
    out = [k for k in ("tls", "http2", "tcpip") if not session.get(k)]
    if not dig(session, "requests", "navigation", "headers"):
        out.append("headers")
    client = session.get("client") or {}
    return out + [k for k in expected_sections(client) if client.get(k) is None]


def driven(session):
    """Signs that a driver ran the browser. Such a capture doesn't belong in the dataset."""
    probes, out = dig(session, "client", "probes") or {}, []
    if dig(probes, "environment", "webdriver") is True:
        out.append("driven browser: navigator.webdriver is true")
    if globals_ := dig(probes, "environment_audit", "automation"):
        out.append(f"driven browser: automation globals {', '.join(map(str, globals_))}"[:120])
    return out


def oddities(session, name):
    """What a reader of the capture should know, for meta.caveats."""
    out, client = [], session.get("client") or {}
    ran, said = dig(client, "gate", "engine") or client.get("engine"), ua_engine(user_agent(session))
    if ran and said and ran != said:
        out.append(f"the engine is {ran}, the user agent says {said}")
    first, later = (dig(client, *p, "voices", "count") for p in (("chrome", "top"), ("after_click", "chrome_top")))
    if first == 0 and later:
        out.append(f"no speech voices at load, {later} after the click")
    if "dnt: 1" in (dig(session, "requests", "navigation", "headers") or []):
        out.append("Do Not Track is on")
    says, version = named_browser(session)
    if says and says != name:
        out.append(f"client hints name it {says} {version}")
    elif (version or "").endswith(".0.0.0"):
        out.append("the browser hides its full version")
    return out


def from_profile(p):
    """A session with what an old profile kept: header order per request and the page's measurements."""
    transport = dict(p["transport"])
    requests = dict(transport.get("requests") or {})
    orders = requests.pop("headers", {})
    transport["requests"] = requests
    client = {k: v for k, v in p.items() if k not in ("transport", "answers", "challenge_page_answers")}
    # Placeholders of all nulls were added to published profiles later, for fields they never measured.
    client = {k: v for k, v in client.items() if not (isinstance(v, dict) and v and all(x is None for x in v.values()))}
    return {"id": ":sid", "user_agent": dig(transport, "headers", "User-Agent"),
            "requests": {kind: {"kind": kind, "order": order} for kind, order in orders.items()},
            "client": dict(client, transport=transport)}


# Reading from a server

MAX_SESSION = 32 << 20
SESSION_PATH = re.compile(r"/(?:report|api/session)/([0-9a-f]{32})/?")


def is_loopback(host):
    if host == "localhost" or host.endswith(".localhost"):
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def fetch(url):
    """The session behind a report's URL. Only a loopback host may have a certificate nobody signed.
    Redirects aren't followed, so that exception can't reach another host."""
    parts = urllib.parse.urlsplit(url)
    host, path = (parts.hostname or "").lower(), SESSION_PATH.fullmatch(parts.path)
    if parts.scheme != "https" or not host or not path:
        raise Refused(f"{url}: not a report's URL, https://<host>/report/<id>")
    context = ssl.create_default_context()
    if is_loopback(host):
        context.check_hostname, context.verify_mode = False, ssl.CERT_NONE
        # Every .localhost name is this machine, but not every resolver knows it.
        host = "localhost" if host.endswith(".localhost") else host
    connection = http.client.HTTPSConnection(host, parts.port, timeout=15, context=context)
    try:
        connection.request("GET", f"/api/session/{path[1]}")
        answer = connection.getresponse()
        if answer.status == 404:
            raise Refused(f"{url}: no such report; they last 30 minutes")
        if answer.status != 200:
            raise Refused(f"{url}: the server answered {answer.status}")
        body = answer.read(MAX_SESSION + 1)
    finally:
        connection.close()
    if len(body) > MAX_SESSION:
        raise Refused(f"{url}: more than {MAX_SESSION >> 20} MiB")
    return json.loads(body)


# Capture files

def capture_id(meta):
    major = meta["browser"]["version"].split(".")[0]
    return f"{meta['browser']['name']}-{major}-{meta['os']['name']}-{meta['captured'].replace('-', '')}-{meta['machine']}"


def build(raw, given):
    """The capture file for a session, without its id. Refuses with every reason at once."""
    if "transport" in raw and "requests" not in raw:
        raw = from_profile(raw)
    if not isinstance(raw.get("id"), str) or not isinstance(raw.get("requests"), dict):
        raise Refused("not a session: it has no id or no requests")
    proven, problems, value = facts(raw), driven(raw), {}
    if given.get("browser") and given["browser"] != proven["browser"]:
        # The name in client hints is a claim, so a flag may correct it. Its version is then the only one
        # the session shows, unless --version gives the browser's own.
        proven["browser"] = None
        renamed = True
    else:
        renamed = False
    # Firefox gives only its major version, Brave zeroes the rest: a flag may complete those.
    short = proven["version"] and not re.search(r"\.[1-9]\d*(\.\d+)?$", proven["version"])
    for field in ("browser", "channel", "version", "engine", "engine_version", "os", "os_version", "form", "device",
                  "package", "arch", "machine", "display", "network", "launch", "profile", "click", "captured", "source"):
        flag, fact = given.get(field), proven.get(field)
        completes = field in ("version", "engine_version") and flag and fact and (
            renamed and field == "version" or short and flag.split(".")[0] == fact.split(".")[0])
        if flag and fact and flag != fact and not completes:
            problems.append(f"--{field.replace('_', '-')} {flag}: the session shows {fact}")
        value[field] = flag or fact
    address = client_address(raw)
    if address and value["network"] not in (None, "unknown", "tunnel") and (
            address.is_loopback != (value["network"] == "loopback")):
        problems.append(f"--network {value['network']}: the client's address is "
                        f"{'loopback' if address.is_loopback else 'not loopback'}")
    choices = dict(ALLOWED, browser=BROWSERS, captured=("YYYY-MM-DD",), machine=("a short name",), version=("N.N.N.N",))
    for field in ("browser", "version", "engine", "os", "form", "machine", "display", "network", "launch", "click",
                  "captured"):
        if not value[field]:
            unknown = ", or unknown" if field in UNKNOWN_OK else ""
            problems.append(f"missing --{field}: {', '.join(choices[field])}{unknown}")
    if problems:
        raise Refused("\n".join(problems))
    for field in UNKNOWN_OK:
        if value[field] == "unknown":
            value[field] = None
    session = scrub(raw)
    source = value["source"] or (f"report {raw['id']}" if raw["id"] != ":sid" else None)
    if not source:
        raise Refused("missing --source: the file has no report id")
    meta = {
        "browser": {"name": value["browser"], "channel": value["channel"], "version": value["version"],
                    "package": value["package"]},
        "engine": {"name": value["engine"], "version": value["engine_version"]},
        "os": {"name": value["os"], "version": value["os_version"], "arch": value["arch"]},
        **{k: value[k] for k in ("form", "device", "machine", "display", "network", "launch", "profile", "click",
                                 "captured")},
        "collector": collector(session),
        "partial": lacking(session),
        "caveats": oddities(session, value["browser"]) + list(given.get("caveat") or []),
        "source": source,
    }
    return {"format": FORMAT, "id": None, "meta": meta, "session": session}


def check(doc, name):
    """(errors, warnings) for one capture file."""
    errors, warnings = [], []
    if not isinstance(doc, dict) or list(doc) != ["format", "id", "meta", "session"]:
        return ["keys must be format, id, meta, session"], []
    meta, session = doc["meta"], doc["session"]
    if doc["format"] != FORMAT:
        errors.append(f"format must be {FORMAT}")
    if doc["id"] != name:
        errors.append(f"id {doc['id']} doesn't match the file name")
    if not isinstance(meta, dict) or set(meta) != set(META_KEYS):
        return errors + [f"meta must have exactly: {', '.join(META_KEYS)}"], []
    if not isinstance(session, dict):
        return errors + ["session must be an object"], []
    errors += driven(session)
    for part, keys in (("browser", {"name", "channel", "version", "package"}), ("engine", {"name", "version"}),
                       ("os", {"name", "version", "arch"})):
        if not isinstance(meta[part], dict) or set(meta[part]) != keys:
            return errors + [f"meta.{part} must have exactly: {', '.join(sorted(keys))}"], []

    def allowed(field, value, options, null):
        if not (null and value is None) and value not in options:
            errors.append(f"meta.{field}: {value!r} is not one of {', '.join(options)}")

    allowed("browser.name", meta["browser"]["name"], BROWSERS, False)
    allowed("browser.channel", meta["browser"]["channel"], ALLOWED["channel"], True)
    allowed("engine.name", meta["engine"]["name"], ALLOWED["engine"], True)
    allowed("os.name", meta["os"]["name"], ALLOWED["os"], False)
    allowed("browser.package", meta["browser"]["package"], ALLOWED["package"], True)
    allowed("os.arch", meta["os"]["arch"], ALLOWED["arch"], True)
    allowed("profile", meta["profile"], ALLOWED["profile"], True)
    if meta["collector"] != collector(session):
        errors.append(f"meta.collector: {meta['collector']!r}, the session has {collector(session)}")
    for field in UNKNOWN_OK:
        allowed(field, meta[field], ALLOWED[field], True)
    if not re.fullmatch(r"\d+(\.\d+)*", str(meta["browser"]["version"])):
        errors.append("meta.browser.version must be a dotted number")
    if meta["engine"]["version"] is not None and not re.fullmatch(r"\d+(\.\d+)*", str(meta["engine"]["version"])):
        errors.append("meta.engine.version must be a dotted number or null")
    for field, value in (("os.version", meta["os"]["version"]), ("device", meta["device"])):
        if value is not None and (not isinstance(value, str) or not value):
            errors.append(f"meta.{field} must be text or null")
    if not isinstance(meta["machine"], str) or not MACHINE.fullmatch(meta["machine"]):
        errors.append("meta.machine must be lowercase letters and digits")
    if not isinstance(meta["source"], str) or not meta["source"]:
        errors.append("meta.source must say where the capture came from")
    for field in ("partial", "caveats"):
        if not isinstance(meta[field], list) or not all(isinstance(v, str) and v for v in meta[field]):
            errors.append(f"meta.{field} must be a list of texts")
    try:
        if datetime.date.fromisoformat(meta["captured"]).isoformat() != meta["captured"]:
            raise ValueError
    except (TypeError, ValueError):
        errors.append("meta.captured must be a date, YYYY-MM-DD")
    if errors:
        return errors, warnings
    if not re.fullmatch(re.escape(capture_id(meta)) + r"(-([2-9]|[1-9]\d+))?", name):
        errors.append(f"id should be {capture_id(meta)}, with -2, -3 for repeats")
    if session.get("id") != ":sid" or not isinstance(session.get("requests"), dict):
        errors.append("session must have id :sid and requests")
    if meta["partial"] != lacking(session):
        errors.append(f"meta.partial must be {json.dumps(lacking(session))}")
    # The source may name a report id, so only its hosts, addresses and paths matter.
    found = list(leftovers(session)) + [(f"meta.{w}", what) for w, what in leftovers(meta) if what != "report id"]
    errors += [f"{where}: {what}" for where, what in found]
    warnings += [f"not in meta.caveats: {c}" for c in oddities(session, meta["browser"]["name"])
                 if c not in meta["caveats"]]
    proven = facts(session)
    for field, value in (("engine", meta["engine"]["name"]), ("os", meta["os"]["name"]), ("form", meta["form"]),
                         ("click", meta["click"]), ("captured", meta["captured"])):
        if proven[field] and proven[field] != value:
            warnings.append(f"meta says {field} {value}, the session shows {proven[field]}")
    return errors, warnings


def check_file(path):
    name = os.path.basename(path).removesuffix(".json")
    try:
        with open(path, encoding="utf-8") as f:
            doc = json.load(f)
    except ValueError as e:
        return name, None, [f"not JSON: {e}"], []
    try:
        return name, doc, *check(doc, name)
    except (AttributeError, KeyError, TypeError) as e:
        return name, doc, [f"malformed: {e!r}"], []


def capture_files(dataset):
    folder = os.path.join(dataset, "captures")
    return [os.path.join(folder, n) for n in sorted(os.listdir(folder))] if os.path.isdir(folder) else []


def index_text(entries):
    entries = sorted(entries, key=lambda e: e["id"])
    return "[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in entries) + "\n]\n"


def write_index(dataset):
    entries = []
    for path in capture_files(dataset):
        with open(path, encoding="utf-8") as f:
            doc = json.load(f)
        entries.append({"id": doc["id"], "meta": doc["meta"]})
    target = os.path.join(dataset, "index.json")
    with open(target + ".tmp", "w", encoding="utf-8") as f:
        f.write(index_text(entries))
    os.replace(target + ".tmp", target)
    return len(entries)


def add(raw, given, dataset=DATASET):
    """Files a session and returns (path, capture, warnings)."""
    doc = build(raw, given)
    folder = os.path.join(dataset, "captures")
    base, n = capture_id(doc["meta"]), 1
    while True:
        name = base if n == 1 else f"{base}-{n}"
        doc["id"] = name
        errors, warnings = check(doc, name)
        if errors:
            raise Refused("\n".join(errors))
        text = json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n"
        data = text.encode()
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, f"{name}.json")
        try:
            with open(path, "xb") as f:
                f.write(data)
            break
        except FileExistsError:
            n += 1
    write_index(dataset)
    return path, doc, warnings


def validate(dataset=DATASET):
    """(errors, warnings) for the whole dataset, each line naming its file."""
    errors, warnings, entries, paths = [], [], [], []
    for path in capture_files(dataset):
        if path.endswith(".json"):
            paths.append(path)
        else:
            errors.append(f"{os.path.basename(path)}: not a capture file")
    if paths:
        with ProcessPoolExecutor(max_workers=min(8, os.cpu_count() or 1)) as pool:
            for name, doc, bad, odd in pool.map(check_file, paths):
                errors += [f"{name}: {e}" for e in bad]
                warnings += [f"{name}: {w}" for w in odd]
                if isinstance(doc, dict):
                    entries.append({"id": str(doc.get("id")), "meta": doc.get("meta")})
    try:
        with open(os.path.join(dataset, "index.json"), encoding="utf-8") as f:
            current = f.read()
    except FileNotFoundError:
        current = None
    if current != index_text(entries):
        errors.append("index.json is out of date: run dataset.py index")
    return errors, warnings, len(paths)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dataset", default=DATASET, help="the dataset directory (default: this repository's)")
    commands = parser.add_subparsers(dest="command", required=True)
    p = commands.add_parser("add", help="file a saved session")
    p.add_argument("session", help="JSON saved from /api/session/<id>, an old profile, or a report's URL")
    p.add_argument("--browser", choices=BROWSERS)
    for field in ALLOWED:
        p.add_argument(f"--{field}", choices=ALLOWED[field] + (("unknown",) if field in UNKNOWN_OK else ()))
    for field in ("version", "engine-version", "os-version", "device", "machine", "captured", "source"):
        p.add_argument(f"--{field}")
    p.add_argument("--caveat", action="append", help="something a reader should know; repeatable")
    commands.add_parser("validate", help="check every capture and the index")
    commands.add_parser("index", help="rewrite index.json")
    args = parser.parse_args()
    if args.command == "index":
        print(f"{write_index(args.dataset)} captures indexed")
        return
    if args.command == "validate":
        errors, warnings, count = validate(args.dataset)
        for w in warnings:
            print(f"warning: {w}", file=sys.stderr)
        for e in errors:
            print(f"error: {e}", file=sys.stderr)
        print(f"{count} captures, {len(errors)} errors, {len(warnings)} warnings")
        sys.exit(1 if errors else 0)
    try:
        if "://" in args.session:
            raw = fetch(args.session)
        else:
            with open(args.session, encoding="utf-8") as f:
                raw = json.load(f)
        path, doc, warnings = add(raw, vars(args), args.dataset)
    except (OSError, ValueError, http.client.HTTPException) as e:
        sys.exit(f"{args.session}: {e}")
    except Refused as e:
        sys.exit(f"Not added:\n  " + str(e).replace("\n", "\n  "))
    print(path)
    print(json.dumps(doc["meta"], indent=2, ensure_ascii=False))
    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)


if __name__ == "__main__":
    main()
