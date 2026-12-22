// Opens FP_URL with Puppeteer's defaults (headless Chrome) and stays open. The only option added
// accepts the test certificate, which Puppeteer does over the DevTools protocol, without a flag.
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ acceptInsecureCerts: true });
const [page] = await browser.pages();
await page.goto(process.env.FP_URL);
setInterval(() => {}, 1 << 30);
