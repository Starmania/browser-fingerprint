#!/usr/bin/env node
// Ranks the automation tools of a run by how far each is from a plain launch of the browser it
// drives, under node or bun:
//
//   rank.mjs [RUN ...]         text; a RUN is a directory run_all.sh wrote, default captures/matrix/*
//   rank.mjs -o page.html      the same as one page, with every difference and both values
//   rank.mjs --json            the data behind both
//   --server URL               the page links each client to URL/runs/<run>/<client>, its full
//                              report on a server started with -captures captures/matrix
//
// The number of differences is what the project's web/compare.js counts as "differs", and nothing
// else. What a driver leaves outside it (tells) and what vendor replicas conclude stand beside it.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { page } from './page.mjs';
import { verdicts } from './vendors.mjs';

const LAB = dirname(fileURLToPath(import.meta.url));
export const RUNS = join(LAB, 'captures', 'matrix');
// The project whose engine this uses. The lab depends on it, never the other way round.
const FP_ROOT = resolve(process.env.FP_ROOT ?? join(LAB, '..'));
const { brief, isMain, load, nameOf, readJson } = await import(pathToFileURL(join(FP_ROOT, 'tools', 'compare.mjs')));
const { compare, describe, selfCheck } = load().fpCompare;

// Browsers launch.py starts by themselves: the controls, never ranked.
const PLAIN = /^(chrome|chrome-beta|cft|chromium|edge|brave|vivaldi|opera|firefox|firefox-deb|firefox-distro|pw-firefox|camoufox|mullvad|tor|android-.*)$/;
// Not what a person runs: what fires on these says nothing about genuine browsers.
const BUILD = { cft: 'a testing build', chromium: 'an unbranded build', 'pw-firefox': "Playwright's patched build", camoufox: 'a patched build' };

// The plain launch of the browser each target drives.
const CONTROL = Object.fromEntries(Object.entries({
  chrome: `chrome-headless pw-chrome-headless pw-chrome-headed patchright-chrome-headed rebrowser-pw-chrome-headed
    puppeteer-chrome-headed puppeteer-stealth-chrome-headed rebrowser-puppeteer-chrome-headed
    puppeteer-real-browser-headed undetected-browser-headed selenium-chrome-headless selenium-chrome-headed
    nodriver-headed zendriver-headed seleniumbase-uc-headed pydoll-headed drissionpage-headed botasaurus-headed
    undetected-chromedriver-headed undetected-playwright-headed selenium-driverless-headed`,
  chromium: 'pw-chromium-headless-shell pw-chromium-new-headless pw-chromium-headed patchright-chromium-headless',
  cft: 'puppeteer-cft-headless puppeteer-cft-shell',
  edge: 'pw-edge-headed',
  'pw-firefox': 'pw-firefox-headless pw-firefox-headed',
  firefox: `firefox-headless puppeteer-firefox-headless puppeteer-firefox-headed selenium-firefox-headless
    selenium-firefox-headed undetected-geckodriver-headed`,
  camoufox: 'camoufox-headless camoufox-headed',
}).flatMap(([control, targets]) => targets.split(/\s+/).map((t) => [t, control])));

const targetOf = (name) => name.replace(/^(bun|node|deno|py|pyu)-/, '');
export const controlOf = (name) => CONTROL[targetOf(name)] ?? null;
export const isPlain = (name) => PLAIN.test(name);

const major = (v) => v?.split('.')[0] ?? null;

// Why two launches can't be scored, or null: another engine, or another version of it. A tool that
// disguises the system or the brand still drives the same browser, so that is not a reason.
function versionGap(a, b) {
  for (const part of ['engine', 'browser']) {
    const x = a[part], y = b[part];
    if (part === 'browser' && x.name !== y.name) continue;
    if (x.name !== y.name) return `${part} ${x.name} against ${y.name}`;
    if (x.version == null || y.version == null) return `${part} version unknown`;
    const short = !x.version.includes('.') || !y.version.includes('.');
    if (short ? major(x.version) !== major(y.version) : x.version !== y.version) return `the plain launch is ${x.name} ${x.version}, this is ${y.version}`;
  }
  return null;
}

const get = (o, path) => path.split('.').reduce((v, k) => v?.[k], o);
const activated = (s) => s.client?.before_click?.focus?.user_activation?.has_been_active === true;
const auto = (s) => s.client?.click?.mode !== 'click';
const formUser = (s) => !!s.requests?.form?.order?.some((h) => h.startsWith('sec-fetch-user'));

// What one session gives away by itself.
function ownTells(s) {
  const out = selfCheck(s).map(({ id, what, values }) => {
    if (id === 'automation.globals') return `${what}: ${brief(values.globals.join(', '), 80)}`;
    if (id === 'native') return `${what}: ${brief(values.functions.join(', '), 80)}`;
    return what;
  });
  if (/Headless/.test(s.user_agent ?? '')) out.push('HeadlessChrome in the user agent');
  if (get(s, 'client.probes.font_enumeration')?.length === 0) out.push('no fonts');
  if (activated(s)) out.push('the page was already activated before any click');
  if (auto(s) && formUser(s)) out.push('the page was activated though nothing was clicked');
  return out;
}

