# Client matrix, December 2026

Every client the matrix knows (browsers launched as a person would, automation frameworks and their
stealth forks, DOM runtimes) visits the test page on one machine, and each visit's session is saved
here. Since 2026-12-19 the results leave the page only on a click of the widget's checkbox, in a
closed shadow root inside the cross-site frame: drivers click it their own way, browsers launched
with no driver use `?auto`. Runs from before that were deleted (git history keeps them).

## The runs

| Run | Machine | Display | Sent results |
|---|---|---|---|
| `2026-12-19-laptop-realdisplay-baseline` | the laptop | its own GNOME desktop, maximized, text scaling 1.25 | plain Chrome 159, ticked by hand: the `chrome-159-linux` baseline |
| `2026-12-20-laptop-sway` | the laptop (Intel Iris Xe, Raptor Lake) | headless sway, 1920×1080 | 52 of 63 |
| `2026-12-20-remote-sway` | winfo, the second laptop (Intel UHD, Raptor Lake, 12 cores) | headless sway | 54 of 63 |
| `2026-12-20-remote-vm-sway` | a KVM guest on winfo (6 vCPUs, no GPU) | headless sway | 54 of 63 |
| `2026-12-20-remote-docker-generic` | winfo, Ubuntu 26.04 container (`docker/run.sh`), no sandbox | Xvfb | 22 of 23 |
| `2026-12-20-remote-docker-official` | winfo, each project's recommended container (`docker/run_official.sh`) | as each sets it up | 11 of 11 |
| `2026-12-20-phone-android` | the user's Xiaomi 2412DPC0AG, Android 16, through an ssh tunnel | its screen, tapped by hand | Chrome 159 (the `chrome-159-android` baseline) and Firefox 162 |

All of them ran Chrome 158.0.8127.88 rather than 159: Chrome 159 loses a driver's click by position
on a scaled display (`docs/chrome-159-oopif-click.md`). Everything else was the latest release on
2026-12-19: Playwright and patchright 1.66.1, Puppeteer 26.3, Firefox 162, Edge 159, Brave 1.101,
Chrome for Testing 159, and the Python frameworks.

`RANKING.md` ranks the Chromium-powered clients of the laptop run; `chromium-tables.md` has, for each
run, what each Chromium client claims and what differs from plain Chrome; `/runs` in the server
shows all of it with each client's report.

## Findings

- **Perfect automation:** botasaurus and pydoll show nothing that sets them apart from plain Chrome,
  in every run. Both still send their results with `?auto` (their drivers don't click yet), so
  BotRefund's and Brotector's pointer checks never see them.
- **One difference:** nodriver and zendriver load the widget frame with `sec-fetch-user: ?1`, which
  plain Chrome sends only on a navigation the user started; DrissionPage denies notifications and
  push; selenium-driverless's navigation lacks `sec-fetch-user: ?1`; patchright 1.66 sends
  `sec-fetch-storage-access: active` on the frame's same-origin XHR and worker fetch, from
  Playwright's `--disable-features=AvoidCorsURLLoaderRestartOnRedirect`. patchright 1.66 keeps storage
  partitioning on, which 1.64 didn't.
- **Caught:** 17 of the 24 automated Chromium clients on the laptop, 20 of 27 on winfo and in its VM.
  Brotector catches 14 of them on the laptop (17 on winfo): `navigator.webdriver`, then
  `runtime.enabled` once a driver works in the frame, and Selenium's injected scripts.
- **The click:** of the drivers that clicked, Playwright, Puppeteer, nodriver and camoufox did it by
  position (their locators can't enter a closed shadow root), patchright with its locator (it can),
  and Selenium and SeleniumBase through `shadow_root`, which ChromeDriver gives for a closed root too.
  Every driver held the button 1 to 16 ms, dead centre of the box; the hand-ticked baseline held it
  178 ms after 17 moves.
- **Focus:** before the click, the page is visible but not focused in Brave and in every
  Puppeteer-driven browser (Puppeteer, its stealth and rebrowser forks, puppeteer-real-browser,
  undetected-browser, Firefox through Puppeteer), under sway as well as Xvfb: they open it over
  DevTools from the new-tab page, where focus stays in the address bar. The click gives Chrome's
  pages focus, so epsilonscan.to's check, which runs after it, sees it only in Brave and Firefox
  (`before_click` keeps the earlier reading). In the container, under Xvfb, nodriver, zendriver,
  pydoll and botasaurus are unfocused too.
- **The VM and the container** keep each client's tells and add their own: no WebGL renderer in the
  VM, which has no GPU, and `en-US` there; in the container, UTC, `en-US`, fewer fonts and a smaller
  window.

## Failures

The same in every run, and not new: jsdom and happy-dom under Bun, Node and Deno (they can't run
the widget's frame), undetected-chromedriver (its patched driver crashes), puppeteer-real-browser
under Bun (a native module Bun can't load; it runs under Node), and the snap Firefox, which a script
can't hand a URL. New: Playwright's WebKit 2413 stays on `about:blank` headed under sway (it runs
under Xvfb), and on the laptop Playwright's own Chromium 161 and Edge 159 lose their click by
position, from the Chrome 159 bug (winfo's display isn't scaled, so they pass there).
