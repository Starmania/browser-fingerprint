# One check model: inventory and proposed grouping

Draft for step 3 of the plan. Four scripts measure the page today:

- `web/probes.js`: the cfsolve-style families (about 40: environment, graphics, audio, media, intl,
  rects, svg_geometry, math, storage, worker_navigator, native_inspection, stack, …). Raw values, no
  verdicts.
- `web/chrome.js`: this project's Chrome checks (permissions, plugins, the `chrome` object, devtools
  and console, Widevine, voices, Chrome-only APIs). Raw values; the verdict is made in Python
  (`tools/chromium_matrix.py chrome_tells`) against plain Chrome.
- `web/epsilon.js`: epsilonscan.to's checks (automation, integrity, engine, chrome, consistency,
  webgpu). Booleans and short lists, the site's own verdicts.
- `web/botrefund.js`: BotRefund's checks (automation, Chrome for Testing, integrity, chrome, engine,
  agents, interaction) as about 100 flag strings, plus its vote weights.

Plus `web/engine.js` (the engine gate), the `click`, `before_click` and `after_click` sections, and
the server's TLS, HTTP/2, TCP and header captures.

## The same signal, measured more than once

| Signal | Where it is measured today |
|---|---|
| `navigator.webdriver` | probes `environment.webdriver`; BotRefund `webdriver=true`, `pristine-iframe-navigator-webdriver-true`, `webdriver descriptor missing`; Python identity |
| Automation globals (`cdc_`, `__playwright…`, `__puppeteer…`) | epsilon `automation.globals`, `native_stashes`; BotRefund `automation globals`, `automation keys` |
| DevTools protocol attached (stack formatted for a console client) | epsilon `automation.cdp_formatted_stack`; BotRefund `Error.prepareStackTrace called for an unread stack`, `renamed CDP queue` |
| Evaluation frames in stacks (`pptr:`, `__playwright_evaluation_script__`) | epsilon injected markers; BotRefund `evaluation frames in stack` |
| Native functions replaced | probes `native_inspection`; epsilon `integrity.patched`; BotRefund `not native`, `Function.prototype.toString: …`, proxy leaks, null receivers |
| Prototype pollution or a frame that disagrees with the page | epsilon `integrity.pollution`; BotRefund `differs from a fresh frame`, `prototype descriptors differ` |
| Engine | `engine.js` gate; epsilon `engine.marks`; BotRefund `Chromium UA with a non-V8 stack format`; `run.js engine()` |
| Claims (UA, client hints, platform, HeadlessChrome, CfT brand) | Python `identity()`; BotRefund `HeadlessChrome in UA`, `platform disagrees with UA`, `chrome-for-testing-missing-brand`; epsilon `chrome.brands` |
| Focus and visibility | epsilon `focus_mismatch`; `before_click.focus`, `frame_focus`; BotRefund `hidden or blurred within 200 ms` |
| The `chrome` object | chrome.js `chrome_object`; BotRefund `Chrome UA without window.chrome`, `window.chrome without chrome.app` |
| Plugins and PDF viewer | chrome.js `plugins`; BotRefund `plugins count differs from a fresh frame`, `slow navigator.plugins` |
| Speech voices | chrome.js `voices`; epsilon `no_google_voices`; BotRefund `N speech voices` |
| Permissions | chrome.js `permissions`; BotRefund `Notification.permission disagrees`, `permissions policy lacks` |
| H.264 and AAC | probes `media`; epsilon `no_h264_on_desktop_os`; BotRefund `desktop OS without H.264 and AAC`, `bogus codec accepted` |
| WebGL and WebGPU renderer | probes `graphics.webgl`; epsilon `webgpu`; BotRefund software WebGL/WebGPU, few extensions, small textures, worker renderer differs |
| Canvas | probes `graphics.canvas`; BotRefund canvas noise, readback not deterministic, measureText |
| Audio | probes `audio`; BotRefund noise in silence, channel count, sample rate, AudioWorklet |
| Layout and arithmetic with known answers | probes `rects`, `svg_geometry`, `math`, `computed_style_hash`; epsilon `consistency`; BotRefund `calc(pow)`, `3D transform`, rounding, NaN bits, `sin(1e12)` |
| Worker navigator | probes `worker_navigator`; BotRefund `worker navigator differs` |
| Languages, time zone | probes `environment`, `intl`, `date_parsing_offsets`; Python Accept-Language; BotRefund `languages[0]`, `getTimezoneOffset disagrees with Intl`, `UTC time zone` |
| Screen and hardware | probes `environment`; BotRefund colour depth, screen vs media queries, `hardwareConcurrency` |
| Pointer and click | `click` section; BotRefund `interaction` (holds, dead centre, straight strokes, coalesced events, untrusted events, honeypot) |

## Proposed model

Each signal gets one id (`automation.webdriver`, `integrity.natives`, `cdp.attached`, …) in a
registry, `web/signals.js`, with:

- **engines** it applies to (`all`, or `chromium`), checked against the gate;
- **reads**: the raw value, measured once per context (top page, frame, worker) and per phase
  (`before_click`, `after_click`) where that matters;
- **baseline**: how it compares with the baseline of its engine (equal, same shape, within a range);
- **vendors**: which replicas also check it (`epsilon`, `botrefund`, later ones), as tags, so the
  report can show a vendor's verdict next to the signal.

Vendor replicas stay outside this model, as a category of their own (`web/vendors/`, the
session's `vendors` section, their own report section). Each keeps its vendor's exact output, its
fields, flag names and votes, so it can be refreshed from the vendor's script and compared with what
the real one collects. They may measure what the registry also measures; the registry doesn't read
them, and the report shows them apart. The duplicates in the table above are resolved inside this
project's own checks (probes.js, chrome.js, engine.js and the click), not against the vendors.

Booleans that throw information away become raw values with the verdict beside them: for example
`focus_mismatch` becomes `{has_focus, visibility}` plus the verdict, and "storage quota differs"
becomes the quota itself.

The report then has one section per signal family, with a column for each vendor's verdict. The
ranking reads verdicts from the registry rather than from four places.

## Decided

- Vendor replicas keep their exact output, in their own category (above).
- Old saved sessions stay as they are; nothing converts them, and they may stop loading.
- Contexts: identity (UA, platform, languages, hardwareConcurrency, deviceMemory, client hints,
  webdriver, time zone) runs on the top page, in the cross-site frame and in a dedicated worker;
  native integrity and prototype pollution on the top page, in the frame and in a fresh srcdoc frame;
  automation globals and DevTools traces on the top page and in the frame; WebGL, WebGPU, canvas and
  audio on the top page and in a worker (OffscreenCanvas); the Chrome surface on the top page and in
  the frame; focus and the click on both, before and after it; layout, arithmetic and timings once.
  A difference between contexts is judged against the same comparison in the baseline, since some
  are legitimate (permissions and storage access in a third-party frame).
