// Which engine runs this page, from what the engine itself does rather than what the user agent
// says, and which engine the user agent claims. Checks written for one engine ask this first, so a
// browser that lies about its user agent is measured as what it is, and the lie is a finding.
(() => {
  const has = (o, k) => { try { return o != null && k in o; } catch { return false; } };

  function marks() {
    const out = [];
    try {
      const e = new Error('x');
      if (typeof e.stack === 'string' && e.stack.includes('    at ')) out.push('v8:stack');
      if (has(e, 'lineNumber') && has(e, 'columnNumber')) out.push('gecko:error_line_number');
      if (has(e, 'line') && has(e, 'column')) out.push('webkit:error_line');
    } catch { /* no Error */ }
    // V8 has its own wording for this error.
    try { String.fromCodePoint(-1); } catch (e) { if (e.message === 'Invalid code point -1') out.push('v8:message'); }
    try { if (CSS.supports('-moz-appearance', 'none')) out.push('gecko:moz_appearance'); } catch { /* no CSS */ }
    if (typeof self.mozInnerScreenX === 'number') out.push('gecko:moz_inner_screen');
    if (has(self, 'GestureEvent')) out.push('webkit:gesture_event');
    return out;
  }

  // The engine the user agent names. Every browser on iOS uses WebKit, whatever it calls itself.
  function claimed(ua) {
    if (/iPhone|iPad|iPod/.test(ua) || /CriOS|FxiOS|EdgiOS/.test(ua)) return 'webkit';
    if (/Firefox\//.test(ua)) return 'gecko';
    if (/Chrome\/|Chromium\//.test(ua)) return 'chromium';
    if (/AppleWebKit\//.test(ua) && /Safari\//.test(ua)) return 'webkit';
    return 'unknown';
  }

  let cached = null;
  self.fpEngine = () => {
    if (cached) return cached;
    const m = marks();
    const families = new Set(m.map((x) => x.split(':')[0]));
    // Only one family's marks: that engine. None, or several, is itself worth looking at.
    const engine = families.size !== 1 ? 'unknown' : { v8: 'chromium', gecko: 'gecko', webkit: 'webkit' }[[...families][0]];
    const claim = claimed(navigator.userAgent);
    cached = { engine, claimed: claim, agrees: engine === claim, marks: m };
    return cached;
  };
})();
