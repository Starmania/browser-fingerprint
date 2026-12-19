// Cross-site iframe. Runs the checks here because this is where a challenge widget runs them, and
// where partitioning and third-party rules apply.
(() => {
  const boot = performance.now();
  const { sid, primary, stun } = document.body.dataset;
  const parentOrigin = `https://${primary}`;
  const send = (m) => parent.postMessage(m, parentOrigin);
  const afterBoot = performance.now();
  // The second widget, rendered the way a challenge page's orchestrator renders one, only plays the
  // handshake: its timestamps are all the run page measures from it.
  const handshakeOnly = new URLSearchParams(location.search).has('handshake');

  // The checkbox lives in a closed shadow root, as a challenge widget's does: a page script can't
  // reach it, so an automation tool has to find its own way in, or click by position.
  const root = document.getElementById('widget-host').attachShadow({ mode: 'closed' });
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = '/static/style.css';
  const box = document.createElement('label');
  box.id = 'box';
  const check = document.createElement('input');
  check.id = 'check';
  check.type = 'checkbox';
  check.disabled = true;
  box.append(check, Object.assign(document.createElement('span'), { textContent: 'Verify you are human' }));
  root.append(sheet, box);
  send({ type: 'init' });

  // The storage partitioning check: a frame back on the main site, nested in this one (web/partition.js).
  const nested = document.createElement('iframe');
  nested.src = `${parentOrigin}/static/partition.html`;
  nested.setAttribute('aria-hidden', 'true');
  nested.tabIndex = -1;
  nested.className = 'offscreen';
  nested.width = 1;
  nested.height = 1;
  document.body.append(nested);

  function xhr(url, body) {
    return new Promise((resolve) => {
      const x = new XMLHttpRequest();
      x.open('POST', url);
      x.setRequestHeader('x-fp-token', 'c' + sid.slice(0, 8));
      x.setRequestHeader('x-fp-attempt', '0');
      x.onloadend = () => resolve(x.status);
      x.send(body);
    });
  }

  const openWebSocket = () => new Promise((resolve) => {
    const ws = new WebSocket(`wss://${location.host}/c/${sid}/websocket`);
    ws.onopen = () => { ws.close(); resolve(true); };
    ws.onerror = () => resolve(false);
    setTimeout(() => resolve(false), 3000);
  });

  async function run(pageSignals) {
    const merged = performance.now();
    const builderEntry = performance.now();
    const summary = JSON.stringify({ ua: navigator.userAgent, width: innerWidth, height: innerHeight, page: pageSignals });
    const built = performance.now();
    await xhr(`/c/${sid}/challenge_post`, summary);
    const posted = performance.now();
    const intervals = {
      initialise: Math.round(afterBoot - boot), handoff: Math.round(builderEntry - merged),
      collect: Math.round(built - builderEntry), send: Math.round(posted - builderEntry),
    };

    // "Program" here is the server's response above. The first check starts once it has returned.
    const programArrived = performance.now();
    const websocket = openWebSocket();
    const result = await window.runProbes({
      sid, stun, pageSignals,
      onStart: (name, done, total) => send({ type: 'progress', name, done, total }),
    });
    const startup_ms = Math.round(result.firstStart - programArrived);
    const pendingBegan = performance.now();
    await Promise.allSettled([websocket, result.pending]);
    const pending_ms = Math.round(performance.now() - pendingBegan);

    const chromeFrame = self.chromeChecks ? await self.chromeChecks() : null;
    const label = box.getBoundingClientRect();
    // This frame's own document fetch, which is the navigation cfsolve's resource_timing describes.
    const nav = performance.getEntriesByType('navigation')[0];
    send({
      type: 'done',
      data: {
        intervals,
        interaction: {
          width: innerWidth, height: innerHeight,
          checkbox: { x: label.x, y: label.y, width: label.width, height: label.height },
          ready_delay_ms: Math.round(boot),
          device_pixel_ratio: devicePixelRatio,
          touch: navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches,
        },
        second: {
          facts: result.facts,
          document: { shadow_root: result.shadowRoot },
          image: result.image,
          durations: result.durations,
          startup_ms,
          pending_ms,
        },
        probes: result.values,
        navigation: nav ? {
          startTime: nav.startTime, requestStart: nav.requestStart, responseStart: nav.responseStart,
          responseEnd: nav.responseEnd, loadEventEnd: nav.loadEventEnd, duration: nav.duration,
        } : null,
        chrome: { frame: chromeFrame },
      },
    });
  }

  // Focus, visibility and activation, which a click changes: read when the box is ready, before it.
  const focusState = () => ({
    has_focus: document.hasFocus(), visibility: document.visibilityState,
    active_element: document.activeElement?.tagName ?? null,
    user_activation: navigator.userActivation ? { has_been_active: navigator.userActivation.hasBeenActive, is_active: navigator.userActivation.isActive } : null,
  });

  // Vendor replicas that watch the frame while a driver works in it (web/vendors/): loaded only now,
  // after this frame's own checks, because they patch built-ins those checks read.
  const loadScript = (src) => new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = s.onerror = resolve;
    document.head.append(s);
  });
  async function startVendors() {
    await loadScript('/static/vendors/brotector/run.js');
    if (self.brotectorStart) await self.brotectorStart();
  }
  const frameVendors = () => ({ brotector: self.brotectorChecks ? self.brotectorChecks() : null });

  // Once the checks are done, the checkbox takes the click that sends the results. Only a trusted
  // click counts: a script calling click() or dispatching an event is recorded and ignored.
  function armCheckbox() {
    const armedAt = performance.now();
    let moves = 0;
    let down = null;
    let untrusted = 0;
    const onMove = (e) => { if (e.isTrusted) moves++; };
    addEventListener('pointermove', onMove, { passive: true });
    check.addEventListener('pointerdown', (e) => { if (e.isTrusted) down = { at: performance.now(), x: e.clientX, y: e.clientY, type: e.pointerType }; });
    check.addEventListener('click', (e) => {
      if (!e.isTrusted) {
        untrusted++;
        e.preventDefault();
        return;
      }
      const now = performance.now();
      const r = check.getBoundingClientRect();
      // A click with no pointer before it came from the keyboard (Space on the focused box).
      const pointer = down && now - down.at < 2000;
      check.disabled = true;
      removeEventListener('pointermove', onMove);
      send({
        type: 'clicked',
        click: {
          via: pointer ? 'pointer' : 'keyboard',
          pointer_type: pointer ? down.type : null,
          // Where on the box, from its top left corner, in CSS pixels.
          at: pointer ? [Math.round((e.clientX - r.x) * 10) / 10, Math.round((e.clientY - r.y) * 10) / 10] : null,
          box: [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10],
          held_ms: pointer ? Math.round(now - down.at) : null,
          moves_before: moves,
          untrusted_before: untrusted,
          ms_after_armed: Math.round(now - armedAt),
          ms_after_load: Math.round(now),
        },
      });
    });
    check.disabled = false;
    send({ type: 'armed', focus: focusState(), vendors: frameVendors() });
  }

  addEventListener('message', (e) => {
    if (e.origin !== parentOrigin || !['params', 'arm', 'vendors'].includes(e.data.type)) return;
    // The parent runs its before-click checks, then says when the box may take the click. Vendors
    // that watch the frame start first (startVendors); the parent asks for their findings at the end.
    if (e.data.type === 'arm' && !handshakeOnly) { startVendors().then(armCheckbox); return; }
    if (e.data.type === 'vendors' && !handshakeOnly) { send({ type: 'vendors', vendors: frameVendors() }); return; }
    if (handshakeOnly) send({ type: 'handshake_done' });
    else run(e.data.page);
  });
  send({ type: 'params' });
})();
