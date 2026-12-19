#!/usr/bin/env python3
"""Writes captures/matrix/results.json, which the server shows at /runs when started with -captures.

  python3 tools/results_site.py [-o captures/matrix/results.json]
  fp -captures captures/matrix          # then open https://localhost:8443/runs

Every run with a plain Chrome session (<run>/chrome-session.json) is included, ranked by
rank_matrix.rank. Xvfb runs use the real-display run of the same kind to tell harness artifacts
apart.
"""
import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chromium_matrix as cm  # noqa: E402
import matrix_report as mr  # noqa: E402
import rank_matrix as rm  # noqa: E402

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MATRIX = os.path.join(HERE, "captures", "matrix")
REAL = os.path.join(MATRIX, "2026-12-16-laptop-realdisplay-chrome")


def navigation(s):
    r = s["requests"].get("navigation") or {}
    return {"ja4": r.get("ja4") or "", "akamai": r.get("akamai") or "", "http": r.get("http_version") or ""}


def short(v, n=160):
    """A flattened value (JSON text) as it reads in the page, cut to n characters."""
    v = "missing" if v is None else v
    return v if len(v) <= n else v[: n - 1] + "…"


def page_values(base_path, path):
    """Each page measurement that differs from plain Chrome, with both values: what the ranking's
    "page" items stand for."""
    a, b = mr.view(base_path), mr.view(path)
    keys = [k for k in mr.differences(a, b) if not k.startswith("requests.") and not mr.WINDOW.search(k)]
    return [{"key": re.sub(r"^probes\.", "", k), "chrome": short(a.get(k)), "client": short(b.get(k))} for k in keys]


def clicked_by(run):
    """How each driver clicked the widget's checkbox, from run.log's "OK <name> <sid> click=<how>"."""
    log = os.path.join(run, "run.log")
    if not os.path.exists(log):
        return {}
    out = {}
    for line in open(log, errors="replace"):
        m = re.match(r"OK\s+(\S+)\s+[0-9a-f]{32}\s+click=(.*)", line)
        if m:
            out[m[1]] = m[2].strip()
    return out


def failures(run):
    log = os.path.join(run, "run.log")
    if not os.path.exists(log):
        return []
    out = {}
    for line in open(log, errors="replace"):
        m = re.match(r"(OK|FAIL)\s+(\S+?):?\s+(.*)", line)
        if m:
            name = m[2]
            out[name] = None if m[1] == "OK" else m[3].strip()[:160]
    return sorted((n, why) for n, why in out.items() if why is not None)


def run_data(run):
    real = REAL if "xvfb" in os.path.basename(run) and os.path.isdir(REAL) else None
    base_path = os.path.join(run, "chrome-session.json")
    base = json.load(open(base_path))
    base_nav = navigation(base)
    full = ((base["client"]["probes"].get("high_entropy_user_agent") or {}).get("high") or {}).get("fullVersionList") or []
    version = next((b["version"] for b in full if b["brand"] == "Chromium"), "?")
    clients = []
    how = clicked_by(run)
    for i, r in enumerate(rm.rank(run, real), 1):
        path = os.path.join(run, f"{r['name']}-session.json")
        s = json.load(open(path))
        claim, bad = cm.identity(s)
        b = cm.vendor(s, "botrefund") or {}
        v = b.get("votes") or {}
        clients.append({
            **r, "rank": i, "claim": claim, "identity": bad, "nav": navigation(s),
            "headers": cm.header_changes(base, s), "page_values": page_values(base_path, path), "tells": cm.tells(s, base),
            "epsilon": cm.epsilon_tells(s), "chrome_all": cm.chrome_tells(s, base),
            "brotector": cm.brotector_tells(s),
            "botrefund_all": b.get("flags"),
            "votes": None if not b else {
                "tamper": v.get("tamper") or [], "tamper_axis": v.get("tamper_axis") or 0,
                "direct": bool(v.get("direct_automation")), "ai_agent": v.get("ai_agent") or [],
                "ai_agent_axis": v.get("ai_agent_axis") or 0, "scraper_infra": v.get("scraper_infra") or [],
            },
            "user_agent": (s["client"].get("probes", {}).get("environment") or {}).get("userAgent", ""),
            # The widget click as the page saw it, and how the driver made it (None before 2026-12-19).
            "click": s["client"].get("click"), "clicked_by": how.get(r["name"]),
        })
    return {
        "name": os.path.basename(run.rstrip("/")), "real": os.path.basename(real) if real else None,
        "chromium": version, "base_nav": base_nav, "clients": clients, "failures": failures(run),
        "has_botrefund": any(c["votes"] is not None for c in clients),
        "has_epsilon": any(c["epsilon"] is not None for c in clients),
        "has_brotector": any(c["brotector"] is not None for c in clients),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("-o", default=os.path.join(MATRIX, "results.json"))
    a = ap.parse_args()
    runs = sorted((os.path.join(MATRIX, d) for d in os.listdir(MATRIX)
                   if os.path.exists(os.path.join(MATRIX, d, "chrome-session.json"))), reverse=True)
    data = {"runs": [run_data(r) for r in runs], "tiers": rm.TITLES}
    # The newest run with every check comes first.
    data["runs"].sort(key=lambda r: (not r["has_botrefund"], not r["has_epsilon"]))
    with open(a.o, "w") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{a.o}: {len(data['runs'])} runs, {sum(len(r['clients']) for r in data['runs'])} client sessions")


if __name__ == "__main__":
    main()
