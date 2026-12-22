// Drives real browsers through the service and checks the result.
//   bun e2e/run.mjs [--compare-peet] [--out dir]
// Expects the server on https://localhost:8443. Exits non-zero on any failure.
import { chromium, firefox, webkit } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'https://localhost:8443';
const comparePeet = process.argv.includes('--compare-peet');
const outAt = process.argv.indexOf('--out');
const out = outAt > 0 ? process.argv[outAt + 1] : null;
const KINDS = ['navigation', 'iframe', 'script', 'cors_script', 'script_redirect', 'orchestrator', 'page_image', 'orchestrator_post', 'challenge_post', 'image', 'worker_fetch', 'worker_fetch_without_credentials', 'form', 'websocket'];
const FAMILIES = Object.keys(JSON.parse(fs.readFileSync(new URL('../dataset/captures/chrome-159-linux-20261219-laptop.json', import.meta.url))).session.client.probes);
let failures = 0;
const skipped = [];
const check = (ok, what) => { if (!ok) { failures++; console.log(`  FAIL ${what}`); } else console.log(`  ok   ${what}`); };

const browsers = { chromium, firefox, webkit };
for (const [name, type] of Object.entries(browsers)) {
  console.log(`\n== ${name}`);
  let b;
  // CHROMIUM=/snap/bin/chromium runs a system Chromium instead of Playwright's download.
  const executablePath = name === 'chromium' ? process.env.CHROMIUM : undefined;
  try { b = await type.launch(executablePath ? { executablePath } : {}); } catch (e) { skipped.push(name); console.log(`  SKIP could not launch: ${String(e).split('\n')[0]}`); continue; }
  const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}/`);
  await p.waitForURL('**/report/*', { timeout: 60000 });
  await p.waitForSelector('#add-body > *');
  const sid = p.url().split('/').pop();
  const s = await (await ctx.request.get(`${BASE}/api/session/${sid}`)).json();
  const prof = await (await ctx.request.get(`${BASE}/api/profile/${sid}`)).json();
  console.log(`  ${b.version()} ${s.http_version} ${s.tls?.ja4} ${s.http2?.akamai_fingerprint} ${s.tcpip?.p0f}`);
  check(errors.length === 0, `no page errors ${errors.join('; ')}`);
  for (const k of KINDS) check(s.requests[k]?.order?.length > 0, `captured ${k} (${s.requests[k]?.http_version})`);
  const r = s.requests;
  const hdr = (k, n) => r[k]?.headers.find((h) => h.toLowerCase().startsWith(n + ':'))?.split(': ')[1];
  {
    check(hdr('navigation', 'sec-fetch-site') === 'none', 'navigation has sec-fetch-site: none');
    check(hdr('iframe', 'sec-fetch-dest') === 'iframe' && hdr('iframe', 'sec-fetch-site') === 'cross-site', 'iframe is cross-site');
    // A second site with a name sends SNI, as in production. An IP address sends none.
    const byName = !/^[\d.]+(:|$)|^\[/.test(r.iframe?.host ?? '');
    check(r.iframe?.ja4?.startsWith(byName ? 't13d' : 't13i'), `iframe JA4 to ${r.iframe?.host}: ${r.iframe?.ja4}`);
    check(r.iframe?.conn !== r.navigation?.conn, 'the second site has a connection of its own');
    check(hdr('script', 'sec-fetch-site') === 'cross-site' && hdr('script', 'sec-fetch-mode') === 'no-cors', 'script is cross-site no-cors');
    check(hdr('cors_script', 'sec-fetch-mode') === 'cors' && !!hdr('cors_script', 'origin'), 'cors_script is cors with origin');
    check(hdr('orchestrator', 'sec-fetch-site') === 'same-origin', 'orchestrator is same-origin');
    check(hdr('challenge_post', 'sec-fetch-site') === 'same-origin' && hdr('challenge_post', 'content-type') === 'text/plain;charset=UTF-8', 'challenge_post is text/plain');
    check(hdr('form', 'sec-fetch-dest') === 'document' && hdr('form', 'content-type') === 'application/x-www-form-urlencoded', 'form is a document POST');
    check(hdr('websocket', 'upgrade') === 'websocket' && r.websocket.http_version.startsWith('HTTP/1.1'), 'websocket is HTTP/1.1');
    check(/max-age=0/.test(hdr('worker_fetch', 'cache-control') || ''), 'worker_fetch: no-cache becomes max-age=0');
    check(hdr('worker_fetch_without_credentials', 'pragma') === 'no-cache', 'worker_fetch_without_credentials: no-store sends pragma');
  }
  const c = s.client;
  for (const section of ['engine', 'browser', 'interaction', 'resource_timing', 'second', 'probes', 'click']) check(c[section] != null, `client section ${section}`);
  check(Number.isInteger(c.collector), `collector version ${c.collector}`);
  const removed = ['timeline', 'challenge_page_timeline', 'intervals', 'orchestrator'].filter((k) => k in c)
    .concat(['durations', 'startup_ms', 'pending_ms'].filter((k) => k in c.second), ['proof_worker', 'benchmark_worker'].filter((k) => k in c.second.facts));
  check(removed.length === 0, `no widget timings ${removed}`);
  // The engine gate (web/engine.js): every engine runs the shared checks, only Chromium the Chrome ones.
  const engine = { chromium: 'chromium', firefox: 'gecko', webkit: 'webkit' }[name];
  check(c.engine === engine && c.gate?.engine === engine && c.gate?.agrees === true, `engine ${c.engine}, gate ${JSON.stringify(c.gate)}`);
  check(typeof c.partition === 'object' && c.partition != null, 'all engines: partition');
  // Extra checks run only when the server was started with -checks; lab/ tests what they hold.
  const extra = (await (await ctx.request.get(`${BASE}/`)).text()).includes(' data-checks=');
  check(extra ? Object.values(c.vendors ?? {}).filter((v) => v != null).length > 0 : !('vendors' in c), `extra checks ${extra ? 'on' : 'off'}: ${Object.keys(c.vendors ?? {})}`);
  for (const ctx of ['top', 'frame']) {
    const ch = c.chrome?.[ctx];
    check(engine === 'chromium' ? ch?.permissions != null && !ch.skipped : ch?.skipped === 'not chromium', `chrome checks (${ctx}) ${engine === 'chromium' ? 'ran' : 'skipped'}: ${JSON.stringify(ch)?.slice(0, 80)}`);
    if (engine === 'chromium' || ctx === 'top') check(ch?.voices === 'unavailable' || ch?.voices?.timed_out === !ch.voices.count, `voices (${ctx}) ${JSON.stringify(ch?.voices)?.slice(0, 80)}`);
  }
  const missing = FAMILIES.filter((f) => !(f in (c.probes || {})));
  check(missing.length === 0, `all ${FAMILIES.length} check families present ${missing}`);
  const failed = Object.entries(c.probes || {}).filter(([, v]) => v?.failed);
  check(failed.length === 0, `no failed checks ${JSON.stringify(failed)}`);
  check(c.second?.facts?.navigator?.hardwareConcurrency > 0 && c.second.facts.worker_fetch_rejected === false && c.second.image != null, 'worker facts and image kept');
  check(c.interaction?.width === 300 && c.interaction?.height === 65, `widget viewport is 300x65: ${c.interaction?.width}x${c.interaction?.height}`);
  check(c.second?.facts?.media?.preparation?.type_support?.length === 18, 'media type_support has 18 entries');
  check(prof.transport?.requests?.headers?.navigation?.length > 0 && prof.second?.facts != null, 'profile JSON assembled');
  const rt = c.resource_timing;
  check(typeof rt?.navigation?.load_ms === 'number' && typeof rt?.request_lead_ms === 'number', `resource_timing load_ms ${rt?.navigation?.load_ms}, request_lead_ms ${rt?.request_lead_ms}`);
  check(c.click?.mode === 'auto', `passive run records no click: ${JSON.stringify(c.click)}`);
  check(!('before_click' in c) && !('after_click' in c), 'passive run has no before and after click checks');
  check(!(await p.locator('#click-diff').isVisible()), 'report hides the before and after section');
  const state = await p.locator('#compare').getAttribute('data-state');
  check(['match', 'differs', 'none'].includes(state), `report: ${await p.locator('#title').innerText()}: ${await p.locator('#result').innerText()}. ${await p.locator('#reason').innerText()}`);
  {
    // Scripts still open ?auto: the same visit as with no query, even beside ?click.
    const q = await ctx.newPage();
    await q.goto(`${BASE}/?auto&click`);
    await q.waitForURL('**/report/*', { timeout: 60000 });
    const as = await (await ctx.request.get(`${BASE}/api/session/${q.url().split('/').pop()}`)).json();
    check(as.client.click?.mode === 'auto' && Object.keys(as.client).sort().join() === Object.keys(c).sort().join(), '?auto is the default visit');
    await q.close();
  }

  // With ?click, only a trusted click on the widget's checkbox sends the results. The checkbox is
  // in a closed shadow root, which Playwright's locators can't enter, so it clicks by position.
  {
    const q = await ctx.newPage();
    await q.goto(`${BASE}/?click`);
    const widget = q.frameLocator('iframe[title="Browser checks"]');
    await q.waitForFunction(() => /Tick/.test(document.getElementById('status')?.textContent || ''), null, { timeout: 60000 });
    const reachable = await widget.locator('#check').count();
    check(reachable === 0, `a locator can't reach the checkbox in its closed shadow root (found ${reachable})`);
    const frame = await q.locator('iframe[title="Browser checks"]').boundingBox();
    // The box sits 9 px from the frame's left and 20.5 px from its top (web/style.css), 24 px square.
    await q.mouse.move(frame.x + 150, frame.y + 50);
    await q.mouse.click(frame.x + 9 + 12, frame.y + 20.5 + 12);
    await q.waitForURL('**/report/*', { timeout: 60000 });
    const cs = await (await ctx.request.get(`${BASE}/api/session/${q.url().split('/').pop()}`)).json();
    const k = cs.client.click;
    check(k?.mode === 'click' && k.via === 'pointer' && k.pointer_type === 'mouse' && k.untrusted_before === 0, `clicked run records the click: ${JSON.stringify(k)}`);
    check(k?.at?.[0] > 0 && k.at[0] < 24 && k.at[1] > 0 && k.at[1] < 24 && k.moves_before > 0, `click inside the box, after a move: at ${k?.at}, ${k?.moves_before} moves`);
    // The checks a click can change run before it and again after (web/run.js).
    const { before_click: b, after_click: a, vendors } = cs.client;
    check(typeof b?.focus?.has_focus === 'boolean'
      && typeof b?.frame_focus?.has_focus === 'boolean', `before-click checks stored: ${Object.keys(b || {})}`);
    const names = (v) => Object.keys(v ?? {}).sort().join();
    check(names(b?.vendors) === names(vendors) && names(vendors) === names(c.vendors), `the same extra checks before and after the click: ${names(vendors) || 'none'}`);
    check(typeof a?.focus?.has_focus === 'boolean' && a?.chrome_top != null, `after-click checks stored: ${Object.keys(a || {})}`);
    const formUser = cs.requests.form?.headers.some((h) => /^sec-fetch-user:/i.test(h));
    check(!formUser, 'the form waits for the click activation to expire');
    await q.waitForSelector('#add-body > *');
    check(await q.locator('#click-diff').isVisible(), 'report shows the before and after section');
    await q.close();
  }
  if (out) {
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(`${out}/${name}-session.json`, JSON.stringify(s, null, 1));
    fs.writeFileSync(`${out}/${name}-profile.json`, JSON.stringify(prof, null, 1));
    await p.screenshot({ path: `${out}/${name}-report.png`, fullPage: false });
    await p.screenshot({ path: `${out}/${name}-report-full.png`, fullPage: true });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({ path: `${out}/${name}-report-phone.png` });
    await p.emulateMedia({ colorScheme: 'dark' });
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.screenshot({ path: `${out}/${name}-report-dark.png` });
  }
  if (comparePeet) {
    const read = async (url) => { const q = await ctx.newPage(); await q.goto(url); const t = await q.evaluate(() => document.body.innerText); await q.close(); return JSON.parse(t); };
    const ours = await read(`${BASE}/api/all`);
    const peet = await read('https://tls.peet.ws/api/all');
    const pp = (o) => o.tls.peetprint;
    const sortExt = (ja3) => { const f = ja3.split(','); f[2] = f[2].split('-').sort().join('-'); return f.join(','); };
    check(ours.tls.ja4 === peet.tls.ja4, `ja4 matches tls.peet.ws: ${ours.tls.ja4} / ${peet.tls.ja4}`);
    check(ours.tls.ja4_r === peet.tls.ja4_r, 'ja4_r matches tls.peet.ws');
    check(pp(ours) === pp(peet), `peetprint matches tls.peet.ws\n    ours ${pp(ours)}\n    peet ${pp(peet)}`);
    check(sortExt(ours.tls.ja3) === sortExt(peet.tls.ja3), 'ja3 (order-normalised) matches tls.peet.ws');
    check(ours.http2.akamai_fingerprint === peet.http2.akamai_fingerprint, `akamai matches tls.peet.ws: ${ours.http2.akamai_fingerprint} / ${peet.http2.akamai_fingerprint}`);
    const names = (o) => o.tls.extensions.map((e) => e.name).filter((n) => !n.startsWith('TLS_GREASE')).sort().join();
    check(names(ours) === names(peet), `extension names match tls.peet.ws\n    ours ${names(ours)}\n    peet ${names(peet)}`);
    const hdrs = (o) => o.http2.sent_frames.find((f) => f.frame_type === 'HEADERS').headers.map((h) => h.split(':').slice(0, h.startsWith(':') ? 2 : 1).join(':'));
    check(hdrs(ours).join() === hdrs(peet).join(), 'HEADERS frame order matches tls.peet.ws');
    const frames = (o) => o.http2.sent_frames.map((f) => f.frame_type).join();
    check(frames(ours) === frames(peet), `frame sequence matches: ${frames(ours)} / ${frames(peet)}`);
  }
  await b.close();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed in the browsers that ran');
if (skipped.length) console.log(`NOT TESTED: ${skipped.join(', ')}`);
process.exit(failures ? 1 : 0);
