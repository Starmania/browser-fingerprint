// Runs one automation framework through the service with its default settings and prints the session
// id. Defaults are the point: this measures what the tools look like out of the box. The only added
// options accept the self-signed certificate and, where the host requires it, disable the sandbox.
// Baselines and the plain-Chrome control are in captures/; see tools/fpdiff.py for the comparison.
//   bun drive.mjs <target>
const BASE = process.env.BASE || 'https://localhost:8443';
const CHROME = process.env.CHROME_BIN;
const FIREFOX = process.env.FIREFOX_BIN;
const target = process.argv[2];
const REPORT = /\/report\/([0-9a-f]{32})/;

async function viaPlaywright(pkg, type, launch, context = {}) {
  const pw = await import(pkg);
  const b = await pw[type].launch(launch);
  const p = await (await b.newContext({ ignoreHTTPSErrors: true, ...context })).newPage();
  await p.goto(`${BASE}/?auto`);
  await p.waitForURL('**/report/*', { timeout: 90000 });
  const url = p.url();
  await b.close();
  return url;
}

async function viaPuppeteer(puppeteer, launch) {
  const b = await puppeteer.launch({ acceptInsecureCerts: true, ...launch });
  const p = await b.newPage();
  await p.goto(`${BASE}/?auto`);
  const end = Date.now() + 90000;
  while (!REPORT.test(p.url())) {
    if (Date.now() > end) throw new Error(`timed out at ${p.url()}`);
    await new Promise((r) => setTimeout(r, 200));
  }
  const url = p.url();
  await b.close();
  return url;
}

const noSandbox = ['--no-sandbox'];
const targets = {
  'pw-chromium-headless-shell': () => viaPlaywright('playwright', 'chromium', {}),
  'pw-chromium-new-headless': () => viaPlaywright('playwright', 'chromium', { channel: 'chromium' }),
  'pw-chromium-headed': () => viaPlaywright('playwright', 'chromium', { headless: false }),
  'pw-chrome-headless': () => viaPlaywright('playwright', 'chromium', { executablePath: CHROME, args: ['--headless=new'] }),
  'pw-chrome-headed': () => viaPlaywright('playwright', 'chromium', { executablePath: CHROME, headless: false }),
  'patchright-chrome-headed': () => viaPlaywright('patchright', 'chromium', { executablePath: CHROME, headless: false }, { viewport: null }),
  'puppeteer-cft-headless': async () => viaPuppeteer((await import('puppeteer')).default, { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH_CFT, args: noSandbox }),
  'puppeteer-chrome-headed': async () => viaPuppeteer((await import('puppeteer')).default, { executablePath: CHROME, headless: false, args: noSandbox }),
  'puppeteer-stealth-chrome-headed': async () => {
    const pp = (await import('puppeteer-extra')).default;
    pp.use((await import('puppeteer-extra-plugin-stealth')).default());
    return viaPuppeteer(pp, { executablePath: CHROME, headless: false, args: noSandbox });
  },
  'pw-firefox-headless': () => viaPlaywright('playwright', 'firefox', {}),
  'pw-firefox-headed': () => viaPlaywright('playwright', 'firefox', { headless: false }),
  'puppeteer-firefox-headless': async () => viaPuppeteer((await import('puppeteer')).default, { browser: 'firefox', executablePath: FIREFOX, headless: true }),
};

if (!targets[target]) throw new Error(`unknown target ${target}`);
const url = await targets[target]();
console.log(url.match(REPORT)[1]);
process.exit(0);
