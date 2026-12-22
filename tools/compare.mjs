#!/usr/bin/env node
// Compares saved sessions or captures with web/compare.js, under node or bun.
//
//   compare.mjs A.json B.json [--all] [--force] [--json]   what differs, and why
//   compare.mjs A.json [--index INDEX.json]                the same against its reference in a dataset, by
//                                                          default FP_DATASET's
//   compare.mjs --describe A.json ...                      what each session shows by itself
//   compare.mjs --check A.json ...                         what each session contradicts by itself
//
// --all lists every row that isn't the same, --force compares what isn't comparable. --check exits
// with 1 when it finds something.
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// The web scripts are classic ones that hang their API on self.
export function load() {
  const self = {};
  for (const f of ['headers', 'fields', 'compare']) new Function('self', readFileSync(join(ROOT, 'web', `${f}.js`), 'utf8'))(self);
  return self;
}

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

export const isMain = (url) => !!process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(url);

export const brief = (v, max = 160) => {
  const text = v === undefined ? '(not measured)' : typeof v === 'string' ? v : JSON.stringify(v);
  return text.length > max ? `${text.slice(0, max)}… (${text.length} characters)` : text;
};

export function nameOf(meta) {
  const { browser, engine, os, form } = meta;
  const inside = engine.name && engine.version !== browser.version ? ` (${engine.name} ${engine.version ?? '?'})` : '';
  return `${browser.name ?? 'unknown browser'} ${browser.version ?? '?'}${inside}, ${os.name ?? 'unknown system'}${os.version ? ` ${os.version}` : ''}, ${form ?? '?'}`;
}

function print(r, metaA, metaB, all) {
  console.log(`a: ${nameOf(metaA)}\nb: ${nameOf(metaB)}\nrelation: ${r.kind}`);
  for (const x of r.reasons) console.log(`  not comparable: ${x}`);
  for (const x of r.caveats) console.log(`  caveat: ${x}`);
  if (!r.rows.length) return;
  console.log(Object.entries(r.counts).map(([k, n]) => `${n} ${k}`).join(', '));
  const shown = r.rows.filter((x) => x.status === 'differs' || (all && x.status !== 'same'));
  for (const x of shown) {
    console.log(`\n${x.status}  ${x.id}${x.why ? `\n  ${brief(x.why, 400)}` : ''}\n  a ${brief(x.a)}\n  b ${brief(x.b)}`);
  }
}

function main() {
  const { values: opt, positionals: files } = parseArgs({
    allowPositionals: true,
    options: {
      all: { type: 'boolean' }, force: { type: 'boolean' }, json: { type: 'boolean' },
      describe: { type: 'boolean' }, check: { type: 'boolean' },
      index: { type: 'string', default: join(process.env.FP_DATASET ?? join(ROOT, 'testdata', 'dataset'), 'index.json') },
    },
  });
  const { fpCompare } = load();
  const open = (path) => {
    const x = readJson(path);
    return x.meta && x.session ? x : { meta: fpCompare.describe(x), session: x };
  };
  if (opt.describe || opt.check) {
    if (!files.length) throw new Error('give at least one file');
    for (const f of files) {
      const { meta, session } = open(f);
      const found = opt.describe ? meta : fpCompare.selfCheck(session);
      if (opt.check && found.length) process.exitCode = 1;
      if (opt.json || opt.describe) console.log(JSON.stringify(files.length > 1 ? { file: f, found } : found, null, 2));
      else {
        console.log(`${f}: ${found.length ? '' : 'nothing'}`);
        for (const x of found) console.log(`  ${x.id}: ${x.what}\n    ${brief(x.values, 400)}`);
      }
    }
    return;
  }
  if (files.length < 1 || files.length > 2) throw new Error('give one or two files; the head of this script lists the uses');
  const a = open(files[0]);
  let b;
  if (files.length === 2) b = open(files[1]);
  else {
    const found = fpCompare.pick(a.meta, readJson(opt.index));
    if (!found) {
      console.log(opt.json ? 'null' : `a: ${nameOf(a.meta)}\nno reference for it in ${opt.index}`);
      return;
    }
    if (!opt.json) console.log(`reference: ${found.entry.id}`);
    b = open(join(dirname(opt.index), 'captures', `${found.entry.id}.json`));
  }
  const r = fpCompare.compare(a, b, { force: opt.force });
  if (opt.json) console.log(JSON.stringify(r, null, 2));
  else print(r, a.meta, b.meta, opt.all);
}

if (isMain(import.meta.url)) {
  try { main(); } catch (e) {
    console.error(`compare.mjs: ${e.message}`);
    process.exitCode = 2;
  }
}
