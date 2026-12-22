"""Control run: plain Chrome started the same way as the headed targets, with no automation framework.

The only additions are a temporary profile, the certificate flag, and a debugging port. The port is
read over plain HTTP to learn the final URL. No DevTools session ever attaches, so the page can't
observe it. usage: control_chrome.py <chrome binary>  (prints the session id)
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

BASE = os.environ.get("BASE", "https://localhost:8443")
PORT = 9377
profile = tempfile.mkdtemp()
p = subprocess.Popen(
    [sys.argv[1], "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--ignore-certificate-errors",
     f"--user-data-dir={profile}", f"--remote-debugging-port={PORT}", BASE + "/?auto"],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    end = time.time() + 90
    while time.time() < end:
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json", timeout=2) as r:
                for t in json.load(r):
                    m = re.search(r"/report/([0-9a-f]{32})", t.get("url", ""))
                    if m:
                        print(m.group(1))
                        sys.exit(0)
        except OSError:
            pass
        time.sleep(0.3)
    sys.exit("timed out")
finally:
    p.terminate()
