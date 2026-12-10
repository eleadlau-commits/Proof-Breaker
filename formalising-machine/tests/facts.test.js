// Default readings: the minimisation loop against brute force, and the "Birds fly" loop.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compileClaim, runClaim } from '../core/claim.js';
import { follows, factsSemantics } from '../core/facts.js';
import { allWorlds } from '../core/naive.js';
import { evaluate } from '../core/world.js';
import { tuples, key } from '../core/world.js';

const claim = JSON.parse(fs.readFileSync(new URL('../examples/birds-fly.json', import.meta.url)));

// Brute-force circumscription: every world (hidden predicates included) that satisfies the theory and
// the known facts, keep those with a subset-minimal exception set, and check the conclusion in all.
function bruteFollows(reading, ctx, vocab, sizes, fixed, facts, concl, minimise) {
  const ws = [...allWorlds(vocab, sizes)].filter((w) =>
    [...ctx, reading].every((f) => evaluate(f, w, vocab)) &&
    [...fixed].every((p) => tuples(vocab.predicates.find((x) => x.name === p).args, sizes).every((t) => w.preds[p].has(key(t)) === facts[p].has(key(t)))));
  const ab = (w) => new Set(minimise.flatMap((p) => [...w.preds[p]].map((k) => `${p}:${k}`)));
  const sub = (a, b) => [...a].every((x) => b.has(x));
  const minimal = ws.filter((w) => !ws.some((v) => { const A = ab(v), B = ab(w); return A.size < B.size && sub(A, B); }));
  return minimal.every((w) => w.preds[concl.pred].has(key(concl.args)) === (concl.value !== false));
}

test('minimisation loop agrees with brute-force circumscription', () => {
  const c = compileClaim(claim);
  const ctx = c.context.map((x) => x.ast);
  let n = 0;
  for (const r of c.readings) for (const size of [1, 2, 3]) {
    const sizes = { Bird: size };
    for (let mask = 0; mask < 1 << size; mask++) {
      const facts = { penguin: new Set([...Array(size).keys()].filter((i) => mask & (1 << i)).map(String)) };
      for (let b = 0; b < size; b++) {
        const concl = { pred: 'flies', args: [b], value: true };
        const scene = { kind: 'facts', sizes, facts, fixed: ['penguin'], conclusion: concl };
        const got = follows(r.ast, { minimise: r.minimise, fixed: ['penguin'] }, ctx, c.vocab, scene);
        const want = bruteFollows(r.ast, ctx, c.vocab, sizes, new Set(['penguin']), facts, concl, r.minimise);
        assert.equal(got, want, `${r.id} size ${size} penguins ${mask} bird ${b}`);
        n++;
      }
    }
  }
  assert.ok(n > 40);
});

test('"Birds fly": each intended reading is reached in at most two questions', () => {
  for (const intended of ['All', 'Most', 'Normally']) {
    const c = structuredClone(claim); c.verdicts = [];
    let asked = 0;
    for (;;) {
      const r = runClaim(c);
      const live = r.readings.filter((x) => !r.verdictStatus[x.id].contradicted.length).map((x) => x.id);
      if (live.length === 1) { assert.deepEqual(live, [intended]); break; }
      const q = r.question;
      assert.equal(q.kind, 'choice');
      c.verdicts.push({ id: `v${asked}`, scene: q.scene, answer: q.scene.answers[intended] ? 'counts' : 'not' });
      asked++;
      assert.ok(asked <= 2, `${intended} needed more than two questions`);
    }
  }
});

test('known facts: knowing nothing against Tweety, only the default reading concludes Tweety flies', () => {
  const c = compileClaim(claim);
  const ctx = c.context.map((x) => x.ast);
  const R = (id) => c.readings.find((r) => r.id === id);
  const T = (r, want) => ({ reading: r.ast, want, minimise: r.minimise, fixed: ['penguin'] });
  const s = factsSemantics.find([T(R('Most'), false), T(R('Normally'), true)], ctx, c.vocab, { kinds: ['facts'] });
  assert.ok(s.found);
  assert.equal(s.scene.kind, 'facts');
  assert.ok(!s.scene.facts.penguin.has(String(s.scene.conclusion.args[0])), 'the conclusion is about a bird not known to be a penguin');
});

test('soft elimination: weights follow the verdicts, and a missing reading is flagged', () => {
  const c = structuredClone(claim); c.verdicts = [];
  let r = runClaim(c);
  const q1 = r.question.scene;
  c.verdicts.push({ id: 'v1', scene: q1, answer: 'counts' }); // only Normally says yes
  r = runClaim(c);
  assert.equal(r.residual.leading, 'Normally');
  assert.ok(r.residual.surviving[0].weight > 0.9);
  assert.equal(r.residual.missing, false);
  // Now judge a scene Normally counts as not counting: every reading contradicts a verdict.
  const s = r.readings.find((x) => x.id === 'Normally').holds;
  c.verdicts.push({ id: 'v2', scene: s, answer: 'doesnt' });
  r = runClaim(c);
  assert.equal(r.residual.missing, true);
  assert.equal(r.question.kind, 'missing');
  assert.equal(r.verdictScenes.length, 2);
});

