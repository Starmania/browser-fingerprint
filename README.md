# browser-fingerprint

A [tls.peet.ws](https://tls.peet.ws)-style echo service that also reports what a browser does above
TLS. It shows the ClientHello, HTTP/2 and TCP fingerprints, and everything in a
[cfsolve](https://github.com/chris124567/cfsolve) browser profile: header order for each kind of
request, plus what the browser reports to scripts.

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

Open <https://localhost:8443/>. The certificate is self-signed, so accept the warning for both
`https://localhost:8443` and `https://127.0.0.1:8443`. The second one is the test's cross-site host,
and the cross-site requests fail until it is accepted.

The page runs its checks for a few seconds, then waits for a click on **Send results** before it
saves anything and moves to a report at `/report/<id>`. Add `?auto` to the URL (`/?auto`) to send
without the click, as the automation and e2e scripts do.

## API

| Path | Returns |
| --- | --- |
| `/api/docs` | This API's reference as a page, with a live "Try it" on the reader's connection |
| `/api/all` | This request, in tls.peet.ws's format: `tls`, `http2` or `http1`, `tcpip` |
| `/api/clean` | Just the fingerprint strings and hashes |
| `/api/tls`, `/api/http2`, `/api/tcpip` | One section of `/api/all` |
| `/api/session/<id>` | A whole visit: every captured request and every measurement |
| `/api/profile/<id>` | The same visit, laid out like a cfsolve profile |
| `/api/reference` | The Safari 26 iOS profile from cfsolve |
| `/api/references` | Every published baseline: name, label, browser, engine, capture date, fingerprints |
| `/api/reference/<name>` | One baseline profile. The report compares against the closest one, or `?baseline=<name>` |

The first three rows work with any client, for example `curl -k https://localhost:8443/api/clean`.

## Deploying

Header order needs real cross-site requests, so production needs two registrable domains and a
certificate that covers both:

```sh
browser-fingerprint -addr :443 -primary fp.example -cross fp-check.example \
  -cert fullchain.pem -key privkey.pem
```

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

**Our version.** These time this site's own stand-in for Cloudflare's code, because the original runs
inside Cloudflare's widget and can't be observed from another page. They show how the browser behaves
on similar work, but they aren't directly comparable to the reference: `timeline` and
`challenge_page_timeline` (except `script_fetch`), `intervals`, `orchestrator`, `benchmark_worker`, `second.durations`, `startup_ms`,
`pending_ms`, `interaction` geometry, `worker_fetch_rejected`, `shadow_root`.

`resource_timing.navigation` and its `load_ms` come from the widget iframe's own navigation entry,
the document cfsolve describes. `challenge_page_timeline` comes from a second widget frame that
only does the handshake. Like a challenge page's orchestrator, the run page renders it once the
orchestrator's POST returns, and its clock starts when the orchestrator starts.

**Not available.**
- `browser.challenge_page` depends on Cloudflare's challenge page stylesheet, so it is null.
- Positions 4 to 6 of `shadow_root` are undocumented in cfsolve, so they are null.
- `reference/chrome-157-android.json` predates `challenge_page_timeline`,
  `resource_timing.navigation.load_ms` and `resource_timing.request_lead_ms`, so they are null there
  until it is captured again. Its `navigation` phases were measured on the top-level page.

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

Playwright's WebKit on Linux uses a different network stack from Safari, so its header order says
nothing about Safari's. A real comparison with the reference needs a real iPhone, which needs the
two-domain deployment with a trusted certificate.

## Credits

The profile format and field names come from cfsolve by Christopher Tarry (MIT).
The other files in `reference/` are baselines captured with this service from real, unautomated
browsers, listed in `reference/index.json`. Each is a `/api/profile` output, kept only if it shows no
automation, every request kind, every check and no failed probe. A profile carries no IP address
and no report id, but it does describe the device (screen, languages, time zone, fonts, GPU).

`reference/safari-26-ios.json` is copied from that project (commit `044267b`; the profile last changed on 2026-12-02); its
license is in `reference/cfsolve-LICENSE`.

## License

Apache License 2.0, see `LICENSE`. The files copied from cfsolve stay under its MIT license.
