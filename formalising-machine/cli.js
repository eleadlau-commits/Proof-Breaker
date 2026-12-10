#!/usr/bin/env node
// The formalising machine from the command line.
//
//   node cli.js check  <claim.json>          compile only: names, sorts, templates
//   node cli.js run    <claim.json> [--json] run everything and print the room as text (or JSON)
//   node cli.js lean   <claim.json> [out]    write the Lean 4 export
//   node cli.js lean-all <dir>               export every example and eval claim into <dir>, with manifest.json
//   node cli.js lean-status <dir> <results>  combine manifest.json with CI results (lines "Name ok|fail") and each
//                                            <Name>.axioms.txt into lean-status.json; exit 2 if any file is not counted
//   node cli.js lean-screen <file.lean>      exit 3 if the textual screen refuses the file (CI runs it before Lean)
//   node cli.js lean-axioms <file.lean> [out] a report file: "import <Name>", a marker with a random nonce,
//                                            and "#print axioms" for each declaration (CI: <Name>.axioms.lean,
//                                            run after <Name>.lean is compiled to <Name>.olean)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileClaim, runClaim } from './core/claim.js';
import { exportLean } from './core/lean.js';
import { sha256, escapeHatches, axiomReport, withAxiomReport, nonceOf, qualifiedTheorems } from './core/leanstatus.js';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const [cmd, file, extra] = process.argv.slice(2);
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

function examples() {
  const dir = path.join(here, 'examples');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json').sort().map((f) => path.join(dir, f));
}
function evalClaims() {
  const dir = path.join(here, 'eval', 'claims');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f)) : [];
}
const leanName = (f) => (f.includes(`${path.sep}eval${path.sep}`) ? 'Eval' : '') + path.basename(f, '.json').replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase());

function printRoom(claim, r) {
  const out = [];
  out.push(`${claim.text}`);
  out.push(claim.words.map((w, i) => `${i}:${w}`).join(' '));
  if (r.errors.length) out.push('Problems:', ...r.errors.map((e) => `  ${e.where}: ${e.text}`));
  for (const x of r.readings) {
    out.push(`Reading ${x.id} [${x.route}] ${x.anchored}`);
    out.push(`  coverage ${(x.coverage.value * 100).toFixed(0)}%${x.coverage.gaps.length ? `, unthreaded: ${x.coverage.gaps.map((i) => claim.words[i]).join(', ')}` : ''}`);
    out.push(`  holds: ${x.holds.open ? 'not settled (search cut short)' : x.holds.none ? 'never' : (x.holds.beyondBound ? '(only above the bound, an artefact of the cut-off) ' : '') + x.holds.description.text}`);
    out.push(`  fails: ${x.fails.open ? 'not settled (search cut short)' : x.fails.none ? 'never' : (x.fails.beyondBound ? '(only above the bound, an artefact of the cut-off) ' : '') + x.fails.description.text}`);
  }
  for (const c of r.choices) for (const s of c.splits) out.push(`Split ${s.a} / ${s.b}: ${s.scene ? s.scene.description.text + ' ' + JSON.stringify(s.scene.answers) : s.open ? 'not settled (search cut short)' : 'same within the bound'}`);
  if (r.question) out.push(r.question.scene ? `Next question (${r.question.kind}): ${r.question.scene.description?.text || ''}\n  ${r.question.why}` : `No scene to ask (${r.question.kind}): ${r.question.why}`);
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
  const manifest = {};
  const only = process.env.UFM_ONLY; // a comma-separated list of file names, for the tests
  for (const f of [...examples(), ...evalClaims()].filter((f) => !only || only.split(',').includes(path.basename(f, '.json')))) {
    const claim = load(f);
    const r = runClaim(claim);
    const name = leanName(f);
    const text = exportLean(claim, r, compileClaim(claim));
    fs.writeFileSync(path.join(file, `${name}.lean`), text);
    manifest[name] = { source: path.relative(here, f), sha256: await sha256(text), theorems: qualifiedTheorems(text) };
    console.log(`wrote ${name}.lean`);
  }
  fs.writeFileSync(path.join(file, 'manifest.json'), JSON.stringify(manifest, null, 2));
} else if (cmd === 'lean-status') {
  const manifest = load(path.join(file, 'manifest.json'));
  const results = Object.fromEntries(fs.readFileSync(extra, 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/)));
  const files = {};
  let rejectedAny = false;
  for (const [name, m] of Object.entries(manifest)) {
    // Lean accepts a file with "sorry" (a warning) or a new axiom, so "lean exits 0" is not "proved".
    // A file that contains any escape hatch is recorded as not checked, with the reason.
    const text = fs.existsSync(path.join(file, `${name}.lean`)) ? fs.readFileSync(path.join(file, `${name}.lean`), 'utf8') : '';
    const hatch = escapeHatches(text);
    // The decisive check: Lean's own "#print axioms" for every theorem (CI writes <name>.axioms.txt).
    // Lean's output for <name>.axioms.lean (the file plus the marked report lines) is <name>.axioms.txt.
    const axFile = path.join(file, `${name}.axioms.txt`); const varFile = path.join(file, `${name}.axioms.lean`);
    const ax = fs.existsSync(axFile) && fs.existsSync(varFile) ? axiomReport(text, fs.readFileSync(axFile, 'utf8'), nonceOf(fs.readFileSync(varFile, 'utf8'))) : null;
    // A file the screen refused before Lean ran it: never compiled, recorded with the reason.
    if (results[name] === 'screened') { files[name] = { ...m, ok: false, axioms: 'not run', rejected: `it contains ${hatch.join(', ') || 'a refused construct'}, so Lean was not run on it` }; rejectedAny = true; continue; }
    const why = results[name] !== 'ok' ? '' : [hatch.length ? `it contains ${hatch.join(', ')}` : '', ax && ax.bad.length ? `a theorem depends on more than the standard axioms (${ax.bad.join('; ')})` : '', !ax ? 'Lean gave no axiom report for it' : '', ax && ax.missing.length ? `Lean gave no axiom report for ${ax.missing.length} theorem(s)` : ''].filter(Boolean).join('; ');
    files[name] = { ...m, ok: results[name] === 'ok' && !why, axioms: ax ? (ax.ok ? 'standard only' : 'rejected') : 'not reported', ...(why ? { rejected: why } : {}) };
    if (why) rejectedAny = true;
  }
  const status = { toolchain: process.env.LEAN_TOOLCHAIN || 'unknown', commit: process.env.GITHUB_SHA || 'local', run: process.env.GITHUB_RUN_ID || 'local', files };
  process.stdout.write(JSON.stringify(status, null, 2) + '\n');
  if (rejectedAny) process.exitCode = 2; // CI fails when any file is not counted
} else if (cmd === 'lean-screen') {
  // Run before Lean compiles a file: exit 3 (and name what was found) if the textual screen refuses it.
  const hit = escapeHatches(fs.readFileSync(file, 'utf8'));
  if (hit.length) { console.log(`refused: ${hit.join(', ')}`); process.exitCode = 3; }
} else if (cmd === 'lean-axioms') {
  const variant = withAxiomReport(fs.readFileSync(file, 'utf8'), crypto.randomBytes(16).toString('hex'), path.basename(file, '.lean'));
  if (extra) fs.writeFileSync(extra, variant); else process.stdout.write(variant);
} else {
  console.log('usage: node cli.js check|run|lean|lean-all|lean-status|lean-screen|lean-axioms ...');
  process.exit(cmd ? 1 : 0);
}
