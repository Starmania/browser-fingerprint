// bun test: the comparison engine in web/compare.js and its table in web/fields.js, on the real
// sessions of e2e/cases.json, testdata/dataset and e2e/fixtures, then on changed copies of them for each rule.
import { test, expect, describe as group } from 'bun:test';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { load, readJson } from '../tools/compare.mjs';
import { read, stability } from '../tools/stability.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// A few captures of the browser-dataset repository. FP_DATASET names a whole checkout to test with.
const DATASET = process.env.FP_DATASET ?? `${ROOT}testdata/dataset`;
const { fpCompare, fpFields } = load();
const { describe, relate, pick, compare, selfCheck } = fpCompare;
const cases = readJson(`${ROOT}e2e/cases.json`);
const index = readJson(`${DATASET}/index.json`);
// A case names a raw session or a capture, which holds one.
const session = (name) => { const x = readJson(`${ROOT}${cases.captures[name].path}`); return x.meta ? x.session : x; };
const capture = (id) => readJson(`${DATASET}/captures/${id}.json`);
const fixture = (path) => readJson(`${ROOT}e2e/fixtures/${path}-session.json`);
const major = (v) => Number(v.split('.')[0]);
const row = (r, id) => r.rows.find((x) => x.id === id);
const differs = (r) => r.rows.filter((x) => x.status === 'differs').map((x) => x.id);

// The meta of a case: what the session shows, and the channel when the case gives one, since client
// hints name Chrome for Testing "chromium".
function withMeta(name) {
  const c = cases.captures[name], s = session(name), meta = describe(s);
  if (c.channel) meta.browser = { ...meta.browser, name: c.browser, channel: c.channel };
  return { meta, session: s };
}

const laptop = session('chrome158-laptop');
const chrome159 = session('chrome159-laptop');
const firefox = session('firefox162-laptop');
const phone = session('chrome159-phone');
// The laptop's Chrome 158 with something changed.
const changed = (f, from = laptop) => { const s = structuredClone(from); f(s); return s; };
const against = (f, from = laptop) => compare(from, changed(f, from));
const setHeader = (r, name, value) => {
  for (const k of ['order', 'headers']) r[k] = r[k].map((h) => (h.startsWith(`${name}: `) ? `${name}: ${value}` : h));
};

group('e2e/cases.json', () => {
  for (const [name, c] of Object.entries(cases.captures)) {
    test(`${name} describes and contradicts nothing`, () => {
      const s = session(name), m = describe(s);
      expect([m.engine.name, m.os.name, m.form, major(m.browser.version), major(m.engine.version)]).toEqual([c.engine, c.os, c.form, c.major, c.engine_major]);
      expect([m.browser.name, m.browser.channel]).toEqual([c.channel === 'testing' ? 'chromium' : c.browser, null]);
      expect(selfCheck(s)).toEqual([]);
    });
  }

  for (const { a, b, kind, differs: count, differs_in: layers = [] } of cases.relations) {
    test(`${a} and ${b}: ${kind}`, () => {
      const x = withMeta(a), y = withMeta(b);
      for (const r of [compare(x, y), compare(y, x)]) {
        expect(r.kind).toBe(kind);
        expect(r.reasons.length > 0).toBe(kind === 'none');
        expect(r.rows.length > 0).toBe(kind !== 'none');
        expect(r.counts.differs).toBe(differs(r).length);
        if (count !== undefined) expect(differs(r)).toHaveLength(count);
        const found = new Set(r.rows.filter((q) => q.status === 'differs').map((q) => q.layer));
        for (const layer of layers) expect(found).toContain(layer);
      }
    });
  }
});

