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
display's scaling (1 under Xvfb, 1.25 on the desktop). Headers, TLS and HTTP/2 are identical, except
in Brave, which randomizes some values per session. So the Xvfb runs compare tools fairly with each
other, and `2026-11-27-laptop-realdisplay` is the reference for what a person's browser looks like on
this hardware.

On the real desktop, Chrome on Wayland reports its screen in device pixels (1920×1200 at 125%) and
its window in CSS pixels, and its `availHeight` is the full screen height, because Wayland hides the
desktop's panels from applications. Firefox reports the screen in CSS pixels (1536×960).

## Fixed while making these runs

- One certificate covered both test hosts, so trusted Chromium browsers sent the cross-site requests
  over the main site's connection (`fix(tls): give each host its own certificate`).
- The page could wait forever for a proof-of-work worker
  (`fix(probes): give the proof and benchmark workers a time limit`).
- The harness passed `--ignore-certificate-errors` to the Chrome of several Python frameworks, which
  added Chrome's warning bar to their results; their Chrome now trusts the test CA instead.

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

