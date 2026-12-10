// After a verdict, the next question follows the reading the verdicts now support, not the star.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runClaim, claimCoverage } from '../core/claim.js';
import { boundText } from '../core/worlds.js';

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
  assert.match(flag.text, /inconsistent, or it needs more things than were searched, perhaps infinitely many \(bounded search cannot tell which\)/);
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
  // An idle piece is backed by searches that all ran to the end; any cut-short size makes it "not settled".
  for (const ps of Object.values(r.pieces)) for (const p of ps) if (p.idle) assert.ok(p.searched.length && p.searched.every((x) => x === 'none'), `${p.name}: ${p.searched}`);
  // Home coverage for group, checked here because this test already pays for the full run.
  const c = load('group-own-inverse');
  const star = r.readings.find((x) => (c.choices || []).every((ch) => !(ch.id in x.choices) || x.choices[ch.id] === ch.star)) || r.readings[0];
  assert.equal(claimCoverage(c), star.coverage.value);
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

test('pets: when the only reading the answers support can never be true, the room stops asking and states both possibilities', () => {
  const c = JSON.parse(fs.readFileSync(new URL('../examples/pets-animals.json', import.meta.url), 'utf8'));
  c.verdicts = [];
  for (let k = 0; k < 3; k++) {
    const r = runClaim(c);
    if (!r.question || !r.question.scene) break;
    c.verdicts.push({ id: `v${k}`, scene: r.question.scene, answer: 'not' });
  }
  const r = runClaim(c);
  assert.ok(r.residual.surviving.find((x) => x.id === 'Q').contradicts > 0);
  // P is outside the small-model shape (a "some" inside an "every"), so inconsistency is not proved:
  // the room must name both explanations, not pick one.
  assert.equal(r.question.kind, 'beyond');
  assert.match(r.question.why, /inconsistent/);
  assert.match(r.question.why, /infinitely many things/);
  assert.match(r.question.why, /missing/);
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

test('Home coverage is computed from the claim, and equals the room\'s starred coverage, for every example', () => {
  const idx = JSON.parse(fs.readFileSync(new URL('../examples/index.json', import.meta.url), 'utf8'));
  for (const f of idx.files.filter((f) => f !== 'group-own-inverse.json')) { // group: in the group test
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
  assert.match(r.question.why, /^Your answers point to reading Strict, which has no scene up to 5 Q\. Either it is inconsistent/);
  assert.match(r.question.why, /carries a proof/);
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

// Fixtures the round-3 referee used: density written as two rules, and pets written as one formula.
const ratParts = () => {
  const c = JSON.parse(fs.readFileSync(new URL('../examples/rationals-dense.json', import.meta.url), 'utf8'));
  const S = c.readings.find((r) => r.id === 'Strict');
  const ctx = c.context.find((x) => x.formula);
  S.parts = [{ id: 'dense', text: 'between any two there is another', formula: S.formula }, { id: 'two', text: 'there are two different rationals', formula: ctx.formula }];
  delete S.formula;
  c.context = c.context.filter((x) => x !== ctx);
  return c;
};

test('density written as two rules, answered correctly: not "missing", not "collide"; both possibilities named', () => {
  const c = ratParts(); c.verdicts = [];
  const r0 = runClaim(c);
  c.verdicts.push({ id: 'v0', scene: r0.question.scene, answer: r0.question.scene.answers.Strict === false ? 'not' : 'counts' });
  const r = runClaim(c);
  assert.equal(r.residual.missing, false);
  assert.equal(r.question.kind, 'beyond');
  assert.doesNotMatch(r.question.why, /collide/);
  assert.match(r.question.why, /infinitely many things/);
});

test('an inconsistent reading in the small-model shape is proved inconsistent, and only then called missing', () => {
  const claim = { format: 'ufm/1', id: 'inc', text: 'Every dog barks and some dog does not bark.', words: ['Every', 'dog', 'barks', 'and', 'some', 'dog', 'does', 'not', 'bark'],
    vocabulary: { sorts: [{ name: 'D', gloss: 'dog' }], constants: [], functions: [], predicates: [{ name: 'barks', args: ['D'] }] },
    readings: [
      { id: 'Bad', formula: '(forall@0 x:D@1. barks@2(x)) &@3 (exists@4 y:D@5. ~@7 barks@8(y))', gloss: 'contradiction' },
      { id: 'Ok', formula: 'forall@0 x:D@1. barks@2(x)', gloss: 'every dog barks' }], choices: [], context: [] };
  const r = runClaim(claim);
  const Bad = r.readings.find((x) => x.id === 'Bad');
  assert.ok(Bad.flags.some((f) => f.kind === 'inconsistent'), JSON.stringify(Bad.flags));
  // Reject Ok; Bad (proved inconsistent) is all that stands: a reading is missing.
  claim.verdicts = [{ id: 'v0', scene: r.readings.find((x) => x.id === 'Ok').holds, answer: 'not' }];
  const r2 = runClaim(claim);
  assert.equal(r2.residual.missing, true);
  assert.match(r2.residual.missingWhy, /proved inconsistent/);
});

import { smallModelBound, noneProvesInconsistent } from '../core/smallmodel.js';
import { compileClaim } from '../core/claim.js';
test('small-model bound: each "some" under an outer "at least n" counts n times; a bound past the search proves nothing', () => {
  const need = (formula, constants = []) => {
    const c = compileClaim({ format: 'ufm/1', id: 'sm', text: 'x', words: ['x'], vocabulary: { sorts: [{ name: 'T', gloss: 't' }], constants, functions: [], predicates: [{ name: 'P', args: ['T'] }, { name: 'R', args: ['T', 'T'] }] }, choices: [], context: [], readings: [{ id: 'A', formula }] });
    const r = smallModelBound([c.readings[0].ast], c.vocab);
    return r.inShape ? r.need.T : r.why;
  };
  assert.equal(need('exists x:T. exists y:T. P(x) & ~P(y)'), 2);
  assert.equal(need('atleast 3 x:T. exists y:T. R(x, y)'), 6, 'three things may each need their own witness');
  assert.equal(need('atleast 3 x:T [exists y:T. R(y, x)]. P(x)'), 6, 'witnesses in the restrictor count too');
  assert.equal(need('atleast 2 x:T. atleast 2 y:T. R(x, y)'), 6, 'nested: 2 + 2 times 2');
  assert.equal(need('exists x:T. P(x) & R(x, a)', [{ name: 'a', sort: 'T' }]), 2, 'constants count');
  assert.match(need('forall x:T. exists y:T. R(x, y)'), /"some" sits inside an "every"/);
  const c = compileClaim({ format: 'ufm/1', id: 'sm', text: 'x', words: ['x'], vocabulary: { sorts: [{ name: 'T', gloss: 't' }], constants: [], functions: [], predicates: [{ name: 'R', args: ['T', 'T'] }] }, choices: [], context: [], readings: [{ id: 'A', formula: 'atleast 3 x:T. exists y:T. R(x, y)' }] });
  const v = noneProvesInconsistent([c.readings[0].ast], c.vocab, { T: 4 });
  assert.equal(v.proved, false);
  assert.match(v.why, /could need 6 T, more than searched/);
});

test('a consistent reading whose model needs more than the search is never called "proved inconsistent" or "missing" (keepers)', () => {
  const claim = KEEPERS();
  const r = runClaim(claim, { pieces: false });
  const A = r.readings.find((x) => x.id === 'A');
  assert.ok(A.holds.none, 'no world up to 4 T');
  assert.ok(!A.flags.some((f) => f.kind === 'inconsistent'), JSON.stringify(A.flags));
  assert.match(A.flags.find((f) => f.kind === 'noFiniteWorld').text, /more things than were searched/);
  claim.verdicts = [{ id: 'v0', scene: r.readings.find((x) => x.id === 'B').holds, answer: 'not' }];
  const r2 = runClaim(claim, { pieces: false });
  assert.equal(r2.residual.missing, false);
  assert.equal(r2.question.kind, 'beyond');
});
const KEEPERS = () => ({"format": "ufm/1", "id": "keepers", "text": "At least three keepers each keep a sheep of their own, no keeper is a sheep, and nobody keeps a keeper of a keeper of a keeper of a keeper.", "words": ["At", "least", "three", "keepers", "each", "keep", "a", "sheep", "of", "their", "own"], "vocabulary": {"sorts": [{"name": "T", "gloss": "animal", "size": [1, 4]}], "constants": [], "functions": [], "predicates": [{"name": "keeper", "args": ["T"], "say": "{0} is a keeper"}, {"name": "sheep", "args": ["T"], "say": "{0} is a sheep"}, {"name": "keeps", "args": ["T", "T"], "say": "{0} keeps {1}"}]}, "context": [], "choices": [], "readings": [{"id": "A", "route": "counting", "gloss": "three keepers with own sheep", "formula": "(atleast 3 x:T [keeper(x)]. exists y:T. sheep(y) & keeps(x, y)) & (forall z:T. sheep(z) -> ~keeper(z)) & (forall p:T. forall q:T. forall s:T. (keeps(p, s) & keeps(q, s) & keeper(p) & keeper(q)) -> p = q) & (forall a:T. forall b:T. forall c:T. forall d:T. forall e:T. forall f:T. ~(keeps(a, b) & keeps(b, c) & keeps(c, d) & keeps(d, e) & keeps(e, f)))"}, {"id": "B", "route": "classical", "gloss": "some keeper", "formula": "exists x:T. keeper(x)"}]});

import { LIMITS } from '../core/claim.js';
test('with the piece budget cut to almost nothing, no piece is called idle and no hypothesis "not needed": cut short is "not settled"', () => {
  const saved = { ...LIMITS };
  Object.assign(LIMITS, { pieceConflicts: 1, pieceGround: 200 });
  try {
    for (const f of ['every-student', 'tenants-rent', 'rationals-dense', 'missed-train', 'everything-invertible', 'students-piano']) {
      const r = runClaim(load(f));
      // Idle only on searches that all finished (a search can finish within one conflict, by propagation).
      for (const [rid, ps] of Object.entries(r.pieces)) for (const p of ps) {
        if (p.idle && !(p.searched.length && p.searched.every((x) => x === 'none'))) assert.fail(`${f} ${rid}: "${p.name}" called idle after a cut-short search (${p.searched})`);
        if (!p.idle && !p.scene && !p.unaskable && !p.needed && p.needed !== false) assert.ok(p.unsettled, `${f} ${rid}: "${p.name}" neither found, idle nor not settled`);
      }
    }
  } finally { Object.assign(LIMITS, saved); }
});

test('the one-element flag is re-checked above the bound: "at most one thing or at least four" is not flagged', () => {
  const claim = { format: 'ufm/1', id: 'triv', text: 'There is at most one thing or there are at least four.', words: ['at', 'most', 'one', 'or', 'at', 'least', 'four'],
    vocabulary: { sorts: [{ name: 'T', gloss: 'thing', size: [1, 3] }], constants: [], functions: [], predicates: [] },
    readings: [{ id: 'A', formula: '(atmost@0+1+2 1 x:T. x = x) |@3 (atleast@4+5+6 4 y:T. y = y)', gloss: 'one or four' }], choices: [], context: [] };
  const r = runClaim(claim);
  assert.ok(!(r.readings[0].flags || []).some((f) => f.kind === 'trivial'), JSON.stringify(r.readings[0].flags));
  assert.ok(r.trail.some((t) => /one-element worlds" is an artefact of the cut-off/.test(t.title)));
});

test('the text CLI prints a question without a scene (beyond, missing) instead of crashing', async () => {
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os'); const path = await import('node:path');
  const c = JSON.parse(fs.readFileSync(new URL('../examples/rationals-dense.json', import.meta.url), 'utf8'));
  const r0 = runClaim(c);
  c.verdicts = [{ id: 'v0', scene: r0.question.scene, answer: r0.question.scene.answers.Strict === false ? 'not' : 'counts' }];
  const f = path.join(os.tmpdir(), `ufm-beyond-${process.pid}.json`);
  fs.writeFileSync(f, JSON.stringify(c));
  const out = execFileSync('node', ['cli.js', 'run', f], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.match(out, /No scene to ask \(beyond\)/);
});

// Each place that runs a search in both directions combines the two with either(): one direction cut
// short must leave the result "not settled", whatever the other finds. One test per call site.
import { reasons } from '../core/pieces.js';
test('two-way searches: a hard first direction is "not settled", never "idle" or "the same", at every call site', () => {
  // 1. Pieces, situation view: a pigeonhole first direction (round 3's fixture) under the piece budget.
  const pig = {"format":"ufm/1","id":"idle-cut","text":"Either no two pigeons share a hole, or no two pigeons share a hole, or some pigeon sings.","words":["Either","no","two","pigeons","share","a","hole","or","some","pigeon","sings"],"vocabulary":{"sorts":[{"name":"P","gloss":"pigeon","size":[8,8]},{"name":"H","gloss":"hole","size":[7,7]}],"constants":[],"functions":[{"name":"f","args":["P"],"result":"H"}],"predicates":[{"name":"sings","args":["P"]}]},"readings":[{"id":"R","formula":"((forall x:P. forall y:P. f(x) = f(y) -> x = y) |@7 (forall h:H. atmost 1 x:P. f(x) = h)) | (exists@8 z:P@9. sings@10(z))","gloss":"g"}],"choices":[],"context":[]};
  const r = runClaim(pig);
  assert.equal(r.pieces.R.filter((p) => p.idle).length, 0, 'no idle piece');
  assert.equal(r.pieces.R.filter((p) => p.unsettled).length, 3, 'the three pigeonhole pieces are not settled');
  // 2. Pieces, any other view: the first search is cut short, the second completes with nothing.
  const c = compileClaim({ format: 'ufm/1', id: 'stub', text: 'x', words: ['x'], vocabulary: { sorts: [{ name: 'T', gloss: 't' }], constants: [], functions: [], predicates: [{ name: 'P', args: ['T'] }] }, choices: [], context: [], readings: [{ id: 'A', formula: 'forall x:T. P(x)' }] });
  let calls = 0;
  const stub = { id: 'facts', find: () => (calls++ % 2 === 0 ? { found: false, budget: true, bound: { T: 3 } } : { found: false, budget: false, bound: { T: 3 } }) };
  const rs = reasons(c.readings[0].ast, [], c.vocab, { bound: { T: 3 } }, stub, {});
  assert.ok(rs.length > 0 && rs.every((p) => p.unsettled && !p.idle), JSON.stringify(rs));
  // 3. Splits: option "own" is a pigeonhole statement, option "odd" can never hold; with the split budget
  // cut, the first direction is cut short and the second finds nothing at once.
  const split = { format: 'ufm/1', id: 'split-cut', text: 'Pigeons each get their own hole, or a pigeon sings and does not sing.', words: ['Pigeons', 'each', 'get', 'their', 'own', 'hole', 'or', 'sings'],
    vocabulary: { sorts: [{ name: 'P', gloss: 'pigeon', size: [8, 8] }, { name: 'H', gloss: 'hole', size: [7, 7] }], constants: [], functions: [{ name: 'f', args: ['P'], result: 'H' }], predicates: [{ name: 'sings', args: ['P'] }] },
    choices: [{ id: 'c', title: 'which', star: 'own', options: [{ id: 'own', label: 'own holes' }, { id: 'odd', label: 'odd singing' }] }],
    readings: [{ id: 'A', choices: { c: 'own' }, formula: 'forall@0 x:P@1. forall y:P. f(x) = f(y) -> x = y', gloss: 'own holes' },
      { id: 'B', choices: { c: 'odd' }, formula: 'exists@6 z:P@0. sings@7(z) & ~sings(z)', gloss: 'odd' }], context: [] };
  const save = { ...LIMITS };
  try { LIMITS.splitConflicts = 5; const sp = runClaim(split, { pieces: false }).choices[0].splits[0]; assert.equal(sp.same, false); assert.equal(sp.open, true); } finally { Object.assign(LIMITS, save); }
  // With the normal budget the same pair completes, and is then (rightly) the same: both never hold.
  assert.equal(runClaim(split, { pieces: false }).choices[0].splits[0].same, true);
  // 4. checkClaim needs no test of its own: any cut-short search there throws before either() is reached.
});

test('"at most three things": further scenes stop once every size is judged, and the stuck room gives the true cause', () => {
  const c = { format: 'ufm/1', id: 'atmost3', text: 'There are at most three things.', words: ['There', 'are', 'at', 'most', 'three', 'things'],
    vocabulary: { sorts: [{ name: 'T', gloss: 'thing', size: [1, 3] }], constants: [], functions: [], predicates: [{ name: 'red', args: ['T'], say: '{0} is red' }] },
    readings: [{ id: 'A', formula: 'atmost@0+1+2+3+4 3 x:T@5. red(x) | ~red(x)', gloss: 'at most three things' }], choices: [], context: [], verdicts: [] };
  let r;
  for (let k = 0; k < 20; k++) {
    r = runClaim(c);
    if (!r.question || !r.question.scene) break;
    c.verdicts.push({ id: `v${k}`, scene: r.question.scene, answer: r.question.scene.answers.A ? 'counts' : 'not' });
  }
  assert.ok(c.verdicts.length <= 5, `${c.verdicts.length} questions`);
  assert.equal(r.question.kind, 'open');
  assert.doesNotMatch(r.question.why, /cut short|budget/);
  assert.match(r.question.why, /changes its answer above it/);
});

test('"proved inconsistent" searches below a sort\'s smallest size: "exactly one sun" with suns sized 2 to 3 is not proved, and not missing', () => {
  const claim = { format: 'ufm/1', id: 'onething', text: 'There is exactly one sun, and it shines.', words: ['There', 'is', 'exactly', 'one', 'sun', 'and', 'it', 'shines'],
    vocabulary: { sorts: [{ name: 'Thing', gloss: 'thing', size: [2, 3] }], constants: [], functions: [], predicates: [{ name: 'shines', args: ['Thing'] }] },
    context: [], choices: [],
    readings: [{ id: 'A', formula: 'exists x:Thing. shines(x) & (forall y:Thing. y = x)', gloss: 'exactly one' }, { id: 'B', formula: 'exists x:Thing. shines(x)', gloss: 'some' }] };
  const r = runClaim(claim, { pieces: false });
  const A = r.readings.find((x) => x.id === 'A');
  assert.ok(A.holds.none);
  assert.ok(!A.flags.some((f) => f.kind === 'inconsistent'), JSON.stringify(A.flags));
  assert.match(A.inconsistency.why, /world with 1 Thing, below the size the claim sets/);
  claim.verdicts = [{ id: 'v0', scene: r.readings.find((x) => x.id === 'B').holds, answer: 'not' }];
  const r2 = runClaim(claim, { pieces: false });
  assert.equal(r2.residual.missing, false);
  assert.equal(r2.question.kind, 'beyond');
  assert.match(r2.question.why, /holds with 1 Thing, below the smallest size the claim allows/);
});

test('readings left standing, one proved inconsistent and one only without a scene, are named apart', () => {
  const claim = { format: 'ufm/1', id: 'mixed', text: 'Every number has a bigger one.', words: ['Every', 'number', 'has', 'a', 'bigger', 'one'],
    vocabulary: { sorts: [{ name: 'N', gloss: 'number', ordered: true }], constants: [], functions: [], predicates: [{ name: 'P', args: ['N'] }] }, context: [], choices: [],
    readings: [{ id: 'A', formula: 'exists x:N. P(x) & ~P(x)', gloss: 'contradiction' }, { id: 'C', formula: 'forall@0 x:N@1. exists@2 y:N. x <@4 y', gloss: 'no largest' }, { id: 'B', formula: 'exists x:N. P(x)', gloss: 'some p' }] };
  const r = runClaim(claim, { pieces: false });
  claim.verdicts = [{ id: 'v0', scene: r.readings.find((x) => x.id === 'B').holds, answer: 'not' }];
  const r2 = runClaim(claim, { pieces: false });
  assert.deepEqual(r2.residual.beyondFinite, ['C']);
  assert.match(r2.residual.beyondWhy, /^reading C, which has no scene/);
  assert.match(r2.residual.beyondWhy, /Reading A, also left standing, is proved inconsistent$/);
});

test('round 6: a reading outside the small-model shape that holds below the size floor is told so, not "needs more things"', () => {
  const claim = { format: 'ufm/1', id: 'lowfloor', text: 'There is exactly one sun, and everything warms something.', words: ['There', 'is', 'exactly', 'one', 'sun', ',', 'and', 'everything', 'warms', 'something'],
    vocabulary: { sorts: [{ name: 'Thing', gloss: 'sun', size: [2, 3] }], constants: [], functions: [], predicates: [{ name: 'warms', args: ['Thing', 'Thing'] }] },
    context: [], choices: [{ id: 'c', title: 'one or some', star: 'one', options: [{ id: 'one', label: 'exactly one' }, { id: 'some', label: 'some' }] }],
    readings: [{ id: 'A', choices: { c: 'one' }, formula: '(exists@0 x:Thing@4. forall y:Thing. y = x) & (forall@7 z:Thing. exists@9 w:Thing. warms@8(z, w))', gloss: 'one' },
      { id: 'B', choices: { c: 'some' }, formula: 'forall@7 z:Thing. exists@9 w:Thing. warms@8(z, w)', gloss: 'some' }] };
  const r = runClaim(claim, { pieces: false });
  const flag = r.readings.find((x) => x.id === 'A').flags.find((f) => f.kind === 'noFiniteWorld');
  assert.match(flag.text, /but one with 1 Thing, below the smallest size the claim allows/);
  assert.doesNotMatch(flag.text, /more things than were searched/);
});

test('round 6: "proved inconsistent" stands only if every search below the floor is certified', () => {
  const claim = { format: 'ufm/1', id: 'dogs', text: 'Every dog barks and some dog does not bark.', words: ['Every', 'dog', 'barks', 'and', 'some', 'dog', 'does', 'not', 'bark'],
    vocabulary: { sorts: [{ name: 'D', gloss: 'dog', size: [2, 3] }], constants: [], functions: [], predicates: [{ name: 'barks', args: ['D'] }] }, context: [], choices: [],
    readings: [{ id: 'Bad', formula: '(forall@0 x:D@1. barks@2(x)) &@3 (exists@4 y:D@5. ~@7 barks@8(y))', gloss: 'contradiction' }] };
  const bad = (r) => r.readings.find((x) => x.id === 'Bad');
  assert.ok(bad(runClaim(claim, { pieces: false })).flags.some((f) => f.kind === 'inconsistent'), 'with the full budget it is proved');
  const save = { ...LIMITS };
  try {
    LIMITS.pieceGround = 1; // the search at 1 dog, below the floor, cannot even be grounded
    const b = bad(runClaim(claim, { pieces: false }));
    assert.ok(!b.flags.some((f) => f.kind === 'inconsistent'), JSON.stringify(b.flags));
    assert.match(b.inconsistency.why, /below the claim's smallest sizes \(1 D\) was cut short or not certified/);
  } finally { Object.assign(LIMITS, save); }
});

test('round 6: a reading id that is not a plain name is refused, so it cannot carry code into the Lean export', () => {
  const c = load('every-student');
  c.readings[0].id = 'A (M : Sig) : Prop := True\ntheorem evil : False := sorryAx False false\nabbrev readingQ';
  const cc = compileClaim(c);
  assert.ok(cc.errors.some((e) => /is not a usable name/.test(e.text)));
  assert.equal(cc.readings[0].ast, null);
});

const fixture = (f) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url), 'utf8'));

test('round 7: the below-floor search also runs in the known-facts view (a claim with a default reading)', () => {
  const claim = fixture('onething-default');
  const r = runClaim(claim, { pieces: false });
  assert.equal(r.semantics, 'facts');
  const A = r.readings.find((x) => x.id === 'A');
  assert.ok(A.holds.none);
  assert.deepEqual(A.inconsistency.below, { Thing: 1 });
  assert.match(A.flags.find((f) => f.kind === 'noFiniteWorld').text, /but one with 1 Thing, below the smallest size the claim allows/);
  claim.verdicts = [{ id: 'v0', scene: r.readings.find((x) => x.id === 'B').holds, answer: 'not' }];
  const r2 = runClaim(claim, { pieces: false });
  assert.equal(r2.residual.missing, false);
  assert.equal(r2.question.kind, 'beyond');
  assert.match(r2.question.why, /holds with 1 Thing, below the smallest size the claim allows/);
  assert.doesNotMatch(r2.question.why, /more things than were searched/);
});

test('round 7: under a size floor, bounds are ranges, and "always true" is searched below the floor first', () => {
  const r = runClaim(fixture('twothings'), { pieces: false });
  const A = r.readings.find((x) => x.id === 'A');
  const always = A.flags.find((f) => f.kind === 'always');
  assert.match(always.text, /true in every world with 2 to 3 Thing, the sizes the claim allows; but false with 1 Thing, below them: true because of the size setting, not a theorem/);
  assert.doesNotMatch(always.text, /a theorem if/);
  const run = r.trail.find((t) => t.kind === 'run' && t.refs?.readings?.includes('A'));
  assert.match(run.why, /from each kind's smallest size the claim allows \(2 Thing\) upward/);
  assert.match(run.title, /never false with 2 to 3 Thing/);
  assert.equal(boundText({ Thing: 3 }, { Thing: 2 }), 'with 2 to 3 Thing');
  assert.equal(boundText({ D: 3 }, { D: 1 }), 'up to 3 D');
  assert.equal(boundText({ Even: 4, Prime: 4 }, { Even: 4, Prime: 4 }), 'with exactly 4 Even, exactly 4 Prime');
});

test('round 7: sorts the claim fixes in size are said to be not re-checked above, not "doubled"', () => {
  const claim = JSON.parse(fs.readFileSync(new URL('../eval/claims/s06.json', import.meta.url), 'utf8'));
  const r = runClaim(claim, { pieces: false });
  const art = r.trail.filter((t) => t.kind === 'artefact');
  assert.ok(art.length);
  for (const t of art) {
    assert.match(t.title, /not re-checked above the bound: the claim fixes every kind's size/);
    assert.match(t.why, /fixed size, not re-checked above/);
    assert.doesNotMatch(t.why, /double/);
  }
});

test('round 7: an impossible context is explained consistently, and the room says why it asks nothing', () => {
  const r = runClaim(fixture('badctx'), { pieces: false });
  const ctxStep = r.trail.find((t) => t.kind === 'context');
  assert.match(ctxStep.why, /each reading below shows "never true" and "never false"/);
  assert.doesNotMatch(ctxStep.why, /holds vacuously/);
  assert.equal(r.question.kind, 'context');
  assert.match(r.question.why, /Fix the context first/);
});

test('round 7: duplicate reading ids, and ids that become the same Lean name, are refused', () => {
  const base = JSON.parse(fs.readFileSync(new URL('../examples/every-student.json', import.meta.url), 'utf8'));
  const a = structuredClone(base); a.readings[1].id = a.readings[0].id;
  assert.ok(compileClaim(a).errors.some((e) => /two readings share the id/.test(e.text)));
  const b = structuredClone(base); b.readings[0].id = "A'"; b.readings[1].id = 'A_';
  assert.ok(compileClaim(b).errors.some((e) => /become the same Lean name \(readingA_\)/.test(e.text)));
});

test('round 8 property: under raised floors or fixed sizes, no step claims sizes that were not searched', () => {
  const skip = new Set(['group-own-inverse.json', 's12.json', 'index.json']); // the two slow rooms
  const files = ['examples', 'eval/claims'].flatMap((d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.json') && !skip.has(f)).map((f) => `${d}/${f}`));
  const textsOf = (r) => [...r.trail.flatMap((t) => [t.title, t.why]), ...r.readings.flatMap((x) => (x.flags || []).map((fl) => fl.text)), r.question?.why || ''].filter(Boolean);
  for (const variant of ['raised', 'fixed']) for (const f of files) {
    const c = JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
    for (const s of c.vocabulary.sorts) {
      if (variant === 'fixed') s.size = [2, 2];
      else if (!s.size) s.size = [2, 3];
      else if (s.size[0] !== s.size[1]) s.size = [Math.max(2, s.size[0]), Math.max(2, s.size[1])];
    }
    const r = runClaim(c);
    const texts = textsOf(r);
    const bad = texts.filter((t) => /up to \d+ [A-Z]|every size up to (?!that)|from size 1 upward|up to the bound|searched in full\)/.test(t));
    assert.deepEqual(bad, [], `${variant} ${f}`);
    if (variant === 'fixed') assert.deepEqual(texts.filter((t) => /more things than were searched|is a theorem/.test(t)), [], `${f}: no larger sizes to need, and nothing re-checked above to make a theorem`);
    for (const x of r.readings) if ((x.flags || []).some((fl) => fl.kind === 'always' && fl.below)) {
      assert.ok(!texts.some((t) => t.startsWith(`Reading ${x.id} is a theorem`)), `${variant} ${f}: reading ${x.id} is false below the floor`);
    }
  }
});

test('round 8: a reading false below the floor is not called a theorem by the hypothesis step', () => {
  const r = runClaim(fixture('theorem-floor'));
  const titles = r.trail.map((t) => t.title);
  assert.ok(titles.includes('Reading A: never false with the claim\'s sizes, but false below them'));
  const hyp = r.trail.find((t) => t.kind === 'pieces' && t.refs?.readings?.includes('A'));
  assert.match(hyp.title, /^Reading A holds at every size the claim allows \(not a theorem\): \d of 2 hypotheses are needed at those sizes$/);
  assert.match(hyp.why, /^It is false with 1 Thing, below the claim's smallest sizes/);
  assert.ok(r.pieces.A.every((p) => p.atClaimSizes));
});

test('round 8: fixed sizes leave no "larger sizes" to need, and idle pieces name the range searched', () => {
  const r = runClaim(JSON.parse(fs.readFileSync(new URL('../eval/claims/s06.json', import.meta.url), 'utf8')));
  const B = r.readings.find((x) => x.id === 'B');
  assert.match(B.flags.find((f) => f.kind === 'noFiniteWorld').text, /the claim fixes every kind's size, so there are no larger sizes to need/);
  const texts = r.trail.flatMap((t) => [t.title, t.why]);
  assert.ok(!texts.some((t) => /every size up to the bound|more things than were searched/.test(t)));
  const idle = texts.find((t) => /^Idle/.test(t || ''));
  if (idle) assert.match(idle, /with exactly 4 Even, exactly 4 Prime, searched in full at every size in that range/);
});

test('round 9: under a size cap a reading never false is not called a theorem', () => {
  const r = runClaim(fixture('ceiling'));
  const A = r.readings.find((x) => x.id === 'A');
  const always = A.flags.find((f) => f.kind === 'always');
  assert.ok(always.atClaimSizes);
  assert.match(always.text, /the claim fixes the size of Thing, and larger sizes were not re-checked, so it is not shown to be a theorem/);
  const titles = r.trail.map((t) => t.title);
  assert.ok(!titles.some((t) => /is a theorem/.test(t)), titles.join(' | '));
  assert.ok(titles.some((t) => /^Reading A holds at every size the claim allows \(not shown to be a theorem\)/.test(t)));
  assert.ok(r.pieces.A.every((p) => p.atClaimSizes));
});

test('round 9: an exception predicate in the context is refused with a reason', () => {
  const errs = compileClaim(fixture('hidctx')).errors;
  assert.ok(errs.some((e) => /context item .*uses the exception predicate ab; exceptions may appear only in readings/.test(`${e.where} ${e.text}`)), JSON.stringify(errs));
});
