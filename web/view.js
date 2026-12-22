// Draws comparisons for the report (web/report.js) and the dataset's pages (web/dataset.js). Every
// value from a visit, a capture or a file goes through textContent. Sets self.fpView.
(() => {
  const ref = self.fpReference;

  // Keys with a dash are attributes, the others properties.
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (k.includes('-')) e.setAttribute(k, v); else e[k] = v;
    e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
    return e;
  };
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const pretty = (v) => (v === undefined ? 'not measured' : typeof v === 'string' ? v : JSON.stringify(v, null, 2));

  // Contents drawn only when opened: some lists are hundreds of rows.
  function fold(summary, draw, props = {}) {
    const d = el('details', props, el('summary', {}, summary));
    let drawn = false;
    const fill = () => { if (!drawn && d.open) { drawn = true; d.append(...[draw()].flat()); } };
    d.addEventListener('toggle', fill);
    fill();
    return d;
  }

  // ---- Values ----

  const LONG = 90, LONG_TEXT = 260, MANY = 12;
  const itemText = (v) => (v && typeof v === 'object' && 'brand' in v && 'version' in v ? `${v.brand} ${v.version}` : typeof v === 'string' && v ? v : JSON.stringify(v));
  // For two lists, only what one side lacks, unless that leaves nothing or the lists are short.
  const isRecords = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object' && !('brand' in x));
  function shorten(row) {
    if (!Array.isArray(row.a) || !Array.isArray(row.b) || row.status === 'same' || (row.status !== 'differs' && isRecords(row.a))) return null;
    const a = row.a.map(itemText), b = row.b.map(itemText);
    const onlyA = a.filter((v) => !b.includes(v)), onlyB = b.filter((v) => !a.includes(v));
    if (a.length + b.length <= 8) return null;
    return onlyA.length + onlyB.length ? [onlyA, onlyB] : null;
  }

  // Beside a list, only what its two cells don't already say.
  const remainder = (row) => [/(^|; )another order/.test(row.why) && 'another order',
    self.fpFields.find(row.id.split('.'))?.why].filter(Boolean).join('. ');

  function cell(v, label, partial, header) {
    const td = el('td', { 'data-label': label });
    if (header && v === null) return td.append(el('span', { className: 'none', textContent: 'not sent' })), td;
    if (partial) {
      if (!partial.length) td.append(el('span', { className: 'none', textContent: 'none of these' }));
      for (const x of partial.slice(0, MANY)) td.append(el('span', { className: 'item', textContent: x.length > 200 ? `${x.slice(0, 199)}…` : x }));
      if (partial.length > MANY) td.append(el('span', { className: 'none', textContent: `and ${partial.length - MANY} more` }));
      return td;
    }
    if (v === undefined) return td.append(el('span', { className: 'none', textContent: 'not measured' })), td;
    if (isRecords(v)) return td.append(fold(plural(v.length, 'entry', 'entries'), () => el('pre', { textContent: pretty(v) }))), td;
    if (Array.isArray(v) && !v.length) return td.append(el('span', { className: 'none', textContent: 'none' })), td;
    const s = Array.isArray(v) && v.length ? v.map(itemText).join(', ') : typeof v === 'string' ? v || '""' : JSON.stringify(v);
    const most = typeof v === 'string' ? LONG_TEXT : LONG;
    if (s.length <= most) td.append(s);
    else td.append(fold(`${s.slice(0, most - 1)}…`, () => el('pre', { textContent: pretty(v) })));
    return td;
  }

  // ---- Header lists ----

  const MARK = { same: '', extra: '+', missing: '−', moved: '↕', value: '≠', note: '~', page: '·' };
  const MARK_NAME = { extra: 'only on the left', missing: 'only on the right', moved: 'another place', value: 'another value', note: 'expected to vary', page: "placed by this site's page" };

  // A header's text, with the parts the other side lacks marked when only the value differs.
  function slotText(slot, other) {
    const at = slot.indexOf(': ');
    if (!other || slot === other || at < 0) return [slot];
    const parts = (s) => s.slice(s.indexOf(': ') + 2).split(/(, ?)/);
    const theirs = new Set(parts(other));
    return [slot.slice(0, at + 2), ...parts(slot).map((p) => (theirs.has(p) || /^, ?$/.test(p) ? p : el('mark', { textContent: p })))];
  }

  // Aligned lines, one header each. A run of equal ones is a button that shows the whole list.
  function headerLines(lines, whole, a, b) {
    const body = el('tbody');
    const line = (x) => {
      const other = (v) => (x.hot && x.mark === 'value' ? v : null);
      return el('tr', { className: x.hot ? `m-${x.mark}` : 'm-same' },
        el('td', {}, x.mine == null ? '' : slotText(x.mine, other(x.theirs))),
        el('td', { className: 'mark', textContent: x.hot ? MARK[x.mark] : '', title: x.hot ? MARK_NAME[x.mark] ?? '' : '' }),
        el('td', {}, x.theirs == null ? '' : slotText(x.theirs, other(x.mine))));
    };
    const fill = (list) => body.replaceChildren(...list.map((x) => (x.skipped
      ? el('tr', { className: 'gap' }, el('td', { colSpan: 3 }, el('button', { type: 'button', textContent: plural(x.skipped, 'other header'), onclick: () => fill(whole()) })))
      : line(x))));
    fill(lines);
    return el('table', { className: 'side aligned' }, el('colgroup', {}, el('col'), el('col', { className: 'mark' }), el('col')), el('thead', { className: 'offscreen' }, el('tr', {}, [a, 'Change', b].map((t) => el('th', { scope: 'col', textContent: t })))), body);
  }

  // ---- Rows, by layer ----

  // topics: grouped by what they are about, for rows that aren't highlighted, instead of by layer.
  function rowsTable(rows, a, b, caption, topics = false) {
    const body = el('tbody');
    for (const { name, rows: list } of topics ? ref.byTopic(rows) : ref.byLayer(rows)) {
      body.append(el('tr', { className: 'layer' }, el('th', { colSpan: 3, scope: 'colgroup', textContent: name })));
      for (const row of list) {
        if (row.status === 'differs' && ref.isHeaderList(row)) {
          const also = row.also ?? [];
          body.append(el('tr', { className: 'headers' },
            el('th', { scope: 'row', title: [row, ...also].map((r) => r.id).join('\n') }, el('span', { textContent: ref.rowName(row) }),
              ref.headerChanges(row).map((t) => el('small', { className: 'change', textContent: t })),
              also.length ? el('small', { textContent: `Same change in ${also.map(ref.rowName).join(', ')}.` }) : null),
            el('td', { colSpan: 2 }, headerLines(ref.headerHunks(row), () => ref.headerHunks(row, Infinity), a, b))));
          continue;
        }
        const said = [ref.valueText(row.id, row.a), ref.valueText(row.id, row.b)];
        const parts = said[0] || said[1] ? null : shorten(row);
        const isList = Array.isArray(row.a) && Array.isArray(row.b) && row.status !== 'same';
        const inRequests = row.requests && (row.requests.length > 1 ? `${row.requests.length} requests` : row.requests[0].replaceAll('_', ' '));
        const why = topics ? inRequests : parts || isList && !/brands$|sec-ch-ua$/.test(row.id) ? remainder(row) : ref.wording(row.why, a, b);
        body.append(el('tr', {},
          el('th', { scope: 'row', title: [...row.requests ?? [row.id], ref.wording(row.why, a, b)].filter(Boolean).join('\n') }, el('span', { textContent: ref.rowName(row) }), why && el('small', { textContent: why.length > 300 ? `${why.slice(0, 299)}…` : why })),
          cell(said[0] ?? row.a, a, parts?.[0], row.header), cell(said[1] ?? row.b, b, parts?.[1], row.header)));
      }
    }
    return el('table', { className: topics ? 'rows compact' : 'rows' }, caption && el('caption', { className: 'offscreen', textContent: caption }),
      el('thead', {}, el('tr', {}, ['Field', a, b].map((t) => el('th', { scope: 'col', textContent: t })))), body);
  }

  const FOLDED = [
    ['device', 'Device', 'hardware, system, locale, fonts, window or settings'],
    ['noise', 'Noise', 'changes between two visits of one browser'],
    ['setup', 'Setup', "how the visit was made: network, launch, click, this site's page"],
    ['skipped', 'Not measured', 'missing on one side'],
    ['same', 'Same', 'equal on both sides'],
  ];

  // The differences, then everything else folded with its count and its reason.
  function comparison(rows, a, b) {
    const by = (status) => rows.filter((r) => r.status === status);
    const found = by('differs');
    return [
      found.length ? rowsTable(found, a, b, 'Differences') : null,
      el('div', { className: 'folded' }, el('h3', { textContent: 'Not highlighted' }),
        FOLDED.map(([status, name, reason]) => [name, reason, by(status), status]).filter(([, , list]) => list.length).map(([name, reason, list, status]) => fold(
          el('span', {}, el('b', { textContent: `${name} ${list.length}` }), el('small', { textContent: reason })), () => rowsTable(list, a, b, name, status !== 'same'), { className: `fold-${status}` }))),
    ].filter(Boolean);
  }

  const notes = (list) => (list.length ? el('ul', { className: 'notes' }, list.map((t) => el('li', { textContent: t }))) : null);

  // What a reader should know of a capture before trusting a comparison with it.
  const captureNotes = (meta, name) => [
    ...(meta.partial.length ? [`${name} is a partial capture: no ${meta.partial.map((p) => p.replaceAll('_', ' ')).join(', ')}.`] : []),
    ...meta.caveats.map((c) => `${name}: ${c}.`),
  ];

  // ---- Header order ----

  const FAMILY = [
    ['Fetch metadata', /^sec-fetch-/, 'f1'],
    ['Identity', /^(user-agent|sec-ch-)/, 'f2'],
    ['Accept', /^accept/, 'f3'],
    ['Request context', /^(referer|origin|upgrade-insecure-requests|content-|x-fp-token)/, 'f4'],
    ['Priority and cache', /^(priority|cache-control|pragma|te)$/, 'f5'],
    ['Connection', /^(upgrade|connection|sec-websocket)/, 'f6'],
  ];
  const familyOf = (n) => FAMILY.find(([, r]) => r.test(n))?.[2] ?? 'f0';
  const nameOf = (slot) => slot.split(':')[0];
  const svgEl = (tag, attrs = {}) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };

  // One column per kind of request, one line per header across them.
  function braid(requests, kinds) {
    const shown = kinds.filter((k) => requests[k]?.order?.length);
    if (!shown.length) return el('p', { textContent: 'No requests were captured.' });
    const cw = 182, rh = 25, top = 44, pill = 152;
    const rows = Math.max(...shown.map((k) => requests[k].order.length));
    const svg = svgEl('svg', { width: shown.length * cw, height: top + rows * rh + 8, role: 'group', 'aria-label': 'Header order per request kind' });
    const groups = new Map();
    const pos = shown.map((k) => new Map(requests[k].order.map((s, i) => [nameOf(s), i])));
    const center = (i) => top + i * rh + 10;
    const focus = (n) => {
      svg.classList.toggle('focused', !!n);
      groups.forEach((g, k) => g.classList.toggle('on', k === n));
    };
    const group = (n) => {
      if (!groups.has(n)) {
        const g = svgEl('g', { class: `hdr ${familyOf(n)}`, tabindex: 0, role: 'img', 'aria-label': n });
        const title = svgEl('title'); title.textContent = n;
        g.append(title);
        for (const [type, to] of [['mouseenter', n], ['mouseleave', null], ['focus', n], ['blur', null]]) g.addEventListener(type, () => focus(to));
        groups.set(n, g);
      }
      return groups.get(n);
    };
    const write = (attrs, value) => { const t = svgEl('text', attrs); t.textContent = value; return t; };
    shown.forEach((k, c) => {
      svg.append(write({ x: c * cw + 4, y: 18, class: 'col' }, k.replaceAll('_', ' ')));
      if (requests[k].http_version) svg.append(write({ x: c * cw + 4, y: 34, class: 'ver' }, requests[k].http_version));
    });
    // Lines first, so pills sit on top of them.
    for (let c = 0; c + 1 < shown.length; c++) {
      for (const [n, i] of pos[c]) {
        const j = pos[c + 1].get(n);
        if (j === undefined) continue;
        const x1 = c * cw + pill, x2 = (c + 1) * cw, mid = (x1 + x2) / 2;
        group(n).append(svgEl('path', { d: `M${x1} ${center(i)} C${mid} ${center(i)} ${mid} ${center(j)} ${x2} ${center(j)}`, class: j === i ? 'link' : 'link moved' }));
      }
    }
    shown.forEach((k, c) => requests[k].order.forEach((slot, i) => {
      const n = nameOf(slot);
      group(n).append(svgEl('rect', { x: c * cw, y: top + i * rh, width: pill, height: 20, rx: 3 }),
        write({ x: c * cw + 7, y: top + i * rh + 14, class: 'pill' }, n.length > 20 ? `${n.slice(0, 19)}…` : n));
    }));
    groups.forEach((g) => svg.append(g));
    return svg;
  }

  const kindsOf = (...sessions) => [...new Set(sessions.flatMap((s) => [...(Array.isArray(s?.kinds) ? s.kinds : []), ...Object.keys(s?.requests ?? {})]))].filter((k) => sessions.some((s) => s?.requests?.[k]));

  // The braid, with a switch between the two sides when there are two.
  function headerOrder(sides) {
    const region = el('div', { className: 'braid', tabIndex: 0, role: 'region', 'aria-label': 'Header order diagram; scroll sideways for more' });
    const kinds = kindsOf(...sides.map((s) => s.session));
    const buttons = sides.map((side) => el('button', { type: 'button', textContent: side.name, onclick: () => show(side) }));
    const show = (side) => {
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(sides[i] === side)));
      region.replaceChildren(braid(side.session.requests ?? {}, kinds));
    };
    show(sides[0]);
    return [
      sides.length > 1 ? el('div', { className: 'braid-controls', role: 'group', 'aria-label': 'Whose headers to draw' }, buttons) : null,
      el('div', { className: 'legend' }, FAMILY.map(([t, , c]) => el('span', { className: `key ${c}`, textContent: t }))),
      region,
    ].filter(Boolean);
  }

  // Header lists side by side, one fold per kind of request. rows are compare()'s, whose header lists
  // have the site's hosts and report ids taken out.
  function sideBySide(rows, a, b) {
    const lists = rows.filter((r) => /^headers\.[^.]+$/.test(r.id) && Array.isArray(r.a) && Array.isArray(r.b));
    const draw = (r) => fold(el('b', { textContent: ref.rowName(r) }), () => el('div', { className: 'scroll' }, el('table', { className: 'side' },
      el('thead', {}, el('tr', {}, [a, '', b].map((t) => el('th', { scope: 'col', textContent: t })))),
      el('tbody', {}, self.compareHeaders(r.a, r.b).rows.map((x) => el('tr', { className: `m-${x.mark}` },
        el('td', { textContent: x.mine ?? '' }), el('td', { className: 'mark', textContent: MARK[x.mark], title: MARK_NAME[x.mark] ?? '' }), el('td', { textContent: x.theirs ?? '' })))))));
    const same = lists.filter((r) => r.status === 'same');
    return [...lists.filter((r) => r.status !== 'same').map(draw),
      ...(same.length ? [fold(el('span', {}, el('b', { textContent: `Same ${same.length}` }), el('small', { textContent: same.map(ref.rowName).join(', ') })), () => el('div', { className: 'folded inner' }, same.map(draw)))] : [])];
  }

  self.fpView = { el, plural, fold, pretty, rowsTable, comparison, notes, captureNotes, headerOrder, sideBySide };
})();
