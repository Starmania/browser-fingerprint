# One bot-detection product's checks, and how it weighs them, December 2026

`web/vendors/botrefund.js` reproduces the browser checks of Seatext's BotRefund (see the README's
"Seatext BotRefund", under "Other sites' and products' checks"). They come from `https://cdn.seatext.com/botrefund.js` and the
scripts it loads, fetched on 2026-12-17:

| Script | What it does |
| --- | --- |
| `botrefund.js` | Loader: webdriver, `$cdc_`, `__pwInitScripts` and webdriver-getter checks, the form guard, the pixel guard |
| `st-probes.js` | 13 probes (`system`, `lazy`, `rebrowser`, `in`, `ak`, `webgl`, `canvas`, `fonts`, `audio`, `gpu`, `creep`, `mac`, `cpu`) |
| `st-vcore.js` | Behaviour, traps (honeypot link, iframe challenge, `_blank` focus), `extendedFindings` |
| `st-u.js` | A 20 KB WASM module, embedded in base64, that scores everything into a verdict |
| `st-netprobe.js`, `st-geo.js`, `library.js` | Network, geo and identity calls to its servers (left out) |

The `mac` probe runs only on Apple platforms, so it's left out here too.

## The WASM module

It exports 21 functions. None of them collects anything: the page packs what it measured into
linear memory, and the module returns bitmasks, scores and packed telemetry. The JavaScript glue in
`st-u.js` names every input slot, so the decompiled code (`wasm-decompile`) reads cleanly.

| Export | Role |
| --- | --- |
| `wasm_eval_pixel_decision` | The verdict: BOT, HUMAN or HOLDING, a score out of 1000 and one of 15 reasons |
| `wasm_eval_ad_click` | A click held under 20 ms; within 0.75 px of the centre of a target at least 32 px wide and high; faster than 800 px/s with no coalesced events |
| `wasm_eval_ad_stroke`, `wasm_eval_gesture` | Chord and arc deviation of a pointer or touch path |
| `wasm_eval_pointer_kinematics` | "Robotic": a chord of at least 120 px, 90 % or more of steps at the same interval and 80 % or more with zero jitter |
| `wasm_eval_keystroke_cadence` | "Synthetic": a mean key hold under 8 ms (4+ holds), a hold deviation under 1.2 ms with 85 % uniform holds (5+), or a flight deviation under 1.8 ms (5+ flights) |
| `wasm_eval_datadome_signals` | Combines the DataDome-style checks with the log-normal spread of pointer intervals (under 0.03 with 8+ points is a script), a storage quota under 128 MB, outer smaller than inner and scroll-delta spread |
| `wasm_cpu_serial_step`, `wasm_cpu_cache_*` | A serial dependency loop and a 32 KiB / 1 MiB pointer chase, timed from the page |
| `wasm_probe_integrity` | `seed × 0x9e3779b1 ⊕ 0xa5a55a5a`, checked by the page, to see whether the module was swapped |
| `wasm_pack_*` | Encode telemetry, emoji rasters and phone-farm touch data for the server |

### How the verdict is reached

The page reduces its findings to six 32-bit masks (cohort, human tier A, human tier B, tamper,
AI agent and ad fraud, scraper infrastructure) plus session length, claimed cores and CPU and GPU
timings. The module turns each mask into an axis from 0 to 100. On the tamper axis that is the
strongest vote plus 8 for each further vote, at most 15 more. The tamper weights:

| Bit | Vote | Weight |
| --- | --- | --- |
| 0, 20 | Direct automation: webdriver, Playwright init scripts, a fresh frame's webdriver, `exposeFunction`, a proxied webdriver getter, worker platform mismatch, `HeadlessChrome` | 95 |
| 1 | ChromeDriver `cdc_` keys | 95 |
| 18 | FlareSolverr (binary patch, `data:` URL) | 95 |
| 2 | Native lies: proxy leaks, getters accepting a null receiver, `permissions.query`, core functions not native | 90 |
| 4 | Chrome for Testing brand list | 90 |
| 12 | `webdriver` descriptor missing (not on Safari) | 90 |
| 14 | Canvas gradient noise (not with Brave or an ad blocker) | 90 |
| 3 | Weak `toString` anomaly (desktop only; capped at 15 on mobile) | 85 |
| 5 | Modern features (never fires: the page sets `suspiciousMismatch`, the glue reads `detected`) | 85 |
| 6 | Worker navigator mismatch (not Brave or Safari) | 85 |
| 7 | Fresh-frame desync, reverse honeypot popup | 85 |
| 9 | Navigation entry stubbed | 85 |
| 13, 15 | Canvas poisoned, canvas not deterministic (not with Brave or an ad blocker) | 85 |
| 17 | Windows UA, non-Windows client hints | 85 |
| 8 | `structuredClone` canary | 80 |
| 11 | Chrome UA without `window.chrome` | 80 |
| 16 | V8 `prepareStackTrace` leak (Safari only) | 65 |
| 19 | Chrome 120+ without the Navigation API (not Brave or WebView) | 50 |

