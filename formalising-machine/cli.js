#!/usr/bin/env node
// The formalising machine from the command line.
//
//   node cli.js check  <claim.json>          compile only: names, sorts, templates
//   node cli.js run    <claim.json> [--json] run everything and print the room as text (or JSON)
//   node cli.js lean   <claim.json> [out]    write the Lean 4 export
//   node cli.js lean-all <dir>               export every example into <dir>
//   node cli.js bench                         run the seeded-error benchmark on the examples

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileClaim, runClaim } from './core/claim.js';
import { exportLean } from './core/lean.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const [cmd, file, extra] = process.argv.slice(2);
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

function examples() {
  const dir = path.join(here, 'examples');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json').sort().map((f) => path.join(dir, f));
}

function printRoom(claim, r) {
  const out = [];
  out.push(`${claim.text}`);
  out.push(claim.words.map((w, i) => `${i}:${w}`).join(' '));
  if (r.errors.length) out.push('Problems:', ...r.errors.map((e) => `  ${e.where}: ${e.text}`));
  for (const x of r.readings) {
    out.push(`Reading ${x.id} [${x.route}] ${x.anchored}`);
    out.push(`  coverage ${(x.coverage.value * 100).toFixed(0)}%${x.coverage.gaps.length ? `, unthreaded: ${x.coverage.gaps.map((i) => claim.words[i]).join(', ')}` : ''}`);
    out.push(`  holds: ${x.holds.none ? 'never' : x.holds.description.text}`);
    out.push(`  fails: ${x.fails.none ? 'never' : x.fails.description.text}`);
  }
  for (const c of r.choices) for (const s of c.splits) out.push(`Split ${s.a} / ${s.b}: ${s.scene ? s.scene.description.text + ' ' + JSON.stringify(s.scene.answers) : 'same within the bound'}`);
  if (r.question) out.push(`Next question (${r.question.kind}): ${r.question.scene.description?.text || ''}\n  ${r.question.why}`);
  out.push('Trail:');
  for (const t of r.trail) out.push(`  [${t.mark}] ${t.title}${t.flagged ? '  ⚑ a stated reason contradicts a checked fact' : ''}`);
  return out.join('\n');
}

if (cmd === 'check') {
  const c = compileClaim(load(file));
  if (c.errors.length) { for (const e of c.errors) console.log(`${e.where}: ${e.text}`); process.exit(1); }
  console.log('ok');
} else if (cmd === 'run') {
  const claim = load(file);
  const r = runClaim(claim);
  console.log(extra === '--json' ? JSON.stringify(r, null, 2) : printRoom(claim, r));
  if (r.errors.length) process.exit(1);
} else if (cmd === 'lean') {
  const claim = load(file);
  const r = runClaim(claim);
  const text = exportLean(claim, r, compileClaim(claim));
  if (extra) fs.writeFileSync(extra, text); else process.stdout.write(text);
} else if (cmd === 'lean-all') {
  fs.mkdirSync(file, { recursive: true });
  for (const f of examples()) {
    const claim = load(f);
    const r = runClaim(claim);
    const name = path.basename(f, '.json').replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase());
    fs.writeFileSync(path.join(file, `${name}.lean`), exportLean(claim, r, compileClaim(claim)));
    console.log(`wrote ${name}.lean`);
  }
} else if (cmd === 'bench') {
  const { runBench } = await import('./core/bench.js');
  console.log(JSON.stringify(runBench(examples().map(load)), null, 2));
} else {
  console.log('usage: node cli.js check|run|lean|lean-all|bench ...');
  process.exit(cmd ? 1 : 0);
}
