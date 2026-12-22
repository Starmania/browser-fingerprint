// The browser checks one real site (epsilonscan.to, December 2026) runs to tell Chrome from automated or
// disguised clients, written again from what its collector does. None of its code is reused, and
// what serves only its own protocol is left out: its image decryption, the signing of the report,
// the endpoints, the seeds it sends from the server and the flags it reads from <meta> tags.
// Where the site verifies a seeded computation on its server, these checks use fixed inputs and
// compare with the value the arithmetic gives. Results go to the session's "vendors.epsilon" section.
(() => {
  const NATIVE = /\{\s*\[native code\]\s*\}\s*$/;
  const NAMED = /^function\s+([\w$]+)\s*\(/;
  const source = (f) => { try { return Function.prototype.toString.call(f); } catch { return null; } };
  // The site's test: a function whose source is native code and carries the expected name.
  const nativeNamed = (f, name) => {
    if (typeof f !== 'function') return false;
    const s = source(f);
    return s !== null && NATIVE.test(s) && NAMED.exec(s)?.[1] === name;
  };

  // Globals automation tools leave on window or document: exact names, then prefixes.
  const AUTOMATION_NAMES = new Set(('__playwright__binding__ __pwInitScripts __playwright_evaluation_script__ ' +
    '__puppeteer_evaluation_script__ _selenium callSelenium _Selenium_IDE_Recorder __selenium_unwrapped ' +
    '__selenium_evaluate __webdriver_evaluate __webdriver_script_fn __webdriver_script_func __webdriver_unwrapped ' +
    '__driver_evaluate __driver_unwrapped __fxdriver_evaluate __fxdriver_unwrapped __nightmare domAutomation ' +
    'domAutomationController callPhantom _phantom __lastWatirAlert __lastWatirConfirm __lastWatirPrompt').split(' '));
  const AUTOMATION_PREFIXES = ['cdc_', '$cdc_', '$wdc_', '__webdriver_', '__selenium_', '__fxdriver_', '__playwright', '__puppeteer'];
  // Source URLs that code injected through the DevTools protocol carries.
  const INJECTED_MARKERS = ['pptr:', '__puppeteer_evaluation_script__', '__playwright_evaluation_script__'];
  // Plain-object namespaces a page normally has; any other plain global holding native functions is
  // a stash of originals or a stand-in, which stealth scripts create.
  const NAMESPACES = new Set(['chrome', 'JSON', 'Math', 'Intl', 'Atomics', 'Reflect', 'Temporal', 'WebAssembly', 'CSS']);
  const OBJECT_PROTO = new Set(['constructor', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString',
    'toString', 'valueOf', '__proto__', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__']);

  // The functions the site watches for replacement: image readback, WebGL, crypto, network, parsing.
  const WATCHED = [
    'CanvasRenderingContext2D.prototype.drawImage', 'CanvasRenderingContext2D.prototype.putImageData',
    'CanvasRenderingContext2D.prototype.getImageData', 'CanvasRenderingContext2D.prototype.createImageData',
    'HTMLCanvasElement.prototype.getContext', 'HTMLCanvasElement.prototype.toDataURL', 'HTMLCanvasElement.prototype.toBlob',
    'HTMLCanvasElement.prototype.captureStream', 'HTMLCanvasElement.prototype.transferControlToOffscreen',
    'ImageBitmapRenderingContext.prototype.transferFromImageBitmap', 'OffscreenCanvas.prototype.convertToBlob',
    'OffscreenCanvas.prototype.transferToImageBitmap', 'OffscreenCanvasRenderingContext2D.prototype.getImageData',
    'OffscreenCanvasRenderingContext2D.prototype.putImageData', 'OffscreenCanvasRenderingContext2D.prototype.drawImage',
    'createImageBitmap', 'WebGLRenderingContext.prototype.readPixels', 'WebGLRenderingContext.prototype.getParameter',
    'WebGL2RenderingContext.prototype.readPixels', 'WebGL2RenderingContext.prototype.getParameter',
    'Element.prototype.attachShadow', 'Blob', 'Blob.prototype.text', 'Blob.prototype.arrayBuffer', 'URL.createObjectURL',
    'crypto.subtle.importKey', 'crypto.subtle.deriveKey', 'crypto.subtle.deriveBits', 'crypto.getRandomValues', 'fetch',
    'Response.prototype.json', 'Response.prototype.arrayBuffer', 'XMLHttpRequest.prototype.open', 'XMLHttpRequest.prototype.send',
    'Object.defineProperty', 'Object.getOwnPropertyDescriptor', 'JSON.parse', 'Worker', 'Worker.prototype.postMessage',
    'Function.prototype.toString',
  ];
  const resolve = (root, path) => {
    try {
      let o = root;
      const parts = path.split('.');
      for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
      const last = parts.at(-1);
      // Read prototype members through their descriptor, so an accessor is not invoked.
      const d = o && Object.getOwnPropertyDescriptor(o, last);
      return d ? (d.value ?? d.get) : o?.[last];
    } catch { return undefined; }
  };

  // A same-origin blank iframe: a fresh set of built-ins the page's scripts have not touched.
  function cleanRealm() {
    try {
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true');
      f.tabIndex = -1;
      f.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:0;visibility:hidden';
      document.documentElement.appendChild(f);
      return { win: f.contentWindow, close: () => f.remove() };
    } catch { return { win: null, close: () => {} }; }
  }

  function automation() {
    // An attached DevTools protocol client formats the stack of an error logged to the console.
    let cdp = null;
    const had = typeof Error.prepareStackTrace === 'function';
    if (!had && nativeNamed(console.debug, 'debug')) {
      let formatted = false;
      Error.prepareStackTrace = () => { formatted = true; return ''; };
      try { console.debug(new Error()); } finally { delete Error.prepareStackTrace; }
      cdp = formatted;
    }
    const globals = [];
    for (const [where, obj] of [['window', window], ['document', document]]) {
      for (const n of Object.getOwnPropertyNames(obj)) {
        if (AUTOMATION_NAMES.has(n) || AUTOMATION_PREFIXES.some((p) => n.startsWith(p))) globals.push(`${where}.${n}`);
      }
    }
    const markers = WATCHED.filter((p) => {
      const s = source(resolve(window, p));
      return s && INJECTED_MARKERS.some((m) => s.includes(m));
    });
    const symbols = [];
    for (const s of Object.getOwnPropertySymbols(window)) {
      const k = Symbol.keyFor(s);
      if (typeof k === 'string' && (k.endsWith('-reader') || k.endsWith('-read'))) symbols.push(k.slice(0, 48));
    }
    const stashes = [];
    for (const n of Object.getOwnPropertyNames(window)) {
      if (NAMESPACES.has(n)) continue;
      let v;
      try { v = window[n]; } catch { continue; }
      if (!v || typeof v !== 'object' || Object.getPrototypeOf(v) !== Object.prototype) continue;
      let keys;
      try { keys = Object.getOwnPropertyNames(v); } catch { continue; }
      if (keys.length === 0 || keys.length > 48) continue;
      if (keys.some((k) => { try { return typeof v[k] === 'function' && NATIVE.test(source(v[k]) ?? ''); } catch { return false; } })) stashes.push(n.slice(0, 24));
    }
    return { cdp_formatted_stack: cdp, prepare_stack_trace_preset: had, globals, injected_markers: markers, symbol_keys: symbols, native_stashes: stashes };
  }

  function integrity(clean) {
    const patched = [];
    const differs = [];
    for (const p of WATCHED) {
      const f = resolve(window, p);
      if (f === undefined) continue;
      const name = p.split('.').at(-1);
      const ok = nativeNamed(f, name);
      if (!ok) patched.push(p);
      if (clean && !ok && nativeNamed(resolve(clean, p), name)) differs.push(p);
    }
    let worker = null;
    try {
      const W = window.Worker;
      const proto = W?.prototype;
      worker = typeof W === 'function' && nativeNamed(W, 'Worker') && (!proto || proto.constructor === W);
    } catch { worker = false; }
    const pollution = {
      object_prototype: Object.getOwnPropertyNames(Object.prototype).filter((n) => !OBJECT_PROTO.has(n)),
      array_prototype_enumerable: Object.keys(Array.prototype),
      function_prototype_enumerable: Object.keys(Function.prototype),
    };
    return { to_string_native: nativeNamed(Function.prototype.toString, 'toString'), patched, patched_here_not_in_clean_realm: differs, worker_native: worker, pollution };
  }

  // Which engine the built-ins belong to, read in the clean realm. Blink/V8 gives exactly "v8".
  function engine(realm) {
    const w = realm || window;
    const has = (o, k) => { try { return o != null && typeof o === 'object' && k in o; } catch { return false; } };
    const out = [];
    try {
      const e = new w.Error();
      if (has(e, 'lineNumber') && has(e, 'columnNumber')) out.push('gecko:error_line_number');
      if (has(e, 'line') && has(e, 'column')) out.push('webkit:error_line');
      if (typeof e.stack === 'string' && e.stack.includes('    at ')) out.push('v8');
    } catch { /* no Error */ }
    try { if (typeof w.mozInnerScreenX === 'number') out.push('gecko:moz_inner_screen'); } catch { /* */ }
    if (has(w.navigator, 'oscpu') && has(w.navigator, 'buildID')) out.push('gecko:oscpu_build_id');
    let style = null;
    try { style = w.document.documentElement.style; } catch { /* */ }
    if (has(style, 'MozAppearance')) out.push('gecko:moz_appearance');
    if (has(w, 'GestureEvent')) out.push('webkit:gesture_event');
    if (has(style, 'webkitTouchCallout')) out.push('webkit:touch_callout');
    return { realm: realm ? 'clean iframe' : 'page', marks: out };
  }

  function chrome() {
    const uad = navigator.userAgentData;
    const brands = Array.isArray(uad?.brands) ? uad.brands.map((b) => String(b?.brand ?? '')) : [];
    const googleDesktop = brands.includes('Google Chrome') && uad?.mobile === false;
    let voices = [];
    try { voices = speechSynthesis.getVoices(); } catch { voices = []; }
    const google = voices.filter((v) => v.name.startsWith('Google ')).length;
    const bar = outerHeight - innerHeight;
    const side = outerWidth - innerWidth;
    const ua = navigator.userAgent;
    let h264 = null;
    try { h264 = document.createElement('video').canPlayType('video/mp4; codecs=avc1.42E01E'); } catch { /* */ }
    return {
      brands,
      google_chrome_desktop: googleDesktop,
      voices: voices.length,
      google_voices: google,
      // Branded Chrome with voices but none of Google's: a build or launch without its component extensions.
      no_google_voices: googleDesktop && voices.length > 0 && google === 0,
      // Not focused while visible: a window that never received focus, as in a headless or driven browser.
      focus_mismatch: !document.hasFocus() && document.visibilityState === 'visible',
      frame: [side, bar],
      // 140-200 px above the page and at most 30 px at the sides: an infobar, such as "controlled by automated software".
      frame_in_bar_range: googleDesktop && bar >= 140 && bar <= 200 && side >= 0 && side <= 30,
      h264,
      // Chrome on Windows and macOS always plays H.264; Chromium builds may not.
      no_h264_on_desktop_os: /Windows NT|Macintosh/.test(ua) && h264 === '',
    };
  }

  // Computations with known answers. A real layout and geometry engine returns them exactly.
  function consistency() {
    const out = {};
    try {
      // --x is 7 on .a and 5 on .a.b; --z = --x * 4 + --y, inherited by the probe; width = (--z + 2) px.
      const id = 'eps' + Math.random().toString(36).slice(2, 8);
      const style = document.createElement('style');
      style.textContent = `.${id}a{--x:7;--y:3}.${id}a.${id}b{--x:5}.${id}a .${id}c{--z:calc(var(--x) * 4 + var(--y))}` +
        `#${id}p{position:fixed;left:-9999px;top:-9999px;visibility:hidden;height:0;width:calc((var(--z) + 2) * 1px)}`;
      const outer = document.createElement('div');
      outer.className = `${id}a ${id}b`;
      const mid = document.createElement('div');
      mid.className = `${id}c`;
      const probe = document.createElement('div');
      probe.id = `${id}p`;
      mid.append(probe); outer.append(mid);
      document.head.append(style); document.body.append(outer);
      out.css_calc = { got: probe.getBoundingClientRect().width, want: 25 };
      outer.remove(); style.remove();
    } catch (e) { out.css_calc = { error: e.name }; }
    try {
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
      svg.style.cssText = 'position:fixed;left:-9999px;top:-9999px';
      const steps = [13, 29, 7, 41, 23, 5, 37, 11];
      let d = 'M0,0';
      steps.forEach((s, i) => { d += `${i % 2 ? ' v' : ' h'}${i % 4 < 2 ? s : -s}`; });
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      svg.append(path); document.body.append(svg);
      out.svg_length = { got: Math.round(path.getTotalLength() * 1000) / 1000, want: steps.reduce((a, b) => a + b, 0) };
      svg.remove();
    } catch (e) { out.svg_length = { error: e.name }; }
    try {
      const [a, b, c, d, e, f, x, y] = [3, 0.5, -2, 4, 17, -9, 6, 11];
      const p = new DOMMatrix([a, b, c, d, e, f]).transformPoint(new DOMPoint(x, y));
      out.dom_matrix = { got: [p.x, p.y], want: [a * x + c * y + e, b * x + d * y + f] };
    } catch (e) { out.dom_matrix = { error: e.name }; }
    for (const v of Object.values(out)) if (!v.error) v.ok = JSON.stringify(v.got) === JSON.stringify(v.want);
    return out;
  }

  async function webgpu() {
    if (!navigator.gpu?.requestAdapter) return { state: 'unavailable' };
    try {
      const adapter = await Promise.race([navigator.gpu.requestAdapter(), new Promise((r) => setTimeout(() => r('timeout'), 300))]);
      if (adapter === 'timeout') return { state: 'timeout' };
      if (!adapter) return { state: 'no adapter' };
      const info = adapter.info ?? {};
      return { state: 'ok', vendor: info.vendor ?? '', architecture: info.architecture ?? '' };
    } catch (e) { return { state: `error ${e.name}` }; }
  }

  const read = async () => {
    const started = performance.now();
    const realm = cleanRealm();
    const out = {};
    for (const [k, f] of Object.entries({
      automation, integrity: () => integrity(realm.win), engine: () => engine(realm.win), engine_page: () => engine(null),
      chrome, consistency, webgpu,
    })) {
      try { out[k] = await f(); } catch (e) { out[k] = `threw ${e.name}`; }
    }
    realm.close();
    out.elapsed_ms = Math.round(performance.now() - started);
    return out;
  };
  (self.fpChecks ??= {}).epsilon = { read };
})();
