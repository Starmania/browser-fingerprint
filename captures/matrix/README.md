# Client matrix, November 2026

What 63 clients look like to this service: vendor browsers, browser automation frameworks
(including the "undetected" family), headless engines, and JavaScript DOM runtimes. Each client
opened the test page once, with its default settings, and every capture is in this directory.

## The runs

| Directory | Machine | Display | Sessions |
| --- | --- | --- | --- |
| `2026-11-27-remote-baremetal` | Ubuntu 26.04 laptop, Intel UHD (Raptor Lake) | Xvfb 1920×1080 with openbox | 56 of 63 |
| `2026-11-27-laptop-baremetal` | Ubuntu 26.04 laptop, Intel Iris Xe (Raptor Lake) | Xvfb 1920×1080 | 56 of 63 |
| `2026-11-27-laptop-realdisplay` | the same laptop | its own Wayland desktop and GPU, windows maximized | 15 plain browsers |
| `2026-11-29-remote-vm` | the first laptop, in a KVM guest (cloud image, 6 vCPUs, 8 GB) | Xvfb with openbox | 56 of 63 |
| `2026-11-29-remote-docker-generic` | the first laptop, in a generic Ubuntu container | Xvfb, no browser sandbox | 23 of 23 |
| `2026-11-29-remote-docker-official` | the first laptop, in each project's recommended container | as each project sets it up | 10 of 11 |
| `2026-12-17-laptop-sway` | the laptop | headless sway (native Wayland, virtual keyboard), 1920×1080 | 16 clients, to check focus |
| `2026-11-29-phone-android` | Xiaomi 2412DPC0AG, Android 16, on cellular through a VPN | its own screen | 3 visits of the user's own Chrome 158, 2 of Firefox 160, 4 of an app's WebView 157 |

Both Xvfb runs use the browser sandbox, a temporary profile per client, and French as the system
locale. `run.log` in each directory lists every result and the versions of everything pulled: Chrome
158 (beta 159), Edge 158, Brave 1.100, Vivaldi 8.3, Opera 141, Firefox 161, Tor and Mullvad Browser
16.0.3, Lightpanda nightly, Playwright 1.65, Puppeteer 25.19, Selenium 4.54, nodriver 0.50, zendriver
0.18, undetected-chromedriver 3.5.5, and the others there.

The runs were made with `tools/automation/` and compared with `tools/matrix_report.py`, which wrote
the tables at the end. Screenshots of every run and the first runs (made before the fixes below)
are kept outside the repository.

## How clients were compared

Every automated client is compared with its **control**: the same browser binary, started on a fresh
profile with no automation attached and handed the URL the way another application opens a link.
Whatever differs from the control comes from the tool. Two plain launches of one browser differ only
in timings (resource timing, WebSocket round trips, network estimates, one clock sample), in
Firefox's canvas readout, which it randomizes per session, and in request priority urgency; those are
left out. Window size is reported as one group, because each tool opens its own default window; the
bars a tool adds are reported among the tells instead.

## Findings

**Indistinguishable from plain Chrome, apart from window size:** nodriver, zendriver, pydoll,
DrissionPage and botasaurus, on both machines. Their pages, headers, TLS and HTTP/2 match the control
field for field. They drive a normal Chrome over the DevTools protocol without the switches that other
frameworks add.

**One tell each:**

- undetected-chromedriver always adds `--no-sandbox`, whatever it is given, so Chrome shows its
  "unsupported command-line flag" bar: the viewport is 56 px shorter than plain Chrome's.
- selenium-driverless navigates without a user gesture: the navigation has no `sec-fetch-user: ?1`.
- SeleniumBase UC mode opens the page from another page to reconnect: the navigation says
  `sec-fetch-site: cross-site` instead of `none`, and one `cdc_…_ShadowRoot` global from
  chromedriver remains.
- patchright and rebrowser-playwright hide `navigator.webdriver`, but keep Playwright's browser
  context (see the next item).
- undetected-geckodriver deletes `navigator.webdriver` from Firefox. Plain Firefox has it on the
  prototype, returning `false`; a page can tell the property is missing.

**Playwright, and everything built on its browser context** (patchright, rebrowser-playwright,
undetected-playwright): the cross-site iframe's requests carry `sec-fetch-storage-access: active`,
which plain Chrome does not send, because those contexts allow third-party cookies. That header
reaches the server, so a challenge served in a cross-site iframe, as Cloudflare's is, sees it
without running any script. The storage quota differs too (10 GiB against 8 GiB), WebGL runs on
SwiftShader, and on a dark desktop the page sees `prefers-color-scheme: light`, which Playwright
forces. Plain Playwright also sets `navigator.webdriver`.

**Puppeteer and the tools built on it** (undetected-browser, puppeteer-real-browser,
rebrowser-puppeteer) emulate an 800×600 viewport inside a larger window. Plain Puppeteer sets
`navigator.webdriver`, and so do undetected-browser and puppeteer-real-browser. puppeteer-extra's
stealth plugin hides it, but Chrome then shows its "controlled by automated test software" bar, and
the plugin forces `Accept-Language: en-US` on every request while the browser's own locale stays
French.

**Selenium** sets `navigator.webdriver` and leaves chromedriver's `cdc_` globals in the page.

