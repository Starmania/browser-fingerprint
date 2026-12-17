# The client matrix, Chromium subset, against Chrome

This covers the Chromium-powered sessions of the matrix: 51 from November 2026 and 41 from the December rerun (see `README.md` here),
measured against Google Chrome 158. On desktop the comparison is with plain Chrome in the same run,
and on the phone with the `chrome-158-android` baseline. The per-run tables are in
`chromium-tables.md`, made with:

```sh
python3 tools/chromium_matrix.py captures/matrix/2026-11-2*/ > captures/matrix/chromium-tables.md
```

The subset is Chrome stable and beta, Chrome for Testing, Chromium, Edge, Brave, Opera, every
automation framework and headless mode driving one of them, Android Chrome and the Android WebView.
Vivaldi is left out, and so is Lightpanda, which reports `engine: chromium` but isn't Chromium.

## Identity: does the client agree with itself?

These checks compare the `User-Agent` header with `navigator.userAgent`, and `sec-ch-ua` on every
request with `navigator.userAgentData` (brands, full versions, platform, mobile). They also compare
the worker's navigator with the page's, the user agent's vendor token with the brand it implies,
and `Accept-Language` with `navigator.language`.

**Vendor browsers disagree nowhere.** Chrome, beta, Chrome for Testing, Chromium, Edge, Brave, Opera,
Android Chrome and the WebView each say the same thing in every place. Edge pairs `Edg/` with
`Microsoft Edge`, Opera pairs `OPR/` with `Opera`, and the WebView pairs `; wv` with
`Android WebView`. Brave puts no token in its user agent, brands itself `Brave` and reduces its full
versions to `158.0.0.0`. Each vendor's Chromium build differs: Edge 158.0.8127.89, Opera
158.0.8127.37, Chrome .88.

**The disagreements all come from automation:**

- **New headless says two different things.** Its user agent says `HeadlessChrome/158`, while
  `sec-ch-ua` and `userAgentData.brands` say `Google Chrome` (or only `Chromium`). This affects
  Chrome's `--headless`, Playwright's and Selenium's headless Chrome, Puppeteer's headless Chrome
  for Testing, and Puppeteer's Docker image. The headless shell is consistent, because it brands
  itself `HeadlessChrome` in both places.
- **The headless shell sends no `Accept-Language` at all**, while `navigator.language` is `fr` or
  `en-US`. This affects Playwright's Chromium headless shell (bare metal and its Docker images),
  patchright's headless Chromium, and Puppeteer's Chrome for Testing shell.
- **`navigator.webdriver` is true** under Playwright, Puppeteer and Selenium, and under the tools
  built on them that don't hide it: undetected-browser, puppeteer-real-browser and
  undetected-playwright.

## Against Chrome: what differs below the page

**TLS.** Chrome sends 17 extensions in its ClientHello, on both desktop and Android. Edge, Brave
and the Android WebView send 16: they lack extension 51764 (`0xCA34`), which only Google's own
builds send. Their JA4 is `t13d1516h2_…_806a8c22fdea` against Chrome's `t13d1517h2_…_cb7bf5808d99`,
with the same cipher hash. Opera's TLS is identical to Chrome's. Chrome beta 159 matches Chrome
158. Chromium and Chrome for Testing launched plainly add extension 4832, from Chromium's
field-trial testing config, and send 18.

**HTTP/2.** The SETTINGS, window update and pseudo-header order are identical for every vendor and
every tool. botasaurus's Docker image shows up in that column only because it never made the
`script` request.

**Headers.**

- **Edge** drops `image/jxl` from `Accept` on navigations, frames, forms and images. It keeps its
  own language list (`fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`) rather than the system's.
- **Brave** adds `sec-gpc: 1` to every request but the WebSocket. It cuts `Accept-Language` to
  `fr-FR,fr;q=0.5` and drops `application/signed-exchange` from the navigation `Accept`. It also
  sends `sec-fetch-storage-access: none` instead of `active` on cross-site requests, because it
  blocks third-party cookies.
- **Opera** sends `sec-ch-ua`, `sec-ch-ua-mobile` and `sec-ch-ua-platform` on the dedicated worker's
  fetches, where Chrome sends no client hints. It is the only browser here whose header order
  differs from Chrome's on otherwise identical requests.
- **The Android WebView** adds `X-Requested-With: <app package>` to every request. keiyoushi's patch
  removes it. Its TLS still lacks `0xCA34`.

**Page.**

- **Brave** randomizes `deviceMemory`, `hardwareConcurrency`, canvas and emoji rendering, and the
  keyboard layout.
- **Opera** answers `''` instead of `probably` for four of the media types checked with
  `canPlayType`.
- **Edge** differs only in identity and language.

## Automation against Chrome

