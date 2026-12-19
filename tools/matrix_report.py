"""Compares each client of a matrix run with a plain launch of the same browser in the same run.

Every automated target is matched with its control: the same browser binary started directly, with
no automation attached (launch.py raw:<browser>). Whatever differs from the control comes from the
tool. Fields that differ between two plain launches of one browser are left out as noise, and window
and viewport sizes are one group, since every tool opens its own default window.

  python tools/matrix_report.py <run dir> [<run dir> ...]  > report.md

A run dir holds the <target>-session.json files run_all.sh saved.
"""
import difflib
import json
import os
import re
import sys

# Fields that change between two plain launches of the same browser on the same machine.
NOISE = [re.compile(p) for p in (
    r"^probes\.performance_entries",
    r"^probes\.websocket_echo\.(round_trips|opened|elapsed|sent|received)$",
    r"^probes\.network_information\.(rtt|effectiveType|downlink)$",
    r"^probes\.image\.effective_type$",
    r"^probes\.audio\.sum$",
    r"^probes\.clock_resolution\.steps$",
)]

# The plain launch each target is compared with: the browser binary it drives.
CHROME = ["pw-chrome-headless", "pw-chrome-headed", "patchright-chrome-headed", "rebrowser-pw-chrome-headed",
          "puppeteer-chrome-headed", "puppeteer-stealth-chrome-headed", "rebrowser-puppeteer-chrome-headed",
          "puppeteer-real-browser-headed", "undetected-browser-headed", "selenium-chrome-headless",
          "selenium-chrome-headed", "nodriver-headed", "zendriver-headed", "seleniumbase-uc-headed",
          "pydoll-headed", "drissionpage-headed", "botasaurus-headed", "undetected-chromedriver-headed",
          "undetected-playwright-headed", "selenium-driverless-headed"]
CONTROL = {t: "chrome" for t in CHROME}
CONTROL.update({
    "chrome-headless": "chrome",
    "pw-chromium-headless-shell": "chromium", "pw-chromium-new-headless": "chromium", "pw-chromium-headed": "chromium",
    "patchright-chromium-headless": "chromium",
    "puppeteer-cft-headless": "cft", "puppeteer-cft-shell": "cft",
    "pw-edge-headed": "edge",
    "pw-firefox-headless": "pw-firefox", "pw-firefox-headed": "pw-firefox",
    "puppeteer-firefox-headless": "firefox", "puppeteer-firefox-headed": "firefox",
    "selenium-firefox-headless": "firefox", "selenium-firefox-headed": "firefox",
    "undetected-geckodriver-headed": "firefox", "firefox-headless": "firefox",
    "camoufox-headless": "camoufox", "camoufox-headed": "camoufox",
})
# Unbranded builds launched plainly apply Chromium's field-trial testing config, which adds a TLS
# extension; frameworks pass --disable-field-trial-config. Their TLS is compared with stable Chrome.
TLS_FROM_CHROME = {"chromium", "cft"}

# The computed style hash follows the top-level window size: equal sizes give equal hashes.
WINDOW = re.compile(r"^(browser\.inner_|probes\.parent_info\.(width|height)|probes\.environment\.window|"
                    r"probes\.document_summary\.has_focus|probes\.computed_style_hash)")


def target_name(file):
    """bun-pw-chrome-headed-session.json -> (pw-chrome-headed, bun-pw-chrome-headed)."""
    name = os.path.basename(file)[: -len("-session.json")]
    return re.sub(r"^(bun|node|deno|py|pyu)-", "", name), name


def flat(v, p=""):
    if isinstance(v, dict):
        out = {}
        for k, x in v.items():
            out.update(flat(x, f"{p}.{k}" if p else k))
        return out
    if isinstance(v, list) and all(not isinstance(x, (dict, list)) for x in v):
        return {p: json.dumps(v)}
    if isinstance(v, list):
        out = {}
        for i, x in enumerate(v):
            out.update(flat(x, f"{p}[{i}]"))
        return out
    return {p: json.dumps(v)}


def order(r):
    """A request's header order. A priority header counts by name only: its urgency follows load
    timing (plain launches of one browser differ in it), as web/headers.js also treats it."""
    return [re.sub(r"^priority: .*", "priority", h) for h in (r or {}).get("order") or []]


def view(path):
    s = json.load(open(path))
    c = s["client"]
    d = flat({"probes": c.get("probes", {}), "browser": c.get("browser"), "engine": c.get("engine")})
    for kind, r in s["requests"].items():
        d[f"requests.{kind}.order"] = json.dumps(order(r))
        for k in ("ja4", "akamai", "http_version"):
            d[f"requests.{kind}.{k}"] = json.dumps(r.get(k))
    for kind in s.get("kinds", []):
        d.setdefault(f"requests.{kind}.order", "null")
    return d


