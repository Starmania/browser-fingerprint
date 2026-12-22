// The report of one visit: its comparison with a reference (web/compare.js), its contradictions, then
// its raw data. The reference is the dataset's closest capture, one chosen in the list (?ref=<id>),
// one kept in this browser (?ref=saved:<key>) or a file, which has no address.
(async () => {
  const { sid, from, client: clientName } = document.body.dataset;
  const R = self.fpReference, C = self.fpCompare;
  const { el, plural, fold, comparison, notes, captureNotes, headerOrder, sideBySide } = self.fpView;
  const $ = (id) => document.getElementById(id);
  const json = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };

  let session, meta, index;
  try {
    session = await json(`/api/session/${sid}`);
    meta = C.describe(session);
  } catch {
    $('title').textContent = 'This report could not be loaded';
    $('who').textContent = 'It may have expired: reports last 30 minutes. Run the test again to make a new one.';
    return;
  }
  const visit = { meta, session };
  const client = session.client ?? {};
  let indexError = '';
  try { index = await json('/api/dataset'); } catch { index = []; indexError = 'The dataset could not be loaded.'; }

  document.title = `${R.titleOf(meta)} · fingerprint report`;
  $('title').textContent = R.titleOf(meta);
  (session.tls?.ja4 ?? '').split('_').forEach((part, i) => $('ja4').append(i ? '_' : '', el('span', { className: `seg${i}`, textContent: part })));
  $('who').textContent = client.probes?.environment?.userAgent ?? session.user_agent ?? '';
  $('main').hidden = false;

  // ---- The reference ----

  const store = R.saved({
    get length() { return localStorage.length; }, key: (i) => localStorage.key(i), getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v), removeItem: (k) => localStorage.removeItem(k),
  });
  const automatic = C.pick(meta, index);
  let loaded = null; // { capture, warnings } from a file
  const select = $('reference');
  const message = (text) => { $('message').textContent = text; };

  function fillChooser(value) {
    const option = (v, text) => el('option', { value: v, textContent: text });
    const label = (m) => `${R.browserName(m)}, ${R.systemName(m.os.name, m.form)} (${R.detailOf(m)})${m.partial.length ? ', partial' : ''}`;
    const kept = store.list();
    select.replaceChildren(
      option('', automatic ? `Automatic: ${label(automatic.entry.meta)}` : 'Automatic: none is comparable'),
      ...(loaded ? [el('optgroup', { label: 'Loaded file' }, option('file', `${loaded.capture.id}: ${label(loaded.capture.meta)}`))] : []),
      ...(kept.length ? [el('optgroup', { label: 'Saved in this browser' }, kept.map(({ key, capture }) => option(`saved:${key}`, label(capture.meta))))] : []),
      ...R.choices(meta, index).map((g) => el('optgroup', { label: g.name }, g.entries.map((e) => option(e.id, label(e.meta))))),
    );
    select.value = value;
    $('remove').hidden = !value.startsWith('saved:');
  }

  // What a choice stands for: { capture, warnings }, or null when there is none.
  async function resolve(value) {
    if (value === 'file') return loaded;
    if (value.startsWith('saved:')) return store.list().find((x) => `saved:${x.key}` === value) ?? null;
    const id = value || automatic?.entry.id;
    return id && index.some((e) => e.id === id) ? { capture: await json(`/api/dataset/${encodeURIComponent(id)}`) } : null;
  }

  let turn = 0;
  async function show(value, text = '') {
    const mine = ++turn;
    let found;
    try { found = await resolve(value); } catch { found = null; text = 'This capture could not be loaded.'; }
    if (mine !== turn) return; // a later choice won
    if (!found && value) {
      text ||= 'This reference no longer exists. Showing the automatic one.';
      return show('', text);
    }
    message(text || indexError);
    fillChooser(value);
    draw(found?.capture ?? null, found?.warnings ?? [], !!value);
  }

  function draw(reference, warnings, chosen) {
    const relation = reference ? C.relate(meta, reference.meta) : null;
    let result = null;
    if (reference) {
      try { result = C.compare(visit, reference, { force: chosen }); } catch { warnings = [...warnings, 'The comparison failed: this reference or this visit is malformed.']; }
    }
    const rows = result ? R.mergeRows(result.rows) : [];
    const count = rows.filter((r) => r.status === 'differs').length;
    const forced = relation?.kind === 'none';
    $('result').textContent = !reference ? 'Nothing to compare with' : !result ? 'Not compared' : `${count ? plural(count, 'difference') : 'No differences'}${forced ? ', not comparable' : ''}`;
    $('compare').dataset.state = !result ? 'none' : forced ? 'forced' : count ? 'differs' : 'match';
    $('compare').dataset.kind = relation?.kind ?? '';
    $('reason').replaceChildren(...(reference ? [
      'Compared with ', el('b', { textContent: R.titleOf(reference.meta) }), ` (${[R.detailOf(reference.meta), reference.meta.launch === 'manual' && 'opened by hand'].filter(Boolean).join(', ')}). `] : []),
    el('span', { textContent: R.explain(meta, reference?.meta, relation?.kind, relation?.reasons, chosen) }));
    const caveats = (result?.caveats ?? []).filter((c) => !c.startsWith('not comparable')).map((c) => `${c[0].toUpperCase()}${c.slice(1)}.`);
    $('reference-notes').replaceChildren(...[notes([...warnings, ...caveats, ...(reference ? captureNotes(reference.meta, 'The reference') : [])])].filter(Boolean));
    $('rows').replaceChildren(...(result ? comparison(rows, 'This visit', 'Reference') : []));
    $('order').replaceChildren(...headerOrder([{ name: 'This visit', session }, ...(result ? [{ name: 'Reference', session: reference.session }] : [])]));
    $('side').replaceChildren(...(result ? [el('h3', { textContent: 'Side by side' }), ...sideBySide(result.rows, 'This visit', 'Reference')] : []));
  }

  const address = (value) => { const u = new URL(location.href); if (value) u.searchParams.set('ref', value); else u.searchParams.delete('ref'); return u; };
  const go = (value, text) => {
    if (value !== 'file' && address(value).href !== location.href) history.pushState(null, '', address(value));
    return show(value, text);
  };
  const asked = () => new URLSearchParams(location.search).get('ref') ?? '';
  select.onchange = () => go(select.value);
  addEventListener('popstate', () => show(asked()));

  $('load').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const file = $('file').files[0];
    $('file').value = ''; // so that the same file can be loaded again
    if (!file) return;
    try {
      if (file.size > 16 << 20) throw new Error('Too large: a capture is well under 16 MB.');
      loaded = R.read(await file.text(), file.name);
    } catch (e) { message(`${file.name}: ${e.message}`); return; }
    await go('file', `Loaded ${file.name}. It stays in this browser.`);
  };
  $('save').onclick = async () => {
    try {
      const { ip, ...kept } = session;
      store.save({ format: 1, meta, session: kept });
      fillChooser(select.value);
      message('Saved in this browser. It is in the list on any later report.');
    } catch (e) { message(e.message); }
  };
  $('remove').onclick = async () => {
    store.remove(select.value.slice('saved:'.length));
    await go('', 'Removed.');
    select.focus();
  };

  await show(asked());

  // ---- Contradictions ----

  const pairs = (o) => el('dl', { className: 'kv' }, Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')
    .flatMap(([k, v]) => [el('dt', { textContent: k.replaceAll('_', ' ') }), el('dd', {}, el('code', { textContent: typeof v === 'object' ? JSON.stringify(v) : String(v) }))]));
  let contradictions = null;
  try { contradictions = C.selfCheck(session); } catch { /* malformed */ }
  $('contradictions-body').append(...(contradictions === null ? [el('p', { textContent: "This visit's data is malformed, so it was not checked." })]
    : !contradictions.length ? [el('p', { textContent: session.client ? 'None.' : 'None in its requests. The page sent no measurements.' })]
      : contradictions.map((c) => el('div', { className: 'contradiction' }, el('h3', { textContent: `${c.what[0].toUpperCase()}${c.what.slice(1)}` }), pairs(c.values)))));

  // ---- Raw data ----

  const raw = $('raw-body');
  const block = (id, name, note, draw) => raw.append(fold(el('span', {}, el('b', { textContent: name }), el('small', { textContent: note })), draw, { id }));
  const detail = (name, v) => fold(name, () => el('pre', { textContent: typeof v === 'string' ? v : JSON.stringify(v, null, 2) }));

  const t = session.tls;
  block('tls', 'TLS', t?.ja4 ?? 'no ClientHello was captured', () => (t ? [
    pairs({ JA3: t.ja3, 'JA3 hash': t.ja3_hash, JA4: t.ja4, 'JA4 raw': t.ja4_r, PeetPrint: t.peetprint, 'PeetPrint hash': t.peetprint_hash, 'Record version': t.tls_version_record, 'Negotiated version': t.tls_version_negotiated }),
    detail(`${t.ciphers?.length ?? 0} ciphers, in the order offered`, (t.ciphers ?? []).join('\n')),
    detail(`${t.extensions?.length ?? 0} extensions, in the order sent`, t.extensions ?? []),
  ] : []));
  const h = session.http2;
  block('http2', 'HTTP/2', h?.akamai_fingerprint ?? `not used: ${session.http_version ?? 'unknown version'}`, () => (h ? [
    pairs({ 'Akamai fingerprint': h.akamai_fingerprint, 'Akamai hash': h.akamai_fingerprint_hash }),
    detail(`${h.sent_frames?.length ?? 0} frames sent before the first response`, h.sent_frames ?? []),
  ] : []));
  const syn = session.tcpip?.tcp_syn;
  block('tcp', 'TCP', session.tcpip?.p0f ?? 'the server could not read the SYN', () => (syn ? [
    pairs({ 'p0f signature': session.tcpip.p0f, 'TTL at this server': syn.ttl, MSS: syn.mss, Window: syn.window, 'Window scale': syn.window_scale, 'Option order': syn.option_order }),
    detail('Full SYN', syn),
  ] : []));
  const requests = Object.entries(session.requests ?? {});
  block('requests', 'Requests', plural(requests.length, 'kind'), () => el('div', { className: 'orders' }, requests.map(([kind, r]) => el('div', { className: 'order' },
    el('h3', { textContent: kind.replaceAll('_', ' ') }),
    el('p', { className: 'meta', textContent: [r.http_version, `to ${r.host}`, `connection ${r.conn}`, r.ja4].filter(Boolean).join(', ') }),
    el('pre', { textContent: (r.headers ?? []).join('\n') })))));
  const probes = Object.entries(client.probes ?? {}).sort(([x], [y]) => x.localeCompare(y));
  block('probes', 'JavaScript checks', probes.length ? String(probes.length) : 'the checks did not finish', () => probes.map(([name, v]) => detail(name.replaceAll('_', ' '), v)));
  if (client.chrome) block('chrome', 'Chrome checks', client.chrome.top?.skipped ?? 'page and frame', () => Object.entries(client.chrome).map(([k, v]) => detail(k, v)));

  // A visit with ?click runs some checks before the click and again after it.
  if (client.before_click) {
    block('click-diff', 'Before and after the click', client.click?.via ?? '', () => [
      detail('Focus before', client.before_click.focus ?? null), detail('Focus after', client.after_click?.focus ?? null),
      detail('Focus in the widget, before', client.before_click.frame_focus ?? null), detail('Chrome checks, after', client.after_click?.chrome_top ?? null),
    ]);
  }

  // Replicas of other sites' and products' checks.
  const vendors = Object.entries(client.vendors ?? {}).filter(([, v]) => v !== null);
  if (vendors.length) {
    const NAMES = { epsilon: 'epsilonscan.to', botrefund: 'BotRefund', brotector: 'Brotector' };
    const before = Object.entries(client.before_click?.vendors ?? {}).filter(([, v]) => v !== null);
    block('vendors', 'Replicas of vendor checks', vendors.map(([k]) => NAMES[k] ?? k).join(', '), () => [
      ...vendors.map(([k, v]) => detail(NAMES[k] ?? k, v)), ...before.map(([k, v]) => detail(`${NAMES[k] ?? k}, before the click`, v)),
    ]);
  }

  // ---- Adding this visit to the dataset ----

  if (contradictions?.some((c) => ['automation.webdriver', 'automation.globals'].includes(c.id))) {
    $('add-body').append(el('p', { textContent: 'Not possible: a script drove this browser, and the dataset holds only genuine visits.' }));
  } else {
    const local = R.isLoopback(location.hostname), name = R.fileName(meta);
    const choice = (label, flag, values, value) => {
      const input = el('select', { id: `add-${flag}` }, values.map((v) => el('option', { value: v, textContent: v || 'not known' })));
      input.value = value;
      return [flag, input, el('label', {}, label, input)];
    };
    const machine = el('input', { id: 'add-machine', placeholder: 'laptop', autocapitalize: 'none', autocomplete: 'off', spellcheck: false });
    const fields = [
      ['machine', machine, el('label', {}, 'Machine', machine)],
      choice('Channel', 'channel', ['', 'stable', 'beta', 'dev', 'nightly', 'esr', 'testing'], ''),
      choice('Display', 'display', ['desktop', 'phone', 'virtual', 'headless', 'unknown'], meta.display ?? 'desktop'),
      choice('Network', 'network', ['loopback', 'tunnel', 'lan', 'internet', 'unknown'], meta.network ?? (local ? 'loopback' : 'unknown')),
      choice('Launch', 'launch', ['manual', 'script', 'unknown'], 'manual'),
    ];
    const command = el('code', { id: 'command' });
    const status = el('span', { role: 'status', className: 'meta' });
    const update = () => {
      const flags = Object.fromEntries(fields.map(([flag, input]) => [flag, input.value]));
      command.textContent = R.addCommand(local ? `${location.origin}/report/${sid}` : name, { ...flags, machine: flags.machine || 'NAME' });
      status.textContent = '';
    };
    for (const [, input] of fields) input.oninput = update;
    update();
    const copy = el('button', { type: 'button', textContent: 'Copy', onclick: async () => {
      try { await navigator.clipboard.writeText(command.textContent); status.textContent = 'Copied.'; } catch {
        getSelection().selectAllChildren(command);
        status.textContent = 'Selected: copy it with the keyboard.';
      }
    } });
    $('add-body').append(
      el('p', { className: 'lead', textContent: `${local ? 'Run this from the repository while the report exists.' : 'Download the session, then run this from the repository with the path to the file.'} It removes addresses and ids, and says what is still missing.` }),
      el('div', { className: 'controls' }, fields.map(([, , label]) => label)),
      el('pre', { className: 'command' }, command),
      el('div', { className: 'controls' }, copy, el('a', { id: 'download', className: 'button', href: `/api/session/${sid}`, download: name, textContent: 'Download the session' }), status),
      el('p', { className: 'meta', textContent: 'The download is not scrubbed: it holds your IP address.' }));
  }

  // ---- A saved client opened from its run (/runs) ----

  if (from && clientName) {
    let run, c;
    try {
      run = (await json('/api/results')).runs.find((x) => x.name === from);
      c = run?.clients.find((x) => x.name === clientName);
    } catch { /* the section stays hidden */ }
    if (c) showFound(run, c);
  }

  // What the run's ranking counted against that run's own plain Chrome.
  function showFound(run, c) {
    const rows = [];
    const add = (where, href, what, mine = '', theirs = '') => rows.push({ where, href, what, mine, theirs });
    if (c.nav.ja4 !== run.base_nav.ja4) add('TLS', '#tls', 'JA4', c.nav.ja4, run.base_nav.ja4);
    if (c.nav.akamai !== run.base_nav.akamai) add('HTTP/2', '#http2', 'Akamai fingerprint', c.nav.akamai, run.base_nav.akamai);
    for (const x of c.headers || []) { const [kinds, ...rest] = x.split(': '); add('Header order', '#headers', kinds, rest.join(': ').replaceAll('`', '')); }
    if (c.page_values) for (const v of c.page_values) add('Page', '#probes', v.key, v.client, v.chrome);
    else for (const p of c.page || []) add('Page', '#probes', p);
    for (const [list, where, href] of [[c.chrome_all, 'Chrome features', '#chrome'], [c.botrefund, 'BotRefund', '#vendors'], [c.identity, 'Claims disagree', '#headers'], [c.epsilon, 'epsilonscan.to', '#vendors']]) {
      for (const x of list || []) add(where, href, x);
    }
    const host = $('found-body');
    host.append(el('p', { textContent: `${plural(c.differences, 'difference')} from Chrome ${run.chromium}. ${c.caught.length ? 'Caught by:' : 'Not caught by any site check.'}` }));
    if (c.caught.length) host.append(el('ul', { className: 'caught' }, c.caught.map((x) => el('li', { textContent: x }))));
    if (rows.length) {
      host.append(el('div', { className: 'scroll' }, el('table', { className: 'facts found' },
        el('thead', {}, el('tr', {}, ['Where', 'What', 'This client', 'Plain Chrome'].map((x) => el('th', { scope: 'col', textContent: x })))),
        el('tbody', {}, rows.map((r) => el('tr', {}, el('th', { scope: 'row' }, el('a', { href: r.href, textContent: r.where })), el('td', { className: 'what', textContent: r.what }),
          el('td', { className: 'differs', textContent: r.mine }), el('td', { textContent: r.theirs })))))));
    }
    if (c.artifacts.length) host.append(el('p', { className: 'meta', textContent: `Not counted: ${c.artifacts.join(', ')} (harness artifacts).` }));
    $('found').hidden = false;
  }

  // A link to a folded block opens it.
  const open = () => { const target = location.hash && document.getElementById(location.hash.slice(1)); if (target instanceof HTMLDetailsElement) target.open = true; };
  addEventListener('hashchange', open);
  open();
})();
