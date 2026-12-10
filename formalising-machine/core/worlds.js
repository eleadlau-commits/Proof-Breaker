// World queries: the "run" step. Each query asks for a small world where some formulas hold, trying
// sizes from 1 upward. A world found is re-checked by direct evaluation; "none" can be certified by
// the independent DRUP checker.

import { Grounder, BudgetError } from './ground.js';
import { solve } from './sat.js';
import { checkDRUP } from './drup.js';
import { evaluate } from './world.js';

export const DEFAULT_BOUND = 3;

export const not = (a) => ({ t: 'not', a });
export const and = (...xs) => xs.filter(Boolean).reduce((a, b) => (a ? { t: 'and', a, b } : b), null) || { t: 'true' };

// Size vectors for the sorts, smallest total first. A sort's `size` ([min, max]) wins over the bound.
export function sizeVectors(vocab, bound = DEFAULT_BOUND, overrides = {}, cap = Infinity) {
  const ranges = vocab.sorts.map((s) => {
    const r = overrides[s.name] ?? s.size ?? [1, bound];
    return [s.name, r[0], Math.max(r[0], Math.min(r[1], cap))];
  });
  let out = [{}];
  for (const [name, lo, hi] of ranges) {
    const next = [];
    for (const v of out) for (let k = lo; k <= hi; k++) next.push({ ...v, [name]: k });
    out = next;
  }
  const total = (v) => Object.values(v).reduce((a, b) => a + b, 0);
  return out.sort((a, b) => total(a) - total(b) || JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

// Find a world where every formula holds. Returns
//   { found: true, world, sizes, tried }               or
//   { found: false, bound, tried, certified, budget }  (certified: every size's "none" checked by DRUP)
export function findWorld(vocab, formulas, { bound = DEFAULT_BOUND, sizes = null, certify = false, budget, cap = Infinity, maxConflicts } = {}) {
  const vectors = sizes ? [sizes] : sizeVectors(vocab, bound, {}, cap);
  const tried = [];
  let certified = true; let overBudget = false;
  for (const sz of vectors) {
    let g;
    try {
      g = new Grounder(vocab, sz, budget ? { budget } : {});
      for (const f of formulas) g.assert(g.formula(f));
    } catch (e) {
      if (e instanceof BudgetError) { tried.push({ sizes: sz, result: 'budget' }); overBudget = true; certified = false; continue; }
      throw e;
    }
    const r = solve(g.n, g.clauses, maxConflicts ? { log: certify, maxConflicts } : { log: certify });
    if (r.sat === null) { tried.push({ sizes: sz, result: 'budget' }); overBudget = true; certified = false; continue; }
    if (r.sat) {
      const world = g.decode(r.model);
      for (const f of formulas) {
        if (!evaluate(f, world, vocab)) throw new Error('internal error: the solver returned a world where a formula fails; grounding and evaluation disagree');
      }
      tried.push({ sizes: sz, result: 'found' });
      return { found: true, world, sizes: sz, tried };
    }
    let ok = false;
    if (certify) ok = checkDRUP(g.clauses, r.proof).ok;
    if (!ok) certified = false;
    tried.push({ sizes: sz, result: 'none', certified: ok, vars: g.n, clauses: g.clauses.length });
  }
  return { found: false, bound: describeBound(vectors), tried, certified: certify && certified, budget: overBudget };
}

export function describeBound(vectors) {
  const max = {};
  for (const v of vectors) for (const [k, n] of Object.entries(v)) max[k] = Math.max(max[k] ?? 0, n);
  return max;
}

export function boundText(bound) {
  const parts = Object.entries(bound).map(([s, n]) => `${n} ${s}`);
  return parts.length ? `up to ${parts.join(', ')}` : 'at every size tried';
}