Tamper votes 0, 1 and 20 give reason `DIRECT_AUTOMATION`, so the verdict is BOT. The only way out is
`INSTANT_KILL_BYPASS_HUMAN`, which needs strong human evidence, one tamper vote at most and fewer than
five strong votes in all. Strong human evidence comes from text selection, a backspace,
`contextmenu`, touch aborts and arcs, an exit intent after at least 2 s of pointer input, or
orientation and virtual-keyboard changes. The other reasons are, roughly:

- `SUPER_HUMAN_VETO`: strong human evidence and fewer than five strong bot votes gives HUMAN with score 0.
- `AI_AGENT_CLUSTER`: an AI-agent axis of 65 or more, or 40 or more with tamper at 60. Agent votes are
  capped at 39 unless one is strong: a DOM artifact (55), evaluation-code DOM hit-testing (45),
  a Gemini or Antigravity UA (85), or an LLM dwell pattern with a dead-centre click (80).
  Accessibility-tree latency (35) and WebMCP (30) are weak.
- `EXECUTION_TAMPER`, `AD_BOT_CLUSTER`, `SCRAPER_INFRA`, `MULTI_AXIS_CORROBORATION`,
  `HIGH_RISK_AUTOMATION`: an axis at 60 or more (ad fraud at 60, infrastructure at 65), several axes
  together (tamper 50 with infrastructure 25, and so on), or a score of 700 or more.
- Search crawlers are held for server verification (`PENDING_SERVER_CRAWLER_VERIFICATION`).

The score subtracts human evidence (tier A × 1.5 + tier B, at most 200, or 220 on mobile).

The infrastructure weights are: `languages[0]` differs from `language` 75, Camoufox 65, mono audio
or a virtual audio clock 45, time-zone epoch mismatch 40, datacenter ASN 40 (server side), UTC 30,
HEVC missing 25 and a software GPU 20. A desktop claiming 8 or more cores whose serial loop runs
under 28 000 steps/ms adds 30. On Android, 145 000 steps/ms or more is a desktop CPU behind an
Android UA, such as an emulator on x86. A slice ratio (max ÷ median) of 4.5 or more, with a max
slice of 18 ms or more, means a VM's stolen CPU time.

`web/vendors/botrefund.js` scores its own findings with these weights in the `votes` part. Network votes are
left out, because they're scored on the product's servers. Votes from checks the reproduction
doesn't run are left out too: the LLM dwell pattern, phone-farm touch data, keystroke cadence and
the CPU timing. So `votes` shows what the page side alone would contribute.

## The runs of 2026-12-20

Automated Chromium clients BotRefund would rule BOT (direct automation):

| Run | BOT | Tamper axis 0 |
|---|---|---|
| `2026-12-20-laptop-sway` | 14 of 24 | 10 |
| `2026-12-20-remote-sway` | 17 of 27 | 10 |
| `2026-12-20-remote-vm-sway` | 17 of 27 | 10 |
| `2026-12-20-remote-docker-generic` | 3 of 10 | 7 |

No client lands between: a client is either ruled BOT or scores 0 on the tamper axis. The ten at 0
are the same everywhere: botasaurus, pydoll, DrissionPage, nodriver, zendriver, selenium-driverless,
patchright, rebrowser-puppeteer, rebrowser-playwright and puppeteer-extra-stealth. Brotector and
epsilonscan.to catch some of those (see `README.md`), BotRefund none.

Of the browsers launched with no driver, Chrome for Testing and the unbranded Chromium reach a tamper
axis of 90 (the Chrome for Testing brand vote), and headless Chrome 95 (HeadlessChrome in the user
agent). Plain Chrome, the baselines and every other branded browser have no vote.

BotRefund's pointer checks listen on the top page, so they see the pointer cross it on its way to
the widget but not the click inside the cross-site frame, where a real challenge widget would be
too. A driver's 1 to 16 ms click and its dead-centre position therefore don't reach its
`interaction` votes; the session's `click` section records them.
