// The formula language: a small typed first-order logic with counting quantifiers and anchors.
//
//   forall@0 x:Student@1. exists@3 y:Book@4. read@2(x, y)
//
// `@` ties a piece of the formula to words of the sentence (word indices, `2-4` for a run,
// `2+5` for separate words). The anchors are the threads the room draws from formula to words.
// Quantifiers: forall exists no most, atleast N, atmost N, exactly N, share Q (at least a share Q,
// 0 < Q <= 1). Any quantifier may carry a restrictor in brackets: `most x:Animal [bird(x)]. flies(x)`.
// Connectives: ~ & | -> <-> (also ¬ ∧ ∨ → ↔ ∀ ∃). Comparisons: = != < <= (< and <= on ordered sorts).

export const QUANTIFIERS = ['forall', 'exists', 'no', 'most', 'atleast', 'atmost', 'exactly', 'share', 'raises'];
const NUMBERED = new Set(['atleast', 'atmost', 'exactly', 'share']);
const UNICODE = { '∀': 'forall', '∃': 'exists', '¬': '~', '∧': '&', '∨': '|', '→': '->', '↔': '<->', '≠': '!=', '≤': '<=' };

export class FormulaError extends Error {
  constructor(message, pos) { super(message); this.pos = pos; }
}

export function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (UNICODE[c]) {
      const v = UNICODE[c];
      out.push(/^[a-z]/.test(v) ? { k: 'id', v, pos: i } : { k: 'op', v, pos: i });
      i++; continue;
    }
    if (c === '@') {
      const m = /^@(\d+(?:-\d+)?(?:\+\d+(?:-\d+)?)*)/.exec(src.slice(i));
      if (!m) throw new FormulaError('an anchor is @ followed by word numbers, like @2 or @2-4 or @1+5', i);
      out.push({ k: 'at', v: parseAnchor(m[1]), pos: i });
      i += m[0].length; continue;
    }
    let m = /^[A-Za-z_][A-Za-z0-9_']*/.exec(src.slice(i));
    if (m) { out.push({ k: 'id', v: m[0], pos: i }); i += m[0].length; continue; }
    m = /^\d+(?:\.\d+)?/.exec(src.slice(i));
    if (m) { out.push({ k: 'num', v: Number(m[0]), pos: i }); i += m[0].length; continue; }
    m = /^(<->|->|<=|!=|[~&|()=<,.:\[\]])/.exec(src.slice(i));
    if (m) { out.push({ k: 'op', v: m[0], pos: i }); i += m[0].length; continue; }
    throw new FormulaError(`unexpected "${c}"`, i);
  }
  out.push({ k: 'end', v: '', pos: src.length });
  return out;
}

export function parseAnchor(text) {
  const words = [];
  for (const part of text.split('+')) {
    const [a, b] = part.split('-').map(Number);
    for (let w = a; w <= (b ?? a); w++) words.push(w);
  }
  return words;
}

export function anchorText(at) {
  if (!at || !at.length) return '';
  const s = [...new Set(at)].sort((a, b) => a - b);
  const runs = [];
  for (const w of s) {
    const r = runs[runs.length - 1];
    if (r && w === r[1] + 1) r[1] = w; else runs.push([w, w]);
  }
  return '@' + runs.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join('+');
}

