"""Runs one client through the test page and prints its session id.

A bare browser opens /?auto&run=<tag> and the page sends its results by itself; the server says
which visit the tag opened (GET /api/run/<tag>). So this runner never looks inside the browser, and
a browser can be collected with no automation attached at all: no WebDriver, no DevTools protocol,
no debugging port. A driver opens /?click&run=<tag>, where the page waits for a click on the
widget's checkbox, as a script facing a challenge widget must, and launch.py prints how it clicked
("click <target>: <how>") on stderr. A driver's visit whose session holds no click fails.
Targets in NO_CLICK, and every target with AUTO=1, get ?auto instead. With CLICK=1 a bare browser
gets ?click too, and waits for a person to tick the box.

  launch.py <kind>:<name>[:headless] [--keep]
    raw:<browser>   the browser binary on a fresh temporary profile, started as a person would.
                    The test CA goes into that profile's own certificate store, so no
                    certificate flag is needed either. A bare <browser> means raw:<browser>.
    bun:<target>, node:<target>, deno:<target>   drive.mjs under that runtime
    py:<target>, pyu:<target>   drive.py in $PY, or in $PY_UNDETECTED for the undetected family
  launch.py manual [--click]  prints a tagged URL and waits until someone opens it anywhere: a
                    phone, or a machine this runner can't start a browser on. The page sends its
                    results by itself, or with --click once someone ticks the widget's checkbox.

A raw browser starts empty and gets the URL WARMUP seconds later (default 5), from a second launch
on the same profile: the way a link opened from another application arrives. Paths come from
env.sh. SANDBOX=0 adds --no-sandbox to Chromium browsers, which shows an infobar and
shrinks the viewport. MAXIMIZE=1 opens raw browsers maximized. --keep leaves the run's temporary directory (profile, stderr.log) in place.
"""
import json
import os
import secrets
import shutil
import signal
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

BASE = os.environ.get("BASE", "https://localhost:8443")
CA = os.environ.get("CA_PEM")
TIMEOUT = float(os.environ.get("TIMEOUT", "90"))
HERE = os.path.dirname(os.path.abspath(__file__))

# family, environment variable holding the binary, extra environment
BROWSERS = {
    "chrome": ("chromium", "CHROME_BIN", {}),
    "chrome-beta": ("chromium", "CHROME_BETA_BIN", {}),
    "cft": ("chromium", "CFT_BIN", {}),
    "chromium": ("chromium", "PW_CHROMIUM_BIN", {}),
    "edge": ("chromium", "EDGE_BIN", {}),
    "brave": ("chromium", "BRAVE_BIN", {}),
    "vivaldi": ("chromium", "VIVALDI_BIN", {}),
    "opera": ("chromium", "OPERA_BIN", {}),
    "firefox": ("firefox", "FIREFOX_BIN", {}),
    "firefox-deb": ("firefox", "FIREFOX_DEB_BIN", {}),
    # Whatever Firefox this system has installed (a deb, or Ubuntu's snap, which fails under Xvfb).
    "firefox-distro": ("firefox", "FIREFOX_DISTRO_BIN", {}),
    "pw-firefox": ("firefox", "PW_FIREFOX_BIN", {}),
    "camoufox": ("firefox", "CAMOUFOX_BIN", {}),
    "mullvad": ("mullvad", "MULLVAD_BIN", {}),
    # Tor Browser is started without Tor: the test server is on loopback, which Tor won't reach.
    # Its own browser surfaces stay, but the network path is not the Tor one.
    "tor": ("tor", "TOR_BIN", {"TOR_SKIP_LAUNCH": "1", "TOR_PROVIDER": "none"}),
}

# Firefox-family prefs that only skip first-run pages, which would otherwise open in front of the
# test and leave its tab in the background. None is visible to a page.
FIRST_RUN = {
    "browser.aboutwelcome.enabled": False,
    "browser.startup.homepage_override.mstone": "ignore",
    "datareporting.policy.firstRunURL": "",
    "datareporting.policy.dataSubmissionPolicyBypassNotification": True,
    "browser.shell.checkDefaultBrowser": False,
    "trailhead.firstrun.didSeeAboutWelcome": True,
}
# Tor and Mullvad Browser keep certificates in memory only, so the test CA in the profile's store
# would be ignored. Certificate storage is not visible to a page.
CERT_DB = {"security.nocertdb": False}
# Tor Browser routes loopback through Tor and asks to connect first; both stop a local test.
TOR_LOCAL = {
    "network.proxy.type": 0,
    "network.proxy.allow_hijacking_localhost": False,
    "extensions.torlauncher.start_tor": False,
    "torbrowser.settings.quickstart.enabled": True,
    # The answer a person gives to "request English pages?", which otherwise waits over the page.
    "privacy.spoof_english": 1,
}


