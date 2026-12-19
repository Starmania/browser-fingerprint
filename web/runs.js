// The saved runs (/runs) and one run (/runs/<run>), from /api/results. Every value from a capture is
// written with textContent.
(() => {
  const run = document.body.dataset.run;
  const $ = (id) => document.getElementById(id);
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
    return e;
  };
  const figure = (term, value) => el('div', {}, el('dt', { text: term }), el('dd', { text: String(value) }));
  const kind = (n) => (/^(bun|node|deno)-/.test(n) ? 'JS driver' : /^pyu?-/.test(n) ? 'Python driver' : 'run by hand')
    + (/headless|shell/.test(n) ? ', headless' : /headed/.test(n) ? ', headed' : '');
  // How the results left the page: the widget's checkbox (and how the driver reached it), or ?auto.
  const clickNote = (c) => (!c.click ? '' : c.click.mode === 'auto' ? ' · no click (?auto)'
    : ` · clicked${c.clicked_by ? ` by ${c.clicked_by}` : ''}, held ${c.click.held_ms ?? '?'} ms`);
  const checks = (r) => ['network', 'page', 'Chrome features', r.has_epsilon && 'epsilonscan.to', r.has_botrefund && 'BotRefund', r.has_brotector && 'Brotector'].filter(Boolean).join(', ');

  fetch('/api/results').then((r) => { if (!r.ok) throw new Error(r.status === 404 ? 'No results.json yet: run tools/results_site.py.' : `HTTP ${r.status}`); return r.json(); })
    .then((data) => { $('status').hidden = true; run ? showRun(data) : showIndex(data); })
    .catch((e) => { $('status').textContent = `Could not load the results. ${e.message}`; });

  function showIndex(data) {
    const all = data.runs.reduce((n, r) => n + r.clients.length, 0);
    $('figures').append(figure('Runs', data.runs.length), figure('Client sessions ranked', all),
      figure('Newest with every check', data.runs.find((r) => r.has_botrefund)?.name ?? '—'));
    $('runs-table').append(
      el('thead', {}, el('tr', {}, ['Run', 'Chromium clients', 'By hand', 'Perfect automation', 'Automation caught', 'Failed targets', 'Checks'].map((h) => el('th', { scope: 'col', text: h })))),
      el('tbody', {}, data.runs.map((r) => {
        const n = (t) => r.clients.filter((c) => c.tier === t).length;
        return el('tr', {},
          el('th', { scope: 'row' }, el('a', { href: `/runs/${encodeURIComponent(r.name)}`, text: r.name }), el('code', { text: `Chromium ${r.chromium}` })),
          el('td', { text: String(r.clients.length) }), el('td', { text: String(n(1)) }), el('td', { text: String(n(2)) }),
          el('td', { text: String(r.clients.filter((c) => !c.hand && c.caught.length).length) }), el('td', { text: String(r.failures.length) }),
          el('td', { class: 'how', text: checks(r) }));
      })));
    $('index').hidden = false;
  }

  function showRun(data) {
    const r = data.runs.find((x) => x.name === run);
    if (!r) { $('status').hidden = false; $('status').textContent = 'This run has no ranking in results.json.'; return; }
    const n = (t) => r.clients.filter((c) => c.tier === t).length;
    $('figures').append(
      figure('Chromium clients', `${r.clients.length}, against plain Chrome ${r.chromium}`),
      figure('Run by hand', n(1)), figure('Perfect automation', n(2)),
      figure('Automation a site check catches', r.clients.filter((c) => !c.hand && c.caught.length).length),
      figure('BotRefund would rule BOT', r.has_botrefund ? r.clients.filter((c) => c.votes?.direct).length : 'not measured'),
      figure('Targets that sent nothing', r.failures.length));
    $('who').textContent = `Plain Chrome: JA4 ${r.base_nav.ja4} · HTTP/2 ${r.base_nav.akamai}`
      + (r.real ? ` · harness artifacts checked against ${r.real}` : '') + ` · checks: ${checks(r)}`;
    const state = { q: '', uncaught: false };
    $('q').oninput = (e) => { state.q = e.target.value.trim().toLowerCase(); render(); };
    $('uncaught').onchange = (e) => { state.uncaught = e.target.checked; render(); };
    function render() {
      const shown = r.clients.filter((c) => (!state.q || JSON.stringify(c).toLowerCase().includes(state.q)) && (!state.uncaught || !c.caught.length));
      ranking(r, data.tiers, shown);
      grid(r, data.tiers, shown);
    }
    render();
    failures(r);
    for (const id of ['ranking', 'grid', 'failures']) $(id).hidden = false;
  }

  const list = (items) => (items == null ? el('p', { class: 'meta', text: 'Not measured in this run' })
    : items.length ? el('ul', {}, items.map((t) => el('li', { text: t }))) : el('p', { class: 'meta', text: 'Nothing' }));

  // What sets the client apart first, marked; the checks that found nothing folded into one line.
  function findings(c, r) {
    const v = c.votes;
    const page = c.page_values ? c.page_values.map((x) => `${x.key}: ${x.client} (Chrome: ${x.chrome})`) : c.page;
    const verdict = v && (v.direct ? 'BOT: direct automation' : v.tamper_axis >= 60 ? `Execution tamper ${v.tamper_axis}` : null);
    const botrefund = v ? [...(verdict ? [verdict] : []), ...v.tamper.map((t) => `vote: ${t}`), ...(c.botrefund || [])] : null;
    const sections = [
      ['Claims', c.identity],
      ['TLS (JA4)', c.nav.ja4 === r.base_nav.ja4 ? [] : [`${c.nav.ja4} (Chrome: ${r.base_nav.ja4})`]],
      ['HTTP/2', c.nav.akamai === r.base_nav.akamai ? [] : [`${c.nav.akamai} (Chrome: ${r.base_nav.akamai})`]],
      ['Header order', c.headers],
      ['Page measurements', page],
      ['Chrome features', c.chrome_all],
      ['epsilonscan.to', c.epsilon],
      ['BotRefund', botrefund],
      ['Brotector', c.brotector ? c.brotector.names.map((n) => n) : null],
    ];
    const found = sections.filter(([, xs]) => xs?.length);
    const same = sections.filter(([, xs]) => xs && !xs.length).map(([t]) => t);
    const unmeasured = sections.filter(([, xs]) => xs == null).map(([t]) => t);
    return el('details', {}, el('summary', { text: found.length ? `Findings (${found.map(([t]) => t).join(', ')})` : 'Findings (none)' }),
      el('p', { class: 'meta', text: `Claims ${c.claim || '—'}` }),
      found.length ? el('dl', { class: 'kv findings' }, found.flatMap(([t, xs]) => [el('dt', { text: t }), el('dd', { class: 'differs' }, list(xs))])) : null,
      same.length ? el('p', { class: 'meta', text: `Same as Chrome: ${same.join(', ')}${v ? ` (BotRefund: tamper ${v.tamper_axis}, AI agent ${v.ai_agent_axis})` : ''}.` }) : null,
      unmeasured.length ? el('p', { class: 'meta', text: `Not measured: ${unmeasured.join(', ')}.` }) : null,
      c.artifacts.length ? el('p', { class: 'meta', text: `Not counted: ${c.artifacts.join(', ')} (harness artifacts).` }) : null,
    );
  }

  function ranking(r, tiers, shown) {
    const out = [];
    for (const t of [1, 2, 3]) {
      const group = shown.filter((c) => c.tier === t);
      out.push(el('h3', { class: 'tier', text: `${tiers[t]} (${group.length})` }));
      if (!group.length) { out.push(el('p', { class: 'meta', text: 'None' })); continue; }
      out.push(el('div', { class: 'scroll' }, el('table', { class: 'facts rank-table' },
        el('thead', {}, el('tr', {}, ['#', 'Client', 'Caught by', 'Differences', ''].map((h) => el('th', { scope: 'col', text: h })))),
        el('tbody', {}, group.map((c) => el('tr', {},
          el('td', { class: 'num', text: String(c.rank) }),
          el('th', { scope: 'row' },
            el('a', { href: `/runs/${encodeURIComponent(r.name)}/${encodeURIComponent(c.name)}`, text: c.name }),
            el('small', { text: kind(c.name) + (c.artifacts.length ? ` · ${c.artifacts.join(', ')}` : '') + clickNote(c) })),
          el('td', { class: c.caught.length ? 'differs' : 'clean' }, c.caught.length ? el('ul', { class: 'caught' }, c.caught.map((x) => el('li', { text: x }))) : (t === 1 && c.name === 'chrome' ? 'the reference' : 'not caught')),
          el('td', { class: 'num' }, el('span', { class: 'meter', style: `--w:${Math.min(100, c.differences * 2)}%` }), String(c.differences)),
          el('td', {}, findings(c, r)),
        ))))));
    }
    $('tiers').replaceChildren(...out);
  }

  function grid(r, tiers, shown) {
    const net = (c, layer) => c.network.find((x) => x.startsWith(layer));
    const cols = [
      ['Claims', (c) => (c.identity.length ? ['bad', c.identity.length] : ['ok', '✓'])],
      ['TLS', (c) => (net(c, 'TLS') ? ['warn', net(c, 'TLS').split(' ')[1]] : ['ok', '✓'])],
      ['HTTP/2', (c) => (net(c, 'HTTP/2') ? ['warn', net(c, 'HTTP/2').split(' ')[1]] : ['ok', '✓'])],
      ['Headers', (c) => (net(c, 'header order') ? ['warn', net(c, 'header order').split(' ')[2]] : ['ok', '✓'])],
      ['Page', (c) => (c.page.length ? ['warn', c.page.length] : ['ok', '✓'])],
      ['Chrome features', (c) => (c.chrome_all == null ? ['na', '—'] : c.chrome_all.length ? ['warn', c.chrome_all.length] : ['ok', '✓'])],
      ['epsilonscan.to', (c) => {
        if (c.epsilon == null) return ['na', '—'];
        const n = c.epsilon.filter((e) => !(c.artifacts.length && e === 'visible but not focused')).length;
        return n ? ['bad', n] : ['ok', '✓'];
      }],
      ['Brotector', (c) => (!c.brotector ? ['na', '—'] : c.brotector.avg_score > 0.4 ? ['bad', c.brotector.avg_score] : c.brotector.avg_score > 0 ? ['warn', c.brotector.avg_score] : ['ok', '✓'])],
      ['BotRefund', (c) => (!c.votes ? ['na', '—'] : c.votes.direct ? ['bad', 'BOT'] : c.votes.tamper_axis >= 60 ? ['bad', c.votes.tamper_axis] : c.votes.tamper_axis ? ['warn', c.votes.tamper_axis] : ['ok', '✓'])],
      ['Tells', (c) => ((c.tells || []).length ? ['bad', c.tells.length] : ['ok', '✓'])],
    ];
    const body = [];
    for (const t of [1, 2, 3]) {
      const group = shown.filter((c) => c.tier === t);
      if (!group.length) continue;
      body.push(el('tr', { class: 'tier-row' }, el('th', { colspan: String(cols.length + 2), scope: 'colgroup', text: tiers[t] })));
      for (const c of group) {
        body.push(el('tr', {}, el('td', { class: 'num', text: String(c.rank) }),
          el('th', { scope: 'row' }, el('a', { href: `/runs/${encodeURIComponent(r.name)}/${encodeURIComponent(c.name)}`, text: c.name })),
          cols.map(([, f]) => { const [cls, txt] = f(c); return el('td', { class: `cell ${cls}`, text: String(txt) }); })));
      }
    }
    $('grid-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: '#' }), el('th', { scope: 'col', text: 'Client' }), cols.map(([h]) => el('th', { scope: 'col', class: 'cell', text: h })))),
      el('tbody', {}, body));
  }

  function failures(r) {
    const dl = $('failures-list');
    if (!r.failures.length) { dl.replaceWith(el('p', { class: 'meta', text: 'None recorded (or the run has no run.log).' })); return; }
    dl.append(...r.failures.flatMap(([name, why]) => [el('dt', { text: name }), el('dd', {}, el('code', { text: why || '' }))]));
  }
})();
