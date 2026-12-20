# browser-fingerprint

A [tls.peet.ws](https://tls.peet.ws)-style echo service that also reports what a browser does above
TLS. It shows the ClientHello, HTTP/2 and TCP fingerprints, header order for each kind of request,
and what the browser reports to scripts.

Chromium-based clients are measured against **Google Chrome**: real, unautomated Chrome on Linux and
Android. Safari on iOS has a baseline of its own (see [Credits](#credits)). The matrix analysis takes the Chromium-powered clients and asks where each
one stops looking like Chrome, and where what it says about itself doesn't add up. That covers
other vendors' browsers, automation frameworks, headless modes and Android WebView. See
[the client matrix, Chromium subset](#the-client-matrix-chromium-subset).

## What it is, and what it is not

It is a data collection tool. It records what a browser sends and reports, and lays it out next to
a baseline so the differences are easy to read. That's useful for building or checking a browser
profile, and for seeing what a given browser, WebView or automation setup exposes.

It is not bot detection. It gives no score and no verdict, and it does not try to catch a client
that lies about itself or to tell a real browser from a simulated one. Values are reported as the
client gave them; a client that fakes them convincingly gets a report of what it faked. A match
with a baseline means the measured fields look alike, not that the client is genuine.

## Run it

```sh
go run .
```

Open <https://localhost:8443/>. The certificates are self-signed, so accept the warning for both
`https://localhost:8443` and `https://127.0.0.1:8443`. The second one is the test's cross-site host,
and the cross-site requests fail until it is accepted.

To skip the warnings, make a local CA limited to these hosts and trust it on the machine (the system
store, Chrome's NSS database and a Firefox policy; sudo asks through zenity):

```sh
SCRATCH=.automation tools/automation/pull.sh ca
SCRATCH=.automation tools/automation/trust_ca.sh      # --remove undoes it
go run . -cert .automation/ca/localhost.chain.pem,.automation/ca/ip.chain.pem \
  -key .automation/ca/localhost.key,.automation/ca/ip.key
```

The page runs its checks for a few seconds, then waits for a tick of the widget's **Verify you are
human** checkbox before it saves anything and moves to a report at `/report/<id>` (see
[The widget click](#the-widget-click)). Add `?auto` to the URL (`/?auto`) to send without the click,
as the e2e scripts and bare browser launches do.

## API

| Path | Returns |
| --- | --- |
| `/api/docs` | This API's reference as a page, with a live "Try it" on the reader's connection |
| `/api/all` | This request, in tls.peet.ws's format: `tls`, `http2` or `http1`, `tcpip` |
| `/api/clean` | Just the fingerprint strings and hashes |
| `/api/tls`, `/api/http2`, `/api/tcpip` | One section of `/api/all` |
| `/api/session/<id>` | A whole visit: every captured request and every measurement |
| `/api/profile/<id>` | The same visit, laid out like a baseline profile |
| `/api/run/<tag>` | Which visit `/?run=<tag>` opened, whether it has sent its results, and whether its final form request has arrived (`done`). `<tag>` is 32 hex digits chosen by whoever launched the browser |
| `/api/references` | Every published Chrome baseline: name, label, platform, capture date, fingerprints |
| `/runs`, `/runs/<run>` | With `-captures DIR`: the saved runs, ranked; `/runs/<run>/<client>` opens a client's report |
| `/api/reference/<name>` | One baseline profile. The report compares against the closest one, or `?baseline=<name>` |

The first three rows work with any client, for example `curl -k https://localhost:8443/api/clean`.

## Deploying

Header order needs real cross-site requests, so production needs two registrable domains, each
with its own certificate:

```sh
browser-fingerprint -addr :443 -primary fp.example -cross fp-check.example \
  -cert fp.example.pem,fp-check.example.pem -key fp.example.key,fp-check.example.key
```

Don't use one certificate covering both domains. When both resolve to the same address, browsers
then reuse the main site's HTTP/2 connection for the cross-site requests, and those requests show
that connection's TLS handshake and stream priorities instead of their own.

Or let it get Let's Encrypt certificates itself over TLS-ALPN-01 (`:443` must reach it), and, behind
a TCP passthrough proxy such as haproxy `mode tcp` + `send-proxy-v2`, read the visitor's address from
the PROXY v2 header. `compose.yaml` runs it that way:

```sh
browser-fingerprint -addr :8443 -primary fp.example -cross fp-check.example \
  -acme-dir /data -proxy-protocol
```

Every flag can also come from the environment: `-some-name` is `FP_SOME_NAME`, and a flag on the
command line wins. With compose, put your domains in `.env`, which git ignores:

```sh
cp .env.example .env   # then set FP_PRIMARY and FP_CROSS
docker compose up -d --build
```

With `-proxy-protocol` the app's own SYN is the proxy's, so the `tcpip` section comes only from a
SYN the proxy forwards: hex-encoded IP and TCP headers in PROXY v2 TLV `0xE0`. haproxy can't capture a
SYN itself; the production setup fills that TLV from a map kept by a small AF_PACKET daemon on the
haproxy box. The TTL is then the one that box saw, and the destination is its address.

Terminate TLS in this process. A CDN or reverse proxy in front would show its own fingerprint
instead of the visitor's.

Capturing the SYN uses `TCP_SAVE_SYN`, which is Linux only and needs no root. On other systems the
`tcpip` section is left out and everything else works.

`-stun stun:host:port` makes the WebRTC check contact that server, which is what produces
public-address candidates. It is off by default, because it sends each visitor's address to the STUN
operator. Candidate addresses are replaced with documentation addresses before they leave the
browser.

Reports stay in memory for 30 minutes, up to 5,000 at a time. Nothing is written to disk. Anyone with
a report's link can read it for that time, and it includes the visitor's IP address.

## How far to trust each profile field

The report labels every field. They come in three groups.

**Same measure.** These use the profile's definition: header orders, `engine`, window size,
`resource_timing`, device pixel ratio, touch, `hardwareConcurrency`, media capabilities, WebRTC, the
SHA-256 `proof_worker` timings, `second.image`.

**Our version.** These time this site's own stand-in for a challenge widget's code, because the original runs
inside the widget and can't be observed from another page. Both sides of a comparison here run the
same stand-in, so Chrome and a client can be compared on it. Comparing them with another site's
widget needs care: `timeline` and
`challenge_page_timeline` (except
`script_fetch`), `intervals`, `orchestrator`, `benchmark_worker`, `second.durations`, `startup_ms`,
`pending_ms`, `interaction` geometry, `worker_fetch_rejected`, `shadow_root`.

`resource_timing.navigation` and its `load_ms` come from the widget iframe's own navigation entry,
the document cfsolve describes. `challenge_page_timeline` comes from a second widget frame that
only does the handshake. Like a challenge page's orchestrator, the run page renders it once the
orchestrator's POST returns, and its clock starts when the orchestrator starts.

**Not available.**
- `browser.challenge_page` depends on Cloudflare's challenge page stylesheet, so it is null.
- Positions 4 to 6 of `shadow_root` are undocumented in cfsolve, so they are null.

The `/api/profile` output has the profile's layout, but it isn't a tested cfsolve profile. cfsolve
isn't used or needed here, no Cloudflare code runs, and nothing contacts Cloudflare. The `answers`
files a profile refers to are not produced, so `answers` and `challenge_page_answers` are null. The 37
checks behind `second.durations` are original code written from each family's name, except
`websocket_echo`, which follows cfsolve's description of that probe: six `performance.now()` echoes
through this server's `/ws/echo` within 500 ms.

## How capture works

- **TLS:** the raw bytes of the handshake are kept while `crypto/tls` reads the same stream, so the
  ClientHello is parsed exactly as sent, across TLS records.
- **HTTP/2 and HTTP/1.1:** after the handshake, a tap decodes a copy of the decrypted client bytes
  before the HTTP server reads them. It sees frames and raw header order, which Go's server discards.
- **Session tickets are disabled.** A resumed connection adds `pre_shared_key` to its ClientHello,
  which would give returning visitors a different JA4 and PeetPrint.
- **Request kinds:** each is provoked by the real browser mechanism, such as a parser-inserted
  `<script>`, a redirect, an XHR, a worker `fetch`, a WebSocket or a top-level form POST. Each is
  recorded once per visit under `/c/<id>/<kind>`.

PeetPrint follows tls.peet.ws's quirks on purpose, so hashes can be compared: extensions sort as
strings, and only the first PSK mode is printed.

## Tests

```sh
go test ./...

cd e2e && bun install && bunx playwright install chromium firefox webkit
bun test headers.test.mjs   # The report's header comparison
# With the server running on :8443:
bun run.mjs                 # Chromium, Firefox and WebKit
CHROMIUM=/snap/bin/chromium bun run.mjs   # A system Chromium instead of Playwright's
bun run.mjs --compare-peet  # Also compares each browser's fingerprints with live tls.peet.ws
```

## The client matrix, Chromium subset

`captures/matrix/` holds the client matrix: 63 clients on several machines, a VM, Docker and an
Android phone (see its README for how they were run). `tools/chromium_matrix.py` keeps the clients
whose page ran on Chromium and compares them with Chrome:

```sh
python3 tools/chromium_matrix.py captures/matrix/2026-11-2*/ > captures/matrix/chromium-tables.md
```

`tools/rank_matrix.py` ranks one run's Chromium clients: browsers run by hand, then automation that
nothing sets apart from Chrome, then the rest (see `captures/matrix/RANKING.md`).

To inspect the runs, gather their rankings and start the server on the captures:

```sh
python3 tools/results_site.py          # writes captures/matrix/results.json
fp -captures captures/matrix           # then open https://localhost:8443/runs
```

`/runs` lists the runs. `/runs/<run>` shows one in the report's layout: the ranking with each client's
findings, a grid of checks against clients, and the targets that failed. A client's name opens its
saved session as a normal report (`/report/<id>`), with its header braid and facts against the
Chrome baseline.

That covers Chrome stable, beta, Chrome for Testing, Chromium, Edge, Brave, Opera, every automation
framework and headless mode driving one of them, Android Chrome and the Android WebView. Vivaldi and
Lightpanda are left out. Lightpanda reports `engine: chromium` but isn't Chromium. Per run there are
two tables:

- **Identity.** It checks whether the client's claims agree everywhere it makes them: the
  `User-Agent` header and `navigator.userAgent`, `sec-ch-ua` on every request and
  `navigator.userAgentData` (brands, full versions, platform, mobile), the worker's navigator, the
  vendor token in the user agent and the brand it implies, `Accept-Language` and
  `navigator.language`.
- **Against Chrome.** It lists the request kinds whose TLS (JA4), HTTP/2 or header order differ from
  plain Chrome in the same run, then the page measurements that differ, with window size left out.
  Runs with no plain Chrome are compared with the baseline for their platform.

`captures/matrix/README.md` sums up what the runs show, and `captures/matrix/RANKING.md` ranks the
clients of the laptop run.

`tools/session2profile.py` turns a saved session into a baseline profile. It replaces the report id
and test hosts, so the profile can be published.

The "Against Chrome" table also has a column for each of the two check sets below.

## The widget click

The results leave the page only on a trusted click of the widget's checkbox, which sits in a closed
shadow root inside the cross-site frame, as a challenge widget's does. A script calling `click()` or
dispatching an event is counted and ignored. `?auto` in the URL sends the results with no click. The
session's `click` section records how the click came: pointer or keyboard, pointer type, where on the
box, how long the button was held, pointer moves in the widget before it, and the time after the box
was ready. Under `?auto` it holds `{"mode": "auto"}`.

The checks a driver's activity or the click can change run twice. Once the widget is done and before
the checkbox is enabled, `before_click.vendors` gets epsilon's and BotRefund's checks, this page's focus,
visibility and user activation, and the widget's own (`frame_focus`). After the click, `vendors` holds
the second run, and `after_click` the focus and a second run of the Chrome checks.
The report lists every field that changed between the two.

In the matrix, each driver clicks the box its own way: its framework's element click first (a
Playwright locator, Puppeteer's `pierce/`, Selenium's `shadow_root`, nodriver's `select`), then the
box's position when that can't reach a closed shadow root. `run.log` records which one worked
(`click=locator`, `click=position`, ...). Bare browser launches, DOM runtimes, and pydoll,
DrissionPage, botasaurus and selenium-driverless still use `?auto` (`NO_CLICK` in
`tools/automation/launch.py`).

Chrome 159 and later have a bug that stops a driver's click by position before it reaches the
widget's frame when the driver emulates a viewport at a scale the display doesn't have: see
[docs/chrome-159-oopif-click.md](docs/chrome-159-oopif-click.md). The matrix runs Chrome 158 until
it's fixed.

## Which engine runs the page

`web/engine.js` tells the engine from what it does, not from the user agent: V8's stack format and
error wording, and Gecko and WebKit properties. The session's `gate` section holds the engine it
found, the engine the user agent claims, whether they agree, and the marks it saw. `engine` is that
same engine. The report compares a visit with a baseline of its engine, and fields its baseline
never measured aren't counted as differences.

Checks written for Chrome run only when the engine is Chromium. Elsewhere `chrome.top` and
`chrome.frame` hold `{"skipped": "not chromium"}`. The site and product replicas below always run,
because the sites they copy decide from the user agent's claims, and a browser that claims to be
Chrome on another engine is what they catch.

## Chrome-specific checks

`web/chrome.js` runs on the top-level page and again in the cross-site frame, because a third-party
context changes several answers. It runs only on Chromium (see above). The results are stored in
the session's `chrome` section:

- **Permissions:** about 30 permission names queried, plus `Notification.permission`.
- **PDF and plugins:** `pdfViewerEnabled`, `navigator.plugins` and `mimeTypes`, and whether their
  objects and accessors are the real ones.
- **The `chrome` object:** its members, `chrome.app`, `chrome.csi()`, `chrome.loadTimes()` and
  `chrome.runtime`.
- **Console tampering:** console methods that are no longer native.
- **Google-build markers:** Widevine, Google's speech voices, `performance.memory`, and about 40
  Chrome-only APIs.

## Other sites' and products' checks

`web/vendors/` holds replicas of checks that real sites and bot-detection products run, kept apart
from this project's own. Each keeps its vendor's exact output (its fields, its flag names, its
votes), so it can be refreshed from the vendor's script and compared with what the real one
collects. Their results go to the session's `vendors` section, one key per vendor. They run on every
engine, as the originals do. epsilon's and BotRefund's run on the top page; Brotector's in the
widget frame. Sessions saved before 2026-12-19 have them at the top level instead
(`epsilon`, `botrefund`); `tools/chromium_matrix.py vendor()` reads both.

### epsilonscan.to

`web/vendors/epsilon.js` reproduces the client-side checks that epsilonscan.to ran in December 2026 to tell
Chrome from automated or disguised clients. It's new code written from what the site's collector
does; none of the site's code is copied. The results are stored in `vendors.epsilon`:

- **DevTools protocol attached:** `Error.prepareStackTrace` set while a `new Error()` is logged with
  `console.debug`. Only an attached client formats the stack. It still works in Chrome 158, where a
  `stack` getter no longer fires.
- **Automation globals:** on `window` and `document`, by exact name (`__pwInitScripts`,
  `callSelenium`…) or prefix (`cdc_`, `$wdc_`, `__playwright`…).
- **Injected-script markers:** `pptr:` and the evaluation-script names in watched functions'
  source.
- **Plain global objects holding native functions:** stashes of the originals.
- **Prototype additions:** on `Object.prototype`, `Array.prototype` and `Function.prototype`.
- **Replaced natives:** about 40 watched functions (canvas and image readback, WebGL, WebCrypto,
  `fetch`, XHR, `JSON.parse`, `Worker`…), also compared with a clean iframe's.
- **The engine:** read in a clean iframe. Blink gives exactly `v8`.
- **Chrome-only consistency:** `Google Chrome` brands with voices but none of Google's; visible but
  not focused; a frame of 140 to 200 px above the page (an infobar); no H.264 on Windows or macOS.
- **Arithmetic a real engine gets exactly:** CSS `calc()` with inherited variables, an SVG path's
  length, and `DOMMatrix.transformPoint`.
- **WebGPU adapter:** its vendor and architecture.

What serves only the site's protocol is left out: its image decryption, the signing of the report,
the endpoints, the seeds it sends from the server and the flags it reads from `<meta>` tags. Where
the site checks a seeded computation on its server, `web/vendors/epsilon.js` uses fixed inputs and compares
with the expected value.

### Seatext BotRefund

`web/vendors/botrefund.js` reproduces the client-side checks of Seatext's BotRefund (`botrefund.js`, which
loads `st-probes.js`, `st-vcore.js` and a WASM verdict module in `st-u.js`) as of December 2026.
It's new code written from what the collectors do; none of the product's code is copied. The results
are stored in `vendors.botrefund`. Each part returns its measurements and the checks
that fire (`flags`):

- **Automation:** `navigator.webdriver`, its descriptor and getter (`Object.create(getter).toString()`
  must throw a clean TypeError), a fresh srcdoc frame's `webdriver`, `chrome` and plugin count,
  ChromeDriver `cdc_` keys, Selenium/Watir/Playwright/Puppeteer globals, `exposeFunction` closures and
  binding strings, renamed CDP queues, the stealth `srcdoc` hook, evaluation frames in a stack,
  `Error.prepareStackTrace` called for an unread error, FlareSolverr's `data:` URLs and UA strip, a
  route-mocked or stubbed navigation entry, and Chrome for Testing's brand list.
- **Native-function lies:** `Function.prototype.toString` and the functions spoofers replace,
  getters on a null receiver, proxy frames in stacks, plugin and mime-type object shapes,
  `structuredClone(navigator.plugins)`, and descriptors and `Date` compared with a sandboxed frame.
- **Chrome consistency:** `window.chrome` and `chrome.app`, the Navigation API and `Math.sumPrecise`
  for the claimed version, the permissions policy, notification permission, WebGL on the page, in
  an OffscreenCanvas and in a worker, the worker's navigator and client hints, WebGPU, codecs,
  screen and window geometry, scrollbars, `ActiveText`, line endings, locale and time zone, voices,
  media devices and battery.
- **Engine:** arithmetic, CSS, text metrics, layout, canvas and audio with known answers, frame
  rate, accessibility-tree latency, and canvas and `navigator.plugins` timings.
- **AI agents:** the DOM and global marks of about 20 browser agents, watched for 15 seconds, and
  Patchright's injected scripts.
- **Interaction:** short or dead-centre clicks, pointer moves without coalesced events, straight
  strokes, untrusted events, synthetic submits and an off-screen honeypot link.
- **Votes:** how the product's WASM module weighs the above (see
  [`captures/matrix/BOTREFUND.md`](captures/matrix/BOTREFUND.md)).

What needs the product's servers is left out: the beacons, the DNS-leak, network and geo probes, the
ad-pixel guard and anything kept across visits.

### Brotector

`web/vendors/brotector/brotector.js` is [Brotector](https://github.com/ttlns/brotector) itself
(commit `98b3309`, MIT, its license beside it), unchanged but for a header. Unlike the two replicas
above it watches over time: it hooks `Function.prototype.apply`, `click`, `querySelector`,
`CanvasRenderingContext2D.arc` and `Error.prototype.name`, listens to pointer events, and repeats its
DevTools test every 50 ms. Because those hooks would show in this site's own checks, `web/frame.js`
loads it only once the widget frame's checks are done, when the checkbox is about to be enabled, and
it watches the frame from then on, while a driver looks for the box and clicks it. It runs with
`crash=false`: this site only detects, so its popup crash and its throw on Selenium's injected
scripts stay off, and both are recorded as detections. Its test PDF is served at
`/c/<id>/assets/test.pdf`, where its relative path points from the frame.

`vendors.brotector` holds its detections as its page's "copy as JSON" gives them, when the results
are sent; `before_click.vendors.brotector`, the same when the box became ready. `names` and
`avg_score` (the average its page shows) sum them up. The matrix ranking counts a client as caught
by Brotector when that average is above 0.4, where its page turns red. In a first run, plain Chrome had none and
nodriver none; Playwright and Puppeteer had `navigator.webdriver`, then `runtime.enabled` once they
worked in the frame; Selenium had `navigator.webdriver` and `window.cdc`, then `runtime.enabled` and
`SeleniumScriptInjection`.

## Decrypting a browser's ECH traffic

`tools/ech_rekey.py` takes a pcap and the browser's `SSLKEYLOGFILE` and decrypts connections that
used Encrypted Client Hello. Chrome (BoringSSL) files those keys under the hidden inner
ClientHello's random and writes no `ECH_SECRET`, so Wireshark can't match them on its own.

```sh
python3 tools/ech_rekey.py rekey  capture.pcap sslkeys.log [-o rekeyed.log]   # a key log Wireshark can use
python3 tools/ech_rekey.py export capture.pcap sslkeys.log -o requests.json --bodies bodies/
```

`rekey` pairs each such connection with its keys by trial decryption. `export` then writes every
HTTP/2 and HTTP/3 request with headers, request body and response body. HTTP/3 streams are rebuilt
from QUIC offsets, so reordered packets land in the right place. Bytes the capture missed are
reported, not invented. Chrome's network log (`--log-net-log`) has no QUIC payloads, so this is the
way to get HTTP/3 request bodies. The HTTP/2 path has not been tested on real traffic yet.

## Credits

The profile format and field names come from [cfsolve](https://github.com/chris124567/cfsolve) by
Christopher Tarry (MIT).
The Chrome files in `reference/` are baselines captured with this service from real, unautomated
Chrome, listed in `reference/index.json` and built with `tools/session2profile.py`. Each is a `/api/profile` output, kept only if it shows no
automation, every request kind, every check and no failed probe. A profile carries no IP address
and no report id, but it does describe the device (screen, languages, time zone, fonts, GPU).

`reference/safari-26-ios.json` is copied from that project (commit `044267b`; the profile last changed on 2026-12-02); its
license is in `reference/cfsolve-LICENSE`.

## License

Apache License 2.0, see `LICENSE`.
