// Starts Brotector (brotector.js beside this file, unchanged from upstream) in the widget frame, and
// reads its detections in its own "copy as JSON" form. It patches Function.prototype.apply, click,
// querySelector, CanvasRenderingContext2D.arc and Error.prototype.name, so it starts only once the
// frame's own checks are done (-checks, web/frame.js), and it watches from then on: while a driver looks for
// the checkbox and clicks it. crash=false: this site only detects, so Brotector's popup crash and
// its throw on Selenium's injected scripts stay off; both still log their detection.
(() => {
  let started = null;
  let at = null;
  // Loads brotector.js and waits for its first round of tests (init_done), at most 3 s.
  const start = () => {
    if (started) return started;
    started = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = '/checks/brotector/brotector.js';
      s.onload = async () => {
        at = performance.now();
        try {
          self.brotector = new Brotector(() => {}, 50, false);
          await Promise.race([self.brotector.init_done, new Promise((r) => setTimeout(r, 3000))]);
        } catch { /* reported by read */ }
        resolve();
      };
      s.onerror = () => resolve();
      document.head.append(s);
    });
    return started;
  };
  // Its detections as its page's "copy as JSON" gives them, plus the average score its page shows.
  const read = () => {
    const b = self.brotector;
    if (!b) return { error: started ? 'did not start' : 'not started' };
    let detections;
    try { detections = JSON.parse(JSON.stringify(b.detections)); } catch (e) { detections = `not serialisable: ${e.name}`; }
    const scores = Array.isArray(detections) ? detections.map((d) => d.score) : [];
    return {
      detections,
      names: Array.isArray(detections) ? [...new Set(detections.map((d) => `${d.detection}${d.type ? ` (${d.type})` : ''}`))] : [],
      avg_score: scores.length ? Math.round((scores.reduce((a, c) => a + c, 0) / scores.length) * 100) / 100 : 0,
      devtools_open: b.devtools_open,
      started_ms: Math.round(at),
      ms_watching: Math.round(performance.now() - at),
    };
  };
  (self.fpChecks ??= {}).brotector = { start, read };
})();
