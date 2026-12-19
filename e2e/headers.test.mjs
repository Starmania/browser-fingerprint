// bun test: the header comparer in web/headers.js, on orders seen from real captures.
import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';

const self = {};
new Function('self', readFileSync(new URL('../web/headers.js', import.meta.url), 'utf8'))(self);
const { compareHeaders } = self;

const nav = ['sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform', 'upgrade-insecure-requests: 1', 'user-agent',
  'accept: text/html', 'sec-fetch-site: none', 'sec-fetch-mode: navigate', 'sec-fetch-user: ?1', 'sec-fetch-dest: document',
  'accept-encoding: gzip, deflate, br, zstd', 'accept-language: fr-FR,fr;q=0.9', 'priority: u=0, i'];

test('identical orders are the same', () => {
  const r = compareHeaders(nav, nav);
  expect(r.status).toBe('same');
  expect(r.rows.every((x) => x.mark === 'same')).toBe(true);
});

test('do not track and a missing sec-fetch-user are a different header set', () => {
  const mine = nav.filter((h) => h !== 'sec-fetch-user: ?1');
  mine.splice(3, 0, 'dnt: 1');
  const r = compareHeaders(mine, nav);
  expect(r.status).toBe('set');
  expect(r.extra).toEqual(['dnt']);
  expect(r.missing).toEqual(['sec-fetch-user']);
  expect(r.moved).toEqual([]);
  expect(r.rows.find((x) => x.mine === 'dnt: 1').mark).toBe('extra');
  expect(r.rows.find((x) => x.theirs === 'sec-fetch-user: ?1').mark).toBe('missing');
});

test('one misplaced header is one move, not a shifted list', () => {
  const mine = [...nav];
  const [ua] = mine.splice(4, 1);
  mine.unshift(ua);
  const r = compareHeaders(mine, nav);
  expect(r.status).toBe('order');
  expect(r.moved).toEqual(['user-agent']);
});

test('locale and priority urgency are notes, other values are differences', () => {
  const swap = (from, to) => nav.map((h) => (h === from ? to : h));
  expect(compareHeaders(swap('accept-language: fr-FR,fr;q=0.9', 'accept-language: en-US,en;q=0.9'), nav).status).toBe('note');
  expect(compareHeaders(swap('priority: u=0, i', 'priority: u=1, i'), nav).status).toBe('note');
  const r = compareHeaders(swap('accept: text/html', 'accept: */*'), nav);
  expect(r.status).toBe('value');
  expect(r.values).toEqual([{ name: 'accept', mine: '*/*', theirs: 'text/html', note: null }]);
});

test('headers set by the page are checked for presence, not position', () => {
  // The same Chrome put its script-set headers in different places on two runs.
  const runA = ['content-length', 'sec-ch-ua-platform', 'x-fp-attempt: 0', 'user-agent', 'content-type: text/plain', 'x-fp-token', 'accept: */*'];
  const runB = ['content-length', 'sec-ch-ua-platform', 'user-agent', 'content-type: text/plain', 'x-fp-token', 'x-fp-attempt: 0', 'accept: */*'];
  const r = compareHeaders(runA, runB);
  expect(r.status).toBe('same');
  expect(r.rows.some((x) => x.mark === 'page')).toBe(true);
  expect(compareHeaders(runA.filter((h) => h !== 'x-fp-token'), runB).missing).toEqual(['x-fp-token']);
});

test('a request the baseline does not have', () => {
  const r = compareHeaders(nav, undefined);
  expect(r.status).toBe('set');
  expect(r.extra.length).toBe(nav.length);
});
