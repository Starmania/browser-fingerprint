# Mihon WebView compared with Chrome on Android

Both captures come from the same phone (Mali-G720 MC7 GPU) on the same build, 157.0.8103.50, on 2026-11-14.

- **Chrome:** session `4c68efdf1270a78965f5e494bbb83a2e`,
  `chrome-android-4c68efdf1270a78965f5e494bbb83a2e-{session,profile}.json`.
- **Mihon WebView:** session `100abcbdcc979d0df067a613ac9a374a`,
  `mihon-webview-chrome-android-100abcbdcc979d0df067a613ac9a374a-{session,profile}.json`.
- **User agent (both):** `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Mobile Safari/537.36`.
- **Method:** `tools/fpdiff.py <chrome session> <mihon session>` reports 54 differing fields once timing noise
  is filtered out. Most of them repeat the few causes listed below.

## Summary

Mihon's WebView matches Chrome at the HTTP/2 and TCP levels, and on every version field. At the TLS level
it lacks a single extension, `0xca34`, which changes its JA4. The page-level JavaScript checks give it away
too. The cheapest giveaways are the `x-requested-with` header, `window.chrome` being missing, and a WebGL
renderer string without "ANGLE". Any one of them is enough to tell this WebView from Chrome.

## What matches

- **Identity:** user agent, `sec-ch-ua`, brands, client hints full version (`157.0.8103.50`).
- **HTTP/2:** same Akamai fingerprint, `1:65536;2:0;4:6291456;6:262144|15663105|0|m,a,s,p`, and the same
  stream priorities (urgency and weight) for every request type.
- **Header order:** same in all 14 request types, apart from the extra `x-requested-with` header.
- **TLS:** same ciphers (JA4 middle part `8daaf6152771`), same signature algorithms, same extensions apart from `0xca34`.
- **TCP:** same p0f signature, `4:49+?:0:1460:65535,9:mss,sok,ts,nop,ws:df,id+:0`.
- **Screen:** same size and pixel ratio (`376×835`, 3.25).

## Where Mihon gives itself away

| | Chrome 157 | Mihon WebView 157 |
|---|---|---|
| TLS extensions | 17, including `0xca34` (51764) | 16, no `0xca34` |
| JA4, HTTP/2 connections | `t13d1517h2_8daaf6152771_cb7bf5808d99` | `t13d1516h2_8daaf6152771_806a8c22fdea` |
| JA4, WebSocket (HTTP/1.1) | `t13d1516h1_8daaf6152771_5b37b36a67c0` | `t13d1515h1_8daaf6152771_e4c2b8c727f2` |
| `x-requested-with` header | absent | `com.android.chrome` on every HTTP request type, navigations included (not on the WebSocket) |
| `window.chrome` | `object` | `undefined` |
| Global window properties | 1234 | 1105 |
| WebGL renderer | `ANGLE (ARM, Mali-G720 MC7, OpenGL ES 3.2)` | `Mali-G720 MC7` (no ANGLE) |
| WebGL vendor | `Google Inc. (ARM)` | `ARM` |
| WebGL extensions | 25 | 18 |
| Canvas hash | `6e4970a684f6af60` | `5c9ebe70e2eeda70` |
| `navigator.platform` (page and worker) | `Linux armv81` | `Linux aarch64` |
| Client hints architecture | `""` | `"arm"` |
| `navigator.languages` (page and worker) | `fr-FR, fr, en-US, en` | `fr-FR, en-US` |
| `Intl` locale | `fr` | `fr-FR` |
| Media queries in stylesheets | `prefers-color-scheme: dark`, `dynamic-range: high` | none |
| Screen available height | 748 | 835, the whole screen (no browser toolbar) |
| Window inner height | 691 | 834 |
| Computed style properties | 496 | 494 |

## TLS: the missing extension

Chrome sends extension `0xca34` (51764) on every connection, and Mihon's WebView does not, even on the same
build. Adding `ca34` to Mihon's `ja4_r` extension list and rehashing gives `cb7bf5808d99`, exactly Chrome's
JA4 suffix, so that extension is the only TLS difference.

The server's parser does not know the extension and labels it `unknown (51764)`. Its payload is a
length-prefixed list of 28 relative OIDs, which matches the Trust Anchor IDs draft
(draft-ietf-tls-trust-anchor-ids). The codepoint is not registered with IANA yet. The IDs fall under three
Private Enterprise Numbers:

| Prefix | Organisation | IDs |
|---|---|---|
| `44947` | ISRG (Let's Encrypt) | `.2.1`, `.2.6`, `.2.13`–`.2.15`, `.2.18`–`.2.20` |
| `52580` | not identified | `.200109.1.7`–`.1.13`, `.1.18`, `.1.19` |
| `11129` | Google (Google Trust Services) | `.9.1`, `.9.4`–`.9.8`, `.9.10`–`.9.13`, `.9.15` |

A client that claims to be Chrome 157 on Android without this extension does not match Chrome's JA4.