group('real comparisons', () => {
  test('Chrome 158 to 159: the invented brand and the Topics API', () => {
    const r = compare(laptop, chrome159);
    expect(differs(r).sort()).toEqual([
      'headers.identity.sec-ch-ua', 'page.chrome.frame.apis.allowed_features', 'page.chrome.frame.apis.missing',
      'page.chrome.top.apis.allowed_features', 'page.chrome.top.apis.missing', 'page.probes.environment_audit.hash',
      'page.probes.environment_audit.window_properties', 'page.probes.high_entropy_user_agent.brands',
    ]);
    expect(row(r, 'page.chrome.top.apis.missing').why).toBe('only in b: document.browsingTopics');
    expect(row(r, 'headers.identity.user-agent')).toMatchObject({ status: 'same', why: expect.stringContaining('version') });
  });

  test('Chrome and Edge 159: a TLS extension, JPEG XL and the brand', () => {
    const r = compare(chrome159, session('edge159-laptop'));
    expect(row(r, 'tls.extensions')).toMatchObject({ status: 'differs', why: 'only in a: unknown (51764)' });
    expect(row(r, 'headers.navigation').why).toBe('accept: only in a: image/jxl');
    expect(row(r, 'headers.identity.sec-ch-ua').why).toBe('only in a: Google Chrome; only in b: Microsoft Edge');
    expect(row(r, 'headers.script').status).toBe('same');
  });

  test('a driven Chrome is still seen', () => {
    const r = compare(laptop, fixture('2026-12-20-laptop-sway/bun-pw-chrome-headed'));
    expect(r.kind).toBe('noise');
    for (const id of ['page.probes.environment.webdriver', 'page.partition.partitioned', 'page.chrome.top.voices.google', 'headers.worker_fetch']) expect(differs(r)).toContain(id);
    expect(row(r, 'headers.worker_fetch').why).toBe('only in b: sec-fetch-storage-access');
  });

  test('no field contradicts the table, and all have a line', () => {
    const r = stability(read([`${DATASET}/captures`, `${ROOT}e2e/fixtures`]));
    expect(r.pairs).toBeGreaterThan(30);
    expect(r.contradictions).toEqual([]);
    expect(r.unclassified).toEqual([]);
  });

  test('a section a capture lacks is skipped', () => {
    const r = compare(capture('chrome-157-android-20261113-phone'), capture('chrome-157-android-20261114-phone'));
    expect(r.kind).toBe('noise');
    expect(differs(r)).toEqual([]);
    for (const id of ['tls', 'tcp', 'http2.settings']) expect(row(r, id).status).toBe('skipped');
    const old = compare(capture('chrome-158-linux-20261217-laptop-2'), laptop);
    expect(row(old, 'page.gate').status).toBe('skipped');
    expect(row(old, 'page.probes.environment_audit.hash').status).toBe('setup');
    expect(old.caveats.join()).toContain('collector');
  });

  test('every imported capture describes as its meta says, and contradicts nothing', () => {
    // What client hints can't show: Chrome for Testing is "chromium" there, and Vivaldi "chrome".
    const shown = ({ name, channel }) => (channel === 'testing' ? 'chromium' : name === 'vivaldi' ? 'chrome' : name);
    for (const { id } of index) {
      const { meta, session: s } = capture(id), m = describe(s);
      expect([id, m.browser.name, major(m.browser.version), m.engine.name, major(m.engine.version), m.os.name, m.form, m.device])
        .toEqual([id, shown(meta.browser), major(meta.browser.version), meta.engine.name, major(meta.engine.version), meta.os.name, meta.form, meta.device && s.client.engine === 'gecko' ? null : meta.device]);
      expect([id, selfCheck(s)]).toEqual([id, []]);
    }
  });
});

