// bun test: what the pages say and list (web/reference.js), on the real dataset.
import { test, expect, describe as group } from 'bun:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load, readJson } from '../tools/compare.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// A few captures of the browser-dataset repository. FP_DATASET names a whole checkout to test with.
const DATASET = process.env.FP_DATASET ?? `${ROOT}testdata/dataset`;
const self = load();
new Function('self', readFileSync(`${ROOT}web/reference.js`, 'utf8'))(self);
const { fpCompare: C, fpReference: R } = self;
const index = readJson(`${DATASET}/index.json`);
const capture = (id) => readJson(`${DATASET}/captures/${id}.json`);
const chrome158 = capture('chrome-158-linux-20261220-winfo');
const storage = (limit = Infinity) => {
  const m = new Map();
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k),
    setItem: (k, v) => { if (v.length > limit) throw new Error('quota'); m.set(k, v); } };
};

group('choosing a reference', () => {
  const visit = C.describe(chrome158.session);
  const explained = (meta) => {
    const p = C.pick(meta, index);
    return R.explain(meta, p?.entry.meta, p?.kind, [], false);
  };

  test('says the same version, the nearest one, or that there is none', () => {
    expect(explained(visit)).toBe('Same browser and version.');
    const edge = { ...visit, browser: { name: 'edge', channel: null, version: '160.0.1.2' }, engine: { name: 'chromium', version: '160.0.1.2' } };
    expect(explained(edge)).toBe('Nearest version: 160 against 159. Differences can come from the version.');
    const firefox = { ...visit, browser: { name: 'firefox', channel: null, version: '150' }, engine: { name: 'gecko', version: '150' }, os: { name: 'windows', version: null } };
    expect(explained(firefox)).toBe('No comparable capture of Firefox 150 on Windows.');
  });

  test('a choice that is not comparable says so', () => {
    const { meta } = capture('chrome-159-android-20261220-phone');
    const { kind, reasons } = C.relate(visit, meta);
    expect(R.explain(visit, meta, kind, reasons, true)).toStartWith('Not comparable (operating system: linux against android; form: desktop against phone).');
  });

  test('the chooser lists every capture once, the comparable ones first', () => {
    const groups = R.choices(visit, index);
    expect(groups.map((g) => g.name)).toEqual(['Same version', 'Other versions', 'Other browsers, same engine', 'Not comparable']);
    expect(groups.flatMap((g) => g.entries.map((e) => e.id)).sort()).toEqual(index.map((e) => e.id).sort());
  });
});

group('custom references', () => {
  const read = (v) => R.read(typeof v === 'string' ? v : JSON.stringify(v), 'x.json');

  test('every capture of the dataset loads as it is, partial ones with a warning at most', () => {
    for (const { id, meta } of index) {
      const r = read(capture(id));
      expect(r.capture.meta).toEqual(meta);
      expect(r.warnings.filter((w) => !w.startsWith('It has no'))).toEqual([]);
    }
  });

  test('a saved session is described by itself', () => {
    const r = read(chrome158.session);
    expect(r.warnings).toEqual([]);
    expect(R.titleOf(r.capture.meta)).toBe('Chrome 158 on Linux');
    expect(C.compare(r.capture, chrome158).counts.differs).toBe(0);
  });

  test('other files are refused with a reason', () => {
    for (const [file, reason] of [['', /Not a JSON/], ['<html>', /Not a JSON/], ['null', /no requests/], ['[1]', /no requests/], ['"x"', /no requests/], [{ id: 1 }, /no requests/],
      [{ requests: [] }, /no requests/], [{ requests: {} }, /nothing in it/], [{ meta: {}, session: { requests: 3 } }, /no requests/], [{ transport: {} }, /old profile/],
      [{ requests: { navigation: { order: [] } }, client: { probes: { high_entropy_user_agent: { brands: [null] } } } }, /malformed/]]) {
      expect(() => read(file)).toThrow(reason);
    }
    expect(() => R.read(' '.repeat((16 << 20) + 1))).toThrow(/Too large/);
  });

  test('odd files load with a warning', () => {
    const odd = (f) => { const c = structuredClone(chrome158); f(c); return read(c).warnings.join(' '); };
    expect(odd((c) => { c.session.client.probes.environment.webdriver = true; })).toContain('driven by a script');
    expect(odd((c) => { delete c.meta.browser; })).toContain('read from the session');
    expect(() => odd((c) => { c.format = 9; })).toThrow('only format 1');
    const dropped = structuredClone(chrome158); dropped.session.tls = 'x';
    expect(read(dropped).capture.meta.partial).toContain('tls');
    expect(odd((c) => { c.session.tls = 'x'; })).toContain('malformed: tls. It has no TLS');
    expect(odd((c) => { c.session.requests.image = { order: 3 }; })).toContain('request image');
    expect(odd((c) => { c.meta.browser.name = {}; })).toContain('browser is unknown');
  });

  test('are saved, listed newest first and removed', () => {
    const s = storage(), store = R.saved(s);
    s.setItem('other', 'not ours');
    s.setItem('fp-reference:broken', '{');
    const now = new Date('2026-12-22T10:00:00Z');
    const visit = { format: 1, meta: C.describe(chrome158.session), session: chrome158.session };
    const first = store.save(visit, now), second = store.save(visit, now);
    expect(store.list().map((x) => x.key)).toEqual([second, first]);
    expect(store.list()[0].capture.meta.captured).toMatch(/^2026-12-2\d$/);
    store.remove(first);
    expect(store.list().map((x) => x.key)).toEqual([second]);
    expect(s.getItem('other')).toBe('not ours');
    expect(() => R.saved(storage(10)).save(visit)).toThrow(/full or blocked/);
  });
});

