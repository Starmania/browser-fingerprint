#!/usr/bin/env python3
"""The Chromium-powered subset of the client matrix, measured against Chrome.

  python3 tools/chromium_matrix.py captures/matrix/<run> [...] > captures/matrix/chromium.md

For each run it keeps the clients whose page ran on Chromium (Chrome and its channels, Chromium, Chrome
for Testing, Edge, Brave, Opera, every automation tool and headless mode driving one of them, and
Android Chrome and WebView), leaving out Vivaldi and Lightpanda, which only claims Chromium. Then:

1. Identity: whether what a client says about itself agrees across the places it says it. The user
   agent, the sec-ch-ua headers on every request, navigator.userAgentData, the worker's navigator,
   navigator.platform and vendor, Accept-Language against navigator.language.
2. Against Chrome: what differs from plain Chrome in the same run, by layer (TLS, HTTP/2, header
   order per request kind, then the page's own measurements), with window size left out. Runs with
   no plain Chrome are compared with the published baseline of the same platform (reference/).
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from matrix_report import differences, order, summary, tells, view  # noqa: E402
import difflib  # noqa: E402

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXCLUDED = re.compile(r"vivaldi|lightpanda")
BRAND = re.compile(r'"([^"]+)";v="([^"]+)"')
GREASE_BRAND = re.compile(r"not.a.brand", re.I)
# The user agent token each vendor adds after Chrome's, and the brand it puts in sec-ch-ua.
VENDOR = [("Edg/", "Microsoft Edge"), ("OPR/", "Opera"), ("HeadlessChrome/", "HeadlessChrome"), ("; wv)", "Android WebView")]


def chromium_powered(name, s):
    return s["client"].get("engine") == "chromium" and not EXCLUDED.search(name)


def header(req, name):
    for h in (req or {}).get("headers") or []:
        n, _, v = h.partition(": ")
        if n == name:
            return v
    return None


def brands_of(value):
    return [(b, v) for b, v in BRAND.findall(value or "")]


def identity(s):
    """What the client claims, and every place the claims disagree."""
    p = s["client"].get("probes", {}) or {}
    env, worker = p.get("environment") or {}, p.get("worker_navigator") or {}
    he = p.get("high_entropy_user_agent") or {}
    high = he.get("high") or {}
    nav = s["requests"].get("navigation") or {}
    ua = env.get("userAgent") or header(nav, "user-agent") or ""
    ch = brands_of(header(nav, "sec-ch-ua"))
    js = [(b["brand"], b["version"]) for b in he.get("brands") or []]
    full = [(b["brand"], b["version"]) for b in high.get("fullVersionList") or []]
    bad = []

    if header(nav, "user-agent") and env.get("userAgent") and header(nav, "user-agent") != env["userAgent"]:
        bad.append("User-Agent header ≠ navigator.userAgent")
    if worker.get("userAgent") and worker["userAgent"] != ua:
        bad.append("worker userAgent ≠ page")
    if worker.get("platform") and worker["platform"] != env.get("platform"):
        bad.append(f"worker platform {worker['platform']!r} ≠ page {env.get('platform')!r}")

    # Client hints: the header against the API, and the header on every request against the first.
    if ch and js and ch != js:
        bad.append("sec-ch-ua ≠ userAgentData.brands")
    if not ch and js:
        bad.append("no sec-ch-ua header, but userAgentData.brands is set")
    sent = {}
    for kind, r in s["requests"].items():
        v = header(r, "sec-ch-ua")
        if v is not None:
            sent.setdefault(v, []).append(kind)
    if len(sent) > 1:
        odd = sorted(sent.items(), key=lambda kv: len(kv[1]))[0]
        bad.append(f"sec-ch-ua changes between requests ({', '.join(odd[1])})")
    if full and js and [b for b, _ in full] != [b for b, _ in js]:
        bad.append("fullVersionList brands ≠ brands")
    for b, v in full:
        short = dict(js).get(b)
        if short and v.split(".")[0] != short:
            bad.append(f"{b} {v} in fullVersionList but {short} in brands")

    # The user agent's Chrome version and vendor token against the brands.
    m = re.search(r"(?:Headless)?Chrome/(\d+)", ua)
    major = m.group(1) if m else None
    chromium = dict(js or ch).get("Chromium")
    if major and chromium and major != chromium:
        bad.append(f"Chrome/{major} in the user agent, Chromium {chromium} in brands")
    names = {b for b, _ in (js or ch) if not GREASE_BRAND.search(b)}
    for token, brand in VENDOR:
        if (token in ua) != (brand in names) and names:
            bad.append(f"{token.strip('/; )')} {'in' if token in ua else 'not in'} the user agent, "
                       f"{brand} {'in' if brand in names else 'not in'} brands")
    if names and not any(token in ua for token, _ in VENDOR) and not names & {"Google Chrome", "Brave"} and names != {"Chromium"}:
        bad.append(f"no vendor token in the user agent for brands {sorted(names)}")

    # Platform and form factor.
    platform = he.get("platform")
    hdr_platform = (header(nav, "sec-ch-ua-platform") or "").strip('"') or None
    if platform and hdr_platform and platform != hdr_platform:
        bad.append(f"sec-ch-ua-platform {hdr_platform} ≠ userAgentData.platform {platform}")
    os_in_ua = "Android" if "Android" in ua else "Windows" if "Windows" in ua else "macOS" if "Mac OS X" in ua else "Linux" if "Linux" in ua else None
    if platform and os_in_ua and platform != os_in_ua:
        bad.append(f"user agent says {os_in_ua}, userAgentData.platform {platform}")
    np = env.get("platform") or ""
    if os_in_ua in ("Linux", "Android") and np and not np.startswith("Linux"):
        bad.append(f"navigator.platform {np!r} on {os_in_ua}")
    mobile_ua = "Mobile" in ua
    hdr_mobile = header(nav, "sec-ch-ua-mobile")
    if he.get("mobile") is not None and he["mobile"] != mobile_ua:
        bad.append(f"userAgentData.mobile {he['mobile']} with{'' if mobile_ua else 'out'} Mobile in the user agent")
    if hdr_mobile and he.get("mobile") is not None and (hdr_mobile == "?1") != he["mobile"]:
        bad.append(f"sec-ch-ua-mobile {hdr_mobile} ≠ userAgentData.mobile {he['mobile']}")
    if env.get("vendor") not in (None, "Google Inc."):
        bad.append(f"navigator.vendor {env['vendor']!r}")

    lang = (header(nav, "accept-language") or "").split(",")[0].split(";")[0]
    if not lang and env.get("language"):
        bad.append(f"no Accept-Language header, navigator.language {env['language']}")
    if lang and env.get("language") and lang.lower() != env["language"].lower():
        bad.append(f"Accept-Language {lang} ≠ navigator.language {env['language']}")
    if env.get("webdriver"):
        bad.append("navigator.webdriver true")

    claim = ", ".join(f"{b} {dict(full).get(b, v)}" for b, v in (js or ch) if not GREASE_BRAND.search(b)) or ua[:60]
    return claim, bad


LAYERS = [("TLS", re.compile(r"\.ja4$")), ("HTTP/2", re.compile(r"\.akamai$|\.http_version$")),
          ("headers", re.compile(r"\.order$"))]


def against(base, path):
    """Layers of `path` that differ from `base`: per network layer the request kinds, then the rest."""
    keys = [k for k in differences(view(base), view(path)) if k]
    net = {}
    rest = []
    for k in keys:
        for name, rx in LAYERS:
            if k.startswith("requests.") and rx.search(k):
                net.setdefault(name, set()).add(k.split(".")[1])
                break
        else:
            rest.append(k)
    cells = []
    for name, _ in LAYERS:
        kinds = net.get(name)
        cells.append("·" if not kinds else f"{len(kinds)} ({', '.join(sorted(kinds)[:4])}{'…' if len(kinds) > 4 else ''})")
    items = [i for i in summary(rest) if i != "window size"]
    return cells, items


def chrome_tells(s, base):
    """What the Chrome-specific checks (web/chrome.js) show against plain Chrome, in words. None when
    the session predates them."""
    mine, theirs = (s["client"].get("chrome") or {}), (base["client"].get("chrome") or {})
    if not mine.get("top"):
        return None
    out = []
    # Storage partitioning (web/partition.js): a main-site frame nested in the cross-site frame.
    part, base_part = s["client"].get("partition"), base["client"].get("partition")
    if isinstance(part, dict) and isinstance(base_part, dict) and part.get("partitioned") != base_part.get("partitioned"):
        shared = [k[:-7] for k in ("local_shared", "session_shared", "broadcast_shared") if part.get(k)]
        out.append("storage not partitioned (a nested same-site frame shares " + ", ".join(shared) + ")"
                   if shared else f"storage partitioning: {part.get('partitioned')} (Chrome: {base_part.get('partitioned')})")
    for ctx in ("top", "frame"):
        m, b = mine.get(ctx) or {}, theirs.get(ctx) or {}
        where = "" if ctx == "top" else " (frame)"
        if not m:
            continue
        co, bco = m.get("chrome_object") or {}, b.get("chrome_object") or {}
        if co.get("type") != "object":
            out.append(f"no window.chrome{where}")
        elif bco and co.get("keys") != bco.get("keys"):
            out.append(f"window.chrome keys {co.get('keys')}{where}")
        for part in ("csi", "load_times"):
            if co.get("type") == "object" and bco.get(part) and not co.get(part):
                out.append(f"no chrome.{part.replace('_t', 'T')}{where}")
            elif (co.get(part) or {}).get("native") is False:
                out.append(f"chrome.{part} not native{where}")
        if co.get("runtime") and not bco.get("runtime"):
            out.append(f"chrome.runtime present{where}")
        pl, bpl = m.get("plugins") or {}, b.get("plugins") or {}
        if bpl and len(pl.get("plugins") or []) != len(bpl.get("plugins") or []):
            out.append(f"{len(pl.get('plugins') or [])} plugins against {len(bpl.get('plugins') or [])}{where}")
        if bpl and pl.get("pdf_viewer") != bpl.get("pdf_viewer"):
            out.append(f"pdfViewerEnabled {pl.get('pdf_viewer')}{where}")
        bad_shape = [k for k, v in (pl.get("shapes") or {}).items() if v != (bpl.get("shapes") or {}).get(k)]
        if bpl and bad_shape:
            out.append(f"plugin objects differ ({', '.join(bad_shape)}){where}")
        pm, bpm = m.get("permissions") or {}, b.get("permissions") or {}
        states, bstates = pm.get("states") or {}, bpm.get("states") or {}
        q, n = states.get("notifications"), pm.get("notification")
        if q and n and {"default": "prompt"}.get(n, n) != q:
            out.append(f"Notification.permission {n} but query says {q}{where}")
        changed = sorted(k for k in set(states) | set(bstates) if bstates and states.get(k) != bstates.get(k))
        if changed:
            out.append(f"permissions differ: {', '.join(f'{k} {states.get(k)}' for k in changed)}{where}")
        if pm.get("query_native") is False:
            out.append(f"permissions.query not native{where}")
        dv = m.get("devtools") or {}
        if dv.get("stack_read"):
            out.append(f"a DevTools client read a logged error's stack{where}")
        if dv.get("console_not_native"):
            out.append(f"console methods not native: {', '.join(dv['console_not_native'])}{where}")
        if ctx == "top":
            v, bv = m.get("voices") or {}, b.get("voices") or {}
            if isinstance(v, dict) and isinstance(bv, dict) and (v.get("count"), len(v.get("google") or [])) != (bv.get("count"), len(bv.get("google") or [])):
                out.append(f"{v.get('count')} speech voices, {len(v.get('google') or [])} Google (Chrome: {bv.get('count')}, {len(bv.get('google') or [])})")
            w, bw = m.get("widevine") or {}, b.get("widevine") or {}
            if isinstance(w, dict) and isinstance(bw, dict) and w.get("com.widevine.alpha") != bw.get("com.widevine.alpha"):
                out.append(f"Widevine {w.get('com.widevine.alpha')}")
            a, ba = m.get("apis") or {}, b.get("apis") or {}
            extra = sorted(set(a.get("missing") or []) - set(ba.get("missing") or []))
            more = sorted(set(ba.get("missing") or []) - set(a.get("missing") or []))
            if extra:
                out.append("lacks " + ", ".join(extra))
            if more:
                out.append("has " + ", ".join(more) + ", which Chrome lacks")
            if a.get("heap_limit") != ba.get("heap_limit") and ba:
                out.append(f"heap limit {a.get('heap_limit')}")
    return out


def vendor(s, name):
    """A vendor replica's output (web/vendors/): client.vendors.<name>, or client.<name> in sessions
    saved before 2026-12-19."""
    c = s["client"]
    return (c.get("vendors") or {}).get(name, c.get(name))


def epsilon_tells(s):
    """What epsilonscan.to's checks (web/epsilon.js) flag in a session, in words. None when the
    session predates them."""
    e = vendor(s, "epsilon")
    if not isinstance(e, dict):
        return None
    out = []
    a, i, c = e.get("automation") or {}, e.get("integrity") or {}, e.get("chrome") or {}
    if a.get("cdp_formatted_stack"):
        out.append("DevTools protocol attached (logged error's stack formatted)")
    if a.get("prepare_stack_trace_preset"):
        out.append("Error.prepareStackTrace preset")
    if a.get("globals"):
        out.append(f"{len(a['globals'])} automation globals ({a['globals'][0]})")
    for k, label in (("injected_markers", "injected-script markers in"), ("symbol_keys", "tool symbols"),
                     ("native_stashes", "plain objects stashing natives")):
        if a.get(k):
            out.append(f"{label} {', '.join(a[k][:3])}")
    if i.get("to_string_native") is False:
        out.append("Function.prototype.toString replaced")
    if i.get("patched"):
        out.append(f"{len(i['patched'])} watched functions replaced ({i['patched'][0]})")
    if i.get("worker_native") is False:
        out.append("Worker replaced")
    pol = {k: v for k, v in (i.get("pollution") or {}).items() if v}
    if pol:
        out.append("prototype additions: " + ", ".join(f"{k} {v[:3]}" for k, v in pol.items()))
    eng = (e.get("engine") or {}).get("marks")
    if eng is not None and eng != ["v8"]:
        out.append(f"engine marks {eng}")
    if c.get("no_google_voices"):
        out.append(f"Google Chrome with {c.get('voices')} voices, none Google's")
    if c.get("focus_mismatch"):
        out.append("visible but not focused")
    if c.get("frame_in_bar_range"):
        out.append(f"{c['frame'][1]} px above the page (an infobar)")
    if c.get("no_h264_on_desktop_os"):
        out.append("no H.264 on Windows or macOS")
    bad = [k for k, v in (e.get("consistency") or {}).items() if not v.get("ok")]
    if bad:
        out.append("wrong results: " + ", ".join(bad))
    return out


def botrefund_tells(s):
    """What Seatext BotRefund's checks (web/botrefund.js) flag in a session, with how its WASM verdict
    module would weigh them. None when the session predates them."""
    b = vendor(s, "botrefund")
    if not isinstance(b, dict):
        return None
    v = b.get("votes") or {}
    out = list(b.get("flags") or [])
    if v.get("direct_automation"):
        out.insert(0, "**direct automation**")
    if v.get("tamper_axis"):
        out.insert(0, f"tamper axis {v['tamper_axis']}")
    return out


# Brotector's own page turns red above this average score; above it, Brotector has caught the client.
BROTECTOR_CAUGHT = 0.4


def brotector_tells(s):
    """Brotector's detections (web/vendors/brotector/) when the results were sent, and their average
    score as its page shows it. None when the session predates it."""
    b = vendor(s, "brotector")
    if not isinstance(b, dict) or not isinstance(b.get("detections"), list):
        return None
    return {"avg_score": b.get("avg_score") or 0, "names": b.get("names") or []}


def header_changes(base, s):
    """Header lines that differ from the base, with request kinds sharing the same change merged."""
    by_change = {}
    kinds = sorted(set(base["requests"]) | set(s["requests"]))
    for kind in kinds:
        a, b = order(base["requests"].get(kind)), order(s["requests"].get(kind))
        lines = tuple(line for line in difflib.unified_diff(a, b, lineterm="", n=0)
                      if line[:1] in "+-" and not line.startswith(("+++", "---")))
        if lines:
            by_change.setdefault(lines, []).append(kind)
    out = []
    for lines, ks in sorted(by_change.items(), key=lambda kv: -len(kv[1])):
        where = "every request" if len(ks) == len(kinds) else ", ".join(ks)
        out.append(f"{where}: " + ", ".join(f"`{line[:100]}`" for line in lines))
    return out


def baseline_session(s):
    """The published Chrome baseline a run without plain Chrome is compared with."""
    ua = (s["client"].get("probes", {}).get("environment") or {}).get("userAgent", "")
    return "chrome-158-android" if "Android" in ua else "chrome-159-linux"


# Where each published baseline came from, so it can be compared as a session.
BASELINE_SOURCES = {
    "chrome-159-linux": "captures/matrix/2026-12-19-laptop-realdisplay-baseline/chrome-session.json",
    "chrome-158-android": "captures/matrix/2026-11-29-phone-android/android-chrome158-xiaomi-2412DPC0AG-android16-typed-session.json",
}


def run(run_dir):
    files = sorted(f for f in os.listdir(run_dir) if f.endswith("-session.json"))
    sessions = {}
    for f in files:
        s = json.load(open(os.path.join(run_dir, f)))
        name = f[: -len("-session.json")]
        if chromium_powered(name, s):
            sessions[name] = (os.path.join(run_dir, f), s)
    title = os.path.basename(run_dir.rstrip("/"))
    if not sessions:
        return ""
    if "chrome" in sessions:
        base_path, base_label = sessions["chrome"][0], "plain Chrome in this run"
    else:
        first = next(iter(sessions.values()))[1]
        name = baseline_session(first)
        base_path, base_label = os.path.join(HERE, BASELINE_SOURCES[name]), f"the {name} baseline"
    base = json.load(open(base_path))
    base_full = ((base["client"]["probes"].get("high_entropy_user_agent") or {}).get("high") or {}).get("fullVersionList") or []
    base_version = next((b["version"] for b in base_full if b["brand"] == "Chromium"), "?")

    out = [f"## {title}", "", f"{len(sessions)} Chromium-powered clients, compared with {base_label} "
           f"(Chromium {base_version}).", "", "### Identity", "",
           "| Client | Claims | Disagreements |", "| --- | --- | --- |"]
    rows = []
    for name, (path, s) in sessions.items():
        claim, bad = identity(s)
        rows.append(((len(bad) == 0, name), f"| {name} | {claim} | {'; '.join(bad) or '·'} |"))
    out += [r for _, r in sorted(rows)]

    out += ["", f"### Against {base_label}", "",
            "Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own "
            "measurements that differ, window size left out.", "",
            "| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |",
            "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"]
    rows, details = [], []
    for name, (path, s) in sessions.items():
        if os.path.abspath(path) == os.path.abspath(base_path):
            continue
        cells, items = against(base_path, path)
        t = tells(s, base)
        score = (sum(c != "·" for c in cells), len(items), name)
        ct = chrome_tells(s, base)
        ct_cell = "—" if ct is None else "; ".join(ct) or "·"
        et = epsilon_tells(s)
        et_cell = "—" if et is None else "; ".join(et) or "·"
        bt = botrefund_tells(s)
        bt_cell = "—" if bt is None else "; ".join(bt) or "·"
        rows.append((score, f"| {name} | {' | '.join(cells)} | {', '.join(items) or '·'} | {ct_cell} | {et_cell} | {bt_cell} | {'; '.join(t) or '·'} |"))
        changes = header_changes(base, s)
        if changes:
            details.append(f"- **{name}**: " + "; ".join(changes))
    out += [r for _, r in sorted(rows)]
    if details:
        out += ["", "<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>", ""]
        out += details + ["", "</details>"]
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    print("\n".join(filter(None, (run(d) for d in sys.argv[1:]))))
