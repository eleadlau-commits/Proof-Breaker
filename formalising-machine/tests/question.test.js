// After a verdict, the next question follows the reading the verdicts now support, not the star.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runClaim } from '../core/claim.js';

const load = (f) => JSON.parse(fs.readFileSync(new URL(`../examples/${f}.json`, import.meta.url), 'utf8'));

test('next question follows the leading live reading after a verdict flips the leader', () => {
  const c = load('every-student');
  const r0 = runClaim(c);
  assert.equal(r0.question.kind, 'choice');
  const split = r0.question.scene;
  const unstarred = Object.keys(split.answers).find((id) => id !== 'A');
  // Answer so that the unstarred reading is right and A is wrong.
  c.verdicts = [{ id: 'v1', scene: split, answer: split.answers[unstarred] ? 'counts' : 'not' }];
  const r1 = runClaim(c);
  assert.equal(r1.residual.leading, unstarred);
  assert.ok(r1.question, 'there is a next question');
  assert.equal(r1.question.reading, unstarred, 'questions are about the leader, not the star');
});

test('rationals: with "two different numbers", the strict reading has no finite world, and the room says what that can mean', () => {
  const r = runClaim(load('rationals-dense'));
  const strict = r.readings.find((x) => x.id === 'Strict');
  assert.ok(strict.holds.none);
  const flag = strict.flags.find((f) => f.kind === 'noFiniteWorld');
  assert.ok(flag);
  assert.match(flag.text, /inconsistent, or it needs an infinite domain \(bounded search cannot tell which\)/);
});

test('group: the abelian misreading is split off by a 6-element group, and that is the first question', () => {
  const r = runClaim(load('group-own-inverse'));
  assert.equal(r.question.kind, 'choice');
  assert.equal(r.question.scene.sizes.G, 6);
  assert.equal(r.question.scene.answers.Ab, false);
  assert.equal(r.question.scene.answers.Sq, true);
  // Theorems get hypothesis necessity, not idle pieces.
  const sq = r.pieces.Sq;
  assert.ok(sq.every((p) => p.hypothesis));
  assert.ok(sq.some((p) => p.needed) && sq.some((p) => !p.needed));
  for (const ps of Object.values(r.pieces)) for (const p of ps) if (p.idle) assert.ok(!p.unsettled);
});

test('cut-off artefact check: "at most 3 things" fails one size above the bound, and the whole room uses that', () => {
  const claim = { format: 'ufm/1', id: 'atmost3', text: 'There are at most three things.', words: ['There', 'are', 'at', 'most', 'three', 'things'],
    vocabulary: { sorts: [{ name: 'T', gloss: 'thing', size: [1, 3] }], constants: [], functions: [], predicates: [] },
    readings: [{ id: 'A', formula: 'atmost@0+1+2+3+4 3 x:T@5. x = x', gloss: 'at most three things' }], choices: [], context: [] };
  const r = runClaim(claim);
  const a = r.readings[0];
  assert.ok(!a.fails.none && a.fails.beyondBound, 'the larger world is the reading\'s "fails" scene');
  assert.equal(a.fails.sizes.T, 4);
  assert.equal(a.fails.cutoff.artefact, true);
  assert.ok(!(a.flags || []).some((f) => f.kind === 'always'), 'no "true in every world" flag');
  assert.ok((r.pieces.A || []).every((p) => !p.idle), 'no piece is called idle');
  assert.ok(r.trail.some((s) => s.kind === 'artefact' && /artefact of the cut-off/.test(s.title)));
});

test('cut-off artefact check grows one sort at a time: "at most 3 apples or at least 2 boxes" fails at 4 apples and 1 box', () => {
  const claim = { format: 'ufm/1', id: 'twosort', text: 'There are at most three apples or at least two boxes.', words: ['at', 'most', 'three', 'apples', 'or', 'at', 'least', 'two', 'boxes'],
    vocabulary: { sorts: [{ name: 'A', gloss: 'apple', size: [1, 3] }, { name: 'B', gloss: 'box', size: [1, 3] }], constants: [], functions: [], predicates: [] },
    readings: [{ id: 'R', formula: '(atmost@0+1+2 3 x:A@3. x = x) |@4 (atleast@5+6+7 2 y:B@8. y = y)', gloss: 'either' }], choices: [], context: [] };
  const r = runClaim(claim);
  const a = r.readings[0];
  assert.ok(a.fails.beyondBound);
  assert.deepEqual(a.fails.sizes, { A: 4, B: 1 });
});

test('pets: when the only reading the answers support can never be true, the room stops asking and says a reading is missing', () => {
  const c = JSON.parse(fs.readFileSync(new URL('../examples/pets-animals.json', import.meta.url), 'utf8'));
  c.verdicts = [];
  for (let k = 0; k < 3; k++) {
    const r = runClaim(c);
    if (!r.question || !r.question.scene) break;
    c.verdicts.push({ id: `v${k}`, scene: r.question.scene, answer: 'not' });
  }
  const r = runClaim(c);
  const Q = r.residual.surviving.find((x) => x.id === 'Q');
  assert.ok(Q.contradicts > 0);
  assert.equal(r.question?.kind, 'missing', 'no more questions about a rejected reading');
  assert.ok(r.residual.missing, 'a missing reading is flagged');
  assert.match(r.residual.missingWhy, /P/);
});