def differences(a, b, skip_tls=False):
    noise = list(NOISE)
    if a.get("engine") == '"gecko"':
        # Firefox adds per-session noise to canvas readouts: two plain launches never match.
        noise.append(re.compile(r"^probes\.graphics\.canvas$"))
    if skip_tls:
        noise.append(re.compile(r"^requests\.[^.]+\.ja4$"))
    return sorted(k for k in set(a) | set(b) if a.get(k) != b.get(k) and not any(n.search(k) for n in noise))


def group(key):
    """probes.environment_audit.automation -> environment_audit.automation; requests.script.order ->
    (headers, script)."""
    if WINDOW.search(key):
        return "window size"
    parts = [re.sub(r"\[\d+\]", "", p) for p in key.split(".")]
    if parts[0] == "requests":
        what = {"order": "headers", "ja4": "TLS", "akamai": "HTTP/2", "http_version": "HTTP version"}.get(parts[2], parts[2])
        return (what, parts[1])
    if parts[0] == "probes" and parts[1] in ("environment", "environment_audit", "graphics", "behavior", "storage",
                                             "document_summary", "isolation", "high_entropy_user_agent") and len(parts) > 2:
        return f"{parts[1]}.{parts[2]}"
    if parts[0] == "probes":
        return parts[1]
    return parts[0]


def summary(keys):
    """Differing keys as a short list: 'headers (navigation, script)' instead of one entry each."""
    plain, per_request = set(), {}
    for k in keys:
        g = group(k)
        if isinstance(g, tuple):
            per_request.setdefault(g[0], set()).add(g[1])
        else:
            plain.add(g)
    items = sorted(plain)
    for what, kinds in sorted(per_request.items()):
        items.append(f"{what} ({'all requests' if len(kinds) > 8 else ', '.join(sorted(kinds))})")
    return items


def bar(s):
    """Height of the browser's own top area: window outer height minus the page's viewport height."""
    p = s["client"].get("probes", {})
    win, parent = (p.get("environment") or {}).get("window"), p.get("parent_info") or {}
    if win and parent.get("height"):
        return win[3] - parent["height"]
    return None


def tells(s, control=None):
    """Signs of automation readable from one session; with a control session, also a browser top
    area taller or shorter than the plain browser's (an infobar, or an emulated viewport)."""
    p = s["client"].get("probes", {})
    env, audit = p.get("environment", {}) or {}, p.get("environment_audit", {}) or {}
    out = []
    if env.get("webdriver"):
        out.append("navigator.webdriver true")
    if audit.get("webdriver_descriptor") == "absent" and s["client"].get("engine") == "gecko":
        out.append("navigator.webdriver deleted")
    if audit.get("automation"):
        out.append("automation globals: " + ", ".join(map(str, audit["automation"]))[:70])
    ua = env.get("userAgent", "")
    if ua and not ua.startswith("Mozilla/5.0"):
        out.append(f"user agent {ua[:30]}")
    if p.get("font_enumeration") == []:
        out.append("no fonts")
    if "Headless" in ua:
        out.append("HeadlessChrome in the user agent")
    worker = (p.get("worker_navigator") or {}).get("userAgent")
    if worker and ua and worker != ua:
        out.append("the worker's user agent differs")
    if (p.get("native_inspection") or {}).get("not_native"):
        out.append("patched natives: " + ", ".join(p["native_inspection"]["not_native"])[:60])
    stack = " ".join((p.get("stack") or {}).get("first", []))
    if re.search(r"pptr:|puppeteer|playwright|__selenium|evaluat", stack, re.I):
        out.append("automation frame in error stacks")
    nav = (s["requests"].get("navigation") or {}).get("order") or []
    header = next((h.split(": ", 1)[1] for h in nav if h.startswith("accept-language: ")), "")
    locale = (p.get("intl") or {}).get("locale", "")
    if header and locale and not header.lower().startswith(locale.lower()[:2]):
        out.append(f"Accept-Language {header.split(',')[0]} against an {locale} locale")
    mine, theirs = bar(s), bar(control) if control else None
    if mine is not None and theirs is not None and abs(mine - theirs) > 8:
        what = "an infobar" if 0 < mine - theirs < 80 else "an emulated viewport"
        out.append(f"top area {mine - theirs:+d} px against the plain browser ({what})")
    return out


