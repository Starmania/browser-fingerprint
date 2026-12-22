// Top-level page. Makes the requests only a top-level document can make, collects what the widget frame
// measured, and sends the results.
(() => {
  // The collector's version, stored as the session's "collector". Raise it when a change here or in
  // the probes changes what a session holds. Sessions without it are version 1.
  const COLLECTOR = 2;
  const { sid, cross } = document.body.dataset;
  const frameOrigin = `https://${cross}`;
  const status = document.getElementById('status');
  // Chrome-specific checks on the top-level page (web/chrome.js); the frame runs the same ones.
  const chromeTop = self.chromeChecks ? self.chromeChecks() : Promise.resolve(null);

  const entry = (kind) => performance.getEntriesByType('resource').find((e) => e.name.includes(`/c/${sid}/${kind}`));

  // Storage partitioning (web/partition.js): this page stores a value and listens on a channel; a frame
  // on this same site, nested inside the cross-site frame, reports whether it can see either.
  const partition = (() => {
    try { localStorage.setItem('fp-partition', sid); } catch { /* storage blocked */ }
    try { sessionStorage.setItem('fp-partition', sid); } catch { /* storage blocked */ }
    let broadcast = false;
    let channel = null;
    try { channel = new BroadcastChannel('fp-partition'); channel.onmessage = () => { broadcast = true; }; } catch { /* none */ }
    return new Promise((resolve) => {
      const done = (nested) => {
        removeEventListener('message', onMessage);
        // Give the channel's message, sent just before the report, time to arrive.
        setTimeout(() => {
          channel?.close();
          const local = nested ? nested.local === sid : null;
          const session = nested ? nested.session === sid : null;
          resolve({ nested_reported: !!nested, local_shared: local, session_shared: session, broadcast_shared: nested ? broadcast : null,
            partitioned: nested ? !(local || session || broadcast) : null });
        }, 200);
      };
      const onMessage = (e) => { if (e.origin === location.origin && e.data?.type === 'partition') done(e.data); };
      addEventListener('message', onMessage);
      setTimeout(() => done(null), 15000);
    });
  })();

  function post(url, body, token) {
    return new Promise((resolve) => {
      const x = new XMLHttpRequest();
      x.open('POST', url);
      x.setRequestHeader('x-fp-token', token);
      x.setRequestHeader('x-fp-attempt', '0');
      x.onloadend = () => resolve(x.status);
      x.send(body); // A string body makes the browser pick text/plain;charset=UTF-8.
    });
  }

  // A same-origin XHR from the top-level page: the "orchestrator_post" request kind.
  const orchestratorPost = () => post(`/c/${sid}/orchestrator_post`,
    JSON.stringify({ title: document.title, nodes: document.getElementsByTagName('*').length }), 'p' + sid.slice(0, 8));

  function phases(list) {
    const usable = list.filter((e) => e && e.duration > 0 && e.requestStart > 0);
    if (!usable.length) return { request: null, response: null };
    const mean = (f) => usable.reduce((n, e) => n + f(e), 0) / usable.length;
    const round = (v) => Math.round(v * 100) / 100;
    return {
      request: round(mean((e) => (e.responseStart - e.requestStart) / e.duration)),
      response: round(mean((e) => (e.responseEnd - e.responseStart) / e.duration)),
    };
  }

  const round1 = (v) => Math.round(v * 10) / 10;
  const median = (list) => {
    const s = [...list].sort((x, y) => x - y);
    return s.length ? s[s.length >> 1] : null;
  };

  // nav is the widget frame's own navigation entry, which the frame reports: cfsolve's navigation
  // phases and load_ms describe the iframe's document, not this page's.
  function resourceTiming(nav) {
    const cors = entry('script.js');
    const measured = [entry('script.js'), entry('cors_script.js'), entry('orchestrator.js'), entry('page_image.png'), entry('orchestrator_post')];
    // How long after a fetch starts the browser reports its requestStart.
    const leads = measured.filter((e) => e && e.requestStart > 0).map((e) => e.requestStart - e.startTime);
    return {
      phases: phases(measured),
      navigation: {
        ...phases(nav ? [nav] : []),
        // From the document's last byte to the end of its load event.
        load_ms: nav && nav.loadEventEnd > 0 ? round1(nav.loadEventEnd - nav.responseEnd) : null,
      },
      request_lead_ms: leads.length ? round1(median(leads)) : null,
      sizes_exposed: !!cors && (cors.encodedBodySize > 0 || cors.transferSize > 0),
    };
  }

  // The engine from web/engine.js, which reads what the engine does. Without it, the older test.
  function engine() {
    const gate = self.fpEngine?.();
    if (gate && gate.engine !== 'unknown') return gate.engine;
    // V8 has its own wording for this error. A Gecko-only CSS property separates the other two.
    let message = '';
    try { String.fromCodePoint(-1); } catch (e) { message = e.message; }
    if (message === 'Invalid code point -1') return 'chromium';
    return CSS.supports('-moz-appearance', 'none') ? 'gecko' : 'webkit';
  }

  function emulationName() {
    const ua = navigator.userAgent;
    const m = ua.match(/Version\/(\d+)\.(\d+).*Safari/) || [];
    const chrome = ua.match(/(?:Chrome|Chromium)\/(\d+)/);
    const firefox = ua.match(/Firefox\/(\d+)/);
    const mobile = /iPhone|iPad/.test(ua);
    if (chrome) return `chrome_${chrome[1]}`;
    if (firefox) return `firefox_${firefox[1]}`;
    if (m[1]) return `safari_${mobile ? 'ios_' : ''}${m[1]}.${m[2]}`;
    return null;
  }

  function platformName() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad/.test(ua)) return 'ios';
    if (/Android/.test(ua)) return 'android';
    if (/Mac OS X/.test(ua)) return 'macos';
    if (/Windows/.test(ua)) return 'windows';
    if (/Linux/.test(ua)) return 'linux';
    return null;
  }

  // Focus, visibility and activation on this page, which a click changes.
  const focusState = () => ({
    has_focus: document.hasFocus(), visibility: document.visibilityState,
    active_element: document.activeElement?.tagName ?? null,
    user_activation: navigator.userActivation ? { has_been_active: navigator.userActivation.hasBeenActive, is_active: navigator.userActivation.isActive } : null,
  });

  // With ?click, the checks a driver's own activity or the click itself can change run twice: here, once
  // the widget is done and before its checkbox is enabled, and again when the results are sent. What a
  // driver injects while it looks for the box, and the focus a click brings, show in the difference.
  const before = {};
  // Extra checks the server was started with (-checks, see checks.go): those of this page, in the
  // order they were loaded. data-checks lists the frame's scripts, and is absent without -checks.
  const extra = document.body.dataset.checks !== undefined;
  const frameChecks = (document.body.dataset.checks ?? '').split(' ').filter(Boolean);
  let started = null;
  async function vendorChecks() {
    const checks = Object.entries(self.fpChecks ?? {});
    await (started ??= Promise.all(checks.map(([, check]) => check.start?.())));
    const out = {};
    for (const [name, check] of checks) out[name] = await check.read();
    return out;
  }
  // The frame's own extra checks, which it reports when asked.
  let onFrameVendors = () => {};
  const frameVendors = () => new Promise((resolve) => {
    const done = setTimeout(() => resolve({}), 2000);
    onFrameVendors = (v) => { clearTimeout(done); resolve(v || {}); };
    iframe.contentWindow.postMessage({ type: 'vendors' }, frameOrigin);
  });
  async function beforeClick() {
    status.textContent = 'Running the last checks';
    await chromeTop; // It waits for the speech voices, which some extra checks read.
    before.focus = focusState();
    if (extra) before.vendors = await vendorChecks();
  }

  // The page sends its results by itself. With ?click in the URL it waits for a trusted click on the
  // widget's checkbox, which the frame reports (web/frame.js). ?auto asks for the default, and wins.
  const query = new URLSearchParams(location.search);
  const wantsClick = query.has('click') && !query.has('auto');
  let clickedAt = -Infinity;
  let click = null;
  let onClicked;
  const clicked = new Promise((resolve) => { onClicked = resolve; });
  // The frame says when its extra checks have started and, with ?click, its checkbox is ready.
  let onArmed;
  const armed = new Promise((resolve) => { onArmed = resolve; });
  async function readyToSend() {
    if (wantsClick) await beforeClick();
    iframe.contentWindow.postMessage({ type: 'arm', click: wantsClick, checks: frameChecks }, frameOrigin);
    if (!wantsClick) return Promise.race([armed, new Promise((r) => setTimeout(r, 5000))]);
    // Ask for the click only once the frame has enabled the box: a click before that is lost.
    await armed;
    return askForClick();
  }
  function askForClick() {
    const note = document.createElement('small');
    note.className = 'auto-note';
    note.append('Remove ', Object.assign(document.createElement('code'), { textContent: '?click' }), ' from the URL to send results without this click.');
    status.replaceChildren('Checks finished. Nothing has been saved yet. Tick “Verify you are human” to send them.', note);
    return clicked;
  }

  // A navigation made while the click's transient activation lasts carries Sec-Fetch-User: ?1, which
  // a run without a click never does. Wait it out so both record the same form request.
  async function activationExpired() {
    const ua = navigator.userActivation;
    const deadline = performance.now() + 10000; // Browsers keep activation for about 5 seconds.
    while (ua ? ua.isActive : performance.now() < clickedAt + 6000) {
      if (performance.now() > deadline) break;
      status.textContent = 'Saving results';
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  // The frame may never answer: its certificate not accepted, or third-party frames blocked. After this
  // long without a word from it, say so, and offer to go on without what it measures.
  const SILENCE = 25000;
  let silence = null;
  let finishing = false;
  function heard(last) {
    clearTimeout(silence);
    if (!last) silence = setTimeout(stuck, SILENCE);
  }
  function stuck() {
    const link = Object.assign(document.createElement('a'), { href: `${frameOrigin}/api/clean`, textContent: cross, target: '_blank', rel: 'noopener' });
    const send = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Send a partial report', onclick: () => finish({}) });
    status.replaceChildren('The second site, ', link, ', does not answer. Open it to accept its certificate, or allow its frame, then reload this page. ', send);
  }
  heard();

  async function finish(fromFrame) {
    if (finishing) return;
    finishing = true;
    heard(true);
    status.textContent = 'Saving results';
    await orchestratorPost();
    await chromeTop; // It waits for the speech voices, which some extra checks read.
    const body = {
      collector: COLLECTOR,
      engine: engine(),
      // What the engine checks found, and what the user agent claims (web/engine.js).
      gate: self.fpEngine ? self.fpEngine() : null,
      transport: { profile: emulationName(), platform: platformName() },
      browser: { inner_width: innerWidth, inner_height: innerHeight, challenge_page: null },
      ...fromFrame,
      resource_timing: resourceTiming(fromFrame.navigation),
      chrome: { top: await chromeTop, frame: fromFrame.chrome?.frame ?? null },
      partition: await partition,
      // The extra checks, last: after load and settling.
      ...(extra && { vendors: { ...(await vendorChecks()), ...(await frameVendors()) } }),
      // What sent the results: the page itself, or a click on the widget's checkbox.
      click: wantsClick ? { mode: 'click', ...click } : { mode: 'auto' },
    };
    if (wantsClick) {
      // The same checks before the checkbox was enabled, and what changed after (see beforeClick).
      body.before_click = before;
      body.after_click = { focus: focusState(), chrome_top: self.chromeChecks ? await self.chromeChecks() : null };
    }
    delete body.navigation;
    await fetch(`/api/session/${sid}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (wantsClick) await activationExpired();
    // A real top-level form POST: this is the "form" request kind, and it lands on the report.
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = `/c/${sid}/form`;
    const field = document.createElement('input');
    field.type = 'hidden'; field.name = 'done'; field.value = '1';
    form.append(field);
    document.body.append(form);
    form.submit();
  }

  addEventListener('message', (e) => {
    if (e.origin !== frameOrigin || e.source !== iframe.contentWindow) return;
    const m = e.data;
    if (finishing && m.type !== 'vendors') return;
    heard(m.type === 'done');
    if (m.type === 'params') {
      const page = { url: location.origin, width: innerWidth, height: innerHeight, visible: document.visibilityState, referrer: document.referrer };
      iframe.contentWindow.postMessage({ type: 'params', page }, frameOrigin);
    }
    if (m.type === 'progress') status.textContent = `Running check ${m.done} of ${m.total}: ${m.name.replaceAll('_', ' ')}`;
    if (m.type === 'done') readyToSend().then(() => finish(m.data));
    if (m.type === 'armed') { if (wantsClick) { before.frame_focus = m.focus; if (extra) before.vendors = { ...before.vendors, ...m.vendors }; } onArmed(); }
    if (m.type === 'vendors') onFrameVendors(m.vendors);
    if (m.type === 'clicked' && !click) { click = m.click; clickedAt = performance.now(); onClicked(); }
  });

  const iframe = document.createElement('iframe');
  iframe.src = `${frameOrigin}/c/${sid}/iframe.html`;
  iframe.width = 300;
  iframe.height = 65;
  iframe.title = 'Browser checks';
  document.getElementById('widget').append(iframe);
})();
