(async () => {
  const sid = document.body.dataset.sid;
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    Object.assign(e, props);
    e.append(...kids.filter((k) => k !== null && k !== undefined));
    return e;
  };
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs = {}) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };

  // The baseline to compare against: ?baseline=<name>, else one of the same engine (as the page's own
  // checks found it, not as the user agent says) and the same platform, mobile or desktop.
  const closest = (list, ua, engine) => {
    const mobile = /Mobile|Android|iPhone|iPad/.test(ua);
    return list.find((b) => b.engine === engine && b.mobile === mobile) ?? list.find((b) => b.engine === engine)
      ?? list.find((b) => b.mobile === mobile) ?? list[0];
  };
  let data, reference, baselines, baseline;
  try {
    [data, baselines] = await Promise.all([
      fetch(`/api/session/${sid}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch('/api/references').then((r) => r.json()),
    ]);
    const asked = new URLSearchParams(location.search).get('baseline');
    baseline = baselines.find((b) => b.name === asked) ?? closest(baselines, data.user_agent ?? '', data.client?.engine);
    reference = await fetch(`/api/reference/${encodeURIComponent(baseline.name)}`).then((r) => r.json());
  } catch {
    document.getElementById('ja4').textContent = 'This report could not be loaded';
    document.getElementById('who').textContent = 'It may have expired. Reports stay in memory for 30 minutes. Run the test again to make a new one.';
    return;
  }
  const client = data.client || {};

  const picker = document.getElementById('baseline');
  for (const b of baselines) picker.append(el('option', { value: b.name, textContent: b.label, selected: b.name === baseline.name }));
  picker.onchange = () => { const u = new URL(location.href); u.searchParams.set('baseline', picker.value); location.assign(u); };
  for (const n of document.querySelectorAll('.baseline-label')) n.textContent = baseline.label;

  // Hero: the JA4 string, split into the three things it says.
  const ja4 = data.tls?.ja4 ?? 'no TLS data';
  const heroEl = document.getElementById('ja4');
  heroEl.textContent = '';
  ja4.split('_').forEach((part, i) => {
    const last = i === ja4.split('_').length - 1;
    heroEl.append(el('span', { className: `seg seg${i}` }, part, last ? null : el('span', { className: 'sep', textContent: '_' })));
  });
  const [a] = ja4.split('_');
  const parts = document.getElementById('ja4parts');
  if (data.tls) {
    const m = a.match(/^t(..)(.)(\d\d)(\d\d)(..)$/);
    const first = m ? `TLS ${m[1][0]}.${m[1][1]}, ${m[2] === 'd' ? 'to a domain' : 'to an IP address'}, ${+m[3]} ciphers, ${+m[4]} extensions, ${m[5]} first` : a;
    for (const [t, d, c] of [['Greeting', first, 'seg0'], ['Ciphers offered', 'Hash of the sorted list', 'seg1'], ['Extensions and signatures', 'Hash of the sorted extensions and signature order', 'seg2']]) {
      parts.append(el('div', { className: c }, el('dt', { textContent: t }), el('dd', { textContent: d })));
    }
  }
  document.getElementById('who').textContent = data.user_agent || '';

  // Header families drive the braid's colours, so related headers read as one group.
  const FAMILY = [
    ['Fetch metadata', /^sec-fetch-/, 'f1'],
    ['Identity', /^(user-agent|sec-ch-)/, 'f2'],
    ['Accept', /^accept/, 'f3'],
    ['Request context', /^(referer|origin|upgrade-insecure-requests|content-|x-fp-token)/, 'f4'],
    ['Priority and cache', /^(priority|cache-control|pragma|te)$/, 'f5'],
    ['Connection', /^(upgrade|connection|sec-websocket)/, 'f6'],
  ];
  const familyOf = (n) => FAMILY.find(([, r]) => r.test(n))?.[2] ?? 'f0';
  const nameOf = (slot) => slot.split(':')[0];

  const legend = document.getElementById('legend');
  for (const [t, , c] of FAMILY) legend.append(el('span', { className: `key ${c}`, textContent: t }));

  function drawBraid(orders, kinds) {
    const host = document.getElementById('braid');
    host.textContent = '';
    const shown = kinds.filter((k) => orders[k]?.length);
    if (!shown.length) { host.append(el('p', { textContent: 'No requests were captured.' })); return; }
    const cw = 182, rh = 25, top = 44, pill = 152;
    const rows = Math.max(...shown.map((k) => orders[k].length));
    const svg = svgEl('svg', { width: shown.length * cw, height: top + rows * rh + 8, role: 'img', 'aria-label': 'Header order per request kind' });
    const groups = new Map();
    const pos = shown.map((k) => new Map(orders[k].map((s, i) => [nameOf(s), i])));
    const center = (i) => top + i * rh + 10;
    const group = (n) => {
      if (!groups.has(n)) {
        const g = svgEl('g', { class: `hdr ${familyOf(n)}`, tabindex: 0 });
        const title = svgEl('title'); title.textContent = n;
        g.append(title);
        g.addEventListener('mouseenter', () => focus(n));
        g.addEventListener('mouseleave', () => focus(null));
        g.addEventListener('focus', () => focus(n));
        g.addEventListener('blur', () => focus(null));
        g.dataset.name = n;
        groups.set(n, g);
      }
      return groups.get(n);
    };
    function focus(n) {
      svg.classList.toggle('focused', !!n);
      groups.forEach((g, k) => g.classList.toggle('on', k === n));
    }
    shown.forEach((k, c) => {
      const label = svgEl('text', { x: c * cw + 4, y: 18, class: 'col' });
      label.textContent = k.replaceAll('_', ' ');
      svg.append(label);
      const version = orders.__versions?.[k];
      if (version) {
        const v = svgEl('text', { x: c * cw + 4, y: 34, class: 'ver' });
        v.textContent = version;
        svg.append(v);
      }
    });
    // Lines first, so pills sit on top of them.
    for (let c = 0; c + 1 < shown.length; c++) {
      for (const [n, i] of pos[c]) {
        const j = pos[c + 1].get(n);
        if (j === undefined) continue;
        const x1 = c * cw + pill, x2 = (c + 1) * cw, mid = (x1 + x2) / 2;
        group(n).append(svgEl('path', { d: `M${x1} ${center(i)} C${mid} ${center(i)} ${mid} ${center(j)} ${x2} ${center(j)}`, class: j === i ? 'link' : 'link moved' }));
      }
    }
    shown.forEach((k, c) => {
      orders[k].forEach((slot, i) => {
        const n = nameOf(slot);
        const g = group(n);
        g.append(svgEl('rect', { x: c * cw, y: top + i * rh, width: pill, height: 20, rx: 3 }));
        const t = svgEl('text', { x: c * cw + 7, y: top + i * rh + 14, class: 'pill' });
        t.textContent = n.length > 20 ? `${n.slice(0, 19)}…` : n;
        g.append(t);
      });
    });
    groups.forEach((g) => svg.append(g));
    host.append(svg);
  }

  const mine = {};
  for (const k of data.kinds) if (data.requests[k]) mine[k] = data.requests[k].order;
  Object.defineProperty(mine, '__versions', { value: Object.fromEntries(data.kinds.filter((k) => data.requests[k]).map((k) => [k, data.requests[k].http_version])) });
  // A published baseline names the test sites fp.example (the main one) and fp-check.example (the
  // cross-site frame's), and the report id :sid (tools/session2profile.py). Put it back in this
  // session's terms, so a referer or origin that only differs by host doesn't count as a difference.
  const mainHost = data.requests.navigation?.host;
  const frameHost = data.requests.iframe?.host;
  const localize = (slot) => {
    let out = slot.replaceAll(':sid', sid);
    if (frameHost) out = out.replaceAll('fp-check.example', frameHost);
    if (mainHost) out = out.replaceAll('fp.example', mainHost);
    return out;
  };
  const refOrders = Object.fromEntries(Object.entries(reference.transport.requests.headers)
    .map(([k, slots]) => [k, Array.isArray(slots) ? slots.map(localize) : slots]));
  const showMine = document.getElementById('show-mine');
  const showRef = document.getElementById('show-ref');
  const pick = (ref) => {
    showMine.setAttribute('aria-pressed', String(!ref));
    showRef.setAttribute('aria-pressed', String(ref));
    drawBraid(ref ? refOrders : mine, data.kinds);
  };
  showMine.onclick = () => pick(false);
  showRef.onclick = () => pick(true);
  pick(false);

  const orderHost = document.getElementById('orders');
  for (const k of data.kinds) {
    const c = data.requests[k];
    const row = el('div', { className: 'order' }, el('h3', { textContent: k.replaceAll('_', ' ') }));
    if (!c) {
      row.append(el('p', { className: 'missing', textContent: 'Your browser never sent this request.' }));
    } else {
      const same = ['same', 'note'].includes(compareHeaders(c.order, refOrders[k]).status);
      row.append(el('p', { className: 'meta', textContent: `${c.http_version} to ${c.host}, connection ${c.conn}${c.ja4 ? `, ${c.ja4}` : ''}${same ? ', same as the baseline' : ''}` }));
      row.append(el('pre', { textContent: c.headers.join('\n').replaceAll(sid, ':sid') }));
    }
    orderHost.append(row);
  }

  // Header comparison with the baseline, one row per kind of request.
  {
    const RESULT = { same: 'Same', note: 'Same', value: 'Values differ', order: 'Order differs', set: 'Headers differ', absent: 'Not sent' };
    const MARK = { same: '', extra: '+', missing: '−', moved: '↕', value: '≠', note: '~', page: '·' };
    const host = document.getElementById('header-compare');
    const tally = {};
    const body = el('tbody');
    for (const k of data.kinds) {
      const c = data.requests[k];
      const r = c ? compareHeaders(c.order, refOrders[k]) : { status: 'absent', extra: [], missing: [], moved: [], values: [], rows: [] };
      tally[r.status] = (tally[r.status] ?? 0) + 1;
      const what = [];
      if (r.extra.length) what.push(`only yours: ${r.extra.join(', ')}`);
      if (r.missing.length) what.push(`only the baseline's: ${r.missing.join(', ')}`);
      if (r.moved.length) what.push(`moved: ${r.moved.join(', ')}`);
      for (const v of r.values.filter((x) => !x.note)) what.push(`${v.name}: ${v.mine} instead of ${v.theirs}`);
      const notes = [...new Set(r.values.filter((x) => x.note).map((x) => x.note))];
      if (notes.length) what.push(`expected to vary: ${notes.join(', ')}`);
      const detail = el('td');
      if (what.length) detail.append(el('span', { textContent: what.join('; ') }));
      if (r.rows.length && r.status !== 'same') {
        const side = el('table', { className: 'side' }, el('thead', {}, el('tr', {}, el('th', { textContent: 'Yours' }), el('th', { textContent: '' }), el('th', { textContent: 'Baseline' }))));
        const sb = el('tbody');
        for (const row of r.rows) {
          sb.append(el('tr', { className: `m-${row.mark}` },
            el('td', { textContent: row.mine ?? '' }), el('td', { className: 'mark', textContent: MARK[row.mark], title: row.mark }), el('td', { textContent: row.theirs ?? '' })));
        }
        side.append(sb);
        detail.append(el('details', {}, el('summary', { textContent: 'Side by side' }), side));
      }
      body.append(el('tr', { className: `r-${r.status}` },
        el('th', { scope: 'row', textContent: k.replaceAll('_', ' ') }),
        el('td', { className: 'result', textContent: RESULT[r.status] }), detail));
    }
    const same = (tally.same ?? 0) + (tally.note ?? 0);
    const parts = [['set', 'with different headers'], ['order', 'in a different order'], ['value', 'with different values'], ['absent', 'not sent']]
      .filter(([s]) => tally[s]).map(([s, t]) => `${tally[s]} ${t}`);
    host.append(
      el('p', { className: 'compare-summary' }, el('strong', { textContent: `${same} of ${data.kinds.length} requests match ${baseline.label}.` }), parts.length ? ` ${parts.join(', ')}.` : ''),
      el('p', { className: 'meta', textContent: 'Order is checked on the headers the browser places itself; a moved header is one outside the longest run both keep in the same order. Locale and load-dependent priority are noted, not counted.' }),
      el('div', { className: 'table-wrap' }, el('table', { className: 'header-diff' },
        el('thead', {}, el('tr', {}, ...['Request', 'Result', 'What differs'].map((t) => el('th', { scope: 'col', textContent: t })))), body)),
    );
  }

  // Facts table. Every leaf path of the reference profile appears here.
  const SAME = 'Same measure', OURS = 'Our version', NONE = 'Not available';
  const FIELDS = [
    ['engine', 'Browser engine', SAME],
    ['gate.claimed', 'Engine the user agent claims', SAME, 'From the user agent alone. Every browser on iOS is WebKit.'],
    ['gate.agrees', 'Engine checks agree with the user agent', SAME, 'False means the user agent names another engine than the one running the page.'],
    ['gate.marks', 'Engine marks', SAME, 'What the engine itself does: V8 stack and error wording, Gecko and WebKit properties. Chrome-only checks run only on Chromium.'],
    ['transport.profile', 'Closest emulation name', OURS],
    ['transport.platform', 'Platform', SAME],
    ['browser.inner_width', 'Window width', SAME],
    ['browser.inner_height', 'Window height', SAME],
    ['browser.challenge_page', 'Widget position on a challenge page', NONE, 'Depends on Cloudflare’s own challenge page stylesheet.'],
    ['timeline.script_fetch', 'Loader script fetched (ms after navigation)', SAME],
    ['timeline.implicit_render', 'Loader began rendering', OURS],
    ['timeline.render_start', 'Render started', OURS],
    ['timeline.render_end', 'Iframe in the document', OURS],
    ['timeline.init_start', 'Iframe announced itself', OURS],
    ['timeline.params_start', 'Iframe asked for parameters', OURS],
    ['timeline.collect_start', 'Page summary started', OURS],
    ['timeline.sent', 'Parameters posted', OURS],
    ['challenge_page_timeline.script_fetch', 'Challenge page: loader script fetched', SAME, 'The same fetch as on a site; cfsolve keeps it too.'],
    ['challenge_page_timeline.implicit_render', 'Challenge page: loader began rendering', OURS, 'Counted from the orchestrator’s start. The widget renders when its POST returns.'],
    ['challenge_page_timeline.render_start', 'Challenge page: render started', OURS],
    ['challenge_page_timeline.render_end', 'Challenge page: iframe in the document', OURS],
    ['challenge_page_timeline.init_start', 'Challenge page: iframe announced itself', OURS],
    ['challenge_page_timeline.params_start', 'Challenge page: iframe asked for parameters', OURS],
    ['challenge_page_timeline.collect_start', 'Challenge page: page summary started', OURS],
    ['challenge_page_timeline.sent', 'Challenge page: parameters posted', OURS],
    ['intervals.initialise', 'Iframe startup', OURS],
    ['intervals.handoff', 'Parameters to payload builder', OURS],
    ['intervals.collect', 'Building the payload', OURS],
    ['intervals.send', 'Builder to sent', OURS],
    ['orchestrator.intervals.initialise', 'Orchestrator startup', OURS],
    ['orchestrator.intervals.handoff', 'Orchestrator handoff', OURS],
    ['orchestrator.intervals.collect', 'Orchestrator building', OURS],
    ['orchestrator.intervals.send', 'Orchestrator sending', OURS],
    ['orchestrator.program_startup_ms', 'Program arrival to record', OURS],
    ['orchestrator.callback_ms', 'Iframe done to callback', OURS],
    ['interaction.width', 'Widget width', OURS, 'This site sets the same 300 by 65 frame.'],
    ['interaction.height', 'Widget height', OURS, 'This site sets the same 300 by 65 frame.'],
    ['interaction.checkbox', 'Checkbox bounds', OURS, 'The label text and size match, so width still shows device fonts. Cloudflare’s CSS is not used.'],
    ['interaction.ready_delay_ms', 'Widget ready delay', OURS],
    ['click.mode', 'Results sent by', OURS, '“click” is a trusted click on the widget’s checkbox, in a closed shadow root. “auto” is ?auto, with no click.'],
    ['click.via', 'Checkbox clicked with', OURS, 'Pointer, or keyboard (Space on the focused box).'],
    ['click.pointer_type', 'Pointer type', OURS],
    ['click.at', 'Where on the checkbox (px from its top left)', OURS],
    ['click.held_ms', 'Button held (ms)', OURS],
    ['click.moves_before', 'Pointer moves in the widget before the click', OURS],
    ['click.untrusted_before', 'Script clicks ignored before it', OURS, 'click() calls or dispatched events, which don’t count.'],
    ['click.ms_after_armed', 'Time to click (ms after the box was ready)', OURS],
    ['interaction.device_pixel_ratio', 'Device pixel ratio', SAME],
    ['interaction.touch', 'Touch device', SAME],
    ['resource_timing.phases', 'Fetch phases (request, response share)', SAME],
    ['resource_timing.navigation', 'Widget document: phases and load_ms', SAME, 'The widget iframe’s own navigation entry. load_ms runs from its last byte to the end of its load event.'],
    ['resource_timing.request_lead_ms', 'Fetch start to requestStart (ms)', SAME, 'Median over this page’s measured fetches.'],
    ['resource_timing.sizes_exposed', 'Cross-origin sizes visible', SAME],
    ['second.facts.worker_fetch_rejected', 'Worker fetch rejected', OURS, 'Fetches this site’s URL. Cloudflare’s URL may fail differently.'],
    ['second.facts.navigator.hardwareConcurrency', 'Worker CPU count', SAME],
    ['second.facts.media.preparation.receiver', 'WebRTC receiver codecs', SAME],
    ['second.facts.media.preparation.type_support', 'MediaSource type support', SAME],
    ['second.facts.media.preparation.audio_decoding', 'Audio decoding', SAME],
    ['second.facts.media.preparation.video_decoding', 'Video decoding', SAME],
    ['second.facts.media.preparation.message_length', 'Engine error message length', SAME],
    ['second.facts.media.snapshot', 'WebRTC connection', SAME, 'Addresses are replaced before saving. Without a STUN server, no public-address candidates appear.'],
    ['second.facts.proof_worker.digest_us', 'SHA-256 round trip in a worker (µs)', SAME],
    ['second.facts.proof_worker.startup_ms', 'Worker startup (ms)', SAME],
    ['second.facts.benchmark_worker.compile_ms', 'WebAssembly instantiate (ms)', OURS, 'This site’s module, smaller than Cloudflare’s.'],
    ['second.facts.benchmark_worker.kernel_ms_per_million', 'Arithmetic kernels (ms per million)', OURS, 'This site’s four kernels. Cloudflare’s are different code.'],
    ['second.document.shadow_root', 'Shadow root report', OURS, 'Positions 4 to 6 are undocumented in cfsolve, so they stay null.'],
    ['second.image.effective_type', 'Connection type', SAME],
    ['second.image.online', 'Online', SAME],
    ['second.durations', 'Time per check family (ms)', OURS, 'Each family is this site’s own check.'],
    ['second.startup_ms', 'Program arrival to first check', OURS],
    ['second.pending_ms', 'Waiting for outstanding work', OURS],
    // Chrome-specific checks (web/chrome.js), on the top-level page and in the cross-site frame.
    ['chrome.top.chrome_object.keys', 'window.chrome members', SAME],
    ['chrome.top.chrome_object.app', 'chrome.app', SAME],
    ['chrome.top.chrome_object.csi', 'chrome.csi()', SAME],
    ['chrome.top.chrome_object.load_times', 'chrome.loadTimes()', SAME],
    ['chrome.top.chrome_object.runtime', 'chrome.runtime', SAME, 'Only extensions or automation put it on an ordinary page.'],
    ['chrome.top.plugins.pdf_viewer', 'PDF viewer enabled', SAME],
    ['chrome.top.plugins.plugins', 'navigator.plugins', SAME],
    ['chrome.top.plugins.shapes', 'Plugin objects and accessors', SAME, 'Real PluginArray and Plugin objects, with native accessors.'],
    ['chrome.top.permissions.notification', 'Notification.permission', SAME],
    ['chrome.top.permissions.states', 'Permission states, top-level page', SAME],
    ['chrome.frame.permissions.states', 'Permission states, cross-site frame', SAME],
    ['chrome.top.permissions.query_native', 'permissions.query is native', SAME],
    ['chrome.top.devtools.stack_read', 'A DevTools client read a logged error', SAME, 'Chrome 158 no longer reads it for an attached client; older versions did.'],
    ['chrome.top.devtools.console_not_native', 'Console methods replaced', SAME],
    ['chrome.top.voices', 'Speech synthesis voices', SAME, 'Google’s network voices come with Google Chrome’s component extensions.'],
    ['chrome.top.widevine', 'Widevine and Clear Key', SAME],
    ['chrome.top.apis.missing', 'Chrome APIs missing', SAME],
    ['chrome.top.apis.heap_limit', 'performance.memory heap limit', SAME],
    ['partition.partitioned', 'Storage partitioned for a nested frame', SAME, 'A main-site frame inside the cross-site frame. Chrome gives it its own storage; with ThirdPartyStoragePartitioning disabled it shares the top page’s.'],
    ['partition.local_shared', 'Nested frame sees the top page’s localStorage', SAME],
    ['partition.session_shared', 'Nested frame sees the top page’s sessionStorage', SAME],
    ['partition.broadcast_shared', 'Nested frame reaches the top page’s BroadcastChannel', SAME],
  ];
  // Replicas of other sites' and products' checks (web/vendors/), each with its exact output.
  const VENDOR_FIELDS = [
    // One site's own checks (web/vendors/epsilon.js), as epsilonscan.to runs them.
    ['vendors.epsilon.automation.cdp_formatted_stack', 'epsilonscan.to: DevTools protocol attached', SAME, 'A logged error’s stack got formatted, which only an attached DevTools client does.'],
    ['vendors.epsilon.automation.globals', 'epsilonscan.to: automation globals', SAME],
    ['vendors.epsilon.automation.native_stashes', 'epsilonscan.to: plain objects holding natives', SAME],
    ['vendors.epsilon.integrity.patched', 'epsilonscan.to: watched functions replaced', SAME],
    ['vendors.epsilon.integrity.pollution', 'epsilonscan.to: prototype additions', SAME],
    ['vendors.epsilon.engine.marks', 'epsilonscan.to: engine in a clean realm', SAME, 'Blink gives exactly “v8”.'],
    ['vendors.epsilon.chrome.no_google_voices', 'epsilonscan.to: Chrome without Google voices', SAME],
    ['vendors.epsilon.chrome.focus_mismatch', 'epsilonscan.to: visible but not focused', SAME],
    ['vendors.epsilon.chrome.frame_in_bar_range', 'epsilonscan.to: infobar-sized frame', SAME],
    ['vendors.epsilon.chrome.no_h264_on_desktop_os', 'epsilonscan.to: no H.264 on Windows or macOS', SAME],
    ['vendors.epsilon.consistency', 'epsilonscan.to: CSS, SVG and DOMMatrix arithmetic', SAME],
    // One bot-detection product's checks (web/vendors/botrefund.js), as Seatext's BotRefund runs them.
    ['vendors.botrefund.automation.flags', 'BotRefund: automation tells', SAME],
    ['vendors.botrefund.chrome_for_testing.flags', 'BotRefund: Chrome for Testing brand', SAME],
    ['vendors.botrefund.integrity.flags', 'BotRefund: native-function lies', SAME],
    ['vendors.botrefund.chrome.flags', 'BotRefund: Chrome consistency', SAME],
    ['vendors.botrefund.engine.flags', 'BotRefund: engine arithmetic and timings', SAME],
    ['vendors.botrefund.agents.found', 'BotRefund: AI agents and extensions', SAME],
    ['vendors.botrefund.interaction.flags', 'BotRefund: pointer and form behaviour', SAME],
    ['vendors.botrefund.votes.tamper', 'BotRefund: tamper votes (weight)', SAME, 'As its WASM verdict module weighs them.'],
    ['vendors.botrefund.votes.tamper_axis', 'BotRefund: tamper axis', SAME, 'Strongest vote plus 8 per further one, at most 100.'],
    ['vendors.botrefund.votes.direct_automation', 'BotRefund: direct automation', SAME, 'A BOT verdict unless strong human evidence vetoes it.'],
    ['vendors.botrefund.votes.ai_agent_axis', 'BotRefund: AI agent axis', SAME],
    // Brotector (web/vendors/brotector/), unchanged upstream code watching the widget frame.
    ['vendors.brotector.names', 'Brotector: detections', SAME, 'Watched in the widget frame from when its checkbox became ready until the results were sent.'],
    ['vendors.brotector.avg_score', 'Brotector: average score', SAME, 'As its own page shows it; 0 with no detection.'],
    ['vendors.brotector.detections', 'Brotector: detections, in its own JSON', SAME],
  ];
  const get = (o, path) => path.split('.').reduce((v, k) => (v === null || v === undefined ? undefined : v[k]), o);
  const stat = (arr) => {
    const nums = arr.flat(Infinity).filter((n) => typeof n === 'number').sort((x, y) => x - y);
    return nums.length ? `median ${+nums[nums.length >> 1].toFixed(3)} of ${nums.length}` : null;
  };
  const brief = (v) => {
    if (v === undefined) return 'missing';
    if (v === null) return 'null';
    if (Array.isArray(v) && v.flat(Infinity).every((n) => typeof n === 'number')) return stat(v) ?? '[]';
    if (Array.isArray(v) && v.every((n) => n === null)) return `${v.length} × null`;
    if (typeof v === 'object') { const s = JSON.stringify(v); return s.length > 60 ? `${s.slice(0, 57)}…` : s; }
    const s = String(v);
    return s.length > 60 ? `${s.slice(0, 57)}…` : s;
  };
  function factsTable(fields, hostId) {
    const table = el('table', { className: 'facts' });
    table.append(el('thead', {}, el('tr', {}, ...['Field', 'Your browser', baseline.label, 'How'].map((t) => el('th', { scope: 'col', textContent: t })))));
    const tbody = el('tbody');
    let differing = 0;
    for (const [path, label, how, note] of fields) {
      const yours = get(client, path);
      const theirs = get(reference, path);
      // A field the baseline never measured (an older capture, or a check of another engine) isn't a difference.
      const differs = how !== NONE && theirs !== undefined && JSON.stringify(yours) !== JSON.stringify(theirs);
      const full = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v, null, 1) : null);
      const cell = (v) => {
        const pretty = full(v);
        if (pretty && pretty.length > 60) return el('td', {}, el('details', {}, el('summary', { textContent: brief(v) }), el('pre', { textContent: pretty })));
        return el('td', { textContent: brief(v) });
      };
      const yoursCell = cell(yours);
      if (differs) { yoursCell.classList.add('differs'); differing++; }
      tbody.append(el('tr', { className: differs ? 'diff' : '' },
        el('th', { scope: 'row' }, el('span', { textContent: label }), el('code', { textContent: path }), note ? el('small', { textContent: note }) : null),
        yoursCell, cell(theirs),
        el('td', {}, el('span', { className: `how ${how === SAME ? 'same' : how === OURS ? 'ours' : 'none'}`, textContent: how }))));
    }
    table.append(tbody);
    const only = el('input', { type: 'checkbox', checked: differing > 0 });
    const filter = () => table.classList.toggle('only-diff', only.checked);
    only.onchange = filter;
    filter();
    document.getElementById(hostId).append(
      el('p', { className: 'compare-summary' }, el('strong', { textContent: `${differing} of ${fields.length} fields differ from ${baseline.label}.` }),
        ' ', el('label', { className: 'check' }, only, ' Show only those')),
      el('div', { className: 'scroll' }, table));
  }
  factsTable(FIELDS, 'facts-body');
  factsTable(VENDOR_FIELDS, 'vendors-body');

  const kv = (rows) => el('dl', { className: 'kv' }, ...rows.filter(([, v]) => v !== undefined && v !== null && v !== '').flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', {}, el('code', { textContent: String(v) }))]));
  const detail = (t, v) => el('details', {}, el('summary', { textContent: t }), el('pre', { textContent: typeof v === 'string' ? v : JSON.stringify(v, null, 2) }));

  const tlsHost = document.getElementById('tls-body');
  if (data.tls) {
    const t = data.tls;
    tlsHost.append(kv([['JA3', t.ja3], ['JA3 hash', t.ja3_hash], ['JA4', t.ja4], ['JA4 raw', t.ja4_r], ['PeetPrint', t.peetprint], ['PeetPrint hash', t.peetprint_hash], ['Record version', t.tls_version_record], ['Negotiated version', t.tls_version_negotiated]]));
    tlsHost.append(detail(`${t.ciphers.length} ciphers, in the order offered`, t.ciphers.join('\n')));
    tlsHost.append(detail(`${t.extensions.length} extensions, in the order sent`, t.extensions));
  } else tlsHost.append(el('p', { textContent: 'This connection did not capture a ClientHello.' }));

  const h2Host = document.getElementById('http2-body');
  if (data.http2) {
    h2Host.append(kv([['Akamai fingerprint', data.http2.akamai_fingerprint], ['Akamai hash', data.http2.akamai_fingerprint_hash]]));
    h2Host.append(detail(`${data.http2.sent_frames.length} frames sent before the first response`, data.http2.sent_frames));
  } else h2Host.append(el('p', { textContent: `Your browser used ${data.http_version}, not HTTP/2.` }));

  const tcpHost = document.getElementById('tcp-body');
  if (data.tcpip) {
    const s = data.tcpip.tcp_syn;
    tcpHost.append(kv([['p0f signature', data.tcpip.p0f], ['TTL at this server', s.ttl], ['MSS', s.mss], ['Window', s.window], ['Window scale', s.window_scale], ['Option order', s.option_order]]));
    tcpHost.append(detail('Full SYN', s));
  } else tcpHost.append(el('p', { textContent: 'The server could not read this connection’s SYN. It needs Linux, or, behind a proxy, a proxy that forwards the SYN.' }));

  const probeHost = document.getElementById('probes-body');
  const values = client.probes || {};
  const durations = client.second?.durations || {};
  if (!Object.keys(values).length) probeHost.append(el('p', { textContent: 'The checks did not finish. Run the test again and keep this page open until the report appears.' }));
  for (const name of Object.keys(values).sort()) {
    const d = detail(`${name.replaceAll('_', ' ')}: ${durations[name] ?? '?'} ms`, values[name] ?? null);
    d.id = `probe-${name}`;
    probeHost.append(d);
  }

  // The checks run before the click and again after it (web/run.js), side by side where they differ.
  // What any click brings (focus, activation, the pointer's raw path) is folded apart from the rest,
  // which is where a driver's own traces show.
  {
    const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    // Leaves that differ. An object that appears or goes away is one row, not one per key.
    const diff = (x, y, p, out) => {
      if (plain(x) && plain(y)) {
        for (const k of [...new Set([...Object.keys(x), ...Object.keys(y)])].sort()) diff(x[k], y[k], p ? `${p}.${k}` : k, out);
      } else if (JSON.stringify(x) !== JSON.stringify(y)) out.push([p, x, y]);
      return out;
    };
    // Run times, and the engine timings BotRefund measures, move on every run.
    const noisy = (where, k) => /(^|\.)elapsed_ms$/.test(k) || (where === 'BotRefund' && /^engine\./.test(k))
      || (where.startsWith('Brotector') && k === 'ms_watching');
    // What a person's click changes too. Verdicts on it (BotRefund's interaction flags and votes) stay.
    const byClick = (where, k) => (where === 'Focus on this page' && /^(active_element|has_focus|user_activation\.)/.test(k))
      || (where === 'BotRefund' && /^interaction\./.test(k) && !/^interaction\.flags$/.test(k))
      || (where === 'epsilonscan.to' && k === 'chrome.focus_mismatch');
    const b = client.before_click;
    const pairs = b ? [
      ['Focus on this page', b.focus, client.after_click?.focus],
      ['epsilonscan.to', b.vendors?.epsilon, client.vendors?.epsilon],
      ['BotRefund', b.vendors?.botrefund, client.vendors?.botrefund],
      ['Brotector (widget frame)', b.vendors?.brotector, client.vendors?.brotector],
      ['Chrome checks (this page, at load and after)', client.chrome?.top, client.after_click?.chrome_top],
    ] : [];
    const found = [];
    const clickRows = [];
    for (const [where, x, y] of pairs) {
      if (!x || !y) continue;
      for (const [k, bx, by] of diff(x, y, '', [])) {
        if (noisy(where, k)) continue;
        (byClick(where, k) ? clickRows : found).push([where, k, bx, by]);
      }
    }
    if (b) {
      const host = document.getElementById('click-diff-body');
      const ff = b.frame_focus;
      const clicked = client.click?.mode === 'click';
      host.append(el('p', { className: 'compare-summary' },
        el('strong', { textContent: found.length ? `${found.length} field${found.length === 1 ? '' : 's'} changed beyond what a click brings.` : `Nothing changed beyond what a click brings.` }),
        ff ? ` In the widget, when the checkbox became ready: ${ff.has_focus ? 'focused' : 'not focused'}, ${ff.visibility}${ff.user_activation ? `, ${ff.user_activation.has_been_active ? 'already activated' : 'never activated'}` : ''}.` : ''));
      const show = (v) => (v === undefined ? 'missing' : brief(v));
      const table = (rows) => el('div', { className: 'scroll' }, el('table', { className: 'facts found' },
        el('thead', {}, el('tr', {}, ...['Check', 'Field', 'Before', 'After'].map((t) => el('th', { scope: 'col', textContent: t })))),
        el('tbody', {}, ...rows.map(([w, k, x, y]) => el('tr', {}, el('th', { scope: 'row', textContent: w }), el('td', { className: 'what', textContent: k }),
          el('td', { textContent: show(x) }), el('td', { className: 'differs', textContent: show(y) }))))));
      if (found.length) host.append(table(found));
      if (clickRows.length) {
        host.append(el('details', {}, el('summary', { textContent: `${clickRows.length} change${clickRows.length === 1 ? '' : 's'} a click brings: focus, activation, the pointer's path${clicked ? '' : ' (with no click: worth a look)'}` }), table(clickRows)));
      }
      document.getElementById('click-diff').hidden = false;
    }
  }

  // A saved client opened from its run: what the run's ranking found against that run's own plain
  // Chrome, with both values, each linked to where the page shows it.
  const { from, client: name } = document.body.dataset;
  if (from && name) {
    let run, c;
    try {
      const results = await fetch('/api/results').then((r) => r.json());
      run = results.runs.find((x) => x.name === from);
      c = run?.clients.find((x) => x.name === name);
    } catch { /* the panel stays hidden */ }
    if (c) showFound(run, c);
  }

  function showFound(run, c) {
    const rows = [];
    const add = (where, href, what, mine, theirs) => rows.push({ where, href, what, mine, theirs });
    if (c.nav.ja4 !== run.base_nav.ja4) add('TLS', '#tls', 'JA4', c.nav.ja4, run.base_nav.ja4);
    if (c.nav.akamai !== run.base_nav.akamai) add('HTTP/2', '#http2', 'Akamai fingerprint', c.nav.akamai, run.base_nav.akamai);
    for (const h of c.headers || []) {
      const [kinds, ...rest] = h.split(': ');
      add('Header order', '#order', kinds, rest.join(': ').replaceAll('`', ''), '');
    }
    if (c.page_values) {
      for (const v of c.page_values) add('Page measurement', `#probe-${v.key.split('.')[0]}`, v.key, v.client, v.chrome);
    } else for (const p of c.page || []) add('Page measurement', '#probes', p, '', '');
    for (const t of c.chrome_all || []) add('Chrome features', '#facts', t, '', '');
    for (const t of c.botrefund || []) add('BotRefund flag', '#facts', t, '', '');
    for (const t of c.identity || []) add('Claims disagree', '#order', t, '', '');
    for (const t of c.epsilon || []) add('epsilonscan.to', '#facts', t, '', '');

    const host = document.getElementById('found-body');
    host.append(el('p', { className: 'compare-summary' },
      el('strong', { textContent: c.caught.length ? `Caught by ${c.caught.length === 1 ? 'one check' : `${c.caught.length} checks`}.` : 'Not caught by any site check.' }),
      ` ${c.differences} difference${c.differences === 1 ? '' : 's'} from plain Chrome ${run.chromium}.`));
    if (c.caught.length) host.append(el('ul', { className: 'caught' }, ...c.caught.map((t) => el('li', { textContent: t }))));
    if (rows.length) {
      const body = el('tbody');
      for (const r of rows) {
        const where = el('th', { scope: 'row' }, el('a', { href: r.href, textContent: r.where }));
        body.append(r.mine || r.theirs
          ? el('tr', {}, where, el('td', { className: 'what', textContent: r.what }),
            el('td', { className: 'differs', textContent: r.mine }), el('td', { textContent: r.theirs }))
          : el('tr', {}, where, el('td', { className: 'what differs', colSpan: 3, textContent: r.what })));
      }
      host.append(el('div', { className: 'scroll' }, el('table', { className: 'facts found' },
        el('thead', {}, el('tr', {}, ...['Where', 'What', 'This client', 'Plain Chrome'].map((t) => el('th', { scope: 'col', textContent: t })))), body)));
    } else host.append(el('p', { textContent: 'Nothing: the same as plain Chrome on every check the run made.' }));
    if (c.artifacts.length) host.append(el('p', { className: 'meta', textContent: `Not counted: ${c.artifacts.join(', ')} (harness artifacts).` }));
    document.getElementById('found').hidden = false;
  }
})();
