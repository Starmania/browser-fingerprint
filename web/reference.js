// What the report and the dataset's pages say about captures, with no DOM: names, why two are
// compared, custom references read from a file or kept in this browser, and which captures each view
// of the dataset takes. Needs web/compare.js and web/fields.js. Sets self.fpReference.
(() => {
  const { relate, describe, selfCheck, compare } = self.fpCompare;
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const major = (v) => (v == null ? null : /^\d+/.exec(String(v))?.[0] ?? null);

  // ---- Names ----

  const BROWSER = { chrome: 'Chrome', chromium: 'Chromium', edge: 'Edge', brave: 'Brave', opera: 'Opera', vivaldi: 'Vivaldi', firefox: 'Firefox', safari: 'Safari', webview: 'Android WebView' };
  const SYSTEM = { linux: 'Linux', android: 'Android', windows: 'Windows', macos: 'macOS', ios: 'iOS' };
  const ENGINE = { chromium: 'Chromium', gecko: 'Gecko', webkit: 'WebKit' };
  // Chrome for Testing is another product than Chrome (docs/comparison.md).
  const productOf = (meta) => (meta.browser.name && meta.browser.channel === 'testing' ? `${meta.browser.name}-testing` : meta.browser.name);
  const productName = (product) => {
    const [name, testing] = String(product ?? '').split('-');
    return (BROWSER[name] ?? (name || 'Unknown browser')) + (testing ? ' for Testing' : '');
  };
  const engineName = (name) => ENGINE[name] ?? name ?? 'Unknown engine';
  const systemName = (os, form) => (SYSTEM[os] ?? os ?? 'an unknown system') + (form === 'tablet' ? ' tablet' : '');
  const browserName = (meta) => [productName(productOf(meta)), major(meta.browser.version)].filter(Boolean).join(' ');
  const titleOf = (meta) => `${browserName(meta)} on ${systemName(meta.os.name, meta.form)}`;
  // One line that tells captures of the same version apart.
  const detailOf = (meta) => [meta.browser.version, meta.browser.channel, [undefined, null, 'official'].includes(meta.browser.package) ? null : `${meta.browser.package} build`, meta.device, meta.machine, meta.captured].filter(Boolean).join(', ');

  // ---- Why this reference ----

  // kind and reasons come from relate(). chosen: the user took it by hand.
  function explain(meta, ref, kind, reasons, chosen) {
    if (!ref) return `No comparable capture of ${titleOf(meta)}.`;
    const mine = major(meta.browser.version), theirs = major(ref.browser.version);
    if (kind === 'noise') return 'Same browser and version.';
    if (kind === 'evolution') return `${chosen ? 'Another' : 'Nearest'} version: ${mine} against ${theirs}. Differences can come from the version.`;
    if (kind === 'difference') return `Another browser on the same engine, ${engineName(meta.engine.name)} ${major(meta.engine.version)}.`;
    return `Not comparable (${reasons.join('; ')}). Compared because you chose it: the differences say nothing about this browser.`;
  }

  // ---- The rows of a comparison ----

  const isHeaderList = (row) => /^headers\.[^.]+$/.test(row.id) && Array.isArray(row.a) && Array.isArray(row.b);

  // Two header lists aligned, as { mark, mine, theirs, hot }. hot lines are the ones the row's reason is
  // about; the others that differ (language, privacy settings) are judged on rows of their own.
  function alignHeaders(row) {
    const named = new Set(row.why.split(/[\s:,.]+/));
    const name = (slot) => slot?.split(': ', 1)[0].toLowerCase();
    return self.compareHeaders(row.a, row.b).rows.map((x) => ({ ...x, hot: x.mark !== 'same' && x.mark !== 'page' && named.has(name(x.mine ?? x.theirs)) }));
  }

  // The hot lines with a line around them, and { skipped: n } for each run left out.
  function headerHunks(row, around = 1) {
    const lines = alignHeaders(row), out = [];
    lines.forEach((line, i) => {
      if (lines.slice(Math.max(0, i - around), i + around + 1).some((x) => x.hot)) out.push(line);
      else if (out.at(-1)?.skipped) out.at(-1).skipped++;
      else out.push({ skipped: 1 });
    });
    return out;
  }

  // What changed, in words: "referer: 5th against 10th".
  const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
  function headerChanges(row) {
    const at = (list, name) => list.findIndex((s) => s.split(': ', 1)[0].toLowerCase() === name) + 1;
    const said = new Set();
    return alignHeaders(row).filter((x) => x.hot).map(({ mark, mine, theirs }) => {
      const name = (mine ?? theirs).split(': ', 1)[0].toLowerCase();
      if (said.has(name)) return null;
      said.add(name);
      return { moved: `${name} moved: ${nth(at(row.a, name))} against ${nth(at(row.b, name))}`, extra: `${name} added`, missing: `${name} missing` }[mark] ?? `${name} has another value`;
    }).filter(Boolean);
  }

  // A check run both in the page and in the frame, with the same two values, is one line. So is a change
  // that several kinds of request share: the others are in the row's also.
  function mergeRows(rows) {
    const seen = new Map(), out = [];
    // Partitioning is worked out from these three: they say the same thing again.
    const split = rows.find((r) => r.id === 'page.partition.partitioned')?.status;
    for (const row of rows) {
      if (split && split !== 'same' && row.status === split && /^page\.partition\..*_shared$/.test(row.id)) continue;
      const m = /^page\.chrome\.(top|frame)\.(.*)$/.exec(row.id);
      const key = m && JSON.stringify([m[2], row.status, row.a, row.b]);
      const first = key && seen.get(key);
      if (first && first.where !== m[1]) { first.where = 'both'; continue; }
      const shared = row.status === 'differs' && isHeaderList(row) && JSON.stringify(['headers', headerHunks(row, 0).filter((x) => x.hot)]);
      if (shared && seen.has(shared)) { seen.get(shared).also.push(row); continue; }
      // One header, with one reason and the same two values, in several requests.
      const h = row.status !== 'same' && /^headers\.(?!identity\.)([^.]+)\.(.+)$/.exec(row.id);
      const aside = h && JSON.stringify([h[2], row.status, row.a, row.b, row.why]);
      if (aside && seen.has(aside)) { seen.get(aside).requests.push(h[1]); continue; }
      const kept = { ...row, where: m?.[1] ?? null, also: [], ...(h && { header: h[2], requests: [h[1]] }) };
      if (aside) seen.set(aside, kept);
      if (key || shared) seen.set(key || shared, kept);
      out.push(kept);
    }
    return out;
  }

  const LAYERS = [['tls', 'TLS'], ['http2', 'HTTP/2'], ['tcp', 'TCP'], ['headers', 'Headers'], ['webrtc', 'WebRTC'], ['page', 'JavaScript']];
  // What rows that aren't highlighted are about, in the order they are shown: a title, and which reasons
  // or fields belong to it. The first match wins.
  const TOPICS = [
    ['Privacy settings', /cookie|privacy|block storage|user can change|user or whoever/, /saveData/],
    ['Language and time zone', /locale|languages|time zone/, null],
    ['Screen and window', /screen|window/, /environment\.(screen|window|orientation)|parent_info\.(width|height)|stylesheets\.media/],
    ['Graphics, sound and fonts', /GPU|fonts?\b|audio|voices|decodes/, null],
    ['Machine', /processor|memory|disk|pointing device|keyboard|model|system part/, null],
    ['Extensions and experiments', /extension|experimental|which names was/, null],
    ['Randomized by the browser', /randomizes? it$/, null],
    ['Versions', /full versions/, null],
    ['TCP', /^TCP/, null],
    ['Load and connection', /timing|connection|load\b/, null],
    ['How the page was opened', /request started|page was reached|focus|visited before/, null],
    ["This site's page", /this site/, null],
  ];
  function byTopic(rows) {
    const groups = new Map([...TOPICS.map(([name]) => name), 'Other'].map((name) => [name, []]));
    for (const row of rows) {
      const why = row.why ?? '';
      groups.get(why.startsWith('not measured on side') ? 'Other' : (TOPICS.find(([, reason, field]) => field?.test(row.id)) ?? TOPICS.find(([, reason]) => reason.test(why)))?.[0] ?? 'Other').push(row);
    }
    return [...groups].map(([name, list]) => ({ name, rows: list })).filter((g) => g.rows.length);
  }

  // Names a reader knows, for the fields met most often. The others keep their path.
  const LABELS = {
    'partition.partitioned': 'Storage partitioned in cross-site frames',
    'probes.intl.locale': 'Locale', 'probes.intl.number': 'Number format', 'probes.intl.date': 'Date format', 'probes.intl.plural': 'Plural forms', 'probes.intl.time_zone': 'Time zone',
    'probes.date_parsing_offsets.text': 'Time zone name', 'probes.date_parsing_offsets.locale': 'Date and time format',
    'probes.environment.language': 'Language', 'probes.environment.languages': 'Languages',
    'probes.environment.screen': 'Screen', 'probes.environment.window': 'Browser window', 'probes.parent_info.width': 'Page width', 'probes.parent_info.height': 'Page height',
    'probes.environment.hardwareConcurrency': 'CPU threads', 'probes.environment.deviceMemory': 'Memory (GB)', 'probes.environment.platform': 'navigator.platform',
    'probes.graphics.canvas': 'Canvas hash', 'probes.graphics.webgl.vendor': 'WebGL vendor', 'probes.graphics.webgl.renderer': 'WebGL renderer', 'probes.graphics.webgl.max_texture': 'WebGL largest texture',
    'probes.computed_style_hash.hash': 'Computed styles hash', 'probes.computed_style_hash.properties': 'CSS properties',
    'probes.font_enumeration': 'Fonts', 'probes.storage.quota': 'Storage quota', 'probes.stylesheets.media': 'Media preferences',
    'probes.performance_entries': 'Resources loaded', 'probes.stack.first': 'Error stack',
  };
  // A value in words, where the raw one needs explaining. Null leaves it as it is.
  function valueText(id, v) {
    const n = Array.isArray(v) && v.every(Number.isFinite) ? v : null;
    if (id === 'page.probes.environment.screen' && n?.length === 6) return `${n[0]} × ${n[1]}, scale ${n[5]}`;
    if (id === 'page.probes.environment.window' && n?.length === 4) return `${n[2]} × ${n[3]}`;
    if (id === 'page.probes.storage.quota' && Number.isFinite(v)) return `${(v / 2 ** 30).toFixed(1)} GB`;
    return null;
  }
  const byLayer = (rows) => LAYERS.map(([layer, name]) => ({ layer, name, rows: rows.filter((r) => r.layer === layer) })).filter((g) => g.rows.length);

  const WHERE = { top: 'page', frame: 'frame', both: 'page and frame' };
  function rowName(row) {
    if (row.header) return row.header;
    const path = row.id.replace(/^(tls|http2|tcp|headers|webrtc|page)\.?/, '').replace(/^(probes|chrome\.(top|frame)|identity)\./, '');
    const label = LABELS[row.id.replace(/^page\./, '')];
    if (label) return label;
    // Header names keep their dashes and request kinds lose their underscores.
    const name = path.replaceAll('.', ' · ').replaceAll('_', ' ') || LAYERS.find(([l]) => l === row.layer)?.[1] || row.id;
    if (row.also?.length) return `${name} and ${row.also.length} more`;
    return row.where ? `${name} (${WHERE[row.where]})` : name;
  }

  // The engine calls its sides a and b.
  const inline = (name) => ({ 'This visit': 'this visit', Reference: 'the reference' })[name] ?? name;
  const wording = (why, a, b) => (why ?? '').replace(/\bonly in ([ab]): /g, (_, side) => `only in ${inline(side === 'a' ? a : b)}: `)
    .replace(/\bon side ([ab])\b/g, (_, side) => `in ${inline(side === 'a' ? a : b)}`);

  // ---- Custom references ----

  const MAX_FILE = 16 << 20;
  const text = (v) => (typeof v === 'string' && v ? v : null);
  const texts = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

  function cleanMeta(meta) {
    const part = (v, keys) => Object.fromEntries(keys.map((k) => [k, text(v[k])]));
    return {
      browser: part(meta.browser, ['name', 'channel', 'version', 'package']), engine: part(meta.engine, ['name', 'version']), os: part(meta.os, ['name', 'version', 'arch']),
      ...part(meta, ['form', 'device', 'machine', 'display', 'network', 'launch', 'profile', 'click', 'captured', 'source']),
      collector: Number.isInteger(meta.collector) ? meta.collector : null, partial: texts(meta.partial), caveats: texts(meta.caveats),
    };
  }

  // Drops the parts of a session whose shape no collector writes.
  function cleanSession(raw, warnings) {
    const session = { ...raw };
    const drop = (what) => warnings.push(`Ignored, malformed: ${what}.`);
    session.requests = {};
    for (const [kind, r] of Object.entries(raw.requests)) {
      if (isObject(r) && Array.isArray(r.order) && r.order.every((x) => typeof x === 'string')) session.requests[kind] = { ...r, headers: texts(r.headers) };
      else drop(`request ${kind}`);
    }
    const sound = {
      tls: (t) => Array.isArray(t.ciphers) && Array.isArray(t.extensions) && t.extensions.every((e) => isObject(e) && typeof e.name === 'string'),
      http2: (h) => typeof h.akamai_fingerprint === 'string',
      tcpip: (t) => isObject(t.tcp_syn),
      client: () => true,
    };
    for (const [k, ok] of Object.entries(sound)) {
      if (session[k] == null) delete session[k];
      else if (!isObject(session[k]) || !ok(session[k])) { drop(k); delete session[k]; }
    }
    return session;
  }

  const SECTIONS = { tls: 'TLS', http2: 'HTTP/2', tcpip: 'TCP', client: 'JavaScript' };

  // A reference from a file's text: { capture, warnings }. Throws an Error whose message is for the
  // user when the file is neither a capture nor a session.
  function read(content, name = 'file') {
    if (content.length > MAX_FILE) throw new Error('Too large: a capture is well under 16 MB.');
    let doc;
    try { doc = JSON.parse(content); } catch { throw new Error('Not a JSON file.'); }
    const raw = isObject(doc) && isObject(doc.session) ? doc.session : doc;
    if (isObject(raw) && isObject(raw.transport) && !raw.requests) throw new Error('This is an old profile. Load the session or the capture instead.');
    if (!isObject(raw) || !isObject(raw.requests)) throw new Error('Not a capture or a saved session: it has no requests.');
    if (raw !== doc && doc.format !== 1) throw new Error(`Its format is ${JSON.stringify(doc.format) ?? 'not given'}, and this page knows only format 1.`);
    const warnings = [];
    const session = cleanSession(raw, warnings);
    if (!Object.keys(session.requests).length && !session.client && !session.tls) throw new Error('Not a capture or a saved session: nothing in it was measured.');
    let capture;
    try {
      const given = raw !== doc && isObject(doc.meta) && ['browser', 'engine', 'os'].every((k) => isObject(doc.meta[k]));
      if (raw !== doc && !given) warnings.push('Its description is missing or incomplete, so it was read from the session.');
      capture = { format: 1, id: text(doc.id) ?? name, meta: given ? cleanMeta(doc.meta) : describe(session), session };
      // What was dropped above is missing, whatever its description says.
      for (const k of Object.keys(SECTIONS)) if (!session[k] && !capture.meta.partial.includes(k)) capture.meta.partial.push(k);
      if (!capture.meta.browser.name) warnings.push('Its browser is unknown.');
      if (selfCheck(session).some((x) => x.id.startsWith('automation.'))) warnings.push('Its browser was driven by a script.');
      // Whatever else is wrong in it shows here rather than halfway through the report.
      compare(capture, capture, { force: true });
    } catch { throw new Error('Not a capture or a saved session: its contents are malformed.'); }
    const missing = Object.keys(SECTIONS).filter((k) => !session[k]).map((k) => SECTIONS[k]);
    if (missing.length) warnings.push(`It has no ${missing.join(', ')} data.`);
    return { capture, warnings };
  }

  const PREFIX = 'fp-reference:';

  // References kept in this browser's storage. storage is a localStorage.
  function saved(storage) {
    const list = () => {
      const out = [];
      try {
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (!key?.startsWith(PREFIX)) continue;
          try { out.push({ key: key.slice(PREFIX.length), capture: read(storage.getItem(key)).capture }); } catch { /* not ours, or from another version */ }
        }
      } catch { /* storage blocked */ }
      return out.sort((x, y) => y.key.localeCompare(x.key));
    };
    return {
      list,
      save(capture, now = new Date()) {
        const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
        const base = now.toISOString().replace(/\D/g, '').slice(0, 17);
        const taken = new Set(list().map((x) => x.key));
        let key = base;
        for (let n = 2; taken.has(key); n++) key = `${base}-${n}`;
        const doc = { ...capture, id: `saved ${key}`, meta: { ...capture.meta, captured: capture.meta.captured ?? day } };
        try { storage.setItem(PREFIX + key, JSON.stringify(doc)); } catch { throw new Error("This browser's storage is full or blocked."); }
        return key;
      },
      remove(key) { try { storage.removeItem(PREFIX + key); } catch { /* storage blocked */ } },
    };
  }

  // ---- What the chooser and the dataset's pages list ----

  const newest = (x, y) => Number(major(y.meta.browser.version)) - Number(major(x.meta.browser.version)) || y.meta.captured.localeCompare(x.meta.captured) || x.id.localeCompare(y.id);

  // The captures by how they relate to a visit, the comparable ones first.
  function choices(meta, index) {
    const groups = { noise: [], evolution: [], difference: [], none: [] };
    for (const e of [...index].sort(newest)) groups[relate(meta, e.meta).kind].push(e);
    return [['Same version', groups.noise], ['Other versions', groups.evolution], ['Other browsers, same engine', groups.difference], ['Not comparable', groups.none]]
      .filter(([, list]) => list.length).map(([name, entries]) => ({ name, entries }));
  }

  // The most telling of several captures: the fullest, then stable, then the newest.
  const best = (list) => [...list].sort((x, y) => x.meta.partial.length - y.meta.partial.length
    || (y.meta.browser.channel === 'stable') - (x.meta.browser.channel === 'stable') || newest(x, y))[0];

  const onSystem = (e, os, form) => e.meta.os.name === os && e.meta.form === form;

  // One product on one system: its best capture for each major version, oldest first.
  function versions(index, product, os, form) {
    const found = new Map();
    for (const e of index) {
      if (productOf(e.meta) !== product || !onSystem(e, os, form)) continue;
      const v = major(e.meta.browser.version);
      if (v) found.set(v, [...(found.get(v) ?? []), e]);
    }
    return [...found].sort(([x], [y]) => x - y).map(([, list]) => best(list));
  }

  // One engine version on one system: the best capture of each browser. The first is the one the
  // others are compared with: Chrome, else Chromium.
  function siblings(index, engine, version, os, form) {
    const found = new Map();
    for (const e of index) {
      if (e.meta.engine.name !== engine || major(e.meta.engine.version) !== version || !onSystem(e, os, form)) continue;
      const product = productOf(e.meta);
      if (product) found.set(product, [...(found.get(product) ?? []), e]);
    }
    const rank = (p) => { const i = ['chrome', 'chromium'].indexOf(p); return i < 0 ? 2 : i; };
    return [...found].sort(([x], [y]) => rank(x) - rank(y) || x.localeCompare(y)).map(([, list]) => best(list));
  }

  // The evolutions and engine versions worth a page: those with at least two captures to compare.
  function views(index) {
    const systems = new Map(), engines = new Map();
    for (const { meta } of index) {
      const at = { os: meta.os.name, form: meta.form };
      systems.set(JSON.stringify([productOf(meta), at]), { product: productOf(meta), ...at });
      engines.set(JSON.stringify([meta.engine.name, major(meta.engine.version), at]), { engine: meta.engine.name, version: major(meta.engine.version), ...at });
    }
    return {
      evolutions: [...systems.values()].map((v) => ({ ...v, entries: versions(index, v.product, v.os, v.form) })).filter((v) => v.entries.length > 1)
        .sort((x, y) => x.product.localeCompare(y.product) || x.os.localeCompare(y.os)),
      engines: [...engines.values()].filter((v) => v.version).map((v) => ({ ...v, entries: siblings(index, v.engine, v.version, v.os, v.form) })).filter((v) => v.entries.length > 1)
        .sort((x, y) => y.version - x.version || x.os.localeCompare(y.os)),
    };
  }

  // ---- Adding a visit to the dataset ----

  // A shell word: quoted unless plainly safe.
  const word = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replaceAll("'", "'\\''")}'`);
  const addCommand = (source, flags) => ['python3 dataset.py add', word(source), ...Object.entries(flags).filter(([, v]) => v).map(([k, v]) => `--${k} ${word(v)}`)].join(' ');
  const isLoopback = (host) => /^(localhost|.+\.localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(host);
  const fileName = (meta) => `${[productOf(meta) ?? 'browser', major(meta.browser.version), meta.os.name].filter(Boolean).join('-').replace(/[^\w-]/g, '')}-session.json`;

  self.fpReference = {
    major, productOf, productName, engineName, systemName, browserName, titleOf, detailOf, explain, mergeRows, byTopic, valueText, isHeaderList, headerHunks, headerChanges, byLayer, rowName, wording,
    read, saved, choices, versions, siblings, views, addCommand, isLoopback, fileName,
  };
})();
