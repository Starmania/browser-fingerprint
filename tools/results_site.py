#!/usr/bin/env python3
"""Writes captures/matrix/results.html: one self-contained page to browse the matrix results.

  python3 tools/results_site.py [-o captures/matrix/results.html]

Every run with a plain Chrome session (<run>/chrome-session.json) is included, ranked by
rank_matrix.rank. Xvfb runs use the real-display run of the same kind to tell harness artifacts
apart. The page needs no server: open the file in a browser.
"""
import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chromium_matrix as cm  # noqa: E402
import rank_matrix as rm  # noqa: E402

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MATRIX = os.path.join(HERE, "captures", "matrix")
REAL = os.path.join(MATRIX, "2026-12-16-laptop-realdisplay-chrome")
TEMPLATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results_site.html")


def navigation(s):
    r = s["requests"].get("navigation") or {}
    return {"ja4": r.get("ja4") or "", "akamai": r.get("akamai") or "", "http": r.get("http_version") or ""}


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
    base = json.load(open(os.path.join(run, "chrome-session.json")))
    base_nav = navigation(base)
    full = ((base["client"]["probes"].get("high_entropy_user_agent") or {}).get("high") or {}).get("fullVersionList") or []
    version = next((b["version"] for b in full if b["brand"] == "Chromium"), "?")
    clients = []
    for i, r in enumerate(rm.rank(run, real), 1):
        s = json.load(open(os.path.join(run, f"{r['name']}-session.json")))
        claim, bad = cm.identity(s)
        b = s["client"].get("botrefund") or {}
        v = b.get("votes") or {}
        clients.append({
            **r, "rank": i, "claim": claim, "identity": bad, "nav": navigation(s),
            "headers": cm.header_changes(base, s), "tells": cm.tells(s, base),
            "epsilon": cm.epsilon_tells(s), "chrome_all": cm.chrome_tells(s, base),
            "botrefund_all": b.get("flags"),
            "votes": None if not b else {
                "tamper": v.get("tamper") or [], "tamper_axis": v.get("tamper_axis") or 0,
                "direct": bool(v.get("direct_automation")), "ai_agent": v.get("ai_agent") or [],
                "ai_agent_axis": v.get("ai_agent_axis") or 0, "scraper_infra": v.get("scraper_infra") or [],
            },
            "user_agent": (s["client"].get("probes", {}).get("environment") or {}).get("userAgent", ""),
        })
    return {
        "name": os.path.basename(run.rstrip("/")), "real": os.path.basename(real) if real else None,
        "chromium": version, "base_nav": base_nav, "clients": clients, "failures": failures(run),
        "has_botrefund": any(c["votes"] is not None for c in clients),
        "has_epsilon": any(c["epsilon"] is not None for c in clients),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("-o", default=os.path.join(MATRIX, "results.html"))
    a = ap.parse_args()
    runs = sorted((os.path.join(MATRIX, d) for d in os.listdir(MATRIX)
                   if os.path.exists(os.path.join(MATRIX, d, "chrome-session.json"))), reverse=True)
    data = {"runs": [run_data(r) for r in runs], "tiers": rm.TITLES}
    # The newest run with every check comes first.
    data["runs"].sort(key=lambda r: (not r["has_botrefund"], not r["has_epsilon"]))
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    page = open(TEMPLATE).read().replace("__DATA__", blob)
    open(a.o, "w").write(page)
    print(f"{a.o}: {len(data['runs'])} runs, {sum(len(r['clients']) for r in data['runs'])} client sessions")


if __name__ == "__main__":
    main()
