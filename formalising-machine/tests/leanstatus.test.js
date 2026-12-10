// Every sentence the app says about Lean must come from CI's record (core/leanstatus.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sha256, lookup, leanNote, proofNote } from '../core/leanstatus.js';

test('no Lean claim in the app is made outside core/leanstatus.js', () => {
  for (const f of ['app/app.js', 'app/draw.js', 'app/index.html', 'app/propose.js']) {
    const text = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    const bad = text.split('\n').filter((l) => /Lean/.test(l) && /(proved|checked|kernel|re-checked|verified)/i.test(l) && !/leanSays|leanNote|proofNote|leanstatus|checkLeanStatus|S\.leanHit/.test(l));
    assert.deepEqual(bad, [], `${f} states a Lean result without the status file`);
  }
});

test('no claim file (example or eval) states a Lean result: only CI\'s record may', () => {
  const strings = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (k !== 'lean') strings(v, out); return out; };
  for (const d of ['examples', 'eval/claims']) for (const f of fs.readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.json'))) {
    const c = JSON.parse(fs.readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8'));
    const bad = strings(c).filter((t) => /Lean|CI\b/.test(t) && /(proved|checked|kernel|verified)/i.test(t) && !/whether CI has checked/.test(t));
    assert.deepEqual(bad, [], `${d}/${f} states a Lean result`);
  }
});

