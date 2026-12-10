// Every piece must earn its place. For each piece of a reading (a quantifier, a predicate, a
// connective, a negation) make a mutant with one fixed operator, and look for a scene that tells the
// reading from the mutant: the piece's reason. Then find a minimal pair: the same scene with one fact
// changed, where the answer flips.
//
// Operators (the evaluation's seeded errors use a different set, so they are not tested against
// themselves): every ↔ some, most → some, two quantifiers in the other order, a two-place relation
// the other way round, and ↔ or, drop a negation, a predicate or comparison replaced by always-true.

import { walk, clone, print } from './syntax.js';
import { findWorld, not, and, either } from './worlds.js';
import { evaluate, cloneWorld, tuples, key } from './world.js';

const SWAP = { forall: 'exists', exists: 'forall', most: 'exists' };

// What each size of a "none" came to (none, or budget), for both directions: the evidence behind
// "idle" ("none" everywhere) or "not settled" (some "budget").
const searchedOf = (r) => (r.tried || []).map((t) => t.result);

export function mutants(formula, vocab = null) {
  const sortOf = new Map();
  if (vocab) walk(formula, (n) => { if (n.t === 'q') sortOf.set(n.v, n.sort); });
  const argSort = (a) => (a.t === 'var' ? sortOf.get(a.name) : a.t === 'name' ? vocab?.constants?.find((c) => c.name === a.name)?.sort : null);
  const out = [];
  walk(formula, (n) => {
    const make = (label, change) => {
      const m = clone(formula);
      let target = null;
      walk(m, (x) => { if (x.id === n.id) target = x; });
      change(target);
      out.push({ piece: n.id, label, mutant: m });
    };
    if (n.t === 'q' && SWAP[n.q]) make(`${word(n.q)} → ${word(SWAP[n.q])}`, (x) => { x.q = SWAP[x.q]; delete x.n; });
    // Scope: two different quantifiers in a row, in the other order ("every student read some book"
    // against "some book was read by every student"), the classic formalisation error.
    if (n.t === 'q' && n.body && n.body.t === 'q' && n.q !== n.body.q) make(`the order of "${word(n.q)} ${n.v}" and "${word(n.body.q)} ${n.body.v}"`, (x) => {
      const inner = x.body, outerBody = inner.body;
      const outer = { ...x }; delete outer.body;
      const top = { ...inner }; delete top.body;
      for (const k of Object.keys(x)) delete x[k];
      Object.assign(x, top, { body: { ...outer, body: outerBody } });
    });
    if (n.t === 'and') make('and → or', (x) => { x.t = 'or'; });
    if (n.t === 'or') make('or → and', (x) => { x.t = 'and'; });
    if (n.t === 'not' && !n.sugar) make('drop "not"', (x) => { const a = x.a; for (const k of Object.keys(x)) delete x[k]; Object.assign(x, a); x.id = n.id; });
    // Direction: a relation between two things of one sort with its arguments the other way round
    // ("better(u, v)" against "better(v, u)"), the classic error with orders and preferences.
    if (vocab && n.t === 'atom' && n.args.length === 2 && JSON.stringify(n.args[0]) !== JSON.stringify(n.args[1]) && argSort(n.args[0]) && argSort(n.args[0]) === argSort(n.args[1])) make(`"${n.p}" the other way round`, (x) => { x.args = [x.args[1], x.args[0]]; });
    if (n.t === 'atom' || n.t === 'eq' || n.t === 'lt' || n.t === 'le') make(`${pieceName(n)} → always true`, (x) => { for (const k of Object.keys(x)) if (k !== 'id' && k !== 'at' && k !== 'pos') delete x[k]; x.t = 'true'; });
  });
  return out;
}

const word = (q) => ({ forall: 'every', exists: 'some', most: 'most', no: 'no' }[q] || q);

export function pieceName(n) {
  switch (n.t) {
    case 'q': return `${word(n.q)} ${n.v}:${n.sort}`;
    case 'atom': return n.p;
    case 'eq': return '=';
    case 'lt': return '<';
    case 'le': return '<=';
    case 'not': return 'not';
    case 'and': return 'and';
    case 'or': return 'or';
    case 'imp': return 'if … then';
    case 'iff': return 'if and only if';
    default: return n.t;
  }
}