group('relate and pick', () => {
  const meta = (o = {}) => ({ browser: { name: 'chrome', channel: 'stable', version: '159.0.1.2', ...o.browser }, engine: { name: 'chromium', version: '159.0.1.2', ...o.engine }, os: { name: 'linux', version: null, ...o.os }, form: o.form === undefined ? 'desktop' : o.form, captured: o.captured ?? '2026-12-01', partial: o.partial ?? [] });
  const entry = (id, o) => ({ id, meta: meta(o) });
  const testing = { browser: { channel: 'testing' } };

  test('a null the decision needs gives none', () => {
    for (const o of [{ os: { name: null } }, { form: null }, { engine: { name: null } }, { browser: { name: null } }, { browser: { version: null } }]) {
      const r = relate(meta(), meta(o));
      expect(r.kind).toBe('none');
      expect(r.reasons).toHaveLength(1);
    }
  });

  test('another collector is a caveat, and none given is the first', () => {
    const r = against((s) => { s.client.collector = 2; });
    expect(r.caveats).toEqual(['collector: 1 against 2']);
    expect(against(() => {}).caveats).toEqual([]);
  });

  test('channel, full version and system version are caveats', () => {
    const r = relate(meta({ os: { version: '16' } }), meta({ browser: { channel: 'beta', version: '159.0.9.9' }, os: { version: '15' } }));
    expect(r.kind).toBe('noise');
    expect(r.caveats).toEqual(['channel: stable against beta', 'full version: 159.0.1.2 against 159.0.9.9', 'operating system version: 16 against 15']);
    expect(relate(meta(), meta({ browser: { channel: null, version: '159' } })).caveats).toEqual([]);
  });

  test('Chrome for Testing is another browser', () => {
    expect(relate(meta(), meta(testing)).kind).toBe('difference');
    expect(relate(meta(), meta({ browser: { channel: 'testing', version: '158.0' }, engine: { version: '158.0' } })).kind).toBe('none');
    expect(relate(meta(testing), meta(testing)).kind).toBe('noise');
    expect(relate(meta({ browser: { channel: null } }), meta()).kind).toBe('noise');
    expect(relate(meta({ browser: { channel: null } }), meta(testing)).kind).toBe('difference');
  });

  test('pick: noise, then the same channel, then complete, then new; two versions away at most', () => {
    const away = entry('158', { browser: { version: '158.0' }, engine: { version: '158.0' }, captured: '2026-12-30' });
    const beta = entry('beta', { browser: { channel: 'beta' }, captured: '2026-12-29' });
    const partial = entry('partial', { partial: ['tls'], captured: '2026-12-28' });
    const older = entry('older', { captured: '2026-12-02' }), old = entry('old', {});
    const list = [away, beta, partial, old, older];
    const order = [];
    while (list.length) { const p = pick(meta(), list); order.push(`${p.entry.id} ${p.kind}`); list.splice(list.indexOf(p.entry), 1); }
    expect(order).toEqual(['older noise', 'old noise', 'partial noise', 'beta noise', '158 evolution']);
    const v = (n) => entry(n, { browser: { version: `${n}.0` }, engine: { version: `${n}.0` }, captured: `2026-11-${n - 140}` });
    expect(pick(meta(), [v('157'), v('158'), v('161')])).toMatchObject({ entry: { id: '158' }, kind: 'evolution' });
    expect(pick(meta(), [v('157')])).toMatchObject({ entry: { id: '157' }, kind: 'evolution' });
    expect(pick(meta(), [v('156')])).toBeNull();
    const unknown = meta({ browser: { channel: null } });
    expect(pick(unknown, [beta, older]).entry.id).toBe('older');
    expect(pick(unknown, [entry('playwright', { browser: { package: 'playwright' }, captured: '2026-12-30' }), older]).entry.id).toBe('older');
    expect(pick(meta(), [])).toBeNull();
  });

  test('a stable Chrome 159 on Linux gets the stable capture, not Chrome for Testing', () => {
    const visitor = describe(chrome159);
    for (const channel of ['stable', null]) {
      expect(pick({ ...visitor, browser: { ...visitor.browser, channel } }, index)).toMatchObject({ entry: { id: 'chrome-159-linux-20261219-laptop' }, kind: 'noise' });
    }
  });

  test('forced rows still say they are not comparable', () => {
    const r = compare(laptop, firefox, { force: true });
    expect(r.kind).toBe('none');
    expect(r.reasons).not.toEqual([]);
    expect(r.caveats.join()).toContain('not comparable');
    expect(r.counts.differs).toBeGreaterThan(20);
    expect(compare(laptop, firefox)).toMatchObject({ rows: [], counts: { differs: 0 } });
  });
});

