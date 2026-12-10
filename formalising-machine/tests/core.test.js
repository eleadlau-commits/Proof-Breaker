import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, print, anchorsOf } from '../core/syntax.js';
import { normaliseVocab, compile, checkVocab } from '../core/vocab.js';
import { solve } from '../core/sat.js';
import { checkDRUP } from '../core/drup.js';
import { findWorld, not } from '../core/worlds.js';
import { naiveSatisfiable } from '../core/naive.js';
import { Grounder } from '../core/ground.js';

const V = normaliseVocab({
  sorts: [{ name: 'S' }, { name: 'T' }],
  constants: [{ name: 'c', sort: 'S' }],
  functions: [{ name: 'f', args: ['S'], result: 'T' }],
  predicates: [{ name: 'p', args: ['S'] }, { name: 'q', args: ['S', 'T'] }, { name: 'r', args: ['T'] }],
});

test('parse and print round-trip, with anchors', () => {
  const src = 'forall@0 x:S@1. exists@3 y:T@4. q@2(x, y)';
  const f = parse(src);
  assert.equal(print(f, { anchors: true }), src);
  assert.deepEqual([...anchorsOf(f).keys()].sort(), [0, 1, 2, 3, 4]);
});

test('the compiler catches unknown names, wrong sorts and arities', () => {
  assert.deepEqual(compile('forall x:S. p(x)', V).errors, []);
  assert.match(compile('forall x:S. q(x, x)', V).errors[0], /should be a T/);
  assert.match(compile('forall x:S. zz(x)', V).errors[0], /unknown predicate/);
  assert.match(compile('p(c, c)', V).errors[0], /takes 1/);
  assert.match(compile('forall x:S. x < x', V).errors[0], /ordered/);
  assert.deepEqual(checkVocab(V), []);
});

test('the SAT solver and the DRUP checker agree on a pigeonhole formula', () => {
  // 4 pigeons, 3 holes: unsatisfiable.
  const v = (i, j) => i * 3 + j + 1;
  const cls = [];
  for (let i = 0; i < 4; i++) cls.push([v(i, 0), v(i, 1), v(i, 2)]);
  for (let j = 0; j < 3; j++) for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) cls.push([-v(a, j), -v(b, j)]);
  const r = solve(12, cls);
  assert.equal(r.sat, false);
  assert.equal(checkDRUP(cls, r.proof).ok, true);
  // A forged proof is rejected.
  assert.equal(checkDRUP(cls, [[]]).ok, false);
});

test('grounding agrees with the naive evaluator on every query (the trusted base is cross-checked)', () => {
  const formulas = [
    'forall x:S. exists y:T. q(x, y)', 'exists y:T. forall x:S. q(x, y)', 'p(c) & ~r(f(c))',
    'most x:S. p(x)', 'atleast 2 x:S [p(x)]. exists y:T. q(x, y)', 'exactly 1 y:T. r(y)', 'share 0.5 x:S. p(x)',
    'forall x:S. f(x) = f(c) -> p(x)', 'no x:S. p(x) & q(x, f(x))', 'forall x:S. forall z:S. x = z',
  ].map((s) => parse(s));
  for (const f of formulas) for (const g of formulas) {
    for (const sizes of [{ S: 1, T: 1 }, { S: 2, T: 1 }, { S: 2, T: 2 }]) {
      const query = [f, not(g)];
      const naive = naiveSatisfiable(V, query, sizes) !== null;
      const r = findWorld(V, query, { sizes, certify: true });
      assert.equal(r.found, naive, `${print(f)} and not ${print(g)} at ${JSON.stringify(sizes)}`);
      if (!r.found) assert.equal(r.certified, true);
    }
  }
});

test('the grounding budget stops a query instead of running away', () => {
  assert.throws(() => { const g = new Grounder(V, { S: 3, T: 3 }, { budget: 10 }); g.assert(g.formula(parse('forall x:S. exists y:T. q(x, y)'))); }, /budget/);
});

test('"raises" (a higher rate among the group than among the rest) grounds as it evaluates', async () => {
  const { compile } = await import('../core/vocab.js');
  const { findWorld } = await import('../core/worlds.js');
  const { naiveSatisfiable } = await import('../core/naive.js');
  const vocab = { sorts: [{ name: 'P' }], constants: [], functions: [], predicates: [{ name: 'a', args: ['P'] }, { name: 'b', args: ['P'] }] };
  const fs = ['raises x:P [a(x)]. b(x)', '~(raises x:P [a(x)]. b(x))', '(raises x:P [a(x)]. b(x)) & (raises x:P [b(x)]. a(x))', '(raises x:P [a(x)]. b(x)) & forall x:P. b(x)'];
  for (const src of fs) for (const n of [1, 2, 3, 4]) {
    const { formula: f, errors } = compile(src, vocab);
    assert.deepEqual(errors, []);
    const got = findWorld(vocab, [f], { sizes: { P: n }, certify: n <= 2 }).found;
    assert.equal(got, !!naiveSatisfiable(vocab, [f], { P: n }), `${src} at size ${n}`);
  }
});
