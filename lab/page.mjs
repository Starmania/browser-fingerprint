// The result page: one file with no script. Every value comes from a visit, so all of it is escaped.
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const CSS = `
:root { color-scheme: light dark; --line: light-dark(#d5d9de, #3a4048); --soft: light-dark(#59616b, #a3abb5); --panel: light-dark(#f5f6f8, #1d2126); }
body { font: 15px/1.5 system-ui, sans-serif; margin: 2rem auto; padding: 0 1.25rem; max-width: 84rem; background: light-dark(#fff, #14171a); color: light-dark(#1a1d21, #e4e7eb); }
h1 { font-size: 1.6rem; } h2 { margin-top: 3rem; padding-top: 1rem; border-top: 2px solid var(--line); } h3 { margin: 2rem 0 .4rem; }
p { max-width: 48rem; } .soft { color: var(--soft); }
.scroll { overflow-x: auto; } table { border-collapse: collapse; width: 100%; }
th, td { text-align: left; vertical-align: top; padding: .5rem .8rem .5rem 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
thead th { font-size: .85rem; color: var(--soft); font-weight: 600; } tbody th { font-weight: 600; min-width: 14rem; }
thead th { overflow-wrap: normal; } td.click { min-width: 9rem; }
td.n { font-size: 1.25rem; font-variant-numeric: tabular-nums; }
ul { margin: 0; padding-left: 1.1rem; } code { font-size: .86em; }
details { font-weight: 400; } summary { cursor: pointer; color: var(--soft); font-size: .85rem; }
details table { background: var(--panel); font-size: .85rem; margin: .4rem 0; } details td, details th { padding: .3rem .6rem; min-width: 0; }
`;

const list = (items) => (items.length ? `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : '<span class="soft">none</span>');
const found = (x) => esc(x.text) + (x.plain ? ' <span class="soft">(also launched plainly)</span>' : '');
const vendor = (v) => (v === null ? '<span class="soft">not run</span>' : v.length ? list(v.map(found)) : '<span class="soft">nothing</span>');
const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

function details(c) {
  const parts = [];
  if (c.rows.length) parts.push(`<details><summary>${c.rows.length} differing field${c.rows.length === 1 ? '' : 's'}</summary>${table(['Field', 'Why', 'Launched plainly', 'This tool'],
    c.rows.map((r) => `<tr><td><code>${esc(r.id)}</code></td><td>${esc(r.why)}</td><td>${esc(r.a)}</td><td>${esc(r.b)}</td></tr>`))}</details>`);
  if (c.uncounted.length) parts.push(`<details><summary>${c.uncounted.length} changed but not counted: window, screen, GPU, fonts, locale</summary>${c.uncounted.map((id) => `<code>${esc(id)}</code>`).join(', ')}</details>`);
  parts.push(`<details><summary>What the page saw</summary>${table(['', ''], Object.entries(c.facts).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v === null ? 'unknown' : typeof v === 'string' ? v : JSON.stringify(v))}</td></tr>`))}</details>`);
  return parts.join('');
}

export function page(runs, { server, clickText }) {
  const vendors = [...new Set(runs.flatMap((r) => [...r.ranked, ...r.plain, ...r.unscored, ...r.incomparable].flatMap((c) => Object.keys(c.vendors))))];
  const name = (run, c) => (server ? `<a href="${esc(`${server}/runs/${run.name}/${c.name}`)}">${esc(c.name)}</a>` : esc(c.name));
  const head = (run, c, extra = '') => `<th scope="row">${name(run, c)}${extra}${c.notes.map((n) => `<p class="soft">${esc(n)}</p>`).join('')}${details(c)}</th>`;
  const columns = (c) => `<td>${list(c.tells.map(found))}</td>${vendors.map((v) => `<td>${vendor(c.vendors[v] ?? null)}</td>`).join('')}`;
  const section = (run) => {
    const out = [`<h2 id="${esc(run.name)}">${esc(run.name)}</h2>`];
    if (run.machine) out.push(`<p class="soft">${esc([run.machine, run.display, run.note].filter(Boolean).join('. '))}.</p>`);
    if (run.ranked.length) {
      out.push('<h3>Tools</h3>', table(['Fields that differ', 'Tool', 'Compared with', 'Tells beside them', ...vendors, 'Click'],
        run.ranked.map((c) => `<tr><td class="n">${c.differences}</td>${head(run, c)}<td>${esc(c.control)}<br><span class="soft">${esc(c.browser)}; ${c.compared} fields</span></td>${columns(c)}<td class="click">${esc(clickText(c))}</td></tr>`)));
    }
    const rest = [...run.incomparable.map((c) => [c, c.gap]), ...run.unscored.map((c) => [c, 'no plain launch of its browser in this run'])];
    if (rest.length) {
      out.push('<h3>Not scored</h3>', table(['Tool', 'Why', 'Tells', ...vendors, 'Click'],
        rest.map(([c, why]) => `<tr>${head(run, c)}<td>${esc(why)}</td>${columns(c)}<td class="click">${esc(clickText(c))}</td></tr>`)));
    }
    if (run.plain.length) {
      out.push('<h3>Browsers launched plainly</h3>', '<p class="soft">The controls, with no driver. What a vendor flags on a genuine one is that vendor\'s false positive.</p>',
        table(['Browser', 'Version', 'What the session shows by itself', ...vendors],
          run.plain.map((c) => `<tr>${head(run, c, c.build ? ` <span class="soft">${esc(c.build)}</span>` : '')}<td>${esc(c.browser)}${c.differences === null ? '' : `<br><span class="soft">${c.differences} fields differ from its headed launch</span>`}</td>${columns(c)}</tr>`)));
    }
    const failed = Object.entries(run.failed);
    if (failed.length) out.push('<h3>Sent nothing</h3>', table(['Client', 'Reason logged'], failed.map(([n, why]) => `<tr><th scope="row">${esc(n)}</th><td>${esc(why || 'none')}</td></tr>`)));
    return out.join('\n');
  };
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Automation lab results</title><style>${CSS}</style></head><body>
<h1>Automation tools against the browsers they drive</h1>
<p>Each tool is compared with a plain launch of the same browser in the same run. The number counts the fields that differ and that belong to the browser; window size, screen, fonts and timing are left out. Tells and vendor verdicts stand beside it and never change it.</p>
<p>Zero means these checks saw nothing, not that nothing can be seen. A tool marked <q>not tested (no click)</q> never clicked, so its click and what it does to find the box are unknown.</p>
<ul>${runs.map((r) => `<li><a href="#${esc(r.name)}">${esc(r.name)}</a></li>`).join('')}</ul>
${runs.map(section).join('\n')}
</body></html>
`;
}