group('describe', () => {
  const high = (s) => s.client.probes.high_entropy_user_agent;

  test("Edge has its own version and the engine's", () => {
    const m = describe(session('edge159-laptop'));
    expect([m.browser.version, m.engine.version]).toEqual(['159.0.4402.72', '159.0.8154.113']);
  });

  test('Android and Windows versions come from platformVersion', () => {
    expect(phone.user_agent).toContain('Android 10');
    expect(describe(phone)).toMatchObject({ os: { name: 'android', version: '16.0.0' }, device: '2412DPC0AG', display: 'phone', click: 'touch' });
    const windows = (v) => describe(changed((s) => { high(s).platform = 'Windows'; high(s).high.platformVersion = v; })).os;
    expect([windows('15.0.0'), windows('13.0.0'), windows('10.0.0'), windows('')].map((o) => o.version)).toEqual(['11', '11', '10', null]);
  });

  test('without high entropy values: headers, then the user agent', () => {
    expect(describe(firefox)).toMatchObject({ browser: { name: 'firefox', version: '162' }, engine: { name: 'gecko' }, os: { version: null } });
    const only = (ua, headers = []) => describe({ user_agent: ua, requests: { navigation: { headers } } });
    expect(only(laptop.user_agent, laptop.requests.navigation.headers)).toMatchObject({ browser: { name: 'chrome', version: '158' }, os: { name: 'linux' }, form: 'desktop' });
    const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
    expect(only(`${win} Edg/159.0.0.0`)).toMatchObject({ browser: { name: 'edge' }, os: { name: 'windows', version: null } });
    expect(only(`${win} OPR/142.0.0.0`)).toMatchObject({ browser: { name: 'opera', version: '142' }, engine: { version: '159' } });
    expect(only('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1')).toMatchObject({ browser: { name: 'safari', version: '18.5' }, engine: { name: 'webkit', version: null }, os: { name: 'ios' }, form: 'phone' });
  });

  test('says null rather than guess', () => {
    expect(describe({})).toMatchObject({ browser: { name: null, version: null }, engine: { name: null }, os: { name: null }, form: null, network: null });
    expect(describe(laptop)).toMatchObject({ browser: { channel: null }, machine: null, network: null, launch: null, captured: null });
    expect(describe(changed((s) => { for (const l of [high(s).brands, high(s).high.fullVersionList]) l.find((b) => b.brand === 'Google Chrome').brand = 'Some Browser'; })).browser.name).toBeNull();
    expect(describe(changed((s) => { s.tcpip.tcp_syn.src_ip = '93.184.216.34'; })).network).toBe('internet');
  });
});

group('TLS, HTTP/2 and TCP', () => {
  test('GREASE, extension order, key shares, random and session id say nothing', () => {
    const r = against((s) => {
      s.tls.extensions.reverse();
      s.tls.client_random = s.tls.session_id = '00';
      s.tls.ciphers[0] = 'TLS_GREASE (0x0A0A)';
      const ext = (n) => s.tls.extensions.find((e) => e.name.includes(`(${n})`));
      ext(51).shared_keys = [];
      ext(13).signature_algorithms[0] = '0xa0a';
      ext(10).supported_groups[0] = 'TLS_GREASE (0xfafa)';
    });
    expect(differs(r)).toEqual([]);
    expect(row(r, 'tls.extension_order').status).toBe('noise');
    expect(row(r, 'tls.extension.signature_algorithms').status).toBe('same');
  });

  test('an IP address in the URL is setup', () => {
    const r = against((s) => {
      s.tls.extensions = s.tls.extensions.filter((e) => e.name !== 'server_name (0)');
      s.tls.ja4 = 't13i1516h2_8daaf6152771_cb7bf5808d99';
    });
    expect(differs(r)).toEqual([]);
    expect(row(r, 'tls.server_name').status).toBe('setup');
    expect(row(r, 'tls.ja4').status).toBe('same');
  });

  test('a cipher, an extension, a group, or the order of Firefox, differs', () => {
    expect(differs(against((s) => { s.tls.ciphers.pop(); }))).toEqual(['tls.ciphers']);
    expect(differs(against((s) => { s.tls.extensions = s.tls.extensions.filter((e) => !e.name.includes('(51764)')); }))).toEqual(['tls.extensions']);
    expect(differs(against((s) => { s.tls.extensions.find((e) => e.name.includes('(10)')).supported_groups.pop(); }))).toEqual(['tls.extension.supported_groups']);
    expect(differs(against((s) => { s.tls.extensions.reverse(); }, firefox))).toEqual(['tls.extension_order']);
  });

  test('HTTP/2 settings and pseudo-header order differ, weights are noise', () => {
    expect(differs(against((s) => { s.http2.akamai_fingerprint = '1:65536|15663105|0|m,p,a,s'; }))).toEqual(['http2.settings', 'http2.pseudo_headers']);
    expect(row(against((s) => { s.requests.script.priority.weight = 1; }), 'http2.requests.script.weight').status).toBe('noise');
  });

  test('TCP counts only over a lan or the internet', () => {
    const other = changed((s) => { Object.assign(s.tcpip.tcp_syn, { ttl: 113, option_order: 'mss,nop,wscale,nop,nop,sackOK' }); });
    expect(row(compare(laptop, other), 'tcp.option_order').status).toBe('setup');
    const on = (s, network) => ({ meta: { ...describe(s), network }, session: s });
    expect(differs(compare(on(laptop, 'lan'), on(other, 'internet')))).toEqual(['tcp.initial_ttl', 'tcp.option_order']);
    expect(row(compare(on(laptop, 'lan'), on(other, 'tunnel')), 'tcp.option_order').status).toBe('setup');
    const far = changed((s) => { s.tcpip.tcp_syn.ttl = 49; });
    expect(row(compare(on(laptop, 'lan'), on(far, 'internet')), 'tcp.initial_ttl').status).toBe('same');
  });
});

