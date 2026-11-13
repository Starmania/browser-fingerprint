// Swagger-style behaviour for /api/docs: collapsible tags and operations, Try it out, Execute,
// and the live response of the chosen server.
(() => {
  const server = document.getElementById('server');
  const el = (tag, attrs = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), attrs);
    n.append(...kids);
    return n;
  };
  const pretty = (text) => {
    try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
  };

  for (const t of document.querySelectorAll('.tag-toggle')) {
    t.addEventListener('click', () => {
      const open = t.getAttribute('aria-expanded') !== 'true';
      t.setAttribute('aria-expanded', String(open));
      t.closest('.tag').querySelector('.tag-body').hidden = !open;
    });
  }

  for (const op of document.querySelectorAll('.op')) {
    const summary = op.querySelector('.op-summary');
    const body = op.querySelector('.op-body');
    const inputs = [...body.querySelectorAll('input, textarea')];
    const defs = body.querySelector('.responses-def');

    const tryBtn = el('button', { type: 'button', className: 'btn try', textContent: 'Try it out' });
    const head = el('div', { className: 'section-head' }, el('h4', { textContent: inputs.length ? 'Parameters' : 'No parameters' }), tryBtn);
    body.prepend(head);
    for (const h of body.querySelectorAll('.params h4')) if (h.textContent === 'Parameters') h.remove();

    const exec = el('button', { type: 'button', className: 'btn execute', textContent: 'Execute', hidden: true });
    const clear = el('button', { type: 'button', className: 'btn clear', textContent: 'Clear', hidden: true });
    const actions = el('div', { className: 'actions' }, exec, clear);
    const live = el('div', { className: 'live', hidden: true });
    defs.before(actions, live);

    summary.addEventListener('click', () => {
      const open = summary.getAttribute('aria-expanded') !== 'true';
      summary.setAttribute('aria-expanded', String(open));
      op.classList.toggle('open', open);
      body.hidden = !open;
    });

    tryBtn.addEventListener('click', () => {
      const on = !op.classList.contains('trying');
      op.classList.toggle('trying', on);
      tryBtn.textContent = on ? 'Cancel' : 'Try it out';
      tryBtn.classList.toggle('cancel', on);
      for (const i of inputs) i.disabled = !on;
      exec.hidden = !on;
      if (!on) { clear.hidden = true; live.hidden = true; }
    });

    clear.addEventListener('click', () => { live.hidden = true; live.replaceChildren(); clear.hidden = true; });

    exec.addEventListener('click', async () => {
      const values = Object.fromEntries(inputs.map((i) => [i.name, i.value.trim()]));
      let path = op.dataset.path;
      let missing = false;
      for (const i of inputs.filter((i) => i.tagName === 'INPUT' && path.includes(`{${i.name}}`))) {
        i.classList.toggle('invalid', !values[i.name]);
        missing ||= !values[i.name];
        path = path.replace(`{${i.name}}`, encodeURIComponent(values[i.name]));
      }
      if (missing) return;
      const base = server.value;
      const method = op.dataset.method;
      live.hidden = false;
      clear.hidden = false;
      live.replaceChildren(el('p', { className: 'loading', textContent: 'Loading…' }));
      if (method === 'WS') return live.replaceChildren(...await socket(base, path, values.message));

      const url = base + path;
      const curl = [`curl -X '${method}' \\`, `  '${url}' \\`, `  -H 'accept: application/json'`];
      const init = { method, cache: 'no-store' };
      if (method === 'POST') {
        init.body = values.body || '{}';
        init.headers = { 'content-type': 'application/json' };
        curl[curl.length - 1] += ' \\';
        curl.push(`  -H 'Content-Type: application/json' \\`, `  -d '${init.body}'`);
      }
      let code, text, headers;
      try {
        const r = await fetch(url, init);
        code = String(r.status);
        text = pretty(await r.text());
        headers = [...r.headers].map(([k, v]) => `${k}: ${v}`).join('\n');
      } catch (e) {
        code = 'Undocumented';
        text = `Failed to fetch: ${e.message}`;
        headers = '';
      }
      live.replaceChildren(...result(curl.join('\n'), url, code, text, headers));
    });
  }

  function result(curl, url, code, text, headers) {
    const details = el('td');
    if (text) details.append(el('h5', { textContent: 'Response body' }), el('pre', { className: 'code', textContent: text }));
    if (headers) details.append(el('h5', { textContent: 'Response headers' }), el('pre', { className: 'code', textContent: headers }));
    return [
      el('h5', { textContent: 'Curl' }), el('pre', { className: 'code', textContent: curl }),
      el('h5', { textContent: 'Request URL' }), el('pre', { className: 'code url', textContent: url }),
      el('h4', { textContent: 'Server response' }),
      el('table', {}, el('tr', {}, el('th', { textContent: 'Code' }), el('th', { textContent: 'Details' })),
        el('tr', {}, el('td', { className: 'status', textContent: code }), details)),
    ];
  }

  async function socket(base, path, message) {
    const url = base.replace(/^https/, 'wss') + path;
    const log = [];
    const t0 = performance.now();
    const stamp = () => `${(performance.now() - t0).toFixed(1)} ms`;
    const code = await new Promise((resolve) => {
      let ws, sent = 0;
      const timer = setTimeout(() => { try { ws.close(); } catch { /* closed */ } resolve('Timed out'); }, 5000);
      const done = (c) => { clearTimeout(timer); resolve(c); };
      try { ws = new WebSocket(url); } catch (e) { log.push(e.message); return done('Error'); }
      const send = () => { sent++; ws.send(message); log.push(`${stamp()}  → ${message}`); };
      ws.onopen = () => { log.push(`${stamp()}  open`); send(); };
      ws.onmessage = (e) => {
        log.push(`${stamp()}  ← ${e.data}`);
        if (sent < 6) send(); else { ws.close(1000); }
      };
      ws.onerror = () => { log.push(`${stamp()}  error`); };
      ws.onclose = (e) => { log.push(`${stamp()}  close ${e.code}`); done(sent ? '101' : 'Error'); };
    });
    const curl = [`curl --http1.1 -i -N \\`, `  -H 'Connection: Upgrade' -H 'Upgrade: websocket' \\`, `  -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' \\`, `  -H 'Origin: ${base}' \\`, `  '${base}${path}'`];
    return result(curl.join('\n'), url, code, log.join('\n'), '');
  }
})();
