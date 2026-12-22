// Opens the test page with one JavaScript automation framework or DOM runtime, at its default settings,
// and keeps it open. launch.py runs this, waits for the page's results through its ?run= tag, then
// ends the process group. Defaults are the point: this measures what each tool looks like out of the
// box. The only added options accept the self-signed certificate through the framework (never with
// --ignore-certificate-errors, whose warning bar shortens the viewport; launch.py makes Chrome trust
// the test CA instead) and, where the host requires it, disable the sandbox.
//   bun|node|deno drive.mjs <target> <url>
// Packages resolve from $SCRATCH/pup and $SCRATCH/pup-undetected (see pull.sh), so the script can
// stay in the repository.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import process from 'node:process';

const env = process.env;
const [target, url] = process.argv.slice(2);
// A pending timer keeps every runtime alive; Deno rejects a top-level await that never settles.
const forever = () => setInterval(() => {}, 1 << 30);
const noSandbox = env.SANDBOX === '0' ? ['--no-sandbox'] : [];

async function pkg(name, dir = 'pup') {
  const path = createRequire(`${env.SCRATCH}/${dir}/package.json`).resolve(name);
  return import(path);
}
// The package's main export, whether it is an ES module or CommonJS.
const main = async (name, dir) => {
  const m = await pkg(name, dir);
  return m.default ?? m;
};

// The results go out on a click of the widget's checkbox, which sits in a closed shadow root inside
// a cross-site frame (web/frame.js). Each tool first tries its own way to click an element there,
// then clicks the box's position, as a script facing a challenge widget would. Which one worked is
// a finding, written to the log as "click: <how>" for launch.py. Only a
// visit with ?click waits for one.
const WIDGET = 'iframe[title="Browser checks"]';
// The box: 9 px from the frame's left, 20.5 px from its top, 24 px square (web/style.css).
const BOX = { x: 9 + 12, y: 20.5 + 12 };
const clicks = new URL(url).searchParams.has('click');
const armed = (page) => page.waitForFunction(() => /Tick/.test(document.getElementById('status')?.textContent || ''), { timeout: 120000 });

async function clickPlaywright(p) {
  await p.waitForFunction(() => /Tick/.test(document.getElementById('status')?.textContent || ''), null, { timeout: 120000 });
  try {
    await p.frameLocator(WIDGET).locator('#check').click({ timeout: 5000 });
    return 'locator';
  } catch {
    const f = await p.locator(WIDGET).boundingBox();
    await p.mouse.click(f.x + BOX.x, f.y + BOX.y);
    return 'position';
  }
}

async function clickPuppeteer(p) {
  await armed(p);
  const frame = p.frames().find((f) => f.url().includes('/iframe.html') && !f.url().includes('handshake'));
  try {
    const el = await frame.waitForSelector('pierce/#check', { timeout: 5000 });
    await el.click();
    return 'pierce';
  } catch {
    const f = await (await p.$(WIDGET)).boundingBox();
    await p.mouse.click(f.x + BOX.x, f.y + BOX.y);
    return 'position';
  }
}

async function click(page, how) {
  if (!clicks) return;
  try { console.log(`click: ${await how(page)}`); } catch (e) { console.log(`click: failed ${String(e).split('\n')[0]}`); }
}

async function viaPlaywright(name, type, launch, context = {}) {
  const pw = await pkg(name);
  const b = await pw[type].launch(launch);
  const p = await (await b.newContext({ ignoreHTTPSErrors: true, ...context })).newPage();
  await p.goto(url);
  await click(p, clickPlaywright);
}

async function viaPuppeteer(puppeteer, launch) {
  const b = await puppeteer.launch({ acceptInsecureCerts: true, ...launch });
  const [first] = await b.pages();
  const p = first ?? (await b.newPage());
  await p.goto(url);
  await click(p, clickPuppeteer);
  return b;
}