group('headers', () => {
  test('locale is device, urgency noise, how the page was reached setup', () => {
    const r = against((s) => {
      const nav = s.requests.navigation;
      setHeader(nav, 'accept-language', 'de');
      setHeader(nav, 'sec-fetch-site', 'cross-site');
      nav.order = nav.order.filter((h) => !h.startsWith('sec-fetch-user'));
      nav.order.push('referer: https://elsewhere.example/');
      setHeader(s.requests.script, 'priority', 'u=4');
    });
    expect(differs(r)).toEqual([]);
    const status = Object.fromEntries(r.rows.filter((x) => x.layer === 'headers' && x.status !== 'same').map((x) => [x.id, x.status]));
    expect(status).toEqual({
      'headers.navigation.sec-fetch-site': 'setup', 'headers.navigation.sec-fetch-user': 'setup', 'headers.navigation.referer': 'setup',
      'headers.navigation.accept-language': 'device', 'headers.script.priority': 'noise',
    });
  });

  test('a default urgency leaves the priority header out', () => {
    const r = against((s) => { s.requests.script.order = s.requests.script.order.filter((h) => !h.startsWith('priority')); });
    expect([row(r, 'headers.script').status, row(r, 'headers.script.priority').status]).toEqual(['same', 'noise']);
    expect(differs(against((s) => { setHeader(s.requests.image, 'priority', 'u=3'); }))).toEqual(['headers.image']);
  });

  test('a name, a place or a value differs, one request at a time', () => {
    const why = (f) => { const r = against((s) => f(s.requests.iframe)); expect(differs(r)).toEqual(['headers.iframe']); return row(r, 'headers.iframe').why; };
    expect(why((q) => q.order.push('x-added: 1'))).toBe('only in b: x-added');
    expect(why((q) => q.order.push(q.order.shift()))).toBe('another place: sec-ch-ua');
    expect(why((q) => setHeader(q, 'accept-encoding', 'gzip, br'))).toBe('accept-encoding: only in a: deflate, zstd');
    expect(why((q) => q.order.push('sec-fetch-user: ?1'))).toBe('only in b: sec-fetch-user');
  });

  test('a scrubbed session equals its raw one', () => {
    const scrubbed = JSON.parse(JSON.stringify(laptop).replaceAll(laptop.id, ':sid').replaceAll('localhost:8443', 'fp.example').replaceAll('127.0.0.1:8443', 'fp-check.example'));
    const r = compare(laptop, scrubbed);
    expect(r.rows.filter((x) => x.status !== 'same' && x.layer !== 'tcp')).toEqual([]);
  });

  test("privacy headers are the user's, except Brave's own sec-gpc", () => {
    const [chrome, brave] = ['chrome-159-linux-20261219-laptop', 'brave-159-linux-20261220-laptop']
      .map((id) => readJson(`${DATASET}/captures/${id}.json`));
    const mine = structuredClone(chrome);
    for (const r of Object.values(mine.session.requests)) r.order.splice(3, 0, 'sec-gpc: 1', 'dnt: 1');
    const r = compare(mine, chrome);
    expect(r.counts.differs).toBe(0);
    expect(r.rows.find((x) => x.id === 'headers.navigation.sec-gpc').status).toBe('device');
    const row = compare(chrome, brave).rows.find((x) => x.id === 'headers.navigation');
    expect([row.status, row.why.includes('sec-gpc')]).toEqual(['differs', true]);
  });

  test('an extension adding a global is not the browser, unless both profiles are fresh', () => {
    const wallet = changed((s) => { const a = s.client.probes.environment_audit; a.window_properties += 1; a.hash = '0'; });
    expect(differs(compare(laptop, wallet))).toEqual([]);
    expect(differs(compare(laptop, wallet, { fresh: true }))).toEqual(['page.probes.environment_audit.window_properties', 'page.probes.environment_audit.hash']);
  });

  test('blocked storage and cookies are the user\'s, unless both profiles are fresh', () => {
    const strict = changed((s) => { s.client.probes.storage.local = 'threw SecurityError'; s.client.probes.environment.cookieEnabled = false; });
    setHeader(strict.requests.iframe, 'sec-fetch-storage-access', 'none');
    expect(differs(compare(laptop, strict))).toEqual([]);
    expect(differs(compare(laptop, strict, { fresh: true }))).toHaveLength(3);
  });

  test('navigator.platform names the system on Windows, macOS and iOS', () => {
    const windows = JSON.parse(JSON.stringify(firefox).replaceAll('X11; Linux x86_64', 'Windows NT 10.0; Win64; x64'));
    expect(selfCheck(windows).map((x) => x.id)).toContain('system.platform');
    const real = JSON.parse(JSON.stringify(windows).replaceAll('Linux x86_64', 'Win32'));
    expect(selfCheck(real)).toEqual([]);
    expect(differs(compare(real, windows))).toContain('page.probes.environment.platform');
  });

  test('another WebRTC address than the page is a contradiction, no answer or another IP version is not', () => {
    const ids = (address) => selfCheck(changed((s) => { s.client.second.facts.media.snapshot.stun = { answered_ms: 90, address }; })).map((x) => x.id);
    expect(['different', 'same', 'other family', null].map(ids)).toEqual([['webrtc.address'], [], [], []]);
  });

  test('WebRTC: two visits agree, engines differ, and an unreached port is not a difference', () => {
    const rtc = readJson(`${ROOT}e2e/fixtures/webrtc.json`);
    const visit = (name, codecs) => changed((s) => { s.webrtc = rtc[name]; if (codecs) s.client.second.facts.media.preparation.receiver.calls[1].value.codecs.push(...codecs); });
    const ids = (a, b) => compare(a, b).rows.filter((x) => x.layer === 'webrtc' && x.status === 'differs').map((x) => x.id);
    expect(ids(visit('chromium'), visit('chromium-again'))).toEqual([]);
    expect(ids(visit('chromium'), visit('firefox'))).toEqual(expect.arrayContaining(['webrtc.stun.attributes', 'webrtc.dtls.ja4', 'webrtc.dtls.ciphers']));
    expect(ids(visit('chromium'), visit('webkit'))).toContain('webrtc.dtls.extension.signature_algorithms');
    expect(ids(visit('chromium'), laptop)).toEqual([]);
    expect(ids(visit('chromium', [{ mimeType: 'video/H265', clockRate: 90000 }]), visit('chromium'))).toEqual([]);
    expect(ids(visit('chromium', [{ mimeType: 'video/NEW', clockRate: 90000 }]), visit('chromium'))).toEqual(['webrtc.codecs.video']);
  });

  test('a Mac user agent without the touch measurement may be an iPad', () => {
    const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
    const os = (client) => describe({ user_agent: ua, requests: {}, client }).os.name;
    const touch = (maxTouchPoints) => ({ probes: { environment: { userAgent: ua, maxTouchPoints } } });
    expect([os(undefined), os(touch(0)), os(touch(5))]).toEqual([null, 'macos', 'ios']);
  });

  test('a visit without measurements is partial', () => {
    expect(describe({ ...laptop, client: { collector: 2 } }).partial).toEqual(['probes']);
  });

  test("Firefox's cookie protection setting is the user's: a real visit with it off", () => {
    const off = fixture('firefox-cookies-off'), base = capture('firefox-162-linux-20261220-laptop');
    const r = compare(off, base);
    expect(differs(r)).toEqual([]);
    expect(row(r, 'headers.cors_script.referer').status).toBe('device');
    expect(differs(compare(off, base, { fresh: true })).length).toBeGreaterThan(8);
    // The same moves without the rest of the setting's effects are not explained by it.
    const alone = structuredClone(off);
    alone.client.partition = structuredClone(base.session.client.partition);
    expect(differs(compare(alone, base))).toContain('headers.cors_script');
  });

  test('a click just before the form is sent is not the browser', () => {
    const r = against((s) => { s.requests.form.order.push('sec-fetch-user: ?1'); });
    expect([differs(r), row(r, 'headers.form.sec-fetch-user').status]).toEqual([[], 'setup']);
  });

  test('a request kind only one side has is skipped', () => {
    const r = against((s) => { delete s.requests.websocket; });
    expect([row(r, 'headers.websocket').status, differs(r)]).toEqual(['skipped', []]);
  });
});

