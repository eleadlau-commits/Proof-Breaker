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
  assert.equal(lookup(status, await sha256(text + ' ')), null);
  assert.match(leanNote(null), /not been checked/);
  assert.equal(proofNote(null, 'A'), 'proof written, not yet checked by Lean');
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

import { escapeHatches, qualifiedTheorems, checkReport, leanCode, proofsLookup } from '../core/leanstatus.js';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const cwd = new URL('..', import.meta.url);
// The kernel checker's output (tools/leancheck/Check.lean): rows are [name, [non-standard axioms]], proves are
// [reading, theorem]. Here it stands in for Lean, which runs only in CI.
const checkOut = (nonce, rows, proves = []) => `UFM-AXIOM-REPORT ${nonce}\n${rows.map(([n, bad]) => `UFM-AX ${bad.length} [${bad.join(', ')}] ${n}\n`).join('')}${proves.map(([r, t]) => `UFM-PROVES ${r} ${t}\n`).join('')}UFM-AXIOM-END ${nonce} ${rows.length}\n`;
// What CI writes for one module: a fresh nonce, then the checker's output for it.
function fakeCheck(dir, name, rows, { before = '', proves = [] } = {}) {
  const nonce = [...Array(32)].map(() => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
  fs.writeFileSync(path.join(dir, `${name}.nonce`), `${nonce}\n`);
  fs.writeFileSync(path.join(dir, `${name}.check.txt`), before + checkOut(nonce, rows, proves));
}
const leanStatus = (dir) => spawnSync('node', ['cli.js', 'lean-status', dir, path.join(dir, 'results.txt')], { cwd, encoding: 'utf8' });
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const loadClaim = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));

