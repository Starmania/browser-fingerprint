# One site's checks against the Chromium clients, December 2026

`web/epsilon.js` reproduces the checks epsilonscan.to ran in the browser in December 2026 to tell
Google Chrome from automated or disguised clients (see the README's "One site's checks"). They come
from its collector chunk, `build/assets/Cx9r-H1db.js`, read from a capture of one normal visit. The
rest of the site holds nothing else of the kind. Its other app chunks only size a cache from
`deviceMemory`, send analytics and pick a UI effect. Its `gmetrics` scripts are Google Tag Manager
served from its own domain, and `japan.epsilonscan.to` is a pop-under ad network.

Two runs on this laptop carry the checks:

- `2026-12-16-laptop-xvfb-chrome`: 35 Chromium clients under Xvfb, 34 of which sent results
  (undetected-chromedriver crashes on this laptop, as in every run).
- `2026-12-16-laptop-realdisplay-chrome`: the 7 clean browsers and the 10 automated clients with no
  other tell, maximized on the real desktop. All 17 sent results.

- `2026-12-17-laptop-xvfb-full`: the whole matrix, all 63 clients, under Xvfb. 55 sent results. The
  8 failures are the usual ones: jsdom and happy-dom never send, puppeteer-real-browser can't run
  under Bun, and undetected-chromedriver crashes. The end-to-end suite (`e2e/run.mjs`) ran after it
  and passed all 123 checks in Chromium, Firefox and WebKit.

The per-client table is the "Site checks (epsilonscan.to)" column in `chromium-tables.md`.

## What the checks catch

**The DevTools-protocol probe does most of the work.** The page sets `Error.prepareStackTrace`, then
logs `new Error()` with `console.debug`. With a DevTools client attached and its Runtime domain
enabled, the stack gets formatted. It catches Playwright (Chrome, Chromium, Edge, headed and
headless, undetected-playwright) and Puppeteer (Chrome, Chrome for Testing, the headless shell,
stealth, undetected-browser). It also catches Selenium, both headed and headless. It does not catch
the clients built to avoid `Runtime.enable`: patchright, rebrowser-playwright, rebrowser-puppeteer,
puppeteer-real-browser, nodriver, zendriver, pydoll, DrissionPage, botasaurus and
selenium-driverless. Nor does it catch Chrome's own `--headless` when nothing is attached. The
older trick, a `stack` getter on a logged error, no longer fires in Chrome 158.

**Leftovers are the next catch.**

- Selenium leaves eight `cdc_…` globals and a plain object of stashed natives.
- SeleniumBase UC mode leaves one `cdc_…_ShadowRoot`.
- Selenium, headless included, and puppeteer-extra stealth show a 143 px (Xvfb) or 168 px (real
  desktop) band above the page: the "controlled by automated test software" infobar.

**Not focused while visible** fires under Xvfb for most clients, Brave and nodriver included. This
laptop's Xvfb runs without a window manager, so no window ever gets focus. On the real desktop only
Brave shows it. So this check works on a real screen and says little under a bare Xvfb.

**No catches** from replaced natives, prototype additions, the clean-realm engine check (every client
gives exactly `v8`), H.264 on a desktop OS (no Windows or macOS client here), or the CSS, SVG and
`DOMMatrix` arithmetic (every client computes it exactly). They are aimed at stealth plugins that
patch functions, at engines that claim to be Chrome, and at fake DOMs. Lightpanda and jsdom were not
run here.

**The Google-voices check never fires, because of how the site wrote it.** It flags `Google Chrome`
brands with voices but none of Google's. The clients that lose Google's voices lose all voices:
rebrowser-puppeteer and rebrowser-playwright on the real desktop, and Puppeteer, Playwright and
Selenium under Xvfb. Since there are zero voices, the condition never holds. `web/chrome.js` reports
the count itself, which separates these clients from Chrome (19 voices, 17 of them Google's).

**Outside Chromium, the engine check carries the result.** Every Firefox build reads as Gecko in a
clean iframe: plain, Mozilla's deb, the snap, Playwright's, camoufox, Tor and Mullvad. Playwright's two
WebKit builds read as WebKit. None of them gives `v8`, so a non-Blink browser claiming to be Chrome
is caught whatever its user agent says. Lightpanda, which reports `engine: chromium`, is caught
twice: the DevTools-protocol probe fires, and its `DOMMatrix` arithmetic comes out wrong.

## Across all the checks on the real desktop

Among the clients built to pass, the site's checks catch none. What still separates them from Chrome
comes from the Chrome checks and the transport:

| Client | Site checks | Chrome checks | Elsewhere |
| --- | --- | --- | --- |
| patchright, rebrowser-playwright | · | rebrowser-playwright has no voices | `sec-fetch-storage-access: active` on cross-site POSTs, viewport 1280×720 |
| rebrowser-puppeteer | · | no voices | viewport 800×600 |
| puppeteer-extra stealth | DevTools protocol, infobar | · | `Accept-Language` forced to en-US |
| nodriver, zendriver, pydoll, DrissionPage, selenium-driverless | · | · | default window size (946×1180), not maximized |
| botasaurus | · | · | none: maximized, voices, TLS and headers as Chrome |

The other Chromium browsers, which the site doesn't target:

| Browser | Site checks | Chrome checks |
| --- | --- | --- |
| Brave | not focused | no voices, Widevine refused, 7 plugins instead of 5 |
| Opera | · | no `speechSynthesis` at all, Widevine refused |
| Edge | · | 321 voices, none Google's |
| Chromium, Chrome for Testing | · | no voices |

## Left out

The site's collector also decrypts the chapter images (AES-GCM keys from HKDF, `aes128gcm`
records, the `.ece` files), signs its report with HMAC and a WebAssembly module, and sends it to
`/api/v1/*` with server seeds and `<meta>` flags mixed in. None of that is reproduced. It is the
site's access control and protocol, not detection. The license and notice strings, and the
pop-under ad script, are left out too.