These match the earlier control comparison, now with Chrome itself as the reference.

- **Identical to Chrome apart from window size:** nodriver, zendriver, pydoll, DrissionPage,
  botasaurus and undetected-chromedriver, on every machine.
- **Playwright's browser context** (Playwright, patchright, rebrowser-playwright,
  undetected-playwright) adds `sec-fetch-storage-access: active` to the cross-site POST and the
  worker fetch. It also raises the storage quota and runs WebGL on SwiftShader.
- **selenium-driverless and SeleniumBase UC** change only the navigation's `sec-fetch-*`, because of
  how they open the page. SeleniumBase also leaves one `cdc_` global.
- **puppeteer-extra stealth** rewrites `Accept-Language` on every request (14 kinds) to `en-US` and
  shows the automation infobar.
- **Docker images that ship their own Chrome** give themselves away by version alone: zendriver's
  template ships Chrome 131 and botasaurus's image ships Chrome 151.

## How the page was reached, not what the browser is

Android Chrome opened from another app's intent sends `sec-fetch-site: cross-site` and no
`sec-fetch-user` on the navigation, unlike a typed URL. Treat these as the visit's context, not
as an inconsistency.

## December rerun on this laptop

Two runs repeat the subset with this branch's server, where the page's own headers are
`x-fp-token` and `x-fp-attempt`. Both used the same browser versions as November.

- **`2026-12-16-laptop-xvfb`:** the 36 automated and plain clients under Xvfb 1920×1080, with no
  window manager installed. 34 sent results. undetected-chromedriver's Chrome crashed twice, as it
  did on this laptop in November. puppeteer-real-browser fails under Bun, which can't load its
  native module, and its Node run is in the table.
- **`2026-12-16-laptop-realdisplay`:** the seven clean browsers, launched plainly and maximized
  (`MAXIMIZE=1`) on the desktop (GNOME on Wayland, 1920×1200, display scale 100%, text scaling 1.25). Every window is 1483×928 CSS
  pixels. Without `MAXIMIZE=1`, only Opera opens maximized; the others open at Chromium's default
  946×1180.
- **`2026-12-16-laptop-realdisplay-text100`:** the same seven, maximized, with GNOME's text scaling
  set back to 1.0 (`Xft.dpi` 96). Every browser reports `devicePixelRatio` 1, and windows are
  1853×1168. Between plain Chrome at text 1.25 and at 1.0, only scale-dependent fields change: the
  ratio, window and viewport sizes in CSS pixels, the canvas hash, sub-pixel text and SVG
  measurements (`rects`, `svg_geometry`), and the computed style hash, which follows the window
  size. Headers, TLS, HTTP/2, fonts and every vendor difference are the same.
- **`2026-12-16-laptop-realdisplay-automation`:** the automated Chromium clients on the desktop with
  text scaling 1.25, against plain Chrome, Chrome for Testing, Chromium and Edge launched in the same
  pass. 30 of 32 sent results. Chrome's own `--headless` timed out on a crash-report lock in the
  user's Chrome folder, and undetected-chromedriver crashed again.
  - **Pixel density.** Every headed client reports `devicePixelRatio` 1.25, like plain Chrome,
    Puppeteer and Playwright included: their emulated viewport keeps the system's ratio. Only the
    headless modes report 1, and so does Playwright's bundled Chromium even when headed, which also
    emulates a 1280×720 screen. All of those already show `navigator.webdriver`, `HeadlessChrome` or
    a missing `Accept-Language`.
  - **Window size** is the visible difference among the clients without other tells. Puppeteer-based
    tools keep an 800×600 viewport, Playwright-based ones 1280×720, and SeleniumBase opens 1280×840.
    nodriver, zendriver, pydoll, DrissionPage and selenium-driverless open Chromium's default
    946×1180. Only botasaurus opens maximized, like a person's window.

Every finding above holds again, field for field. Some details:

- **Pixel density.** Under Xvfb every client reports `devicePixelRatio` 1, including the headless
  modes, which emulate a smaller screen but not another ratio. So no automated client needed a
  real-screen rerun. On the desktop every browser reports 1.25. That ratio comes from GNOME's
  text scaling factor (1.25, `Xft.dpi` 120), not the display scale, which is 100%: Chromium on
  Linux derives its device scale factor from the font DPI. Xvfb has no such setting, so it can't
  show a tool that forces a ratio of 1.
- **Screen size.** Brave reports a different screen each visit: 1680×1050 in November, 2560×1440
  now, on a 1920×1200 display. It also gives `hardwareConcurrency` and `deviceMemory` new values each
  time. Every other browser reports the real screen.
- **Color scheme.** Plain Chrome under Xvfb now matches `prefers-color-scheme: dark`, from the
  desktop's theme. Playwright and its forks (patchright, rebrowser-playwright, undetected-playwright)
  and every headless mode report light instead. That shows up as `stylesheets` in the tables.