// Parse a formula. Names bound by quantifiers become variables; every other name is resolved later
// against the claim's vocabulary (constant, function, predicate, defined predicate).
export function parse(src, boundNames = []) {
  const toks = tokenize(src);
  let p = 0;
  let nextId = 1;
  const peek = () => toks[p];
  const take = () => toks[p++];
  const isOp = (v) => peek().k === 'op' && peek().v === v;
  const expect = (v) => {
    if (!isOp(v)) throw new FormulaError(`expected "${v}" but found "${peek().v || 'the end'}"`, peek().pos);
    return take();
  };
  const anchor = () => (peek().k === 'at' ? take().v : undefined);
  const node = (n, pos) => ({ id: 'n' + nextId++, pos, ...n });

  function formula(bound) { return iff(bound); }
  function iff(bound) {
    const a = imp(bound);
    if (isOp('<->')) { const t = take(); const at = anchor(); return node({ t: 'iff', a, b: iff(bound), at }, t.pos); }
    return a;
  }
  function imp(bound) {
    const a = or(bound);
    if (isOp('->')) { const t = take(); const at = anchor(); return node({ t: 'imp', a, b: imp(bound), at }, t.pos); }
    return a;
  }
  function or(bound) {
    let a = and(bound);
    while (isOp('|')) { const t = take(); const at = anchor(); a = node({ t: 'or', a, b: and(bound), at }, t.pos); }
    return a;
  }
  function and(bound) {
    let a = unary(bound);
    while (isOp('&')) { const t = take(); const at = anchor(); a = node({ t: 'and', a, b: unary(bound), at }, t.pos); }
    return a;
  }
  function unary(bound) {
    const t = peek();
    if (isOp('~')) { take(); const at = anchor(); return node({ t: 'not', a: unary(bound), at }, t.pos); }
    if (t.k === 'id' && QUANTIFIERS.includes(t.v)) return quant(bound);
    return atomic(bound);
  }
  function quant(bound) {
    const t = take();
    const q = t.v;
    const at = anchor();
    let n;
    if (NUMBERED.has(q)) {
      if (peek().k !== 'num') throw new FormulaError(`"${q}" needs a number after it, like ${q} ${q === 'share' ? '0.7' : '2'} x:S. ...`, peek().pos);
      n = take().v;
      if (q === 'share' && !(n > 0 && n <= 1)) throw new FormulaError('share needs a number above 0 and at most 1', t.pos);
      if (q !== 'share' && !Number.isInteger(n)) throw new FormulaError(`${q} needs a whole number`, t.pos);
    }
    if (peek().k !== 'id') throw new FormulaError('expected a variable name after the quantifier', peek().pos);
    const v = take().v;
    expect(':');
    if (peek().k !== 'id') throw new FormulaError(`expected a sort after "${v}:"`, peek().pos);
    const sort = take().v;
    const sortAt = anchor();
    const inner = new Set(bound); inner.add(v);
    let restrict;
    if (isOp('[')) { take(); restrict = formula(inner); expect(']'); }
    expect('.');
    const body = formula(inner);
    if (q === 'raises' && !restrict) throw new FormulaError('"raises" needs a group in brackets: raises x:S [group(x)]. outcome(x)', t.pos);
    return node({ t: 'q', q, n, v, sort, sortAt, restrict, body, at }, t.pos);
  }
  function atomic(bound) {
    const t = peek();
    if (t.k === 'id' && (t.v === 'true' || t.v === 'false')) { take(); return node({ t: t.v, at: anchor() }, t.pos); }
    if (isOp('(')) { take(); const f = formula(bound); expect(')'); return f; }
    const left = term(bound);
    for (const [op, kind] of [['=', 'eq'], ['!=', 'neq'], ['<=', 'le'], ['<', 'lt']]) {
      if (isOp(op)) {
        const o = take(); const at = anchor();
        const right = term(bound);
        if (kind === 'neq') return node({ t: 'not', a: node({ t: 'eq', a: left, b: right, at }, o.pos), at: undefined, sugar: true }, o.pos);
        return node({ t: kind, a: left, b: right, at }, o.pos);
      }
    }
    if (left.t === 'var') throw new FormulaError(`"${left.name}" is a variable; a formula needs a predicate here`, left.pos);
    return node({ t: 'atom', p: left.name, args: left.args || [], at: left.at }, left.pos);
  }
  function term(bound) {
    const t = peek();
    if (t.k !== 'id') throw new FormulaError(`expected a name but found "${t.v || 'the end'}"`, t.pos);
    take();
    if (QUANTIFIERS.includes(t.v)) throw new FormulaError(`"${t.v}" can only start a quantifier`, t.pos);
    const at = anchor();
    if (isOp('(')) {
      take();
      const args = [];
      if (!isOp(')')) { args.push(term(bound)); while (isOp(',')) { take(); args.push(term(bound)); } }
      expect(')');
      return { t: 'app', name: t.v, args, at, pos: t.pos };
    }
    if (bound.has(t.v)) return { t: 'var', name: t.v, at, pos: t.pos };
    return { t: 'name', name: t.v, at, pos: t.pos };
  }

  const f = formula(new Set(boundNames));
  if (peek().k !== 'end') throw new FormulaError(`unexpected "${peek().v}" after the end of the formula`, peek().pos);
  return f;
}

