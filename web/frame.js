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
    const label = document.getElementById('box').getBoundingClientRect();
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

  addEventListener('message', (e) => {
    if (e.origin !== parentOrigin || e.data.type !== 'params') return;
    if (handshakeOnly) send({ type: 'handshake_done' });
    else run(e.data.page);
  });
  send({ type: 'params' });
})();