- **What the windows show.** A screenshot pass on the desktop (`SHOTS` with
  `SHOT_CMD=tools/automation/shot-kms.sh`, kept outside the repository) shows every clean browser
  maximized, with the test page in one tab:
  - **Chrome for Testing and Playwright's Chromium** show the "reserved for automated tests" bar,
    which is the 56 px they lose against Chrome. Playwright's Chromium is a Chrome for Testing
    build.
  - **Opera** shows its "help improve Opera" data-collection bar (the 28 px) and offers to translate
    the page from English.
  - **Opera is the only one that ignores the desktop's dark theme.** It renders the page light and
    doesn't match `prefers-color-scheme: dark`, where Chrome, Edge, Brave and Chrome for Testing do.
- **botasaurus** skipped the cross-site `cors_script` request in this run. Its Docker image skipped
  `script` in November. Missing request kinds look like a botasaurus pattern, not a fingerprint
  difference.
- **Header position.** Chrome places `x-fp-attempt` before `content-type`, where `cf-chl-ra` came
  after it. So the two POSTs' header order differs between November and December captures because
  of the header names, not the browser. Compare runs from the same month with each other.

## To look at next

- Whether `0xCA34` is a stable marker of Google-built Chrome, or a field trial that comes and goes.
  Recapturing Chrome, Edge and Brave on another day and channel would tell.
- Opera's worker client hints: whether this holds on Windows and macOS, and for shared and service
  workers.
- Edge's `Accept` without `image/jxl`: whether it follows a policy or the version.
- The identity checks only read what the page already records. A cross-check of
  `userAgentData.getHighEntropyValues()` inside the worker, and of `sec-ch-ua-full-version-list`
  once the server asks for it with `Accept-CH`, would cover more.

## Ranking

`RANKING.md` ranks the Chromium-powered clients of `2026-12-17-laptop-xvfb-botrefund`, the run with
every check, in three tiers: browsers run by hand, automation tools with nothing left that sets them
apart from plain Chrome, then the rest. Within a tier, clients a real site check catches (BotRefund,
epsilonscan.to, disagreeing claims, the matrix's tells) rank below those it doesn't, then fewer
differences rank higher. It's made with:

```sh
python3 tools/rank_matrix.py captures/matrix/2026-12-17-laptop-xvfb-botrefund \
  --real captures/matrix/2026-12-16-laptop-realdisplay-chrome > captures/matrix/RANKING.md
```

- **Perfect automation:** nodriver, pydoll and zendriver. Under Xvfb, Openbox leaves their windows
  unfocused, which epsilonscan.to's check catches. On the real display they had focus, like plain
  Chrome, so the ranking doesn't count it. On the real display, pydoll's navigation request also
  carried `cache-control: max-age=0`, which this run doesn't show.
- **One difference:** DrissionPage denies notifications and push. selenium-driverless's navigation
  lacks `sec-fetch-user: ?1`, as a navigation the page didn't start does. Both show it in every run.
- **Unchecked:** the runs are automatic, so BotRefund's pointer and keyboard checks never see anyone
  interact. A tool can rank as perfect here and still be caught by how it clicks or types.

## Storage partitioning

`web/partition.js` checks it from a frame on the main site, nested in the cross-site frame (A in B in
A). Chrome partitions that frame's storage by its top-level site and its cross-site ancestor, so it
can't see what the top page stored. A browser launched with `ThirdPartyStoragePartitioning` disabled
gives it the top page's `localStorage` and `sessionStorage`, and lets its `BroadcastChannel` reach
the top page. Playwright puts that feature in its `--disable-features` list (`chromiumSwitches.ts`,
playwright issue 32230).

In `2026-12-17-laptop-xvfb-partition`, a ten-client subset:

| Storage | Clients |
| --- | --- |
| Shared with the top page | Playwright on Chrome, patchright, undetected-playwright, Playwright's headless shell |
| Partitioned, as in Chrome | Chrome, Chromium and Chrome for Testing run by hand, Puppeteer, nodriver, rebrowser-playwright |

rebrowser-playwright strips `ThirdPartyStoragePartitioning` from Playwright's list when it launches,
unless `REBROWSER_PATCHES_WEBDRIVER_FIX=0`. It still disables `AvoidCorsURLLoaderRestartOnRedirect`,
so it keeps the `Sec-Fetch-Storage-Access: active` header on same-origin requests from the
cross-site frame that the other Playwright clients send. Without that feature, Chrome turns a
`same-origin` credentials mode into `include` before it reaches the network loader
(`CorsURLLoader::StartNetworkRequest`). The header only goes out with `include`
(`SetSecFetchStorageAccessHeader`).
