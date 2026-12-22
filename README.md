# browser-fingerprint

Shows what a browser sends and reports, next to a capture of the same genuine browser.

It records TLS, HTTP/2 and TCP fingerprints like [tls.peet.ws](https://tls.peet.ws), header order for 14 kinds
of request, and what the browser tells scripts. It compares only what is comparable, and highlights only
what belongs to the browser: hardware, locale, window size and timing are listed apart.

It is not bot detection: no score, no verdict. A match means the measured fields look alike, not that the
client is genuine.

## Run it

```sh
git clone https://github.com/Starmania/browser-dataset ../browser-dataset
go run . -dataset ../browser-dataset
```

Without `-dataset` it runs too, and compares with nothing.

Open <https://localhost:8443/>. Accept the self-signed certificate there and on
<https://fp-check.localhost:8443/>, the test's second site. Or trust a local CA limited to these hosts:

```sh
D=.automation/ca
tools/make_ca.sh $D && tools/trust_ca.sh $D/ca.pem     # tools/trust_ca.sh --remove undoes it
go run . -dataset ../browser-dataset -cert $D/localhost.chain.pem,$D/fp-check.chain.pem -key $D/localhost.key,$D/fp-check.key
```

The page runs its checks for a few seconds and opens a report. `/?click` waits for a real click on a
checkbox in a cross-site frame, and records how the click came.

## The dataset

[browser-dataset](https://github.com/Starmania/browser-dataset) holds visits of genuine browsers, opened without
automation. `/dataset` lists them and shows three comparisons:

- **the same browser and version**, which should show no difference;
- **evolution**: one browser and system, version after version;
- **differences**: browsers with the same engine version, on the same system.

A report uses the newest capture of the same browser, version and system, or one at most two versions
away, and says so. With neither, it compares nothing. You can pick another capture, load a file, or save a visit as
your own reference in this browser.

To add a capture, run the command at the end of its report in browser-dataset. The running server shows it at
once.

[`docs/comparison.md`](docs/comparison.md) gives the rules. `web/fields.js` says what each field is about;
`FP_DATASET=../browser-dataset node tools/stability.mjs` checks it against repeat captures.

```sh
node tools/compare.mjs A.json B.json     # the same comparison, on the command line
```

## API

`/api/docs` describes it and lets you try it.

| Path | Returns |
| --- | --- |
| `/api/all`, `/api/clean` | This request, in tls.peet.ws's format, or only its fingerprints. Any client works |
| `/api/tls`, `/api/http2`, `/api/tcpip` | One section of it |
| `/api/session/<id>` | A whole visit |
| `/api/profile/<id>` | A visit in [cfsolve](https://github.com/chris124567/cfsolve)'s profile layout. Not a tested profile |
| `/api/run/<tag>` | The visit that `/?run=<tag>` opened (32 hex digits), and whether it is done |
| `/api/dataset`, `/api/dataset/<id>` | The captures, and one of them |

## Deploy

It needs two registrable domains, each with its own certificate: with one for both, browsers reuse the main
site's connection for the cross-site requests. It must terminate TLS itself, since a CDN or an HTTP proxy
would show its own fingerprint.

```sh
cp .env.example .env     # set FP_PRIMARY and FP_CROSS
docker compose up -d --build
```

Compose mounts `../browser-dataset`, or `DATASET_DIR`. It
gets Let's Encrypt certificates over TLS-ALPN-01, so `:443` must reach it. `-proxy-protocol` reads the
visitor's address from PROXY v2, behind a TCP proxy; the visitor's SYN then has to come in TLV `0xE0`, as hex
IP and TCP headers. Every flag also works as `FP_<FLAG>`; `go run . -h` lists them.

Reports stay in memory for 30 minutes, at most 5,000, and never reach the disk. Anyone with a report's link
can read it, IP address included. `-stun` asks a STUN server for the address WebRTC uses, and says whether
it is the one the page sees, as when a VPN covers only one. It is off by default, because the STUN server then sees
visitors' addresses; the site doesn't store what it answers.

`-webrtc fp.example:3479` records how browsers open WebRTC. It needs that UDP port open to the internet, past any proxy.
The server answers only checks signed for a live visit, and never completes a connection. If the port is blocked, the
visit goes on without it.

## How it captures

- **TLS**: the handshake's raw bytes, kept while `crypto/tls` reads them. Session tickets are off, because a
  resumed connection has another JA4.
- **HTTP/2 and HTTP/1.1**: a copy of the decrypted bytes, read before Go's server drops the header order.
- **TCP**: the SYN, through `TCP_SAVE_SYN`. Linux only, no root needed.
- **WebRTC**: the server poses as the other end until the browser has sent its STUN checks and DTLS ClientHello.
- **Requests**: each kind is made by the browser's own mechanism, such as a script tag, a worker or a form.

## Tests

```sh
go test ./...
cd e2e && bun install && bunx playwright install chromium firefox webkit && bun test
bun run.mjs && bun interface.mjs        # with a server on testdata/dataset
```

`testdata/dataset` holds the few captures the tests need. After changing a rule, test it on all of them:

```sh
FP_DATASET=$PWD/../browser-dataset bun test e2e
```

## See also

[automation-lab](https://github.com/Starmania/automation-lab): what automation tools change in the browsers they drive.

## Credits and license

The profile layout and many field names come from cfsolve by Christopher Tarry (MIT). Apache License 2.0, see
`LICENSE`.
