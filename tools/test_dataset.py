#!/usr/bin/env python3
"""Tests for dataset.py: uv run python tools/test_dataset.py"""
import copy
import http.server
import json
import os
import ssl
import subprocess
import sys
import tempfile
import threading
import unittest
import unittest.mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dataset as D  # noqa: E402

RUNS = os.path.join(os.path.dirname(HERE), "e2e", "fixtures")
CHROME = os.path.join(RUNS, "2026-12-20-laptop-sway", "chrome-session.json")
PHONE = os.path.join(RUNS, "2026-12-20-phone-android", "android-chrome159-session.json")
VIVALDI = os.path.join(RUNS, "2026-12-20-laptop-sway", "vivaldi-session.json")
FIREFOX = os.path.join(RUNS, "2026-12-20-laptop-sway", "firefox-session.json")
SETUP = {"machine": "laptop", "display": "virtual", "network": "loopback", "launch": "script"}


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


class Scrub(unittest.TestCase):
    def test_real_session(self):
        raw = load(CHROME)
        self.assertTrue(list(D.leftovers(raw)))
        done = D.scrub(raw)
        self.assertEqual(list(D.leftovers(done)), [])
        text = json.dumps(done)
        for secret in (raw["id"], raw["id"][:8], raw["tls"]["client_random"], "localhost", "127.0.0.1", "8443", "run="):
            self.assertNotIn(secret, text)
        self.assertEqual(done["path"], "/?auto")
        self.assertIn("fp-check.example/static/probes.js", done["client"]["probes"]["stack"]["first"][1])
        self.assertEqual(set(raw) - set(done), {"ip"})
        self.assertEqual(set(raw["client"]), set(done["client"]))
        self.assertEqual(raw["id"], load(CHROME)["id"], "the source must not change")

    def test_scrubbing_twice_changes_nothing(self):
        once = D.scrub(load(PHONE))
        self.assertEqual(D.scrub(once), once)

    def test_public_hosts_and_addresses(self):
        raw = {
            "id": "0123456789abcdef0123456789abcdef", "ip": "[2a01:e0a::7]:5000", "path": "/?run=ab12&auto",
            "requests": {"navigation": {"host": "test.dev", "headers": ["x-forwarded-for: 81.2.69.142"]},
                         "iframe": {"host": "check.test.dev:444"}},
            "client": {"a": "at f (https://check.test.dev:444/x.js:3:9)", "b": "wss://test.dev/c", "c": "2a01:e0a::7",
                       "d": "Chrome/158.0.0.0", "uaFullVersion": "16.1.2.3", "e": '"Chromium";v="24.1.0.2"',
                       "p0f": "6:64+?:0:65476:65476,10:mss,sok,ts,nop,ws::0", "f": "mytest.dev.example"},
        }
        done = D.scrub(raw)
        self.assertEqual(done["path"], "/?auto")
        self.assertEqual(done["requests"]["navigation"], {"host": "fp.example", "headers": ["x-forwarded-for: 192.0.2.1"]})
        self.assertEqual(done["client"], dict(raw["client"], a="at f (https://fp-check.example/x.js:3:9)",
                                              b="wss://fp.example/c", c="2001:db8::1"))
        self.assertEqual(list(D.leftovers(done)), [])

    def test_leftovers_are_found(self):
        for value in ("https://localhost/x", "at a (https://10.0.0.5:8443/x.js:1:2)", "::1", "192.168.1.20",
                      "https://real.site.dev/", "/?auto&run=ab", "/c/0123456789abcdef0123456789abcdef/form",
                      "x-fp-token: c01234567", "file:///home/someone/x", "https://fp.example:8443/", ":authority: x.test",
                      "candidate:1 1 udp 2 host.local 46988 typ host", "printer.lan"):
            self.assertTrue(list(D.leftovers({"k": [value]})), value)
        for key in ("src_ip", "dst_port", "client_random", "session_id"):
            self.assertTrue(list(D.leftovers({"x": {key: 1}})), key)
        for value in ("158.0.0.0", "Chrome/158.0.8127.88", "0.0.0.0", "192.0.2.1", "https://fp.example/c/:sid/form",
                      "com.widevine.alpha", "12:30:45", "a::before"):
            self.assertEqual(list(D.leftovers({"k": value})), [], value)


