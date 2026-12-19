## 2026-12-17-laptop-xvfb-botrefund

34 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language fr |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | 0 speech voices, 0 Google (Chrome: 19, 17) | visible but not focused | chrome: 0 speech voices | top area +363 px against the plain browser (an emulated viewport) |
| py-drissionpage-headed | · | · | · | · | permissions differ: notifications denied, push denied | · | engine: accessibility tree mutations 4.58x slower | · |
| py-nodriver-headed | · | · | · | · | · | visible but not focused | · | · |
| py-pydoll-headed | · | · | · | · | · | visible but not focused | engine: accessibility tree mutations 6.11x slower | · |
| py-zendriver-headed | · | · | · | · | · | visible but not focused | · | · |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); visible but not focused | tamper axis 95; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome: 0 speech voices | navigator.webdriver true; top area +363 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | tamper axis 95; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome: 0 speech voices; engine: accessibility tree mutations 13.89x slower | navigator.webdriver true; top area +363 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | visible but not focused | tamper axis 95; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome: 0 speech voices | navigator.webdriver true; top area +363 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | permissions differ: geolocation granted; 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); 8 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_Array); plain objects stashing natives cdc_adoQpoasnfa76pfcZLmc; 153 px above the page (an infobar) | tamper axis 100; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: automation keys: window.cdc_adoQpoasnfa76pfcZLmcfl_Array, window.cdc_adoQpoasnfa76pfcZLmcfl_Object, window.cdc_adoQpoasnfa76pfcZLmcfl_Promise; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome: 0 speech voices; engine: accessibility tree mutations 3x slower | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | lacks document.browsingTopics | · | · | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, stylesheets, worker_navigator | · | · | tamper axis 95; **direct automation**; automation: HeadlessChrome in UA; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: VM screen size 800x600; engine: accessibility tree mutations 14.43x slower | HeadlessChrome in the user agent; top area -10 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, stylesheets, worker_navigator | permissions differ: geolocation granted; 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); 8 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_Array); plain objects stashing natives cdc_adoQpoasnfa76pfcZLmc; 143 px above the page (an infobar) | tamper axis 100; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: automation keys: window.cdc_adoQpoasnfa76pfcZLmcfl_Array, window.cdc_adoQpoasnfa76pfcZLmcfl_Object, window.cdc_adoQpoasnfa76pfcZLmcfl_Promise; automation: HeadlessChrome in UA; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: VM screen size 800x600; chrome: 0 speech voices | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +46 px against the plain browser (an infobar) |
| py-botasaurus-headed | · | · | 1 (iframe) | · | · | visible but not focused | · | top area -10 px against the plain browser (an emulated viewport) |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | · | · | · | · |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | · | · | · | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | · | DevTools protocol attached (logged error's stack formatted); visible but not focused; 153 px above the page (an infobar) | · | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | · | chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: 0 speech voices | top area -12 px against the plain browser (an emulated viewport) |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | environment_audit.automation, environment_audit.hash, environment_audit.window_properties | permissions differ: notifications denied, push denied; 0 speech voices, 0 Google (Chrome: 19, 17) | 1 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot) | tamper axis 95; **direct automation**; automation: automation keys: window.cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot; chrome: 0 speech voices | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | tamper axis 95; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: 0 speech voices | navigator.webdriver true; top area -12 px against the plain browser (an emulated viewport) |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | tamper axis 90; chrome_for_testing: chrome-for-testing-missing-brand; chrome: 0 speech voices; engine: accessibility tree mutations 4.89x slower | top area +56 px against the plain browser (an infobar) |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | tamper axis 95; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: 0 speech voices | navigator.webdriver true; top area -12 px against the plain browser (an emulated viewport) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | tamper axis 90; chrome_for_testing: chrome-for-testing-missing-brand; chrome: 0 speech voices | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | tamper axis 95; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: HeadlessChrome in UA; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: zero browser chrome and no taskbar (virtual framebuffer); chrome: 0 speech voices | navigator.webdriver true; HeadlessChrome in the user agent; top area -97 px against the plain browser (an emulated viewport) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | Widevine threw NotSupportedError; lacks webkitSpeechRecognition | · | · | top area +27 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted) | tamper axis 100; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome_for_testing: chrome-for-testing-missing-brand; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: 0 speech voices; engine: accessibility tree mutations 7.56x slower | navigator.webdriver true; top area -12 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted) | tamper axis 100; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: HeadlessChrome in UA; chrome_for_testing: chrome-for-testing-missing-brand; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: zero browser chrome and no taskbar (virtual framebuffer); chrome: 0 speech voices | navigator.webdriver true; HeadlessChrome in the user agent; top area -97 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted); visible but not focused | tamper axis 100; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: HeadlessChrome in UA; chrome_for_testing: chrome-for-testing-missing-brand; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: VM screen size 800x600; chrome: 0 speech voices | navigator.webdriver true; HeadlessChrome in the user agent; top area -117 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | 321 speech voices, 0 Google (Chrome: 19, 17); lacks LanguageModel | · | · | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment.webdriver, environment_audit.hash, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks LanguageModel | DevTools protocol attached (logged error's stack formatted) | tamper axis 95; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: 0 speech voices | navigator.webdriver true; top area -12 px against the plain browser (an emulated viewport) |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | 7 plugins against 5; permissions differ: accelerometer denied, background-sync denied, gyroscope denied, idle-detection denied, magnetometer denied; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; lacks IdentityCredential, LanguageDetector, Translator, document.browsingTopics, document.hasPrivateToken, navigator.login, showOpenFilePicker; 7 plugins against 5 (frame); permissions differ: accelerometer denied, background-sync denied, gyroscope denied, magnetometer denied (frame) | visible but not focused | chrome: screen size disagrees with device-width/height media queries; chrome: 0 speech voices; engine: canvas noise: gradient not monotonic or not opaque | top area -12 px against the plain browser (an emulated viewport) |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt, top-level-storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; has navigator.joinAdInterestGroup, navigator.protectedAudience, which Chrome lacks; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt, top-level-storage-access prompt (frame) | · | tamper axis 100; **direct automation**; automation: HeadlessChrome in UA; chrome_for_testing: chrome-for-testing-missing-brand; chrome: Chrome UA without window.chrome; chrome: Notification.permission disagrees with permissions.query; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: zero browser chrome and no taskbar (virtual framebuffer); chrome: 0 speech voices; engine: accessibility tree mutations 6.25x slower | HeadlessChrome in the user agent; top area -97 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; lacks document.browsingTopics; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt (frame) | DevTools protocol attached (logged error's stack formatted) | tamper axis 100; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: HeadlessChrome in UA; chrome_for_testing: chrome-for-testing-missing-brand; chrome: Chrome UA without window.chrome; chrome: Notification.permission disagrees with permissions.query; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: zero browser chrome and no taskbar (virtual framebuffer); chrome: 0 speech voices | navigator.webdriver true; HeadlessChrome in the user agent; top area -97 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt (frame) | DevTools protocol attached (logged error's stack formatted) | tamper axis 100; **direct automation**; automation: webdriver=true; automation: pristine-iframe-navigator-webdriver-true; automation: HeadlessChrome in UA; chrome_for_testing: chrome-for-testing-missing-brand; chrome: Chrome UA without window.chrome; chrome: Notification.permission disagrees with permissions.query; chrome: software WebGL renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver); chrome: SuspiciousANGLE; chrome: zero browser chrome and no taskbar (virtual framebuffer); chrome: VM screen size 800x600; chrome: 0 speech voices; engine: accessibility tree mutations 2.88x slower | navigator.webdriver true; HeadlessChrome in the user agent; top area -97 px against the plain browser (an emulated viewport) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-botasaurus-headed**: iframe: `+sec-fetch-user: ?1`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-12-17-laptop-xvfb-full

