// Fills the "Try it" box on /api/docs with the reader's own connection, one endpoint at a time.
(() => {
  const out = document.getElementById('try-out');
  const buttons = document.querySelectorAll('[data-try]');
  let seq = 0;
  async function show(path) {
    const mine = ++seq;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.try === path));
    out.textContent = 'Loading ' + path;
    try {
      const r = await fetch(path, { cache: 'no-store' });
      const body = await r.json();
      if (mine === seq) out.textContent = (r.ok ? '' : r.status + ' ') + JSON.stringify(body, null, 2);
    } catch (e) {
      if (mine === seq) out.textContent = 'Request failed: ' + e.message;
    }
  }
  for (const b of buttons) b.addEventListener('click', () => show(b.dataset.try));
  show('/api/clean');
})();
