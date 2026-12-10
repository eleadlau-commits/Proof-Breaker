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

// The cut-off artefact check. A "none up to the bound" may be an artefact of the bound ("at most 3
// things" never fails up to 3). Re-search at one size above each sort's bound, and at double it; a world
// found there means the "none" was an artefact. Sorts whose size the claim fixes exactly are kept.
export function artefactCheck(vocab, formulas, { bound = DEFAULT_BOUND, budget = 150_000, maxConflicts = 20_000 } = {}) {
  const grow = (f) => Object.fromEntries(vocab.sorts.map((s) => {
    const r = s.size ?? [1, bound];
    return [s.name, r[0] === r[1] ? r[0] : f(r[1])];
  }));
  const out = { tried: [], artefact: null, unsettled: false };
  // One more, then keep doubling until a world appears or the problem outgrows the budget.
  const steps = [['one more', (h) => h + 1]];
  for (let k = 2; k <= 64; k *= 2) steps.push([k === 2 ? 'double' : `${k} times`, (h) => k * h]);
  for (const [label, f] of steps) {
    const sizes = grow(f);
    if (out.tried.some((t) => JSON.stringify(t.sizes) === JSON.stringify(sizes))) continue;
    const w = findWorld(vocab, formulas, { sizes, budget, maxConflicts });
    out.tried.push({ label, sizes, result: w.found ? 'found' : w.budget ? 'budget' : 'none' });
    if (w.found) { out.artefact = { sizes, world: w.world }; break; }
    if (w.budget) { out.unsettled = out.tried.length === 1 || out.tried.every((t) => t.result === 'budget'); break; }
  }
  return out;
}