group('page fields', () => {
  const probe = (name, f, from) => against((s) => { s.client.probes[name] = f(s.client.probes[name]); }, from);

  test('a field with no line is never highlighted', () => {
    const add = (v) => changed((s) => { s.client.probes.brand_new = { x: v }; });
    expect(row(compare(add(1), add(2)), 'page.probes.brand_new.x')).toMatchObject({ status: 'noise', why: fpFields.UNCLASSIFIED });
    expect(stability([1, 1].map((v, i) => ({ session: add(v), meta: describe(laptop), name: `${i}` }))).unclassified).toEqual(['page.probes.brand_new.x']);
  });

  test('stability reports a highlighted field that varies within a group', () => {
    const other = changed((s) => { s.client.probes.math.cos = 0; });
    const r = stability([laptop, other].map((s, i) => ({ session: s, meta: describe(s), name: `${i}` })));
    expect(r.contradictions.map((x) => x.id)).toEqual(['page.probes.math.cos']);
  });

  test('a failed probe and an absent field are skipped, a null is compared', () => {
    expect(row(probe('math', () => ({ failed: 'Error: timed out' })), 'page.probes.math').status).toBe('skipped');
    expect(row(probe('console', ({ own, ...rest }) => rest), 'page.probes.console.own').status).toBe('skipped');
    expect(row(probe('graphics', (g) => ({ ...g, webgl: null })), 'page.probes.graphics.webgl').status).toBe('device');
    expect(differs(against((s) => { s.client.chrome.top.chrome_object.app = null; }))).toEqual(['page.chrome.top.chrome_object.app']);
  });

  test('a permission: its state is the user\'s, knowing it the browser\'s', () => {
    const set = (name, v) => against((s) => { s.client.chrome.top.permissions.states[name] = v; });
    expect(row(set('notifications', 'denied'), 'page.chrome.top.permissions.states.notifications').status).toBe('setup');
    expect(differs(set('notifications', 'threw TypeError'))).toHaveLength(1);
    expect(differs(set('background-sync', 'denied'))).toEqual([]);
    expect(differs(set('background-sync', 'timed out'))).toHaveLength(1);
    // Between two browsers it is their defaults.
    expect(differs(compare(capture('chrome-159-linux-20261219-laptop'), capture('brave-159-linux-20261220-laptop')))).toContain('page.chrome.top.permissions.states.background-sync');
  });

  test('hardware codecs, script positions and Brave\'s random values are not the browser', () => {
    const codec = (i) => row(probe('media', (m) => ({ ...m, canPlay: m.canPlay.map((v, j) => (i === j ? 'maybe' : v)) })), 'page.probes.media.canPlay').status;
    expect([codec(11), codec(0)]).toEqual(['device', 'differs']);
    const stack = (line) => row(probe('stack', (s) => ({ ...s, first: [s.first[0], line] })), 'page.probes.stack.first').status;
    expect([stack('    at stack (https://fp-check.example/static/probes.js:9:9)'), stack('    at evaluate (pptr:1:1)')]).toEqual(['setup', 'differs']);
    const plugins = (s) => { s.client.chrome.top.plugins.plugins = []; };
    expect(differs(against(plugins))).toEqual(['page.chrome.top.plugins.plugins']);
    expect(differs(against(plugins, capture('brave-159-linux-20261220-laptop').session))).toEqual([]);
  });

  test('every line of the table has a known scope, and every hidden one a reason', () => {
    for (const f of fpFields.TABLE) {
      expect(Object.keys(fpFields.SCOPE_STATUS)).toContain(f.scope);
      if (f.scope !== 'browser') expect([f.path, f.why]).not.toEqual([f.path, '']);
    }
  });
});