// Find each piece's reason scene, with a minimal pair where one exists.
export function reasons(formula, context, vocab, opts = {}, sem = null, meta = {}) {
  const out = [];
  const T = (f, want) => ({ reading: f, want, minimise: meta.minimise, fixed: meta.fixed });
  for (const m of mutants(formula, vocab)) {
    if (sem && sem.id !== 'situation') {
      let s = sem.find([T(formula, true), T(m.mutant, false)], context, vocab, opts);
      let readingSays = true;
      if (!s.found) { s = either(s, sem.find([T(formula, false), T(m.mutant, true)], context, vocab, opts)); readingSays = s.found ? false : readingSays; }
      if (!s.found) { out.push({ piece: m.piece, label: m.label, idle: !s.budget, unsettled: !!s.budget, bound: s.bound, mutant: print(m.mutant), searched: searchedOf(s) }); continue; }
      out.push({ piece: m.piece, label: m.label, idle: false, scene: s.scene, readingSays, mutant: print(m.mutant), pair: null });
      continue;
    }
    let w = findWorld(vocab, [...context, formula, not(m.mutant)], opts);
    let readingSays = true;
    if (!w.found) { w = either(w, findWorld(vocab, [...context, not(formula), m.mutant], opts)); readingSays = w.found ? false : readingSays; }
    // Idle only when the whole bound was searched; a search that ran out of budget settles nothing.
    if (!w.found) { out.push({ piece: m.piece, label: m.label, idle: !w.budget, unsettled: !!w.budget, bound: w.bound, mutant: print(m.mutant), searched: searchedOf(w) }); continue; }
    const pair = minimalPair(w.world, formula, context, vocab);
    out.push({ piece: m.piece, label: m.label, idle: false, world: w.world, scene: { kind: 'world', world: w.world, sizes: w.world.sizes }, readingSays, mutant: print(m.mutant), pair });
  }
  return out;
}

// The same world with one fact changed (two if one is not enough) where the formula's answer flips
// and the context still holds.
export function minimalPair(world, formula, context, vocab) {
  const answer = evaluate(formula, world, vocab);
  const ok = (w) => context.every((c) => evaluate(c, w, vocab)) && evaluate(formula, w, vocab) !== answer;
  const changes = singleChanges(world, vocab);
  for (const ch of changes) { const w = apply(world, [ch]); if (ok(w)) return { world: w, changes: [ch] }; }
  for (let i = 0; i < changes.length && i < 200; i++) for (let j = i + 1; j < changes.length && j < 200; j++) {
    const w = apply(world, [changes[i], changes[j]]);
    if (ok(w)) return { world: w, changes: [changes[i], changes[j]] };
  }
  return null;
}

export function singleChanges(world, vocab) {
  const out = [];
  for (const p of vocab.predicates) {
    if (p.def) continue;
    for (const t of tuples(p.args || [], world.sizes)) out.push({ kind: 'pred', name: p.name, args: t, to: !(world.preds[p.name]?.has(key(t))) });
  }
  for (const c of vocab.constants) for (let e = 0; e < (world.sizes[c.sort] ?? 0); e++) if (world.consts[c.name] !== e) out.push({ kind: 'const', name: c.name, to: e });
  for (const f of vocab.functions) for (const t of tuples(f.args, world.sizes)) for (let r = 0; r < (world.sizes[f.result] ?? 0); r++) {
    if (world.funcs[f.name]?.[key(t)] !== r) out.push({ kind: 'func', name: f.name, args: t, to: r });
  }
  return out;
}

export function apply(world, changes) {
  const w = cloneWorld(world);
  for (const ch of changes) {
    if (ch.kind === 'pred') { const s = (w.preds[ch.name] ||= new Set()); if (ch.to) s.add(key(ch.args)); else s.delete(key(ch.args)); }
    if (ch.kind === 'const') w.consts[ch.name] = ch.to;
    if (ch.kind === 'func') (w.funcs[ch.name] ||= {})[key(ch.args)] = ch.to;
  }
  return w;
}

export { and };

// For a reading that is a theorem (true in every world), mutating pieces mostly finds nothing: every
// weakening of a theorem's hypotheses can stay a theorem. The informative question is which hypotheses
// the theorem needs. Drop each conjunct of the "if" part and look for a counterexample.
export function hypotheses(formula, context, vocab, opts = {}) {
  let f = formula;
  const vars = [];
  while (f.t === 'q' && f.q === 'forall' && !f.restrict) { vars.push(f); f = f.body; }
  if (f.t !== 'imp') return null;
  const parts = [];
  const flat = (x) => { if (x.t === 'and') { flat(x.a); flat(x.b); } else parts.push(x); };
  flat(f.a);
  if (parts.length < 2) return null;
  const wrap = (body) => vars.reduceRight((acc, q) => ({ ...q, body: acc }), body);
  return parts.map((h, i) => {
    const rest = parts.filter((_, j) => j !== i).reduce((acc, x) => (acc ? and(acc, x) : x), null);
    const weaker = wrap({ t: 'imp', a: rest, b: f.b });
    const w = findWorld(vocab, [...context, not(weaker)], opts);
    return { piece: h.id, text: print(h), needed: w.found, unsettled: !w.found && !!w.budget, world: w.found ? w.world : null, bound: w.bound, certified: w.certified };
  });
}
