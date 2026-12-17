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

  function resourceTiming() {
    const cors = entry('script.js');
    return {
      phases: phases([entry('script.js'), entry('cors_script.js'), entry('orchestrator.js'), entry('page_image.png'), entry('orchestrator_post')]),
      navigation: phases(performance.getEntriesByType('navigation')),
      sizes_exposed: !!cors && (cors.encodedBodySize > 0 || cors.transferSize > 0),
    };
  }

  function engine() {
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

  // Results leave the browser only with consent: a click on the button, or ?auto in the URL for
  // unattended runs.
  const auto = new URLSearchParams(location.search).has('auto');
  let clickedAt = -Infinity;
  function whenAllowed() {
    if (auto) return Promise.resolve();
    const button = document.getElementById('send');
    const note = document.createElement('small');
    note.className = 'auto-note';
    note.append('Add ', Object.assign(document.createElement('code'), { textContent: '?auto' }), ' to the URL to send results without this click.');
    status.replaceChildren('Checks finished. Nothing has been saved yet.', note);
    button.hidden = false;
    button.focus();
    return new Promise((resolve) => button.addEventListener('click', () => { clickedAt = performance.now(); button.disabled = true; resolve(); }, { once: true }));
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
    const orch = await orchestrator();
    const callbackBegan = performance.now();
    await new Promise((r) => setTimeout(r, 0));
    orch.callback_ms = Math.round(performance.now() - callbackBegan);
    const body = {
      engine: engine(),
      transport: { profile: emulationName(), platform: platformName() },
      browser: { inner_width: innerWidth, inner_height: innerHeight, challenge_page: null },
      timeline,
      orchestrator: orch,
      resource_timing: resourceTiming(),
      ...fromFrame,
      chrome: { top: await chromeTop, frame: fromFrame.chrome?.frame ?? null },
      partition: await partition,
      // One site's own checks (web/epsilon.js), run last as it runs them: after load and settling.
      epsilon: self.epsilonChecks ? await self.epsilonChecks() : null,
      // One bot-detection product's checks (web/botrefund.js), after epsilon's for the same reason.
      botrefund: self.botrefundChecks ? await self.botrefundChecks() : null,
    };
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
    if (m.type === 'done') whenAllowed().then(() => finish(m.data));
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
