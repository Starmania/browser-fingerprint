// What each vendor replica (vendors/) concludes from a session, in words. A list is empty when the vendor
// saw nothing, and null when it did not run (a server started without -checks).

// Sessions saved before 2026-12-19 keep a vendor's output beside "vendors", not in it.
const output = (session, name) => {
  const c = session.client ?? {};
  const v = c.vendors?.[name] ?? c[name];
  return v && typeof v === 'object' ? v : null;
};

function epsilon(e, session) {
  const out = [];
  const a = e.automation ?? {}, i = e.integrity ?? {}, c = e.chrome ?? {};
  if (a.cdp_formatted_stack) out.push('DevTools protocol attached');
  if (a.prepare_stack_trace_preset) out.push('Error.prepareStackTrace preset');
  if (a.globals?.length) out.push(`${a.globals.length} automation globals (${a.globals[0]})`);
  for (const [k, label] of [['injected_markers', 'injected scripts in'], ['symbol_keys', 'tool symbols'], ['native_stashes', 'objects stashing natives']]) {
    if (a[k]?.length) out.push(`${label} ${a[k].slice(0, 3).join(', ')}`);
  }
  if (i.to_string_native === false) out.push('Function.prototype.toString replaced');
  if (i.patched?.length) out.push(`${i.patched.length} watched functions replaced (${i.patched[0]})`);
  if (i.worker_native === false) out.push('Worker replaced');
  for (const [k, v] of Object.entries(i.pollution ?? {})) if (v?.length) out.push(`additions to ${k}: ${v.slice(0, 3).join(', ')}`);
  // The site asks this of clients that claim Chrome; Firefox's own marks are no finding.
  const marks = /Chrome\//.test(session.user_agent ?? '') ? e.engine?.marks : null;
  if (marks && String(marks) !== 'v8') out.push(`engine marks ${marks.join(', ') || 'none'}`);
  if (c.no_google_voices) out.push("Google Chrome without Google's voices");
  if (c.focus_mismatch) out.push('visible but not focused');
  if (c.frame_in_bar_range) out.push(`${c.frame[1]} px above the page (an infobar)`);
  if (c.no_h264_on_desktop_os) out.push('no H.264 on Windows or macOS');
  const wrong = Object.entries(e.consistency ?? {}).filter(([, v]) => !v.ok).map(([k]) => k);
  if (wrong.length) out.push(`wrong results: ${wrong.join(', ')}`);
  return out;
}

function botrefund(b) {
  const v = b.votes ?? {};
  const why = (v.tamper ?? []).join('; ');
  if (v.direct_automation) return [`BOT: ${why}`];
  // Its verdict needs a tamper axis of 60.
  return v.tamper_axis >= 60 ? [`tamper axis ${v.tamper_axis}: ${why}`] : [];
}

// Its own page turns red above an average score of 0.4.
const brotector = (b) => (b.avg_score > 0.4 ? [`score ${b.avg_score}: ${(b.names ?? []).join('; ')}`] : []);

export const VENDORS = { 'epsilonscan.to': ['epsilon', epsilon], BotRefund: ['botrefund', botrefund], Brotector: ['brotector', brotector] };

export function verdicts(session) {
  return Object.fromEntries(Object.entries(VENDORS).map(([label, [name, read]]) => {
    const o = output(session, name);
    return [label, o && read(o, session)];
  }));
}