const targets = {
  // Playwright and its patched forks
  'pw-chromium-headless-shell': () => viaPlaywright('playwright', 'chromium', {}),
  'pw-chromium-new-headless': () => viaPlaywright('playwright', 'chromium', { channel: 'chromium' }),
  'pw-chromium-headed': () => viaPlaywright('playwright', 'chromium', { headless: false }),
  'pw-chrome-headless': () => viaPlaywright('playwright', 'chromium', { executablePath: env.CHROME_BIN, args: ['--headless=new'] }),
  'pw-chrome-headed': () => viaPlaywright('playwright', 'chromium', { executablePath: env.CHROME_BIN, headless: false }),
  'pw-edge-headed': () => viaPlaywright('playwright', 'chromium', { executablePath: env.EDGE_BIN, headless: false }),
  'pw-firefox-headless': () => viaPlaywright('playwright', 'firefox', {}),
  'pw-firefox-headed': () => viaPlaywright('playwright', 'firefox', { headless: false }),
  'pw-webkit-headless': () => viaPlaywright('playwright', 'webkit', {}),
  'pw-webkit-headed': () => viaPlaywright('playwright', 'webkit', { headless: false }),
  'patchright-chromium-headless': () => viaPlaywright('patchright', 'chromium', {}),
  // patchright's README asks for Chrome, headed, with no viewport override.
  'patchright-chrome-headed': () => viaPlaywright('patchright', 'chromium', { executablePath: env.CHROME_BIN, headless: false }, { viewport: null }),
  'rebrowser-pw-chrome-headed': () => viaPlaywright('rebrowser-playwright', 'chromium', { executablePath: env.CHROME_BIN, headless: false }),

  // Puppeteer and its patched forks
  'puppeteer-cft-headless': async () => viaPuppeteer(await main('puppeteer'), { executablePath: env.CFT_BIN, args: noSandbox }),
  'puppeteer-cft-shell': async () => viaPuppeteer(await main('puppeteer'), { executablePath: env.CFT_SHELL_BIN, headless: 'shell', args: noSandbox }),
  'puppeteer-chrome-headed': async () => viaPuppeteer(await main('puppeteer'), { executablePath: env.CHROME_BIN, headless: false, args: noSandbox }),
  'puppeteer-firefox-headless': async () => viaPuppeteer(await main('puppeteer'), { browser: 'firefox', executablePath: env.FIREFOX_BIN, headless: true }),
  'puppeteer-firefox-headed': async () => viaPuppeteer(await main('puppeteer'), { browser: 'firefox', executablePath: env.FIREFOX_BIN, headless: false }),
  'puppeteer-stealth-chrome-headed': async () => {
    const pp = await main('puppeteer-extra');
    pp.use((await main('puppeteer-extra-plugin-stealth'))());
    return viaPuppeteer(pp, { executablePath: env.CHROME_BIN, headless: false, args: noSandbox });
  },
  'rebrowser-puppeteer-chrome-headed': async () => viaPuppeteer(await main('rebrowser-puppeteer-core'), { executablePath: env.CHROME_BIN, headless: false, args: noSandbox }),
  'puppeteer-real-browser-headed': async () => {
    const { connect } = await pkg('puppeteer-real-browser', 'pup-undetected');
    // It starts its own Xvfb unless told not to; the runner already provides a display.
    const { page } = await connect({ headless: false, disableXvfb: true, customConfig: { chromePath: env.CHROME_BIN } });
    await page.goto(url);
    await click(page, clickPuppeteer);
  },
  'undetected-browser-headed': async () => {
    const Undetectable = await main('undetected-browser', 'pup-undetected');
    const puppeteer = await main('puppeteer');
    const b = await new Undetectable(await puppeteer.launch({ executablePath: env.CHROME_BIN, headless: false, acceptInsecureCerts: true, args: noSandbox })).getBrowser();
    const page = await b.newPage();
    await page.goto(url);
    await click(page, clickPuppeteer);
  },

  // Lightpanda: its own engine, driven over CDP like Chrome.
  'lightpanda-puppeteer': async () => {
    const port = 9300 + Math.floor(Math.random() * 500);
    spawn(env.LIGHTPANDA_BIN, ['serve', '--host', '127.0.0.1', '--port', String(port), '--insecure-disable-tls-host-verification',
      ...['iframe', 'image', 'stylesheet', 'worker', 'beacon'].flatMap((r) => ['--load-resources', r])], { stdio: 'inherit' });
    const puppeteer = await main('puppeteer-core');
    let b;
    for (let i = 0; i < 50 && !b; i++) {
      b = await puppeteer.connect({ browserWSEndpoint: `ws://127.0.0.1:${port}` }).catch(() => new Promise((r) => setTimeout(r, 200)));
    }
    const ctx = await b.createBrowserContext();
    await (await ctx.newPage()).goto(url);
  },

  // DOM implementations that run the page's scripts in the JavaScript runtime itself.
  jsdom: async () => {
    const { JSDOM, VirtualConsole } = await main('jsdom');
    const virtualConsole = new VirtualConsole().forwardTo(console);
    await JSDOM.fromURL(url, { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole });
  },
  'happy-dom': async () => {
    const { Browser } = await main('happy-dom');
    const page = new Browser().newPage();
    await page.goto(url);
  },
};

if (!targets[target]) {
  console.error(`unknown target ${target}; known: ${Object.keys(targets).join(' ')}`);
  process.exit(2);
}
await targets[target]();
forever();
