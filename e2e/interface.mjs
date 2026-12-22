// Drives the report and the dataset's pages in Chromium, on sessions taken from the dataset.
//   BASE=https://localhost:8443 [CHROMIUM=/path] bun e2e/interface.mjs [--out dir]
// Expects a running server, with -dataset testdata/dataset, and -captures e2e/fixtures to test saved sessions too. Exits non-zero on any failure.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'https://localhost:8443';
const outAt = process.argv.indexOf('--out');
const out = outAt > 0 ? process.argv[outAt + 1] : null;
if (out) fs.mkdirSync(out, { recursive: true });
let failures = 0;
const check = (ok, what) => { if (!ok) failures++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const capture = (id) => JSON.parse(fs.readFileSync(new URL(`../testdata/dataset/captures/${id}.json`, import.meta.url)));
const replaced = (session, ...pairs) => JSON.parse(pairs.reduce((s, [from, to]) => s.replaceAll(from, to), JSON.stringify(session)));

const VISITS = {
  match: capture('chrome-158-linux-20261220-winfo').session,
  nearest: replaced(capture('edge-158-linux-20261217-laptop').session, ['158', '160']),
  none: replaced(capture('firefox-162-linux-20261220-laptop').session, ['162', '150'], ['X11; Linux x86_64', 'Windows NT 10.0; Win64; x64'], ['Linux x86_64', 'Win32']),
};
VISITS.driven = structuredClone(VISITS.match);
VISITS.driven.client.probes.environment.webdriver = true;
// Values any visitor can send, which must show as text.
VISITS.hostile = structuredClone(VISITS.match);
VISITS.hostile.client.probes.environment.vendor = '<img src=x onerror="self.owned=1">';
VISITS.hostile.client.vendors = { '<b>x</b>': { names: ['<script>self.owned=1</script>'] } };
delete VISITS.none.client.vendors;

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } });
const errors = [];
context.on('page', (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(m.text()); });
});
const page = await context.newPage();
const text = (selector) => page.locator(selector).innerText();
const shot = async (name) => {
  if (!out) return;
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
};
// Each look the pages must hold up in, then back to the first.
const looks = async (name) => {
  if (!out) return;
  await shot(`${name}-desktop`);
  await page.emulateMedia({ colorScheme: 'dark' }); await shot(`${name}-dark`);
  await page.setViewportSize({ width: 390, height: 844 }); await shot(`${name}-phone-dark`);
  await page.emulateMedia({ colorScheme: 'light' }); await shot(`${name}-phone`);
  await page.setViewportSize({ width: 1280, height: 900 });
};
const fits = async (name) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const [inner, full] = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  check(full <= inner, `${name} fits a 360 px screen (${full})`);
  await page.setViewportSize({ width: 1280, height: 900 });
};

// A live report whose session is replaced by the given one.
let visit = null;
await context.route('**/api/session/*', async (route) => (visit ? route.fulfill({ json: visit }) : route.continue()));
async function open(name, query = '') {
  const sid = /data-sid="([0-9a-f]{32})"/.exec(await (await context.request.get(`${BASE}/`)).text())[1];
  visit = { ...VISITS[name], id: sid };
  await page.goto(`${BASE}/report/${sid}${query}`);
  await page.waitForFunction(() => document.querySelector('#add-body')?.children.length);
}

console.log('\n== choosing a reference');
await open('match');
check(await text('#title') === 'Chrome 158 on Linux', `names the browser: ${await text('#title')}`);
check(await text('#result') === 'No differences', `the same version matches: ${await text('#result')}`);
check(/Same browser and version/.test(await text('#reason')), 'says why this reference');
check(await page.locator('#rows table.rows').count() === 0, 'lists no difference');
check(await page.locator('.fold-device summary').isVisible() && /Device \d+/.test(await text('.fold-device summary')), 'folds the rest with counts');
await page.locator('.fold-device summary').click();
check(await page.locator('.fold-device tbody tr').count() > 1, 'a fold opens on its rows');
check(await text('#contradictions-body') === 'None.', 'no contradiction');
check(await page.locator('#side details').count() === 1 && await page.locator('#order svg').count() === 1, 'draws the braid and the lists side by side');
check((await text('#vendors summary')).startsWith('Extra checks'), 'extra checks are folded in one section');
await fits('the report');
await page.locator('.fold-device summary').click();
await looks('match');

