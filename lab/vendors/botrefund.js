// The browser checks one real bot-detection product (Seatext's BotRefund, botrefund.js with its
// st-probes.js and st-vcore.js, December 2026) runs to tell people from automated clients, written
// again from what its collectors do. None of its code is reused. What serves only its own protocol
// or needs its servers is left out: the beacons and identity calls, the DNS-leak and network probes,
// the IP and geo lookups, the ad-pixel guard, the WASM scoring that turns these into a verdict, and
// anything kept across visits. Each section returns what it measured plus `flags`: the names of the
// checks that fire, in the product's own words where it has them. Results go to the session's
// "vendors.botrefund" section.

// To refresh it, pull https://cdn.seatext.com/botrefund.js, https://cdn.seatext.com/st-probes.js, and https://cdn.seatext.com/st-vcore.js
// Links came from https://botrefund.botrefund.com/documentation

(() => {
  const started = performance.now();
  const ua = navigator.userAgent || '';
  const mobileUA = /Mobi|Android|iPhone|iPad|iPod/i.test(ua) || !!navigator.userAgentData?.mobile;
  const desktopOS = /Windows NT|Macintosh/i.test(ua);
  const windowsUA = /Windows/i.test(ua);
  const chromeMajor = +(/Chrome\/(\d+)/.exec(ua)?.[1] ?? 0);
  // Chrome itself, not another vendor's Chromium: the product's own test.
  const retailChromeUA = /Chrome/i.test(ua) &&
    !/Edge|Edg|OPR|Opera|Android|Mobile|wv|CriOS|FxiOS|SamsungBrowser|Brave|Vivaldi/i.test(ua) && !navigator.brave;
  const source = (f) => { try { return Function.prototype.toString.call(f); } catch { return null; } };
  const native = (f) => (source(f) ?? '').includes('[native code]');
  const timeout = (p, ms, fallback) => Promise.race([p, new Promise((r) => setTimeout(() => r(fallback), ms))]);
  const own = (o, k) => { try { return Object.getOwnPropertyDescriptor(o, k); } catch { return undefined; } };

  // ---- Watchers the product installs as soon as it loads, read when the checks run. ----

  const seen = {
    events: {}, untrusted: {}, holds: [], centered: [], fast_empty_coalesced: 0, straight_strokes: [],
    zendriver_line: null, pointer_moves: 0, coalesced_moves: 0, synthetic_submit: false,
    first_blur_ms: null, hidden_within_200ms: false, honeypot: false, injected_scripts: [], late_agents: [],
    anonymous_dom_callers: [],
  };
  const now = () => performance.now() - started;
  const count = (e) => {
    seen.events[e.type] = (seen.events[e.type] || 0) + 1;
    if (e.isTrusted === false) seen.untrusted[e.type] = (seen.untrusted[e.type] || 0) + 1;
  };
  const clickable = (el) => el?.closest?.('a, button, [role="button"], [role="link"], input[type="button"], input[type="submit"], [onclick]');
  const downs = {};
  const stroke = [];
  const firstMoves = [];
  let lastMove = null;
  const listen = (t, f, target = window) => target.addEventListener(t, f, { capture: true, passive: true });
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'keydown', 'input', 'paste', 'change', 'touchstart']) listen(t, count);
  listen('pointerdown', (e) => { downs[e.pointerId] = performance.now(); });
  listen('pointerup', (e) => {
    if (e.pointerType === 'touch') return;
    const target = clickable(e.target);
    if (!target) return;
    if (downs[e.pointerId] !== undefined) {
      // A press shorter than 20 ms on something clickable: no finger is that quick.
      const held = performance.now() - downs[e.pointerId];
      delete downs[e.pointerId];
      seen.holds.push(Math.round(held * 100) / 100);
    }
    // A click within 0.75 px of the centre of an element at least 32 px wide and high.
    const r = target.getBoundingClientRect();
    const dx = Math.abs(e.clientX - (r.left + r.width / 2));
    const dy = Math.abs(e.clientY - (r.top + r.height / 2));
    if (r.width >= 32 && r.height >= 32 && dx <= 0.75 && dy <= 0.75) seen.centered.push({ tag: target.tagName, dx, dy });
  });
  const perpendicular = (pts) => {
    const a = pts[0], b = pts.at(-1);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    let max = 0;
    for (const p of pts.slice(1, -1)) max = Math.max(max, Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len);
    return { len, max };
  };
  listen('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const t = performance.now();
    seen.pointer_moves++;
    let coalesced = -1;
    try { coalesced = e.getCoalescedEvents().length; } catch { /* */ }
    if (coalesced > 1) seen.coalesced_moves += coalesced;
    // Faster than 800 px/s with no coalesced events: a dispatched event, not a polled device.
    if (lastMove && t - lastMove.t > 1) {
      const v = Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y) / ((t - lastMove.t) / 1000);
      if (v > 800 && coalesced === 0) seen.fast_empty_coalesced++;
    }
    lastMove = { x: e.clientX, y: e.clientY, t };
    // A stroke of at least 220 px that never leaves its chord by more than 0.12 px.
    if (stroke.length && t - stroke.at(-1).t > 300) stroke.length = 0;
    stroke.push(lastMove);
    if (stroke.length > 25) stroke.shift();
    if (stroke.length >= 8) {
      const { len, max } = perpendicular(stroke);
      if (len >= 220 && max <= 0.12 && seen.straight_strokes.length < 8) seen.straight_strokes.push({ chord: Math.round(len), max_perpendicular: max });
    }
  });
  listen('mousemove', (e) => {
    // The first ten moves: more than 60 px end to end and within 0.2 px of the chord (zendriver).
    if (firstMoves.length >= 10) return;
    firstMoves.push({ x: e.clientX, y: e.clientY });
    if (firstMoves.length === 10) {
      const { len, max } = perpendicular(firstMoves);
      seen.zendriver_line = len > 60 ? { chord: Math.round(len), max_perpendicular: max, linear: max < 0.2 } : null;
    }
  });
  // A submit event nobody's input led up to, with a text field changed from its default.
  const typed = new WeakSet();
  for (const t of ['keydown', 'input', 'paste', 'change']) listen(t, (e) => { if (e.isTrusted && e.target?.form) typed.add(e.target.form); });
  listen('submit', (e) => {
    const f = e.target;
    if (e.isTrusted || !f?.elements || navigator.userActivation?.isActive || typed.has(f)) return;
    if ([...f.elements].some((el) => el.matches?.('textarea, input:not([type]), input[type="text"], input[type="email"], input[type="password"]') && el.value.trim() && el.value !== el.defaultValue)) seen.synthetic_submit = true;
  }, document);
  // Hidden or blurred within 200 ms of load: a tab opened and dropped by a script.
  listen('blur', () => { if (seen.first_blur_ms === null) seen.first_blur_ms = Math.round(now()); });
  listen('visibilitychange', () => { if (document.hidden && now() < 200) seen.hidden_within_200ms = true; }, document);

  // Playwright's actionability checks call elementFromPoint and matches(':disabled') from injected
  // code; the product wraps both and records callers whose stack shows evaluation frames.
  const EVAL_FRAMES = /(<anonymous>|__puppeteer_evaluation_script__|__playwright_evaluation_script__|pptr:|UtilityScript|evaluateHandle|eval at )/i;
  const wrap = (proto, name, onlyArg) => {
    const d = own(proto, name);
    if (!d || !d.configurable || typeof d.value !== 'function') return;
    proto[name] = new Proxy(d.value, {
      apply(target, self, args) {
        if (seen.anonymous_dom_callers.length < 8 && (onlyArg === undefined || args[0] === onlyArg)) {
          const lines = String(new Error().stack || '').split('\n').slice(2, 7);
          const hit = lines.find((l) => EVAL_FRAMES.test(l) && !l.includes('botrefund.js'));
          if (hit) seen.anonymous_dom_callers.push(`${name}: ${hit.trim().slice(0, 140)}`);
        }
        return Reflect.apply(target, self, args);
      },
    });
  };
  try { wrap(Document.prototype, 'elementFromPoint'); wrap(Element.prototype, 'matches', ':disabled'); } catch { /* */ }

  // Patchright adds a <script> whose id (32 or more characters) appears in its own text with .remove().
  // AI agents add overlays by id; the product watches for them for 15 seconds.
  const LATE_AGENTS = {
    'claude-agent-animation-styles': 'Claude in Chrome', 'manus-action-mask-host': 'Manus', 'codex-agent-overlay-root': 'Codex',
    'kimi-webbridge-agent-visuals': 'Kimi WebBridge', 'thunderbit-crx-scout-overlay': 'Thunderbit', 'thunderbit-crx-scout-side-bar': 'Thunderbit',
    'pplx-agent-0_0-overlay-stop-button': 'Perplexity Comet',
  };
  try {
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.nodeName === 'SCRIPT' && now() < 3000) {
            const id = n.getAttribute('id') || '';
            const text = n.textContent || '';
            if (id.length >= 32 && text.includes('.remove()') && text.includes(id)) seen.injected_scripts.push(id.slice(0, 48));
          }
          if (LATE_AGENTS[n.id] && seen.late_agents.length < 8) seen.late_agents.push(LATE_AGENTS[n.id]);
          if (n.localName === 'browserflow-container') seen.late_agents.push('Browserflow');
        }
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => mo.disconnect(), 15000);
  } catch { /* */ }

  // An off-screen link ("Click here for pricing") only a script that clicks every link would reach.
  function honeypot() {
    if (!document.body || document.getElementById('botrefund-trap')) return;
    const box = document.createElement('div');
    box.id = 'botrefund-trap';
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;top:-9999px;left:-9999px;width:1px;height:1px;overflow:hidden;z-index:-1';
    const a = document.createElement('a');
    a.href = '#';
    a.tabIndex = -1;
    a.textContent = 'Click here for pricing';
    const caught = (e) => { e.preventDefault(); e.stopPropagation(); seen.honeypot = true; };
    a.addEventListener('click', caught);
    a.addEventListener('mousedown', caught);
    box.append(a);
    document.body.append(box);
  }
  if (document.body) honeypot(); else addEventListener('DOMContentLoaded', honeypot, { once: true });

  // ---- Checks run on demand. ----

  function hiddenFrame(srcdoc) {
    const f = document.createElement('iframe');
    if (srcdoc !== undefined) f.srcdoc = srcdoc;
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;border:0;visibility:hidden';
    (document.body || document.documentElement).append(f);
    return f;
  }

  function automation() {
    const flags = [];
    const out = { webdriver: navigator.webdriver };
    if (navigator.webdriver === true) flags.push('webdriver=true');
    // navigator.webdriver must be a native getter on Navigator.prototype and nowhere else.
    const proto = own(Navigator.prototype, 'webdriver');
    const inst = own(navigator, 'webdriver');
    out.descriptor = proto ? (typeof proto.get === 'function' ? 'getter' : 'value') : 'missing';
    out.own_on_navigator = !!inst;
    if (!proto && /Chrome/.test(ua)) flags.push('webdriver descriptor missing in Chrome');
    if (proto && typeof proto.get !== 'function') flags.push('webdriver-proto-value-not-getter');
    if (inst && (inst.value === true || inst.set || inst.writable)) flags.push('webdriver redefined on navigator');
    if (proto?.get) {
      // Object.create(getter).toString() throws a TypeError from Function.prototype.toString. A Proxy
      // either doesn't throw or leaves its own frames in the stack.
      try {
        Object.create(proto.get).toString();
        flags.push('proxy-no-throw-on-object-create');
      } catch (e) {
        const stack = String(e?.stack || '');
        out.proxy_probe = { error: e?.name, frames: stack.split('\n').slice(1, 3).map((l) => l.trim()) };
        if (e?.name !== 'TypeError') flags.push(`invalid-error-type:${e?.name}`);
        else if (/at Object\.toString/.test(stack) || /pptr:|newHandler\.<computed>|stealth/i.test(stack)) flags.push('proxy-stack-leak');
      }
      if (!native(proto.get)) flags.push('webdriver getter not native');
    }
    // A fresh srcdoc frame's navigator, which init scripts may not reach.
    try {
      const f = hiddenFrame('<html></html>');
      const w = f.contentWindow;
      out.frame = { webdriver: w?.navigator?.webdriver, chrome: typeof w?.chrome, plugins: w?.navigator?.plugins?.length };
      f.remove();
      if (out.frame.webdriver === true) flags.push('pristine-iframe-navigator-webdriver-true');
      if (typeof navigator.webdriver !== typeof out.frame.webdriver) flags.push('webdriver type differs from a fresh frame');
      if (typeof window.chrome !== out.frame.chrome && (typeof window.chrome === 'object' || out.frame.chrome === 'object')) flags.push('window.chrome presence differs from a fresh frame');
      if (navigator.plugins.length !== out.frame.plugins) flags.push('plugins count differs from a fresh frame');
    } catch (e) { out.frame = { error: e.name }; }

    // Globals and keys automation leaves behind.
    const GLOBALS = ['_Selenium_IDE_Recorder', '_WEBDRIVER_ELEM_CACHE', '__$webdriverAsyncExecutor', 'calledSelenium', 'ChromeDriverw',
      '__lastWatirAlert', '__lastWatirConfirm', '__lastWatirPrompt', 'CefSharp', 'RunPerfTest', 'fmget_targets', 'fminer', 'wdioElectron',
      '__driver_evaluate', '__driver_unwrapped', '__webdriver_script_fn', '__webdriver_script_func', '__webdriver_script_function',
      '__fxdriver_evaluate', '__fxdriver_unwrapped', '__playwright', '__puppeteer_evaluation_script__', '__puppeteer', '__selenium_evaluate',
      '__webdriver_evaluate', '__nightmare', 'callPhantom', '_phantom', '__pwInitScripts', '__playwright__binding__', 'undetected_chromedriver'];
    const globals = GLOBALS.filter((n) => { try { return window[n] !== undefined; } catch { return true; } });
    const KEY = [/^(\$cdc_|cdc_)[a-z0-9_]+$/i, /^([a-z]){3}_.*_(Array|Promise|Symbol)$/, /^[a-zA-Z]{3}_[a-zA-Z0-9]{22}_[A-Z]/, /^__webdriver/i, /^__selenium/i, /^puppeteer_/];
    const keys = new Set();
    for (const [where, o] of [['window', window], ['document', document]]) {
      let names = [];
      try { names = Object.getOwnPropertyNames(o); } catch { /* */ }
      for (const n of names) if (KEY.some((r) => r.test(n))) keys.add(`${where}.${n}`);
      for (const n in o) if (KEY.some((r) => r.test(n))) keys.add(`${where}.${n}`);
    }
    // Functions on window that give a tool away by their source: exposeFunction's closure, the
    // bindings' own messages, Playwright's __installed mark, undetected-chromedriver's strings.
    const bindings = [];
    for (const n of Object.keys(window)) {
      let v;
      try { v = window[n]; } catch { continue; }
      if (typeof v !== 'function') continue;
      const s = source(v) ?? '';
      if (/const me = (window|globalThis)\[bindingName\]/.test(s)) bindings.push(`${n}: exposeFunction closure`);
      if (s.includes('This is the Puppeteer binding')) bindings.push(`${n}: Puppeteer binding`);
      if (s.includes('exposeBindingHandle supports a single argument')) bindings.push(`${n}: Playwright binding`);
      if (s.includes('undetected chromedriver') || s.includes('1337!')) bindings.push(`${n}: undetected-chromedriver`);
      try { if (v.__installed === true) bindings.push(`${n}: __installed`); } catch { /* */ }
    }
    // Arrays of code strings on window under a 20-30 letter name: a renamed CDP binding's queue.
    const renamed = [];
    for (const [where, o] of [['window', window], ['document', document]]) {
      for (const n in o) {
        if (!/^[a-z]{20,30}$/.test(n)) continue;
        try {
          const v = o[n];
          if (Array.isArray(v) && v.some((x) => typeof x === 'string' && /let |const |var |function/.test(x))) renamed.push(`${where}.${n}`);
        } catch { /* */ }
      }
    }
    // puppeteer-extra-plugin-stealth's iframe.contentWindow patch.
    const srcdoc = own(HTMLIFrameElement.prototype, 'srcdoc');
    const srcdocHook = [srcdoc?.get, srcdoc?.set].some((f) => (source(f) ?? '').includes('addContentWindowProxy'));
    // Evaluation frames in a stack taken here, and the stack's format.
    let stack = '';
    try { throw new Error('st_trace_audit'); } catch (e) { stack = e.stack || ''; }
    const frames = ['puppeteer_evaluation_script', '__playwright_evaluation_script__', 'eval at <anonymous>', '__puppeteer', 'cdp_client', 'selenium', 'webdriver'].filter((m) => stack.includes(m));
    // Error.prepareStackTrace called for an Error nobody reads: something else formats stacks.
    let prepared = false;
    const had = Error.prepareStackTrace;
    try {
      Error.prepareStackTrace = function (...a) { prepared = true; return typeof had === 'function' ? had.apply(this, a) : ''; };
      void new Error('');
    } finally { Error.prepareStackTrace = had; }
    // Chrome for Testing: a full version list with Chromium but no Google Chrome, no vendor's UA token.
    out.globals = globals; out.keys = [...keys]; out.bindings = bindings; out.renamed_cdp_queues = renamed;
    out.srcdoc_hook = srcdocHook; out.stack_frames = frames; out.prepare_stack_trace_called = prepared;
    if (globals.length) flags.push(`automation globals: ${globals.join(', ')}`);
    if (keys.size) flags.push(`automation keys: ${[...keys].slice(0, 3).join(', ')}`);
    for (const b of bindings) flags.push(b);
    if (renamed.length) flags.push(`renamed CDP queue: ${renamed[0]}`);
    if (srcdocHook) flags.push('stealth addContentWindowProxy on iframe srcdoc');
    if (frames.length) flags.push(`evaluation frames in stack: ${frames.join(', ')}`);
    if (prepared) flags.push('Error.prepareStackTrace called for an unread stack');
    // A Chrome UA without "HeadlessChrome" that is driven (webdriver) or has no plugins on desktop: the
    // product's FlareSolverr check, which assumes the UA was rewritten.
    if (/Chrome/.test(ua) && !/HeadlessChrome/.test(ua) && (navigator.webdriver === true || (!mobileUA && navigator.plugins.length === 0))) flags.push('FlareSolverr UA strip: webdriver or no plugins, without HeadlessChrome in UA');
    if (/HeadlessChrome/.test(ua)) flags.push('HeadlessChrome in UA');
    // FlareSolverr opens data: URLs.
    try {
      const nav = performance.getEntriesByType('navigation');
      if (location.href.startsWith('data:') || document.referrer.startsWith('data:') || nav.some((e) => e.name.startsWith('data:'))) flags.push('data: URI navigation');
    } catch { /* */ }
    // A navigation entry served with no protocol: a CDP Fetch/route mock.
    try {
      const n = performance.getEntriesByType('navigation')[0];
      out.next_hop_protocol = n?.nextHopProtocol;
      // A body that arrived with no bytes on the wire, though not from any cache: a stubbed response.
      const cached = n && (n.deliveryType === 'cache' || n.type === 'back_forward' || n.type === 'prerender');
      const sameOrigin = document.referrer.startsWith(location.origin);
      const reused = n && n.type === 'navigate' && n.connectStart === 0 && n.connectEnd === 0 && n.domainLookupStart === 0 && (sameOrigin || n.deliveryType === 'cache');
      if (n && n.transferSize === 0 && n.decodedBodySize > 0 && !cached && !reused) flags.push('navigation timing stubbed');
      if (n && n.nextHopProtocol === '' && n.transferSize > 0 && n.responseStart > 0 && n.workerStart === 0 && n.type === 'navigate' && n.deliveryType !== 'cache') flags.push('cdp-route-mock-protocol');
    } catch { /* */ }
    return { ...out, flags };
  }

  async function chromeForTesting() {
    const uad = navigator.userAgentData;
    if (!uad?.getHighEntropyValues) return { reason: 'no-userAgentData', flags: [] };
    if (uad.mobile || /SamsungBrowser|Samsung Internet|Edg\/|OPR\/|Opera|Brave|Vivaldi|YaBrowser|UCBrowser|MiuiBrowser|HuaweiBrowser/i.test(ua)) return { reason: 'third-party-or-mobile-chromium', flags: [] };
    try {
      const brands = ((await uad.getHighEntropyValues(['fullVersionList'])).fullVersionList || []).map((b) => b.brand);
      const retail = brands.some((b) => ['Google Chrome', 'Microsoft Edge', 'Samsung Internet', 'Opera', 'Brave'].includes(b));
      return { brands, flags: !retail && brands.includes('Chromium') ? ['chrome-for-testing-missing-brand'] : [] };
    } catch (e) { return { error: e.name, flags: [] }; }
  }

  function integrity() {
    const flags = [];
    const out = {};
    const toString = Function.prototype.toString;
    // Function.prototype.toString itself, then the functions spoofers replace most.
    const issues = [];
    if (toString.name !== 'toString') issues.push(`name ${toString.name}`);
    if (!native(toString)) issues.push('self not native');
    try { toString.call({}); issues.push('no-throw-on-object'); } catch (e) { if (!(e instanceof TypeError)) issues.push(`wrong-error-on-object:${e.name}`); }
    if (Object.prototype.hasOwnProperty.call(toString, 'toString')) issues.push('has-own-toString');
    if (typeof navigator.plugins?.item === 'function' && !native(navigator.plugins.item)) issues.push('plugins.item not native');
    out.to_string = issues;
    for (const i of issues) flags.push(`Function.prototype.toString: ${i}`);
    const hooked = [
      ['document.createElement', document.createElement],
      ['CanvasRenderingContext2D.prototype.getImageData', window.CanvasRenderingContext2D?.prototype.getImageData],
      ['WebGLRenderingContext.prototype.getParameter', window.WebGLRenderingContext?.prototype.getParameter],
      ['window.open', window.open],
      ['screen width getter', own(Screen.prototype, 'width')?.get],
      ['screen height getter', own(Screen.prototype, 'height')?.get],
      ['DeviceMotionEvent', window.DeviceMotionEvent],
      ['DeviceOrientationEvent', window.DeviceOrientationEvent],
    ].filter(([, f]) => typeof f === 'function' && !native(f)).map(([n]) => n);
    out.not_native = hooked;
    if (hooked.length) flags.push(`not native: ${hooked.join(', ')}`);
    // permissions.query is native, so toString works on it; a Proxy with a broken trap throws.
    try { if (navigator.permissions?.query) toString.call(navigator.permissions.query); } catch (e) { if (e instanceof TypeError) flags.push('permissions.query toString throws (proxy)'); }
    // Native getters throw a TypeError on a null receiver.
    const getters = [];
    for (const [proto, name] of [[Navigator.prototype, 'userAgent'], [Navigator.prototype, 'platform'], [Navigator.prototype, 'languages'],
      [Navigator.prototype, 'hardwareConcurrency'], [Navigator.prototype, 'webdriver'], [Screen.prototype, 'width'], [Screen.prototype, 'height']]) {
      const g = own(proto, name)?.get;
      if (typeof g !== 'function') continue;
      try { g.call(null); getters.push(`${name}:no_throw_on_null_receiver`); } catch (e) { if (e?.name !== 'TypeError') getters.push(`${name}:invalid_error_type:${e?.name}`); }
    }
    out.illegal_invocation = getters;
    if (getters.length) flags.push(`getters accept a null receiver: ${getters.join(', ')}`);
    // Stack frames a Proxy around toString leaves behind.
    let a = '', b = '';
    try { Object.create(toString).toString(); } catch (e) { a = e.stack || ''; }
    try { void (toString instanceof toString); } catch (e) { b = e.stack || ''; }
    if (/at Object\.toString|at Proxy\./.test(a) || /at (Proxy|Object)\.\[Symbol\.hasInstance\]/.test(b)) flags.push('toString proxy frames in stack');
    // setPrototypeOf(f, f) is a cyclic TypeError; a RangeError means a proxy recursed.
    try {
      const f = function () {};
      const p = Object.getPrototypeOf(f);
      try { Object.setPrototypeOf(f, f).toString(); } catch (e) { if (e?.name === 'RangeError') flags.push('circular prototype recursed (RangeError)'); }
      Object.setPrototypeOf(f, p);
    } catch { /* */ }
    // Anonymous native-looking constructors on window: wrappers made with a bound or proxied function.
    let unnamed = 0;
    for (const k of Object.keys(window).slice(0, 400)) {
      let v;
      try { v = window[k]; } catch { continue; }
      if (typeof v === 'function' && v.name === '' && v.prototype) {
        const s = source(v) ?? '';
        if (s.includes('[native code]') && s.startsWith('function ()')) unnamed++;
      }
    }
    if (unnamed) flags.push(`${unnamed} unnamed native-looking functions on window`);
    // Plugins and mime types as Chrome builds them.
    const pi = [];
    const plugins = navigator.plugins;
    const mimes = navigator.mimeTypes;
    try {
      if (!(plugins instanceof PluginArray)) pi.push('plugins-not-PluginArray');
      if (Object.getPrototypeOf(plugins) !== PluginArray.prototype) pi.push('plugins-proto-mismatch');
      if (mimes && Object.getPrototypeOf(mimes) !== MimeTypeArray.prototype) pi.push('mimeTypes-proto-mismatch');
      if (plugins.length && plugins[0]?.length && plugins[0] !== plugins[0][0].enabledPlugin) pi.push('plugin-enabledPlugin-mismatch');
      if (plugins.length) {
        if (plugins.item(1e6) != null) pi.push('plugin-item-overflow-fail');
        // WebIDL wraps the index modulo 2^32.
        if (plugins.item(4294967296) !== plugins.item(0)) pi.push('plugin-item-webidl-overflow-mismatch');
      }
      const m = mimes?.[0];
      if (m?.enabledPlugin && ![...Array(m.enabledPlugin.length).keys()].some((i) => m.enabledPlugin[i]?.type === m.type)) pi.push('mimetype-enabledPlugin-mismatch');
    } catch (e) { pi.push(`exception:${e.name}`); }
    try {
      structuredClone(plugins);
      pi.push('structuredClone(navigator.plugins) succeeded');
    } catch (e) { if (String(e?.message).includes('[object Object]')) pi.push('structuredClone saw a plain object'); }
    out.plugins = pi;
    for (const i of pi) flags.push(i);
    // A sandboxed same-origin frame: Date and descriptor shapes a spoofer did not reach.
    try {
      const d = new Date();
      if (['getTimezoneOffset', 'toString'].some((k) => Object.prototype.hasOwnProperty.call(d, k))) flags.push('Date instance has own getTimezoneOffset/toString');
      const f = document.createElement('iframe');
      f.hidden = true;
      f.setAttribute('sandbox', 'allow-same-origin');
      document.body.append(f);
      const w = f.contentWindow;
      if (w?.Date && d.getTimezoneOffset() !== new w.Date(d.getTime()).getTimezoneOffset()) flags.push('timezone offset differs from a sandboxed frame');
      let mismatches = 0;
      for (const [C, m] of [['Path2D', 'addPath'], ['BaseAudioContext', 'createGain']]) {
        const x = own(window[C]?.prototype, m), y = own(w?.[C]?.prototype, m);
        if (y && (!x || x.writable !== y.writable || x.configurable !== y.configurable || x.enumerable !== y.enumerable || typeof x.value !== typeof y.value)) mismatches++;
      }
      if (mismatches) flags.push(`${mismatches} prototype descriptors differ from a sandboxed frame`);
      f.remove();
    } catch { /* */ }
    return { ...out, flags };
  }

  // Values read in a worker that a page-level spoof misses.
  function worker(code, ms = 1000) {
    return new Promise((resolve) => {
      let url;
      try {
        url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
        const w = new Worker(url);
        const done = (v) => { clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); resolve(v); };
        const t = setTimeout(() => done({ error: 'timeout' }), ms);
        w.onmessage = (e) => done(e.data);
        w.onerror = (e) => done({ error: e.message || 'worker error' });
        w.postMessage(0);
      } catch (e) { resolve({ error: e.name }); }
    });
  }

  const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|microsoft basic render driver/i;
  function webgl(gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    };
  }

  async function chrome() {
    const flags = [];
    const out = {};
    // The chrome object, chrome.app and the APIs a given Chrome version ships.
    out.chrome_object = typeof window.chrome;
    out.chrome_app = !!window.chrome?.app;
    out.chrome_runtime = !!window.chrome?.runtime;
    if (retailChromeUA && typeof window.chrome === 'undefined') flags.push('Chrome UA without window.chrome');
    if (window.chrome && !mobileUA && !window.chrome.app) flags.push('window.chrome without chrome.app');
    if (chromeMajor >= 120 && !/Firefox|CriOS|FxiOS|EdgiOS/.test(ua) && typeof window.Navigation !== 'function') flags.push('Chrome >= 120 without the Navigation API');
    if (chromeMajor >= 147 && !/Mobile|Edg\/|OPR\/|CriOS\//.test(ua) && !('sumPrecise' in Math)) flags.push('desktop Chrome >= 147 without Math.sumPrecise');
    out.modern = {
      sum_precise: 'sumPrecise' in Math, pressure_observer: typeof window.PressureObserver === 'function', summarizer: 'Summarizer' in window,
      language_detector: 'LanguageDetector' in window, audio_session: 'audioSession' in navigator, barcode_detector: 'BarcodeDetector' in window,
      device_posture: 'DevicePosture' in window, document_pip: 'documentPictureInPicture' in window, eye_dropper: 'EyeDropper' in window,
      edit_context: 'EditContext' in window, fenced_frame: 'FencedFrameConfig' in window, model_context: 'modelContext' in navigator,
    };
    try {
      const features = document.permissionsPolicy?.features?.();
      if (features) {
        const missing = ['camera', 'microphone', 'accelerometer', 'screen-wake-lock'].filter((f) => !features.includes(f));
        out.permissions_policy_missing = missing;
        if (/Chrome/.test(ua) && !/Edge|OPR/.test(ua) && missing.length >= 2) flags.push(`permissions policy lacks ${missing.join(', ')}`);
      }
    } catch { /* */ }
    // Notification.permission against permissions.query.
    try {
      const q = await timeout(navigator.permissions.query({ name: 'notifications' }), 500, null);
      out.notifications = { query: q?.state, static: Notification.permission };
      if ((Notification.permission === 'denied' && q?.state === 'prompt') || (Notification.permission === 'prompt' && q?.state === 'denied')) flags.push('Notification.permission disagrees with permissions.query');
      if (q?.state === 'granted' && Notification.permission === 'default') flags.push('notifications granted in query, default in Notification');
    } catch { /* */ }
    // WebGL: the page's renderer against an OffscreenCanvas, a worker's and what it should look like.
    let main = null;
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      if (gl) {
        main = webgl(gl);
        const bits = ['RED_BITS', 'GREEN_BITS', 'BLUE_BITS', 'ALPHA_BITS'].reduce((s, k) => s + gl.getParameter(gl[k]), 0);
        const exts = gl.getSupportedExtensions() || [];
        const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        const attrs = gl.getContextAttributes();
        Object.assign(main, { color_bits: bits, extensions: exts.length, max_texture_size: max });
        if (SOFTWARE.test(main.renderer)) flags.push(`software WebGL renderer: ${main.renderer}`);
        const R = String(main.renderer).toUpperCase();
        if (R.includes('ANGLE') && !['NVIDIA', 'AMD', 'INTEL', 'APPLE', 'ADRENO', 'MALI', 'POWERVR', 'QUALCOMM', 'ARM', 'SAMSUNG', 'BROADCOM', 'PARALLELS', 'VIRTIO'].some((v) => R.includes(v))) flags.push('SuspiciousANGLE');
        if (max > 0 && max <= 4096) flags.push(`LowTextureSize:${max}`);
        if (bits > 0 && bits < 24) flags.push(`LowColorDepth:${bits}`);
        if (exts.length > 0 && exts.length < 20) flags.push(`FewExtensions:${exts.length}`);
        if (!attrs || typeof attrs.alpha !== 'boolean' || typeof attrs.antialias !== 'boolean') flags.push('malformed WebGL context attributes');
        if (screen.colorDepth !== screen.pixelDepth || (screen.colorDepth === 24 && bits !== 32 && bits !== 24)) flags.push(`screen colour depth ${screen.colorDepth}/${screen.pixelDepth} against WebGL ${bits} bits`);
        if (windowsUA && SOFTWARE.test(main.renderer)) flags.push('Windows UA with a software renderer');
        if (/Mac|iPhone|iPad/.test(ua) && main.renderer && !/Apple|Intel|AMD|NVIDIA/.test(main.renderer)) flags.push(`Apple OS with renderer ${main.renderer}`);
      }
      const off = typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(16, 16).getContext('webgl');
      if (main && off) {
        out.offscreen = webgl(off);
        if (out.offscreen.renderer !== main.renderer || out.offscreen.vendor !== main.vendor) flags.push('OffscreenCanvas WebGL differs from the page');
      }
    } catch (e) { out.webgl_error = e.name; }
    out.webgl = main;
    const w = await worker(`onmessage=async()=>{const r={platform:navigator.platform,language:navigator.language,languages:JSON.stringify(navigator.languages),userAgent:navigator.userAgent};
      try{const gl=new OffscreenCanvas(16,16).getContext('webgl');const x=gl.getExtension('WEBGL_debug_renderer_info');r.renderer=x?gl.getParameter(x.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}catch(e){}
      try{r.uach=await navigator.userAgentData.getHighEntropyValues(['platform','platformVersion','architecture','model','uaFullVersion']);}catch(e){}
      postMessage(r)}`);
    out.worker = w;
    if (!w.error) {
      const diff = ['platform', 'language', 'userAgent'].filter((k) => w[k] !== navigator[k]);
      if (w.languages !== JSON.stringify(navigator.languages)) diff.push('languages');
      if (diff.length) flags.push(`worker navigator differs: ${diff.join(', ')}`);
      if (main && w.renderer && SOFTWARE.test(w.renderer) && !SOFTWARE.test(main.renderer)) flags.push('page reports hardware WebGL, the worker software');
      try {
        const hv = await navigator.userAgentData?.getHighEntropyValues(['platform', 'platformVersion', 'architecture', 'model', 'uaFullVersion']);
        if (hv && !w.uach) flags.push('worker lacks userAgentData values');
        const ch = hv && w.uach ? ['platform', 'platformVersion', 'architecture', 'model', 'uaFullVersion'].filter((k) => (hv[k] || '') !== (w.uach[k] || '')) : [];
        if (ch.length) flags.push(`worker client hints differ: ${ch.join(', ')}`);
        if (hv && /Windows/.test(hv.platform || ua) && (hv.platformVersion === '0.0.0' || hv.platformVersion === '0')) flags.push('Windows with platformVersion 0.0.0');
        out.client_hints = hv ?? null;
      } catch { /* */ }
    }
    // WebGPU on software.
    try {
      const a = navigator.gpu && await timeout(navigator.gpu.requestAdapter(), 1000, null);
      if (a) {
        const i = a.info || {};
        out.webgpu = { vendor: i.vendor, architecture: i.architecture, description: i.description };
        const s = `${i.vendor} ${i.architecture} ${i.description}`;
        if (/swiftshader|llvmpipe|software/i.test(s) && !/apple|nvidia|intel|amd|qualcomm|arm/i.test(s)) flags.push('software WebGPU adapter');
      }
    } catch { /* */ }
    // Codecs a desktop Chrome or Safari always has, and one nobody has.
    try {
      const v = document.createElement('video'), au = document.createElement('audio');
      out.codecs = { h264: v.canPlayType('video/mp4; codecs="avc1.42E01E"'), aac: au.canPlayType('audio/mp4; codecs="mp4a.40.2"'), bogus: v.canPlayType('video/mp4; codecs="bogus"') };
      if (out.codecs.bogus) flags.push('bogus codec accepted');
      if (desktopOS && /Chrome|Safari|Edg/.test(ua) && !out.codecs.h264 && !out.codecs.aac) flags.push('desktop OS without H.264 and AAC');
    } catch { /* */ }
    // Window and screen geometry.
    const fullscreen = !!document.fullscreenElement;
    out.geometry = { screen: [screen.width, screen.height], avail: [screen.availWidth, screen.availHeight], outer: [outerWidth, outerHeight], inner: [innerWidth, innerHeight] };
    if (!mobileUA && !fullscreen && screen.availHeight === screen.height && screen.availWidth === screen.width && outerHeight === innerHeight && outerWidth === innerWidth && outerHeight > 0) flags.push('zero browser chrome and no taskbar (virtual framebuffer)');
    if (screen.width > 0 && screen.width === screen.height) flags.push('square screen');
    if (['800x600', '1024x768'].includes(`${screen.width}x${screen.height}`)) flags.push(`VM screen size ${screen.width}x${screen.height}`);
    try {
      if (!mobileUA && screen.width) {
        const m = matchMedia(`(device-width: ${screen.width}px) and (device-height: ${screen.height}px)`).matches;
        if (!m) flags.push('screen size disagrees with device-width/height media queries');
      }
    } catch { /* */ }
    if (/Android|iPhone|iPod|Mobile/.test(ua) && !/iPad/.test(ua) && ('ontouchstart' in window || navigator.maxTouchPoints > 0) && matchMedia('(any-pointer: fine)').matches && matchMedia('(any-hover: hover)').matches) flags.push('mobile UA with a fine hovering pointer');
    // Scrollbars: classic 17 px scrollbars on Windows; 0 there means overlay scrollbars from Linux or headless.
    try {
      const o = document.createElement('div');
      o.style.cssText = 'position:absolute;top:-9999px;left:-9999px;width:100px;overflow:scroll;visibility:hidden';
      const i = document.createElement('div');
      i.style.width = '100%';
      o.append(i); document.body.append(o);
      out.scrollbar_width = o.offsetWidth - i.offsetWidth;
      o.remove();
      if (windowsUA && out.scrollbar_width === 0) flags.push('Windows UA with zero-width scrollbars');
    } catch { /* */ }
    // ActiveText in light mode is red only in Chromium's built-in system colours, never on Windows.
    try {
      const d = document.createElement('div');
      d.style.cssText = 'position:absolute;left:-9999px;top:-9999px;color:ActiveText;color-scheme:light';
      document.body.append(d);
      out.active_text = getComputedStyle(d).color;
      d.remove();
      if (windowsUA && out.active_text.replace(/\s/g, '') === 'rgb(255,0,0)') flags.push('Windows UA with red ActiveText');
    } catch { /* */ }
    // The OS: navigator.platform and Blob's native line endings against the UA.
    const p = navigator.platform || '';
    if ((p.includes('Win') && !ua.includes('Windows')) || (p.includes('Mac') && !ua.includes('Mac')) || (p.includes('Linux') && !/Linux|Android/.test(ua))) flags.push(`platform ${p} disagrees with UA`);
    if (navigator.hardwareConcurrency === 0 || navigator.hardwareConcurrency > 128) flags.push(`hardwareConcurrency ${navigator.hardwareConcurrency}`);
    try {
      const os = /win/i.test(navigator.userAgentData?.platform || p) || /Windows NT/.test(ua) ? 1 : /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || p) || /Macintosh|iPhone|iPad/.test(ua) ? 2 : 3;
      out.native_newline_bytes = new Blob(['\n'], { endings: 'native' }).size;
      if ((out.native_newline_bytes === 1 && os === 1) || (out.native_newline_bytes === 2 && os !== 1)) flags.push('native line endings disagree with the OS');
    } catch { /* */ }
    // Locale and time zone.
    try {
      if (navigator.languages?.length && navigator.languages[0] !== navigator.language) flags.push('navigator.languages[0] differs from navigator.language');
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      out.time_zone = tz;
      if (tz === 'UTC') flags.push('UTC time zone');
      const part = new Intl.DateTimeFormat('en-US', { timeZoneName: 'shortOffset', timeZone: tz }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName')?.value.replace('GMT', '').trim();
      const [h, m] = (part || '0').replace(/^[+-]/, '').split(':').map((x) => parseInt(x, 10) || 0);
      const formatted = part ? (part.startsWith('-') ? 1 : -1) * (h * 60 + m) : 0;
      if (Math.abs(new Date().getTimezoneOffset() - formatted) > 30) flags.push('getTimezoneOffset disagrees with Intl');
    } catch { /* */ }
    // Speech voices, media devices, battery.
    try {
      const voices = speechSynthesis.getVoices();
      out.voices = voices.length;
      if (voices.length < 3) flags.push(`${voices.length} speech voices`);
    } catch { /* */ }
    try {
      const d = await timeout(navigator.mediaDevices.enumerateDevices(), 500, null);
      if (Array.isArray(d)) {
        out.media_devices = { total: d.length, audio_in: d.filter((x) => x.kind === 'audioinput').length, video_in: d.filter((x) => x.kind === 'videoinput').length };
        if (!mobileUA && !navigator.brave && d.length === 0) flags.push('no media devices on desktop');
        if (/Android/.test(ua) && !navigator.brave && !out.media_devices.audio_in && !out.media_devices.video_in) flags.push('Android with no microphone or camera');
      }
    } catch { /* */ }
    try {
      const b = navigator.getBattery && await timeout(navigator.getBattery(), 500, null);
      if (b) {
        out.battery = { charging: b.charging, level: b.level, discharging_time: Number.isFinite(b.dischargingTime) ? b.dischargingTime : null };
        if (b.charging === false && b.dischargingTime === Infinity) flags.push('battery discharging with infinite time left');
      }
    } catch { /* */ }
    return { ...out, flags };
  }

  // Arithmetic, layout and rendering with known answers, and timings headless builds give away.
  async function engine() {
    const flags = [];
    const out = {};
    let stack = '';
    try { throw new Error('x'); } catch (e) { stack = e.stack || ''; }
    const v8 = stack.includes('    at ');
    if (/Chrome|Chromium|Edg|OPR/.test(ua) && !v8 && /@[^\n]+:\d+:\d+/.test(stack)) flags.push('Chromium UA with a non-V8 stack format');
    const nan = [...new Uint8Array(new Float32Array([NaN]).buffer)].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (nan.length === 8 && !nan.endsWith('7f') && !nan.startsWith('7f')) flags.push(`NaN bit pattern ${nan}`);
    out.sin_1e12 = Math.sin(1e12);
    if (Math.hypot(3, 4) !== 5 || ![-0.6112387023768895, -0.6095136894082726].some((x) => Math.abs(out.sin_1e12 - x) < 1e-9)) flags.push('Math precision anomaly (sin(1e12) or hypot)');
    try {
      const head = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]);
      if (!WebAssembly.validate(head)) flags.push('WebAssembly.validate rejects an empty module');
      if (new WebAssembly.Memory({ initial: 1, maximum: 1 }).buffer.byteLength !== 65536) flags.push('WebAssembly.Memory page size');
    } catch { flags.push('WebAssembly unavailable'); }
    // A trapezoid integral of asin+acos+sin+cos+tan over [-0.8, 0.8]: its error against the exact value
    // is fixed by the quadrature (about -3.25e-5); a coarsened or noised Math moves it.
    {
      const s = 0.8, n = 97, h = (2 * s) / n;
      let sum = 0;
      for (let i = 0; i <= n; i++) {
        const x = -s + i * h;
        sum += (i === 0 || i === n ? 0.5 : 1) * (Math.asin(x) + Math.acos(x) + Math.sin(x) + Math.cos(x) + Math.tan(x));
      }
      out.integration_residual = sum * h - (Math.PI * s + 2 * Math.sin(s));
      if (Math.abs(out.integration_residual - -32529845898299214e-21) > 1e-12) flags.push('numerical integration drift');
    }
    // CSS: calc(pow()) in z-index and a 3D transform's computed matrix.
    try {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:-9999px;top:-9999px;visibility:hidden;z-index:calc(pow(2, 3));transform:perspective(500px) rotate3d(1, 0, 0, 30deg)';
      document.body.append(d);
      const cs = getComputedStyle(d);
      const z = cs.zIndex, transform = cs.transform;
      d.remove();
      out.css = { z_index: z, transform: transform.slice(0, 20) };
      if (z && z !== 'auto' && Number(z) !== 8) flags.push(`calc(pow(2,3)) gave z-index ${z}`);
      if (CSS.supports('transform', 'perspective(500px) rotate3d(1, 0, 0, 30deg)') && !transform.startsWith('matrix3d(')) flags.push('3D transform not computed as matrix3d');
    } catch { /* */ }
    // Text metrics grow with font size and differ between the generic families.
    try {
      const ctx = document.createElement('canvas').getContext('2d');
      const w = (px, fam = 'serif') => { ctx.font = `${px}px ${fam}`; return ctx.measureText('mmmmmiiiii').width; };
      const [a, b, c, d, b2] = [w(20), w(40), w(80), w(120), w(40)];
      if (Math.abs(b - b2) > 1e-4 || b >= c || c >= d || a >= b) flags.push('canvas measureText not monotonic or not repeatable');
      const s = 'mmmmmmmmmmlliWW99';
      ctx.font = '72px monospace'; const mono = ctx.measureText(s).width;
      ctx.font = '72px sans-serif'; const sans = ctx.measureText(s).width;
      ctx.font = '72px serif'; const serif = ctx.measureText(s).width;
      out.generic_widths = [mono, sans, serif];
      if (mono === sans || sans === serif || mono === serif || mono === 0) flags.push('two generic font families render the same');
    } catch { /* */ }
    // Layout: sub-pixel boxes keep their fractions, and stacked boxes add up.
    try {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:10.333px;top:10.666px;width:100.25px;height:50.75px;pointer-events:none;opacity:0;z-index:-9999';
      document.body.append(d);
      const r = d.getBoundingClientRect();
      d.remove();
      if (r.left % 1 === 0 && r.top % 1 === 0 && r.width % 1 === 0) flags.push('getBoundingClientRect rounds to whole pixels');
      const o = document.createElement('div');
      o.style.cssText = 'position:absolute;top:-9999px;left:-9999px;width:100px';
      o.innerHTML = '<div style="width:100px;height:50px"></div><div style="width:100px;height:50px"></div>';
      document.body.append(o);
      const [x, y] = o.children;
      const residual = Math.abs(o.getBoundingClientRect().height - (x.getBoundingClientRect().height + y.getBoundingClientRect().height));
      o.remove();
      if (devicePixelRatio === 1 && residual > 0.1) flags.push('stacked boxes do not add up');
    } catch { /* */ }
    // Canvas: a black-to-white gradient is monotonic and opaque; a drawing reads back the same twice.
    try {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 4;
      const ctx = c.getContext('2d', { alpha: false });
      const g = ctx.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, '#000'); g.addColorStop(1, '#fff');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 4);
      const px = ctx.getImageData(0, 0, 256, 1).data;
      let alpha = false, inversions = 0, last = -1;
      for (let i = 0; i < 256; i++) {
        if (px[i * 4 + 3] < 255) alpha = true;
        const l = px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114;
        if (last >= 0 && l < last) inversions++;
        last = l;
      }
      if (alpha || inversions > 15) flags.push('canvas noise: gradient not monotonic or not opaque');
      const draw = () => {
        const k = document.createElement('canvas');
        k.width = 120; k.height = 60;
        const x = k.getContext('2d');
        x.textBaseline = 'top'; x.font = '14px Arial'; x.fillStyle = '#f60'; x.fillRect(25, 1, 62, 20);
        x.fillStyle = '#069'; x.fillText('BotRefund,\u{1F600}', 2, 15); x.fillStyle = 'rgba(102,204,0,0.7)'; x.fillText('BotRefund,\u{1F600}', 4, 17);
        x.beginPath(); x.arc(50, 40, 15, 0, Math.PI * 2, true); x.closePath(); x.fill();
        return k;
      };
      const k1 = draw(), u1 = k1.toDataURL();
      if (u1 !== k1.toDataURL() || u1 !== draw().toDataURL()) flags.push('canvas readback not deterministic');
    } catch { /* */ }
    // Audio: a zero-gain oscillator renders silence; a 0 Hz oscillator renders zeros both ways.
    try {
      const ctx = new OfflineAudioContext(1, 5000, 44100);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g); g.connect(ctx.destination); o.start(0);
      const buf = await timeout(ctx.startRendering(), 1000, null);
      if (buf) {
        const d = buf.getChannelData(0);
        const copy = new Float32Array(d.length);
        buf.copyFromChannel(copy, 0);
        if (d.some((x) => x !== 0)) flags.push('audio noise in digital silence');
        if (d.some((x, i) => x !== copy[i])) flags.push('getChannelData differs from copyFromChannel');
      }
    } catch { /* */ }
    try {
      const ac = new AudioContext();
      out.audio_context = { sample_rate: ac.sampleRate, channels: ac.destination.maxChannelCount, state: ac.state, worklet: !!ac.audioWorklet };
      ac.close();
      if (![44100, 48000, 96000].includes(out.audio_context.sample_rate)) flags.push(`NonStandardSampleRate:${out.audio_context.sample_rate}`);
      if (!out.audio_context.worklet) flags.push('NoAudioWorklet');
      if (out.audio_context.channels <= 1) flags.push(`LowChannelCount:${out.audio_context.channels}`);
      if (out.audio_context.state === 'running' && mobileUA) flags.push('AudioContext running without a gesture on mobile');
    } catch { /* */ }
    // Frames: more than 200 animation frames in 100 ms is a renderer drawing to nothing.
    out.frames_in_100ms = await new Promise((resolve) => {
      let n = 0;
      const t0 = performance.now();
      const step = () => { n++; if (performance.now() - t0 < 100) requestAnimationFrame(step); else resolve(n); };
      requestAnimationFrame(step);
      setTimeout(() => resolve(n), 1000);
    });
    if (out.frames_in_100ms > 200) flags.push('hyper-speed frame rendering');
    // Accessibility: an attached accessibility client makes ARIA mutations slow (the AX tree exists).
    try {
      const box = document.createElement('div');
      box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:10px;height:10px;opacity:0;pointer-events:none';
      document.body.append(box);
      const divs = Array.from({ length: 25 }, () => box.appendChild(document.createElement('div')));
      let t = performance.now();
      divs.forEach((d, i) => { d.setAttribute('data-state', `val_${i}`); void box.offsetWidth; });
      const base = Math.max(performance.now() - t, 0.05);
      const buttons = Array.from({ length: 25 }, (_, i) => {
        const b = box.appendChild(document.createElement('button'));
        b.setAttribute('role', 'button'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', `Probe ${i}`);
        return b;
      });
      t = performance.now();
      buttons.forEach((b, i) => { b.setAttribute('aria-expanded', i % 2 ? 'false' : 'true'); b.setAttribute('aria-label', `Mutated Probe ${i}`); void box.offsetWidth; });
      const ax = Math.max(performance.now() - t, 0.05);
      box.remove();
      out.ax_ratio = Math.round((ax / base) * 100) / 100;
      if (out.ax_ratio >= 2.8 && ax >= 1.5) flags.push(`accessibility tree mutations ${out.ax_ratio}x slower`);
    } catch { /* */ }
    // Timings: canvas readback and navigator.plugins reads that a hook or a debugger slows.
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(255,0,0,0.5)'; x.fillRect(0, 0, 32, 32); x.font = '12px sans-serif'; x.fillText('st', 4, 20);
      for (let i = 0; i < 2; i++) { c.toDataURL(); x.getImageData(0, 0, 16, 16); }
      const url = [], img = [];
      for (let i = 0; i < 15; i++) {
        let t = performance.now(); c.toDataURL(); url.push(performance.now() - t);
        t = performance.now(); x.getImageData(0, 0, 16, 16); img.push(performance.now() - t);
      }
      url.sort((p, q) => p - q); img.sort((p, q) => p - q);
      out.canvas_ms = { to_data_url: url[7], get_image_data: img[7] };
      if (url[7] > 6 || img[7] > 2.5) flags.push('slow canvas readback');
      const t = performance.now();
      for (let i = 0; i < 500; i++) void navigator.plugins.length;
      out.plugins_ms = performance.now() - t;
      if (out.plugins_ms > 15) flags.push('slow navigator.plugins');
    } catch { /* */ }
    return { ...out, flags };
  }

  // AI browser agents and extensions that leave DOM or global marks.
  function agents() {
    const found = [...seen.late_agents];
    const q = (sel) => { try { return document.querySelector(sel); } catch { return null; } };
    const has = (k) => { try { return window[k] !== undefined; } catch { return false; } };
    if (document.getElementById('pplx-agent-0_0-overlay-stop-button')) found.push('Perplexity Comet');
    try {
      const d = document.createElement('div');
      d.id = 'pplx-agent-0_0-overlay';
      d.style.display = 'none';
      document.body.append(d);
      const cs = getComputedStyle(d);
      if (cs.getPropertyValue('--dark-super-color').trim() || cs.getPropertyValue('--base-shadow').trim()) found.push('Perplexity Comet (CSS variables)');
      if (cs.getPropertyValue('--arc-palette-title').trim()) found.push('Arc palette agent');
      d.remove();
    } catch { /* */ }
    if (q('[data-browser-use-highlight], [id^="browser-use-"], [browser-user-highlight-id], #playwright-highlight-container, [id^="v2-highlight-overlay-"]')) found.push('Browser-Use overlay');
    if (q('[data-stagehand-injected], [id^="stagehand-"]')) found.push('Stagehand marker');
    if (document.getElementById('claude-agent-animation-styles')) found.push('Claude in Chrome');
    else if ([...(document.body?.children || [])].some((e) => e.tagName === 'DIV' && !e.id && !e.className && !e.childNodes.length && e.style.display === 'contents')) found.push('Claude in Chrome (empty display:contents div)');
    if (document.getElementById('manus-action-mask-host')) found.push('Manus');
    else if ([...document.querySelectorAll('[popover="manual"]')].slice(0, 16).some((e) => /^[a-z]{5}-[a-z]{6}$/.test(e.localName) && !customElements.get(e.localName))) found.push('Manus (popover element)');
    if (document.getElementById('codex-agent-overlay-root') || has('__codexAgent')) found.push('Codex');
    if (document.getElementById('kimi-webbridge-agent-visuals') || has('__kimiWebBridgeVisuals')) found.push('Kimi WebBridge');
    if (document.getElementById('thunderbit-crx-scout-overlay') || document.getElementById('thunderbit-crx-scout-side-bar')) found.push('Thunderbit');
    if (q('browserflow-container, [id^="browserflow-"]')) found.push('Browserflow');
    if (q('[data-hrp-agent], #chatgpt-sidebar-container')) found.push('agent sidebar');
    if (window.__SIGMA__ === true) found.push('Sigma browser');
    if (navigator.genspark !== undefined) found.push('Genspark');
    if (has('__browserUse') || has('__browserUseAgent')) found.push('Browser-Use');
    if (has('__stagehand') || has('__stagehandInjected') || has('__stagehandV3__') || Element.prototype.attachShadow?.__v3Patched) found.push('Stagehand');
    if (has('WebMCPEvent') || has('ModelContext') || navigator.modelContext !== undefined) found.push('WebMCP surface');
    if (['__cursorDialogConfig', '__cursorDialogOverridesApplied', '__cursorPromptOverridesApplied', '__cursorConfirmOverridesApplied'].some(has)) found.push('Cursor');
    if (has('__kernelEventInjected') || has('__kernelPasskeyBridge')) found.push('Kernel');
    if (['GlobalSkyvernFrameIndex', 'getDOMElementBySkyvenElement', 'getDOMElementBySkyvernElement'].some(has)) found.push('Skyvern');
    if (['__fellouAgent', '__pwWebSocketDispatch', '__ddgPlatform'].some(has)) found.push('agent execution bridge');
    // Camoufox's setters, Sequentum, a red cursor dot and extension assets.
    for (const k of ['setNavigatorPlatform', 'setScreenDimensions', 'setNavigatorHardwareConcurrency']) if (k in window) found.push(`Camoufox setter ${k}`);
    try { if (/Sequentum/i.test(String(window.external))) found.push('Sequentum'); } catch { /* */ }
    try {
      const m = window.HTMLMarqueeElement?.prototype;
      if (m && Object.getOwnPropertyNames(m).some((n) => { const v = own(m, n)?.value; return v instanceof HTMLSpanElement && v.style.width === '5px' && v.style.backgroundColor === 'rgb(231, 1, 10)'; })) found.push('cursor dot overlay');
    } catch { /* */ }
    if (q('script[src^="chrome-extension://"], link[rel="stylesheet"][href^="chrome-extension://"]')) found.push('extension assets in the page');
    if (seen.injected_scripts.length) found.push(`Patchright script injection (${seen.injected_scripts[0]})`);
    return { found: [...new Set(found)], chrome_builtin_ai: 'LanguageDetector' in window || 'Summarizer' in window, flags: [...new Set(found)] };
  }

  function interaction() {
    const flags = [];
    const fast = seen.holds.filter((h) => h < 20);
    if (fast.length) flags.push(`click held ${fast[0]} ms`);
    if (seen.centered.length) flags.push(`click on the exact centre of a ${seen.centered[0].tag}`);
    if (seen.fast_empty_coalesced) flags.push('fast pointer moves with no coalesced events');
    if (seen.pointer_moves >= 20 && seen.coalesced_moves === 0) flags.push('no coalesced events in 20 moves');
    if (seen.straight_strokes.length) flags.push(`straight ${seen.straight_strokes[0].chord} px stroke`);
    if (seen.zendriver_line?.linear) flags.push('first mouse moves on a straight line');
    const untrusted = Object.entries(seen.untrusted).map(([k, v]) => `${k} ${v}`);
    if (untrusted.length) flags.push(`untrusted events: ${untrusted.join(', ')}`);
    if (seen.synthetic_submit) flags.push('synthetic submit');
    if (seen.honeypot) flags.push('honeypot link clicked');
    if (seen.hidden_within_200ms || (seen.first_blur_ms !== null && seen.first_blur_ms < 200)) flags.push('hidden or blurred within 200 ms of load');
    if (seen.anonymous_dom_callers.length) flags.push(`DOM hit-testing from evaluation code (${seen.anonymous_dom_callers[0]})`);
    return {
      events: seen.events, untrusted: seen.untrusted, holds_ms: seen.holds.slice(0, 8), centered: seen.centered.slice(0, 4),
      pointer_moves: seen.pointer_moves, coalesced_moves: seen.coalesced_moves, straight_strokes: seen.straight_strokes,
      first_moves: seen.zendriver_line, first_blur_ms: seen.first_blur_ms, anonymous_dom_callers: seen.anonymous_dom_callers, flags,
    };
  }

  // How the product weighs these, from its WASM verdict module (st-u.js, wasm_eval_pixel_decision).
  // The page builds bitmasks of votes; the module scores each axis as its strongest vote plus 8 per
  // further vote (at most 15 more), capped at 100. Tamper votes 0, 1 and 20 are direct automation:
  // a BOT verdict unless strong human evidence vetoes it. AI-agent votes count at most 39 unless one
  // of them is strong. Votes from Brave, ad blockers or Safari are dropped where the module says so;
  // network votes (datacenter ASN, automation TLS) are scored on its servers and left out here.
  const TAMPER = [
    // [bit, weight, label, test on the collected flags]
    [0, 95, 'direct automation', /webdriver=true|webdriver redefined|pristine-iframe|exposeFunction closure|Puppeteer binding|Playwright binding|__installed|automation globals: .*(__pwInitScripts|__playwright__binding__)|HeadlessChrome in UA/],
    [1, 95, 'ChromeDriver cdc keys', /automation keys: .*cdc_/],
    [2, 90, 'native lie (proxy or replaced core function)', /proxy-stack-leak|proxy-no-throw|invalid-error-type|null receiver|permissions\.query toString throws|not native: .*(createElement|getImageData|getParameter)|toString: self not native/],
    [3, 85, 'weak toString anomaly', /Function\.prototype\.toString: (name|no-throw|wrong-error|has-own|plugins\.item)/],
    [4, 90, 'Chrome for Testing brand', /chrome-for-testing-missing-brand/],
    [6, 85, 'worker navigator differs', /worker navigator differs/],
    [7, 85, 'fresh-frame desync', /differs from a fresh frame|presence differs from a fresh frame/],
    [8, 80, 'structuredClone canary', /structuredClone/],
    [9, 85, 'navigation timing stubbed', /navigation timing stubbed/],
    [11, 80, 'Chrome UA without window.chrome', /Chrome UA without window\.chrome/],
    [12, 90, 'webdriver descriptor missing', /webdriver descriptor missing/],
    [14, 90, 'canvas noise (gradient)', /canvas noise/],
    [15, 85, 'canvas readback not deterministic', /canvas readback not deterministic/],
    [18, 95, 'FlareSolverr data: URI', /data: URI navigation/],
    [20, 95, 'direct automation (DOM)', /webdriver=true|webdriver redefined|pristine-iframe|automation keys: .*cdc_|proxy-stack-leak|null receiver|worker navigator differs: .*platform/],
  ];
  const AGENT = [
    [3, 55, 'AI agent artifact', (o) => o.agents.found.some((f) => !/WebMCP|extension assets|Camoufox|Sequentum|cursor dot|Patchright/.test(f)), true],
    [4, 30, 'WebMCP surface', (o) => o.agents.found.includes('WebMCP surface'), false],
    [5, 45, 'DOM hit-testing from evaluation code', (o) => o.interaction.anonymous_dom_callers.length > 0, true],
    [6, 35, 'accessibility tree attached', (o) => /accessibility tree/.test(o.engine.flags.join()), false],
  ];
  const AD = [
    [8, 75, 'synthetic submit', (o) => o.interaction.flags.includes('synthetic submit')],
    [9, 85, 'honeypot clicked', (o) => o.interaction.flags.includes('honeypot link clicked')],
    [10, 50, 'click held under 20 ms', (o) => o.interaction.holds_ms.some((h) => h < 20)],
    [11, 45, 'dead-centre click', (o) => o.interaction.centered.length > 0],
    [12, 55, 'straight stroke', (o) => o.interaction.straight_strokes.length > 0],
  ];
  const INFRA = [
    [1, 20, 'software GPU', /software WebGL renderer/],
    [2, 0, 'fewer than 20 WebGL extensions', /FewExtensions/],
    [3, 45, 'mono audio output', /LowChannelCount/],
    [4, 65, 'Camoufox', /Camoufox/],
    [9, 75, 'languages[0] differs from language', /languages\[0\] differs/],
    [10, 30, 'UTC time zone', /UTC time zone/],
  ];
  const axis = (weights) => {
    if (!weights.length) return 0;
    return Math.min(100, Math.max(...weights) + Math.min(15, 8 * (weights.length - 1)));
  };
  function votes(o) {
    const all = o.flags.join('\n');
    const lenient = !!navigator.brave; // Brave and ad blockers lose the canvas and Windows votes.
    const tamper = TAMPER.filter(([bit, , , re]) => re.test(all) && !(lenient && [13, 14, 15, 17].includes(bit)));
    const agent = AGENT.filter(([, , , test]) => { try { return test(o); } catch { return false; } });
    const ad = AD.filter(([, , , test]) => { try { return test(o); } catch { return false; } });
    const infra = INFRA.filter(([, , , re]) => re.test(all));
    // Chrome >= 120 without the Navigation API is its own +50 tamper vote.
    const surface = /without the Navigation API/.test(all) && !lenient;
    const tamperAxis = Math.max(axis(tamper.filter(([b]) => b !== 20).map(([, w]) => w)), surface ? 50 : 0);
    const strongAgent = agent.some(([, , , , strong]) => strong);
    const agentRaw = agent.reduce((s, [, w]) => s + w, 0);
    const agentAxis = strongAgent ? Math.min(100, tamperAxis >= 60 ? Math.max(agentRaw, 80) : agentRaw) : Math.min(39, agentRaw);
    const label = (list) => list.map(([bit, w, l]) => `${l} (bit ${bit}, ${w})`);
    return {
      tamper: label(tamper), tamper_axis: tamperAxis, direct_automation: tamper.some(([b]) => [0, 1, 20].includes(b)),
      ai_agent: label(agent), ai_agent_axis: agentAxis, ad_fraud: label(ad), scraper_infra: label(infra),
      flags: [
        ...(tamper.some(([b]) => [0, 1, 20].includes(b)) ? ['direct automation: BOT unless a strong human signal vetoes it'] : []),
        ...(tamperAxis >= 60 ? [`tamper axis ${tamperAxis}`] : []),
        ...(agentAxis >= 40 ? [`AI agent axis ${agentAxis}`] : []),
      ],
    };
  }

  const read = async () => {
    const t0 = performance.now();
    const out = {};
    for (const [k, f] of Object.entries({ automation, chrome_for_testing: chromeForTesting, integrity, chrome, engine, agents, interaction })) {
      try { out[k] = await f(); } catch (e) { out[k] = { error: `threw ${e.name}`, flags: [] }; }
    }
    out.flags = Object.entries(out).flatMap(([k, v]) => (v?.flags || []).map((f) => `${k}: ${f}`));
    try { out.votes = votes(out); } catch (e) { out.votes = { error: `threw ${e.name}`, flags: [] }; }
    out.elapsed_ms = Math.round(performance.now() - t0);
    return out;
  };
  (self.fpChecks ??= {}).botrefund = { read };
})();