def home_for_chromium(env, root):
    """Chromium on Linux reads certificates from $HOME/.pki/nssdb, not from its profile, so HOME
    moves under root and that store trusts the test CA. The XDG directories stay the user's own, so
    fonts, GTK settings and tool caches (camoufox's browser, for one) are unchanged."""
    real = os.path.expanduser("~")
    env.setdefault("XDG_CONFIG_HOME", os.path.join(real, ".config"))
    env.setdefault("XDG_DATA_HOME", os.path.join(real, ".local", "share"))
    env.setdefault("XDG_CACHE_HOME", os.path.join(real, ".cache"))
    env["HOME"] = os.path.join(root, "home")
    trust(os.path.join(env["HOME"], ".pki", "nssdb"))


def trust(db):
    """Puts the test CA in an NSS certificate database (a profile, or ~/.pki/nssdb for Chromium)."""
    if not CA:
        return
    os.makedirs(db, exist_ok=True)
    subprocess.run(["certutil", "-N", "--empty-password", "-d", f"sql:{db}"], check=True, capture_output=True)
    subprocess.run(["certutil", "-A", "-n", "browser-fingerprint test CA", "-t", "C,,", "-i", CA, "-d", f"sql:{db}"],
                   check=True, capture_output=True)


def maximize(profile):
    """With MAXIMIZE=1, a Firefox-family profile opens its window maximized: the saved window state a
    person's profile has once they have maximized it. Firefox has no command-line switch for it."""
    if os.environ.get("MAXIMIZE") != "1":
        return
    state = {"chrome://browser/content/browser.xhtml": {"main-window": {"sizemode": "maximized"}}}
    with open(os.path.join(profile, "xulstore.json"), "w") as f:
        json.dump(state, f)


