// The fast checker (watched literals) must agree with the plain one on every proof, valid or corrupted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from '../core/sat.js';
import { checkDRUP, checkDRUPNaive } from '../core/drup.js';

function rng(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }

test('fast and plain DRUP checkers agree on random formulas and corrupted proofs', () => {
  const r = rng(7);
  let unsat = 0, rejected = 0;
  for (let t = 0; t < 300; t++) {
    const n = 5 + Math.floor(r() * 25), m = Math.floor(n * (3.5 + r() * 2));
    const cls = Array.from({ length: m }, () => Array.from({ length: 3 }, () => (1 + Math.floor(r() * n)) * (r() < 0.5 ? 1 : -1)));
    const res = solve(n, cls, { log: true });
    if (res.sat !== false) continue;
    unsat++;
    assert.equal(checkDRUP(cls, res.proof).ok, true);
    assert.equal(checkDRUPNaive(cls, res.proof).ok, true);
    // Corrupt: drop a random clause from the input, or flip a literal in a random lemma.
    const bad = cls.slice(); bad.splice(Math.floor(r() * bad.length), 1);
    const proof2 = res.proof.map((c) => c.slice());
    const i = Math.floor(r() * proof2.length);
    if (proof2[i].length) proof2[i][0] = -proof2[i][0];
    for (const [c, p] of [[bad, res.proof], [cls, proof2], [cls, res.proof.slice(0, -1)]]) {
      const a = checkDRUP(c, p).ok, b = checkDRUPNaive(c, p).ok;
      assert.equal(a, b);
      if (!a) rejected++;
    }
  }
  assert.ok(unsat > 50, `enough unsatisfiable cases (${unsat})`);
  assert.ok(rejected > 50, `corrupted proofs are rejected (${rejected})`);
});