await open('nearest');
check(await page.locator('#compare').getAttribute('data-kind') === 'evolution' && /Nearest version: 160 against 159/.test(await text('#reason')), `nearest version: ${await text('#reason')}`);
await looks('nearest');

console.log('\n== no reference');
await open('none');
check(await text('#result') === 'Nothing to compare with' && (await text('#reason')) === 'No comparable capture of Firefox 150 on Windows.', await text('#reason'));
check(await page.locator('#rows > *').count() === 0 && await page.locator('#side details').count() === 0, 'compares nothing');
check(await page.locator('#order svg').count() === 1 && await page.locator('#tls').count() === 1, 'still shows the raw data');
check(await page.locator('#vendors').count() === 0, 'no section for extra checks without any');
await looks('none');

console.log('\n== chosen by hand');
await open('match');
await page.selectOption('#reference', 'chrome-159-android-20261220-phone');
await page.waitForFunction(() => document.querySelector('#compare').dataset.state === 'forced');
check(/^Compared with Chrome 159 on Android.*Not comparable \(operating system: linux against android/.test(await text('#reason')), await text('#reason'));
check(page.url().endsWith('?ref=chrome-159-android-20261220-phone'), 'the choice is in the address');
await looks('forced');
const linked = page.url();
await page.goBack();
await page.waitForFunction(() => document.querySelector('#compare').dataset.state === 'match');
check(await page.locator('#reference').inputValue() === '', 'Back returns to the automatic one');
await page.goto(linked);
await page.waitForFunction(() => document.querySelector('#compare').dataset.state === 'forced');
check(true, 'the address opens the same comparison');
await page.goto(`${linked}-nope`);
await page.waitForFunction(() => document.querySelector('#compare').dataset.state === 'match');
check(/no longer exists/.test(await text('#message')), 'an unknown reference is said, and the automatic one used');

console.log('\n== custom references');
const load = async (name, content) => {
  await page.setInputFiles('#file', { name, mimeType: 'application/json', buffer: Buffer.from(content) });
  await page.waitForFunction((n) => document.querySelector('#message').textContent.includes(n), name);
};
await load('capture.json', JSON.stringify(capture('chrome-158-linux-20261220-laptop')));
check(await page.locator('#reference').inputValue() === 'file' && await text('#result') === 'No differences', 'a capture loads');
await load('session.json', JSON.stringify(VISITS.driven));
check(await text('#result') === '1 difference' && /driven by a script/.test(await text('#reference-notes')), 'a driven session loads, with a warning');
for (const [name, content, reason] of [['a.json', '{', 'Not a JSON file'], ['b.json', '{"hello":1}', 'Not a capture'], ['c.json', '[]', 'Not a capture'], ['d.json', '{"transport":{}}', 'old profile']]) {
  await load(name, content);
  check((await text('#message')).includes(reason) && await page.locator('#reference').inputValue() === 'file', `${name} is refused: ${await text('#message')}`);
}
const posts = [];
page.on('request', (r) => { if (r.method() !== 'GET') posts.push(r.url()); });
await page.locator('#save').click();
await page.waitForFunction(() => document.querySelector('#message').textContent.startsWith('Saved'));
await open('match');
const kept = await page.locator('#reference option[value^="saved:"]').getAttribute('value');
await page.selectOption('#reference', kept);
await page.waitForFunction(() => !document.querySelector('#remove').hidden);
check(await text('#result') === 'No differences', 'a saved visit is a reference on a later report');
await page.locator('#remove').click();
await page.waitForFunction(() => document.querySelector('#message').textContent === 'Removed.');
check(await page.locator('#reference option[value^="saved:"]').count() === 0, 'and can be removed');
check(posts.length === 0, 'nothing was uploaded');

console.log('\n== contradictions, untrusted values, adding');
await open('driven');
check(/navigator\.webdriver is true/i.test(await text('#contradictions-body')) && /Not possible/.test(await text('#add-body')), 'a driven visit is told, and not offered to the dataset');
await open('hostile');
await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
await page.waitForTimeout(300);
check(await page.evaluate(() => self.owned === undefined && !document.querySelector('main img, main script, #raw b b')), 'markup in values stays text');
await open('match');
await page.fill('#add-machine', 'desk');
const command = await text('#command');
check(command === `python3 dataset.py add ${page.url()} --machine desk --display desktop --network loopback --launch manual`, command);
check(await page.locator('#download').getAttribute('download') === 'chrome-158-linux-session.json', 'the download is named after the browser');
visit = null;

console.log('\n== a saved session');
if ((await context.request.get(`${BASE}/runs/2026-12-20-laptop-sway/chrome`)).status() === 200) {
  await page.goto(`${BASE}/runs/2026-12-20-laptop-sway/chrome`);
  await page.waitForFunction(() => document.querySelector('#add-body')?.children.length);
  check(/\/report\/[0-9a-f]{32}$/.test(page.url()) && await text('#result') === 'No differences' && /Same browser and version/.test(await text('#reason')), `gets its reference like a live one: ${await text('#reason')}`);
} else console.log('  SKIP the server runs without -captures e2e/fixtures');

console.log('\n== the dataset');
await page.goto(`${BASE}/dataset`);
const boxes = page.locator('.captures input');
await boxes.first().waitFor();
const index = await (await context.request.get(`${BASE}/api/dataset`)).json();
check(await boxes.count() === index.length, `lists all ${index.length} captures`);
check(await page.locator('.captures .tag').count() === index.filter((e) => e.meta.partial.length).length, 'marks the partial ones');
await fits('the dataset');
await looks('dataset');
await page.selectOption('#browser', 'edge');
await page.selectOption('#os', 'linux');
const edges = index.filter((e) => e.meta.browser.name === 'edge' && e.meta.os.name === 'linux').length;
check(await boxes.count() === edges && page.url().endsWith('?browser=edge&os=linux'), 'filters, in the address');
await boxes.nth(0).focus();
await page.keyboard.press('Space');
await boxes.last().check();
await page.locator('#compare-chosen').click();
await page.waitForSelector('#compare');
check(await page.locator('#compare').getAttribute('data-kind') === 'evolution', `two chosen open their comparison: ${page.url().split('/').pop()}`);
await fits('the comparison');
await looks('compare');
const [first] = await page.locator('#compare h2').allInnerTexts();
await page.reload();
await page.waitForSelector('#compare');
check(await text('#compare h2') === first, 'its address opens it again');
await page.goto(`${BASE}/dataset/compare?a=nope&b=${index[0].id}`);
await page.waitForSelector('#comparison p');
check(/No capture is named nope/.test(await text('#comparison')), 'an unknown capture is said');
await page.goto(`${BASE}/dataset/evolution?browser=chrome&os=linux&form=desktop`);
await page.waitForSelector('.step');
check(await page.locator('.step').count() === 3 && (await text('.step h2 >> nth=0')).startsWith('159 to 161'), `evolution: ${(await page.locator('.step h2').allInnerTexts()).join(', ')}`);
await fits('the evolution');
await looks('evolution');
await page.goto(`${BASE}/dataset/browsers?engine=chromium&version=159&os=linux&form=desktop`);
await page.waitForSelector('.step');
check(await page.locator('.step').count() >= 3, `browsers: ${(await page.locator('.step h2').allInnerTexts()).join(', ')}`);
await looks('browsers');

// Every link of every page leads somewhere.
const links = new Set();
for (const path of ['/dataset', '/dataset/evolution?browser=chrome&os=linux&form=desktop', '/dataset/browsers?engine=chromium&version=159&os=linux&form=desktop']) {
  await page.goto(BASE + path);
  await page.waitForSelector('main section');
  for (const href of await page.locator('a').evaluateAll((all) => all.map((a) => a.href))) links.add(href);
}
const broken = [];
for (const href of links) if ((await context.request.get(href)).status() !== 200) broken.push(href);
check(broken.length === 0 && links.size > index.length, `${links.size} links work ${broken}`);
const views = [...links].filter((h) => /evolution|browsers/.test(h));
for (const href of views) {
  await page.goto(href);
  await page.waitForSelector('#main .step, #main #status, #main p[role=status]');
  if (await page.locator('.step').count() === 0) broken.push(href);
}
check(broken.length === 0, `${views.length} views draw ${broken}`);

check(errors.length === 0, `no page errors ${errors.join('; ')}`);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
