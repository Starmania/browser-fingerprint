// One check per family named in a cfsolve profile's second.durations. These are this site's own
// checks, written from each family's name and what cfsolve records about it; they are not
// Cloudflare's code. Each one's output goes to the session's probes.<name>.
(() => {
  const PER_PROBE_TIMEOUT = 2500;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const withTimeout = (p, ms = PER_PROBE_TIMEOUT) => Promise.race([p, sleep(ms).then(() => { throw new Error('timed out'); })]);

  function callWorker(worker, op, args) {
    const id = Math.random();
    return new Promise((resolve, reject) => {
      const on = ({ data }) => {
        if (data.id !== id) return;
        worker.removeEventListener('message', on);
        data.error ? reject(new Error(data.error)) : resolve(data.value);
      };
      worker.addEventListener('message', on);
      worker.postMessage({ id, op, args });
    });
  }

  async function sha(text) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  const safe = (f) => { try { return f(); } catch (e) { return `threw ${e.name}`; } };

  // cfsolve's media probe checks these 18 types: eight audio, then ten video.
  const AUDIO_TYPES = ['audio/mp4; codecs="mp4a.40.2"', 'audio/mp4; codecs="ac-3"', 'audio/mp4; codecs="ec-3"', 'audio/mp4; codecs="opus"', 'audio/ogg; codecs="flac"', 'audio/ogg; codecs="vorbis"', 'audio/webm; codecs="opus"', 'audio/webm; codecs="vorbis"'];
  const VIDEO_TYPES = ['video/mp4; codecs="avc1.42E01E"', 'video/mp4; codecs="avc1.4D401E"', 'video/mp4; codecs="avc1.64001E"', 'video/mp4; codecs="hev1.1.6.L93.B0"', 'video/mp4; codecs="av01.0.01M.08"', 'video/mp4; codecs="vp09.00.10.08"', 'video/webm; codecs="vp8"', 'video/webm; codecs="vp09.00.10.08"', 'video/webm; codecs="av01.0.01M.08"', 'video/ogg; codecs="theora"'];
  const EXCLUDED = new Set([AUDIO_TYPES[1], AUDIO_TYPES[2], VIDEO_TYPES[9]]);

  function messageLength() {
    try { String.fromCodePoint(-1); } catch (e) { return e.message.length; }
    return null;
  }

  // Replaces the addresses in an ICE candidate with documentation ones, the way cfsolve's shipped
  // profile does, so a shared report never exposes a local or public address.
  function redactCandidate(c) {
    const parts = c.split(' ');
    const mask = (v) => (v.endsWith('.local') ? v : v.includes(':') ? '2001:db8::1' : '192.0.2.1');
    if (parts[4]) parts[4] = mask(parts[4]);
    const r = parts.indexOf('raddr');
    if (r > 0) parts[r + 1] = parts[r + 1].includes(':') ? '::' : '0.0.0.0';
    return parts.join(' ');
  }

  // IPv6 has many addresses per device and changes them, so only the network half counts.
  function network(address) {
    if (!address.includes(':')) return address;
    const [head, tail = ''] = new URL(`http://[${address}]`).hostname.slice(1, -1).split('::');
    const left = head ? head.split(':') : [], right = tail ? tail.split(':') : [];
    return [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right].slice(0, 4).join(':');
  }

  // Whether the public addresses WebRTC found are the one this site sees. Only the answer is kept:
  // the addresses stay in this page. A visit over IPv6 and an IPv4 answer can't be compared.
  function sameAddress(seen, found) {
    const family = found.filter((x) => x.includes(':') === seen.includes(':'));
    if (!seen || !found.length) return null;
    if (!family.length) return 'other family';
    return family.some((x) => network(x) === network(seen)) ? 'same' : 'different';
  }

  async function connectionSnapshot(stun, address) {
    if (!self.RTCPeerConnection) return { connection: null, outcome: 'unavailable' };
    const started_ms = Date.now();
    const pc = new RTCPeerConnection({ iceServers: stun ? [{ urls: stun }] : [] });
    const channel = pc.createDataChannel('');
    const pub_candidates = [];
    const found = []; // public addresses, never stored
    let first = null, onFound;
    const answered = new Promise((r) => { onFound = r; });
    pc.onicecandidate = (e) => {
      const parts = e.candidate?.candidate?.split(' ');
      if (parts?.[7] === 'srflx') { found.push(parts[4]); first ??= Date.now(); onFound(); }
      if (e.candidate?.candidate) pub_candidates.push({ candidate: redactCandidate(e.candidate.candidate), observed_ms: Date.now() });
    };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await Promise.race([
      new Promise((r) => { pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r(); }),
      // Chrome goes on gathering long after the answer. The wait is for one of the other IP version.
      answered.then(() => sleep(300)),
      sleep(1500),
    ]);
    const snapshot = {
      connection: { pub_candidates, data_channel: !!channel, sdp: offer.sdp },
      started_ms, finished_ms: Date.now(), ice_state: pc.iceGatheringState,
      ...(stun && { stun: { answered_ms: first && first - started_ms, address: sameAddress(address, found) } }),
    };
    pc.close();
    return snapshot;
  }

  async function mediaFacts(stun, address) {
    const receiver = self.RTCRtpReceiver?.getCapabilities
      ? {
        outcome: 'observed',
        calls: ['audio', 'video'].map((kind) => {
          try {
            const caps = RTCRtpReceiver.getCapabilities(kind);
            return { outcome: 'returned', value: { codecs: caps.codecs.map(({ mimeType, clockRate, sdpFmtpLine }) => ({ mimeType, clockRate, ...(sdpFmtpLine ? { sdpFmtpLine } : {}) })) } };
          } catch (e) { return { outcome: 'thrown', error: { name: e.name } }; }
        }),
      }
      : { outcome: 'unavailable' };
    const all = [...AUDIO_TYPES, ...VIDEO_TYPES];
    const length = messageLength();
    const type_support = all.map((t) => (self.MediaSource ? MediaSource.isTypeSupported(t) : null));
    const decode = async (t, kind) => {
      if (length === 21 && EXCLUDED.has(t)) return { outcome: 'skipped' };
      try {
        const config = kind === 'audio'
          ? { contentType: t, channels: '2', bitrate: 132700, samplerate: 48000 }
          : { contentType: t, width: 1920, height: 1080, bitrate: 2646242, framerate: 30 };
        const { supported, smooth, powerEfficient } = await navigator.mediaCapabilities.decodingInfo({ type: self.MediaSource ? 'media-source' : 'file', [kind]: config });
        return { outcome: 'resolved', properties: { supported, smooth, powerEfficient } };
      } catch { return { outcome: 'failed' }; }
    };
    const decoding = !!navigator.mediaCapabilities?.decodingInfo;
    return {
      outcome: 'observed',
      preparation: {
        receiver, type_support,
        audio_decoding: decoding ? await Promise.all(AUDIO_TYPES.map((t) => decode(t, 'audio'))) : null,
        video_decoding: decoding ? await Promise.all(VIDEO_TYPES.map((t) => decode(t, 'video'))) : null,
        message_length: length,
      },
      snapshot: await connectionSnapshot(stun, address),
    };
  }

  function shadowRootReport() {
    // In a throwaway document: a shadow root on this body would hide the widget. Positions 4 to 6 of
    // cfsolve's report are undocumented there, so they are left null rather than guessed.
    const f = document.createElement('iframe');
    f.className = 'offscreen';
    document.body.append(f);
    const body = f.contentDocument.body;
    let out;
    try {
      const root = body.attachShadow({ mode: 'closed' });
      out = [body.shadowRoot, root.mode, body.outerHTML, root.innerHTML, null, null, null, f.contentWindow.Element.prototype.attachShadow.toString()];
    } catch (e) { out = [`threw ${e.name}`]; }
    f.remove();
    return JSON.stringify(out);
  }

  const FONTS = ['Arial', 'Helvetica Neue', 'Times New Roman', 'Courier New', 'Georgia', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Segoe UI', 'San Francisco', 'SF Pro Text', 'Roboto', 'Noto Sans', 'Ubuntu', 'Cantarell', 'DejaVu Sans', 'Liberation Sans', 'Menlo', 'Monaco', 'Consolas', 'PingFang SC', 'Hiragino Sans', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji'];

  function canvasText(ctx) {
    ctx.textBaseline = 'top';
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#b4136c';
    ctx.fillRect(4, 4, 80, 20);
    ctx.fillStyle = '#123';
    ctx.fillText('Fingerprint, 1.23 ✓ 🦊', 4, 6);
  }

  async function runProbes({ stun, address, pageSignals, onStart }) {
    const worker = new Worker('/static/worker.js');
    const call = (op, ...args) => callWorker(worker, op, args);
    const sid = document.body.dataset.sid;
    const facts = {};
    let image = { effective_type: navigator.connection?.effectiveType ?? '', online: navigator.onLine };

    const probes = {
      audio: async () => {
        const Offline = self.OfflineAudioContext || self.webkitOfflineAudioContext;
        if (!Offline) return 'unavailable';
        const ctx = new Offline(1, 5000, 44100);
        const osc = ctx.createOscillator();
        const comp = ctx.createDynamicsCompressor();
        osc.type = 'triangle'; osc.frequency.value = 10000;
        osc.connect(comp); comp.connect(ctx.destination); osc.start(0);
        const buf = await ctx.startRendering();
        const data = buf.getChannelData(0);
        let sum = 0;
        for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
        return { sum, sampleRate: ctx.sampleRate, maxChannels: ctx.destination.maxChannelCount };
      },
      behavior: () => ({ visible: document.visibilityState, focused: document.hasFocus(), touch_points: navigator.maxTouchPoints, pointer: matchMedia('(pointer: fine)').matches ? 'fine' : matchMedia('(pointer: coarse)').matches ? 'coarse' : 'none', hover: matchMedia('(hover: hover)').matches }),
      clock_resolution: () => call('clock'),
      computed_style_hash: async () => {
        const s = getComputedStyle(document.documentElement);
        const list = [];
        for (let i = 0; i < s.length; i++) list.push(`${s[i]}:${s.getPropertyValue(s[i])}`);
        return { properties: s.length, hash: await sha(list.join(';')) };
      },
      console: () => ({ methods: Object.keys(console).sort(), log: Function.prototype.toString.call(console.log), own: Object.getOwnPropertyDescriptor(console, 'log') ? 'data' : 'none' }),
      date_parsing_offsets: () => ({ offset: new Date(2026, 0, 1).getTimezoneOffset(), summer: new Date(2026, 6, 1).getTimezoneOffset(), parsed: ['2026-01-01', '2026-01-01T00:00', '01/02/2026', 'Jan 2 2026 00:00 PST', '2026-13-01'].map((t) => { const v = Date.parse(t); return Number.isNaN(v) ? null : v; }), text: new Date(0).toString().slice(16), locale: new Date(0).toLocaleString() }),
      document_structure: () => ({ tags: [...document.querySelectorAll('*')].map((e) => e.tagName.toLowerCase()).join(' '), doctype: document.doctype?.name ?? null, mode: document.compatMode }),
      document_summary: () => ({ title: document.title, charset: document.characterSet, referrer_origin: document.referrer ? new URL(document.referrer).origin : '', ready: document.readyState, hidden: document.hidden, has_focus: document.hasFocus() }),
      dom_mutation: async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const seen = new Promise((resolve) => {
          new MutationObserver((m) => resolve(m.map((r) => `${r.type}:${r.addedNodes.length}:${r.removedNodes.length}:${r.attributeName ?? ''}`))).observe(host, { subtree: true, childList: true, attributes: true });
        });
        const a = document.createElement('span');
        host.append(a);
        a.title = 'x';
        a.remove();
        const out = await withTimeout(seen, 500);
        host.remove();
        return out;
      },
      emoji_color: () => {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.font = '20px sans-serif'; x.textBaseline = 'top'; x.fillText('🦊', 0, 0);
        const d = x.getImageData(0, 0, 24, 24).data;
        let colored = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] && (d[i] !== d[i + 1] || d[i] !== d[i + 2])) colored++;
        return { colored_pixels: colored, has_color_emoji: colored > 0 };
      },
      environment: () => {
        const n = navigator;
        return { userAgent: n.userAgent, platform: n.platform, vendor: n.vendor, language: n.language, languages: n.languages, hardwareConcurrency: n.hardwareConcurrency, deviceMemory: n.deviceMemory ?? null, maxTouchPoints: n.maxTouchPoints, cookieEnabled: n.cookieEnabled, pdfViewerEnabled: n.pdfViewerEnabled ?? null, webdriver: n.webdriver ?? null, screen: [screen.width, screen.height, screen.availWidth, screen.availHeight, screen.colorDepth, devicePixelRatio], window: [innerWidth, innerHeight, outerWidth, outerHeight], orientation: screen.orientation?.type ?? null };
      },
      environment_audit: async () => {
        const names = Object.getOwnPropertyNames(window).sort();
        return { window_properties: names.length, hash: await sha(names.join()), automation: names.filter((n) => /^(cdc_|__webdriver|__selenium|__playwright|__pw|callPhantom|_phantom|domAutomation)/.test(n)), webdriver_descriptor: Object.getOwnPropertyDescriptor(Navigator.prototype, 'webdriver') ? 'prototype' : 'absent', chrome_object: typeof window.chrome };
      },
      error_message_length: () => messageLength(),
      font_enumeration: () => {
        const c = document.createElement('canvas').getContext('2d');
        const measure = (f) => { c.font = `72px ${f}`; return c.measureText('mmMwWLliI0Oo').width; };
        const base = ['monospace', 'sans-serif', 'serif'].map(measure);
        return FONTS.filter((f) => ['monospace', 'sans-serif', 'serif'].some((g, i) => measure(`"${f}",${g}`) !== base[i]));
      },
      graphics: async () => {
        const c = document.createElement('canvas');
        c.width = 220; c.height = 30;
        canvasText(c.getContext('2d'));
        const out = { canvas: await sha(c.toDataURL()) };
        const gl = document.createElement('canvas').getContext('webgl');
        if (gl) {
          const dbg = gl.getExtension('WEBGL_debug_renderer_info');
          out.webgl = { vendor: gl.getParameter(dbg ? dbg.UNMASKED_VENDOR_WEBGL : gl.VENDOR), renderer: gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER), version: gl.getParameter(gl.VERSION), extensions: gl.getSupportedExtensions()?.length ?? 0, max_texture: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
        } else out.webgl = null;
        out.webgpu = 'gpu' in navigator;
        return out;
      },
      high_entropy_user_agent: async () => (navigator.userAgentData ? { brands: navigator.userAgentData.brands, mobile: navigator.userAgentData.mobile, platform: navigator.userAgentData.platform, high: await navigator.userAgentData.getHighEntropyValues(['architecture', 'bitness', 'model', 'platformVersion', 'uaFullVersion', 'fullVersionList', 'wow64']) } : 'unavailable'),
      image: () => new Promise((resolve) => {
        const i = new Image();
        i.onload = () => {
          image = { effective_type: navigator.connection?.effectiveType ?? '', online: navigator.onLine };
          resolve({ width: i.naturalWidth, height: i.naturalHeight, decoded: true, ...image });
        };
        i.onerror = () => resolve({ decoded: false });
        i.src = `/c/${sid}/image_second.png`;
      }),
      intl: () => {
        const dt = new Intl.DateTimeFormat().resolvedOptions();
        return { locale: dt.locale, calendar: dt.calendar, numbering: dt.numberingSystem, time_zone: dt.timeZone, number: new Intl.NumberFormat().format(1234567.891), date: new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(0), plural: new Intl.PluralRules().resolvedOptions().pluralCategories, list: typeof Intl.ListFormat, segmenter: typeof Intl.Segmenter };
      },
      isolation: () => ({ secure_context: isSecureContext, cross_origin_isolated: crossOriginIsolated ?? null, shared_array_buffer: typeof SharedArrayBuffer, framed: self !== top, ancestor_origins: location.ancestorOrigins ? [...location.ancestorOrigins] : null }),
      keyboard_layout: async () => {
        if (!navigator.keyboard?.getLayoutMap) return 'unavailable';
        try {
          const m = await navigator.keyboard.getLayoutMap();
          return { keys: m.size, KeyQ: m.get('KeyQ') ?? null, KeyA: m.get('KeyA') ?? null, KeyZ: m.get('KeyZ') ?? null };
        } catch (e) { return { outcome: 'rejected', error: e.name }; } // Chromium blocks this in a cross-site frame.
      },
      math: () => Object.fromEntries(['acos', 'acosh', 'asin', 'asinh', 'atan', 'atanh', 'cbrt', 'cos', 'cosh', 'exp', 'expm1', 'log1p', 'sin', 'sinh', 'tan', 'tanh'].map((f) => [f, Math[f](f === 'acosh' ? 1.5 : 0.5)])),
      media: async () => {
        facts.media = await mediaFacts(stun, address);
        const p = facts.media.preparation;
        return { canPlay: [...AUDIO_TYPES, ...VIDEO_TYPES].map((t) => document.createElement('video').canPlayType(t)), message_length: p.message_length };
      },
      native_inspection: () => {
        const native = (f) => { try { return /\[native code\]/.test(Function.prototype.toString.call(f)); } catch { return false; } };
        const targets = { 'Navigator.userAgent': Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent')?.get, 'Navigator.platform': Object.getOwnPropertyDescriptor(Navigator.prototype, 'platform')?.get, 'Canvas.toDataURL': HTMLCanvasElement.prototype.toDataURL, 'Element.getBoundingClientRect': Element.prototype.getBoundingClientRect, 'Date.getTimezoneOffset': Date.prototype.getTimezoneOffset, 'Function.toString': Function.prototype.toString, 'Performance.now': Performance.prototype.now, fetch: self.fetch };
        return { toString_text: Function.prototype.toString.call(Element.prototype.attachShadow), not_native: Object.keys(targets).filter((k) => !native(targets[k])), checked: Object.keys(targets).length };
      },
      network_information: () => {
        const c = navigator.connection;
        return c ? { effectiveType: c.effectiveType, rtt: c.rtt, downlink: c.downlink, saveData: c.saveData, type: c.type ?? null } : 'unavailable';
      },
      parent_info: () => pageSignals,
      performance_entries: () => performance.getEntries().slice(0, 40).map((e) => ({ type: e.entryType, name: e.name.replace(sid, ':sid'), protocol: e.nextHopProtocol ?? null, duration: Math.round(e.duration) })),
      private_token: async () => {
        if (!document.hasPrivateToken) return { outcome: 'unavailable' };
        try { return { outcome: 'resolved', value: await document.hasPrivateToken(location.origin) }; } catch (e) { return { outcome: 'rejected', error: e.name }; }
      },
      rects: () => {
        const d = document.createElement('div');
        d.style.cssText = 'position:absolute;left:-999px;font:14px sans-serif;transform:rotate(3deg)';
        d.textContent = 'Fingerprint';
        document.body.append(d);
        const r = d.getBoundingClientRect();
        const out = { w: r.width, h: r.height, x: r.x, y: r.y, client_rects: d.getClientRects().length };
        d.remove();
        return out;
      },
      stack: () => {
        const stack = new Error('probe').stack ?? '';
        return { lines: stack.split('\n').length, first: stack.replace(sid, ':sid').split('\n').slice(0, 2), limit: Error.stackTraceLimit ?? null };
      },
      storage: async () => {
        const out = { cookie_enabled: navigator.cookieEnabled, local: safe(() => { localStorage.setItem('fp', '1'); localStorage.removeItem('fp'); return true; }), session: safe(() => { sessionStorage.setItem('fp', '1'); sessionStorage.removeItem('fp'); return true; }), indexed_db: 'indexedDB' in self };
        if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); out.quota = e.quota ?? null; }
        out.persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
        return out;
      },
      stylesheets: () => ({ sheets: document.styleSheets.length, supports: ['display:grid', 'container-type:inline-size', 'text-wrap:balance', 'view-transition-name:a', 'field-sizing:content', 'anchor-name:--a', 'corner-shape:squircle', '-webkit-touch-callout:none'].filter((d) => CSS.supports(d)), media: ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)', '(color-gamut: p3)', '(dynamic-range: high)', '(display-mode: standalone)'].filter((m) => matchMedia(m).matches) }),
      summarizer_availability: async () => (self.Summarizer?.availability ? Summarizer.availability() : 'unavailable'),
      svg_geometry: () => {
        const NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(NS, 'svg');
        svg.style.cssText = 'position:absolute;left:-999px';
        const t = document.createElementNS(NS, 'text');
        t.textContent = 'Fingerprint';
        svg.append(t);
        document.body.append(svg);
        const box = t.getBBox();
        const out = { length: t.getComputedTextLength(), w: box.width, h: box.height, chars: t.getNumberOfChars() };
        svg.remove();
        return out;
      },
      // cfsolve's websocket_echo: open a socket, send String(performance.now()), and after each
      // echo record now minus the echoed reading and send a new one; stop after six echoes or
      // 500 ms. The record keeps cfsolve's fields and string types, with readable names.
      websocket_echo: () => new Promise((resolve) => {
        const ECHOES = 6;
        const start = Date.now();
        const constructed = performance.now();
        const rtts = [];
        let sent = 0, received = 0, opened = '', ended = false, ws;
        const finish = (status) => {
          if (ended) return;
          ended = true;
          clearTimeout(timer);
          try { ws?.close(); } catch { /* already closed */ }
          resolve({ status, sent: String(sent), received: String(received), opened, round_trips: JSON.stringify(rtts), elapsed: String(Date.now() - start) });
        };
        const timer = setTimeout(() => finish('timed_out'), 500);
        try {
          ws = new WebSocket(`wss://${location.host}/ws/echo`);
        } catch {
          finish('failed_before_open');
          return;
        }
        const send = () => { sent++; ws.send(String(performance.now())); };
        ws.onopen = () => { opened = String(Math.round(performance.now() - constructed)); send(); };
        ws.onmessage = (e) => {
          received++;
          const echoed = Number(e.data);
          if (Number.isFinite(echoed)) rtts.push(performance.now() - echoed);
          if (sent < ECHOES) send();
          else finish(rtts.length >= ECHOES ? 'complete' : 'incomplete');
        };
        ws.onerror = () => finish(opened === '' ? 'failed_before_open' : 'failed_after_open');
        ws.onclose = () => finish('closed');
      }),
      worker_fetch: async () => {
        const url = (k) => `/c/${sid}/${k}`;
        const [a, b] = await Promise.all([
          call('fetch', url('worker_fetch'), { cache: 'no-cache' }),
          call('fetch', url('worker_fetch_without_credentials'), { cache: 'no-store', credentials: 'omit' }),
        ]);
        facts.worker_fetch_rejected = a.outcome === 'rejected';
        return { with_credentials: a, without_credentials: b };
      },
      worker_navigator: async () => {
        const n = await call('navigator');
        facts.navigator = { hardwareConcurrency: n.hardwareConcurrency };
        return n;
      },
    };

    const values = {};
    const names = Object.keys(probes).sort();
    let done = 0;
    for (const name of names) {
      onStart(name, ++done, names.length);
      try {
        values[name] = await withTimeout(Promise.resolve().then(probes[name]));
      } catch (e) {
        values[name] = { failed: `${e.name}: ${e.message}` };
      }
    }

    worker.terminate();
    return { values, facts, image, shadowRoot: shadowRootReport() };
  }

  window.runProbes = runProbes;
})();
