// bun test lab: the ranking on real runs and on changed copies of their sessions, and the runner's lists.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { page } from './page.mjs';
import { RUNS, analyse, clickText, controlOf, isPlain } from './rank.mjs';

const LAB = import.meta.dir;
const laptop = analyse(join(RUNS, '2026-12-20-laptop-sway'));
const read = (name) => JSON.parse(readFileSync(join(RUNS, '2026-12-20-laptop-sway', `${name}-session.json`), 'utf8'));
const ranked = (name, run = laptop) => run.ranked.find((c) => c.name === name);
const tells = (c) => c.tells.map((t) => t.text);

let dir;
beforeAll(() => { dir = mkdtempSync(join(tmpdir(), 'lab-rank-')); });
afterAll(() => rmSync(dir, { recursive: true }));
// A run made of these sessions.
function runOf(name, sessions) {
  mkdirSync(join(dir, name));
  for (const [client, s] of Object.entries(sessions)) writeFileSync(join(dir, name, `${client}-session.json`), JSON.stringify(s));
  return analyse(join(dir, name));
}

test('a browser launched plainly is a control, never a ranked tool, and has no tell of its own', () => {
  const names = laptop.plain.map((c) => c.name);
  for (const n of ['chrome', 'chrome-beta', 'edge', 'brave', 'opera', 'vivaldi', 'firefox', 'tor', 'mullvad']) expect(names).toContain(n);
  for (const c of [...laptop.ranked, ...laptop.incomparable, ...laptop.unscored]) expect(isPlain(c.name)).toBe(false);
  for (const c of laptop.plain) if (!c.build && !c.name.endsWith('-headless')) expect([c.name, c.tells, c.differences]).toEqual([c.name, [], null]);
});

test('each tool is compared with the browser it drives', () => {
  expect(ranked('bun-pw-chrome-headed').control).toBe('chrome');
  expect(ranked('bun-pw-chromium-new-headless').control).toBe('chromium');
  expect(ranked('bun-puppeteer-cft-headless').control).toBe('cft');
  expect(ranked('py-camoufox-headed').control).toBe('camoufox');
});

test('the number is the count web/compare.js gives, whatever the tells and the vendors say', () => {
  expect(ranked('py-pydoll-headed').differences).toBe(0);
  for (const c of laptop.ranked) expect(c.differences).toBe(c.rows.length);
  const quiet = read('bun-pw-chrome-headed');
  delete quiet.client.vendors;
  delete quiet.client.before_click;
  const c = ranked('bun-pw-chrome-headed', runOf('quiet', { chrome: read('chrome'), 'bun-pw-chrome-headed': quiet }));
  expect(c.differences).toBe(ranked('bun-pw-chrome-headed').differences);
  expect(Object.values(c.vendors)).toEqual([null, null, null]);
});

test('another version than the control is not comparable, and not scored', () => {
  const gecko = laptop.incomparable.find((c) => c.name === 'pyu-undetected-geckodriver-headed');
  expect([gecko.differences, gecko.rows]).toEqual([null, []]);
  expect(gecko.gap).toContain('162');
  const c = runOf('version', { chrome: read('chrome-beta'), 'py-pydoll-headed': read('py-pydoll-headed') });
  expect([c.ranked.length, c.incomparable[0].gap]).toEqual([0, 'the plain launch is chromium 161.0.8219.4, this is 158.0.8127.88']);
  const none = runOf('alone', { 'py-pydoll-headed': read('py-pydoll-headed') });
  expect([none.ranked.length, none.unscored[0].differences]).toEqual([0, null]);
});

test('what the engine leaves uncounted shows as a tell', () => {
  expect(tells(ranked('py-drissionpage-headed'))).toEqual(['permissions changed: notifications denied, push denied']);
  expect(tells(ranked('py-botasaurus-headed'))).toEqual(['the page was already activated before any click']);
  expect(tells(ranked('pyu-selenium-driverless-headed'))).toEqual(['navigation without sec-fetch-user']);
  expect(tells(ranked('py-camoufox-headed'))).toEqual(['says windows on linux']);
  const s = read('py-pydoll-headed');
  delete s.client.before_click;
  s.requests.form.order.push('sec-fetch-user: ?1');
  expect(tells(runOf('activated', { chrome: read('chrome'), 'py-pydoll-headed': s }).ranked[0])).toEqual(['the page was activated though nothing was clicked']);
});

test('a finding the plain launch has too is marked', () => {
  const c = ranked('bun-pw-firefox-headed');
  expect(c.tells.find((t) => t.text === 'navigator.webdriver is true').plain).toBe(true);
  expect(c.vendors.BotRefund[0].plain).toBe(true);
  expect(ranked('bun-pw-chrome-headed').vendors.BotRefund[0].plain).toBe(false);
});

test('a visit without a click says the click was not tested', () => {
  expect(clickText(ranked('py-botasaurus-headed'))).toBe('not tested (no click)');
  expect(clickText(ranked('py-selenium-chrome-headed'))).toBe('shadow_root, held 1 ms, 1 move before it');
});

test('the page shows every client and escapes what a visit sent', () => {
  const s = read('py-pydoll-headed');
  s.client.probes.environment.userAgent = '<script>alert(1)</script>';
  const html = page([laptop, runOf('hostile', { chrome: read('chrome'), 'py-pydoll-headed': s })], { server: 'https://localhost:8443', clickText });
  expect(html).not.toContain('<script');
  expect(html).toContain('&#60;script&#62;alert(1)');
  for (const c of [...laptop.ranked, ...laptop.plain, ...laptop.unscored, ...laptop.incomparable]) expect(html).toContain(`/runs/${laptop.name}/${c.name}"`);
});

test('every target run_all.sh knows has a control, but those with no plain launch', () => {
  const sh = readFileSync(join(LAB, 'runner', 'run_all.sh'), 'utf8');
  const targets = (name) => new RegExp(`^${name}=\\(([^)]*)\\)`, 'm').exec(sh)[1].split(/\s+/).filter(Boolean);
  for (const t of targets('RAW').filter((n) => !n.startsWith('raw:'))) expect([t, isPlain(t)]).toEqual([t, true]);
  const without = [...targets('JS'), ...targets('DOM'), ...targets('PY'), ...targets('PYU')].map((t) => t.replace(':', '-')).filter((t) => !controlOf(t));
  expect([...new Set(without.map((t) => t.replace(/^(bun|node|deno)-/, '')))].sort()).toEqual(['happy-dom', 'jsdom', 'lightpanda-puppeteer', 'pw-webkit-headed', 'pw-webkit-headless']);
});

test('checks.json names files that exist and register themselves', () => {
  const list = JSON.parse(readFileSync(join(LAB, 'vendors', 'checks.json'), 'utf8'));
  for (const f of Object.values(list).flat()) expect([f, existsSync(join(LAB, 'vendors', f))]).toEqual([f, true]);
  for (const f of [...list.page, ...list.frame]) expect(readFileSync(join(LAB, 'vendors', f), 'utf8')).toMatch(/\(self\.fpChecks \?\?= \{\}\)\.\w+ = \{/);
});