def raw(name, profile, url, headless, env):
    """How to start a browser directly, as (start, open): start launches it, and open, run once it
    has settled, hands it the URL the way another application opening a link would. Headless
    browsers get the URL at start. Updates env with what the browser needs."""
    if name not in BROWSERS:
        sys.exit(f"unknown browser {name}; known: {' '.join(BROWSERS)}")
    family, var, extra = BROWSERS[name]
    binary = os.environ.get(var)
    if not binary or not os.path.exists(binary):
        sys.exit(f"{name}: {var} is not set to an existing binary")
    env.update(extra)
    if family == "chromium":
        home_for_chromium(env, profile)
        args = [binary, f"--user-data-dir={profile}/data", "--no-first-run", "--no-default-browser-check",
                "--password-store=basic"]
        if os.environ.get("SANDBOX") == "0":
            args.append("--no-sandbox")
        if headless:
            return args + ["--headless=new", url], None
        if os.environ.get("MAXIMIZE") == "1":
            args.append("--start-maximized")
        if env.get("DISPLAY") and not env.get("WAYLAND_DISPLAY"):
            # Otherwise Chromium finds the desktop's Wayland socket and leaves the virtual display.
            args.append("--ozone-platform=x11")
        # A second launch on the same profile passes the URL to the running browser and exits.
        return args, args + [url]
    trust(profile)
    prefs = dict(FIRST_RUN)
    if os.environ.get("CONSOLE") == "1":
        # Copies the page's console to stderr.log, for finding why a run never sent.
        prefs.update({"devtools.console.stdout.content": True, "browser.dom.window.dump.enabled": True})
    if family in ("tor", "mullvad"):
        prefs.update(CERT_DB)
    if family == "tor":
        prefs.update(TOR_LOCAL)
    with open(os.path.join(profile, "user.js"), "w") as f:
        for k, v in prefs.items():
            f.write(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n")
    maximize(profile)
    if headless:
        return [binary, "--no-remote", "--new-instance", "--profile", profile, "--headless", url], None
    if family == "tor":
        # Tor Browser takes no URL from a second launch, and ignores one on its command line while
        # it is not connected to Tor; it does open its start page. Its first start on a new profile
        # blocks every script while NoScript sets up, so it runs once empty to set the profile up,
        # then starts again on the test page, as for a returning user.
        warm = subprocess.Popen([binary, "--profile", profile], env=env, stdout=subprocess.DEVNULL,
                                stderr=subprocess.DEVNULL, start_new_session=True)
        time.sleep(float(os.environ.get("WARMUP", "5")) * 2)
        os.killpg(warm.pid, signal.SIGTERM)
        try:
            warm.wait(15)
        except subprocess.TimeoutExpired:
            os.killpg(warm.pid, signal.SIGKILL)
        maximize(profile)  # the warm-up run saved its own window state on quitting
        with open(os.path.join(profile, "user.js"), "a") as f:
            f.write(f'user_pref("browser.startup.homepage", {json.dumps(url)});\n')
            f.write('user_pref("browser.startup.page", 1);\n')
        return [binary, "--profile", profile], None
    # Remote opening is keyed by profile, so this never reaches a browser the user has open.
    return [binary, "--profile", profile, "about:blank"], [binary, "--profile", profile, url]


# Targets whose driver doesn't click the widget's checkbox (yet): they get ?auto, like a browser
# launched with no driver. DOM runtimes can't click at all.
NO_CLICK = {"jsdom", "happy-dom", "lightpanda-puppeteer", "pydoll-headed", "drissionpage-headed", "botasaurus-headed",
            "selenium-driverless-headed"}


def driver(kind, name, url):
    """The command for a target run through an automation framework or a JavaScript runtime."""
    mjs, py = os.path.join(HERE, "drive.mjs"), os.path.join(HERE, "drive.py")
    commands = {
        "bun": ["bun", mjs],
        "node": ["node", mjs],
        # Deno resolves packages from node_modules only in "manual" mode, from the package's directory.
        "deno": [os.environ.get("DENO_BIN") or "deno", "run", "-A", "--node-modules-dir=manual", mjs],
        "py": [os.environ.get("PY") or sys.executable, py],
        "pyu": [os.environ.get("PY_UNDETECTED") or sys.executable, py],
    }
    if kind not in commands:
        sys.exit(f"unknown kind {kind}; known: raw {' '.join(commands)}")
    return commands[kind] + [name, url]


def visit_url(run, click):
    """?auto is what a plain visit does, asked for by name: it wins over ?click."""
    return f"{BASE}/?{'click' if click else 'auto'}&run={run}"


def fetch(path):
    ctx = ssl.create_default_context(cafile=CA) if CA else ssl._create_unverified_context()
    with urllib.request.urlopen(f"{BASE}{path}", timeout=5, context=ctx) as r:
        return json.load(r)


def click_mode(sid):
    return (fetch(f"/api/session/{sid}")["client"].get("click") or {}).get("mode")


def poll(run, deadline, proc=None):
    """Waits until the visit opened with this tag has sent its results and made its final form
    request, and returns its id. A page that sent but never posts the form gets FORM_GRACE seconds."""
    sent_at = None
    while time.time() < deadline:
        try:
            got = fetch(f"/api/run/{run}")
            if got["sent"] and sent_at is None:
                sent_at = time.time()
                shot("sent")
            if got.get("done") or sent_at and time.time() - sent_at > float(os.environ.get("FORM_GRACE", "15")):
                return got["id"]
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
        except OSError:
            pass
        if proc and proc.poll() is not None:
            raise RuntimeError(f"exited with {proc.returncode} before sending")
        time.sleep(0.5)
    raise TimeoutError("timed out before sending")


SHOT_NAME = None


def shot(when):
    """With SHOTS set, saves the screen as SHOTS/<target>-<when>.png. SHOT_CMD, when set, is the
    command that takes it (the path is appended): on a Wayland desktop `import` sees only an empty X
    root, so shot-kms.sh reads the display's framebuffer instead."""
    if not (SHOT_NAME and os.environ.get("SHOTS") and (os.environ.get("DISPLAY") or os.environ.get("SHOT_CMD"))):
        return
    os.makedirs(os.environ["SHOTS"], exist_ok=True)
    path = os.path.join(os.environ["SHOTS"], f"{SHOT_NAME}-{when}.png")
    cmd = os.environ["SHOT_CMD"].split() if os.environ.get("SHOT_CMD") else ["import", "-window", "root"]
    subprocess.run(cmd + [path], capture_output=True)


def kill_run(run):
    """Ends every process started for this run, including browsers a framework moved to their own
    process group: they all inherit FP_RUN in their environment."""
    mark = f"FP_RUN={run}".encode()
    pids = [p for p in os.listdir("/proc") if p.isdigit()] if os.path.isdir("/proc") else []
    for pid in pids:
        try:
            with open(f"/proc/{pid}/environ", "rb") as f:
                if mark in f.read().split(b"\0"):
                    os.kill(int(pid), signal.SIGKILL)
        except OSError:
            pass


def main():
    argv = sys.argv[1:]
    run = secrets.token_hex(16)
    if argv[:1] == ["manual"]:
        click = "--click" in argv
        print(f"open {visit_url(run, click)} {'and tick the box' if click else '(it sends by itself)'}", file=sys.stderr)
        print(poll(run, time.time() + float(os.environ.get("TIMEOUT", "1800"))))
        return
    if not argv or argv[0].startswith("-"):
        sys.exit(__doc__)
    spec = argv[0].split(":")
    if len(spec) == 1:
        spec = ["raw", *spec]
    kind, name, *flags = spec
    global SHOT_NAME
    SHOT_NAME = argv[0].replace(":", "-")
    # Drivers click the widget's checkbox; a bare browser launch and the targets in NO_CLICK can't.
    # CLICK=1 gives a bare browser ?click too, for a person to tick the box.
    clicking = (kind != "raw" or os.environ.get("CLICK") == "1") and name not in NO_CLICK and os.environ.get("AUTO") != "1"
    url = visit_url(run, clicking)
    # A short, per-run temporary directory: Chromium's singleton socket path must fit in 108 bytes,
    # and every profile a framework creates lands here, so removing it cleans the run up.
    tmp = tempfile.mkdtemp(prefix="fpm-", dir="/tmp" if os.path.isdir("/tmp") else None)
    env = dict(os.environ, TMPDIR=tmp, FP_RUN=run)
    if CA:
        # JavaScript runtimes fetch the page's resources themselves; this lets them trust the test CA.
        env.update(NODE_EXTRA_CA_CERTS=CA, DENO_CERT=CA)
    opener = None
    if kind == "raw":
        profile = os.path.join(tmp, "profile")
        os.makedirs(profile)
        args, opener = raw(name, profile, url, "headless" in flags, env)
    else:
        # The Chrome a framework starts trusts the test CA too, so no framework needs
        # --ignore-certificate-errors and the warning bar it brings.
        home_for_chromium(env, tmp)
        args = driver(kind, name, url)
    log_path = os.path.join(tmp, "stderr.log")
    with open(log_path, "w") as log:
        # Frameworks write files where they start (botasaurus: downloaded_files/), so they start in the
        # run's directory. Deno resolves packages from node_modules only from the package directory.
        cwd = os.path.join(os.environ["SCRATCH"], "pup") if kind == "deno" and os.environ.get("SCRATCH") else tmp
        p = subprocess.Popen(args, env=env, stdout=log, stderr=log, start_new_session=True, cwd=cwd)
    try:
        if opener:
            # Let the browser finish starting: extensions such as NoScript block every script on a
            # page that arrives before they have loaded their policy.
            time.sleep(float(os.environ.get("WARMUP", "5")))
            try:
                with open(log_path, "a") as log:
                    subprocess.run(opener, env=env, stdout=log, stderr=log, timeout=30)
            except subprocess.TimeoutExpired:
                raise RuntimeError("the running browser did not take the URL") from None
            # What the browser shows once it was handed the URL: the page, or whatever kept it away.
            time.sleep(2)
            shot("opened")
        sid = poll(run, time.time() + TIMEOUT, p)
        if clicking and (mode := click_mode(sid)) != "click":
            raise RuntimeError(f"sent without a click (mode {mode})")
        print(sid)
        if clicking and kind != "raw":
            # How the driver clicked (drive.mjs, drive.py): its own element click, or by position.
            with open(log_path, errors="replace") as f:
                how = [line.split("click: ", 1)[1] for line in f.read().splitlines() if line.startswith("click: ")]
            print(f"click {argv[0]}: {how[-1] if how else 'not reported'}", file=sys.stderr)
    except (TimeoutError, RuntimeError) as e:
        shot("failed")
        with open(log_path, errors="replace") as f:
            tail = [line for line in f.read().splitlines() if line.strip()][-3:]
        sys.exit(f"{e}: {' | '.join(tail)[:600]}")
    finally:
        try:
            os.killpg(p.pid, signal.SIGTERM)
            p.wait(5)
        except (ProcessLookupError, subprocess.TimeoutExpired):
            pass
        kill_run(run)
        if "--keep" in argv:
            print(f"kept {tmp}", file=sys.stderr)
        else:
            shutil.rmtree(tmp, ignore_errors=True)
            # A framework's exit handler can recreate its profile directory as it dies.
            time.sleep(0.5)
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