34 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language fr |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | 0 speech voices, 0 Google (Chrome: 19, 17) | visible but not focused | — | top area +373 px against the plain browser (an emulated viewport) |
| py-drissionpage-headed | · | · | · | · | permissions differ: notifications denied, push denied | · | — | · |
| py-nodriver-headed | · | · | · | · | · | visible but not focused | — | · |
| py-pydoll-headed | · | · | · | · | · | visible but not focused | — | · |
| py-zendriver-headed | · | · | · | · | · | visible but not focused | — | · |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); visible but not focused | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | visible but not focused | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | permissions differ: geolocation granted; 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); 8 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_Array); plain objects stashing natives cdc_adoQpoasnfa76pfcZLmc; 143 px above the page (an infobar) | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | lacks document.browsingTopics | · | — | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, stylesheets, worker_navigator | · | · | — | HeadlessChrome in the user agent |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, stylesheets, worker_navigator | permissions differ: geolocation granted; 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); 8 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_Array); plain objects stashing natives cdc_adoQpoasnfa76pfcZLmc; 143 px above the page (an infobar) | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +56 px against the plain browser (an infobar) |
| py-botasaurus-headed | · | · | 1 (iframe) | · | · | visible but not focused | — | · |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | · | · | — | · |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | · | · | — | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | · | DevTools protocol attached (logged error's stack formatted); visible but not focused; 143 px above the page (an infobar) | — | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | · | — | · |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | environment_audit.automation, environment_audit.hash, environment_audit.window_properties | permissions differ: notifications denied, push denied; 0 speech voices, 0 Google (Chrome: 19, 17) | 1 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot) | — | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | — | top area +56 px against the plain browser (an infobar) |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | Widevine threw NotSupportedError; lacks webkitSpeechRecognition | · | — | top area +31 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted); visible but not focused | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -107 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | 321 speech voices, 0 Google (Chrome: 19, 17); lacks LanguageModel | · | — | · |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | 7 plugins against 5; permissions differ: accelerometer denied, background-sync denied, gyroscope denied, idle-detection denied, magnetometer denied; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; lacks IdentityCredential, LanguageDetector, Translator, document.browsingTopics, document.hasPrivateToken, navigator.login, showOpenFilePicker; 7 plugins against 5 (frame); permissions differ: accelerometer denied, background-sync denied, gyroscope denied, magnetometer denied (frame) | visible but not focused | — | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment.webdriver, environment_audit.hash, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks LanguageModel | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt, top-level-storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; has navigator.joinAdInterestGroup, navigator.protectedAudience, which Chrome lacks; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt, top-level-storage-access prompt (frame) | · | — | HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; lacks document.browsingTopics; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt (frame) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt (frame) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.7`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.7`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.7`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.7`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.7`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-botasaurus-headed**: iframe: `+sec-fetch-user: ?1`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-12-16-laptop-realdisplay-chrome

17 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | 0 speech voices, 0 Google (Chrome: 19, 17) | · | — | top area +494 px against the plain browser (an emulated viewport) |
| py-botasaurus-headed | · | · | · | · | · | · | — | · |
| py-drissionpage-headed | · | · | · | · | permissions differ: notifications denied, push denied | · | — | top area +26 px against the plain browser (an infobar) |
| py-nodriver-headed | · | · | · | · | · | · | — | top area +26 px against the plain browser (an infobar) |
| py-zendriver-headed | · | · | · | · | · | · | — | top area +26 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | lacks document.browsingTopics | · | — | · |
| py-pydoll-headed | · | · | 1 (navigation) | · | · | · | — | top area +26 px against the plain browser (an infobar) |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | · | · | — | top area +26 px against the plain browser (an infobar) |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | · | · | — | top area +26 px against the plain browser (an infobar) |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | · | — | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | · | DevTools protocol attached (logged error's stack formatted); 168 px above the page (an infobar) | — | Accept-Language en-US against an fr locale; top area +82 px against the plain browser (an emulated viewport) |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | — | top area +56 px against the plain browser (an infobar) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | — | top area +56 px against the plain browser (an infobar) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | Widevine threw NotSupportedError; lacks webkitSpeechRecognition | · | — | top area +28 px against the plain browser (an infobar) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | 321 speech voices, 0 Google (Chrome: 19, 17); lacks LanguageModel | · | — | · |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment.screen, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | 7 plugins against 5; permissions differ: accelerometer denied, background-sync denied, gyroscope denied, idle-detection denied, magnetometer denied; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; lacks IdentityCredential, LanguageDetector, Translator, document.browsingTopics, document.hasPrivateToken, navigator.login, showOpenFilePicker; 7 plugins against 5 (frame); permissions differ: accelerometer denied, background-sync denied, gyroscope denied, magnetometer denied (frame) | visible but not focused | — | · |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-pydoll-headed**: navigation: `+cache-control: max-age=0`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`

</details>

## 2026-12-16-laptop-xvfb-chrome

34 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language fr |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | 0 speech voices, 0 Google (Chrome: 19, 17) | visible but not focused | — | top area +373 px against the plain browser (an emulated viewport) |
| py-botasaurus-headed | · | · | · | · | · | visible but not focused | — | · |
| py-drissionpage-headed | · | · | · | · | permissions differ: notifications denied, push denied | · | — | · |
| py-pydoll-headed | · | · | · | · | · | visible but not focused | — | · |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); visible but not focused | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | 0 speech voices, 0 Google (Chrome: 19, 17) | visible but not focused | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | permissions differ: geolocation granted; 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); 8 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_Array); plain objects stashing natives cdc_adoQpoasnfa76pfcZLmc; 143 px above the page (an infobar) | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | lacks document.browsingTopics | · | — | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, stylesheets, worker_navigator | · | · | — | HeadlessChrome in the user agent |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, stylesheets, worker_navigator | permissions differ: geolocation granted; 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted); 8 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_Array); plain objects stashing natives cdc_adoQpoasnfa76pfcZLmc; 143 px above the page (an infobar) | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +56 px against the plain browser (an infobar) |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | · | permissions differ: notifications denied, push denied; 0 speech voices, 0 Google (Chrome: 19, 17) | 1 automation globals (window.cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot) | — | · |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | · | · | — | · |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | · | · | — | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | · | DevTools protocol attached (logged error's stack formatted); visible but not focused; 143 px above the page (an infobar) | — | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | · | — | · |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | — | top area +56 px against the plain browser (an infobar) |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | · | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | Widevine threw NotSupportedError; lacks webkitSpeechRecognition | · | — | top area +37 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks document.browsingTopics | DevTools protocol attached (logged error's stack formatted); visible but not focused | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -107 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | 321 speech voices, 0 Google (Chrome: 19, 17); lacks LanguageModel | · | — | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment.webdriver, environment_audit.hash, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, storage.quota, stylesheets, worker_navigator | 0 speech voices, 0 Google (Chrome: 19, 17); lacks LanguageModel | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | 7 plugins against 5; permissions differ: accelerometer denied, background-sync denied, gyroscope denied, idle-detection denied, magnetometer denied; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; lacks IdentityCredential, LanguageDetector, Translator, document.browsingTopics, document.hasPrivateToken, navigator.login, showOpenFilePicker; 7 plugins against 5 (frame); permissions differ: accelerometer denied, background-sync denied, gyroscope denied, magnetometer denied (frame) | visible but not focused | — | · |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt, top-level-storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; has navigator.joinAdInterestGroup, navigator.protectedAudience, which Chrome lacks; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt, top-level-storage-access prompt (frame) | · | — | HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; lacks document.browsingTopics; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt (frame) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | no window.chrome; 0 plugins against 5; pdfViewerEnabled False; plugin objects differ (first, is_plugin); Notification.permission denied but query says prompt; permissions differ: accelerometer prompt, background-fetch prompt, background-sync prompt, clipboard-write prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, screen-wake-lock prompt, storage-access prompt; 0 speech voices, 0 Google (Chrome: 19, 17); Widevine threw NotSupportedError; heap limit 3760000000; no window.chrome (frame); 0 plugins against 5 (frame); pdfViewerEnabled False (frame); plugin objects differ (first, is_plugin) (frame); Notification.permission denied but query says prompt (frame); permissions differ: accelerometer prompt, background-sync prompt, gyroscope prompt, keyboard-lock prompt, magnetometer prompt, notifications prompt, payment-handler prompt, periodic-background-sync prompt, pointer-lock prompt, push prompt (frame) | DevTools protocol attached (logged error's stack formatted) | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| py-nodriver-headed | 1 (cors_script) | 1 (cors_script) | 1 (cors_script) | · | · | visible but not focused | — | · |
| py-zendriver-headed | 3 (cors_script, script, script_redirect) | 3 (cors_script, script, script_redirect) | 3 (cors_script, script, script_redirect) | · | · | visible but not focused | — | · |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.9`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.9`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.9`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.9`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.9`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-nodriver-headed**: cors_script: `-origin`, `-sec-ch-ua-platform`, `-user-agent`, `-sec-ch-ua`, `-sec-ch-ua-mobile`, `-accept: */*`, `-sec-fetch-site: cross-site`, `-sec-fetch-mode: cors`, `-sec-fetch-dest: script`, `-referer`, `-accept-encoding: gzip, deflate, br, zstd`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `-priority`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **py-zendriver-headed**: script, script_redirect: `-sec-ch-ua-platform`, `-user-agent`, `-sec-ch-ua`, `-sec-ch-ua-mobile`, `-accept: */*`, `-sec-fetch-site: cross-site`, `-sec-fetch-mode: no-cors`, `-sec-fetch-dest: script`, `-sec-fetch-storage-access: active`, `-referer`, `-accept-encoding: gzip, deflate, br, zstd`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `-priority`; cors_script: `-origin`, `-sec-ch-ua-platform`, `-user-agent`, `-sec-ch-ua`, `-sec-ch-ua-mobile`, `-accept: */*`, `-sec-fetch-site: cross-site`, `-sec-fetch-mode: cors`, `-sec-fetch-dest: script`, `-referer`, `-accept-encoding: gzip, deflate, br, zstd`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `-priority`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-12-16-laptop-realdisplay

7 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | — | — | — | top area +28 px against the plain browser (an infobar) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | — | — | — | · |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment.screen, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`

</details>

## 2026-12-16-laptop-realdisplay-text100

7 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | — | — | — | top area +27 px against the plain browser (an infobar) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | — | — | — | · |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment.screen, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`

</details>

## 2026-12-16-laptop-realdisplay-automation

30 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language fr |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | — | — | — | top area +494 px against the plain browser (an emulated viewport) |
| py-botasaurus-headed | · | · | · | · | — | — | — | · |
| py-drissionpage-headed | · | · | · | · | — | — | — | top area +26 px against the plain browser (an infobar) |
| py-nodriver-headed | · | · | · | · | — | — | — | top area +26 px against the plain browser (an infobar) |
| py-pydoll-headed | · | · | · | · | — | — | — | top area +26 px against the plain browser (an infobar) |
| py-zendriver-headed | · | · | · | · | — | — | — | top area +26 px against the plain browser (an infobar) |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +494 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +494 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +494 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +82 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, rects, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +57 px against the plain browser (an infobar) |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | — | — | — | top area +26 px against the plain browser (an infobar) |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | — | — | — | top area +26 px against the plain browser (an infobar) |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | — | — | — | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | — | — | — | Accept-Language en-US against an fr locale; top area +82 px against the plain browser (an emulated viewport) |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, storage.quota, stylesheets | — | — | — | navigator.webdriver true |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot; top area +26 px against the plain browser (an infobar) |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, storage.quota, stylesheets | — | — | — | navigator.webdriver true |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.canvas, graphics.webgl, rects, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -86 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, rects, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, rects, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -86 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, rects, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -106 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | — | — | — | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment.webdriver, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, rects, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | HeadlessChrome in the user agent; top area -86 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, rects, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -86 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, rects, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -86 px against the plain browser (an emulated viewport) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-12-16-laptop-xvfb

34 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language fr |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | — | — | — | top area +373 px against the plain browser (an emulated viewport) |
| py-drissionpage-headed | · | · | · | · | — | — | — | · |
| py-nodriver-headed | · | · | · | · | — | — | — | · |
| py-pydoll-headed | · | · | · | · | — | — | — | · |
| py-zendriver-headed | · | · | · | · | — | — | — | · |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, stylesheets, worker_navigator | — | — | — | HeadlessChrome in the user agent |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +56 px against the plain browser (an infobar) |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | — | — | — | · |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | — | — | — | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | — | — | — | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | graphics.webgl, storage.quota, stylesheets | — | — | — | · |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | — | — | — | navigator.webdriver true |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | — | — | — | navigator.webdriver true |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | — | — | — | top area +37 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -107 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | — | — | — | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment.webdriver, environment_audit.hash, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| py-botasaurus-headed | 1 (cors_script) | 1 (cors_script) | 2 (cors_script, iframe) | · | — | — | — | · |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.8`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.8`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.8`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.8`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.8`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-botasaurus-headed**: cors_script: `-origin`, `-sec-ch-ua-platform`, `-user-agent`, `-sec-ch-ua`, `-sec-ch-ua-mobile`, `-accept: */*`, `-sec-fetch-site: cross-site`, `-sec-fetch-mode: cors`, `-sec-fetch-dest: script`, `-referer`, `-accept-encoding: gzip, deflate, br, zstd`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `-priority`; iframe: `+sec-fetch-user: ?1`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-11-27-laptop-realdisplay

7 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | — | — | — | top area +28 px against the plain browser (an infobar) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | — | — | — | · |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment.screen, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`

</details>

## 2026-11-27-remote-baremetal

36 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language fr |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-undetected-chromedriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | — | — | — | top area +369 px against the plain browser (an emulated viewport) |
| py-botasaurus-headed | · | · | · | · | — | — | — | · |
| py-drissionpage-headed | · | · | · | · | — | — | — | · |
| py-nodriver-headed | · | · | · | · | — | — | — | · |
| py-pydoll-headed | · | · | · | · | — | — | — | · |
| py-zendriver-headed | · | · | · | · | — | — | — | · |
| pyu-undetected-chromedriver-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-puppeteer-real-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, worker_navigator | — | — | — | HeadlessChrome in the user agent |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, worker_navigator | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +52 px against the plain browser (an infobar) |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | — | — | — | · |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota | — | — | — | · |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | graphics.webgl, storage.quota | — | — | — | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | — | — | — | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota | — | — | — | navigator.webdriver true |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota | — | — | — | navigator.webdriver true |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, worker_navigator | — | — | — | top area +33 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | navigator.webdriver true |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -111 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | — | — | — | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment.webdriver, environment_audit.hash, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, storage.quota, worker_navigator | — | — | — | navigator.webdriver true |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.5`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-11-27-laptop-baremetal

35 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language fr |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language fr; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-undetected-chromedriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | — | — | — | top area +373 px against the plain browser (an emulated viewport) |
| py-botasaurus-headed | · | · | · | · | — | — | — | · |
| py-drissionpage-headed | · | · | · | · | — | — | — | · |
| py-nodriver-headed | · | · | · | · | — | — | — | · |
| py-pydoll-headed | · | · | · | · | — | — | — | · |
| py-zendriver-headed | · | · | · | · | — | — | — | · |
| pyu-undetected-chromedriver-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +373 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, stylesheets, worker_navigator | — | — | — | HeadlessChrome in the user agent |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +56 px against the plain browser (an infobar) |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | — | — | — | · |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota, stylesheets | — | — | — | · |
| bun-puppeteer-stealth-chrome-headed | · | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, worker_navigator | — | — | — | Accept-Language en-US against an fr locale; top area +56 px against the plain browser (an infobar) |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | graphics.webgl, storage.quota, stylesheets | — | — | — | · |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | — | — | — | navigator.webdriver true |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota, stylesheets | — | — | — | navigator.webdriver true |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, stylesheets, worker_navigator | — | — | — | top area +37 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -107 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, worker_navigator | — | — | — | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.userAgent, environment.webdriver, environment_audit.hash, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.hardwareConcurrency, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.language, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, stylesheets, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -87 px against the plain browser (an emulated viewport) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`; websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr-FR,fr;q=0.6`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-puppeteer-stealth-chrome-headed**: every request: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: challenge_post, cors_script, orchestrator, orchestrator_post, script, script_redirect, websocket, worker_fetch, worker_fetch_without_credentials: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: fr,fr-FR;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-11-29-remote-vm

36 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-patchright-chromium-headless | Chromium 156.0.8078.4, HeadlessChrome 156.0.8078.4 | no Accept-Language header, navigator.language en-US |
| bun-puppeteer-cft-headless | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-puppeteer-cft-shell | Chromium 158.0.8127.88, HeadlessChrome 158.0.8127.88 | no Accept-Language header, navigator.language en-US; navigator.webdriver true |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-chromium-headed | Chromium 159.0.8154.6 | navigator.webdriver true |
| bun-pw-chromium-headless-shell | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language en-US; navigator.webdriver true |
| bun-pw-chromium-new-headless | Chromium 159.0.8154.6 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| bun-pw-edge-headed | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | navigator.webdriver true |
| bun-undetected-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| node-puppeteer-real-browser-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| py-selenium-chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pyu-undetected-playwright-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-puppeteer-stealth-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| bun-rebrowser-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| cft | Chromium 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| chromium | Chromium 159.0.8154.6 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| opera | Chromium 158.0.8127.37, Opera 141.0.6089.33 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-seleniumbase-uc-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-undetected-chromedriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bun-puppeteer-stealth-chrome-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-rebrowser-puppeteer-chrome-headed | · | · | · | · | — | — | — | top area +369 px against the plain browser (an emulated viewport) |
| py-botasaurus-headed | · | · | · | · | — | — | — | · |
| py-drissionpage-headed | · | · | · | · | — | — | — | · |
| py-nodriver-headed | · | · | · | · | — | — | — | · |
| py-pydoll-headed | · | · | · | · | — | — | — | · |
| py-zendriver-headed | · | · | · | · | — | — | — | · |
| pyu-undetected-chromedriver-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-puppeteer-real-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| bun-undetected-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| node-puppeteer-real-browser-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, worker_navigator | — | — | — | HeadlessChrome in the user agent |
| py-selenium-chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, graphics.webgl, worker_navigator | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; HeadlessChrome in the user agent; top area +52 px against the plain browser (an infobar) |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | — | — | — | · |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | storage.quota | — | — | — | · |
| bun-rebrowser-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | graphics.webgl, storage.quota | — | — | — | · |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota | — | — | — | navigator.webdriver true |
| py-seleniumbase-uc-headed | · | · | 1 (navigation) | environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| pyu-undetected-playwright-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl, storage.quota | — | — | — | navigator.webdriver true |
| cft | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, graphics.webgl, storage.quota, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| chromium | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | top area +56 px against the plain browser (an infobar) |
| opera | · | · | 2 (worker_fetch, worker_fetch_without_credentials) | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, media, worker_navigator | — | — | — | top area +33 px against the plain browser (an infobar) |
| bun-pw-chromium-headed | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | navigator.webdriver true |
| bun-pw-chromium-new-headless | · | · | 2 (challenge_post, worker_fetch) | environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-headless | 14 (challenge_post, cors_script, form, iframe…) | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -111 px against the plain browser (an emulated viewport) |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 5 (form, iframe, image, navigation…) | environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| bun-pw-edge-headed | 14 (challenge_post, cors_script, form, iframe…) | · | 7 (challenge_post, form, iframe, image…) | environment.userAgent, environment.webdriver, environment_audit.hash, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | navigator.webdriver true |
| bun-patchright-chromium-headless | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |
| bun-pw-chromium-headless-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, storage.quota, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |
| bun-puppeteer-cft-shell | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, environment.languages, environment.orientation, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -91 px against the plain browser (an emulated viewport) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`, `-accept-language: en-US,en;q=0.9`, `+accept-language: en-US,en;q=0.7`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: en-US,en;q=0.9`, `+accept-language: en-US,en;q=0.7`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-accept-language: en-US,en;q=0.9`, `+accept-language: en-US,en;q=0.7`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`, `-accept-language: en-US,en;q=0.9`, `+accept-language: en-US,en;q=0.7`; websocket: `-accept-language: en-US,en;q=0.9`, `+accept-language: en-US,en;q=0.7`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-patchright-chromium-headless**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: en-US,en;q=0.9`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: en-US,en;q=0.9`
- **bun-puppeteer-cft-shell**: every request: `-accept-language: en-US,en;q=0.9`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chromium-headless-shell**: cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, websocket, worker_fetch_without_credentials: `-accept-language: en-US,en;q=0.9`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`, `-accept-language: en-US,en;q=0.9`
- **bun-pw-chromium-new-headless**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-edge-headed**: form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`; challenge_post, worker_fetch: `+sec-fetch-storage-access: active`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`
- **bun-rebrowser-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`
- **opera**: worker_fetch, worker_fetch_without_credentials: `+sec-ch-ua-platform`, `+sec-ch-ua`, `+sec-ch-ua-mobile`
- **py-seleniumbase-uc-headed**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`
- **pyu-undetected-playwright-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`

</details>

## 2026-11-29-remote-docker-generic

16 Chromium-powered clients, compared with plain Chrome in this run (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| bun-puppeteer-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| bun-pw-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| chrome-headless | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands |
| py-selenium-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| brave | Chromium 158.0.0.0, Brave 158.0.0.0 | · |
| bun-patchright-chrome-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| chrome-beta | Google Chrome 159.0.8154.33, Chromium 159.0.8154.33 | · |
| edge | Chromium 158.0.8127.89, Microsoft Edge 158.0.4370.45 | · |
| py-botasaurus-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-drissionpage-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-nodriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-pydoll-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| py-zendriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-selenium-driverless-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| pyu-undetected-chromedriver-headed | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against plain Chrome in this run

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| py-botasaurus-headed | · | · | · | · | — | — | — | top area +52 px against the plain browser (an infobar) |
| py-drissionpage-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| py-nodriver-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| py-pydoll-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| py-zendriver-headed | · | · | · | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| pyu-undetected-chromedriver-headed | · | · | · | · | — | — | — | · |
| bun-puppeteer-chrome-headed | · | · | · | environment.webdriver | — | — | — | navigator.webdriver true; top area +369 px against the plain browser (an emulated viewport) |
| py-selenium-chrome-headed | · | · | · | environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +56 px against the plain browser (an infobar) |
| chrome-beta | · | · | · | environment.userAgent, environment_audit.hash, environment_audit.window_properties, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| chrome-headless | · | · | · | behavior.hover, behavior.pointer, environment.screen, environment.userAgent, graphics.webgl, worker_navigator | — | — | — | HeadlessChrome in the user agent; top area +52 px against the plain browser (an infobar) |
| bun-patchright-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | · | — | — | — | · |
| pyu-selenium-driverless-headed | · | · | 1 (navigation) | · | — | — | — | top area +56 px against the plain browser (an infobar) |
| bun-pw-chrome-headed | · | · | 2 (challenge_post, worker_fetch) | environment.webdriver, graphics.webgl | — | — | — | navigator.webdriver true |
| edge | 14 (challenge_post, cors_script, form, iframe…) | · | 5 (form, iframe, image, navigation…) | environment.userAgent, environment_audit.hash, high_entropy_user_agent.brands, high_entropy_user_agent.high, worker_navigator | — | — | — | · |
| brave | 14 (challenge_post, cors_script, form, iframe…) | · | 13 (challenge_post, cors_script, form, iframe…) | emoji_color, environment.deviceMemory, environment.hardwareConcurrency, environment.languages, environment_audit.hash, environment_audit.window_properties, graphics.canvas, high_entropy_user_agent.brands, high_entropy_user_agent.high, keyboard_layout, network_information, private_token, storage.quota, worker_navigator | — | — | — | · |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **brave**: challenge_post, cors_script, orchestrator, orchestrator_post, page_image, worker_fetch, worker_fetch_without_credentials: `+sec-gpc: 1`; image, script, script_redirect: `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`; form, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+sec-gpc: 1`, `-sec-fetch-storage-access: active`, `+sec-fetch-storage-access: none`
- **bun-patchright-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **bun-pw-chrome-headed**: challenge_post, worker_fetch: `+sec-fetch-storage-access: active`
- **edge**: form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`
- **pyu-selenium-driverless-headed**: navigation: `-sec-fetch-user: ?1`

</details>

## 2026-11-29-remote-docker-official

8 Chromium-powered clients, compared with the chrome-158-linux baseline (Chromium 158.0.8127.88).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| puppeteer-docker | Chromium 158.0.8127.88 | HeadlessChrome in the user agent, HeadlessChrome not in brands; navigator.webdriver true |
| pw-docker-pwuser-chromium | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language en-US; navigator.webdriver true |
| pw-docker-root-chromium | HeadlessChrome 159.0.8154.6, Chromium 159.0.8154.6 | no Accept-Language header, navigator.language en-US; navigator.webdriver true |
| selenium-docker | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | navigator.webdriver true |
| botasaurus-docker | Google Chrome 151.0.7922.137, Chromium 151.0.7922.137 | · |
| seleniumbase-docker | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |
| zendriver-docker-template | Google Chrome 131.0.6778.85, Chromium 131.0.6778.85 | · |
| zendriver-docker-updated | Chromium 158.0.8127.88, Google Chrome 158.0.8127.88 | · |

### Against the chrome-158-linux baseline

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seleniumbase-docker | · | · | 14 (challenge_post, cors_script, form, iframe…) | date_parsing_offsets, document_structure, document_summary.referrer_origin, emoji_color, environment.language, environment.languages, environment.screen, environment_audit.automation, environment_audit.hash, font_enumeration, graphics.canvas, graphics.webgl, intl, isolation.ancestor_origins, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | automation globals: cdc_adoQpoasnfa76pfcZLmcfl_ShadowRoot |
| selenium-docker | · | · | 14 (challenge_post, cors_script, form, iframe…) | date_parsing_offsets, document_structure, document_summary.referrer_origin, environment.language, environment.languages, environment.screen, environment.webdriver, environment_audit.automation, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.canvas, graphics.webgl, intl, isolation.ancestor_origins, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; automation globals: cdc_adoQpoasnfa76pfcZLmcfl_Array, cdc_adoQpoasnfa76pfcZLmcfl_JSON, cdc; top area +61 px against the plain browser (an infobar) |
| zendriver-docker-updated | · | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, date_parsing_offsets, document_structure, document_summary.referrer_origin, emoji_color, environment.language, environment.languages, environment.screen, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.canvas, graphics.webgl, intl, isolation.ancestor_origins, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | top area +43 px against the plain browser (an infobar) |
| puppeteer-docker | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, date_parsing_offsets, document_structure, document_summary.referrer_origin, emoji_color, environment.language, environment.languages, environment.screen, environment.userAgent, environment.webdriver, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, isolation.ancestor_origins, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -106 px against the plain browser (an emulated viewport) |
| pw-docker-pwuser-chromium | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | date_parsing_offsets, document_structure, document_summary.referrer_origin, emoji_color, environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, isolation.ancestor_origins, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -86 px against the plain browser (an emulated viewport) |
| pw-docker-root-chromium | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | date_parsing_offsets, document_structure, document_summary.referrer_origin, emoji_color, environment.language, environment.languages, environment.pdfViewerEnabled, environment.screen, environment.userAgent, environment.webdriver, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, isolation.ancestor_origins, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | navigator.webdriver true; HeadlessChrome in the user agent; top area -86 px against the plain browser (an emulated viewport) |
| zendriver-docker-template | 14 (challenge_post, cors_script, form, iframe…) | · | 14 (challenge_post, cors_script, form, iframe…) | behavior.hover, behavior.pointer, date_parsing_offsets, document_structure, document_summary.referrer_origin, emoji_color, environment.deviceMemory, environment.language, environment.languages, environment.screen, environment.userAgent, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, isolation.ancestor_origins, math, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | top area +43 px against the plain browser (an infobar) |
| botasaurus-docker | 14 (challenge_post, cors_script, form, iframe…) | 1 (script) | 14 (challenge_post, cors_script, form, iframe…) | date_parsing_offsets, document_structure, document_summary.referrer_origin, emoji_color, environment.language, environment.languages, environment.screen, environment.userAgent, environment_audit.hash, environment_audit.window_properties, font_enumeration, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, isolation.ancestor_origins, parent_info, rects, stack, storage.quota, stylesheets, svg_geometry, worker_navigator | — | — | — | top area +57 px against the plain browser (an infobar) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **botasaurus-docker**: cors_script, orchestrator, script_redirect, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; form, iframe, navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; image, page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; challenge_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; script: `-sec-ch-ua-platform`, `-user-agent`, `-sec-ch-ua`, `-sec-ch-ua-mobile`, `-accept: */*`, `-sec-fetch-site: cross-site`, `-sec-fetch-mode: no-cors`, `-sec-fetch-dest: script`, `-sec-fetch-storage-access: active`, `-referer`, `-accept-encoding: gzip, deflate, br, zstd`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `-priority`; worker_fetch: `-referer: https://127.0.0.1:8443/static/worker.js`, `+sec-fetch-storage-access: active`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch_without_credentials: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **puppeteer-docker**: cors_script, form, iframe, image, navigation, orchestrator, page_image, script, script_redirect, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; challenge_post, orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch, worker_fetch_without_credentials: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **pw-docker-pwuser-chromium**: cors_script, form, iframe, image, navigation, orchestrator, page_image, script, script_redirect, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `-referer: https://127.0.0.1:8443/static/worker.js`, `+sec-fetch-storage-access: active`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **pw-docker-root-chromium**: cors_script, form, iframe, image, navigation, orchestrator, page_image, script, script_redirect, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; challenge_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `+sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch: `-referer: https://127.0.0.1:8443/static/worker.js`, `+sec-fetch-storage-access: active`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`; worker_fetch_without_credentials: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`
- **selenium-docker**: cors_script, form, iframe, image, navigation, orchestrator, page_image, script, script_redirect, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; challenge_post, orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch, worker_fetch_without_credentials: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **seleniumbase-docker**: cors_script, form, iframe, image, orchestrator, page_image, script, script_redirect, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; challenge_post, orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch, worker_fetch_without_credentials: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **zendriver-docker-template**: cors_script, orchestrator, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; challenge_post, orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; script, script_redirect: `-sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; form: `+origin`, `+content-type: application/x-www-form-urlencoded`, `-content-type: application/x-www-form-urlencoded`, `-origin`, `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; iframe: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-sec-fetch-storage-access: active`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; navigation: `-accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image`, `+accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; page_image: `-accept: image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `+accept: image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch_without_credentials: `-pragma: no-cache`, `-cache-control: no-cache`, `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`
- **zendriver-docker-updated**: cors_script, form, iframe, image, navigation, orchestrator, page_image, script, script_redirect, websocket: `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; challenge_post, orchestrator_post: `-x-fp-attempt: 0`, `-x-fp-token`, `+cf-chl`, `+cf-chl-ra: 0`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`; worker_fetch, worker_fetch_without_credentials: `-referer: https://127.0.0.1:8443/static/worker.js`, `+referer: https://127.0.0.1:8444/static/worker.js`, `-accept-language: fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7`, `+accept-language: en-US,en;q=0.9`

</details>

## 2026-11-29-phone-android

7 Chromium-powered clients, compared with the chrome-158-android baseline (Chromium 158.0.8127.42).

### Identity

| Client | Claims | Disagreements |
| --- | --- | --- |
| android-chrome158-xiaomi-2412DPC0AG-android16 | Chromium 158.0.8127.42, Google Chrome 158.0.8127.42 | · |
| android-chrome158-xiaomi-2412DPC0AG-android16-intent | Chromium 158.0.8127.42, Google Chrome 158.0.8127.42 | · |
| android-chrome158-xiaomi-2412DPC0AG-android16-typed | Chromium 158.0.8127.42, Google Chrome 158.0.8127.42 | · |
| android-webview157-xiaomi-2412DPC0AG-android16-keiyoushi-bg | Android WebView 157.0.8103.50, Chromium 157.0.8103.50 | · |
| android-webview157-xiaomi-2412DPC0AG-android16-keiyoushi-fg | Android WebView 157.0.8103.50, Chromium 157.0.8103.50 | · |
| android-webview157-xiaomi-2412DPC0AG-android16-plain-bg | Android WebView 157.0.8103.50, Chromium 157.0.8103.50 | · |
| android-webview157-xiaomi-2412DPC0AG-android16-plain-fg | Android WebView 157.0.8103.50, Chromium 157.0.8103.50 | · |

### Against the chrome-158-android baseline

Request kinds whose TLS (JA4), HTTP/2 (Akamai) or header order differ, then the page's own measurements that differ, window size left out.

| Client | TLS | HTTP/2 | Header order | Page measurements | Chrome features | Site checks (epsilonscan.to) | Product checks (BotRefund) | Tells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| android-chrome158-xiaomi-2412DPC0AG-android16 | · | · | 1 (navigation) | · | — | — | — | · |
| android-chrome158-xiaomi-2412DPC0AG-android16-intent | · | · | 1 (navigation) | · | — | — | — | · |
| android-webview157-xiaomi-2412DPC0AG-android16-keiyoushi-bg | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.languages, environment.platform, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, network_information, stylesheets, worker_navigator | — | — | — | top area -143 px against the plain browser (an emulated viewport) |
| android-webview157-xiaomi-2412DPC0AG-android16-keiyoushi-fg | 14 (challenge_post, cors_script, form, iframe…) | · | · | environment.languages, environment.platform, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, network_information, stylesheets, worker_navigator | — | — | — | top area -143 px against the plain browser (an emulated viewport) |
| android-webview157-xiaomi-2412DPC0AG-android16-plain-bg | 14 (challenge_post, cors_script, form, iframe…) | · | 13 (challenge_post, cors_script, form, iframe…) | environment.languages, environment.platform, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, network_information, stylesheets, worker_navigator | — | — | — | top area -143 px against the plain browser (an emulated viewport) |
| android-webview157-xiaomi-2412DPC0AG-android16-plain-fg | 14 (challenge_post, cors_script, form, iframe…) | · | 13 (challenge_post, cors_script, form, iframe…) | environment.languages, environment.platform, environment.screen, environment.userAgent, environment_audit.chrome_object, environment_audit.hash, environment_audit.window_properties, graphics.canvas, graphics.webgl, high_entropy_user_agent.brands, high_entropy_user_agent.high, intl, network_information, stylesheets, worker_navigator | — | — | — | top area -143 px against the plain browser (an emulated viewport) |

<details><summary>Header lines that differ (<code>-</code> Chrome only, <code>+</code> client only)</summary>

- **android-chrome158-xiaomi-2412DPC0AG-android16-intent**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`, `-sec-fetch-user: ?1`
- **android-chrome158-xiaomi-2412DPC0AG-android16**: navigation: `-sec-fetch-site: none`, `+sec-fetch-site: cross-site`, `-sec-fetch-user: ?1`
- **android-webview157-xiaomi-2412DPC0AG-android16-plain-bg**: challenge_post, cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, worker_fetch, worker_fetch_without_credentials: `+x-requested-with: fp.webviewprobe`
- **android-webview157-xiaomi-2412DPC0AG-android16-plain-fg**: challenge_post, cors_script, form, iframe, image, navigation, orchestrator, orchestrator_post, page_image, script, script_redirect, worker_fetch, worker_fetch_without_credentials: `+x-requested-with: fp.webviewprobe`

</details>