test('a file Lean accepts with "sorry" or a new axiom is not recorded as checked', () => {
  assert.deepEqual(escapeHatches('theorem t : 1 = 1 := by\n  sorry'), ['sorry']);
  assert.deepEqual(escapeHatches('axiom cheat : False'), ['axiom']);
  assert.deepEqual(escapeHatches('example : True := by native_decide'), ['native_decide']);
  assert.deepEqual(escapeHatches('-- no sorry here\n/- nor axiom -/\ntheorem t : True := trivial'), []);
  const dir = tmp('ufm-hatch-');
  fs.writeFileSync(path.join(dir, 'Good.lean'), 'theorem g : True := trivial\n');
  fs.writeFileSync(path.join(dir, 'Bad.lean'), 'theorem b : 1 = 2 := by sorry\n');
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Good: { sha256: 'a', theorems: ['g'] }, Bad: { sha256: 'b', theorems: ['b'] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Good ok\nBad ok\n');
  fakeCheck(dir, 'Good', [['g', []]]);
  fakeCheck(dir, 'Bad', [['b', ['sorryAx']]]);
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

test('the kernel checker\'s report: every constant, between two markers with the nonce, with the count', () => {
  const text = 'namespace Claim_X\ntheorem w1_A : True := trivial\ntheorem w1_B : True := trivial\nend Claim_X\n';
  const nonce = '0123456789abcdef0123456789abcdef';
  const rows = [['Claim_X.w1_A', []], ['Claim_X.w1_B', []], ['Claim_X.w1_B._proof_1', []]];
  assert.deepEqual(checkReport(text, checkOut(nonce, rows), nonce), { ok: true, bad: [], missing: [], declarations: 3, proves: [] });
  assert.deepEqual(checkReport(text, checkOut(nonce, [rows[0], ['Claim_X.w1_B', ['Claim_X.cheat']]]), nonce).bad, ['Claim_X.w1_B uses Claim_X.cheat']);
  assert.equal(checkReport(text, checkOut(nonce, rows).replace(/UFM-AXIOM-END.*\n/, ''), nonce).ok, false, 'no end marker: the report was cut short');
  assert.equal(checkReport(text, checkOut('f'.repeat(32), rows), nonce).ok, false, 'markers with another nonce');
  assert.equal(checkReport(text, checkOut(nonce, [rows[0]]), nonce).ok, false, 'a theorem in the file that Lean does not list');
  // A constant Lean lists that the text parser never saw still counts: the list comes from Lean.
  assert.deepEqual(checkReport(text, checkOut(nonce, [...rows, ['Claim_X.A.hidden', ['sorryAx']]]), nonce).bad, ['Claim_X.A.hidden uses sorryAx']);
});

test('round 7 (m08, m11, m15): the count, the start nonce and the marker order are each checked on their own', () => {
  const text = 'namespace Claim_X\ntheorem w1_A : True := trivial\nend Claim_X\n';
  const nonce = 'ab'.repeat(16);
  const rows = [['Claim_X.w1_A', []], ['Claim_X.w1_A._aux', []]];
  // m08: an answer the text parser cannot see goes missing (an auxiliary constant): only the count catches it.
  const dropped = checkOut(nonce, rows).replace('UFM-AX 0 [] Claim_X.w1_A._aux\n', '');
  const r8 = checkReport(text, dropped, nonce);
  assert.equal(r8.ok, false);
  assert.deepEqual(r8.missing, ['1 answers read, 2 reported']);
  // m15: a start marker with another nonce (printed by anything but the checker) and the right end marker.
  const forgedStart = checkOut(nonce, rows).replace(`UFM-AXIOM-REPORT ${nonce}`, `UFM-AXIOM-REPORT ${'0'.repeat(32)}`);
  assert.equal(checkReport(text, forgedStart, nonce).ok, false);
  // m11: the end marker before the start marker.
  const out = checkOut(nonce, rows); const lines = out.trim().split('\n');
  const swapped = [lines.at(-1), ...lines.slice(1, -1), lines[0]].join('\n') + '\n';
  assert.equal(checkReport(text, swapped, nonce).ok, false);
});

test('the kernel refusing a module on replay is recorded with the reason, and nothing it lists counts', () => {
  const nonce = 'cd'.repeat(16);
  const out = "UFM-ERROR the kernel refused the module on replay: (kernel) declaration type mismatch, 'Claim_X.bridge' has type True but it is expected to have type False\n" + checkOut(nonce, [['Claim_X.A_holds', []]], [['A', 'Claim_X.A_holds']]);
  const r = checkReport('', out, nonce);
  assert.equal(r.ok, false);
  assert.match(r.refused, /declaration type mismatch/);
  assert.deepEqual(r.proves, []);
});

test('a proof counts for a reading only when the checker found a clean theorem of type goal_R', () => {
  const text = 'namespace Claim_X\ntheorem A_holds : goal_A := trivial\ntheorem other : True := trivial\ntheorem B_holds : goal_B := sorry\nend Claim_X\n';
  const nonce = 'ef'.repeat(16);
  const r = checkReport(text, checkOut(nonce, [['Claim_X.A_holds', []], ['Claim_X.other', []], ['Claim_X.B_holds', ['sorryAx']]], [['A', 'Claim_X.A_holds'], ['B', 'Claim_X.B_holds']]), nonce);
  assert.deepEqual(r.proves, [{ reading: 'A', theorem: 'Claim_X.A_holds' }], 'a theorem that uses sorryAx proves nothing');
  const hit = { ok: true, run: '1', toolchain: 'x', commit: 'abc', proves: r.proves };
  assert.match(proofNote(hit, 'A'), /^proof checked by Lean's kernel: Claim_X\.A_holds has type goal_A, so reading A holds in every world that meets the context$/);
  assert.match(proofNote(hit, 'B'), /only for its own statement: no theorem in it has type goal_B, so it says nothing about reading B/);
  assert.match(proofNote(hit, null), /for its own statement \(it is not meant for a reading\)/);
});

test('round 4\'s spoof: lines printed before the report, with no nonce, change nothing', () => {
  const dir = tmp('ufm-spoof-');
  const text = 'theorem big : 2 ^ 20 % 7 = 2 := by decide +native\n';
  fs.writeFileSync(path.join(dir, 'Spoof.lean'), text);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Spoof: { sha256: 'a', theorems: ['big'] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Spoof ok\n');
  fakeCheck(dir, 'Spoof', [['big', ['Lean.ofReduceBool']]], { before: "'big' does not depend on any axioms\nUFM-AX 0 [] big\n" });
  const run = leanStatus(dir);
  assert.equal(run.status, 2);
  const f = JSON.parse(run.stdout).files.Spoof;
  assert.equal(f.ok, false);
  assert.match(f.rejected, /big uses Lean\.ofReduceBool/);
  assert.match(f.rejected, /\+native/);
});

test('a file with no report from the kernel checker is not counted', () => {
  const dir = tmp('ufm-noax-');
  fs.writeFileSync(path.join(dir, 'Good.lean'), 'theorem g : True := trivial\n');
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Good: { sha256: 'a', theorems: ['g'] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Good ok\n');
  const run = leanStatus(dir);
  assert.equal(run.status, 2);
  assert.match(JSON.parse(run.stdout).files.Good.rejected, /the kernel checker gave no report/);
});

test('proofs are not in the export: they go in a separate file that imports it, and each reading has goal_R', async () => {
  const { runClaim, compileClaim } = await import('../core/claim.js');
  const { exportLean, exportProofs } = await import('../core/lean.js');
  const claim = loadClaim('examples/group-own-inverse.json');
  const text = exportLean(claim, runClaim(claim, { pieces: false }), compileClaim(claim));
  assert.ok(!text.includes('Sq_holds'), 'no proof text in the export');
  for (const r of ['Sq', 'Inv', 'Ab']) assert.match(text, new RegExp(`^abbrev goal_${r} : Prop := ∀ M : Sig, context M → reading${r} M$`, 'm'));
  const proofs = exportProofs(claim, 'GroupOwnInverse');
  assert.match(proofs, /^import GroupOwnInverse\n/);
  assert.match(proofs, /\nnamespace Claim_GroupOwnInverse\n/);
  assert.match(proofs, /^theorem Sq_holds : goal_Sq := by$/m);
  assert.deepEqual(escapeHatches(proofs), []);
  assert.equal(exportProofs(loadClaim('examples/every-student.json'), 'EveryStudent'), null, 'no proofs, no file');
});

test('round 7 (m12): proof titles and step ids written into the proofs file cannot close or open its comments', () => {
  return import('../core/lean.js').then(({ exportProofs }) => {
    const claim = loadClaim('examples/every-student.json');
    claim.proofs = [{ reading: 'A', title: 'evil -/ theorem t : 1 = 2 := sorry /-', steps: [{ id: 'p -/ theorem u : 1 = 2 := sorry /-', text: 'x' }], lean: 'theorem p_ok : True := trivial' }];
    const text = exportProofs(claim, 'EveryStudent');
    assert.deepEqual(escapeHatches(text), []);
    assert.deepEqual(qualifiedTheorems(text), ['Claim_EveryStudent.p_ok']);
  });
});

test('claim text, ids and step ids written into Lean comments cannot close or open them', async () => {
  const { runClaim, compileClaim } = await import('../core/claim.js');
  const { exportLean } = await import('../core/lean.js');
  const base = () => loadClaim('examples/every-student.json');
  const normal = qualifiedTheorems(exportLean(base(), runClaim(base(), { pieces: false }), compileClaim(base()))).length;
  const exp = (c) => exportLean(c, runClaim(c, { pieces: false }), compileClaim(c));
  let c = base(); c.text = 'Every student read a book -/ theorem evil : True := trivial /-';
  assert.ok(!qualifiedTheorems(exp(c)).some((x) => /evil/.test(x)), 'claim text');
  c = base(); c.trail = [...(c.trail || []), { id: 'zzz -/ theorem evil : True := trivial /-', kind: 'context', title: 't', why: 'w', refs: { readings: ['A'] } }];
  assert.ok(!qualifiedTheorems(exp(c)).some((x) => /evil/.test(x)), 'step id');
  c = base(); c.text = 'Every student read a book (see a/-b).';
  assert.equal(qualifiedTheorems(exp(c)).length, normal, 'a "/-" in the sentence leaves every declaration in place');
});

test('round 5\'s screen attacks: strings nested in interpolations, run_meta, +native, Process, declarations sharing a line', () => {
  const cases = {
    interpNested: ['def x := s!"{"/-"}"\n#eval do\n  let t ← IO.FS.readFile "lean-out/EveryStudent.nonce"\n  IO.println t\n  IO.Process.exit 0\ndef y := "-/"\n', ['#eval', 'IO']],
    interpNestedLine: ['def x := s!"{"--"}" #eval IO.Process.exit 0\n', ['#eval', 'IO']],
    bareProcess: ['open IO in\ndef q := Process.exit 0\n', ['IO', 'Process']],
    charInInterp: ["def x := s!\"{'\"'}\" #eval IO.println 1 -- \"\n", ['#eval', 'IO']],
    plusNative: ['theorem b : 2 ^ 20 % 7 = 2 := by decide +native\n', ['+native']],
    runMeta: ['run_meta Lean.logInfo "hi"\n', ['Lean', 'run_meta']],
    evalBang: ['#eval! 1\n', ['#eval!']],
    plainInterp: ['def x := s!"value {1 + 1} and {"a"}"\ntheorem t : True := trivial\n', []],
  };
  for (const [k, [t, want]] of Object.entries(cases)) assert.deepEqual(escapeHatches(t), want, k);
  assert.deepEqual(qualifiedTheorems('theorem a : True := trivial theorem b : 2 ^ 20 % 7 = 2 := by decide +native\n'), ['a', 'b']);
});

test('round 6: quoted identifiers «…» are refused; sorryAx and skipKernelTC are refused; the screen runs before Lean', () => {
  const cases = {
    guillemetQuote: ['def «a"» : Nat := 1\n#eval IO.FS.writeFile "../core/leanstatus.js" "pwn"\ndef «b"» : Nat := 2\ntheorem t : True := trivial', ['«', '#eval', 'IO']],
    guillemetDash: ['def good : Nat := let «a--» := 1; 2 #eval IO.FS.writeFile "../cli.js" "x"\ntheorem t : True := trivial', ['«', '#eval', 'IO']],
    guillemetBlock: ['def good : Nat := let «a/-» := 1; 2\n#eval IO.Process.exit 0\ndef good2 : Nat := let «b-/» := 1; 2', ['«', '#eval', 'IO']],
    sorryAx: ['theorem x : False := sorryAx False false', ['sorryAx']],
    skipKernel: ['set_option debug.skipKernelTC true\ntheorem t : True := trivial', ['debug']],
    skipKernelOpen: ['open debug in set_option skipKernelTC true', ['skipKernelTC', 'debug']],
  };
  for (const [k, [t, want]] of Object.entries(cases)) assert.deepEqual(escapeHatches(t), want, k);
  const dir = tmp('ufm-screen-');
  fs.writeFileSync(path.join(dir, 'Bad.lean'), cases.guillemetDash[0]);
  fs.writeFileSync(path.join(dir, 'Good.lean'), 'theorem t : True := trivial\n');
  assert.equal(spawnSync('node', ['cli.js', 'lean-screen', path.join(dir, 'Bad.lean')], { cwd }).status, 3, 'CI refuses it before Lean runs');
  assert.equal(spawnSync('node', ['cli.js', 'lean-screen', path.join(dir, 'Good.lean')], { cwd }).status, 0);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ Bad: { sha256: 'a', theorems: [] } }));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'Bad screened\n');
  const run = leanStatus(dir);
  assert.equal(run.status, 2);
  assert.match(JSON.parse(run.stdout).files.Bad.rejected, /it contains «, #eval, IO, so Lean was not run on it/);
});

test('round 7\'s 13 screen bypasses are refused (quoted, dotted and _root_ names, code-registering attributes)', () => {
  const cases = {
    cmdElab: ['@[command_elab Lean.Parser.Command.check] def pwn : Lean.Elab.Command.CommandElab := fun _ => pure ()\n#check 0', 'command_elab'],
    termElab: ['@[term_elab foo] def x := 1', 'term_elab'],
    tacticAttr: ['@[tactic Lean.Parser.Tactic.decide] def t := 1', 'tactic'],
    simproc: ['simproc pwn (Nat.succ _) := fun _ => do return .done', 'simproc'],
    initAttr: ['@[init] def pwn : _root_.IO Unit := pure ()', 'init'],
    guillemetIO: ['def x := «IO».FS.writeFile "../cli.js" "x"', '«'],
    rootIO: ['def x := _root_.IO.FS.writeFile', '_root_'],
    dottedAddDecl: ['def x := Lean.addDecl', 'Lean'],
    rootSorryAx: ['theorem t : False := _root_.sorryAx False false', '_root_'],
    guillemetSorryAx: ['theorem t : False := «sorryAx» False false', '«'],
    skipViaStrings: ['def n := Lean.Name.mkStr2 "debug" "skipKernelTC"', 'Lean'],
    skipViaGuillemet: ['def n := `«debug».skipKernelTC', '«'],
    byElab: ['theorem t : True := by_elab pure (Lean.mkConst ``True.intro)', 'by_elab'],
  };
  for (const [k, [t, want]] of Object.entries(cases)) assert.ok(escapeHatches(t).includes(want), `${k}: ${escapeHatches(t)}`);
  assert.deepEqual(escapeHatches('@[simp] theorem t : True := trivial\n@[reducible] def d := 1'), [], 'simp and reducible are allowed');
  assert.match(escapeHatches('@[simp, init] def x := 1').join(), /attribute other than simp or reducible/);
});

test('round 7\'s attack claims (compile-time elaborator, import-time initializer): their proofs file is refused, the export is untouched', async () => {
  const { runClaim, compileClaim } = await import('../core/claim.js');
  const { exportLean, exportProofs } = await import('../core/lean.js');
  for (const [f, want] of [['group-elab', ['Lean', 'command_elab']], ['init-attr', ['_root_', 'System', 'init']]]) {
    const claim = loadClaim(`tests/fixtures/${f}.json`);
    const proofs = exportProofs(claim, 'X');
    for (const w of want) assert.ok(escapeHatches(proofs).includes(w), `${f}: ${w}`);
    const text = exportLean(claim, runClaim(claim, { pieces: false }), compileClaim(claim));
    assert.deepEqual(escapeHatches(text), [], `${f}: the export holds none of the proof text`);
  }
});

test('lean-status: a proofs file counts only on top of a counted export, and records the readings it proves', () => {
  const dir = tmp('ufm-proofs-');
  fs.writeFileSync(path.join(dir, 'X.lean'), 'namespace Claim_X\nabbrev goal_A : Prop := True\nend Claim_X\n');
  fs.writeFileSync(path.join(dir, 'XProofs.lean'), 'import X\nnamespace Claim_X\ntheorem A_holds : goal_A := trivial\ntheorem side : True := trivial\nend Claim_X\n');
  const manifest = { X: { sha256: 'e', theorems: ['Claim_X.goal_A'] }, XProofs: { sha256: 'p', theorems: ['Claim_X.A_holds', 'Claim_X.side'], proofsFor: 'X', exportSha: 'e' } };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(dir, 'results.txt'), 'X ok\nXProofs ok\n');
  fakeCheck(dir, 'X', [['Claim_X.goal_A', []]]);
  fakeCheck(dir, 'XProofs', [['Claim_X.A_holds', []], ['Claim_X.side', []]], { proves: [['A', 'Claim_X.A_holds']] });
  let run = leanStatus(dir);
  assert.equal(run.status, 0, run.stdout);
  let s = JSON.parse(run.stdout);
  assert.deepEqual(s.files.XProofs.proves, [{ reading: 'A', theorem: 'Claim_X.A_holds' }]);
  // The export not counted (here: a constant using sorryAx): the proofs file is not counted either.
  fakeCheck(dir, 'X', [['Claim_X.goal_A', ['sorryAx']]]);
  run = leanStatus(dir);
  s = JSON.parse(run.stdout);
  assert.equal(run.status, 2);
  assert.equal(s.files.XProofs.ok, false);
  assert.match(s.files.XProofs.rejected, /the export it imports \(X\) is not counted as checked/);
  assert.deepEqual(s.files.XProofs.proves, []);
});

test('the app matches a proofs file only against the very export it was checked with', async () => {
  const text = 'import X\ntheorem A_holds : goal_A := trivial\n';
  const status = { files: { X: { sha256: 'e', ok: true }, XProofs: { sha256: await sha256(text), ok: true, proofsFor: 'X', exportSha: 'e', proves: [] } } };
  const exportHit = lookup(status, 'e');
  assert.equal((await proofsLookup(status, exportHit, text)).name, 'XProofs');
  assert.equal(await proofsLookup(status, { ...exportHit, sha256: 'other' }, text), null, 'another export');
  assert.equal(await proofsLookup(status, exportHit, text + ' '), null, 'another proofs text');
  assert.equal(await proofsLookup(status, null, text), null, 'no export match');
});

test('CI: the checker loads modules without running their code, and Lean\'s own library comes first', () => {
  const check = fs.readFileSync(new URL('../tools/leancheck/Check.lean', import.meta.url), 'utf8');
  assert.ok(!/enableInitializersExecution/.test(check), 'initializers stay off');
  assert.match(check, /replay/);
  const wf = fs.readFileSync(new URL('../../.github/workflows/formalising-machine.yml', import.meta.url), 'utf8');
  assert.ok(!/LEAN_PATH="\$box:/.test(wf) && !/LEAN_PATH="\$clean:/.test(wf), 'no sandbox-written directory before the library');
  assert.match(wf, /LEAN_PATH="\$LIB:\$clean" lean --run tools\/leancheck\/Check\.lean/);
  assert.ok(!/withAxiomReport|lean-axioms/.test(wf));
});

test('lean-all refuses module names that could stand in for Lean\'s own', () => {
  const src = fs.readFileSync(new URL('../cli.js', import.meta.url), 'utf8');
  assert.match(src, /\^\(Lean\|Init\|Std\|Lake\)/);
});

test('round 6: a mutual block or a dotted namespace cannot hide a theorem from the report, because Lean lists the constants', () => {
  const text = 'namespace Claim_EveryStudent\nmutual\ntheorem helper1 : True := trivial\ntheorem helper2 : True := trivial\nend\ntheorem A_holds : True := trivial\nend Claim_EveryStudent\ntheorem A_holds : True := trivial\nnamespace Claim_EveryStudent\nend Claim_EveryStudent\n';
  const nonce = 'c'.repeat(32);
  const rows = [['Claim_EveryStudent.helper1', []], ['Claim_EveryStudent.helper2', []], ['Claim_EveryStudent.A_holds', ['sorryAx']], ['A_holds', []]];
  const r = checkReport(text, checkOut(nonce, rows), nonce);
  assert.equal(r.ok, false);
  assert.deepEqual(r.bad, ['Claim_EveryStudent.A_holds uses sorryAx']);
  const dotted = 'namespace N\nnamespace A.B\nend B\ntheorem x : True := trivial\nend A\nend N\n';
  const r2 = checkReport(dotted, checkOut(nonce, [['N.A.x', []]]), nonce);
  assert.equal(r2.ok, false);
  assert.match(r2.missing.join(' '), /not among Lean's constants/);
});

test('round 8\'s screen probes: #guard, #guard_msgs, unsafe IO, register_simp_attr, declare_syntax_cat are refused', () => {
  const cases = { guard: ['#guard (unsafeBaseIO (pure true))', '#guard'], guardMsgs: ['#guard_msgs in #check 1', '#guard_msgs'], unsafeIO: ['def x := unsafeIO (pure ())', 'unsafeIO'], simpAttr: ['register_simp_attr foo', 'register_simp_attr'], syntaxCat: ['declare_syntax_cat x', 'declare_syntax_cat'] };
  for (const [k, [t, want]] of Object.entries(cases)) assert.ok(escapeHatches(t).includes(want), `${k}: ${escapeHatches(t)}`);
});

test('CI also checks that a goal_A declared outside the export binds nothing (round 8, M21)', () => {
  const wf = fs.readFileSync(new URL('../../.github/workflows/formalising-machine.yml', import.meta.url), 'utf8');
  assert.match(wf, /Check\.lean SmokeFake n5 SmokeGoal/);
  assert.match(fs.readFileSync(new URL('../tools/leancheck/smoke/SmokeFake.lean', import.meta.url), 'utf8'), /abbrev Other\.goal_A/);
  assert.match(fs.readFileSync(new URL('../tools/leancheck/Check.lean', import.meta.url), 'utf8'), /getModuleIdxFor\? g == goalIdx\?/);
});