// A search cut short has settled nothing, wherever its result is used.
import { FACTS_LIMITS } from '../core/facts.js';
const NEVER_ETC = /never (true|false)|are the same|; \d+ idle|is not load-bearing/;

test('with the known-facts view cut to almost nothing, no "never", "same", "idle" or "not load-bearing" appears anywhere', () => {
  const saved = { ...FACTS_LIMITS };
  Object.assign(FACTS_LIMITS, { worlds: 1, factSets: 1, enumerate: 4 });
  try {
    for (const f of ['examples/birds-fly.json', 'eval/claims/s08.json', 'eval/claims/s12.json']) {
      const c = JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
      const r = runClaim(c);
      assert.equal(r.semantics, 'facts', f);
      const bad = r.trail.filter((s) => s.mark === 'checked' && NEVER_ETC.test(s.title)).map((s) => s.title);
      assert.deepEqual(bad, [], `${f}: a cut-short search read as a finding`);
      for (const x of r.readings) for (const k of ['holds', 'fails']) assert.ok(!x[k].none, `${f} reading ${x.id} ${k}: "none" from a cut-short search`);
      for (const ch of r.choices) for (const s of ch.splits) assert.ok(!s.same, `${f}: split "same" from a cut-short search`);
      for (const cx of r.context) assert.notEqual(cx.loadBearing, false, `${f}: context ${cx.id} "not load-bearing" from a cut-short search`);
    }
  } finally { Object.assign(FACTS_LIMITS, saved); }
});

test('"at most two birds" beside a default reading: size 3 is too large to enumerate, so the room says "not settled", not "never false"', () => {
  const claim = { format: 'ufm/1', id: 'kf', text: 'There are at most two birds, and birds normally like each other.', words: ['at', 'most', 'two', 'birds', 'normally', 'like'],
    vocabulary: { sorts: [{ name: 'Bird', gloss: 'bird', size: [1, 3] }], constants: [], functions: [], predicates: [{ name: 'likes', args: ['Bird', 'Bird'] }, { name: 'sees', args: ['Bird', 'Bird'] }, { name: 'ab', args: ['Bird'] }] },
    choices: [{ id: 'n', title: 'how many', star: 'two', options: [{ id: 'two', label: 'two' }, { id: 'three', label: 'three' }] }],
    readings: [
      { id: 'X', choices: { n: 'two' }, formula: 'atmost@0+1+2 2 x:Bird@3. x = x', gloss: 'at most two birds' },
      { id: 'Y', choices: { n: 'three' }, formula: 'atmost@0+1+2 3 x:Bird@3. x = x', gloss: 'at most three birds' },
      { id: 'D', route: 'default', formula: 'forall@4 x:Bird. forall y:Bird. ~ab(x) -> likes@5(x, y)', gloss: 'normally', minimise: ['ab'] }],
    context: [] };
  const r = runClaim(claim);
  const X = r.readings.find((x) => x.id === 'X');
  assert.ok(!X.fails.none, 'never "never false"');
  assert.ok(X.fails.open, '"not settled": 2^18 worlds at size 3 is more than the view enumerates');
  assert.ok(r.trail.some((t) => /Reading X: can be true, not settled whether it can be false/.test(t.title)));
  assert.ok(r.choices[0].splits.every((s) => !s.same), '"two" and "three" are never called the same');
  // After one answer, nothing more can be asked; the room says why, rather than that everything is settled.
  claim.verdicts = [{ id: 'v0', scene: r.question.scene, answer: 'counts' }];
  const r2 = runClaim(claim);
  assert.equal(r2.question.kind, 'open');
  assert.match(r2.question.why, /not finished: \d+ searches were cut short \(whether reading X can be false/);
  assert.ok(r2.trail.some((t) => t.mark === 'open' && /cut short/.test(t.title)));
});

test('a reading the known-facts view cannot ask about (a hidden exception, nothing known) has its pieces marked "cannot be asked about here", not idle', () => {
  const claim = { format: 'ufm/1', id: 'ua', text: 'Birds normally sing.', words: ['Birds', 'normally', 'sing'],
    vocabulary: { sorts: [{ name: 'B', gloss: 'bird', size: [1, 2] }], constants: [], functions: [], predicates: [{ name: 'sings', args: ['B'] }, { name: 'ab', args: ['B'] }] },
    readings: [{ id: 'N', route: 'default', formula: 'forall@0 x:B@0. ~ab@1(x) -> sings@2(x)', gloss: 'normally', minimise: ['ab'] }], choices: [], context: [] };
  const r = runClaim(claim);
  const ps = r.pieces.N;
  assert.ok(ps.length && ps.every((p) => !p.idle));
  assert.ok(ps.some((p) => p.unaskable));
  assert.ok(r.trail.some((t) => /cannot be asked about here/.test(t.title)));
});