test('pets: the option whose reading is true in no scene is never asked about, and the question goes to the reading that can be true', () => {
  const r = runClaim(JSON.parse(fs.readFileSync(new URL('../examples/pets-animals.json', import.meta.url), 'utf8')));
  const P = r.readings.find((x) => x.id === 'P');
  assert.ok(P.holds.none && P.flags.some((f) => f.kind === 'noFiniteWorld'));
  assert.ok(r.choices.every((c) => !c.best), 'no split offered between an impossible option and a possible one');
  assert.ok(r.trail.some((s) => s.kind === 'not-asked'));
  assert.ok(r.question && r.question.reading !== 'P');
});

test('every certified "none" lists what stands behind it: sizes searched, refutations checked, clauses', () => {
  const r = runClaim(JSON.parse(fs.readFileSync(new URL('../examples/pets-animals.json', import.meta.url), 'utf8')));
  const c = r.readings.find((x) => x.id === 'P').holds.certificate;
  assert.ok(c.searched > 0 && c.checked === c.searched && c.clauses > 0 && c.largest.vars > 0);
});

import { claimCoverage } from '../core/claim.js';
test('Home coverage is computed from the claim, and equals the room\'s starred coverage, for every example', () => {
  const idx = JSON.parse(fs.readFileSync(new URL('../examples/index.json', import.meta.url), 'utf8'));
  for (const f of idx.files.filter((f) => f !== 'group-own-inverse.json')) {
    const c = JSON.parse(fs.readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8'));
    const r = runClaim(c);
    const st = r.readings.find((x) => x.id === (r.readings.find((y) => Object.entries(Object.fromEntries((c.choices || []).map((ch) => [ch.id, ch.star]))).every(([k, v]) => !(k in y.choices) || y.choices[k] === v)) || r.readings[0]).id);
    assert.equal(claimCoverage(c), st.coverage.value, f);
  }
  const app = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');
  assert.ok(!/store\.(get|set)\(`cov:/.test(app), 'coverage is never stored or read from storage');
});

test('rationals: answering the first scene correctly leaves density standing; the room says it has no finite scene, not that a reading is missing', () => {
  const c = JSON.parse(fs.readFileSync(new URL('../examples/rationals-dense.json', import.meta.url), 'utf8'));
  c.verdicts = [];
  const r0 = runClaim(c);
  c.verdicts.push({ id: 'v0', scene: r0.question.scene, answer: r0.question.scene.answers.Strict === false ? 'not' : 'counts' });
  const r = runClaim(c);
  assert.equal(r.residual.missing, false);
  assert.deepEqual(r.residual.beyondFinite, ['Strict']);
  assert.equal(r.question.kind, 'beyond');
  assert.match(r.question.why, /infinitely many things/);
  assert.match(r.question.why, /up to 5 Q/);
});

test('"If there are four things, every thing is red" over things bounded at 3: not called vacuous, because its condition holds at 4', () => {
  const claim = { format: 'ufm/1', id: 'vac', text: 'If there are four things, every thing is red.', words: ['If', 'there', 'are', 'four', 'things', 'every', 'thing', 'is', 'red'],
    vocabulary: { sorts: [{ name: 'T', gloss: 'thing', size: [1, 3] }], constants: [], functions: [], predicates: [{ name: 'red', args: ['T'] }] },
    readings: [{ id: 'A', formula: '(atleast@1+2+3 4 x:T@4. x = x) ->@0 (forall@5 y:T@6. red@7+8(y))', gloss: 'if four, all red' }], choices: [], context: [] };
  const r = runClaim(claim);
  const A = r.readings[0];
  assert.ok(A.fails.beyondBound);
  assert.ok(!(A.flags || []).some((f) => f.kind === 'vacuous' || f.kind === 'always'), JSON.stringify(A.flags));
});

test('when every planned question has an answer, the room asks a further scene, new and at a size not yet shown', () => {
  const c = load('every-student');
  c.verdicts = [];
  let more = null;
  for (let k = 0; k < 15 && !more; k++) {
    const r = runClaim(c);
    if (!r.question || !r.question.scene) break;
    if (r.question.kind === 'more') { more = r.question; break; }
    c.verdicts.push({ id: `v${k}`, scene: r.question.scene, answer: r.question.scene.answers.A ? 'counts' : 'not' });
  }
  assert.ok(more, 'a further scene is asked');
  const seen = new Set(c.verdicts.map((v) => JSON.stringify(v.scene.world)));
  assert.ok(!seen.has(JSON.stringify(more.scene.world)), 'different from every judged scene');
  const sizes = new Set(c.verdicts.map((v) => JSON.stringify(v.scene.sizes)));
  assert.ok(!sizes.has(JSON.stringify(more.scene.sizes)), 'at a size not yet shown');
});