def header_changes(control, target):
    """The header lines that differ, per request kind: '-' only in the control, '+' only in the target."""
    out = []
    for kind in sorted(set(control["requests"]) | set(target["requests"])):
        a, b = order(control["requests"].get(kind)), order(target["requests"].get(kind))
        lines = [line for line in difflib.unified_diff(a, b, lineterm="", n=0)
                 if line[:1] in "+-" and not line.startswith(("+++", "---"))]
        if lines:
            out.append(f"{kind}: " + ", ".join(f"`{line[:90]}`" for line in lines))
    return out


def run(run_dir):
    sessions = {}
    for f in sorted(os.listdir(run_dir)):
        if f.endswith("-session.json"):
            target, full = target_name(f)
            sessions[full] = (target, os.path.join(run_dir, f))
    raw = {t: path for full, (t, path) in sessions.items() if full == t}
    plain, rows, details = [], [], []
    for full, (target, path) in sorted(sessions.items()):
        s = json.load(open(path))
        control = CONTROL.get(target)
        if full == target and control is None:
            plain.append(full + (f" ({'; '.join(tells(s))})" if tells(s) else ""))
            continue
        ctl = json.load(open(raw[control])) if control in raw else None
        if ctl is not None:
            items = summary(differences(view(raw[control]), view(path), skip_tls=control in TLS_FROM_CHROME))
            if control in TLS_FROM_CHROME and "chrome" in raw:
                tls = [k for k in differences(view(raw["chrome"]), view(path)) if k.endswith(".ja4")]
                items += summary(tls)
            changes = header_changes(ctl, s)
            if changes:
                details.append(f"- **{full}** — " + "; ".join(changes))
        else:
            items = None
        t = tells(s, ctl)
        no_window = [i for i in items or [] if i != "window size"]
        score = (len(t), len(no_window), full)
        cell = "—" if items is None else (", ".join(items) if items else "**nothing**")
        rows.append((score, f"| {full} | {control or '—'} | {cell} | {'; '.join(t) or '—'} |"))
    out = [f"### {os.path.basename(run_dir.rstrip('/'))}", "",
           "Plain launches (the controls): " + ", ".join(plain) + ".", "",
           "| Client | Compared with | Differs from it in | Tells on its own |", "| --- | --- | --- | --- |"]
    out += [r[1] for r in sorted(rows)]
    if details:
        out += ["", "Header lines that differ from the control (`-` control only, `+` client only):", ""] + details
    return "\n".join(out) + "\n"


def facts(path):
    """The values a page sees first, for runs with no plain launch to compare with."""
    s = json.load(open(path))
    p, req = s["client"].get("probes", {}), s["requests"]
    env, intl = p.get("environment") or {}, p.get("intl") or {}
    ua = env.get("userAgent", "")
    version = re.search(r"(Chrome|Firefox|Version)/(\d+)", ua)
    gl = ((p.get("graphics") or {}).get("webgl") or {}).get("renderer") or "none"
    gl = re.sub(r"^ANGLE \((.*)\)$", r"\1", gl)
    nav = (req.get("navigation") or {}).get("order") or []
    lang = next((h.split(": ", 1)[1].split(",")[0] for h in nav if h.startswith("accept-language: ")), "—")
    storage = any("sec-fetch-storage-access: active" in h for h in (req.get("challenge_post") or {}).get("order") or [])
    screen, window = env.get("screen") or [None] * 6, env.get("window") or [None] * 4
    return [
        f"{version.group(1)} {version.group(2)}" if version else ua[:20],
        "yes" if env.get("webdriver") else "no",
        "; ".join(tells(s)) or "—",
        f"{screen[0]}×{screen[1]} @{screen[5]}",
        f"{window[2]}×{window[3]}",
        gl[:40],
        str(len(p.get("font_enumeration") or [])),
        f"{intl.get('time_zone', '?')}, {intl.get('locale', '?')}, {lang}",
        "yes" if storage else "no",
        (req.get("navigation") or {}).get("ja4") or "—",
    ]


def profile(run_dirs):
    out = ["| Client | Browser | webdriver | Tells | Screen | Window | WebGL | Fonts | Time zone, locale, Accept-Language | Storage-access header | JA4 (navigation) |",
           "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"]
    for spec in run_dirs:
        # <dir> for every session in it, or <dir>:<name>,<name> for some.
        d, _, names = spec.partition(":")
        files = sorted(f for f in os.listdir(d) if f.endswith("-session.json"))
        if names:
            files = [f"{n}-session.json" for n in names.split(",")]
        for f in files:
            out.append(f"| {f[:-len('-session.json')]} | " + " | ".join(facts(os.path.join(d, f))) + " |")
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    if sys.argv[1] == "--profile":
        print(profile(sys.argv[2:]))
    else:
        print("\n".join(run(d) for d in sys.argv[1:]))
