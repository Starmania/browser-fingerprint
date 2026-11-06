// Dedicated worker for the checks that must run off the main thread.

// A small WebAssembly module with four timing kernels. These are this site's own kernels; they
// answer the same question as cfsolve's benchmark_worker (how fast is this device at arithmetic?)
// but Cloudflare's module is not reused, so absolute numbers are not directly comparable.
function kernelModule() {
  const LOOP = (step) => [0x02, 0x40, 0x03, 0x40, 0x20, 0, 0x45, 0x0d, 1, ...step, 0x20, 0, 0x41, 1, 0x6b, 0x21, 0, 0x0c, 0, 0x0b, 0x0b];
  const f64 = (v) => [0x44, ...new Uint8Array(new Float64Array([v]).buffer)];
  const X = 1, F = 2; // local indices
  const bodies = [
    // xorshift
    [[0x41, 1, 0x21, X], LOOP([0x20, X, 0x20, X, 0x41, 13, 0x74, 0x73, 0x21, X, 0x20, X, 0x20, X, 0x41, 17, 0x76, 0x73, 0x21, X]), [0x20, X]],
    // integer multiply and add
    [[0x41, 1, 0x21, X], LOOP([0x20, X, 0x41, 31, 0x6c, 0x20, 0, 0x6a, 0x21, X]), [0x20, X]],
    // float multiply and add
    [[...f64(1), 0x21, F], LOOP([0x20, F, ...f64(0.5), 0xa2, ...f64(1.5), 0xa0, 0x21, F]), [0x20, F, 0xaa]],
    // float square root and divide
    [[...f64(1), 0x21, F], LOOP([0x20, F, ...f64(2), 0xa0, 0x9f, ...f64(1.1), 0xa3, 0x21, F]), [0x20, F, 0xaa]],
  ];
  const leb = (n) => { const o = []; do { let b = n & 0x7f; n >>>= 7; if (n) b |= 0x80; o.push(b); } while (n); return o; };
  const section = (id, bytes) => [id, ...leb(bytes.length), ...bytes];
  const code = bodies.map((parts) => {
    const body = [2, 1, 0x7f, 1, 0x7c, ...parts.flat(), 0x0b]; // locals: one i32, one f64
    return [...leb(body.length), ...body];
  });
  const name = (s) => [s.length, ...new TextEncoder().encode(s)];
  return new Uint8Array([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...section(1, [1, 0x60, 1, 0x7f, 1, 0x7f]),
    ...section(3, [4, 0, 0, 0, 0]),
    ...section(7, [4, ...[0, 1, 2, 3].flatMap((i) => [...name('k' + i), 0, i])]),
    ...section(10, [4, ...code.flat()]),
  ]);
}

async function benchmark() {
  const bytes = kernelModule();
  const compile_ms = [];
  let instance;
  for (let i = 0; i < 6; i++) {
    const t = performance.now();
    ({ instance } = await WebAssembly.instantiate(bytes));
    compile_ms.push(performance.now() - t);
  }
  const iterations = [2000000, 1000000, 2000000, 500000];
  const kernel_ms_per_million = iterations.map(() => []);
  for (let round = 0; round < 18; round++) {
    iterations.forEach((n, k) => {
      instance.exports['k' + k](1000); // warm up
      const t = performance.now();
      instance.exports['k' + k](n);
      kernel_ms_per_million[k].push(Math.round((performance.now() - t) * 1e9 / n) / 1000);
    });
  }
  return { compile_ms, kernel_ms_per_million };
}

// Same definition as cfsolve's proof_worker: SHA-256 digests awaited one at a time for a fixed
// budget. digest_us is the budget divided by the number of digests.
async function proof(budget, createdAt) {
  const startup = performance.timeOrigin + performance.now() - createdAt;
  const began = performance.now();
  const encoder = new TextEncoder();
  let hashes = 0;
  while (performance.now() - began < budget) {
    await crypto.subtle.digest('SHA-256', encoder.encode('n' + hashes));
    hashes++;
  }
  return { startup_ms: startup, digest_us: (performance.now() - began) * 1000 / Math.max(hashes, 1) };
}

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
  const ops = { benchmark, proof, fetch: workerFetch, clock, navigator: workerNavigator };
  try {
    self.postMessage({ id, value: await ops[op](...args) });
  } catch (e) {
    self.postMessage({ id, error: String(e) });
  }
};
