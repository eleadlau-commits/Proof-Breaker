// The vocabulary of a claim: sorts (kinds of thing), constants, functions and predicates, some of
// them defined in terms of others. Checking a formula against it is the "compiler" step: it catches
// every formula that cannot mean anything, before any world is looked at.

import { parse, walk, FormulaError } from './syntax.js';

export function normaliseVocab(v = {}) {
  const sorts = (v.sorts || []).map((s) => ({ ...s, size: sizeRange(s.size) }));
  return {
    sorts,
    constants: v.constants || [],
    functions: v.functions || [],
    predicates: v.predicates || [],
  };
}

function sizeRange(size) {
  if (size === undefined || size === null) return null;
  if (typeof size === 'number') return [size, size];
  return [size[0] ?? 1, size[1] ?? size[0] ?? 1];
}

export function lookup(vocab) {
  const sorts = new Map(vocab.sorts.map((s) => [s.name, s]));
  const consts = new Map(vocab.constants.map((c) => [c.name, c]));
  const funcs = new Map(vocab.functions.map((f) => [f.name, f]));
  const preds = new Map(vocab.predicates.map((p) => [p.name, p]));
  return { sorts, consts, funcs, preds };
}

// Check the vocabulary itself: names unique, sorts known, definitions well formed and not circular.
export function checkVocab(vocab) {
  const errors = [];
  const seen = new Set();
  const L = lookup(vocab);
  for (const group of ['sorts', 'constants', 'functions', 'predicates']) {
    for (const x of vocab[group]) {
      if (!x.name || !/^[A-Za-z_][A-Za-z0-9_']*$/.test(x.name)) errors.push(`${group}: "${x.name}" is not a usable name`);
      if (seen.has(x.name)) errors.push(`"${x.name}" is named twice in the vocabulary`);
      seen.add(x.name);
    }
  }
  const knownSort = (s, where) => { if (!L.sorts.has(s)) errors.push(`${where}: unknown sort "${s}"`); };
  for (const c of vocab.constants) knownSort(c.sort, `constant ${c.name}`);
  for (const f of vocab.functions) { (f.args || []).forEach((s) => knownSort(s, `function ${f.name}`)); knownSort(f.result, `function ${f.name}`); }
  for (const p of vocab.predicates) {
    (p.args || []).forEach((s) => knownSort(s, `predicate ${p.name}`));
    if (p.def) {
      if ((p.def.params || []).length !== (p.args || []).length) errors.push(`predicate ${p.name}: its definition needs one parameter per argument`);
      try {
        const body = parse(p.def.body, p.def.params || []);
        const env = new Map((p.def.params || []).map((v, i) => [v, p.args[i]]));
        errors.push(...checkFormula(body, vocab, env).map((e) => `definition of ${p.name}: ${e}`));
      } catch (e) {
        errors.push(`definition of ${p.name}: ${e.message}`);
      }
    }
  }
  // Circular definitions would unfold for ever.
  const deps = new Map();
  for (const p of vocab.predicates) {
    if (!p.def) continue;
    try {
      const used = new Set();
      walk(parse(p.def.body, p.def.params || []), (n) => { if (n.t === 'atom') used.add(n.p); });
      deps.set(p.name, used);
    } catch { /* reported above */ }
  }
  const visiting = new Set(); const done = new Set();
  const visit = (name, path) => {
    if (done.has(name)) return;
    if (visiting.has(name)) { errors.push(`definitions go round in a circle: ${[...path, name].join(' → ')}`); return; }
    visiting.add(name);
    for (const d of deps.get(name) || []) if (deps.has(d)) visit(d, [...path, name]);
    visiting.delete(name); done.add(name);
  };
  for (const name of deps.keys()) visit(name, []);
  return errors;
}

// Check a parsed formula: every name known, every argument of the right sort, comparisons on the
// same sort, < only on ordered sorts. Resolves bare names to constants in place.
export function checkFormula(f, vocab, env = new Map()) {
  const L = lookup(vocab);
  const errors = [];
  const sortOf = (t, scope) => {
    if (t.t === 'var') return scope.get(t.name);
    if (t.t === 'name') {
      if (scope.has(t.name)) { t.t = 'var'; return scope.get(t.name); }
      const c = L.consts.get(t.name);
      if (!c) { errors.push(`unknown constant "${t.name}"${L.preds.has(t.name) ? ' (it is a predicate, so it cannot stand where a thing is expected)' : ''}`); return null; }
      t.t = 'const';
      return c.sort;
    }
    if (t.t === 'const') return L.consts.get(t.name)?.sort ?? null;
    if (t.t === 'app') {
      const fn = L.funcs.get(t.name);
      if (!fn) { errors.push(`unknown function "${t.name}"${L.preds.has(t.name) ? ' (it is a predicate, so it cannot stand where a thing is expected)' : ''}`); return null; }
      if (fn.args.length !== t.args.length) errors.push(`${t.name} takes ${fn.args.length} argument(s), not ${t.args.length}`);
      t.args.forEach((a, i) => {
        const s = sortOf(a, scope);
        if (s && fn.args[i] && s !== fn.args[i]) errors.push(`${t.name}: argument ${i + 1} should be a ${fn.args[i]}, not a ${s}`);
      });
      return fn.result;
    }
    return null;
  };
  const visit = (n, scope) => {
    switch (n.t) {
      case 'true': case 'false': return;
      case 'atom': {
        const p = L.preds.get(n.p);
        if (!p) {
          errors.push(`unknown predicate "${n.p}"${L.funcs.has(n.p) ? ' (it is a function: compare its value with = )' : ''}`);
          n.args.forEach((a) => sortOf(a, scope));
          return;
        }
        if ((p.args || []).length !== n.args.length) errors.push(`${n.p} takes ${(p.args || []).length} argument(s), not ${n.args.length}`);
        n.args.forEach((a, i) => {
          const s = sortOf(a, scope);
          if (s && p.args[i] && s !== p.args[i]) errors.push(`${n.p}: argument ${i + 1} should be a ${p.args[i]}, not a ${s}`);
        });
        return;
      }
      case 'eq': case 'lt': case 'le': {
        const a = sortOf(n.a, scope), b = sortOf(n.b, scope);
        if (a && b && a !== b) errors.push(`cannot compare a ${a} with a ${b}`);
        if ((n.t === 'lt' || n.t === 'le') && a && !L.sorts.get(a)?.ordered) errors.push(`"<" needs an ordered sort, and ${a} is not marked ordered`);
        return;
      }
      case 'not': visit(n.a, scope); return;
      case 'and': case 'or': case 'imp': case 'iff': visit(n.a, scope); visit(n.b, scope); return;
      case 'q': {
        if (!L.sorts.has(n.sort)) errors.push(`unknown sort "${n.sort}" for ${n.v}`);
        if (scope.has(n.v)) errors.push(`"${n.v}" is bound twice; give the inner one another name`);
        const inner = new Map(scope); inner.set(n.v, n.sort);
        if (n.restrict) visit(n.restrict, inner);
        visit(n.body, inner);
        return;
      }
      default: errors.push(`unknown formula part "${n.t}"`);
    }
  };
  visit(f, env);
  return errors;
}

// Parse and check in one step; returns { formula, errors }.
export function compile(src, vocab) {
  try {
    const formula = parse(src);
    return { formula, errors: checkFormula(formula, vocab) };
  } catch (e) {
    if (e instanceof FormulaError) return { formula: null, errors: [`${e.message} (at character ${e.pos + 1})`] };
    throw e;
  }
}

// Which vocabulary items a formula uses, unfolding definitions.
export function usedNames(f, vocab) {
  const L = lookup(vocab);
  const used = new Set();
  const seenDefs = new Set();
  const visitTerm = (t) => { used.add(t.name); (t.args || []).forEach(visitTerm); };
  const visit = (g) => walk(g, (n) => {
    if (n.t === 'q') used.add(n.sort);
    if (n.t === 'atom') {
      used.add(n.p); n.args.forEach(visitTerm);
      const p = L.preds.get(n.p);
      if (p?.def && !seenDefs.has(n.p)) { seenDefs.add(n.p); visit(parse(p.def.body, p.def.params || [])); }
    }
    if (n.t === 'eq' || n.t === 'lt' || n.t === 'le') { visitTerm(n.a); visitTerm(n.b); }
  });
  visit(f);
  return used;
}
