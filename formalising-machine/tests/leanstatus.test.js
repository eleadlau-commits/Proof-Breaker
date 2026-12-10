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
function fakeLean(dir, name, answers, before = '') {
  spawnSync('node', ['cli.js', 'lean-axioms', path.join(dir, `${name}.lean`), path.join(dir, `${name}.axioms.lean`)], { cwd });
  const nonce = nonceOf(fs.readFileSync(path.join(dir, `${name}.axioms.lean`), 'utf8'));
  assert.match(nonce, /^[0-9a-f]{32}$/);
  fs.writeFileSync(path.join(dir, `${name}.axioms.txt`), `${before}UFM-AXIOM-REPORT ${nonce}\n${answers}`);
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
  fakeLean(dir, 'Good', "'g' does not depend on any axioms\n");
  fakeLean(dir, 'Bad', "'b' depends on axioms: [sorryAx]\n");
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

test('Lean\'s axiom report is read only after a random marker, one answer per declaration, in order', () => {
  const text = 'namespace Claim_X\ntheorem w1_A : True := trivial\ntheorem w1_B : True := trivial\nend Claim_X\n';
  const nonce = '0123456789abcdef0123456789abcdef';
  const v = withAxiomReport(text, nonce);
  assert.equal(nonceOf(v), nonce);
  assert.match(v, /UFM-AXIOM-REPORT 0123456789abcdef0123456789abcdef"\n#print axioms Claim_X\.w1_A\n#print axioms Claim_X\.w1_B\n$/);
  const m = `UFM-AXIOM-REPORT ${nonce}\n`;
  const good = "'Claim_X.w1_A' depends on axioms: [propext,\n Classical.choice,\n Quot.sound]\n'Claim_X.w1_B' does not depend on any axioms\n";
  assert.deepEqual(axiomReport(text, m + good, nonce), { ok: true, bad: [], missing: [] });
  assert.deepEqual(axiomReport(text, m + "'Claim_X.w1_A' does not depend on any axioms\n'Claim_X.w1_B' depends on axioms: [propext, Claim_X.cheat]\n", nonce).bad, ['Claim_X.w1_B uses Claim_X.cheat']);
  assert.equal(axiomReport(text, m + good.split('\n').slice(0, 3).join('\n'), nonce).ok, false, 'an answer missing');
  assert.equal(axiomReport(text, good, nonce).ok, false, 'no marker');
  assert.equal(axiomReport(text, `UFM-AXIOM-REPORT ${'f'.repeat(32)}\n` + good, nonce).ok, false, 'a marker with another nonce');
  assert.equal(axiomReport(text, m + "'Claim_X.w1_B' does not depend on any axioms\n'Claim_X.w1_A' does not depend on any axioms\n", nonce).ok, false, 'answers out of order');
});

test('round 4\'s spoof: a proof that prints a fake "does not depend on any axioms" line is refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufm-spoof-'));
  const text = "theorem big : 2 ^ 20 % 7 = 2 := by decide +native\n#eval IO.println \"'big' does not depend on any axioms\"\n";
  fs.writeFileSync(path.join(dir, 'Spoof.lean'), text);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Spoof: { sha256: 'a', theorems: ['big'] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Spoof ok\n');
  // Lean prints the fake line first (from the #eval), then the marker, then the real answer.
  fakeLean(dir, 'Spoof', "'big' depends on axioms: [Lean.ofReduceBool]\n", "'big' does not depend on any axioms\n");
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