// What a driver changes that web/compare.js rightly leaves uncounted, because a person or a setup
// can change it too. Here only the tool differs, so it is the tool's.
function tellsAgainst(rows, metaA, metaB) {
  const out = [];
  const changed = rows.filter((r) => r.status === 'setup' || r.status === 'device');
  if (metaA.os.name !== metaB.os.name) out.push(`says ${metaB.os.name} on ${metaA.os.name}`);
  const states = new Set(changed.flatMap((r) => {
    const m = /^page\.chrome\.\w+\.permissions\.states\.(.+)$/.exec(r.id);
    return m ? [`${m[1]} ${r.b}`] : [];
  }));
  if (states.size) out.push(`permissions changed: ${[...states].join(', ')}`);
  for (const r of changed) {
    const m = /^headers\.navigation\.(sec-fetch-\w+|referer|cache-control|pragma)$/.exec(r.id);
    if (m) out.push(r.b === null ? `navigation without ${m[1]}` : `navigation with ${r.b}`);
  }
  const language = changed.find((r) => r.id === 'page.probes.environment.languages') ?? changed.find((r) => r.id === 'headers.navigation.accept-language');
  if (language) out.push(`another language: ${brief(language.b, 40)} for ${brief(language.a, 40)}`);
  return out;
}

const facts = (s) => {
  const p = s.client?.probes ?? {}, env = p.environment ?? {};
  return {
    'user agent': env.userAgent ?? s.user_agent ?? null, screen: env.screen ?? null, window: env.window ?? null,
    WebGL: p.graphics?.webgl?.renderer ?? null, fonts: p.font_enumeration?.length ?? null,
    'time zone': p.intl?.time_zone ?? null, languages: env.languages ?? null, JA4: s.tls?.ja4 ?? null,
  };
};

