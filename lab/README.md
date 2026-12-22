# Automation lab

What browser automation tools change in the browser they drive. The lab starts each tool on the test page,
keeps the session, and compares it with a plain launch of the same browser in the same run.

It uses the project around it: the server and its page, `tools/compare.mjs` with `web/compare.js`, and
`tools/make_ca.sh`. Nothing outside `lab/` uses the lab, so it can become a repository of its own;
`FP_ROOT` then names the project's checkout.

- `runner/`: installs and starts the clients (`pull.sh`, `run_all.sh`, `launch.py`), also in Docker, in a VM
  (`docker/`, `vm/`) and on a phone (`manual.sh`, `android-open.sh`, `webview-probe/`).
- `vendors/`: replicas of epsilonscan.to's and BotRefund's checks, and Brotector itself. They only record.
  `BOTREFUND.md` explains how BotRefund weighs its votes.
- `rank.mjs`: the comparison, as text, JSON or a page. `captures/`: the saved runs; `captures/matrix/runs.json`
  says where each ran. `oopif-click/`: reproduces the Chrome 159 click bug described below.

## Run it

```sh
export SCRATCH=.automation/matrix; C=$SCRATCH/ca
lab/runner/pull.sh                    # browsers, frameworks and the test CA; "pull.sh ca" for the CA alone
go run . -checks lab/vendors -captures lab/captures/matrix \
  -cert $C/localhost.chain.pem,$C/fp-check.chain.pem -key $C/localhost.key,$C/fp-check.key
lab/runner/run_all.sh lab/captures/matrix/<run>       # or some targets: ... raw:chrome py:nodriver-headed
node lab/rank.mjs lab/captures/matrix/<run>           # text
node lab/rank.mjs -o results.html --server https://localhost:8443   # every run, one page
bun test lab
```

Without `-checks` the page runs none of the replicas and a session has no vendor verdicts. Each client gets a
headless sway display, or Xvfb. Under Xvfb, windows that some drivers open never get focus.
The page and tables are generated; don't commit them.

## What a result means

- **Fields that differ** is the number of fields `web/compare.js` attributes to the browser and finds changed.
  One cause can change many: a missing header counts once for each kind of request. Window, screen, GPU,
  fonts and locale are listed, not counted.
- **Not scored**: the plain launch is another version, or the run has none.
- **Tells** are signs the engine leaves out because a person can cause them too: denied permissions
  (DrissionPage), a page activated before any click (botasaurus), a navigation without `sec-fetch-user`
  (selenium-driverless), another language or system. Playwright, Puppeteer and nodriver also activate the
  page when they evaluate a script, as this runner does to wait for the checkbox.
- **Vendor verdicts** are what each replica concludes. They have false positives: BotRefund flags Tor, Mullvad
  and Chrome for Testing, and epsilonscan.to finds Brave unfocused. Server-side checks are not reproduced.
- **Zero means these checks saw nothing**, not that a tool can't be detected. jsdom, happy-dom and Lightpanda,
  and pydoll, DrissionPage, botasaurus and selenium-driverless, run with `?auto`: they never click, so
  their click is unknown. Those visits no longer record the page's activation before sending either.
- Playwright's Firefox and Camoufox are patched builds. Compared with themselves they differ little, though
  Playwright's says `navigator.webdriver` is true even with no driver.

## What the runs of 2026-12-20 show

- Chrome was 158, because Chrome 159 loses a driver's click by position when the driver emulates a viewport
  on a scaled display. Playwright's Chromium 161 and Edge 159 lost theirs on the laptop.
- pydoll shows nothing here. botasaurus, DrissionPage and selenium-driverless differ in no field but have the
  tells above. nodriver and zendriver load the widget with `sec-fetch-user: ?1`, which plain Chrome doesn't.
- patchright and Playwright send `sec-fetch-storage-access` on same-origin requests of the frame. Playwright
  also turns storage partitioning off.
- puppeteer-extra's stealth plugin differs in no field, but asks for English, and Brotector and
  epsilonscan.to see its DevTools connection.
- Patchright's locator and Selenium's `shadow_root` reach a box in a closed shadow root. The others click by
  position. All held the button 1 to 47 ms; a person held it 178 ms, after 17 moves.
- The container and the VM add UTC, `en-US`, fewer fonts and no WebGL renderer.
- Some clients never sent: jsdom and happy-dom, undetected-chromedriver, and on the laptop puppeteer-real-browser
  under Bun.

## Mihon's WebView

On one phone and build (Chrome 157), Mihon's WebView has Chrome's HTTP/2, TCP and client hints, but lacks TLS
extension 51764 (trust anchor IDs), adds `x-requested-with` to every HTTP request, and has no
`window.chrome`. Its WebGL renderer doesn't name ANGLE. The sessions are `captures/mihon-*` and
`captures/chrome-android-*`.
