// Dedicated worker for the checks that must run off the main thread.

async function workerFetch(url, options) {
  try {
    const r = await fetch(url, options);
    return { outcome: 'resolved', status: r.status };
  } catch (e) {
    return { outcome: 'rejected', error: e.name };
  }
}

function clock() {
  const pairs = [];
  for (let i = 0; i < 64; i++) {
    const a = performance.now();
    let b = performance.now();
    while (b === a) b = performance.now();
    pairs.push(Math.round((b - a) * 1e4) / 1e4);
  }
  return { smallest_step_ms: Math.min(...pairs), steps: pairs.slice(0, 8) };
}

function workerNavigator() {
  const n = self.navigator;
  return {
    userAgent: n.userAgent, platform: n.platform, language: n.language, languages: n.languages,
    hardwareConcurrency: n.hardwareConcurrency, deviceMemory: n.deviceMemory ?? null,
    onLine: n.onLine, webdriver: n.webdriver ?? null,
    gpu: 'gpu' in n, storage: 'storage' in n, locks: 'locks' in n,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

self.onmessage = async ({ data: { id, op, args = [] } }) => {
  const ops = { fetch: workerFetch, clock, navigator: workerNavigator };
  try {
    self.postMessage({ id, value: await ops[op](...args) });
  } catch (e) {
    self.postMessage({ id, error: String(e) });
  }
};