**Headless modes** each say so: `HeadlessChrome` in the user agent (new headless and the headless
shell), no pointer or hover support, an emulated screen, and for the headless shells a different TLS
fingerprint (16 extensions instead of 17) and an unreduced Chrome version in the user agent.
Headless Firefox shows an emulated screen and its own viewport.

**camoufox** differs from a plain launch of its own browser in user agent, fonts, WebGL and screen,
by design: it presents a generated device, which needs a consistent profile to pass for one.

**Not browsers:** Lightpanda reports `Lightpanda/1.0` as its user agent, has no fonts and no WebGL,
and its TLS fingerprint matches no browser. jsdom and happy-dom never send results: jsdom has no
`performance.getEntriesByType` and its network layer does not run on Bun, and happy-dom stops
without an error. The snap Firefox can't open a virtual display started outside the snap; Mozilla's
own deb (`firefox-deb`) runs in its place.

**Builds that give themselves away without automation:** Playwright's Firefox build reports
`navigator.webdriver` true even when launched plainly. Plain launches of Chrome for Testing and
Playwright's Chromium apply Chromium's field-trial testing config, which adds a TLS extension;
frameworks turn that off, so the tables compare those clients' TLS with stable Chrome's.

## What the virtual display changes

Against the same browsers on the real desktop, Xvfb changes only the screen and window sizes,
WebGL (none in Chrome, llvmpipe in Firefox), Chrome's canvas, and text measurements, which follow the
desktop's text scaling (1 under Xvfb, 1.25 on the desktop). The display itself is at 100%: GNOME's
text scaling factor was 1.25 (`Xft.dpi` 120), and Chromium on Linux takes its device scale factor
from it. Headers, TLS and HTTP/2 are identical, except
in Brave, which randomizes some values per session. So the Xvfb runs compare tools fairly with each
other, and `2026-11-27-laptop-realdisplay` is the reference for what a person's browser looks like on
this hardware.

On the real desktop, Chrome on Wayland reports its screen in device pixels (1920×1200, with a 1.25 ratio from the text scaling) and
its window in CSS pixels, and its `availHeight` is the full screen height, because Wayland hides the
desktop's panels from applications. Firefox reports the screen in CSS pixels (1536×960).

## Fixed while making these runs

- One certificate covered both test hosts, so trusted Chromium browsers sent the cross-site requests
  over the main site's connection (`fix(tls): give each host its own certificate`).
- The page could wait forever for a proof-of-work worker
  (`fix(probes): give the proof and benchmark workers a time limit`).
- The harness passed `--ignore-certificate-errors` to the Chrome of several Python frameworks, which
  added Chrome's warning bar to their results; their Chrome now trusts the test CA instead.

## In Docker

Two rounds ran on the second laptop, against the same server on the host (`--network host`).

