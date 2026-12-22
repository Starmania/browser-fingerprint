#!/usr/bin/env python3
"""Bisects Chromium snapshot builds (Linux_x64) for the Chrome 159 Wayland click: a mouse event
injected over CDP stops at the parent's <iframe> instead of entering the cross-site frame.
  python3 -I tools/oopif-click/snapshot_bisect.py <good position> <bad position>
Each step downloads one snapshot, runs t.mjs under a headless sway, and deletes the build."""
import json, os, shutil, subprocess, sys, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
WORK = os.path.join(REPO, ".automation", "oopif-click-builds")
API = "https://www.googleapis.com/storage/v1/b/chromium-browser-snapshots/o?delimiter=/&prefix=Linux_x64/{}&fields=prefixes,nextPageToken"


def positions(lo, hi):
    """Snapshot positions in [lo, hi], by listing the bucket's prefixes for each leading digit run."""
    found = set()
    for head in sorted({str(p)[:4] for p in range(lo, hi + 1)}):
        token = ""
        while True:
            url = API.format(head) + (f"&pageToken={token}" if token else "")
            d = json.load(urllib.request.urlopen(url))
            for pre in d.get("prefixes", []):
                n = pre.rstrip("/").split("/")[-1]
                if n.isdigit() and lo <= int(n) <= hi:
                    found.add(int(n))
            token = d.get("nextPageToken")
            if not token:
                break
    return sorted(found)


def test(pos):
    d = os.path.join(WORK, str(pos))
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    z = os.path.join(d, "c.zip")
    url = f"https://storage.googleapis.com/chromium-browser-snapshots/Linux_x64/{pos}/chrome-linux.zip"
    for _ in range(5):
        if subprocess.run(["curl", "-fsSL", "--retry", "3", "-C", "-", "-o", z, url]).returncode == 0:
            break
    zipfile.ZipFile(z).extractall(d)
    os.remove(z)
    chrome = os.path.join(d, "chrome-linux", "chrome")
    for root, _, files in os.walk(d):
        for f in files:
            os.chmod(os.path.join(root, f), 0o755)
    cmd = ["timeout", "150", os.path.join(REPO, "tools/automation/with-sway.sh"), "bash", "-c",
           f"cd {REPO}/.automation/matrix/pup && CHROME_BIN={chrome} SCRATCH=$PWD/.. bun {HERE}/click.mjs"]
    out = subprocess.run(cmd, capture_output=True, text=True, cwd=REPO).stdout
    shutil.rmtree(d, ignore_errors=True)
    verdict = next((l.split()[1] for l in out.splitlines() if l.startswith("VERDICT")), "ERROR")
    version = next((l.split(" ", 1)[1] for l in out.splitlines() if l.startswith("version")), "?")
    print(f"{pos} {version} {verdict}", flush=True)
    if verdict == "ERROR":
        print(out[-800:], flush=True)
    return verdict


lo, hi = int(sys.argv[1]), int(sys.argv[2])
ps = positions(lo, hi)
print(f"{len(ps)} snapshots between {lo} and {hi}", flush=True)
g, b = 0, len(ps) - 1
assert test(ps[g]) == "GOOD", "the first build isn't good"
assert test(ps[b]) == "BAD", "the last build isn't bad"
while b - g > 1:
    m = (g + b) // 2
    v = test(ps[m])
    while v == "ERROR" and m + 1 < b:
        m += 1
        v = test(ps[m])
    if v == "GOOD":
        g = m
    elif v == "BAD":
        b = m
    else:
        break
print(f"FIRST BAD {ps[b]}, LAST GOOD {ps[g]}", flush=True)
