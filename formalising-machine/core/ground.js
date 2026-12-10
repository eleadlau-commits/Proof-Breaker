// Grounding: turn formulas about a world of given sizes into clauses for the SAT solver.
//
// "For all students" becomes "for s0 and for s1", and so on. Each unknown fact gets a variable:
// p(0,1) holds; constant c names thing 2; f(0) has value 1. Constants and function values get
// exactly-one constraints. Sub-formulas become new variables by the Tseitin method, so the number of
// clauses stays proportional to the size of the grounded formula. Counting quantifiers become
// cardinality circuits (a sequential counter: "at least j of the first i are true").

import { parse } from './syntax.js';
import { lookup } from './vocab.js';
import { key, tuples, shareNeeded } from './world.js';

export class Grounder {
  constructor(vocab, sizes, { budget = 600_000 } = {}) {
    this.vocab = vocab; this.sizes = sizes; this.L = lookup(vocab);
    this.clauses = []; this.n = 0; this.budget = budget;
    this.atoms = new Map();   // 'p:0,1' -> var; 'c=2' -> var; 'f:0=1' -> var
    this.gates = new Map();
    this.TRUE = this.fresh(); this.clauses.push([this.TRUE]);
    this.FALSE = -this.TRUE;
    this.defs = new Map();
    for (const p of vocab.predicates) if (p.def) this.defs.set(p.name, { params: p.def.params || [], body: parse(p.def.body, p.def.params || []) });
    this.declare();
  }
  fresh() { return ++this.n; }
  add(c) {
    this.clauses.push(c);
    if (this.clauses.length > this.budget) throw new BudgetError(this.budget);
  }
  size(sort) { return this.sizes[sort] ?? 0; }

  declare() {
    for (const c of this.vocab.constants) {
      const lits = [];
      for (let e = 0; e < this.size(c.sort); e++) lits.push(this.var(`${c.name}=${e}`));
      this.exactlyOne(lits);
    }
    for (const f of this.vocab.functions) {
      for (const t of tuples(f.args, this.sizes)) {
        const lits = [];
        for (let r = 0; r < this.size(f.result); r++) lits.push(this.var(`${f.name}:${key(t)}=${r}`));
        this.exactlyOne(lits);
      }
    }
    for (const p of this.vocab.predicates) if (!p.def) for (const t of tuples(p.args || [], this.sizes)) this.var(`${p.name}:${key(t)}`);
  }
  var(name) {
    let v = this.atoms.get(name);
    if (!v) { v = this.fresh(); this.atoms.set(name, v); }
    return v;
  }
  exactlyOne(lits) {
    if (!lits.length) { this.add([]); return; }
    this.add(lits.slice());
    for (let i = 0; i < lits.length; i++) for (let j = i + 1; j < lits.length; j++) this.add([-lits[i], -lits[j]]);
  }

  // Gates, with constant folding and sharing of identical gates.
  and(lits) {
    const out = [];
    for (const l of lits) {
      if (l === this.FALSE) return this.FALSE;
      if (l === this.TRUE) continue;
      out.push(l);
    }
    const u = [...new Set(out)].sort((a, b) => a - b);
    for (const l of u) if (u.includes(-l)) return this.FALSE;
    if (u.length === 0) return this.TRUE;
    if (u.length === 1) return u[0];
    const k = 'a' + u.join(',');
    let g = this.gates.get(k);
    if (g) return g;
    g = this.fresh(); this.gates.set(k, g);
    for (const l of u) this.add([-g, l]);
    this.add([g, ...u.map((l) => -l)]);
    return g;
  }
  or(lits) { return -this.and(lits.map((l) => -l)); }
  imp(a, b) { return this.or([-a, b]); }
  iff(a, b) { return this.and([this.imp(a, b), this.imp(b, a)]); }

  // At least k of these literals are true (sequential counter, shared sub-results).
  atLeast(lits, k) {
    if (k <= 0) return this.TRUE;
    if (k > lits.length) return this.FALSE;
    const memo = new Map();
    const S = (i, j) => {
      if (j === 0) return this.TRUE;
      if (i < j) return this.FALSE;
      const mk = i * (k + 1) + j;
      if (memo.has(mk)) return memo.get(mk);
      const r = this.or([S(i - 1, j), this.and([lits[i - 1], S(i - 1, j - 1)])]);
      memo.set(mk, r);
      return r;
    };
    return S(lits.length, k);
  }
  exactly(lits, k) { return this.and([this.atLeast(lits, k), -this.atLeast(lits, k + 1)]); }

  // A term grounds to a list of [thing, condition] pairs: it names `thing` when `condition` holds.
  term(t, env) {
    switch (t.t) {
      case 'var': {
        const v = env.get(t.name);
        return typeof v === 'number' ? [[v, this.TRUE]] : v;
      }
      case 'name': case 'const': {
        if (env.has(t.name)) { const v = env.get(t.name); return typeof v === 'number' ? [[v, this.TRUE]] : v; }
        const c = this.L.consts.get(t.name);
        const out = [];
        for (let e = 0; e < this.size(c.sort); e++) out.push([e, this.var(`${t.name}=${e}`)]);
        return out;
      }
      case 'app': {
        const fn = this.L.funcs.get(t.name);
        const argChoices = t.args.map((a) => this.term(a, env));
        const byResult = new Map();
        for (const combo of product(argChoices)) {
          const things = combo.map((c) => c[0]);
          const conds = combo.map((c) => c[1]);
          for (let r = 0; r < this.size(fn.result); r++) {
            const lit = this.and([...conds, this.var(`${t.name}:${key(things)}=${r}`)]);
            if (!byResult.has(r)) byResult.set(r, []);
            byResult.get(r).push(lit);
          }
        }
        return [...byResult.entries()].map(([r, lits]) => [r, this.or(lits)]);
      }
    }
    throw new Error(`not a term: ${t.t}`);
  }

