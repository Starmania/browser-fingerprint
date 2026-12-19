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
const FAMILIES = Object.keys(JSON.parse(fs.readFileSync(new URL('../reference/chrome-158-linux.json', import.meta.url))).second.durations);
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
  await p.goto(`${BASE}/?auto`);
  await p.waitForURL('**/report/*', { timeout: 60000 });
  await p.waitForSelector('#facts-body table');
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
  for (const section of ['engine', 'browser', 'timeline', 'challenge_page_timeline', 'intervals', 'orchestrator', 'interaction', 'resource_timing', 'second']) check(c[section] != null, `client section ${section}`);
  // The engine gate (web/engine.js): every engine runs the shared checks, only Chromium the Chrome ones.
  const engine = { chromium: 'chromium', firefox: 'gecko', webkit: 'webkit' }[name];
  check(c.engine === engine && c.gate?.engine === engine && c.gate?.agrees === true, `engine ${c.engine}, gate ${JSON.stringify(c.gate)}`);
  check(typeof c.partition === 'object' && c.partition != null, 'all engines: partition');
  for (const v of ['epsilon', 'botrefund']) check(typeof c.vendors?.[v] === 'object' && c.vendors[v] != null, `all engines: vendors.${v}`);
  // Brotector watches the widget frame from when the box is ready: read then, and at the end.
  for (const [when, br] of [['before', c.before_click?.vendors?.brotector], ['after', c.vendors?.brotector]]) {
    check(Array.isArray(br?.detections) && typeof br.avg_score === 'number', `brotector ${when}: ${JSON.stringify(br?.names ?? br)}`);
  }
  for (const ctx of ['top', 'frame']) {
    const ch = c.chrome?.[ctx];
    check(engine === 'chromium' ? ch?.permissions != null && !ch.skipped : ch?.skipped === 'not chromium', `chrome checks (${ctx}) ${engine === 'chromium' ? 'ran' : 'skipped'}: ${JSON.stringify(ch)?.slice(0, 80)}`);
  }
  const missing = FAMILIES.filter((f) => !(f in (c.second?.durations || {})));
  check(missing.length === 0, `all ${FAMILIES.length} duration families present ${missing}`);
  const failed = Object.entries(c.probes || {}).filter(([, v]) => v?.failed);
  check(failed.length === 0, `no failed checks ${JSON.stringify(failed)}`);
  check(c.second?.facts?.proof_worker?.digest_us?.length > 0 && c.second.facts.proof_worker.digest_us.every((v) => v > 0), `proof digest_us ${c.second?.facts?.proof_worker?.digest_us}`);
  check(c.second?.facts?.benchmark_worker?.kernel_ms_per_million?.length === 4 && c.second.facts.benchmark_worker.kernel_ms_per_million.every((k) => k.length === 18), `benchmark ${c.second?.facts?.benchmark_worker?.kernel_ms_per_million?.map((k) => k[9])}`);
  check(c.interaction?.width === 300 && c.interaction?.height === 65, `widget viewport is 300x65: ${c.interaction?.width}x${c.interaction?.height}`);
  check(c.second?.facts?.media?.preparation?.type_support?.length === 18, 'media type_support has 18 entries');
  check(prof.transport?.requests?.headers?.navigation?.length > 0 && prof.second?.durations != null, 'profile JSON assembled');
  const timelineOk = ['implicit_render', 'render_start', 'render_end', 'init_start', 'params_start', 'collect_start', 'sent'].every((k) => typeof c.timeline?.[k] === 'number');
  check(timelineOk, `timeline ${JSON.stringify(c.timeline)}`);
  const challengeOk = ['implicit_render', 'render_start', 'render_end', 'init_start', 'params_start', 'collect_start', 'sent'].every((k) => typeof c.challenge_page_timeline?.[k] === 'number');
  check(challengeOk, `challenge_page_timeline ${JSON.stringify(c.challenge_page_timeline)}`);
  const rt = c.resource_timing;
  check(typeof rt?.navigation?.load_ms === 'number' && typeof rt?.request_lead_ms === 'number', `resource_timing load_ms ${rt?.navigation?.load_ms}, request_lead_ms ${rt?.request_lead_ms}`);
  check(c.click?.mode === 'auto', `?auto run records no click: ${JSON.stringify(c.click)}`);
  // The checks a click can change run before it and again after (web/run.js).
  check(typeof c.before_click?.vendors?.epsilon === 'object' && typeof c.before_click?.vendors?.botrefund === 'object' && typeof c.before_click?.focus?.has_focus === 'boolean'
    && typeof c.before_click?.frame_focus?.has_focus === 'boolean', `before-click checks stored: ${Object.keys(c.before_click || {})}`);
  check(typeof c.after_click?.focus?.has_focus === 'boolean' && c.after_click?.chrome_top != null, `after-click checks stored: ${Object.keys(c.after_click || {})}`);
  check(await p.locator('#click-diff').isVisible(), 'report shows the before and after section');

  // Without ?auto, only a trusted click on the widget's checkbox sends the results. The checkbox is
  // in a closed shadow root, which Playwright's locators can't enter, so it clicks by position.
  {
    const q = await ctx.newPage();
    await q.goto(`${BASE}/`);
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
