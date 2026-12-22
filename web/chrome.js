// Chrome-specific checks: what Google Chrome exposes that other Chromium builds, automation tools
// and stealth patches tend to get wrong. The top-level page and the cross-site frame both run them,
// because a third-party context changes several answers (permissions, plugins, storage access).
// Results go to the session's "chrome" section as { top, frame }.
(() => {
  const errName = (e) => (e && e.name) || String(e);
  const native = (f) => {
    try { return typeof f === 'function' && /\{\s*\[native code\]\s*\}$/.test(Function.prototype.toString.call(f)); } catch { return false; }
  };
  const timeout = (p, ms, fallback) => Promise.race([p, new Promise((r) => setTimeout(() => r(fallback), ms))]);

  // Every name Chrome's Permissions API knows on desktop and Android, in its own spelling. A name the
  // browser doesn't support rejects with a TypeError, which is itself a fingerprint.
  const PERMISSIONS = [
    'accelerometer', 'ambient-light-sensor', 'background-fetch', 'background-sync', 'camera',
    'captured-surface-control', 'clipboard-read', 'clipboard-write', 'display-capture', 'geolocation',
    'gyroscope', 'idle-detection', 'keyboard-lock', 'local-fonts', 'magnetometer', 'microphone', 'midi',
    'nfc', 'notifications', 'payment-handler', 'periodic-background-sync', 'persistent-storage',
    'pointer-lock', 'push', 'screen-wake-lock', 'speaker-selection', 'storage-access',
    'system-wake-lock', 'top-level-storage-access', 'window-management',
  ];

  async function permissions() {
    const out = {};
    if (!navigator.permissions?.query) return { states: null, notification: self.Notification?.permission ?? null };
    for (const name of PERMISSIONS) {
      const desc = name === 'push' ? { name, userVisibleOnly: true } : name === 'top-level-storage-access' ? { name, requestedOrigin: location.origin } : { name };
      try { out[name] = (await timeout(navigator.permissions.query(desc), 1000, { state: 'timed out' })).state; } catch (e) { out[name] = `threw ${errName(e)}`; }
    }
    return {
      states: out,
      // Old headless Chrome answered "denied" here while the query said "prompt". Plain Chrome agrees.
      notification: self.Notification?.permission ?? null,
      query_native: native(navigator.permissions.query),
    };
  }

  function plugins() {
    const list = [...(navigator.plugins || [])].map((p) => ({ name: p.name, filename: p.filename, description: p.description, mimes: [...p].map((m) => m.type) }));
    const pdf = navigator.mimeTypes?.['application/pdf'];
    const getter = Object.getOwnPropertyDescriptor(Navigator.prototype, 'plugins')?.get;
    return {
      pdf_viewer: navigator.pdfViewerEnabled ?? null,
      plugins: list,
      mime_types: [...(navigator.mimeTypes || [])].map((m) => m.type),
      pdf_plugin: pdf ? pdf.enabledPlugin?.name ?? null : null,
      // A real PluginArray and Plugin, from the prototype chain, with native accessors.
      shapes: {
        array: Object.prototype.toString.call(navigator.plugins),
        first: list.length ? Object.prototype.toString.call(navigator.plugins[0]) : null,
        is_plugin: list.length ? navigator.plugins[0] instanceof Plugin : null,
        item_native: native(navigator.plugins?.item),
        getter_native: native(getter),
        own_property: Object.prototype.hasOwnProperty.call(navigator, 'plugins'),
      },
    };
  }

  function chromeObject() {
    const c = self.chrome;
    const desc = Object.getOwnPropertyDescriptor(self, 'chrome');
    if (!c) return { type: typeof c, descriptor: desc ? { writable: desc.writable, enumerable: desc.enumerable, configurable: desc.configurable } : null };
    const call = (f) => { try { const v = f(); return v && typeof v === 'object' ? Object.keys(v).sort() : v; } catch (e) { return `threw ${errName(e)}`; } };
    const lt = (() => { try { return c.loadTimes?.(); } catch { return null; } })();
    return {
      type: typeof c,
      keys: Object.keys(c).sort(),
      descriptor: desc ? { writable: desc.writable, enumerable: desc.enumerable, configurable: desc.configurable, getter: !!desc.get } : null,
      app: c.app ? {
        keys: Object.keys(c.app).sort(),
        is_installed: c.app.isInstalled ?? null,
        install_state: c.app.InstallState ? Object.values(c.app.InstallState).sort() : null,
        running_state: c.app.RunningState ? Object.values(c.app.RunningState).sort() : null,
        get_details: call(() => c.app.getDetails()),
        running: call(() => c.app.runningState()),
        native: ['getDetails', 'getIsInstalled', 'installState', 'runningState'].filter((k) => k in c.app).map((k) => [k, native(c.app[k])]),
      } : null,
      csi: typeof c.csi === 'function' ? { keys: call(() => c.csi()), native: native(c.csi) } : null,
      load_times: typeof c.loadTimes === 'function' ? {
        keys: lt ? Object.keys(lt).sort() : null,
        native: native(c.loadTimes),
        npn: lt?.npnNegotiatedProtocol ?? null,
        connection: lt?.connectionInfo ?? null,
        spdy: lt?.wasFetchedViaSpdy ?? null,
      } : null,
      runtime: c.runtime ? { keys: Object.keys(c.runtime).sort(), id: c.runtime.id ?? null } : null,
      to_string: Object.prototype.toString.call(c),
    };
  }

  // A DevTools Protocol client with the Runtime domain enabled (Puppeteer, Playwright, Selenium 4
  // over CDP, open DevTools) serializes every console call, which reads an Error's stack. Plain
  // pages never read it. Some frameworks avoid Runtime.enable for exactly this reason.
  function devtools() {
    let stack_read = false;
    const e = new Error('probe');
    Object.defineProperty(e, 'stack', { configurable: true, get() { stack_read = true; return ''; } });
    console.debug(e);
    const methods = ['log', 'debug', 'info', 'warn', 'error', 'table', 'dir', 'clear', 'context'];
    return {
      stack_read,
      console_not_native: methods.filter((m) => m in console && !native(console[m])),
      console_context: typeof console.context,
      size_gap: [outerWidth - innerWidth, outerHeight - innerHeight],
    };
  }

  async function widevine() {
    if (!navigator.requestMediaKeySystemAccess) return 'unavailable';
    const config = [{ initDataTypes: ['cenc'], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }], audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }] }];
    const out = {};
    for (const ks of ['com.widevine.alpha', 'org.w3.clearkey']) {
      try { await timeout(navigator.requestMediaKeySystemAccess(ks, config), 2000, null).then((a) => { out[ks] = a ? 'supported' : 'timed out'; }); } catch (e) { out[ks] = `threw ${errName(e)}`; }
    }
    return out;
  }

  // Voices load after the first getVoices(), and Android Chrome also fires voiceschanged while the list
  // is still empty, so this waits for a list with something in it. It starts with the page, so the wait
  // overlaps the other checks. Resolves to true if none came in time.
  const VOICES_TIMEOUT = 4000;
  let voicesWait = null;
  const waitForVoices = () => (voicesWait ??= new Promise((resolve) => {
    const end = (timedOut) => {
      clearTimeout(timer);
      speechSynthesis.removeEventListener('voiceschanged', check);
      resolve(timedOut);
    };
    const check = () => { if (speechSynthesis.getVoices().length) end(false); };
    const timer = setTimeout(() => end(!speechSynthesis.getVoices().length), VOICES_TIMEOUT);
    speechSynthesis.addEventListener('voiceschanged', check);
    check();
  }));

  async function voices() {
    if (!self.speechSynthesis) return 'unavailable';
    const timed_out = await waitForVoices();
    const list = speechSynthesis.getVoices();
    return { count: list.length, google: list.filter((v) => /^Google /.test(v.name)).map((v) => v.name).sort(), local: list.filter((v) => v.localService).length, default: list.find((v) => v.default)?.name ?? null, timed_out };
  }

  // Interfaces Chrome ships that other engines lack, and that Chromium forks sometimes remove.
  const APIS = {
    'navigator.bluetooth': () => navigator.bluetooth, 'navigator.usb': () => navigator.usb, 'navigator.hid': () => navigator.hid,
    'navigator.serial': () => navigator.serial, 'navigator.getBattery': () => navigator.getBattery, 'navigator.gpu': () => navigator.gpu,
    'navigator.xr': () => navigator.xr, 'navigator.ink': () => navigator.ink, 'navigator.scheduling': () => navigator.scheduling,
    'navigator.getInstalledRelatedApps': () => navigator.getInstalledRelatedApps, 'navigator.windowControlsOverlay': () => navigator.windowControlsOverlay,
    'navigator.virtualKeyboard': () => navigator.virtualKeyboard, 'navigator.contacts': () => navigator.contacts, 'navigator.share': () => navigator.share,
    'navigator.wakeLock': () => navigator.wakeLock, 'navigator.login': () => navigator.login, 'navigator.managed': () => navigator.managed,
    'navigator.protectedAudience': () => navigator.protectedAudience, 'navigator.joinAdInterestGroup': () => navigator.joinAdInterestGroup,
    'document.browsingTopics': () => document.browsingTopics, 'document.hasPrivateToken': () => document.hasPrivateToken,
    'IdentityCredential': () => self.IdentityCredential, 'documentPictureInPicture': () => self.documentPictureInPicture,
    'launchQueue': () => self.launchQueue, 'showOpenFilePicker': () => self.showOpenFilePicker, 'queryLocalFonts': () => self.queryLocalFonts,
    'getScreenDetails': () => self.getScreenDetails, 'webkitSpeechRecognition': () => self.webkitSpeechRecognition,
    'webkitRequestFileSystem': () => self.webkitRequestFileSystem, 'BackgroundFetchManager': () => self.BackgroundFetchManager,
    'SharedWorker': () => self.SharedWorker, 'PaymentRequest': () => self.PaymentRequest, 'Summarizer': () => self.Summarizer,
    'Translator': () => self.Translator, 'LanguageDetector': () => self.LanguageDetector, 'LanguageModel': () => self.LanguageModel,
    'Error.captureStackTrace': () => Error.captureStackTrace, 'performance.memory': () => performance.memory,
  };

  function apis() {
    const missing = [];
    for (const [k, f] of Object.entries(APIS)) {
      let v;
      try { v = f(); } catch { v = undefined; }
      if (v === undefined || v === null) missing.push(k);
    }
    const mem = performance.memory;
    let policy = null;
    try {
      const p = document.permissionsPolicy || document.featurePolicy;
      if (p?.allowedFeatures) policy = p.allowedFeatures().sort();
    } catch { policy = null; }
    return {
      missing,
      checked: Object.keys(APIS).length,
      heap_limit: mem ? mem.jsHeapSizeLimit : null,
      allowed_features: policy,
      client_information: self.clientInformation === navigator,
    };
  }

  // These compare with Google Chrome, so they only mean something on Chromium.
  const gate = self.fpEngine?.();
  const applies = !gate || gate.engine === 'chromium';
  // The vendor checks on the top-level page read the voices in every engine, so it always waits there.
  const readsVoices = applies || self === top;
  if (readsVoices && self.speechSynthesis) waitForVoices();

  self.chromeChecks = async () => {
    if (!applies) return { skipped: 'not chromium', engine: gate.engine, ...(readsVoices ? { voices: await voices() } : {}) };
    const started = performance.now();
    const out = {};
    const parts = { permissions, plugins, chrome_object: chromeObject, devtools, widevine, voices, apis };
    for (const [k, f] of Object.entries(parts)) {
      try { out[k] = await f(); } catch (e) { out[k] = `threw ${errName(e)}`; }
    }
    out.elapsed_ms = Math.round(performance.now() - started);
    return out;
  };
})();
