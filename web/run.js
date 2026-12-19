// Top-level page. Plays the part a widget loader and a challenge page's orchestrator play, so that
// each profile timing has something real to measure, and triggers the requests only a top-level
// document can make.
(() => {
  const loaderStart = Date.now();
  const { sid, cross } = document.body.dataset;
  const frameOrigin = `https://${cross}`;
  const status = document.getElementById('status');
  const since = () => Date.now() - loaderStart;
  const timeline = { implicit_render: since() };
  // Chrome-specific checks on the top-level page (web/chrome.js); the frame runs the same ones.
  const chromeTop = self.chromeChecks ? self.chromeChecks() : Promise.resolve(null);

  const entry = (kind) => performance.getEntriesByType('resource').find((e) => e.name.includes(`/c/${sid}/${kind}`));
  timeline.script_fetch = entry('script.js')?.startTime ?? null;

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

  async function orchestrator() {
    const begun = performance.now();
    const a = performance.now();
    const summary = JSON.stringify({ title: document.title, nodes: document.getElementsByTagName('*').length });
    const b = performance.now();
    const built = performance.now();
    await post(`/c/${sid}/orchestrator_post`, summary, 'p' + sid.slice(0, 8));
    const sent = performance.now();
    const created = performance.now();
    return {
      intervals: {
        initialise: Math.round(a - begun), handoff: Math.round(b - a),
        collect: Math.round(built - b), send: Math.round(sent - b),
      },
      program_startup_ms: Math.round(performance.now() - created),
    };
  }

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

  // A challenge page's orchestrator renders its widget only once its first response has arrived.
  // This plays that order: the clock starts with the orchestrator, and a second widget frame, which
  // only does the handshake, is rendered when the orchestrator's POST returns.
  async function challengePage() {
    const begun = Date.now();
    const at = () => Date.now() - begun;
    const orch = await orchestrator();
    const t = { script_fetch: timeline.script_fetch, implicit_render: at() };
    t.render_start = at();
    const frame = document.createElement('iframe');
    frame.src = `${frameOrigin}/c/${sid}/iframe.html?handshake`;
    frame.width = 300;
    frame.height = 65;
    frame.title = 'Browser checks, as on a challenge page';
    // Off screen: it only times its handshake, and a second checkbox on the page would be confusing.
    frame.className = 'offscreen';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    await new Promise((resolve) => {
      const done = setTimeout(resolve, 3000);
      const on = (e) => {
        if (e.origin !== frameOrigin || e.source !== frame.contentWindow) return;
        const m = e.data;
        if (m.type === 'init') t.init_start = at();
        if (m.type === 'params') {
          t.params_start = at();
          t.collect_start = at();
          frame.contentWindow.postMessage({ type: 'params', page: { url: location.origin, width: innerWidth, height: innerHeight, visible: document.visibilityState, referrer: document.referrer } }, frameOrigin);
          t.sent = at();
        }
        if (m.type === 'handshake_done') { clearTimeout(done); removeEventListener('message', on); resolve(); }
      };
      addEventListener('message', on);
      document.getElementById('widget').append(frame);
      t.render_end = at();
    });
    // Its timings are taken; it has nothing to show.
    frame.remove();
    return { orch, timeline: t };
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

  // The checks a driver's own activity or the click itself can change run twice: here, once the
  // widget is done and before its checkbox is enabled, and again when the results are sent. What a
  // driver injects while it looks for the box, and the focus a click brings, show in the difference.
  const before = {};
  // Replicas of other sites' and products' checks (web/vendors/), each with its exact output.
  // epsilonscan.to's runs first, then BotRefund's, in the order they were added.
  async function vendorChecks() {
    return {
      epsilon: self.epsilonChecks ? await self.epsilonChecks() : null,
      botrefund: self.botrefundChecks ? await self.botrefundChecks() : null,
    };
  }
  // Brotector's runs in the widget frame (web/vendors/brotector/), which reports it when asked.
  let onFrameVendors = () => {};
  const frameVendors = () => new Promise((resolve) => {
    const done = setTimeout(() => resolve({}), 2000);
    onFrameVendors = (v) => { clearTimeout(done); resolve(v || {}); };
    iframe.contentWindow.postMessage({ type: 'vendors' }, frameOrigin);
  });
  async function beforeClick() {
    status.textContent = 'Running the last checks';
    before.focus = focusState();
    before.vendors = await vendorChecks();
  }

  // Results leave the browser only with consent: a trusted click on the widget's checkbox, which the
  // frame reports (web/frame.js), or ?auto in the URL for unattended runs.
  const auto = new URLSearchParams(location.search).has('auto');
  let clickedAt = -Infinity;
  let click = null;
  let onClicked;
  const clicked = new Promise((resolve) => { onClicked = resolve; });
  // The frame says when its checkbox is ready, with what its vendors saw by then.
  let onArmed;
  const armed = new Promise((resolve) => { onArmed = resolve; });
  function whenAllowed() {
    // With no click to wait for, wait for the frame to be ready, so its vendors have started.
    if (auto) return Promise.race([armed, new Promise((r) => setTimeout(r, 5000))]);
    // Ask for the click only once the frame has enabled the box: a click before that is lost.
    return armed.then(askForClick);
  }
  function askForClick() {
    const note = document.createElement('small');
    note.className = 'auto-note';
    note.append('Add ', Object.assign(document.createElement('code'), { textContent: '?auto' }), ' to the URL to send results without this click.');
    status.replaceChildren('Checks finished. Nothing has been saved yet. Tick “Verify you are human” to send them.', note);
    return clicked;
  }

  // A navigation made while the click's transient activation lasts carries Sec-Fetch-User: ?1, which
  // an unattended run's form never does. Wait it out so both runs record the same form request.
  async function activationExpired() {
    const ua = navigator.userActivation;
    const deadline = performance.now() + 10000; // Browsers keep activation for about 5 seconds.
    while (ua ? ua.isActive : !auto && performance.now() < clickedAt + 6000) {
      if (performance.now() > deadline) break;
      status.textContent = 'Saving results';
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  async function finish(fromFrame) {
    status.textContent = 'Saving results';
    const { orch, timeline: challengeTimeline } = await challengePage();
    const callbackBegan = performance.now();
    await new Promise((r) => setTimeout(r, 0));
    orch.callback_ms = Math.round(performance.now() - callbackBegan);
    const body = {
      engine: engine(),
      // What the engine checks found, and what the user agent claims (web/engine.js).
      gate: self.fpEngine ? self.fpEngine() : null,
      transport: { profile: emulationName(), platform: platformName() },
      browser: { inner_width: innerWidth, inner_height: innerHeight, challenge_page: null },
      timeline,
      challenge_page_timeline: challengeTimeline,
      orchestrator: orch,
      ...fromFrame,
      resource_timing: resourceTiming(fromFrame.navigation),
      chrome: { top: await chromeTop, frame: fromFrame.chrome?.frame ?? null },
      partition: await partition,
      // Other sites' and products' checks, last as they run them: after load and settling.
      vendors: { ...(await vendorChecks()), ...(await frameVendors()) },
      // The same checks before the checkbox was enabled, and what changed after (see beforeClick).
      before_click: before,
      after_click: { focus: focusState(), chrome_top: self.chromeChecks ? await self.chromeChecks() : null },
      // How the results were allowed out: the widget's checkbox, or ?auto with no click.
      click: auto ? { mode: 'auto' } : { mode: 'click', ...click },
    };
    delete body.navigation;
    await fetch(`/api/session/${sid}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    await activationExpired();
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
    if (m.type === 'init') timeline.init_start = since();
    if (m.type === 'params') {
      timeline.params_start = since();
      timeline.collect_start = since();
      const page = { url: location.origin, width: innerWidth, height: innerHeight, visible: document.visibilityState, referrer: document.referrer };
      iframe.contentWindow.postMessage({ type: 'params', page }, frameOrigin);
      timeline.sent = since();
    }
    if (m.type === 'progress') status.textContent = `Running check ${m.done} of ${m.total}: ${m.name.replaceAll('_', ' ')}`;
    if (m.type === 'done') beforeClick().then(() => { iframe.contentWindow.postMessage({ type: 'arm' }, frameOrigin); return whenAllowed(); }).then(() => finish(m.data));
    if (m.type === 'armed') { before.frame_focus = m.focus; before.vendors = { ...before.vendors, ...m.vendors }; onArmed(); }
    if (m.type === 'vendors') onFrameVendors(m.vendors);
    if (m.type === 'clicked' && !click) { click = m.click; clickedAt = performance.now(); onClicked(); }
  });

  timeline.render_start = since();
  const iframe = document.createElement('iframe');
  iframe.src = `${frameOrigin}/c/${sid}/iframe.html`;
  iframe.width = 300;
  iframe.height = 65;
  iframe.title = 'Browser checks';
  document.getElementById('widget').append(iframe);
  timeline.render_end = since();
})();