group('selfCheck', () => {
  const ids = (f, from = laptop) => selfCheck(changed(f, from)).map((x) => x.id);
  const env = (s) => s.client.probes.environment, worker = (s) => s.client.probes.worker_navigator;

  test('stays silent on every genuine session', () => {
    for (const { name, session: s } of read([`${ROOT}e2e/fixtures`, `${DATASET}/captures`])) expect([name, selfCheck(s)]).toEqual([name, []]);
  });

  test('each contradiction', () => {
    expect(ids((s) => { env(s).userAgent = worker(s).userAgent = env(s).userAgent.replace('158', '157'); })).toEqual(['hints.version', 'headers.user-agent']);
    expect(ids((s) => { s.client.probes.high_entropy_user_agent.platform = 'Windows'; })).toEqual(['hints.platform', 'headers.sec-ch-ua-platform']);
    expect(ids((s) => { s.client.probes.high_entropy_user_agent.mobile = true; })).toEqual(['hints.mobile']);
    expect(ids((s) => { worker(s).userAgent = 'x'; worker(s).timeZone = 'UTC'; })).toEqual(['worker.userAgent', 'worker.timeZone']);
    expect(ids((s) => { setHeader(s.requests.navigation, 'accept-language', 'en-US,en;q=0.9'); })).toEqual(['headers.accept-language']);
    expect(ids((s) => { setHeader(s.requests.navigation, 'sec-ch-ua', '"Chromium";v="158"'); })).toEqual(['headers.sec-ch-ua']);
    expect(ids((s) => { Object.assign(s.client.gate, { claimed: 'webkit', agrees: false }); })).toEqual(['engine.claim']);
    expect(ids((s) => { env(s).webdriver = true; })).toEqual(['automation.webdriver']);
    expect(ids((s) => { s.client.probes.environment_audit.webdriver_descriptor = 'absent'; }, firefox)).toEqual(['automation.webdriver_removed']);
    expect(ids((s) => { s.client.probes.environment_audit.automation = ['cdc_x']; })).toEqual(['automation.globals']);
    expect(ids((s) => { s.client.probes.native_inspection.not_native = ['fetch']; s.client.chrome.frame.permissions.query_native = false; })).toEqual(['native']);
  });

  test('real cases: Selenium, a WebView that says it is Chrome, an empty session', () => {
    expect(selfCheck(fixture('2026-12-20-laptop-sway/py-selenium-chrome-headed')).map((x) => x.id)).toEqual(['automation.webdriver', 'automation.globals']);
    expect(selfCheck(fixture('mihon-webview')).map((x) => x.id)).toEqual(['engine.webview']);
    expect(selfCheck({})).toEqual([]);
  });
});

test('the command line gives the same under node and bun', async () => {
  const run = promisify(execFile);
  const files = ['chrome158-laptop', 'chrome159-laptop'].map((n) => ROOT + cases.captures[n].path);
  const jobs = [['compare.mjs', '--json', ...files], ['compare.mjs', '--json', files[1]], ['compare.mjs', ...files], ['stability.mjs']];
  const out = await Promise.all(jobs.flatMap(([tool, ...args]) => ['node', process.execPath].map((bin) => run(bin, [`${ROOT}tools/${tool}`, ...args], { maxBuffer: 1 << 26 }))));
  for (let i = 0; i < out.length; i += 2) expect(out[i].stdout).toBe(out[i + 1].stdout);
  expect(JSON.parse(out[0].stdout).counts).toEqual(compare(laptop, chrome159).counts);
  expect(JSON.parse(out[2].stdout)).toMatchObject({ kind: 'noise', counts: { differs: 0 } });
}, 30000);
