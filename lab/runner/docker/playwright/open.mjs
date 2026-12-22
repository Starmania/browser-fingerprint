// Opens FP_URL with Playwright's defaults in FP_BROWSER (chromium, firefox or webkit) and stays open.
// The only option added accepts the test certificate, which Playwright does without any browser flag.
import { chromium, firefox, webkit } from 'playwright';

const type = { chromium, firefox, webkit }[process.env.FP_BROWSER || 'chromium'];
const browser = await type.launch();
const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
await page.goto(process.env.FP_URL);
setInterval(() => {}, 1 << 30);
