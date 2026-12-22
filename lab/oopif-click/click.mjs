// Does a mouse click injected over DevTools reach the widget's cross-site frame? Prints VERDICT GOOD
// when the frame gets the pointerdown, BAD when the click stops at the parent page's <iframe>
// (docs/chrome-159-oopif-click.md). Needs the server on https://localhost:8443 and a display.
//   SCRATCH=.automation/matrix CHROME_BIN=<chrome> [XARGS='--force-device-scale-factor=1.25'] \
//     bun lab/oopif-click/click.mjs     (from .automation/matrix/pup, so playwright resolves)
// NOVP=1 opens the page with no viewport emulation (viewport: null).
import { createRequire } from 'node:module';
const req = createRequire(`${process.env.SCRATCH}/pup/package.json`);
const pw = await import(req.resolve('playwright'));
const b = await (pw.default ?? pw).chromium.launch({ executablePath: process.env.CHROME_BIN, headless: false, args: (process.env.XARGS || '').split(' ').filter(Boolean) });
const p = await (await b.newContext({ ignoreHTTPSErrors: true, ...(process.env.NOVP ? { viewport: null } : {}) })).newPage();
await p.goto('https://localhost:8443/?click');
console.log('version', b.version());
await p.waitForFunction(() => /Tick/.test(document.getElementById('status')?.textContent || ''), null, { timeout: 60000 });
const frame = p.frames().find((f) => f.url().includes('/iframe.html') && !f.url().includes('handshake'));
await frame.evaluate(() => { self.__ev = []; for (const t of ['pointerdown','pointerup','click','mousedown']) document.addEventListener(t, (e) => self.__ev.push([t, e.isTrusted, e.clientX, e.clientY, e.composedPath()[0]?.tagName]), true); });
await p.evaluate(() => { self.__top = []; for (const t of ['pointerdown','click','pointermove']) document.addEventListener(t, (e) => self.__top.push([t, e.isTrusted, e.clientX, e.clientY, e.target.tagName]), true); });
const f = await p.locator('iframe[title="Browser checks"]').boundingBox();
console.log('frame box', f);
await p.mouse.click(f.x + 21, f.y + 32.5);
await p.waitForTimeout(1500);
console.log('events', JSON.stringify(await frame.evaluate(() => self.__ev)));
console.log('top', JSON.stringify(await p.evaluate(() => self.__top)));
console.log('vp', JSON.stringify(await p.evaluate(() => [innerWidth, innerHeight, devicePixelRatio, outerWidth, outerHeight])));
const ev = await frame.evaluate(() => self.__ev);
console.log('VERDICT', ev.some((e) => e[0] === 'pointerdown') ? 'GOOD' : 'BAD');
console.log('status', await p.evaluate(() => document.getElementById('status').textContent));
await b.close();
