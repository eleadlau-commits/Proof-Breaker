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

test('cut-off artefact check: "at most 3 things" never fails up to 3, but fails one size above the bound', () => {
  const claim = { format: 'ufm/1', id: 'atmost3', text: 'There are at most three things.', words: ['There', 'are', 'at', 'most', 'three', 'things'],
    vocabulary: { sorts: [{ name: 'T', gloss: 'thing', size: [1, 3] }], constants: [], functions: [], predicates: [] },
    readings: [{ id: 'A', formula: 'atmost@0+1+2+3+4 3 x:T@5. x = x', gloss: 'at most three things' }], choices: [], context: [] };
  const r = runClaim(claim);
  const a = r.readings[0];
  assert.ok(a.fails.none, 'never false up to 3');
  assert.equal(a.fails.cutoff.artefact, true);
  assert.equal(a.fails.cutoff.tried[0].sizes.T, 4);
  assert.ok(r.trail.some((s) => s.kind === 'artefact' && /artefact of the cut-off/.test(s.title)));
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
