// Says, for each field web/compare.js reads, what a difference in it is about:
//   browser  the browser, its version or whatever drives it: the only scope that is highlighted
//   device   hardware, system, locale, fonts, window, or the user's settings
//   setup    how the visit was made: network, launch, click, this site's own page
//   noise    changes between two visits of one browser
//
// The first matching line wins. In a path, * stands for one part and a final ** for any number of
// them, none included. tools/stability.mjs checks this table against repeat captures.
(() => {
  const SCOPE_STATUS = { browser: 'differs', device: 'device', setup: 'setup', noise: 'noise' };

  // A field with no line here is reported as noise, with this reason: highlighting it would claim
  // that it tells browsers apart, which nobody has checked. tools/stability.mjs lists such fields.
  const UNCLASSIFIED = 'unclassified: no line in web/fields.js, so not highlighted';

  // What two lists don't share, and whether what they share comes in another order.
  function listDiff(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return '';
    const text = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
    const x = a.map(text), y = b.map(text);
    const onlyA = x.filter((v) => !y.includes(v)), onlyB = y.filter((v) => !x.includes(v));
    const moved = x.filter((v) => y.includes(v)).join('\n') !== y.filter((v) => x.includes(v)).join('\n');
    return [
      onlyA.length && `only in a: ${onlyA.join(', ')}`,
      onlyB.length && `only in b: ${onlyB.join(', ')}`,
      moved && 'another order',
    ].filter(Boolean).join('; ');
  }

  // ---- Comparators: (a, b, ctx) => { status, why }, or null to follow the scope ----

  const major = (v) => /^\d+/.exec(v ?? '')?.[0];
  const VERSION_ONLY = { status: 'same', why: 'only the version numbers, which the relation already gives' };

  // The user agent without the capture's own versions, and without its system part.
  function userAgent(a, b, ctx) {
    if (typeof a !== 'string' || typeof b !== 'string') return null;
    const strip = (ua, meta) => [[meta.browser, 'browser'], [meta.engine, 'engine']].reduce((s, [x, name]) => {
      const m = major(x?.version);
      return m ? s.replace(new RegExp(`([/:])${m}(?:\\.\\d+)+`, 'g'), `$1{${name}}`) : s;
    }, ua);
    const x = strip(a, ctx.a), y = strip(b, ctx.b);
    if (x === y) return VERSION_ONLY;
    const system = (ua) => ua.replace(/\([^)]*\)/, '()');
    return system(x) === system(y) ? { status: 'device', why: 'only the system part' } : null;
  }

  // Brands, their order and the invented one follow the version: Chromium shuffles them by it.
  function brands(a, b, ctx) {
    if (!Array.isArray(a) || !Array.isArray(b)) return null;
    const show = (list, meta) => list.map(({ brand, version }) => ([meta.browser, meta.engine].some((x) => major(x?.version) === version) ? brand : `${brand} ${version}`));
    const why = listDiff(show(a, ctx.a), show(b, ctx.b));
    return why ? { why } : VERSION_ONLY;
  }

  // Chromium shuffles its extensions on each connection. Firefox has a fixed order.
  const extensionOrder = (a, b, ctx) => (ctx.a.engine?.name === 'gecko' && ctx.b.engine?.name === 'gecko'
    ? { status: 'differs', why: "Firefox's order is fixed" } : null);

  // Brave draws these again for each site and session, on purpose.
  const farbled = (a, b, ctx) => ([ctx.a, ctx.b].some((m) => m.browser?.name === 'brave')
    ? { status: 'noise', why: 'Brave randomizes it' } : null);

  // An extension adds names too, so between two visits of one version the count says nothing. This site's
  // own scripts add a name each, so pages with other scripts can't be compared. And Firefox
  // 162 has 994 names on one machine and 996 on the others, whichever its package.
  function windowNames(a, b, ctx) {
    if (!ctx.samePage) return { status: 'setup', why: "this site's scripts add names, and the two pages had not the same ones" };
    if (ctx.kind === 'noise' && !ctx.fresh) return { status: 'device', why: 'for one version, extensions decide it: they add names, and which was not recorded' };
    return ctx.a.engine?.name === 'gecko' && ctx.b.engine?.name === 'gecko'
      ? { status: 'device', why: 'the count varies between machines on Firefox; which names was not recorded' } : null;
  }

  // Between two visits of one version, what the user can set in the browser is the user's. Between two
  // browsers it is their defaults, and two fresh profiles (the lab's) have nothing set.
  const setting = (why) => (a, b, ctx) => (ctx.kind === 'noise' && !ctx.fresh ? { status: 'device', why } : null);
  const blocked = setting('the user can block storage and cookies, in every frame or only in cross-site ones');

  // A setting in Firefox's preferences page. In Chrome only a flag or a driver changes it.
  const partition = (a, b, ctx) => (ctx.a.engine?.name === 'gecko' ? setting("Firefox's cookie protection setting")(a, b, ctx) : null);

  // H.265 needs hardware or system support. Firefox downloads H.264 as a plugin after its first start.
  function codecs(a, b, ctx) {
    if (!Array.isArray(a) || !Array.isArray(b)) return null;
    const odd = [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))];
    const only = (name) => odd.length > 0 && odd.every((x) => x.startsWith(`video/${name} `));
    if (only('H265')) return { status: 'device', why: 'only H.265, which the system or the GPU decodes' };
    if (only('H264') && ctx.kind === 'noise' && ctx.a.engine?.name === 'gecko') return { status: 'device', why: 'only H.264, a plugin Firefox downloads later' };
    return null;
  }

  // Windows, macOS and iOS browsers give one fixed name, whatever the processor.
  const platform = (a, b, ctx) => (['windows', 'macos', 'ios'].includes(ctx.a.os?.name) && ctx.a.os.name === ctx.b.os?.name
    ? { status: 'differs', why: 'fixed on this system, so another one was set or betrays another system' } : null);

  // The browser decides which permissions exist, the user the state of these.
  const permission = (a, b) => ([a, b].every((s) => ['granted', 'denied', 'prompt', 'default'].includes(s))
    ? null : { status: 'differs', why: 'one side does not know this permission' });

  const blockable = (a, b, ctx) => permission(a, b) ?? setting('the user can change this state')(a, b, ctx);

  // Where the page's scripts are and at which line says nothing of the browser.
  function stack(a, b) {
    const shape = (s) => JSON.stringify(s).replace(/https?:\/\/[^\s"')]+/g, 'URL');
    return shape(a) === shape(b) ? { status: 'setup', why: "only the place in this site's script" } : null;
  }

  // canPlay follows the order of AUDIO_TYPES and VIDEO_TYPES in web/probes.js.
  const HARDWARE_CODECS = { 1: 'AC-3', 2: 'E-AC-3', 11: 'HEVC' };
  function canPlay(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return null;
    const at = a.flatMap((v, i) => (v === b[i] ? [] : [i]));
    return at.every((i) => HARDWARE_CODECS[i])
      ? { status: 'device', why: `only ${at.map((i) => HARDWARE_CODECS[i]).join(', ')}, which the system or the GPU decodes` }
      : { why: `types ${at.join(', ')} of the 18 asked` };
  }

  const resumed = 'a resumed connection adds it';
  const USER_PERMISSION = 'the user or whoever launched the browser can change this state';
  const CHROME = 'page.chrome.*';

  const TABLE = [
    // TLS
    ['tls.server_name', 'setup', 'an IP address in the URL sends no server name (JA4 d or i); left out of ja4 and extensions'],
    ['tls.resumed', 'setup', resumed],
    ['tls.extension.session_ticket', 'setup', resumed],
    ['tls.extension.unknown_51764', 'noise', "trust anchor ids follow the browser's root store, which updates apart from it"],
    ['tls.extension_order', 'noise', 'Chromium shuffles it on each connection', extensionOrder],
    ['tls.**', 'browser', ''],

    // HTTP/2
    ['http2.requests.*.weight', 'noise', 'derived from the priority urgency, which follows load timing'],
    ['http2.**', 'browser', ''],

    // TCP: the system's stack, seen only over a lan or the internet
    ['tcp.initial_ttl', 'browser', "the system's: another one means another system or a proxy"],
    ['tcp.option_order', 'browser', "the system's: another one means another system or a proxy"],
    ['tcp.ip_version', 'setup', 'the network'],
    ['tcp.**', 'device', 'the system, its settings and the path decide'],

    // WebRTC
    ['webrtc.dtls.extension_order', 'noise', 'Chromium shuffles it on each connection', extensionOrder],
    ['webrtc.dtls.**', 'browser', ''],
    ['webrtc.stun.**', 'browser', ''],
    ['webrtc.codecs.*', 'browser', '', codecs],
    ['webrtc.offer', 'browser', ''],

    // Headers: the lists of each request kind are compared in web/compare.js
    ['headers.identity.user-agent', 'browser', '', userAgent],
    ['headers.identity.sec-ch-ua', 'browser', '', brands],

    // Page: who the browser says it is
    ['page.probes.environment.userAgent', 'browser', '', userAgent],
    ['page.probes.worker_navigator.userAgent', 'browser', '', userAgent],
    ['page.probes.high_entropy_user_agent.brands', 'browser', '', brands],
    ['page.probes.high_entropy_user_agent.high.fullVersionList', 'noise', 'full versions change within a major; brands are compared on their own'],
    ['page.probes.high_entropy_user_agent.high.uaFullVersion', 'noise', 'full versions change within a major'],
    ['page.probes.high_entropy_user_agent.high.*', 'device', 'processor, model and system version'],
    ['page.probes.high_entropy_user_agent.**', 'browser', ''],

    // Page: device, locale, window
    ['page.probes.audio.sum', 'device', 'depends on the processor; Brave randomizes it', farbled],
    ['page.probes.audio.maxChannels', 'device', 'the audio output'],
    ['page.probes.behavior.touch_points', 'device', 'the screen'],
    ['page.probes.behavior.pointer', 'device', 'the pointing device; none under headless sway'],
    ['page.probes.behavior.hover', 'device', 'the pointing device; none under headless sway'],
    ['page.probes.behavior.*', 'setup', 'whether the window had focus'],
    ['page.probes.computed_style_hash.hash', 'device', 'follows the window size and the fonts'],
    ['page.probes.date_parsing_offsets.**', 'device', 'the time zone and the locale'],
    ['page.probes.emoji_color.*', 'device', 'the emoji font'],
    ['page.probes.environment.language', 'device', 'the locale'],
    ['page.probes.environment.languages', 'device', 'the locale'],
    ['page.probes.environment.platform', 'device', 'the processor', platform],
    ['page.probes.environment.cookieEnabled', 'browser', '', blocked],
    ['page.probes.environment.hardwareConcurrency', 'device', 'the processor'],
    ['page.probes.environment.deviceMemory', 'device', 'the memory'],
    ['page.probes.environment.maxTouchPoints', 'device', 'the screen'],
    ['page.probes.environment.screen', 'device', 'the screen'],
    ['page.probes.environment.window', 'device', 'the window'],
    ['page.probes.environment.orientation', 'device', 'the screen'],
    ['page.probes.environment.**', 'browser', ''],
    ['page.probes.font_enumeration', 'device', 'the installed fonts'],
    ['page.probes.graphics.canvas', 'device', 'the fonts and the GPU; Firefox and Brave randomize it'],
    ['page.probes.graphics.webgl.version', 'browser', ''],
    ['page.probes.graphics.webgl.**', 'device', 'the GPU and its driver; null without one'],
    ['page.probes.graphics.webgpu', 'browser', ''],
    ['page.probes.intl.list', 'browser', ''],
    ['page.probes.intl.segmenter', 'browser', ''],
    ['page.probes.intl.*', 'device', 'the locale and the time zone'],
    ['page.probes.keyboard_layout.keys', 'device', 'the keyboard'],
    ['page.probes.keyboard_layout.Key*', 'device', 'the keyboard'],
    ['page.probes.keyboard_layout.**', 'browser', ''],
    ['page.probes.rects.client_rects', 'browser', ''],
    ['page.probes.rects.*', 'device', 'the fonts and the screen scale'],
    ['page.probes.svg_geometry.chars', 'browser', ''],
    ['page.probes.svg_geometry.*', 'device', 'the fonts and the screen scale'],
    ['page.probes.storage.quota', 'device', 'the free disk space'],
    ['page.probes.storage.persisted', 'setup', 'whether this site was visited before'],
    ['page.probes.storage.indexed_db', 'browser', ''],
    ['page.probes.storage.*', 'browser', '', blocked],
    ['page.probes.stylesheets.media', 'device', "the screen and the user's preferences"],
    ['page.probes.stylesheets.supports', 'browser', ''],
    ['page.probes.summarizer_availability', 'device', 'needs a capable machine and a downloaded model; apis.missing says if it exists'],
    ['page.probes.worker_navigator.onLine', 'noise', 'the connection'],
    ['page.probes.worker_navigator.language', 'device', 'the locale'],
    ['page.probes.worker_navigator.languages', 'device', 'the locale'],
    ['page.probes.worker_navigator.timeZone', 'device', 'the time zone'],
    ['page.probes.worker_navigator.platform', 'device', 'the processor', platform],
    ['page.probes.worker_navigator.hardwareConcurrency', 'device', 'the processor'],
    ['page.probes.worker_navigator.deviceMemory', 'device', 'the memory'],
    ['page.probes.worker_navigator.**', 'browser', ''],

    // Page: the visit and this site's page
    ['page.probes.clock_resolution.steps', 'noise', 'load'],
    ['page.probes.document_structure.**', 'setup', "this site's own page, or an extension's additions"],
    ['page.probes.document_summary.ready', 'noise', 'load timing'],
    ['page.probes.document_summary.*', 'setup', "this site's own page, and whether the window had focus"],
    ['page.probes.image.effective_type', 'noise', 'the connection'],
    ['page.probes.image.online', 'noise', 'the connection'],
    ['page.probes.network_information.saveData', 'device', "the user's setting"],
    ['page.probes.network_information.*', 'noise', 'the connection'],
    ['page.probes.parent_info.width', 'device', 'the window'],
    ['page.probes.parent_info.height', 'device', 'the window'],
    ['page.probes.parent_info.*', 'setup', 'how the page was reached'],
    ['page.probes.performance_entries', 'noise', 'load timing'],
    ['page.probes.private_token.value', 'noise', 'whether an issuer gave a token'],
    ['page.probes.stack.first', 'browser', '', stack],
    ['page.probes.stylesheets.sheets', 'setup', "this site's own page"],
    ['page.probes.websocket_echo.*', 'noise', 'timing'],

    // Page: the browser itself
    ['page.probes.audio.**', 'browser', ''],
    ['page.probes.clock_resolution.**', 'browser', ''],
    ['page.probes.computed_style_hash.properties', 'browser', '', setting('an experimental feature switched on or off adds or removes CSS properties')],
    ['page.probes.computed_style_hash.**', 'browser', ''],
    ['page.probes.console.**', 'browser', ''],
    ['page.probes.dom_mutation', 'browser', ''],
    ['page.probes.environment_audit.window_properties', 'browser', '', windowNames],
    ['page.probes.environment_audit.hash', 'browser', '', windowNames],
    ['page.probes.environment_audit.**', 'browser', ''],
    ['page.probes.error_message_length', 'browser', ''],
    ['page.probes.image.**', 'browser', ''],
    ['page.probes.isolation.**', 'browser', ''],
    ['page.probes.math.**', 'browser', ''],
    ['page.probes.media.canPlay', 'browser', '', canPlay],
    ['page.probes.media.**', 'browser', ''],
    ['page.probes.native_inspection.checked', 'setup', "how many this site's page checked"],
    ['page.probes.native_inspection.**', 'browser', ''],
    ['page.probes.network_information', 'browser', ''],
    ['page.probes.private_token.**', 'browser', ''],
    ['page.probes.stack.**', 'browser', ''],
    ['page.probes.worker_fetch.**', 'browser', ''],

    // Page: the Chrome checks, in the top page and in the cross-site frame
    [`${CHROME}.elapsed_ms`, 'noise', 'load'],
    [`${CHROME}.apis.heap_limit`, 'device', 'the memory'],
    [`${CHROME}.apis.checked`, 'setup', "how many this site's page checked"],
    [`${CHROME}.apis.**`, 'browser', ''],
    [`${CHROME}.chrome_object.**`, 'browser', ''],
    [`${CHROME}.devtools.size_gap`, 'device', 'the window'],
    [`${CHROME}.devtools.stack_read`, 'browser', 'a driver or open developer tools'],
    [`${CHROME}.devtools.**`, 'browser', ''],
    ...['camera', 'clipboard-read', 'geolocation', 'microphone', 'midi', 'notifications', 'push'].map((name) => [`${CHROME}.permissions.states.${name}`, 'setup', USER_PERMISSION, permission]),
    [`${CHROME}.permissions.states.persistent-storage`, 'setup', 'whether this site was visited before', permission],
    [`${CHROME}.permissions.notification`, 'setup', USER_PERMISSION, permission],
    [`${CHROME}.permissions.states.*`, 'browser', '', blockable],
    [`${CHROME}.permissions.**`, 'browser', ''],
    [`${CHROME}.plugins.plugins`, 'browser', '', farbled],
    [`${CHROME}.plugins.mime_types`, 'browser', '', farbled],
    [`${CHROME}.plugins.pdf_plugin`, 'browser', '', farbled],
    [`${CHROME}.plugins.**`, 'browser', ''],
    [`${CHROME}.voices.count`, 'device', "the system's voices add to the browser's own"],
    [`${CHROME}.voices.local`, 'device', "the system's voices"],
    [`${CHROME}.voices.default`, 'device', 'the locale and the installed voices'],
    [`${CHROME}.voices.google`, 'browser', "Chrome's own voices, which drivers turn off with its component extensions"],
    [`${CHROME}.voices`, 'browser', ''],
    [`${CHROME}.widevine.**`, 'browser', ''],
    [`${CHROME}.skipped`, 'browser', ''],
    [`${CHROME}.engine`, 'browser', ''],

    ['page.partition.**', 'browser', "storage partitioning, or the user's choice on third-party cookies", partition],
    ['page.gate.**', 'browser', ''],
  ].map(([path, scope, why, compare]) => ({ path, parts: path.split('.'), scope, why, compare }));

  const partMatches = (pattern, part) => pattern === '*' || pattern === part || (pattern.length > 1 && pattern.endsWith('*') && part.startsWith(pattern.slice(0, -1)));

  function matches(parts, path) {
    const open = parts[parts.length - 1] === '**';
    const fixed = open ? parts.slice(0, -1) : parts;
    return (open ? path.length >= fixed.length : path.length === fixed.length) && fixed.every((p, i) => partMatches(p, path[i]));
  }

  const cache = new Map();
  // The line for a path, given as its parts since a key may hold a dot, or null.
  function find(path) {
    const key = path.join('\n');
    if (!cache.has(key)) cache.set(key, TABLE.find((f) => matches(f.parts, path)) ?? null);
    return cache.get(key);
  }

  self.fpFields = { SCOPE_STATUS, UNCLASSIFIED, TABLE, find, listDiff };
})();