class Add(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = self.tmp.name

    def files(self):
        return sorted(os.listdir(os.path.join(self.dir, "captures"))) if os.path.isdir(
            os.path.join(self.dir, "captures")) else []

    def refuse(self, raw, given):
        with self.assertRaises(D.Refused) as caught:
            D.add(raw, given, self.dir)
        self.assertEqual(self.files(), [])
        return str(caught.exception)

    def test_reads_what_the_session_proves(self):
        _, doc, warnings = D.add(load(PHONE), dict(SETUP, machine="phone", display="phone", network="tunnel"), self.dir)
        meta = doc["meta"]
        self.assertEqual(doc["id"], "chrome-159-android-20261220-phone")
        self.assertEqual(meta["browser"], {"name": "chrome", "channel": None, "version": "159.0.8154.107", "package": None})
        self.assertEqual(meta["os"], {"name": "android", "version": "16", "arch": None})
        self.assertEqual((meta["device"], meta["click"], meta["form"]), ("2412DPC0AG", "touch", "phone"))
        self.assertEqual(meta["caveats"], ["no speech voices at load, 92 after the click"])
        self.assertEqual((meta["partial"], warnings), ([], []))

    def test_refuses_to_guess(self):
        reasons = self.refuse(load(CHROME), {})
        for field in ("machine", "display", "network", "launch"):
            self.assertIn(f"missing --{field}", reasons)
        for field in ("browser", "version", "click", "captured"):
            self.assertNotIn(f"missing --{field}", reasons)
        raw = load(FIREFOX)
        del raw["client"]["second"], raw["client"]["click"]
        raw["path"] = "/"
        reasons = self.refuse(raw, SETUP)
        self.assertIn("missing --captured", reasons)
        self.assertIn("missing --click", reasons)

    def test_refuses_what_the_session_contradicts(self):
        for flag, value in (("version", "157.0.1.2"), ("os", "windows"), ("click", "pointer"), ("network", "lan"),
                            ("captured", "2026-01-01"), ("engine", "gecko")):
            self.assertIn(f"--{flag} {value}", self.refuse(load(CHROME), dict(SETUP, **{flag: value})))

    def test_refuses_leftovers(self):
        raw = load(CHROME)
        raw["client"]["probes"]["extra"] = "/home/someone/file and https://other.site.dev/"
        reasons = self.refuse(raw, SETUP)
        self.assertIn("home directory", reasons)
        self.assertIn("other.site.dev", reasons)

    def test_unknown_becomes_null(self):
        _, doc, _ = D.add(load(CHROME), dict(SETUP, launch="unknown"), self.dir)
        self.assertIsNone(doc["meta"]["launch"])

    def test_browser_that_names_itself_chrome(self):
        _, doc, _ = D.add(load(VIVALDI), dict(SETUP, browser="vivaldi"), self.dir)
        self.assertEqual(doc["id"], "vivaldi-156-linux-20261220-laptop")
        self.assertEqual(doc["meta"]["caveats"], ["client hints name it chrome 156.0.8078.161"])

    def test_never_overwrites(self):
        ids = [D.add(load(CHROME), SETUP, self.dir)[1]["id"] for _ in range(3)]
        base = "chrome-158-linux-20261220-laptop"
        self.assertEqual(ids, [base, f"{base}-2", f"{base}-3"])
        self.assertEqual(len(self.files()), 3)
        self.assertEqual([e["id"] for e in load(os.path.join(self.dir, "index.json"))], ids)
        self.assertEqual(D.validate(self.dir), ([], [], 3))

    def test_odd_captures_are_kept_with_a_caveat(self):
        raw = load(CHROME)
        raw["client"]["gate"]["engine"] = "gecko"
        _, doc, _ = D.add(raw, SETUP, self.dir)
        self.assertEqual(doc["meta"]["caveats"], ["the engine is gecko, the user agent says chromium"])
        self.assertEqual(doc["meta"]["engine"], {"name": "gecko", "version": None})

    def test_driven_browsers_are_refused(self):
        for section, key, value in (("environment", "webdriver", True), ("environment_audit", "automation", ["cdc_x"])):
            raw = load(CHROME)
            raw["client"]["probes"][section][key] = value
            with self.assertRaisesRegex(D.Refused, "driven browser"):
                D.add(raw, SETUP, self.dir)
        self.assertEqual(self.files(), [])

    def test_old_profile(self):
        s = load(CHROME)
        profile = dict({k: v for k, v in s["client"].items() if k not in ("click", "gate")}, answers=None, transport={
            "headers": {"User-Agent": s["user_agent"]},
            "requests": {"headers": {"navigation": s["requests"]["navigation"]["order"]}, "weights": {"0": 256}}})
        self.assertIn("missing --click", self.refuse(profile, dict(SETUP, source="test")))
        _, doc, _ = D.add(profile, dict(SETUP, click="unknown", source="test"), self.dir)
        self.assertEqual(doc["meta"]["partial"], ["tls", "http2", "tcpip", "headers", "click", "gate"])
        self.assertEqual(D.validate(self.dir)[0], [])

    def test_command_line(self):
        cmd = [sys.executable, os.path.join(HERE, "dataset.py"), "--dataset", self.dir]
        flags = [f"--{k}={v}" for k, v in SETUP.items()]
        self.assertIn("missing --machine", subprocess.run(cmd + ["add", CHROME], capture_output=True, text=True).stderr)
        self.assertEqual(subprocess.run(cmd + ["add", CHROME, *flags], capture_output=True).returncode, 0)
        self.assertEqual(subprocess.run(cmd + ["validate"], capture_output=True).returncode, 0)
        os.remove(os.path.join(self.dir, "index.json"))
        self.assertEqual(subprocess.run(cmd + ["validate"], capture_output=True).returncode, 1)
        self.assertEqual(subprocess.run(cmd + ["index"], capture_output=True).returncode, 0)
        self.assertEqual(subprocess.run(cmd + ["validate"], capture_output=True).returncode, 0)


class Collector2(unittest.TestCase):
    """Sections collector 2 no longer records aren't missing; the others still are."""

    def session(self, **client):
        raw = load(CHROME)
        for k in ("timeline", "challenge_page_timeline", "intervals", "orchestrator", "vendors", "before_click", "after_click"):
            raw["client"].pop(k, None)
        raw["client"].update(collector=2, click={"mode": "auto"})
        raw["client"].update(client)
        return raw

    def test_partial(self):
        self.assertEqual(D.lacking(self.session()), [])
        self.assertEqual(D.lacking(self.session(click={"mode": "click", "via": "pointer"})), ["after_click", "before_click"])
        self.assertEqual(D.lacking(self.session(probes=None)), ["probes"])
        self.assertEqual(len(D.lacking(self.session(collector=None))), 7)
        with tempfile.TemporaryDirectory() as tmp:
            _, doc, _ = D.add(self.session(), SETUP, tmp)
            self.assertEqual(doc["meta"]["partial"], [])
            self.assertEqual(D.validate(tmp)[0], [])


class Fetch(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cert, key = (os.path.join(cls.tmp.name, n) for n in ("cert.pem", "key.pem"))
        subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost",
                        "-keyout", key, "-out", cert], check=True, capture_output=True)
        with open(CHROME, "rb") as f:
            body = f.read()

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                good = self.path == f"/api/session/{'a' * 32}"
                moved = self.path == f"/api/session/{'b' * 32}"
                self.send_response(200 if good else 302 if moved else 404)
                if moved:
                    self.send_header("Location", f"/api/session/{'a' * 32}")
                self.end_headers()
                self.wfile.write(body if good else b"no")

            def log_message(self, *_):
                pass

        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cert, key)
        cls.server.socket = context.wrap_socket(cls.server.socket, server_side=True)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.server_close)
        cls.addClassCleanup(cls.server.shutdown)
        cls.port = cls.server.server_address[1]

    def test_local_report(self):
        for host in ("127.0.0.1", "localhost", "fp-check.localhost"):
            for path in (f"/report/{'a' * 32}", f"/report/{'a' * 32}?ref=x", f"/api/session/{'a' * 32}"):
                self.assertEqual(D.fetch(f"https://{host}:{self.port}{path}"), load(CHROME))

    def test_command_line(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = subprocess.run([sys.executable, os.path.join(HERE, "dataset.py"), "--dataset", tmp, "add",
                                f"https://localhost:{self.port}/report/{'a' * 32}",
                                *[f"--{k}={v}" for k, v in SETUP.items()]], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual(D.validate(tmp)[2], 1)

    def test_refused(self):
        for url in (f"http://localhost:{self.port}/report/{'a' * 32}", f"https://localhost:{self.port}/",
                    f"https://localhost:{self.port}/report/../x", f"https://localhost:{self.port}/report/{'c' * 32}",
                    f"https://localhost:{self.port}/report/{'b' * 32}"):
            with self.assertRaises(D.Refused, msg=url):
                D.fetch(url)

    def test_only_loopback_may_be_self_signed(self):
        for host, local in (("localhost", True), ("fp-check.localhost", True), ("127.0.0.2", True), ("::1", True),
                            ("10.0.0.5", False), ("localhost.example", False), ("fp.example", False)):
            self.assertEqual(D.is_loopback(host), local, host)
        # The same server, under a name taken for another machine's.
        with unittest.mock.patch.object(D, "is_loopback", return_value=False):
            with self.assertRaises(ssl.SSLCertVerificationError):
                D.fetch(f"https://localhost:{self.port}/report/{'a' * 32}")


class Check(unittest.TestCase):
    def test_rejects_bad_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            good = D.add(load(CHROME), SETUP, tmp)[1]
        self.assertEqual(D.check(good, good["id"]), ([], []))

        def errors(change, name=good["id"]):
            doc = copy.deepcopy(good)
            change(doc)
            return D.check(doc, name)[0]

        self.assertTrue(errors(lambda d: None, "another-name"))
        self.assertTrue(errors(lambda d: d.update(id=good["id"] + "-1"), good["id"] + "-1"))
        for change in (
            lambda d: d.update(format=2),
            lambda d: d["meta"].update(display="cinema"),
            lambda d: d["meta"].update(extra=1),
            lambda d: d["meta"].update(captured="20261220"),
            lambda d: d["meta"].update(partial=["tls"]),
            lambda d: d["meta"].update(source="from printer.lan"),
            lambda d: d["meta"]["browser"].update(version="157.0"),
            lambda d: d["session"].update(ip="1.2.3.4:5"),
            lambda d: d["session"].update(id="0" * 32),
        ):
            self.assertTrue(errors(change))


class Committed(unittest.TestCase):
    def test_dataset(self):
        errors, warnings, count = D.validate()
        self.assertEqual((errors, warnings), ([], []))
        self.assertGreater(count, 0)


if __name__ == "__main__":
    unittest.main()