// Each finding, marked when the plain launch has it too: then it is not the tool's doing.
const mark = (found, plain) => found.map((text) => ({ text, plain: plain.includes(text) }));
// A vendor's verdict without its numbers and reasons: BOT is BOT, whichever votes gave it.
const shape = (t) => t.replace(/[\d.]+/g, '#').replace(/^(BOT|tamper axis #):.*/, '$1');

function client(name, session, control) {
  const meta = describe(session);
  const c = session.client?.click;
  const out = {
    name, control: control?.name ?? null, browser: nameOf(meta), differences: null, compared: null, gap: null, rows: [], uncounted: [], notes: [],
    tells: mark(ownTells(session), control ? ownTells(control.session) : []),
    vendors: verdicts(session), facts: facts(session),
    click: c?.mode === 'click' ? { via: c.via, held_ms: c.held_ms, at: c.at, moves: c.moves_before } : null,
  };
  const plain = control ? verdicts(control.session) : {};
  for (const [v, found] of Object.entries(out.vendors)) {
    out.vendors[v] = found?.map((text) => ({ text, plain: (plain[v] ?? []).some((t) => shape(t) === shape(text)) })) ?? null;
  }
  if (!control) return out;
  const metaA = describe(control.session);
  out.gap = versionGap(metaA, meta);
  if (out.gap) return out;
  const { rows, counts } = compare(control.session, session, { force: true, extensions: false });
  out.differences = counts.differs;
  out.compared = rows.length - counts.skipped;
  const cut = ({ id, why, a, b }) => ({ id, why: brief(why, 300), a: brief(a), b: brief(b) });
  out.rows = rows.filter((r) => r.status === 'differs').map(cut);
  out.uncounted = rows.filter((r) => r.status === 'device').map((r) => r.id);
  out.tells.push(...mark(tellsAgainst(rows, metaA, meta), []));
  if (BUILD[control.name] && out.rows.some((r) => r.id.startsWith('tls.')) && metaA.engine.name === 'chromium') {
    out.notes.push("The TLS rows come from Chromium's field-trial testing config, which an unbranded build applies when launched plainly and the tool turns off.");
  }
  return out;
}

function readLog(dir) {
  const how = {}, failed = {};
  const path = join(dir, 'run.log');
  for (const line of existsSync(path) ? readFileSync(path, 'utf8').split('\n') : []) {
    const ok = /^OK\s+(\S+)\s+[0-9a-f]{32}(?:\s+click=(.*))?/.exec(line);
    const no = /^FAIL\s+(\S+?):\s*(.*)/.exec(line);
    if (ok) { if (ok[2]) how[ok[1]] = ok[2].trim(); delete failed[ok[1]]; }
    if (no) failed[no[1]] = brief(no[2].trim(), 160);
  }
  return { how, failed };
}

export function analyse(dir) {
  const name = basename(resolve(dir));
  const about = join(dirname(resolve(dir)), 'runs.json');
  const info = (existsSync(about) && readJson(about)[name]) || {};
  const files = readdirSync(dir).filter((f) => f.endsWith('-session.json')).sort();
  const sessions = new Map(files.map((f) => [f.slice(0, -'-session.json'.length), readJson(join(dir, f))]));
  const { how, failed } = readLog(dir);
  const run = { name, ...info, ranked: [], incomparable: [], unscored: [], plain: [], failed };
  for (const [n, session] of sessions) {
    // The headed launch, or for a headless tool in a run without one, the headless launch.
    const headed = controlOf(n);
    const wanted = [headed, /headless/.test(targetOf(n)) && `${headed}-headless`].find((w) => w && w !== n && sessions.has(w));
    const control = wanted ? { name: wanted, session: sessions.get(wanted) } : null;
    const c = client(n, session, control);
    if (c.click) c.click.how = how[n] ?? null;
    if (/xvfb/i.test(info.display ?? '') && c.vendors['epsilonscan.to']?.some((v) => v.text === 'visible but not focused')) {
      c.notes.push('Xvfb leaves the windows some drivers open unfocused, so "not focused" is no evidence here.');
    }
    if (isPlain(n) || isPlain(targetOf(n).replace(/-headless$/, '')) && !/^(bun|node|deno|py|pyu)-/.test(n)) run.plain.push({ ...c, build: BUILD[n] ?? null });
    else if (!control) run.unscored.push(c);
    else (c.gap ? run.incomparable : run.ranked).push(c);
  }
  const own = (c) => c.tells.filter((t) => !t.plain).length;
  run.ranked.sort((a, b) => a.differences - b.differences || own(a) - own(b) || a.name.localeCompare(b.name));
  return run;
}

const words = (list) => (list === null ? 'not run' : list.map((x) => x.text + (x.plain ? ' [also launched plainly]' : '')).join('; ') || 'none');

function text(run) {
  const out = [`${run.name}${run.machine ? `: ${run.machine}, ${run.display}` : ''}`];
  const fired = (c) => Object.entries(c.vendors).map(([v, found]) => `${v}: ${found === null ? 'not run' : found.length ? brief(words(found), 70) : 'nothing'}`).join(' | ');
  const show = (c, head) => out.push(`${head}  ${c.name}`, `      tells: ${brief(words(c.tells), 200)}`, `      vendors: ${fired(c)}`, `      click: ${clickText(c)}`, ...c.notes.map((n) => `      note: ${n}`));
  if (run.ranked.length) out.push('', 'Fields that differ from a plain launch of the browser the tool drives:');
  for (const c of run.ranked) show(c, String(c.differences).padStart(4));
  if (run.incomparable.length) out.push('', 'Not comparable, so not scored:');
  for (const c of run.incomparable) show(c, `   - (${c.gap})`);
  if (run.unscored.length) out.push('', 'No plain launch of their browser in this run, so not scored:');
  for (const c of run.unscored) show(c, '   -');
  if (run.plain.length) out.push('', 'Browsers launched plainly, the controls:');
  for (const c of run.plain) out.push(`      ${c.name}: ${c.browser}${c.build ? `, ${c.build}` : ''}${c.differences === null ? '' : `; ${c.differences} fields differ from its headed launch`}; ${fired(c)}`);
  const failed = Object.entries(run.failed);
  if (failed.length) out.push('', 'Sent nothing:', ...failed.map(([n, why]) => `      ${n}: ${why || 'no reason logged'}`));
  return out.join('\n');
}

export function clickText(c) {
  if (!c.click) return 'not tested (?auto)';
  const { how, via, held_ms: held, moves } = c.click;
  return `${how ?? via}${held == null ? '' : `, held ${held} ms`}, ${moves} move${moves === 1 ? '' : 's'} before it`;
}

function main() {
  const { values: opt, positionals } = parseArgs({
    allowPositionals: true,
    options: { output: { type: 'string', short: 'o' }, json: { type: 'boolean' }, server: { type: 'string' } },
  });
  const dirs = positionals.length ? positionals
    : readdirSync(RUNS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(RUNS, e.name)).sort().reverse();
  const runs = dirs.map(analyse);
  if (opt.output) {
    writeFileSync(opt.output, page(runs, { server: opt.server?.replace(/\/$/, ''), clickText }));
    console.log(`${opt.output}: ${runs.length} run${runs.length === 1 ? '' : 's'}`);
  } else console.log(opt.json ? JSON.stringify(runs, null, 2) : runs.map(text).join('\n\n\n'));
}

if (isMain(import.meta.url)) {
  try { main(); } catch (e) {
    console.error(`rank.mjs: ${e.message}`);
    process.exitCode = 2;
  }
}