  formula(f, env = new Map()) {
    switch (f.t) {
      case 'true': return this.TRUE;
      case 'false': return this.FALSE;
      case 'atom': {
        const choices = f.args.map((a) => this.term(a, env));
        const d = this.defs.get(f.p);
        if (d) {
          const inner = new Map(d.params.map((p, i) => [p, choices[i]]));
          return this.formula(d.body, inner);
        }
        const lits = [];
        for (const combo of product(choices)) {
          lits.push(this.and([...combo.map((c) => c[1]), this.var(`${f.p}:${key(combo.map((c) => c[0]))}`)]));
        }
        return this.or(lits);
      }
      case 'eq': case 'lt': case 'le': {
        const A = this.term(f.a, env), B = this.term(f.b, env);
        const lits = [];
        for (const [x, cx] of A) for (const [y, cy] of B) {
          const ok = f.t === 'eq' ? x === y : f.t === 'lt' ? x < y : x <= y;
          if (ok) lits.push(this.and([cx, cy]));
        }
        return this.or(lits);
      }
      case 'not': return -this.formula(f.a, env);
      case 'and': return this.and([this.formula(f.a, env), this.formula(f.b, env)]);
      case 'or': return this.or([this.formula(f.a, env), this.formula(f.b, env)]);
      case 'imp': return this.imp(this.formula(f.a, env), this.formula(f.b, env));
      case 'iff': return this.iff(this.formula(f.a, env), this.formula(f.b, env));
      case 'q': {
        const R = [], B = [];
        for (let e = 0; e < this.size(f.sort); e++) {
          const inner = new Map(env); inner.set(f.v, e);
          const r = f.restrict ? this.formula(f.restrict, inner) : this.TRUE;
          R.push(r); B.push(this.formula(f.body, inner));
        }
        const RB = R.map((r, i) => this.and([r, B[i]]));
        switch (f.q) {
          case 'forall': return this.and(R.map((r, i) => this.imp(r, B[i])));
          case 'exists': return this.or(RB);
          case 'no': return -this.or(RB);
          case 'atleast': return this.atLeast(RB, f.n);
          case 'atmost': return -this.atLeast(RB, f.n + 1);
          case 'exactly': return this.exactly(RB, f.n);
          case 'raises': {
            // a = |R|, ab = |R and B|, n = |not R|, nb = |not R and B|; true when a, n > 0 and ab * n > nb * a.
            const NR = R.map((r) => -r), NRB = NR.map((r, i) => this.and([r, B[i]]));
            const size = R.length, opts = [];
            for (let a = 1; a < size; a++) {
              const n = size - a;
              const Ea = this.exactly(R, a);
              for (let ab = 0; ab <= a; ab++) for (let nb = 0; nb <= n; nb++) {
                if (ab * n > nb * a) opts.push(this.and([Ea, this.exactly(RB, ab), this.exactly(NRB, nb)]));
              }
            }
            return opts.length ? this.or(opts) : -this.TRUE;
          }
          case 'most': case 'share': {
            const parts = [this.atLeast(R, 1)];
            for (let m = 1; m <= R.length; m++) {
              const need = f.q === 'most' ? Math.floor(m / 2) + 1 : shareNeeded(f.n, m);
              parts.push(this.imp(this.exactly(R, m), this.atLeast(RB, need)));
            }
            return this.and(parts);
          }
        }
      }
    }
    throw new Error(`cannot ground ${f.t}`);
  }

  assert(lit) { this.add([lit]); }

  // Read a world back from a model.
  decode(model) {
    const w = { sizes: { ...this.sizes }, consts: {}, funcs: {}, preds: {} };
    for (const p of this.vocab.predicates) if (!p.def) w.preds[p.name] = new Set();
    for (const [name, v] of this.atoms) {
      if (!model[v]) continue;
      let m;
      if ((m = /^([^:=]+)=(\d+)$/.exec(name))) w.consts[m[1]] = Number(m[2]);
      else if ((m = /^([^:]+):([\d,]*)=(\d+)$/.exec(name))) { (w.funcs[m[1]] ||= {})[m[2]] = Number(m[3]); }
      else if ((m = /^([^:]+):([\d,]*)$/.exec(name))) w.preds[m[1]].add(m[2]);
    }
    return w;
  }
}

export class BudgetError extends Error {
  constructor(budget) { super(`the grounding went over its budget of ${budget} clauses`); this.budget = budget; }
}

function* product(lists) {
  if (!lists.length) { yield []; return; }
  const [first, ...rest] = lists;
  for (const x of first) for (const tail of product(rest)) yield [x, ...tail];
}
