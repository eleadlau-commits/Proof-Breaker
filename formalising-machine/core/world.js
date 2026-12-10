// A world: a finite situation. Things of each sort are numbered 0..n-1; constants name things;
// functions give a thing for each tuple; predicates hold of some tuples. Ordered sorts carry the
// order of their numbering (0 < 1 < 2 …).
//
// { sizes: { Student: 2 }, consts: { tom: 1 }, funcs: { mul: { '0,1': 1 } }, preds: { read: Set{'0,1'} } }
//
// `evaluate` decides a formula in a world directly, with no solver. It is used to re-check every world
// the solver returns, to compute verdicts and minimal pairs, and as the naive cross-check of grounding.

import { parse } from './syntax.js';
import { lookup } from './vocab.js';

export const key = (args) => args.join(',');

export function emptyWorld(sizes) {
  return { sizes: { ...sizes }, consts: {}, funcs: {}, preds: {} };
}

export function cloneWorld(w) {
  const preds = {};
  for (const [p, s] of Object.entries(w.preds)) preds[p] = new Set(s);
  const funcs = {};
  for (const [f, m] of Object.entries(w.funcs)) funcs[f] = { ...m };
  return { sizes: { ...w.sizes }, consts: { ...w.consts }, funcs, preds };
}

// JSON-safe form (Sets become sorted arrays) and back.
export function worldToJSON(w) {
  const preds = {};
  for (const [p, s] of Object.entries(w.preds)) preds[p] = [...s].sort();
  return { sizes: w.sizes, consts: w.consts, funcs: w.funcs, preds };
}
export function worldFromJSON(j) {
  const preds = {};
  for (const [p, a] of Object.entries(j.preds || {})) preds[p] = new Set(a);
  return { sizes: { ...j.sizes }, consts: { ...(j.consts || {}) }, funcs: JSON.parse(JSON.stringify(j.funcs || {})), preds };
}

// All tuples over the given sorts' sizes.
export function tuples(sorts, sizes) {
  let out = [[]];
  for (const s of sorts) {
    const n = sizes[s] ?? 0;
    const next = [];
    for (const t of out) for (let i = 0; i < n; i++) next.push([...t, i]);
    out = next;
  }
  return out;
}

const defCache = new WeakMap();
function definitions(vocab) {
  if (defCache.has(vocab)) return defCache.get(vocab);
  const m = new Map();
  for (const p of vocab.predicates) if (p.def) m.set(p.name, { params: p.def.params || [], body: parse(p.def.body, p.def.params || []) });
  defCache.set(vocab, m);
  return m;
}

// Three-valued evaluation is not needed here: undefined function values do not arise, because every
// function is total in a world. (Cut-off arithmetic is handled by the maths stand-in route.)
export function evaluate(f, world, vocab, env = new Map()) {
  const L = lookup(vocab);
  const defs = definitions(vocab);
  const term = (t, env) => {
    switch (t.t) {
      case 'var': return env.get(t.name);
      case 'name': case 'const': {
        if (env.has(t.name)) return env.get(t.name);
        const v = world.consts[t.name];
        if (v === undefined) throw new Error(`the world gives no value for constant ${t.name}`);
        return v;
      }
      case 'app': {
        const args = t.args.map((a) => term(a, env));
        const v = world.funcs[t.name]?.[key(args)];
        if (v === undefined) throw new Error(`the world gives no value for ${t.name}(${args})`);
        return v;
      }
      default: throw new Error(`not a term: ${t.t}`);
    }
  };
  const count = (n, env, restrict, body, v, sort) => {
    let r = 0, both = 0;
    const size = world.sizes[sort] ?? 0;
    for (let e = 0; e < size; e++) {
      const inner = new Map(env); inner.set(v, e);
      const inR = restrict ? ev(restrict, inner) : true;
      if (inR) { r++; if (ev(body, inner)) both++; }
    }
    return { r, both, size };
  };
  const ev = (f, env) => {
    switch (f.t) {
      case 'true': return true;
      case 'false': return false;
      case 'atom': {
        const args = f.args.map((a) => term(a, env));
        const d = defs.get(f.p);
        if (d) return ev(d.body, new Map(d.params.map((p, i) => [p, args[i]])));
        return world.preds[f.p]?.has(key(args)) ?? false;
      }
      case 'eq': return term(f.a, env) === term(f.b, env);
      case 'lt': return term(f.a, env) < term(f.b, env);
      case 'le': return term(f.a, env) <= term(f.b, env);
      case 'not': return !ev(f.a, env);
      case 'and': return ev(f.a, env) && ev(f.b, env);
      case 'or': return ev(f.a, env) || ev(f.b, env);
      case 'imp': return !ev(f.a, env) || ev(f.b, env);
      case 'iff': return ev(f.a, env) === ev(f.b, env);
      case 'q': {
        const size = world.sizes[f.sort] ?? 0;
        if (f.q === 'forall' || f.q === 'exists' || f.q === 'no') {
          for (let e = 0; e < size; e++) {
            const inner = new Map(env); inner.set(f.v, e);
            const inR = f.restrict ? ev(f.restrict, inner) : true;
            if (f.q === 'forall' && inR && !ev(f.body, inner)) return false;
            if (f.q !== 'forall' && inR && ev(f.body, inner)) return f.q === 'exists';
          }
          return f.q !== 'exists';
        }
        const { r, both } = count(f.n, env, f.restrict, f.body, f.v, f.sort);
        switch (f.q) {
          case 'atleast': return both >= f.n;
          case 'atmost': return both <= f.n;
          case 'exactly': return both === f.n;
          case 'most': return r > 0 && 2 * both > r;
          case 'share': return r > 0 && both >= shareNeeded(f.n, r);
          case 'raises': {
            // B is more frequent among the [R] than among the rest; both groups non-empty.
            let n = 0, nb = 0;
            for (let e = 0; e < size; e++) {
              const inner = new Map(env); inner.set(f.v, e);
              if (!ev(f.restrict, inner)) { n++; if (ev(f.body, inner)) nb++; }
            }
            return r > 0 && n > 0 && both * n > nb * r;
          }
        }
        throw new Error(`unknown quantifier ${f.q}`);
      }
      default: throw new Error(`cannot evaluate ${f.t}`);
    }
  };
  void L;
  return ev(f, env);
}

// "At least a share q of m": the smallest whole number of things that is at least q·m.
export function shareNeeded(q, m) {
  return Math.ceil(q * m - 1e-9);
}

// Every atomic fact of a world, as [kind, name, args, value] — used for minimal pairs and drawing.
export function facts(world, vocab) {
  const out = [];
  for (const p of vocab.predicates) {
    if (p.def) continue;
    for (const t of tuples(p.args || [], world.sizes)) out.push({ kind: 'pred', name: p.name, args: t, value: world.preds[p.name]?.has(key(t)) ?? false });
  }
  return out;
}

export function sameWorld(a, b) {
  return JSON.stringify(worldToJSON(a)) === JSON.stringify(worldToJSON(b));
}
