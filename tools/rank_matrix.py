#!/usr/bin/env python3
"""Ranks the Chromium-powered clients of one run by how far they are from plain Chrome.

  python3 tools/rank_matrix.py captures/matrix/<run> [--real captures/matrix/<real-display run>]

Three tiers, in order:

1. Run by hand: browsers launched as a person would (launch.py raw:), no automation attached.
2. Perfect automation: automation tools with nothing left that sets them apart from plain Chrome.
3. The rest.

Within each tier, a client a real site check catches ranks below one it doesn't. A check is "caught"
when BotRefund would rule BOT (direct automation) or reach a tamper axis of 60, an epsilonscan.to
check fires, Brotector's average score is above 0.4 (where its page turns red), the client's own
claims disagree, or the matrix's tells fire. After that comes the
number of differences from Chrome: TLS and HTTP/2 layers, request kinds whose header order differs,
page measurements, Chrome features, and BotRefund flags plain Chrome doesn't also show.

Harness artifacts are not counted. "Visible but not focused" is dropped for a client that had focus
in the --real run: under Xvfb, Openbox doesn't focus the windows some drivers open, while a real
desktop does.
"""
import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chromium_matrix as cm  # noqa: E402

AUTOMATION_PREFIXES = ("bun-", "node-", "deno-", "py-", "pyu-")
FOCUS = "visible but not focused"


def focused_in(run, name):
    """True when the client had focus in another run, None when that run lacks it."""
    if not run:
        return None
    p = os.path.join(run, f"{name}-session.json")
    if not os.path.exists(p):
        return None
    e = (cm.vendor(json.load(open(p)), "epsilon") or {}).get("chrome") or {}
    return None if "focus_mismatch" not in e else not e["focus_mismatch"]


def score(run, name, path, s, base_path, base, real):
    _, bad = cm.identity(s)
    cells, items = cm.against(base_path, path)
    net = [c for c, layer in zip(cells, ("TLS", "HTTP/2", "header order")) if c != "·"]
    net_labels = [f"{layer} {c}" for c, layer in zip(cells, ("TLS", "HTTP/2", "header order")) if c != "·"]
    chrome = cm.chrome_tells(s, base) or []
    eps = cm.epsilon_tells(s) or []
    artifacts = []
    if FOCUS in eps and focused_in(real, name):
        eps = [e for e in eps if e != FOCUS]
        artifacts.append("not focused under Xvfb only")
    b = cm.vendor(s, "botrefund") or {}
    # Compared without their numbers: "5.5x slower" on Chrome is the same flag as "6.11x" here.
    shape = lambda f: re.sub(r"[\d.]+", "#", f)  # noqa: E731
    plain = {shape(f) for f in (cm.vendor(base, "botrefund") or {}).get("flags") or []}
    br = [f for f in b.get("flags") or [] if shape(f) not in plain]
    votes = b.get("votes") or {}
    tells = cm.tells(s, base)
    caught = []
    if votes.get("direct_automation"):
        caught.append("BotRefund: BOT (direct automation)")
    elif (votes.get("tamper_axis") or 0) >= 60:
        caught.append(f"BotRefund: tamper {votes['tamper_axis']}")
    if eps:
        caught.append("epsilonscan.to: " + "; ".join(eps))
    bro = cm.brotector_tells(s)
    if bro and bro["avg_score"] > cm.BROTECTOR_CAUGHT:
        caught.append(f"Brotector: score {bro['avg_score']} ({'; '.join(bro['names'])})")
    if bad:
        caught.append("claims disagree: " + "; ".join(bad))
    if tells:
        caught.append("tells: " + "; ".join(tells))
    differences = len(net) + len(items) + len(chrome) + len(br)
    return {
        "name": name, "hand": not name.startswith(AUTOMATION_PREFIXES), "caught": caught,
        "differences": differences, "network": net_labels, "page": items, "chrome": chrome, "botrefund": br,
        "artifacts": artifacts,
    }


def cell(xs, n=3):
    return "; ".join(x.replace("|", "/") for x in xs[:n]) + (f" (+{len(xs) - n})" if len(xs) > n else "") if xs else "·"


TITLES = {1: "Run by hand", 2: "Perfect automation: nothing sets them apart from Chrome", 3: "The rest"}


def tier(r):
    return 1 if r["hand"] else 2 if not r["caught"] and not r["differences"] else 3


def rank(run, real=None):
    """Every Chromium-powered client of a run, scored, with its tier, in rank order."""
    base_path = os.path.join(run, "chrome-session.json")
    base = json.load(open(base_path))
    rows = []
    for f in sorted(os.listdir(run)):
        if not f.endswith("-session.json"):
            continue
        name, path = f[: -len("-session.json")], os.path.join(run, f)
        s = json.load(open(path))
        if cm.chromium_powered(name, s):
            r = score(run, name, path, s, base_path, base, real)
            r["tier"] = tier(r)
            rows.append(r)
    rows.sort(key=lambda r: (r["tier"], len(r["caught"]) > 0, len(r["caught"]), r["differences"], r["name"]))
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("run")
    ap.add_argument("--real", help="a real-display run, to tell harness artifacts from tells")
    a = ap.parse_args()
    rows = rank(a.run, a.real)
    out = [f"# Ranking of the Chromium-powered clients, `{os.path.basename(a.run.rstrip('/'))}`", "",
           "Made by `tools/rank_matrix.py`" + (f", with `{os.path.basename(a.real.rstrip('/'))}` to tell harness artifacts apart" if a.real else "") + ".", ""]
    n = 0
    for t in (1, 2, 3):
        group = [r for r in rows if r["tier"] == t]
        out += [f"## {TITLES[t]}", ""]
        if not group:
            out += ["None.", ""]
            continue
        out += ["| # | Client | Caught by | Differences | Network | Page | Chrome features | BotRefund flags |",
                "| --- | --- | --- | --- | --- | --- | --- | --- |"]
        for r in group:
            n += 1
            name = r["name"] + (f" ({', '.join(r['artifacts'])})" if r["artifacts"] else "")
            out.append(f"| {n} | {name} | {cell(r['caught'], 2)} | {r['differences']} | {cell(r['network'])} | "
                       f"{cell(r['page'])} | {cell(r['chrome'], 2)} | {cell(r['botrefund'], 2)} |")
        out.append("")
    print("\n".join(out))


if __name__ == "__main__":
    main()