// Print a formula back in the surface syntax (anchors optional).
export function print(f, { anchors = false } = {}) {
  const A = (at) => (anchors && at ? anchorText(at) : '');
  const T = (t) => {
    if (t.t === 'var' || t.t === 'name' || t.t === 'const') return t.name + A(t.at);
    return `${t.name}${A(t.at)}(${t.args.map(T).join(', ')})`;
  };
  const prec = { iff: 1, imp: 2, or: 3, and: 4 };
  const P = (f, outer = 0) => {
    switch (f.t) {
      case 'true': case 'false': return f.t;
      case 'atom': return f.args.length ? `${f.p}${A(f.at)}(${f.args.map(T).join(', ')})` : f.p + A(f.at);
      case 'eq': return `${T(f.a)} =${A(f.at)} ${T(f.b)}`;
      case 'lt': return `${T(f.a)} <${A(f.at)} ${T(f.b)}`;
      case 'le': return `${T(f.a)} <=${A(f.at)} ${T(f.b)}`;
      case 'not':
        if (f.sugar && f.a.t === 'eq') return `${T(f.a.a)} !=${A(f.a.at)} ${T(f.a.b)}`;
        return `~${A(f.at)}${P(f.a, 5)}`;
      case 'q': {
        const s = `${f.q}${A(f.at)}${f.n !== undefined ? ' ' + f.n : ''} ${f.v}:${f.sort}${A(f.sortAt)}${f.restrict ? ` [${P(f.restrict)}]` : ''}. ${P(f.body)}`;
        return outer > 0 ? `(${s})` : s;
      }
      default: {
        const op = { and: '&', or: '|', imp: '->', iff: '<->' }[f.t];
        const my = prec[f.t];
        const right = f.t === 'imp' || f.t === 'iff' ? my : my + 1;
        const left = f.t === 'imp' || f.t === 'iff' ? my + 1 : my;
        const s = `${P(f.a, left)} ${op}${A(f.at)} ${P(f.b, right)}`;
        return my < outer ? `(${s})` : s;
      }
    }
  };
  return P(f);
}

// Walk every formula node (not terms), parents before children.
export function walk(f, fn, parent = null) {
  fn(f, parent);
  for (const k of ['a', 'b', 'restrict', 'body']) if (f[k] && f[k].t && !isTerm(f[k])) walk(f[k], fn, f);
}

function isTerm(x) { return x.t === 'var' || x.t === 'name' || x.t === 'app'; }

export function terms(f) {
  const out = [];
  const visit = (t) => { out.push(t); if (t.args) t.args.forEach(visit); };
  walk(f, (n) => {
    if (n.t === 'atom') n.args.forEach(visit);
    if (n.t === 'eq' || n.t === 'lt' || n.t === 'le') { visit(n.a); visit(n.b); }
  });
  return out;
}

// Every word index a formula is anchored to, with the pieces that anchor it.
export function anchorsOf(f) {
  const map = new Map();
  const add = (at, piece) => { for (const w of at || []) { if (!map.has(w)) map.set(w, []); map.get(w).push(piece); } };
  walk(f, (n) => {
    add(n.at, n.id);
    if (n.t === 'q') add(n.sortAt, n.id);
  });
  for (const t of terms(f)) add(t.at, t.name);
  return map;
}

export function clone(f) { return JSON.parse(JSON.stringify(f)); }
