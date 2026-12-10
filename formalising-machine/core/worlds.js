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
export function findWorld(vocab, formulas, { bound = DEFAULT_BOUND, sizes = null, certify = false, budget, cap = Infinity, maxConflicts, exclude = [] } = {}) {
  const vectors = sizes ? [sizes] : sizeVectors(vocab, bound, {}, cap);
  const tried = [];
  let certified = true; let overBudget = false;
  for (const sz of vectors) {
    let g;
    try {
      g = new Grounder(vocab, sz, budget ? { budget } : {});
      for (const f of formulas) g.assert(g.formula(f));
      // Excluded worlds (scenes already judged): the world found must differ from each in some fact.
      for (const w of exclude) if (sameSizes(w.sizes, sz)) g.add(differsFrom(g, vocab, w));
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

const sameSizes = (a, b) => vocabKeys(a, b).every((k) => (a[k] ?? 0) === (b[k] ?? 0));
const vocabKeys = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])];
// A clause saying "not exactly this world": some predicate fact, constant or function value differs.
function differsFrom(g, vocab, w) {
  const lits = [];
  for (const [name, v] of g.atoms) {
    let m;
    if ((m = /^([^:=]+)=(\d+)$/.exec(name))) { if (w.consts?.[m[1]] === Number(m[2])) lits.push(-v); }
    else if ((m = /^([^:]+):([\d,]*)=(\d+)$/.exec(name))) { if (w.funcs?.[m[1]]?.[m[2]] === Number(m[3])) lits.push(-v); }
    else if ((m = /^([^:]+):([\d,]*)$/.exec(name)) && w.preds?.[m[1]]) lits.push(setHas(w.preds[m[1]], m[2]) ? -v : v);
  }
  return lits;
}
const setHas = (s, k) => (s instanceof Set ? s.has(k) : Array.isArray(s) ? s.map(String).includes(k) : false);

// One result from two searches ("this way round, or that way round"): found if either found; cut short
// if neither found and either was cut short; "none" only when both searched in full; certified only
// when both were. Every place that asks two searches the same question goes through this, so one
// search's truncation can never be hidden by the other's "none".
export function either(a, b) {
  if (a.found) return { ...a, first: true };
  if (b.found) return { ...b, first: false };
  return { found: false, bound: a.bound || b.bound, budget: !!(a.budget || b.budget), certified: !!(a.certified && b.certified), tried: [...(a.tried || []), ...(b.tried || [])], cut: a.cut || b.cut };
}

export function describeBound(vectors) {
  const max = {};
  for (const v of vectors) for (const [k, n] of Object.entries(v)) max[k] = Math.max(max[k] ?? 0, n);
  return max;
}

// The sizes searched, in words. `floors` (a sort's smallest size, from floorsOf) turns "up to 3 Thing" into
// "with 2 to 3 Thing" when sizes below 2 were not searched, so a bound never claims more than was searched.
export function boundText(bound, floors = {}) {
  const entries = Object.entries(bound || {});
  if (!entries.length) return 'at every size tried';
  if (!entries.some(([s]) => (floors[s] ?? 1) > 1)) return `up to ${entries.map(([s, n]) => `${n} ${s}`).join(', ')}`;
  return `with ${entries.map(([s, n]) => { const f = floors[s] ?? 1; return f >= n ? `exactly ${n} ${s}` : `${f} to ${n} ${s}`; }).join(', ')}`;
}
export const floorsOf = (vocab) => Object.fromEntries((vocab?.sorts || []).map((s) => [s.name, s.size ? s.size[0] : 1]));

// The cut-off artefact check. A "none up to the bound" may be an artefact of the bound ("at most 3
// things" never fails up to 3). Exactly what is re-searched:
//   1. each growable sort at one size above its bound, with every other sort at every size from its
//      minimum to its bound ("at most 3 apples or at least 2 boxes" fails at 4 apples and 1 box);
//   2. every growable sort together at double, then four times, its bound.
// A world found means the "none" was an artefact. Sorts whose size the claim fixes exactly are kept. A
// search over the grounding or conflict budget makes the check unsettled for that size and stops the
// doubling. Nothing beyond these sizes is claimed.
export const ARTEFACT_FACTORS = [2, 4];
export const ARTEFACT_COMBOS = 27;
export function artefactCheck(vocab, formulas, { bound = DEFAULT_BOUND, budget = 150_000, maxConflicts = 20_000 } = {}) {
  const range = (s) => s.size ?? [1, bound];
  const growable = vocab.sorts.filter((s) => { const r = range(s); return r[0] !== r[1]; });
  const out = { tried: [], artefact: null, unsettled: false, covers: [] };
  const plan = [];
  // 1. one sort one size up, the others at every size up to their bound
  // With many sorts, every combination of the others is costly (k sorts of bound b give k × b^(k−1)
  // searches); past ARTEFACT_COMBOS the other sorts take only their smallest and largest sizes, and the
  // step says so.
  const full = growable.length && growable.every((g) => vocab.sorts.filter((s) => s !== g).reduce((a, s) => a * (range(s)[1] - range(s)[0] + 1), 1) <= ARTEFACT_COMBOS);
  for (const g of growable) {
    let combos = [{}];
    for (const s of vocab.sorts) {
      const r = range(s);
      const vals = s === g ? [r[1] + 1] : full ? Array.from({ length: r[1] - r[0] + 1 }, (_, k) => r[0] + k) : [...new Set([r[0], r[1]])];
      combos = combos.flatMap((c) => vals.map((v) => ({ ...c, [s.name]: v })));
    }
    for (const sizes of combos) plan.push({ label: `one more ${g.name}`, sizes });
  }
  if (growable.length) out.covers.push(`each of ${growable.map((s) => s.name).join(', ')} one above its bound, with the others ${full ? 'at every size in their range' : 'at their smallest and largest sizes only (too many combinations to try them all)'}`);
  // 2. all together, doubled
  if (growable.length) for (const k of ARTEFACT_FACTORS) {
    const sizes = Object.fromEntries(vocab.sorts.map((s) => { const r = range(s); return [s.name, r[0] === r[1] ? r[0] : k * r[1]]; }));
    plan.push({ label: k === 2 ? 'double' : `${k} times`, sizes, doubling: true });
  }
  const fixed = vocab.sorts.filter((s) => !growable.includes(s));
  if (fixed.length) out.covers.push(`${fixed.map((s) => s.name).join(', ')}: fixed size, not re-checked above`);
  if (growable.length) out.covers.push(`all of them at ${ARTEFACT_FACTORS.map((k) => (k === 2 ? 'double' : `${k} times`)).join(' and ')} the bound`);
  let doublingStopped = false;
  for (const step of plan) {
    if (step.doubling && doublingStopped) continue;
    if (out.tried.some((t) => JSON.stringify(t.sizes) === JSON.stringify(step.sizes))) continue;
    const w = findWorld(vocab, formulas, { sizes: step.sizes, budget, maxConflicts });
    out.tried.push({ label: step.label, sizes: step.sizes, result: w.found ? 'found' : w.budget ? 'budget' : 'none' });
    if (w.found) { out.artefact = { sizes: step.sizes, world: w.world }; break; }
    if (w.budget) { out.unsettled = true; if (step.doubling) doublingStopped = true; }
  }
  return out;
}