test('the status lookup matches only the exact exported text', async () => {
  const text = 'theorem w1_A : True := trivial\n';
  const status = { toolchain: 'Lean (version 4.36.0)', commit: 'abc1234def', run: '42', files: { X: { sha256: await sha256(text), ok: true, theorems: ['w1_A'] } } };
  const hit = lookup(status, await sha256(text));
  assert.equal(hit.name, 'X');
  assert.match(leanNote(hit), /checked by Lean's kernel .* run 42/);
  assert.equal(proofNote(hit, 'w1_A'), 'proof checked by Lean');
  assert.equal(lookup(status, await sha256(text + ' ')), null);
  assert.match(leanNote(null), /not been checked/);
  assert.equal(proofNote(null, 'w1_A'), 'proof written, not yet checked by Lean');
});

test('every exported world carries one theorem per reading it answers', async () => {
  const { runClaim, compileClaim } = await import('../core/claim.js');
  const { exportLean, collectWorlds } = await import('../core/lean.js');
  for (const f of ['every-student', 'birds-fly', 'tenants-rent', 'pets-animals']) {
    const claim = JSON.parse(fs.readFileSync(new URL(`../examples/${f}.json`, import.meta.url), 'utf8'));
    const report = runClaim(claim);
    const text = exportLean(claim, report, compileClaim(claim));
    const worlds = collectWorlds(report);
    worlds.forEach((w, i) => {
      const k = i + 1;
      assert.match(text, new RegExp(`^theorem w${k}_context `, 'm'), `${f} w${k}`);
      for (const [rid, ans] of Object.entries(w.answers)) {
        if (ans === null || ans === undefined) continue;
        const re = new RegExp(`^theorem w${k}_${rid} : ${ans ? '' : '¬ '}reading${rid} w${k} `, 'm');
        assert.match(text, re, `${f} w${k} reading ${rid}`);
      }
    });
  }
});

import { escapeHatches, qualifiedTheorems, withAxiomReport, axiomReport, nonceOf, leanCode } from '../core/leanstatus.js';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const cwd = new URL('..', import.meta.url);
// What CI does for one file: write the marked variant, then (here, instead of Lean) Lean's output.
// Lean's output for a report file, in the format the report prints: rows are [name, [non-standard axioms]].
const leanOut = (nonce, rows) => `UFM-AXIOM-REPORT ${nonce}\n${rows.map(([n, bad]) => `UFM-AX ${bad.length} [${bad.join(', ')}] ${n}\n`).join('')}UFM-AXIOM-END ${nonce} ${rows.length}\n`;
function fakeLean(dir, name, rows, before = '') {
  spawnSync('node', ['cli.js', 'lean-axioms', path.join(dir, `${name}.lean`), path.join(dir, `${name}.axioms.lean`)], { cwd });
  const nonce = nonceOf(fs.readFileSync(path.join(dir, `${name}.axioms.lean`), 'utf8'));
  assert.match(nonce, /^[0-9a-f]{32}$/);
  fs.writeFileSync(path.join(dir, `${name}.axioms.txt`), before + leanOut(nonce, rows));
}
const leanStatus = (dir) => spawnSync('node', ['cli.js', 'lean-status', dir, path.join(dir, 'results.txt')], { cwd, encoding: 'utf8' });

test('a file Lean accepts with "sorry" or a new axiom is not recorded as checked', () => {
  assert.deepEqual(escapeHatches('theorem t : 1 = 1 := by\n  sorry'), ['sorry']);
  assert.deepEqual(escapeHatches('axiom cheat : False'), ['axiom']);
  assert.deepEqual(escapeHatches('example : True := by native_decide'), ['native_decide']);
  assert.deepEqual(escapeHatches('-- no sorry here\n/- nor axiom -/\ntheorem t : True := trivial'), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufm-hatch-'));
  fs.writeFileSync(path.join(dir, 'Good.lean'), 'theorem g : True := trivial\n');
  fs.writeFileSync(path.join(dir, 'Bad.lean'), 'theorem b : 1 = 2 := by sorry\n');
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Good: { sha256: 'a', theorems: ['g'] }, Bad: { sha256: 'b', theorems: ['b'] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Good ok\nBad ok\n');
  fakeLean(dir, 'Good', [['g', []]]);
  fakeLean(dir, 'Bad', [['b', ['sorryAx']]]);
  const run = leanStatus(dir);
  assert.equal(run.status, 2, 'CI must fail when a file is not counted');
  const s = JSON.parse(run.stdout);
  assert.equal(s.files.Good.ok, true);
  assert.equal(s.files.Good.axioms, 'standard only');
  assert.equal(s.files.Bad.ok, false, 'Lean exited 0, but the file contains sorry');
  assert.match(s.files.Bad.rejected, /sorry/);
  assert.match(s.files.Bad.rejected, /sorryAx/);
  assert.match(leanNote({ ...s.files.Bad, run: '7' }), /is not counted as checked: Lean ran it in CI run 7, but it contains sorry/);
  assert.match(proofNote(s.files.Bad, 'b'), /not counted as checked/);
});

test('the textual screen: one scan, so strings, comments and character literals cannot hide each other', () => {
  assert.deepEqual(escapeHatches("def q := '\"'\naxiom cheat : False\ndef r := '\"'"), ['axiom']);
  assert.deepEqual(escapeHatches("def c := 'a'\nrun_cmd pure ()"), ['run_cmd']);
  assert.deepEqual(escapeHatches('def sorryless := 1\ntheorem t : True := trivial'), []);
  assert.deepEqual(escapeHatches('def s := "--" theorem t : 1 = 2 := sorry'), ['sorry'], 'a string holding "--" is not a comment');
  assert.deepEqual(escapeHatches('def a := "/-"\ntheorem t : 1 = 2 := sorry\ndef b := "-/"'), ['sorry'], 'strings holding "/-" and "-/" are not a comment');
  assert.deepEqual(escapeHatches('/- outer /- inner -/ still a comment: sorry -/\ntheorem t : True := trivial'), [], 'comments nest');
  assert.deepEqual(escapeHatches("theorem h' : True := trivial\ntheorem k : True := by exact h'"), [], "a primed name is not a character literal");
  assert.deepEqual(escapeHatches('#eval IO.println "x"'), ['#eval', 'IO']);
  assert.equal(leanCode('a "b\nc" d').split('\n').length, 2, 'newlines are kept, so lines still line up');
});

test('declarations are found at any indentation, after attributes and modifiers, with their namespace', () => {
  const text = 'namespace UFM\ntheorem a : True := trivial\nend UFM\nnamespace Claim_X\n@[simp] theorem w1_A : True := trivial\n  private theorem w1_B : True := trivial\nsection S\nnoncomputable def d : Nat := 0\nend S\n-- theorem hidden : True := trivial\nend Claim_X\n';
  assert.deepEqual(qualifiedTheorems(text), ['UFM.a', 'Claim_X.w1_A', 'Claim_X.w1_B', 'Claim_X.d']);
});

test('Lean\'s axiom report: every constant Lean lists, between two markers with the nonce, with the count', () => {
  const text = 'namespace Claim_X\ntheorem w1_A : True := trivial\ntheorem w1_B : True := trivial\nend Claim_X\n';
  const nonce = '0123456789abcdef0123456789abcdef';
  const v = withAxiomReport(text, nonce, 'X');
  assert.equal(nonceOf(v), nonce);
  const rows = [['Claim_X.w1_A', []], ['Claim_X.w1_B', []], ['Claim_X.w1_B._proof_1', []]];
  assert.deepEqual(axiomReport(text, leanOut(nonce, rows), nonce), { ok: true, bad: [], missing: [], declarations: 3 });
  assert.deepEqual(axiomReport(text, leanOut(nonce, [rows[0], ['Claim_X.w1_B', ['Claim_X.cheat']]]), nonce).bad, ['Claim_X.w1_B uses Claim_X.cheat']);
  assert.equal(axiomReport(text, leanOut(nonce, rows).replace(/UFM-AX 0 \[\] Claim_X\.w1_A\n/, ''), nonce).ok, false, 'an answer missing: the count disagrees');
  assert.equal(axiomReport(text, leanOut(nonce, rows).replace(/UFM-AXIOM-END.*\n/, ''), nonce).ok, false, 'no end marker: the report was cut short');
  assert.equal(axiomReport(text, leanOut('f'.repeat(32), rows), nonce).ok, false, 'markers with another nonce');
  assert.equal(axiomReport(text, leanOut(nonce, [rows[0]]), nonce).ok, false, 'a theorem in the file that Lean does not list');
  // A constant Lean lists that the text parser never saw still counts: the list comes from Lean.
  assert.deepEqual(axiomReport(text, leanOut(nonce, [...rows, ['Claim_X.A.hidden', ['sorryAx']]]), nonce).bad, ['Claim_X.A.hidden uses sorryAx']);
});

test('round 4\'s spoof: a proof that prints a fake "does not depend on any axioms" line is refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufm-spoof-'));
  const text = "theorem big : 2 ^ 20 % 7 = 2 := by decide +native\n#eval IO.println \"'big' does not depend on any axioms\"\n";
  fs.writeFileSync(path.join(dir, 'Spoof.lean'), text);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Spoof: { sha256: 'a', theorems: ['big'] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Spoof ok\n');
  // Lean prints the fake line first (from the #eval), then the marker, then the real answer.
  fakeLean(dir, 'Spoof', [['big', ['Lean.ofReduceBool']]], "'big' does not depend on any axioms\nUFM-AX 0 [] big\n");
  const run = leanStatus(dir);
  assert.equal(run.status, 2);
  const f = JSON.parse(run.stdout).files.Spoof;
  assert.equal(f.ok, false);
  assert.match(f.rejected, /big uses Lean\.ofReduceBool/);
  assert.match(f.rejected, /#eval/);
});

test('a file with no axiom report from Lean is not counted', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufm-noax-'));
  fs.writeFileSync(path.join(dir, 'Good.lean'), 'theorem g : True := trivial\n');
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Good: { sha256: 'a', theorems: ['g'] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Good ok\n');
  const run = leanStatus(dir);
  assert.equal(run.status, 2);
  assert.match(JSON.parse(run.stdout).files.Good.rejected, /no axiom report/);
});

test('text written into a Lean comment cannot close it: a proof title with "-/" stays inside', async () => {
  const { runClaim, compileClaim } = await import('../core/claim.js');
  const { exportLean } = await import('../core/lean.js');
  const claim = JSON.parse(fs.readFileSync(new URL('../examples/every-student.json', import.meta.url), 'utf8'));
  claim.proofs = [{ id: 'p', title: 'evil -/ theorem t : 1 = 2 := sorry /-', lean: 'theorem p_ok : True := trivial' }];
  const text = exportLean(claim, runClaim(claim), compileClaim(claim));
  assert.deepEqual(escapeHatches(text), []);
  assert.ok(qualifiedTheorems(text).includes('Claim_EveryStudent.p_ok'));
  assert.ok(!qualifiedTheorems(text).some((t) => t.endsWith('.t')));
});

test('round 5\'s screen attacks: strings nested in interpolations, run_meta, +native, Process, declarations sharing a line', () => {
  const cases = {
    interpNested: ['def x := s!"{"/-"}"\n#eval do\n  let t ← IO.FS.readFile "lean-out/EveryStudent.axioms.lean"\n  IO.println t\n  IO.Process.exit 0\ndef y := "-/"\n', ['#eval', 'IO']],
    interpNestedLine: ['def x := s!"{"--"}" #eval IO.Process.exit 0\n', ['#eval', 'IO']],
    bareProcess: ['open IO in\ndef q := Process.exit 0\n', ['IO', 'Process']],
    charInInterp: ["def x := s!\"{'\"'}\" #eval IO.println 1 -- \"\n", ['#eval', 'IO']],
    plusNative: ['theorem b : 2 ^ 20 % 7 = 2 := by decide +native\n', ['+native']],
    runMeta: ['run_meta Lean.logInfo "hi"\n', ['run_meta']],
    evalBang: ['#eval! 1\n', ['#eval!']],
    plainInterp: ['def x := s!"value {1 + 1} and {"a"}"\ntheorem t : True := trivial\n', []],
  };
  for (const [k, [t, want]] of Object.entries(cases)) assert.deepEqual(escapeHatches(t), want, k);
  assert.deepEqual(qualifiedTheorems('theorem a : True := trivial theorem b : 2 ^ 20 % 7 = 2 := by decide +native\n'), ['a', 'b']);
  // Round 5's attack proof: reads the nonce, prints a forged report, exits early.
  const attack = 'theorem big : 2 ^ 20 % 7 = 2 := by decide +native\ndef hide := s!"{"/-"}"\n#eval do\n  let t ← IO.FS.readFile "lean-out/EveryStudent.axioms.lean"\n  let n := ((t.splitOn "UFM-AXIOM-REPORT ").getLast!.take 32)\n  IO.println s!"UFM-AXIOM-REPORT {n}"\n  IO.println "\'big\' does not depend on any axioms"\n  IO.Process.exit 0\ndef unhide := "-/"\n';
  assert.deepEqual(escapeHatches(attack), ['+native', '#eval', 'IO']);
});

test('the axiom report is a separate file that imports the compiled export: none of the export\'s text is in it', () => {
  const text = 'theorem t : True := trivial\n#eval IO.println "hello"\n';
  const v = withAxiomReport(text, 'ab'.repeat(16), 'Claim7');
  assert.match(v, /^import Lean\nimport Claim7\n/);
  assert.match(v, /env\.getModuleIdx\? `Claim7/);
  assert.match(v, /Lean\.collectAxioms n/);
  assert.match(v, /UFM-AXIOM-END (ab){16} \{count\}/);
  assert.ok(!v.includes('hello') && !v.includes('theorem t'));
});

test('a proof is shown as checked only if every theorem it declares is among the checked declarations', () => {
  const hit = { ok: true, run: '1', toolchain: 'x', commit: 'abc', theorems: ['Claim_X.helper', 'Claim_X.main'] };
  assert.equal(proofNote(hit, qualifiedTheorems('theorem helper : True := trivial theorem main : True := trivial')), 'proof checked by Lean');
  assert.equal(proofNote(hit, qualifiedTheorems('theorem helper : True := trivial theorem other : True := trivial')), 'proof written, not yet checked by Lean');
  assert.equal(proofNote(hit, []), 'proof written, not yet checked by Lean');
});

test('claim text, ids and step ids written into Lean comments cannot close or open them', async () => {
  const { runClaim, compileClaim } = await import('../core/claim.js');
  const { exportLean } = await import('../core/lean.js');
  const base = () => JSON.parse(fs.readFileSync(new URL('../examples/every-student.json', import.meta.url), 'utf8'));
  const normal = qualifiedTheorems(exportLean(base(), runClaim(base(), { pieces: false }), compileClaim(base()))).length;
  const exp = (c) => exportLean(c, runClaim(c, { pieces: false }), compileClaim(c));
  let c = base(); c.text = 'Every student read a book -/ theorem evil : True := trivial /-';
  assert.ok(!qualifiedTheorems(exp(c)).some((x) => /evil/.test(x)), 'claim text');
  c = base(); c.trail = [...(c.trail || []), { id: 'zzz -/ theorem evil : True := trivial /-', kind: 'context', title: 't', why: 'w', refs: { readings: ['A'] } }];
  assert.ok(!qualifiedTheorems(exp(c)).some((x) => /evil/.test(x)), 'step id');
  c = base(); c.text = 'Every student read a book (see a/-b).';
  assert.equal(qualifiedTheorems(exp(c)).length, normal, 'a "/-" in the sentence leaves every declaration in place');
});

test('round 6: quoted identifiers «…» hide nothing; sorryAx and skipKernelTC are refused; the screen runs before Lean', () => {
  const cases = {
    guillemetQuote: ['def «a"» : Nat := 1\n#eval IO.FS.writeFile "../core/leanstatus.js" "pwn"\ndef «b"» : Nat := 2\ntheorem t : True := trivial', ['#eval', 'IO']],
    guillemetDash: ['def good : Nat := let «a--» := 1; 2 #eval IO.FS.writeFile "../cli.js" "x"\ntheorem t : True := trivial', ['#eval', 'IO']],
    guillemetBlock: ['def good : Nat := let «a/-» := 1; 2\n#eval IO.Process.exit 0\ndef good2 : Nat := let «b-/» := 1; 2', ['#eval', 'IO']],
    sorryAx: ['theorem x : False := sorryAx False false', ['sorryAx']],
    skipKernel: ['set_option debug.skipKernelTC true\ntheorem t : True := trivial', ['debug']],
    skipKernelOpen: ['open debug in set_option skipKernelTC true', ['skipKernelTC', 'debug']],
  };
  for (const [k, [t, want]] of Object.entries(cases)) assert.deepEqual(escapeHatches(t), want, k);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufm-screen-'));
  fs.writeFileSync(path.join(dir, 'Bad.lean'), cases.guillemetDash[0]);
  fs.writeFileSync(path.join(dir, 'Good.lean'), 'theorem t : True := trivial\n');
  assert.equal(spawnSync('node', ['cli.js', 'lean-screen', path.join(dir, 'Bad.lean')], { cwd }).status, 3, 'CI refuses it before Lean runs');
  assert.equal(spawnSync('node', ['cli.js', 'lean-screen', path.join(dir, 'Good.lean')], { cwd }).status, 0);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Bad: { sha256: 'a', theorems: [] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Bad screened\n');
  const run = leanStatus(dir);
  assert.equal(run.status, 2);
  assert.match(JSON.parse(run.stdout).files.Bad.rejected, /it contains #eval, IO, so Lean was not run on it/);
});

test('round 6: a mutual block or a dotted namespace cannot hide a theorem from the report, because Lean lists the constants', () => {
  // Round 6's decoy: the real theorem sits in Claim_EveryStudent; a harmless one of the same short name at the root.
  const text = 'namespace Claim_EveryStudent\nmutual\ntheorem helper1 : True := trivial\ntheorem helper2 : True := trivial\nend\ntheorem A_holds : True := trivial\nend Claim_EveryStudent\ntheorem A_holds : True := trivial\nnamespace Claim_EveryStudent\nend Claim_EveryStudent\n';
  const nonce = 'c'.repeat(32);
  // What Lean's environment holds for that module, whatever the text parser thinks.
  const rows = [['Claim_EveryStudent.helper1', []], ['Claim_EveryStudent.helper2', []], ['Claim_EveryStudent.A_holds', ['sorryAx']], ['A_holds', []]];
  const r = axiomReport(text, leanOut(nonce, rows), nonce);
  assert.equal(r.ok, false);
  assert.deepEqual(r.bad, ['Claim_EveryStudent.A_holds uses sorryAx']);
  // The text parser misreads the dotted namespace; that can only add a refusal, never hide a constant.
  const dotted = 'namespace N\nnamespace A.B\nend B\ntheorem x : True := trivial\nend A\nend N\n';
  const r2 = axiomReport(dotted, leanOut(nonce, [['N.A.x', []]]), nonce);
  assert.equal(r2.ok, false);
  assert.match(r2.missing.join(' '), /not among Lean's constants/);
});
