#!/usr/bin/env node
// Checks web/fields.js against repeat captures: groups captures by the noise relation, compares every
// pair of a group, and reports what varied.
//
//   stability.mjs [--json] [FILE or DIRECTORY ...]     without arguments, FP_DATASET's captures (or those
//                                                      of testdata/dataset) and e2e/fixtures
//
// Everything given must be a genuine browser started without a driver. In a directory of
// <client>-session.json files, only the clients in PLAIN are read; its subdirectories are too.
//
//   contradictions  highlighted between two captures of one browser and version: the table is wrong
//   unclassified    fields with no line in the table
//   varying         the other fields that varied, with their line's scope and reason
//
// Exits with 1 on a contradiction or an unclassified field.
import { readdirSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { brief, isMain, load, readJson } from './compare.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EVIDENCE = [join(process.env.FP_DATASET ?? join(ROOT, 'testdata', 'dataset'), 'captures'), join(ROOT, 'e2e', 'fixtures')];

// The matrix's browsers started as a person would. Its chromium and cft are left out: unbranded
// builds apply Chromium's field-trial test configuration, which adds a TLS extension.
const PLAIN = new Set(['chrome', 'chrome-beta', 'edge', 'brave', 'opera', 'vivaldi', 'firefox', 'firefox-deb', 'firefox-distro', 'android-chrome159', 'android-firefox']);

export function filesIn(path) {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return filesIn(join(path, e.name));
    if (e.name.endsWith('-session.json')) return PLAIN.has(e.name.slice(0, -'-session.json'.length)) ? [join(path, e.name)] : [];
    return e.name.endsWith('.json') && basename(path) === 'captures' ? [join(path, e.name)] : [];
  }).sort();
}

export function stability(captures) {
  const { fpCompare, fpFields } = load();
  const groups = [];
  for (const c of captures) {
    const group = groups.find((g) => fpCompare.relate(g[0].meta, c.meta).kind === 'noise');
    if (group) group.push(c); else groups.push([c]);
  }
  const contradictions = new Map(), varying = new Map(), unclassified = new Set();
  let pairs = 0;
  const note = (map, row, a, b) => {
    if (!map.has(row.id)) map.set(row.id, { id: row.id, status: new Set(), why: row.why, pairs: 0, example: { a: row.a, b: row.b, from: [a.name, b.name] } });
    const x = map.get(row.id);
    x.pairs++;
    x.status.add(row.status);
  };
  for (const g of groups) {
    // A capture against itself, so that a group of one still shows its unclassified fields.
    for (let i = 0; i < g.length; i++) for (let j = i; j < g.length; j++) {
      const { rows } = fpCompare.compare(g[i], g[j], { force: true });
      if (i !== j) pairs++;
      for (const r of rows) {
        // Request kinds have no line: web/compare.js judges their headers.
        const listed = r.layer !== 'headers' || r.id.startsWith('headers.identity.');
        if (listed && r.status !== 'skipped' && !fpFields.find(r.id.split('.'))) unclassified.add(r.id);
        if (i === j || r.status === 'same' || r.status === 'skipped' || r.layer === 'tcp') continue;
        note(r.status === 'differs' ? contradictions : varying, r, g[i], g[j]);
      }
    }
  }
  const list = (map) => [...map.values()].map((x) => ({ ...x, status: [...x.status] }));
  return {
    groups: groups.map((g) => ({ browser: g[0].meta.browser.name, major: g[0].meta.browser.version?.split('.')[0] ?? null, os: g[0].meta.os.name, form: g[0].meta.form, captures: g.map((c) => c.name) })),
    pairs, contradictions: list(contradictions), unclassified: [...unclassified].sort(), varying: list(varying),
  };
}

export function read(paths) {
  const { fpCompare } = load();
  const all = paths.flatMap(filesIn).map((path) => {
    const x = readJson(path);
    const client = basename(path).replace(/(-session)?\.json$/, '');
    const name = join(basename(dirname(path)), client);
    if (x.meta && x.session) return { ...x, name };
    const meta = fpCompare.describe(x);
    // Vivaldi's client hints say Google Chrome; the matrix knows what it launched.
    if (client === 'vivaldi') meta.browser.name = client;
    return { meta, session: x, name, raw: true };
  });
  // A session imported into the dataset is evidence once, wherever its run's directory is now.
  const imported = new Set(all.map((c) => c.meta.source?.split(' ')[0].split('/').slice(-2).join('/')));
  return all.filter((c) => !c.raw || !imported.has(`${c.name}-session.json`));
}

function main() {
  const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' } } });
  const r = stability(read(positionals.length ? positionals : EVIDENCE));
  if (r.contradictions.length || r.unclassified.length) process.exitCode = 1;
  if (opt.json) return void console.log(JSON.stringify(r, null, 2));
  for (const g of r.groups) console.log(`${g.browser} ${g.major}, ${g.os}, ${g.form}: ${g.captures.length > 1 ? g.captures.join(', ') : `${g.captures[0]} only, so no evidence`}`);
  const show = (title, rows) => {
    console.log(`\n${title}: ${rows.length || 'none'}`);
    for (const x of rows) console.log(`  ${x.id} [${x.status}] in ${x.pairs} of ${r.pairs} pairs${x.why ? `: ${brief(x.why, 200)}` : ''}\n    ${x.example.from[0]}: ${brief(x.example.a, 100)}\n    ${x.example.from[1]}: ${brief(x.example.b, 100)}`);
  };
  show('Contradictions', r.contradictions);
  console.log(`\nUnclassified: ${r.unclassified.join(', ') || 'none'}`);
  show('Varying', r.varying);
}

if (isMain(import.meta.url)) {
  try { main(); } catch (e) {
    console.error(`stability.mjs: ${e.message}`);
    process.exitCode = 2;
  }
}
