// Compares two captures of the browsers this site saw, but only what docs/comparison.md lets it compare,
// and says for each field why a difference matters or doesn't. Needs web/headers.js and web/fields.js.
//
// A row's status is "differs" only when web/fields.js gives the field to the browser. Values are shown
// as measured, minus what no two connections share: GREASE, extension order, key shares, site hosts.
(() => {
  const { SCOPE_STATUS, find, listDiff } = self.fpFields;
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const major = (v) => (v == null ? null : /^\d+/.exec(String(v))?.[0] ?? null);
  const equal = (a, b) => {
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equal(x, b[i]));
    if (!isObject(a) || !isObject(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => k in b && equal(a[k], b[k]));
  };
  // The site's own hosts and report ids: a scrubbed capture and a raw one must read alike.
  const unhost = (v) => (typeof v === 'string'
    ? v.replace(/\b(https?|wss?):\/\/[^/\s"')]+/g, '$1://:host').replace(/\/c\/[^/\s"')]+/g, '/c/:sid')
    : Array.isArray(v) ? v.map(unhost)
      : isObject(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unhost(x)])) : v);

  // ---- What a session says about itself ----

  const headerOf = (request, name) => {
    const h = (request?.headers ?? []).find((x) => x.toLowerCase().startsWith(`${name}: `));
    return h === undefined ? null : h.slice(name.length + 2);
  };

  // sec-ch-ua: "Brand";v="1", ... The invented brand holds punctuation, never an escaped quote.
  const parseBrands = (text) => [...(text ?? '').matchAll(/"([^"]*)";\s*v="([^"]*)"/g)].map(([, brand, version]) => ({ brand, version }));

  const BRANDS = [['Microsoft Edge WebView2', 'webview'], ['Android WebView', 'webview'], ['Microsoft Edge', 'edge'], ['Opera', 'opera'], ['Vivaldi', 'vivaldi'], ['Brave', 'brave'], ['Google Chrome', 'chrome']];
  // Browsers the format has no name for. Calling them Chrome or Chromium would pick a wrong reference.
  const UNNAMED = /SamsungBrowser|YaBrowser|DuckDuckGo|UCBrowser|Whale\/|HuaweiBrowser|MiuiBrowser|Electron\//;

  // Brave, and any browser that keeps its high entropy version reduced, answers 159.0.0.0: only the
  // major is known then.
  const known = (v) => (v == null || v === '' ? null : v.replace(/^(\d+)(\.0)+$/, '$1'));

  function identity(session) {
    const c = session.client ?? {};
    const p = c.probes ?? {};
    const ua = p.environment?.userAgent ?? session.user_agent ?? headerOf(session.requests?.navigation, 'user-agent') ?? '';
    const data = isObject(p.high_entropy_user_agent) ? p.high_entropy_user_agent : {};
    // Firefox and insecure pages have no high entropy values; an old session may hold a string there.
    const high = isObject(data.high) ? data.high : {};
    const low = Array.isArray(data.brands) && data.brands.length ? data.brands : parseBrands(headerOf(session.requests?.navigation, 'sec-ch-ua'));
    const full = Array.isArray(high.fullVersionList) && high.fullVersionList.length ? high.fullVersionList : low;
    return { ua, data, high, brands: low, full };
  }

  function browserOf({ ua, full }) {
    const at = (re) => known(re.exec(ua)?.[1]);
    const of = (brand) => known(full.find((b) => b.brand === brand)?.version);
    const chromium = of('Chromium') ?? at(/(?:HeadlessChrome|Chrome|Chromium)\/([\d.]+)/);
    if (/iPhone|iPad|iPod/.test(ua) || (/AppleWebKit\//.test(ua) && !chromium)) {
      // WebKit's own version is frozen at 605.1.15, so the engine's stays unknown.
      const engine = { name: 'webkit', version: null };
      const named = [[/CriOS\/([\d.]+)/, 'chrome'], [/FxiOS\/([\d.]+)/, 'firefox'], [/EdgiOS\/([\d.]+)/, 'edge'], [/OPT\/([\d.]+)/, 'opera'], [/Version\/([\d.]+).*Safari\//, 'safari']].find(([re]) => re.test(ua));
      return { browser: { name: named?.[1] ?? null, channel: null, version: named ? at(named[0]) : null }, engine };
    }
    const firefox = at(/Firefox\/([\d.]+)/);
    if (firefox) return { browser: { name: 'firefox', channel: null, version: firefox }, engine: { name: 'gecko', version: firefox } };
    if (!chromium) return { browser: { name: null, channel: null, version: null }, engine: { name: null, version: null } };
    const engine = { name: 'chromium', version: chromium };
    const make = (name, version) => ({ browser: { name, channel: null, version }, engine });
    if (UNNAMED.test(ua)) return make(null, null);
    for (const [brand, name] of BRANDS) if (full.some((b) => b.brand === brand)) return make(name, of(brand));
    if (/; wv\)/.test(ua)) return make('webview', chromium);
    if (/\bEdgA?\//.test(ua)) return make('edge', at(/\bEdgA?\/([\d.]+)/));
    if (/\bOPR\//.test(ua)) return make('opera', at(/\bOPR\/([\d.]+)/));
    if (/\bVivaldi\//.test(ua)) return make('vivaldi', at(/\bVivaldi\/([\d.]+)/));
    if (!full.length) return make('chrome', chromium);
    // The engine and the invented brand alone: an unbranded build. Any third brand is a browser
    // this doesn't know.
    const others = full.filter((b) => b.brand !== 'Chromium' && b.brand !== 'HeadlessChrome' && !/not.*brand/i.test(b.brand.replace(/[^a-z]/gi, '')));
    return make(others.length ? null : 'chromium', others.length ? null : chromium);
  }

  const OS = { Linux: 'linux', Android: 'android', Windows: 'windows', macOS: 'macos', iOS: 'ios' };

  function osOf(session, { ua, data, high }) {
    const platform = data.platform || /"([^"]*)"/.exec(headerOf(session.requests?.navigation, 'sec-ch-ua-platform') ?? '')?.[1];
    const touch = session.client?.probes?.environment?.maxTouchPoints;
    let name = null;
    if (platform) name = OS[platform] ?? null;
    else if (/iPhone|iPad|iPod/.test(ua)) name = 'ios';
    else if (/Android/.test(ua)) name = 'android';
    else if (/Windows NT/.test(ua)) name = 'windows';
    // An iPad asks for desktop sites under a Mac user agent; no Mac has a touch screen.
    // Without that measurement, either is possible.
    else if (/Macintosh/.test(ua)) name = touch == null ? null : touch > 1 ? 'ios' : 'macos';
    else if (/CrOS/.test(ua)) name = null;
    else if (/Linux/.test(ua)) name = 'linux';
    // The user agent's own version is frozen (Android 10, Windows NT 10.0), so it is never used.
    let version = high.platformVersion || null;
    if (name === 'windows' && version) {
      const m = Number(major(version));
      version = m >= 13 ? '11' : m >= 1 ? '10' : null;
    }
    return { name, version };
  }

  function formOf(os, { ua, data }) {
    if (os === null) return null;
    if (os === 'ios') return /iPhone|iPod/.test(ua) ? 'phone' : 'tablet';
    if (os === 'android') return (data.mobile ?? /Mobile/.test(ua)) ? 'phone' : 'tablet';
    return 'desktop';
  }

  // A public address on the SYN means the internet. A private or loopback one may be a network, a
  // tunnel or a container, and only the collector knows which.
  function networkOf(session) {
    const ip = session.tcpip?.tcp_syn?.src_ip;
    if (!ip) return null;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)/.test(ip)) return null;
    return /^(::1$|::ffff:|f[cd]|fe[89ab]|2001:db8:)/i.test(ip) ? null : 'internet';
  }

  function clickOf(click) {
    if (!click) return null;
    if (click.mode === 'auto') return 'auto';
    if (click.via === 'keyboard') return 'keyboard';
    if (click.pointer_type === 'touch') return 'touch';
    return click.via === 'pointer' ? 'pointer' : null;
  }

  function describe(session) {
    const id = identity(session);
    const { browser, engine } = browserOf(id);
    const os = osOf(session, id);
    const form = formOf(os.name, id);
    return {
      browser, engine, os, form,
      device: id.high.model || null,
      machine: null,
      display: /Headless/.test(id.ua) ? 'headless' : form === 'phone' ? 'phone' : null,
      network: networkOf(session),
      launch: null,
      click: clickOf(session.client?.click),
      captured: null,
      partial: [...['tls', 'http2', 'tcpip', 'requests', 'client'].filter((k) => !session[k]), ...(session.client && !session.client.probes ? ['probes'] : [])],
      caveats: [],
      source: null,
    };
  }

  const captureOf = (x) => (x?.meta && x.session ? x : { meta: describe(x), session: x });

  // ---- Which captures may be compared ----

  // Chrome for Testing counts as another browser than Chrome. An unknown channel isn't taken for it.
  const productOf = (meta) => (meta.browser?.name && meta.browser.channel === 'testing' ? `${meta.browser.name} for testing` : meta.browser?.name);

  function relate(a, b) {
    const reasons = [];
    const need = (what, x, y) => {
      if (x == null || y == null) reasons.push(`${what} unknown`);
      else if (x !== y) reasons.push(`${what}: ${x} against ${y}`);
    };
    need('operating system', a.os?.name, b.os?.name);
    need('form', a.form, b.form);
    need('engine', a.engine?.name, b.engine?.name);
    const nameA = productOf(a), nameB = productOf(b);
    const vA = major(a.browser?.version), vB = major(b.browser?.version);
    const eA = major(a.engine?.version), eB = major(b.engine?.version);
    let kind = 'none';
    if (nameA == null || nameB == null) reasons.push('browser unknown');
    else if (nameA === nameB) {
      if (vA === null || vB === null) reasons.push('browser version unknown');
      else kind = vA === vB ? 'noise' : 'evolution';
    } else if (eA === null || eB === null) reasons.push('engine version unknown');
    else if (eA === eB) kind = 'difference';
    else reasons.push(`${nameA} on engine ${eA} against ${nameB} on engine ${eB}`);
    if (reasons.length) return { kind: 'none', reasons, caveats: [] };

    const caveats = [];
    const note = (what, x, y) => {
      if (x == null || y == null || x === y) return;
      caveats.push(`${what}: ${x} against ${y}`);
    };
    // "159" against "159.0.8154.112" is one side knowing less, not another version.
    const version = (what, x, y) => {
      if (x != null && y != null && !`${x}.`.startsWith(`${y}.`) && !`${y}.`.startsWith(`${x}.`)) note(what, x, y);
    };
    if (kind !== 'difference') note('channel', a.browser.channel, b.browser.channel);
    if (kind === 'noise') version('full version', a.browser.version, b.browser.version);
    if (kind === 'difference') version('engine version', a.engine.version, b.engine.version);
    version('operating system version', a.os.version, b.os.version);
    return { kind, reasons, caveats };
  }

  function pick(meta, index) {
    // A visit rarely shows its channel. It is then taken for a stable one, not for a beta.
    const wanted = meta.browser.channel ?? 'stable';
    const channel = (r) => ((r.entry.meta.browser.channel ?? 'stable') === wanted ? 0 : 1);
    // Playwright's Chromium follows a testing configuration that no other build has.
    const testBuild = (r) => (r.entry.meta.browser.package === 'playwright' && meta.browser.package !== 'playwright' ? 1 : 0);
    const distance = (r) => Math.abs(major(meta.browser.version) - major(r.entry.meta.browser.version));
    const lacking = (r) => r.entry.meta.partial?.length ?? 0;
    const day = (r) => String(r.entry.meta.captured ?? '');
    const first = (list) => list.sort((x, y) => distance(x) - distance(y) || channel(x) - channel(y) || testBuild(x) - testBuild(y) || lacking(x) - lacking(y)
      || day(y).localeCompare(day(x)) || x.entry.id.localeCompare(y.entry.id))[0];
    const related = index.map((entry) => ({ entry, ...relate(meta, entry.meta) }));
    const best = first(related.filter((r) => r.kind === 'noise')) ?? first(related.filter((r) => r.kind === 'evolution' && distance(r) <= 2));
    return best ? { entry: best.entry, kind: best.kind, caveats: best.caveats } : null;
  }

  // ---- What is compared ----

  // GREASE is written "TLS_GREASE (0x0a0a)" or, among signature algorithms, 0x0a0a alone.
  const ungrease = (v) => (typeof v === 'string' ? (/^TLS_GREASE|^0x(?:a0a|([0-9a-f])a\1a)$/i.test(v) ? 'GREASE' : v)
    : Array.isArray(v) ? v.map(ungrease) : isObject(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ungrease(x)])) : v);
  const extensionId = (name) => Number(/\((\d+)\)$/.exec(name)?.[1] ?? NaN);
  const RESUMED = new Set([41, 42]); // pre_shared_key, early_data
  // Contents random or about the site: server name, padding, pre-shared key, key shares, encrypted
  // client hello. Only their presence is compared.
  const NO_CONTENTS = new Set([0, 21, 41, 51, 65037]);

  // JA4 says whether there was a server name (d or i), and counts it among the extensions: an IP
  // address gives t13i1516 where a domain gives t13d1517 from the same browser.
  const ja4 = (v) => v?.replace(/^(\w\d\d)([di])(\d\d)(\d\d)/, (_, start, sni, ciphers, n) => `${start}_${ciphers}${String(n - (sni === 'd')).padStart(2, '0')}`) ?? null;

  function tlsFields(session) {
    const t = session.tls;
    if (!t) return undefined;
    const list = (t.extensions ?? []).map((e) => ({ ...e, id: extensionId(e.name) }));
    const real = list.filter((e) => !/^TLS_GREASE/.test(e.name));
    const names = real.filter((e) => e.id !== 0 && !RESUMED.has(e.id)).map((e) => e.name);
    const out = {
      record_version: t.tls_version_record, negotiated_version: t.tls_version_negotiated,
      ciphers: t.ciphers && ungrease(t.ciphers),
      extensions: t.extensions && [...names].sort(),
      grease_extensions: t.extensions && list.length - real.length,
      extension_order: t.extensions && names,
      server_name: t.extensions && real.some((e) => e.id === 0),
      resumed: t.extensions && real.some((e) => RESUMED.has(e.id)),
      ja4: t.ja4 && ja4(t.ja4),
      ja4_websocket: ja4(session.requests?.websocket?.ja4) ?? undefined,
      extension: {},
    };
    for (const { name, id, ...contents } of real) {
      if (NO_CONTENTS.has(id) || !Object.keys(contents).length) continue;
      const values = Object.values(contents);
      out.extension[name.replace(/ \(.*/, '') + (id === 51764 ? '_51764' : '')] = ungrease(values.length === 1 ? values[0] : contents);
    }
    return out;
  }

  // The DTLS hello and STUN checks the server saw (session.webrtc, collector 5), and the codecs and offer
  // the page read, which older captures have too.
  function webrtcFields(session) {
    const { dtls, stun } = session.webrtc ?? {};
    const media = session.client?.second?.facts?.media;
    const out = {};
    if (stun) out.stun = { attributes: stun.attributes, ufrag_length: stun.ufrag_length, software: stun.software ?? null };
    if (dtls) {
      const { record_version, ciphers, extensions, extension_order, grease_extensions, extension } = tlsFields({ tls: { ...dtls, tls_version_record: dtls.record_version } });
      const shares = dtls.extensions.find((e) => extensionId(e.name) === 51)?.shared_keys;
      out.dtls = { ja4: dtls.ja4, record_version, hello_version: dtls.hello_version, ciphers, extensions, extension_order, grease_extensions, extension, key_shares: shares?.flatMap(Object.keys).map(ungrease) };
    }
    const [audio, video] = (media?.preparation?.receiver?.calls ?? []).map((c) => c.value?.codecs?.map((x) => `${x.mimeType} ${x.clockRate}${x.sdpFmtpLine ? ` ${x.sdpFmtpLine}` : ''}`));
    if (audio || video) out.codecs = { audio, video };
    // Without what each connection draws: ids, user name, password, certificate.
    out.offer = media?.snapshot?.connection?.sdp?.split('\r\n').filter((l) => l && !/^(c=|a=(fingerprint|ice-ufrag|ice-pwd|candidate|end-of-candidates))/.test(l)).map((l) => l.replace(/^(o=\S+).*/, '$1'));
    return out;
  }

  function http2Fields(session) {
    const out = {};
    const akamai = session.http2?.akamai_fingerprint;
    if (akamai) [out.settings, out.window_update, out.priority_frames, out.pseudo_headers] = akamai.split('|');
    const first = session.http2?.sent_frames?.find((f) => f.frame_type === 'HEADERS')?.priority;
    if (first) out.navigation_priority = { weight: first.weight, exclusive: first.exclusive };
    out.requests = {};
    for (const [kind, r] of Object.entries(session.requests ?? {})) {
      out.requests[kind] = { version: r.http_version, weight: r.priority?.weight, exclusive: r.priority?.exclusive };
    }
    return out;
  }

  function tcpFields(session) {
    const s = session.tcpip?.tcp_syn;
    if (!s) return undefined;
    return {
      // Each router on the way takes one off; stacks start at 64, 128 or 255.
      initial_ttl: [64, 128, 255].find((n) => s.ttl <= n), option_order: s.option_order, ip_version: s.ip_version,
      window: s.window, window_scale: s.window_scale, mss: s.mss, df: s.df, ecn: s.ecn,
    };
  }

  function pageFields(session) {
    const c = session.client;
    if (!c) return undefined;
    const probes = c.probes && { ...c.probes };
    if (isObject(probes?.high_entropy_user_agent?.high)) {
      // The high entropy answer repeats the low entropy one.
      const { brands, mobile, platform, ...high } = probes.high_entropy_user_agent.high;
      probes.high_entropy_user_agent = { ...probes.high_entropy_user_agent, high };
    }
    return unhost({ probes, chrome: c.chrome, partition: c.partition, gate: c.gate });
  }

  const failed = (v) => isObject(v) && typeof v.failed === 'string';

  // Rows for two values under one path. A key one side lacks is skipped: an older collector had no
  // such field. A null was measured, so it is compared.
  function walk(layer, path, a, b, ctx, rows) {
    if (a === undefined && b === undefined) return;
    // An extension only one side sends is in tls.extensions already.
    if ((layer === 'tls' && path[0] === 'extension' || layer === 'webrtc' && path[1] === 'extension') && (a === undefined || b === undefined)) return;
    const id = [layer, ...path].join('.');
    if (id === 'page.probes.empty') return; // an old check that measured nothing
    const push = (status, why) => rows.push({ id, layer, status, a, b, why });
    if (a === undefined || b === undefined) return void push('skipped', `not measured on side ${a === undefined ? 'a' : 'b'}`);
    if (failed(a) || failed(b)) return void push('skipped', `the probe failed: ${(failed(a) ? a : b).failed}`);
    if (isObject(a) && isObject(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(layer, [...path, k], a[k], b[k], ctx, rows);
      return;
    }
    const rule = find([layer, ...path]);
    if (equal(a, b)) return void push('same', '');
    if (layer === 'tcp' && !ctx.tcp) return void push('setup', 'TCP is comparable only when both sides came over a lan or the internet');
    if (!rule) return void push('noise', self.fpFields.UNCLASSIFIED);
    const verdict = rule.compare?.(a, b, ctx) ?? {};
    push(verdict.status ?? SCOPE_STATUS[rule.scope], [verdict.why ?? (rule.scope === 'browser' ? listDiff(a, b) : ''), rule.why].filter(Boolean).join('. '));
  }

  // ---- Headers ----

  // How the navigation started: a typed address, a link or a reload.
  // The form is sent by script, and a click on the page shortly before adds sec-fetch-user to it.
  const REACHED_BY = { navigation: ['sec-fetch-site', 'sec-fetch-user', 'referer', 'cache-control', 'pragma'], form: ['sec-fetch-user'] };
  const nameOf = (slot) => slot.split(': ', 1)[0].toLowerCase();
  const urgency = (slot) => slot.replace(/^(priority: )u=\d(, )?/i, '$1');

  // Headers a user turns on in the settings. Brave sends sec-gpc by default, so there it is the browser's.
  const PRIVACY = ['dnt', 'sec-gpc'];

  // Firefox with its cookie protection off or strict (network.cookie.cookieBehavior 0 or 1 instead of 5)
  // sends no sec-fetch-storage-access, and leaves referer where it was first set: with the protection it
  // sets it again, last. Both follow the setting, seen here as a cross-site frame without the header.
  const COOKIE_SETTING = "Firefox's cookie protection setting";
  function cookieSettingDiffers(a, b, meta, other) {
    if (meta.engine?.name !== 'gecko' || other.engine?.name !== 'gecko') return false;
    const sent = [a, b].map((s) => s.requests?.iframe?.order?.some((h) => nameOf(h) === 'sec-fetch-storage-access'));
    const split = [a, b].map((s) => s.client?.partition?.partitioned);
    return sent.includes(true) && sent.includes(false) && split[sent.indexOf(false)] === false;
  }

  function headerRows(kind, orderA, orderB, ctx, rows) {
    const id = `headers.${kind}`;
    const push = (suffix, status, a, b, why) => rows.push({ id: id + suffix, layer: 'headers', status, a, b, why });
    if (!orderA || !orderB) return void push('', 'skipped', orderA, orderB, `not measured on side ${orderA ? 'b' : 'a'}`);
    const a = unhost(orderA), b = unhost(orderB);
    const slot = (list, name) => list.find((s) => nameOf(s) === name) ?? null;
    const reached = REACHED_BY[kind] ?? [];
    const oneBrave = [ctx.a, ctx.b].filter((m) => m.browser?.name === 'brave').length === 1;
    const privacy = PRIVACY.filter((name) => !(name === 'sec-gpc' && oneBrave));
    // Without referer on one side only, that isn't the setting: it is compared as usual.
    const byCookies = !ctx.cookieSetting ? [] : slot(a, 'referer') && slot(b, 'referer') ? ['sec-fetch-storage-access', 'referer'] : ['sec-fetch-storage-access'];
    const keep = (list) => list.filter((s) => !reached.includes(nameOf(s)) && !privacy.includes(nameOf(s)) && !byCookies.includes(nameOf(s)));
    const r = self.compareHeaders(keep(a), keep(b));

    // Priority is left out when it would be the default u=3: its absence is an urgency too.
    const idle = (name) => name === 'priority' && urgency(slot(a, name) ?? slot(b, name)) === 'priority: ';
    const extra = r.extra.filter((n) => !idle(n)), missing = r.missing.filter((n) => !idle(n));
    // Its value says whether cross-site frames get their cookies, which the user can block. That it is
    // sent at all is the browser's.
    const cookies = ctx.kind === 'noise' && !ctx.fresh;
    const values = r.values.filter((v) => !v.name.startsWith('x-fp-') && !(cookies && v.name === 'sec-fetch-storage-access') && v.name !== 'x-requested-with' && (v.name === 'priority'
      ? urgency(`priority: ${v.mine}`) !== urgency(`priority: ${v.theirs}`) : !v.note));
    const why = [
      extra.length && `only in a: ${extra.join(', ')}`,
      missing.length && `only in b: ${missing.join(', ')}`,
      r.moved.length && `another place: ${r.moved.join(', ')}`,
      ...values.map((v) => `${v.name}: ${listDiff((v.mine ?? '').split(/, ?/), (v.theirs ?? '').split(/, ?/))}`),
    ].filter(Boolean).join('. ');
    push('', why ? 'differs' : 'same', a, b, why);

    const aside = (name, status, reason) => {
      const x = slot(a, name), y = slot(b, name);
      if (x !== y) push(`.${name}`, status, x, y, reason);
    };
    for (const name of reached) aside(name, 'setup', 'follows how the request started: typed, by a link, reloaded or after a click');
    if (cookies && ![...extra, ...missing].includes('sec-fetch-storage-access')) aside('sec-fetch-storage-access', 'device', ctx.cookieSetting ? COOKIE_SETTING : 'the user can block third-party cookies');
    if (ctx.cookieSetting) {
      const after = (list) => {
        const names = list.map(nameOf).filter((n) => n !== 'sec-fetch-storage-access' && !privacy.includes(n));
        return `after ${names[names.indexOf('referer') - 1] ?? 'nothing'}`;
      };
      if (byCookies.includes('referer') && !reached.includes('referer')) {
        const x = slot(a, 'referer'), y = slot(b, 'referer');
        if (x !== y) push('.referer', 'differs', x, y, 'another value');
        else if (after(a) !== after(b)) push('.referer', 'device', after(a), after(b), COOKIE_SETTING);
      }
    }
    for (const name of privacy) aside(name, 'device', "the user's privacy setting");
    if (!extra.includes('accept-language') && !missing.includes('accept-language')) aside('accept-language', 'device', "the user's languages");
    if (![...extra, ...missing].includes('x-requested-with')) aside('x-requested-with', 'setup', 'the app that holds the WebView');
    if (![...extra, ...missing, ...values.map((v) => v.name)].includes('priority')) aside('priority', 'noise', 'the urgency follows load timing');
  }

  function compareAllHeaders(a, b, ctx, rows) {
    if (!a.requests && !b.requests) return;
    const nav = (s) => {
      const r = s.requests?.navigation;
      const brands = headerOf(r, 'sec-ch-ua');
      return { 'user-agent': headerOf(r, 'user-agent') ?? s.user_agent, 'sec-ch-ua': brands ? parseBrands(brands) : r?.headers ? null : undefined };
    };
    walk('headers', ['identity'], nav(a), nav(b), ctx, rows);
    const kinds = new Set([...Object.keys(a.requests ?? {}), ...Object.keys(b.requests ?? {})]);
    for (const kind of kinds) headerRows(kind, a.requests?.[kind]?.order, b.requests?.[kind]?.order, ctx, rows);
  }

  // ---- The comparison ----

  // How many scripts the widget's page had, which tells apart the versions of this site's page.
  const scriptsOf = (session) => session.client?.probes?.document_structure?.tags?.split(' ').filter((t) => t === 'script').length ?? null;

  function compare(x, y, { force = false, fresh = false } = {}) {
    const a = captureOf(x), b = captureOf(y);
    const { kind, reasons, caveats } = relate(a.meta, b.meta);
    const counts = { same: 0, differs: 0, device: 0, noise: 0, setup: 0, skipped: 0 };
    if (kind === 'none' && !force) return { kind, reasons, caveats, counts, rows: [] };
    const s = a.session, t = b.session;
    const reachable = (m) => m.network === 'lan' || m.network === 'internet';
    const ctx = { a: a.meta, b: b.meta, kind, fresh, cookieSetting: kind === 'noise' && !fresh && cookieSettingDiffers(s, t, a.meta, b.meta), tcp: reachable(a.meta) && reachable(b.meta), samePage: scriptsOf(s) === scriptsOf(t) };
    const rows = [];
    walk('tls', [], tlsFields(s), tlsFields(t), ctx, rows);
    walk('http2', [], http2Fields(s), http2Fields(t), ctx, rows);
    walk('tcp', [], tcpFields(s), tcpFields(t), ctx, rows);
    compareAllHeaders(s, t, ctx, rows);
    walk('webrtc', [], webrtcFields(s), webrtcFields(t), ctx, rows);
    walk('page', [], pageFields(s), pageFields(t), ctx, rows);
    for (const r of rows) counts[r.status]++;
    if (kind === 'none') caveats.push('not comparable: the rows were forced');
    const collector = (v) => (v.client ? v.client.collector ?? 1 : null);
    if (collector(s) && collector(t) && collector(s) !== collector(t)) caveats.push(`collector: ${collector(s)} against ${collector(t)}`);
    if (!ctx.samePage) caveats.push("collector: the two visits had not the same version of this site's page");
    return { kind, reasons, caveats, counts, rows };
  }

  // ---- What one session contradicts by itself ----

  function selfCheck(session) {
    const out = [];
    const add = (id, what, values) => out.push({ id, what, values });
    const c = session.client ?? {}, p = c.probes ?? {};
    const env = isObject(p.environment) && !failed(p.environment) ? p.environment : {};
    const worker = isObject(p.worker_navigator) && !failed(p.worker_navigator) ? p.worker_navigator : {};
    const { ua, data, brands } = identity(session);
    const nav = session.requests?.navigation;
    const differ = (x, y) => x != null && y != null && !equal(x, y);

    const chromium = brands.find((b) => b.brand === 'Chromium')?.version;
    const uaMajor = /(?:Chrome|Chromium)\/(\d+)/.exec(ua)?.[1];
    if (brands.length && !uaMajor) add('hints.engine', 'client hints from a browser whose user agent names no Chromium', { user_agent: ua, brands });
    else if (chromium && differ(major(chromium), uaMajor)) add('hints.version', "the user agent and the client hints give another Chromium version", { user_agent: ua, brands });
    for (const [brand, re] of [['Microsoft Edge', /\bEdgA?\/(\d+)/], ['Opera', /\bOPR\/(\d+)/]]) {
      const hint = major(brands.find((b) => b.brand === brand)?.version), named = re.exec(ua)?.[1] ?? null;
      if (brands.length && hint !== named) add('hints.brand', `the user agent and the client hints disagree on ${brand}`, { user_agent: ua, brands });
    }
    if (data.mobile != null && ua && data.mobile !== /Mobile/.test(ua)) add('hints.mobile', 'the user agent and the client hints disagree on mobile', { user_agent: ua, mobile: data.mobile });
    // Without client hints, the only other place where the page names the system.
    const NAVIGATOR = [[/iPhone/, /^iPhone/], [/iPad/, /^iPad/], [/Macintosh/, /^Mac/], [/Windows NT/, /^Win/], [/Android|Linux|CrOS/, /^(Linux|Android)/]];
    const expected = NAVIGATOR.find(([re]) => re.test(ua))?.[1];
    if (expected && typeof env.platform === 'string' && env.platform && !expected.test(env.platform)) add('system.platform', 'navigator.platform names another system than the user agent', { user_agent: ua, platform: env.platform });
    const PLATFORM = { Linux: /X11; .*Linux/, Android: /Android/, Windows: /Windows NT/, macOS: /Macintosh/ };
    if (ua && PLATFORM[data.platform] && !PLATFORM[data.platform].test(ua)) add('hints.platform', 'the user agent and the client hints name another system', { user_agent: ua, platform: data.platform });

    for (const k of ['userAgent', 'platform', 'language', 'languages', 'hardwareConcurrency', 'deviceMemory']) {
      if (differ(env[k], worker[k])) add(`worker.${k}`, `the worker and the page give another ${k}`, { page: env[k], worker: worker[k] });
    }
    if (differ(p.intl?.time_zone, worker.timeZone)) add('worker.timeZone', 'the worker and the page give another time zone', { page: p.intl.time_zone, worker: worker.timeZone });

    for (const [kind, r] of Object.entries(session.requests ?? {})) {
      const sent = headerOf(r, 'user-agent');
      if (differ(sent, env.userAgent)) { add('headers.user-agent', `the ${kind} request's user-agent isn't navigator.userAgent`, { header: sent, page: env.userAgent }); break; }
    }
    const hints = headerOf(nav, 'sec-ch-ua');
    if (hints && Array.isArray(data.brands) && !equal(parseBrands(hints), data.brands.map(({ brand, version }) => ({ brand, version })))) add('headers.sec-ch-ua', "sec-ch-ua isn't navigator.userAgentData.brands", { header: hints, page: data.brands });
    const system = /"([^"]*)"/.exec(headerOf(nav, 'sec-ch-ua-platform') ?? '')?.[1];
    if (data.platform && differ(system, data.platform)) add('headers.sec-ch-ua-platform', "sec-ch-ua-platform isn't navigator.userAgentData.platform", { header: system, page: data.platform });
    // Only the first language's base: Chrome adds "fr" after "fr-FR" by itself, Brave sends fewer.
    const base = (l) => l?.split(/[-,;]/)[0].trim().toLowerCase();
    const accept = headerOf(nav, 'accept-language');
    if (accept && env.language && base(accept) !== base(env.language)) add('headers.accept-language', "accept-language doesn't start with navigator.language", { header: accept, page: env.language });

    const gate = c.gate;
    if (gate && gate.agrees === false) add('engine.claim', 'the engine that runs is not the one the user agent claims', { engine: gate.engine, claimed: gate.claimed, marks: gate.marks });

    if ([session.webrtc?.address, c.second?.facts?.media?.snapshot?.stun?.address].includes('different')) add('webrtc.address', 'WebRTC reaches the internet from another address than this page: a VPN or proxy may cover only one of them', { address: 'different' });

    // Android's WebView names its app on each request, whatever user agent the app gave it.
    const app = headerOf(nav, 'x-requested-with');
    if (app && brands.length && !brands.some((b) => /WebView/.test(b.brand))) add('engine.webview', 'a WebView that the client hints name otherwise', { 'x-requested-with': app, brands });

    const audit = p.environment_audit ?? {};
    if (env.webdriver === true) add('automation.webdriver', 'navigator.webdriver is true', { webdriver: true });
    // Every engine defines it, false or not, so a missing one was removed.
    if (audit.webdriver_descriptor === 'absent') add('automation.webdriver_removed', 'navigator.webdriver was removed', { descriptor: 'absent', webdriver: env.webdriver ?? null });
    if (audit.automation?.length) add('automation.globals', 'automation tools left globals', { globals: audit.automation });

    const patched = [...(p.native_inspection?.not_native ?? [])];
    for (const [where, checks] of Object.entries(isObject(c.chrome) ? c.chrome : {})) {
      if (!isObject(checks)) continue;
      for (const m of checks.devtools?.console_not_native ?? []) patched.push(`${where}: console.${m}`);
      if (checks.permissions?.query_native === false) patched.push(`${where}: permissions.query`);
      const shapes = checks.plugins?.shapes ?? {};
      if (shapes.getter_native === false) patched.push(`${where}: navigator.plugins`);
      if (shapes.item_native === false) patched.push(`${where}: plugins.item`);
      if (shapes.own_property === true) patched.push(`${where}: navigator.plugins, defined on navigator itself`);
      const o = checks.chrome_object ?? {};
      for (const [k, native] of o.app?.native ?? []) if (!native) patched.push(`${where}: chrome.app.${k}`);
      if (o.csi?.native === false) patched.push(`${where}: chrome.csi`);
      if (o.load_times?.native === false) patched.push(`${where}: chrome.loadTimes`);
    }
    if (patched.length) add('native', 'built-in functions were replaced', { functions: patched });
    return out;
  }

  self.fpCompare = { describe, relate, pick, compare, selfCheck };
})();