**A generic container** (`2026-11-29-remote-docker-generic`, 23 clients):
`tools/automation/docker/run.sh` runs the same browsers and frameworks in Ubuntu 26.04 with what
`playwright install-deps` installs, under Xvfb, without the browser sandbox (a container gets
neither the host's AppArmor rule nor user namespaces). All 23 sent their results. The clients keep
their tells from bare metal, and the container adds its own: UTC, `en-US`, 5 of the probed fonts
(8 on the host), and, for every Chrome driven by a framework, the "unsupported command-line flag:
--no-sandbox" bar that shortens the viewport by 56 px. Plain Chrome launched with the same flag
doesn't show it in the tables only because the launcher opens the test page in a second tab, and
Chrome shows that bar in the first one.

**Each project's own recommended setup** (`2026-11-29-remote-docker-official`): the image and
`docker run` options its documentation gives, built and run by `tools/automation/docker/build_official.sh`
and `run_official.sh`, with a script that opens the test page with the tool's defaults. The only
other changes: `--network host`, the browser trusting the test CA where the tool has no option to
accept a certificate, and for the undetected-chromedriver image, its display number.

| Setup | What it is |
| --- | --- |
| zendriver-docker-template | `cdpdriver/zendriver-docker` as published: headless Sway with the host GPU, Chrome 131, zendriver 0.6.1 |
| zendriver-docker-updated | the same with Chrome and zendriver updated, as its README advises (Chrome 158, zendriver 0.18) |
| pw-docker-root-* | `mcr.microsoft.com/playwright:v1.65.1-noble` as root, its default, `--init --ipc=host` |
| pw-docker-pwuser-chromium | the same as `pwuser` with Playwright's seccomp profile, which keeps Chromium's sandbox |
| puppeteer-docker | `ghcr.io/puppeteer/puppeteer`, `--init --cap-add=SYS_ADMIN` |
| selenium-docker | `selenium/standalone-chrome`, `--shm-size 2g` |
| seleniumbase-docker | built from SeleniumBase's Dockerfile, UC mode |
| botasaurus-docker | the botasaurus starter template's base image and requirements |
| uc-docker-image | `ultrafunk/undetected-chromedriver`, last built in December 2022 |

What each one shows, beside the host's plain browsers and the generic container:

| Client | Browser | webdriver | Tells | Screen | Window | WebGL | Fonts | Time zone, locale, Accept-Language | Storage-access header | JA4 (navigation) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chrome | Chrome 158 | no | — | 1920×1080 @1 | 945×1060 | none | 8 | Europe/Paris, fr, fr-FR | no | t13d1517h2_8daaf6152771_cb7bf5808d99 |
| firefox | Firefox 161 | no | — | 1920×1080 @1 | 1282×999 | llvmpipe, or similar | 8 | Europe/Paris, en-US, en-US | no | t13d1517h2_8daaf6152771_3cbfd9057e0d |
| chrome | Chrome 158 | no | — | 1920×1080 @1 | 945×1060 | none | 5 | UTC, en-US, en-US | no | t13d1517h2_8daaf6152771_cb7bf5808d99 |
| py-nodriver-headed | Chrome 158 | no | — | 1920×1080 @1 | 945×1060 | none | 5 | UTC, en-US, en-US | no | t13d1517h2_8daaf6152771_cb7bf5808d99 |
| botasaurus-docker | Chrome 151 | no | — | 1920×1080 @1 | 945×1060 | none | 5 | America/Chicago, en-US, en-US | yes | t13d1516h2_8daaf6152771_806a8c22fdea |
| puppeteer-docker | Chrome 158 | yes | navigator.webdriver true; HeadlessChrome in the user agent | 800×600 @1 | 780×580 | Google, Vulkan 1.3.0 (SwiftShader Device | 5 | UTC, en-US, en-US | no | t13d1518h2_8daaf6152771_4980c97edce0 |
| pw-docker-pwuser-chromium | Chrome 159 | yes | navigator.webdriver true; HeadlessChrome in the user agent | 1280×720 @1 | 1280×720 | Google, Vulkan 1.3.0 (SwiftShader Device | 5 | UTC, en-US, — | yes | t13d1516h2_8daaf6152771_806a8c22fdea |
| pw-docker-root-chromium | Chrome 159 | yes | navigator.webdriver true; HeadlessChrome in the user agent | 1280×720 @1 | 1280×720 | Google, Vulkan 1.3.0 (SwiftShader Device | 5 | UTC, en-US, — | yes | t13d1516h2_8daaf6152771_806a8c22fdea |
| pw-docker-root-firefox | Firefox 159 | yes | navigator.webdriver true | 1366×768 @1 | 1280×806 | none | 5 | UTC, en-US, en-US | no | t13d1517h2_8daaf6152771_3cbfd9057e0d |
| pw-docker-root-webkit | Version 27 | yes | navigator.webdriver true | 300×65 @1 | 1280×720 | Apple GPU | 5 | UTC, en-US, en-US | no | t13d2913h2_723694b0fccc_5671b5df5029 |
| selenium-docker | Chrome 158 | yes | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc | 1920×1080 @1 | 945×1038 | none | 7 | UTC, en-US, en-US | no | t13d1517h2_8daaf6152771_cb7bf5808d99 |
| seleniumbase-docker | Chrome 158 | no | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot | 1920×1080 @1 | 1280×840 | none | 8 | America/New_York, en-US, en-US | no | t13d1517h2_8daaf6152771_cb7bf5808d99 |
| zendriver-docker-template | Chrome 131 | no | — | 1920×1080 @1 | 1948×1095 | Intel, Mesa Intel(R) Graphics (RPL-U), O | 5 | UTC, en-US, en-US | no | t13d1516h2_8daaf6152771_02713d6af862 |
| zendriver-docker-updated | Chrome 158 | no | — | 1920×1080 @1 | 945×1060 | Intel, Mesa Intel(R) Graphics (RPL-U), O | 5 | UTC, en-US, en-US | no | t13d1517h2_8daaf6152771_cb7bf5808d99 |

What the recommended setups add or change:

- **Default headless.** Playwright's and Puppeteer's images run headless unless told otherwise, so
  their pages say `HeadlessChrome`, render WebGL with SwiftShader, report an emulated screen
  (1280×720 for Playwright, 800×600 for Puppeteer) and set `navigator.webdriver`. Playwright's
  headless Chromium sends no `Accept-Language` header on navigation at all.
- **Time zones from the Dockerfile.** SeleniumBase's sets `America/New_York` and botasaurus's base
  image `America/Chicago`; the others leave UTC. All are `en-US`.
- **Fonts.** Every image has 5 of the probed fonts, except SeleniumBase's, whose Dockerfile installs a
  set of fonts under a "Fingerprint Configuration" heading (8).
- **Old browsers in maintained templates.** zendriver-docker's base image ships Chrome 131, and its
  apt key for Google's repository has since been rotated, so the README's "rerun the Chrome install
  step" fails until the key is refreshed. botasaurus's base image ships Chrome 151, whose TLS
  fingerprint differs from Chrome 158's and which sends `sec-fetch-storage-access: active` from the
  cross-site iframe. undetected-chromedriver's image (Chrome 108, undetected-chromedriver 3.2.0) no
  longer starts: its chromedriver can't reach Chrome.
- **zendriver-docker is the only one with a real GPU** (the host's Intel GPU through `/dev/dri`) and
  no automation tell. Its template build reports a window larger than its screen (1948×1095 on
  1920×1080); the updated one tiles to half the screen, as Sway does.
- **Playwright's WebKit** on Linux reports an "Apple GPU" for WebGL, and a screen the size of the
  iframe it runs in (300×65).
- **Unbranded builds.** Puppeteer's image runs Chrome for Testing without turning off the field-trial
  testing config, so its TLS fingerprint has the extra extension (18) that plain launches of Chrome for
  Testing show.

## In a virtual machine

`2026-11-29-remote-vm` ran the whole matrix in a KVM guest on the second laptop
(`tools/automation/vm/create.sh` and `run.sh`): Ubuntu 26.04's cloud image, 6 vCPUs and 8 GB, Xvfb
and openbox, the browser sandbox through the same AppArmor rule as on the host, and the test server
inside the guest. The host's pulled browsers and environments were shared in over virtiofs at the
same paths. 56 of 63 clients sent results; the failures are the DOM runtimes, and Ubuntu's Firefox,
which the cloud image doesn't include.

Against bare metal on the same machine, TLS, HTTP/2 and header order don't change. What changes is
what the guest is given and how it is set up: `hardwareConcurrency` 6 instead of 12 and
`deviceMemory` 8 instead of 16, the cloud image's UTC and `en-US` (so `Accept-Language`, date and
number formats), 5 of the probed fonts instead of 8, the storage quota (a 40 GB disk), and the canvas
readout. Mullvad Browser hides every one of these; Tor Browser hides all but the language.

The tools rank as on bare metal: DrissionPage and zendriver differ from plain Chrome in nothing at
all, nodriver, pydoll and botasaurus only in window size. One tell depends on the machine:
puppeteer-extra's stealth plugin forces `Accept-Language: en-US`, which goes unnoticed in an `en-US`
guest and stands out on a French host.

## On a phone

`2026-11-29-phone-android` is the user's own Chrome 158 and Firefox 160 on a Xiaomi 2412DPC0AG
(Android 16, Mali-G720 GPU), each with its everyday profile, reaching the test server on a laptop over a VPN from a cellular
connection. The server ran with certificates from a 30-day CA limited by name constraints to that
one address and its sslip.io name, installed as a user CA on the phone. Nothing was attached to the
browser: `tools/automation/android-open.sh` handed it the `?auto` URL over ssh, either as an
`ACTION_VIEW` intent, the way a link from another app arrives (`-intent`, and the first visit, whose
tag was lost), or by typing it into the address bar (`-typed`). Firefox's typed visit was opened by
hand, without `?auto`, and sent with the page's button: its inline autocomplete mangled a URL typed
by script. `manual.sh` collected them. Firefox trusts user CAs only with "Use third-party CA
certificates" turned on in its settings, which was done for this run. The
server's and the phone's VPN addresses were replaced with 192.0.2.10 and 192.0.2.20, and the host
name with `fp-host.sslip.io`.

Against plain Chrome 158 on the desktop, the network layers match: the same JA4 and peetprint (JA3
differs only because Chrome shuffles its extensions), the same HTTP/2 settings, window update and
priority, and the same header order for every kind of request, including the
`sec-fetch-storage-access: active` that plain Chrome sends from its cross-site script. Request
priority urgency moves between visits on the phone as on the desktop. What differs is the device:
the mobile user agent and client hints (`Android 10; K` in the reduced string, model and Android 16 in
the high-entropy ones), the screen (376×835 at 3.25), touch and pointer media queries, the GPU,
8 cores and 8 GB, `pdfViewerEnabled: false`, `connection.type` `cellular`, the media codecs, and the
fonts the probe finds. TCP shows the VPN path, not the phone: MSS 1240, TTL 63.

How the link arrives shows in the navigation request. Opened from another app, Chrome on Android
sends `sec-fetch-site: cross-site` and no `sec-fetch-user`; typed, it sends `none` and `?1`. On the
desktop, a link handed over by another application (a second launch of the browser) sends `none` and
`?1`, so the same action looks different on the two platforms, and a cross-site navigation with no
referrer is ordinary for Chrome on Android.

Firefox 160 on Android against Firefox 161 on the desktop (a fresh profile) has the same JA4 and
peetprint and the same header order for every kind of request; only `Accept-Language` differs,
because the fresh desktop profile is `en-US`. Unlike Chrome, Firefox shows the platform at the
HTTP/2 layer: the phone sends `HEADER_TABLE_SIZE` 4096 and `INITIAL_WINDOW_SIZE` 32768 where the
desktop sends 65536 and 131072, with the same connection window and pseudo-header order. Opened from
another app, Firefox sends `sec-fetch-site: none` and `?1`, as desktop browsers do. Opened by hand,
it sent `none` with no `sec-fetch-user`; and the results request sent after a tap on the page's
button carries `priority: u=0`, which the one the page sends by itself doesn't.

### An app's WebView, with and without keiyoushi/runtime

The same phone also ran the page in an app's WebView (Android System WebView 157.0.8103.50), from
`tools/automation/webview-probe`: a minimal app built inside a clone of
[keiyoushi/runtime](https://github.com/keiyoushi/runtime) (`f8dae5d`), which configures its WebView as
that project's runner does (JavaScript and DOM storage on). Four runs, each in a fresh process:

- `plain-fg` and `keiyoushi-fg`: the WebView fills an Activity on screen, as a reader app's "open in
  WebView" does.
- `plain-bg` and `keiyoushi-bg`: a foreground service builds the WebView, lays it out to the screen's
  size and never attaches it to a window, as keiyoushi's `runWebView` and Mihon's headless runs do,
  while no Activity of the app is visible.
- `keiyoushi-*` first apply the runtime's `requested-with` patch and wait for it to report `applied`.
  The patch self-tests against `http://127.0.0.1`, so the app has to allow cleartext, as Mihon does;
  without that it reports `failed:self-test could not conclude` and backs off on later launches.

**`X-Requested-With`.** The plain WebView sends `X-Requested-With: <app package>` on every request
except the WebSocket handshake: the navigation, the cross-site iframe, scripts, images, form posts,
`fetch` and the worker's `fetch`, right after `accept`. With the patch it is gone from all of them,
in both modes, and nothing else changes: header order is otherwise the same, and the client probes
differ only as two runs of one WebView do.

**Foreground and background look the same.** The detached WebView reports `visibilityState`
`visible`, `hidden: false` and the same viewport (375×834, the whole screen) as the one on screen,
and requests, TLS and the client probes match apart from per-run noise. `hasFocus()` is false in
both, as it is in Chrome after an automatic page load.

**What still tells a WebView from Chrome on the same phone**, patched or not:

- The user agent: `; wv`, `Version/4.0`, the device model and build, and the full Chrome version,
  where Chrome sends the reduced `Android 10; K` and `158.0.0.0`; the client hints name
  `Android WebView` instead of `Google Chrome`.
- TLS: no Encrypted Client Hello extension, so JA4 `t13d1516h2_8daaf6152771_806a8c22fdea` against
  Chrome's `t13d1517h2_8daaf6152771_cb7bf5808d99`. HTTP/2 is the same.
- `window.chrome` is undefined; `navigator.platform` is `Linux aarch64` (Chrome: `Linux armv81`);
  `navigator.languages` is `fr-FR, en-US` and the Intl locale `fr-FR` (Chrome: `fr-FR, fr, en-US, en`
  and `fr`), although `Accept-Language` is the same; the WebGL renderer is `Mali-G720 MC7` instead of
  ANGLE's string; `connection.type` is `unknown`; the page has the whole screen; and the app's light
  theme doesn't match `prefers-color-scheme: dark`, nor does the WebView match
  `dynamic-range: high`.

## Tables

The rows run from the cleanest client to the most visible one.

### 2026-11-27-remote-baremetal

Plain launches (the controls): brave, camoufox, cft, chrome, chrome-beta, chromium, edge, firefox, firefox-deb, mullvad, opera, pw-firefox (navigator.webdriver true), tor, vivaldi.

| Client | Compared with | Differs from it in | Tells on its own |
| --- | --- | --- | --- |
| py-botasaurus-headed | chrome | window size | — |
| py-drissionpage-headed | chrome | window size | — |
| py-nodriver-headed | chrome | window size | — |
| py-pydoll-headed | chrome | window size | — |
| py-zendriver-headed | chrome | window size | — |
| pyu-selenium-driverless-headed | chrome | window size, headers (navigation) | — |
| bun-patchright-chrome-headed | chrome | storage.quota, window size, headers (challenge_post, worker_fetch) | — |
| bun-rebrowser-pw-chrome-headed | chrome | graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | — |
| py-camoufox-headed | camoufox | environment.userAgent, font_enumeration, graphics.webgl, svg_geometry, websocket_echo, window size, worker_navigator | — |
| bun-pw-firefox-headed | pw-firefox | window size | navigator.webdriver true |
| bun-pw-webkit-headed | — | — | navigator.webdriver true |
| bun-pw-webkit-headless | — | — | navigator.webdriver true |
| bun-rebrowser-puppeteer-chrome-headed | chrome | window size | top area +369 px against the plain browser (an emulated viewport) |
| pyu-undetected-chromedriver-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| bun-puppeteer-firefox-headed | firefox | environment.webdriver | navigator.webdriver true |
| py-selenium-firefox-headed | firefox | environment.webdriver | navigator.webdriver true |
| firefox-headless | firefox | environment.screen, graphics.webgl, window size | top area -26 px against the plain browser (an emulated viewport) |
| pyu-undetected-geckodriver-headed | firefox | environment.webdriver, environment_audit.webdriver_descriptor | navigator.webdriver deleted |
| py-camoufox-headless | camoufox | font_enumeration, graphics.webgl, svg_geometry, window size | top area -26 px against the plain browser (an emulated viewport) |
| bun-pw-chrome-headed | chrome | environment.webdriver, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| bun-pw-edge-headed | edge | environment.webdriver, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| py-seleniumbase-uc-headed | chrome | environment_audit.automation, environment_audit.hash, environment_audit.window_properties, window size, headers (navigation) | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| pyu-undetected-playwright-headed | chrome | environment.webdriver, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| chrome-headless | chrome | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, window size, worker_navigator | HeadlessChrome in the user agent |
| bun-lightpanda-puppeteer | — | — | user agent Lightpanda/1.0; no fonts |
| bun-puppeteer-chrome-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-puppeteer-real-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-pw-firefox-headless | pw-firefox | environment.screen, graphics.webgl, window size | navigator.webdriver true; top area -26 px against the plain browser (an emulated viewport) |
| bun-puppeteer-firefox-headless | firefox | environment.screen, environment.webdriver, graphics.webgl, window size | navigator.webdriver true; top area -26 px against the plain browser (an emulated viewport) |
| py-selenium-firefox-headless | firefox | environment.screen, environment.webdriver, graphics.webgl, window size | navigator.webdriver true; top area -26 px against the plain browser (an emulated viewport) |
| bun-puppeteer-stealth-chrome-headed | chrome | environment.language, environment.languages, window size, worker_navigator, headers (all requests) | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | chromium | environment.screen, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true; top area -62 px against the plain browser (an emulated viewport) |
| bun-patchright-chromium-headless | chromium | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, window size, worker_navigator, headers (all requests), TLS (all requests) | HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | chrome | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, window size | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | chrome | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, window size, worker_navigator, headers (challenge_post, worker_fetch) | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | cft | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, window size, worker_navigator, TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -167 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-new-headless | chromium | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, storage.quota, window size, worker_navigator, headers (challenge_post, worker_fetch) | navigator.webdriver true; HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | chromium | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, window size, worker_navigator, headers (all requests), TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | cft | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, window size, worker_navigator, headers (all requests), TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headless | chrome | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, window size, worker_navigator | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +52 px against the plain browser (an infobar) |

Header lines that differ from the control (`-` control only, `+` client only):

- **bun-patchright-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless** — challenge_post: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell** — challenge_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed** — challenge_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell** — challenge_post: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-rebrowser-pw-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **py-seleniumbase-uc-headed** — navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed** — navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`

### 2026-11-27-laptop-baremetal

Plain launches (the controls): brave, camoufox, cft, chrome, chrome-beta, chromium, edge, firefox, firefox-deb, firefox-distro, mullvad, opera, pw-firefox (navigator.webdriver true), tor, vivaldi.

| Client | Compared with | Differs from it in | Tells on its own |
| --- | --- | --- | --- |
| py-botasaurus-headed | chrome | window size | — |
| py-drissionpage-headed | chrome | window size | — |
| py-nodriver-headed | chrome | window size | — |
| py-pydoll-headed | chrome | window size | — |
| py-zendriver-headed | chrome | window size | — |
| pyu-selenium-driverless-headed | chrome | window size, headers (navigation) | — |
| bun-patchright-chrome-headed | chrome | storage.quota, stylesheets, window size, headers (challenge_post, worker_fetch) | — |
| bun-rebrowser-pw-chrome-headed | chrome | graphics.webgl, storage.quota, stylesheets, window size, headers (challenge_post, worker_fetch) | — |
| py-camoufox-headed | camoufox | emoji_color, environment.platform, environment.screen, environment.userAgent, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.webgl, graphics.webgpu, image, rects, svg_geometry, websocket_echo, window size, worker_navigator | — |
| bun-pw-firefox-headed | pw-firefox | window size | navigator.webdriver true |
| bun-pw-webkit-headed | — | — | navigator.webdriver true |
| bun-pw-webkit-headless | — | — | navigator.webdriver true |
| bun-rebrowser-puppeteer-chrome-headed | chrome | window size | top area +373 px against the plain browser (an emulated viewport) |
| pyu-undetected-chromedriver-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| bun-puppeteer-firefox-headed | firefox | environment.webdriver | navigator.webdriver true |
| py-selenium-firefox-headed | firefox | environment.webdriver | navigator.webdriver true |
| pyu-undetected-geckodriver-headed | firefox | environment.webdriver, environment_audit.webdriver_descriptor | navigator.webdriver deleted |
| firefox-headless | firefox | environment.screen, graphics.webgl, stylesheets, window size | top area -9 px against the plain browser (an emulated viewport) |
| py-seleniumbase-uc-headed | chrome | environment_audit.automation, environment_audit.hash, environment_audit.window_properties, window size, headers (navigation) | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| bun-pw-chrome-headed | chrome | environment.webdriver, graphics.webgl, storage.quota, stylesheets, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| bun-pw-edge-headed | edge | environment.webdriver, graphics.webgl, storage.quota, stylesheets, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| pyu-undetected-playwright-headed | chrome | environment.webdriver, graphics.webgl, storage.quota, stylesheets, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| chrome-headless | chrome | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, stylesheets, window size, worker_navigator | HeadlessChrome in the user agent |
| py-camoufox-headless | camoufox | emoji_color, environment.platform, environment.screen, environment.userAgent, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.webgl, graphics.webgpu, image, rects, stylesheets, svg_geometry, websocket_echo, window size, worker_navigator | top area -9 px against the plain browser (an emulated viewport) |
| bun-lightpanda-puppeteer | — | — | user agent Lightpanda/1.0; no fonts |
| bun-puppeteer-chrome-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| bun-pw-firefox-headless | pw-firefox | environment.screen, graphics.webgl, window size | navigator.webdriver true; top area -9 px against the plain browser (an emulated viewport) |
| bun-puppeteer-firefox-headless | firefox | environment.screen, environment.webdriver, graphics.webgl, stylesheets, window size | navigator.webdriver true; top area -9 px against the plain browser (an emulated viewport) |
| bun-puppeteer-stealth-chrome-headed | chrome | environment.language, environment.languages, window size, worker_navigator, headers (all requests) | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| py-selenium-firefox-headless | firefox | environment.screen, environment.webdriver, graphics.webgl, stylesheets, window size | navigator.webdriver true; top area -9 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headed | chromium | environment.screen, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, storage.quota, stylesheets, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true; top area -58 px against the plain browser (an emulated viewport) |
| bun-patchright-chromium-headless | chromium | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, window size, worker_navigator, headers (all requests), TLS (all requests) | HeadlessChrome in the user agent; top area -143 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | chrome | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, window size | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | chrome | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, stylesheets, window size, worker_navigator, headers (challenge_post, worker_fetch) | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | cft | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, stylesheets, window size, worker_navigator, TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -163 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-new-headless | chromium | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, storage.quota, stylesheets, window size, worker_navigator, headers (challenge_post, worker_fetch) | navigator.webdriver true; HeadlessChrome in the user agent; top area -143 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | chromium | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, window size, worker_navigator, headers (all requests), TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -143 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | cft | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, window size, worker_navigator, headers (all requests), TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -143 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headless | chrome | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, stylesheets, window size, worker_navigator | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +56 px against the plain browser (an infobar) |

Header lines that differ from the control (`-` control only, `+` client only):

- **bun-patchright-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless** — challenge_post: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell** — challenge_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed** — challenge_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell** — challenge_post: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; cors_script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; form: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; iframe: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; navigation: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; page_image: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; script_redirect: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-rebrowser-pw-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **py-seleniumbase-uc-headed** — navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed** — navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`

### 2026-11-29-remote-vm

Plain launches (the controls): brave, camoufox, cft, chrome, chrome-beta, chromium, edge, firefox, firefox-deb, mullvad, opera, pw-firefox (navigator.webdriver true), tor, vivaldi.

| Client | Compared with | Differs from it in | Tells on its own |
| --- | --- | --- | --- |
| py-botasaurus-headed | chrome | window size | — |
| py-drissionpage-headed | chrome | **nothing** | — |
| py-nodriver-headed | chrome | window size | — |
| py-pydoll-headed | chrome | window size | — |
| py-zendriver-headed | chrome | **nothing** | — |
| pyu-selenium-driverless-headed | chrome | window size, headers (navigation) | — |
| bun-patchright-chrome-headed | chrome | storage.quota, window size, headers (challenge_post, worker_fetch) | — |
| bun-rebrowser-pw-chrome-headed | chrome | graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | — |
| py-camoufox-headed | camoufox | emoji_color, environment.hardwareConcurrency, environment.platform, environment.screen, environment.userAgent, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.webgl, graphics.webgpu, rects, svg_geometry, window size, worker_fetch, worker_navigator | — |
| bun-puppeteer-stealth-chrome-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| bun-pw-firefox-headed | pw-firefox | window size | navigator.webdriver true |
| bun-pw-webkit-headless | — | — | navigator.webdriver true |
| bun-rebrowser-puppeteer-chrome-headed | chrome | window size | top area +369 px against the plain browser (an emulated viewport) |
| pyu-undetected-chromedriver-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| bun-puppeteer-firefox-headed | firefox | environment.webdriver | navigator.webdriver true |
| firefox-headless | firefox | environment.screen, window size | top area -22 px against the plain browser (an emulated viewport) |
| py-selenium-firefox-headed | firefox | environment.webdriver | navigator.webdriver true |
| pyu-undetected-geckodriver-headed | firefox | environment.webdriver, environment_audit.webdriver_descriptor | navigator.webdriver deleted |
| bun-pw-chrome-headed | chrome | environment.webdriver, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| bun-pw-edge-headed | edge | environment.webdriver, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| py-seleniumbase-uc-headed | chrome | environment_audit.automation, environment_audit.hash, environment_audit.window_properties, window size, headers (navigation) | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| pyu-undetected-playwright-headed | chrome | environment.webdriver, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| chrome-headless | chrome | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, window size, worker_navigator | HeadlessChrome in the user agent |
| py-camoufox-headless | camoufox | emoji_color, environment.platform, environment.screen, environment.userAgent, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.webgl, graphics.webgpu, rects, svg_geometry, window size, worker_fetch, worker_navigator | top area -22 px against the plain browser (an emulated viewport) |
| bun-lightpanda-puppeteer | — | — | user agent Lightpanda/1.0; no fonts |
| bun-pw-webkit-headed | — | — | navigator.webdriver true; Accept-Language C against an en-US-u-va-posix locale |
| bun-puppeteer-chrome-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-puppeteer-real-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-pw-firefox-headless | pw-firefox | environment.screen, window size | navigator.webdriver true; top area -22 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-puppeteer-firefox-headless | firefox | environment.screen, environment.webdriver, window size | navigator.webdriver true; top area -22 px against the plain browser (an emulated viewport) |
| py-selenium-firefox-headless | firefox | environment.screen, environment.webdriver, window size | navigator.webdriver true; top area -22 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headed | chromium | environment.screen, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, storage.quota, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true; top area -62 px against the plain browser (an emulated viewport) |
| bun-patchright-chromium-headless | chromium | environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, window size, worker_navigator, headers (all requests), TLS (all requests) | HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | chrome | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, window size | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | chrome | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, window size, worker_navigator, headers (challenge_post, worker_fetch) | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | cft | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, window size, worker_navigator, TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -167 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-new-headless | chromium | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, storage.quota, window size, worker_navigator, headers (challenge_post, worker_fetch) | navigator.webdriver true; HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | chromium | environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, window size, worker_navigator, headers (all requests), TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | cft | behavior.hover, behavior.pointer, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, window size, worker_navigator, headers (all requests), TLS (all requests) | navigator.webdriver true; HeadlessChrome in the user agent; top area -147 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headless | chrome | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, window size, worker_navigator | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +52 px against the plain browser (an infobar) |

Header lines that differ from the control (`-` control only, `+` client only):

- **bun-patchright-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless** — challenge_post: `+sec-fetch-storage-access: active`, `-accept-language: en-US,en;q=0.9`; cors_script: `-accept-language: en-US,en;q=0.9`; form: `-accept-language: en-US,en;q=0.9`; iframe: `-accept-language: en-US,en;q=0.9`; image: `-accept-language: en-US,en;q=0.9`; navigation: `-accept-language: en-US,en;q=0.9`; orchestrator: `-accept-language: en-US,en;q=0.9`; orchestrator_post: `-accept-language: en-US,en;q=0.9`; page_image: `-accept-language: en-US,en;q=0.9`; script: `-accept-language: en-US,en;q=0.9`; script_redirect: `-accept-language: en-US,en;q=0.9`; websocket: `-accept-language: en-US,en;q=0.9`; worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: en-US,en;q=0.9`; worker_fetch_without_credentials: `-accept-language: en-US,en;q=0.9`
- **bun-puppeteer-cft-shell** — challenge_post: `-accept-language: en-US,en;q=0.9`; cors_script: `-accept-language: en-US,en;q=0.9`; form: `-accept-language: en-US,en;q=0.9`; iframe: `-accept-language: en-US,en;q=0.9`; image: `-accept-language: en-US,en;q=0.9`; navigation: `-accept-language: en-US,en;q=0.9`; orchestrator: `-accept-language: en-US,en;q=0.9`; orchestrator_post: `-accept-language: en-US,en;q=0.9`; page_image: `-accept-language: en-US,en;q=0.9`; script: `-accept-language: en-US,en;q=0.9`; script_redirect: `-accept-language: en-US,en;q=0.9`; websocket: `-accept-language: en-US,en;q=0.9`; worker_fetch: `-accept-language: en-US,en;q=0.9`; worker_fetch_without_credentials: `-accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell** — challenge_post: `+sec-fetch-storage-access: active`, `-accept-language: en-US,en;q=0.9`; cors_script: `-accept-language: en-US,en;q=0.9`; form: `-accept-language: en-US,en;q=0.9`; iframe: `-accept-language: en-US,en;q=0.9`; image: `-accept-language: en-US,en;q=0.9`; navigation: `-accept-language: en-US,en;q=0.9`; orchestrator: `-accept-language: en-US,en;q=0.9`; orchestrator_post: `-accept-language: en-US,en;q=0.9`; page_image: `-accept-language: en-US,en;q=0.9`; script: `-accept-language: en-US,en;q=0.9`; script_redirect: `-accept-language: en-US,en;q=0.9`; websocket: `-accept-language: en-US,en;q=0.9`; worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: en-US,en;q=0.9`; worker_fetch_without_credentials: `-accept-language: en-US,en;q=0.9`
- **bun-pw-chromium-new-headless** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-rebrowser-pw-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **py-seleniumbase-uc-headed** — navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed** — navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`

### 2026-11-29-remote-docker-generic

Plain launches (the controls): brave, camoufox, chrome, chrome-beta, edge, firefox, firefox-deb, pw-firefox (navigator.webdriver true).

| Client | Compared with | Differs from it in | Tells on its own |
| --- | --- | --- | --- |
| pyu-undetected-chromedriver-headed | chrome | window size | — |
| bun-patchright-chrome-headed | chrome | window size, headers (challenge_post, worker_fetch) | — |
| py-camoufox-headed | camoufox | emoji_color, environment.platform, environment.screen, environment.userAgent, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.webgl, graphics.webgpu, rects, svg_geometry, window size, worker_navigator | — |
| bun-pw-firefox-headed | pw-firefox | window size | navigator.webdriver true |
| py-botasaurus-headed | chrome | window size | top area +52 px against the plain browser (an infobar) |
| py-drissionpage-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| py-nodriver-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| py-pydoll-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| py-zendriver-headed | chrome | window size | top area +56 px against the plain browser (an infobar) |
| pyu-selenium-driverless-headed | chrome | window size, headers (navigation) | top area +56 px against the plain browser (an infobar) |
| pyu-undetected-geckodriver-headed | firefox | environment.webdriver, environment_audit.webdriver_descriptor | navigator.webdriver deleted |
| bun-pw-chrome-headed | chrome | environment.webdriver, graphics.webgl, window size, headers (challenge_post, worker_fetch) | navigator.webdriver true |
| bun-puppeteer-chrome-headed | chrome | environment.webdriver, window size | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| chrome-headless | chrome | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, window size, worker_navigator | HeadlessChrome in the user agent; top area +52 px against the plain browser (an infobar) |
| py-selenium-chrome-headed | chrome | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, window size | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |

Header lines that differ from the control (`-` control only, `+` client only):

- **bun-patchright-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headed** — challenge_post: `+sec-fetch-storage-access: active`; worker_fetch: `+sec-fetch-storage-access: active`
- **pyu-selenium-driverless-headed** — navigation: `-sec-fetch-user: ?1`

