#!/usr/bin/env node
// The formalising machine from the command line.
//
//   node cli.js check  <claim.json>          compile only: names, sorts, templates
//   node cli.js run    <claim.json> [--json] run everything and print the room as text (or JSON)
//   node cli.js lean   <claim.json> [out]    write the Lean 4 export
//   node cli.js lean-all <dir>               export every example and eval claim into <dir> (<Name>.lean, and
//                                            <Name>Proofs.lean when the claim has proofs), with manifest.json
//   node cli.js lean-status <dir> <results>  combine manifest.json with CI results (lines "Name ok|fail|screened")
//                                            and the kernel checker's output for each file (<Name>.check.txt, with
//                                            the nonce CI gave it in <Name>.nonce) into lean-status.json; exit 2 if
//                                            any file is not counted
//   node cli.js lean-screen <file.lean>      exit 3 if the textual screen refuses the file (CI runs it before Lean)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileClaim, runClaim } from './core/claim.js';
import { exportLean, exportProofs } from './core/lean.js';
import { sha256, escapeHatches, checkReport, qualifiedTheorems } from './core/leanstatus.js';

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
    // A module named like Lean's own (or ending in Proofs, the proofs files' suffix) could shadow one.
    if (/^(Lean|Init|Std|Lake)([A-Z.]|$)/.test(name) || name.endsWith('Proofs')) throw new Error(`refused module name ${name} (from ${f})`);
    const text = exportLean(claim, r, compileClaim(claim));
    fs.writeFileSync(path.join(file, `${name}.lean`), text);
    const sha = await sha256(text);
    manifest[name] = { source: path.relative(here, f), sha256: sha, theorems: qualifiedTheorems(text) };
    console.log(`wrote ${name}.lean`);
    const proofs = exportProofs(claim, name);
    if (proofs) {
      fs.writeFileSync(path.join(file, `${name}Proofs.lean`), proofs);
      manifest[`${name}Proofs`] = { source: path.relative(here, f), sha256: await sha256(proofs), theorems: qualifiedTheorems(proofs), proofsFor: name, exportSha: sha };
      console.log(`wrote ${name}Proofs.lean`);
    }
  }
  fs.writeFileSync(path.join(file, 'manifest.json'), JSON.stringify(manifest, null, 2));
} else if (cmd === 'lean-status') {
  const manifest = load(path.join(file, 'manifest.json'));
  const results = Object.fromEntries(fs.readFileSync(extra, 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/)));
  const files = {};
  let rejectedAny = false;
  // Exports first, so a proofs file can require that the export it imports was counted.
  const names = Object.keys(manifest).sort((a, b) => !!manifest[a].proofsFor - !!manifest[b].proofsFor);
  for (const name of names) {
    const m = manifest[name];
    // Lean accepts a file with "sorry" (a warning) or a new axiom, so "lean exits 0" is not "proved".
    const read = (ext) => (fs.existsSync(path.join(file, `${name}${ext}`)) ? fs.readFileSync(path.join(file, `${name}${ext}`), 'utf8') : null);
    const text = read('.lean') || '';
    const hatch = escapeHatches(text);
    // A file the screen refused before Lean ran it: never compiled, recorded with the reason.
    if (results[name] === 'screened') { files[name] = { ...m, ok: false, axioms: 'not run', rejected: `it contains ${hatch.join(', ') || 'a refused construct'}, so Lean was not run on it` }; rejectedAny = true; continue; }
    // The decisive check: tools/leancheck/Check.lean, which re-checks every constant of the compiled module
    // in Lean's kernel without running the module's code, and lists the axioms each depends on.
    const out = read('.check.txt'); const nonce = (read('.nonce') || '').trim();
    const ck = out !== null && nonce ? checkReport(text, out, nonce) : null;
    const dep = m.proofsFor ? files[m.proofsFor] : null;
    const why = results[name] !== 'ok' ? '' : [
      hatch.length ? `it contains ${hatch.join(', ')}` : '',
      ck && ck.refused ? `Lean's kernel refused it when the checker replayed it (${ck.refused})` : '',
      ck && ck.bad.length ? `a declaration depends on more than the standard axioms (${ck.bad.join('; ')})` : '',
      !ck ? 'the kernel checker gave no report for it' : '',
      ck && ck.missing.length ? `the checker's report is incomplete (${ck.missing.join('; ')})` : '',
      m.proofsFor && !(dep && dep.ok) ? `the export it imports (${m.proofsFor}) is not counted as checked` : '',
    ].filter(Boolean).join('; ');
    const ok = results[name] === 'ok' && !why;
    files[name] = { ...m, ok, axioms: ck && !ck.refused ? (ck.ok ? 'standard only' : 'rejected') : 'not reported', ...(m.proofsFor ? { proves: ok ? ck.proves : [] } : {}), ...(why ? { rejected: why } : {}) };
    if (why) rejectedAny = true;
  }
  const status = { toolchain: process.env.LEAN_TOOLCHAIN || 'unknown', commit: process.env.GITHUB_SHA || 'local', run: process.env.GITHUB_RUN_ID || 'local', files };
  process.stdout.write(JSON.stringify(status, null, 2) + '\n');
  if (rejectedAny) process.exitCode = 2; // CI fails when any file is not counted
} else if (cmd === 'lean-screen') {
  // Run before Lean compiles a file: exit 3 (and name what was found) if the textual screen refuses it.
  const hit = escapeHatches(fs.readFileSync(file, 'utf8'));
  if (hit.length) { console.log(`refused: ${hit.join(', ')}`); process.exitCode = 3; }
} else {
  console.log('usage: node cli.js check|run|lean|lean-all|lean-status|lean-screen ...');
  process.exit(cmd ? 1 : 0);
}