group('the dataset views', () => {
  test('evolutions take the fullest capture of each version, and leave Chrome for Testing out', () => {
    expect(R.versions(index, 'chrome', 'linux', 'desktop').map((e) => e.id)).toEqual(['chrome-156-linux-20261031-laptop', 'chrome-158-linux-20261220-laptop',
      'chrome-159-linux-20261219-laptop', 'chrome-161-linux-20261220-laptop']);
    expect(R.versions(index, 'chrome', 'windows', 'desktop')).toEqual([]);
  });

  test('every step and every sibling is comparable', () => {
    const { evolutions, engines } = R.views(index);
    expect(evolutions.length).toBeGreaterThan(2);
    expect(engines.length).toBeGreaterThan(0);
    for (const { entries } of evolutions) entries.slice(1).forEach((e, i) => expect(C.relate(entries[i].meta, e.meta).kind).toBe('evolution'));
    for (const { entries } of engines) for (const e of entries.slice(1)) expect(C.relate(entries[0].meta, e.meta).kind).toBe('difference');
  });

  test('a moved header says from where to where, with the lines around it', () => {
    const base = capture('firefox-162-linux-20261220-laptop'), mine = structuredClone(base);
    for (const kind of ['challenge_post', 'orchestrator_post']) {
      const o = mine.session.requests[kind].order, [referer] = o.splice(o.findIndex((h) => h.startsWith('referer')), 1);
      o.splice(4, 0, referer);
    }
    const rows = R.mergeRows(C.compare(mine, base).rows).filter((x) => x.status === 'differs');
    expect(rows.map(R.rowName)).toEqual(['challenge post and 1 more']);
    expect(R.headerChanges(rows[0])).toEqual(['referer moved: 5th against 10th']);
    const hunks = R.headerHunks(rows[0]);
    expect(hunks.filter((x) => x.hot).map((x) => [x.mine ?? null, x.theirs ?? null])).toEqual([['referer', null], [null, 'referer']]);
    expect(hunks.reduce((n, x) => n + (x.skipped ?? 1), 0)).toBe(R.headerHunks(rows[0], Infinity).length);
  });

  test('what is not highlighted is grouped by topic, and one setting is one line', () => {
    const off = JSON.parse(readFileSync(new URL('./fixtures/firefox-cookies-off-session.json', import.meta.url), 'utf8'));
    for (const r of Object.values(off.requests)) r.order.push('sec-gpc: 1');
    const rows = R.mergeRows(C.compare(off, capture('firefox-162-linux-20261220-laptop')).rows).filter((x) => x.status === 'device');
    const privacy = R.byTopic(rows).find((g) => g.name === 'Privacy settings').rows;
    expect(privacy.map(R.rowName).sort()).toEqual(['Storage partitioned in cross-site frames', 'referer', 'sec-fetch-storage-access', 'sec-gpc']);
    expect(privacy.find((x) => x.header === 'sec-gpc').requests).toHaveLength(14);
    expect(privacy.find((x) => x.header === 'referer')).toMatchObject({ a: 'after accept-encoding', b: 'after origin' });
  });

  test('every row that is not highlighted has a topic', () => {
    const other = new Set();
    const all = index.map((e) => capture(e.id));
    for (const [i, x] of all.entries()) for (const y of all.slice(i + 1)) {
      const rows = R.mergeRows(C.compare(x, y, { force: true }).rows).filter((r) => ['device', 'noise', 'setup'].includes(r.status));
      for (const r of R.byTopic(rows).find((g) => g.name === 'Other')?.rows ?? []) other.add(`${r.id}: ${r.why}`);
    }
    expect([...other]).toEqual([]);
  }, 30000);

  test('only the headers a difference is about are marked', () => {
    const [chrome, edge] = ['chrome-159-linux-20261219-laptop', 'edge-159-linux-20261220-laptop'].map(capture);
    const row = R.mergeRows(C.compare(chrome, edge).rows).find((x) => x.id === 'headers.form');
    expect(R.headerChanges(row)).toEqual(['accept has another value']);
    expect(R.headerHunks(row, Infinity).filter((x) => x.hot)).toHaveLength(1);
  });

  test('the same difference in the page and the frame is one line', () => {
    const r = C.compare(capture('chrome-158-linux-20261220-laptop'), capture('chrome-159-linux-20261219-laptop'));
    const rows = R.mergeRows(r.rows).filter((x) => x.status === 'differs');
    expect(rows.length).toBe(r.counts.differs - 1);
    expect(rows.map(R.rowName)).toContain('apis · missing (page and frame)');
    expect(R.byLayer(rows).map((g) => g.name)).toEqual(['Headers', 'JavaScript']);
  });
});

test('the command quotes what a shell would read', () => {
  expect(R.addCommand('https://localhost:8443/report/ab', { machine: "x'; rm -rf ~", channel: '' })).toBe("python3 dataset.py add https://localhost:8443/report/ab --machine 'x'\\''; rm -rf ~'");
  expect(['localhost', 'fp-check.localhost', '127.0.0.1', '[::1]', 'localhost.example', '10.0.0.1'].map(R.isLoopback)).toEqual([true, true, true, true, false, false]);
});
