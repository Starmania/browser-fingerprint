// The dataset's pages, each with an address that can be linked:
//   /dataset                                          every capture; two chosen open their comparison
//   /dataset/compare?a=<id>&b=<id>                    two captures
//   /dataset/evolution?browser=&os=&form=             each version of a browser against the one before
//   /dataset/browsers?engine=&version=&os=&form=      the browsers built on one engine version
(async () => {
  const R = self.fpReference, C = self.fpCompare;
  const { el, plural, comparison, rowsTable, notes, captureNotes, headerOrder, sideBySide } = self.fpView;
  const main = document.getElementById('main');
  const query = () => new URLSearchParams(location.search);
  const say = (text) => main.replaceChildren(el('p', { id: 'status', role: 'status', textContent: text }));
  const heading = (title, text) => {
    document.title = `${title} · Browser captures`;
    document.getElementById('title').textContent = title;
    document.getElementById('who').textContent = text;
  };
  const json = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const captures = new Map();
  const capture = (id) => { if (!captures.has(id)) captures.set(id, json(`/api/dataset/${encodeURIComponent(id)}`)); return captures.get(id); };

  let index;
  try { index = await json('/api/dataset'); } catch { say('The dataset could not be loaded.'); return; }

  const compareURL = (a, b) => `/dataset/compare?${new URLSearchParams({ a, b })}`;
  const evolutionURL = (v) => `/dataset/evolution?${new URLSearchParams({ browser: v.product, os: v.os, form: v.form ?? '' })}`;
  const enginesURL = (v) => `/dataset/browsers?${new URLSearchParams({ engine: v.engine, version: v.version, os: v.os, form: v.form ?? '' })}`;
  const partialTag = (meta) => (meta.partial.length ? el('span', { className: 'tag', title: `No ${meta.partial.join(', ')}`, textContent: 'partial' }) : null);
  const capitalized = (s) => `${s[0].toUpperCase()}${s.slice(1)}.`;

  // ---- Every capture ----

  function list() {
    heading('Browser captures', `${plural(index.length, 'capture')} of ${plural(new Set(index.map((e) => R.productOf(e.meta))).size, 'browser')}`);
    const views = R.views(index);
    const chosen = [];
    const bar = el('p', { className: 'choice', role: 'status' });
    const boxes = new Map();
    const update = () => {
      for (const [id, box] of boxes) box.checked = chosen.includes(id);
      const names = chosen.map((id) => { const { meta } = index.find((e) => e.id === id); return `${R.browserName(meta)}, ${R.systemName(meta.os.name, meta.form)}`; });
      bar.replaceChildren(...(chosen.length === 2 ? [`${names[0]} and ${names[1]} `, el('a', { className: 'button', id: 'compare-chosen', href: compareURL(...chosen), textContent: 'Compare' })]
        : [chosen.length ? `${names[0]}. Choose another capture.` : 'Choose two captures to compare them.']));
    };
    const toggle = (id) => {
      const at = chosen.indexOf(id);
      if (at >= 0) chosen.splice(at, 1);
      else { chosen.push(id); if (chosen.length > 2) chosen.shift(); }
      update();
    };

    const body = el('div');
    const filter = (id, label, values, name) => {
      const s = el('select', { id }, el('option', { value: '', textContent: 'All' }), [...new Set(values)].sort().map((v) => el('option', { value: v, textContent: name(v) })));
      s.value = query().get(id) ?? '';
      if (s.selectedIndex < 0) s.value = '';
      s.onchange = () => {
        const u = new URL(location.href);
        if (s.value) u.searchParams.set(id, s.value); else u.searchParams.delete(id);
        history.replaceState(null, '', u);
        draw();
      };
      return [s, el('label', {}, label, s)];
    };
    const [browser, browserLabel] = filter('browser', 'Browser', index.map((e) => R.productOf(e.meta)), R.productName);
    const [os, osLabel] = filter('os', 'System', index.map((e) => e.meta.os.name), (v) => R.systemName(v));

    function draw() {
      boxes.clear();
      const shown = index.filter((e) => (!browser.value || R.productOf(e.meta) === browser.value) && (!os.value || e.meta.os.name === os.value));
      const products = [...new Set(shown.map((e) => R.productOf(e.meta)))].sort();
      body.replaceChildren(...(products.length ? products.map((product) => {
        const entries = shown.filter((e) => R.productOf(e.meta) === product)
          .sort((x, y) => R.major(y.meta.browser.version) - R.major(x.meta.browser.version) || x.meta.os.name.localeCompare(y.meta.os.name) || y.meta.captured.localeCompare(x.meta.captured) || x.id.localeCompare(y.id));
        const links = views.evolutions.filter((v) => v.product === product && (!os.value || v.os === os.value));
        return el('section', { className: 'product' }, el('h2', { textContent: R.productName(product) }),
          links.length ? el('p', { className: 'meta' }, 'Evolution: ', links.flatMap((v, i) => [i ? ', ' : '', el('a', { href: evolutionURL(v), textContent: R.systemName(v.os, v.form) })])) : null,
          el('table', { className: 'captures' },
            el('thead', {}, el('tr', {}, ['Version', 'System', 'Machine', 'Date', ''].map((t) => el('th', { scope: 'col', textContent: t })))),
            el('tbody', {}, entries.map(({ id, meta }) => {
              const box = el('input', { type: 'checkbox', value: id, onchange: () => toggle(id) });
              boxes.set(id, box);
              return el('tr', {},
                el('th', { scope: 'row' }, el('label', { title: id }, box, el('span', { textContent: meta.browser.version }), el('small', { textContent: meta.browser.channel ?? '' }))),
                el('td', { textContent: [R.systemName(meta.os.name, meta.form), meta.os.version].filter(Boolean).join(' ') }), el('td', { textContent: meta.device ?? meta.machine }),
                el('td', { textContent: meta.captured }), el('td', {}, partialTag(meta), el('a', { href: `/api/dataset/${encodeURIComponent(id)}`, textContent: 'JSON', 'aria-label': `JSON of ${id}` })));
            }))));
      }) : [el('p', { textContent: 'No capture matches.' })]));
      update();
    }

    main.replaceChildren(
      el('div', { className: 'controls top' }, browserLabel, osLabel), bar, body,
      el('section', {}, el('h2', { textContent: 'Browsers on one engine version' }),
        el('ul', { className: 'plain' }, views.engines.map((v) => el('li', {}, el('a', { href: enginesURL(v), textContent: `${R.engineName(v.engine)} ${v.version} on ${R.systemName(v.os, v.form)}` }),
          el('small', { textContent: v.entries.map((e) => R.productName(R.productOf(e.meta))).join(', ') }))))));
    draw();
  }

  // ---- Two captures ----

  // Column names that tell the two apart.
  function sideNames(a, b) {
    for (const name of [R.browserName, R.titleOf, (m) => m.browser.version]) if (name(a.meta) !== name(b.meta)) return [name(a.meta), name(b.meta)];
    return [a.id, b.id];
  }

  function compareTwo() {
    heading('Two captures', '');
    const pickers = ['a', 'b'].map((side) => {
      const products = [...new Set(index.map((e) => R.productOf(e.meta)))].sort();
      const s = el('select', { id: `capture-${side}` }, el('option', { value: '', textContent: 'Choose a capture' }), products.map((p) => el('optgroup', { label: R.productName(p) },
        index.filter((e) => R.productOf(e.meta) === p).sort((x, y) => y.meta.browser.version.localeCompare(x.meta.browser.version, undefined, { numeric: true }))
          .map(({ id, meta }) => el('option', { value: id, textContent: `${R.browserName(meta)}, ${R.systemName(meta.os.name, meta.form)} (${R.detailOf(meta)})${meta.partial.length ? ', partial' : ''}` })))));
      s.onchange = () => go();
      return s;
    });
    const [a, b] = pickers;
    const go = () => { history.pushState(null, '', compareURL(a.value, b.value)); show(); };
    const swap = el('button', { type: 'button', textContent: 'Swap', onclick: () => { [a.value, b.value] = [b.value, a.value]; go(); } });
    const out = el('div', { id: 'comparison' });
    main.replaceChildren(el('div', { className: 'controls top' }, el('label', {}, 'First', a), el('label', {}, 'Second', b), swap), out);

    let turn = 0;
    async function show() {
      const mine = ++turn;
      const ids = [query().get('a') ?? '', query().get('b') ?? ''];
      pickers.forEach((s, i) => { s.value = ids[i]; if (s.selectedIndex < 0) s.value = ''; });
      const unknown = ids.filter((id) => id && !index.some((e) => e.id === id));
      if (unknown.length || ids.includes('')) {
        out.replaceChildren(el('p', { role: 'status', textContent: unknown.length ? `No capture is named ${unknown.join(' or ')}.` : 'Choose two captures.' }));
        return;
      }
      let two;
      try { two = await Promise.all(ids.map(capture)); } catch { if (mine === turn) out.replaceChildren(el('p', { role: 'status', textContent: 'A capture could not be loaded.' })); return; }
      if (mine !== turn) return;
      const [x, y] = two, names = sideNames(x, y);
      const relation = C.relate(x.meta, y.meta);
      const r = C.compare(x, y, { force: true });
      const rows = R.mergeRows(r.rows), count = rows.filter((q) => q.status === 'differs').length;
      const forced = relation.kind === 'none';
      heading(names.join(' and '), `${ids[0]} · ${ids[1]}`);
      out.replaceChildren(...[
        el('section', { id: 'compare', 'data-kind': relation.kind }, ...[
          el('h2', { textContent: `${count ? plural(count, 'difference') : 'No differences'}${forced ? ', not comparable' : ''}` }),
          el('p', { className: 'lead', textContent: forced ? `Not comparable (${relation.reasons.join('; ')}). Shown because you chose both: the differences prove nothing.` : R.explain(x.meta, y.meta, relation.kind, relation.reasons, true) }),
          notes([...r.caveats.filter((c) => !c.startsWith('not comparable')).map(capitalized), ...captureNotes(x.meta, names[0]), ...captureNotes(y.meta, names[1])]),
          ...comparison(rows, ...names)].filter(Boolean)),
        el('section', {}, el('h2', { textContent: 'Header order' }), ...headerOrder(two.map((c, i) => ({ name: names[i], session: c.session }))),
          el('div', { className: 'folded' }, el('h3', { textContent: 'Side by side' }), ...sideBySide(r.rows, ...names))),
      ]);
    }
    addEventListener('popstate', show);
    return show();
  }

  // ---- Several captures, only what changes ----

  // One step: the differences between two captures, and a link to the rest.
  function step(title, x, y, names) {
    const r = C.compare(x, y);
    const rows = R.mergeRows(r.rows).filter((q) => q.status === 'differs');
    const skipped = r.counts.skipped;
    return el('section', { className: 'step' }, ...[
      el('h2', {}, title, ' ', partialTag({ partial: [...x.meta.partial, ...y.meta.partial] })),
      el('p', { className: 'meta' }, r.kind === 'none' ? `Not comparable: ${r.reasons.join('; ')}. ` : `${rows.length ? plural(rows.length, 'difference') : 'No differences'}. `,
        skipped ? `${plural(skipped, 'field')} not measured on one side. ` : '', el('a', { href: compareURL(x.id, y.id), textContent: 'Full comparison' })),
      notes(r.caveats.map(capitalized)),
      rows.length ? rowsTable(rows, ...names, title) : null,
    ].filter(Boolean));
  }

  const others = (views, current, url, name) => {
    const s = el('select', { id: 'view' }, views.map((v) => el('option', { value: url(v), textContent: name(v), selected: url(v) === current })));
    if (!views.some((v) => url(v) === current)) s.prepend(el('option', { value: '', textContent: 'Choose', selected: true }));
    s.onchange = () => { if (s.value) location.assign(s.value); };
    return s;
  };

  async function evolution() {
    const q = query(), v = { product: q.get('browser') ?? '', os: q.get('os') ?? '', form: q.get('form') || (q.get('os') === 'android' || q.get('os') === 'ios' ? 'phone' : 'desktop') };
    const entries = R.versions(index, v.product, v.os, v.form);
    const name = `${R.productName(v.product)} on ${R.systemName(v.os, v.form)}`;
    const picker = el('div', { className: 'controls top' }, el('label', {}, 'Browser', others(R.views(index).evolutions, evolutionURL(v), evolutionURL, (x) => `${R.productName(x.product)}, ${R.systemName(x.os, x.form)}`)));
    if (entries.length < 2) {
      heading('Evolution', '');
      main.replaceChildren(picker, el('p', { role: 'status', textContent: v.product ? `The dataset has not two versions of ${name}.` : 'Choose a browser.' }));
      return;
    }
    heading(name, `Versions ${entries.map((e) => R.major(e.meta.browser.version)).join(', ')}, each against the one before`);
    const docs = await Promise.all(entries.map((e) => capture(e.id)));
    const steps = docs.slice(1).map((y, i) => {
      const x = docs[i], names = [R.major(x.meta.browser.version), R.major(y.meta.browser.version)];
      return step(`${names[0]} to ${names[1]}`, x, y, names);
    });
    main.replaceChildren(picker, ...steps.reverse());
  }

  async function browsers() {
    const q = query(), v = { engine: q.get('engine') ?? '', version: q.get('version') ?? '', os: q.get('os') ?? '', form: q.get('form') || (q.get('os') === 'android' || q.get('os') === 'ios' ? 'phone' : 'desktop') };
    const entries = R.siblings(index, v.engine, v.version, v.os, v.form);
    const name = `${R.engineName(v.engine)} ${v.version} on ${R.systemName(v.os, v.form)}`;
    const picker = el('div', { className: 'controls top' }, el('label', {}, 'Engine', others(R.views(index).engines, enginesURL(v), enginesURL, (x) => `${R.engineName(x.engine)} ${x.version}, ${R.systemName(x.os, x.form)}`)));
    if (entries.length < 2) {
      heading('Browsers on one engine version', '');
      main.replaceChildren(picker, el('p', { role: 'status', textContent: v.engine ? `The dataset has not two browsers on ${name}.` : 'Choose an engine version.' }));
      return;
    }
    const [first, ...rest] = await Promise.all(entries.map((e) => capture(e.id)));
    heading(name, `Each browser against ${R.browserName(first.meta)}`);
    main.replaceChildren(picker, ...rest.map((y) => step(R.browserName(y.meta), first, y, [R.browserName(first.meta), R.browserName(y.meta)])));
  }

  const page = { '/dataset/compare': compareTwo, '/dataset/evolution': evolution, '/dataset/browsers': browsers }[location.pathname] ?? list;
  try { await page(); } catch { say('This page could not be drawn: a capture could not be loaded or read.'); }
})();
