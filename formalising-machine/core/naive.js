// The naive cross-check: enumerate every world of the given sizes and evaluate directly. Exponential,
// so only for tiny sizes, and only in tests. It shares no code with grounding or the solver, so when
// both agree on every query, the grounding (which the certificates do not cover) is cross-checked.

import { tuples, key, evaluate } from './world.js';

export function* allWorlds(vocab, sizes, { limit = 1 << 18 } = {}) {
  const slots = [];
  for (const c of vocab.constants) slots.push({ kind: 'const', name: c.name, choices: sizes[c.sort] });
  for (const f of vocab.functions) for (const t of tuples(f.args, sizes)) slots.push({ kind: 'func', name: f.name, k: key(t), choices: sizes[f.result] });
  for (const p of vocab.predicates) if (!p.def) for (const t of tuples(p.args || [], sizes)) slots.push({ kind: 'pred', name: p.name, k: key(t), choices: 2 });
  let total = 1;
  for (const s of slots) { total *= s.choices; if (total > limit) throw new Error('too many worlds for the naive check'); }
  if (slots.some((s) => s.choices === 0)) return;
  const pick = new Array(slots.length).fill(0);
  for (;;) {
    const w = { sizes: { ...sizes }, consts: {}, funcs: {}, preds: {} };
    for (const p of vocab.predicates) if (!p.def) w.preds[p.name] = new Set();
    slots.forEach((s, i) => {
      if (s.kind === 'const') w.consts[s.name] = pick[i];
      else if (s.kind === 'func') (w.funcs[s.name] ||= {})[s.k] = pick[i];
      else if (pick[i]) w.preds[s.name].add(s.k);
    });
    yield w;
    let i = 0;
    while (i < slots.length) { pick[i]++; if (pick[i] < slots[i].choices) break; pick[i] = 0; i++; }
    if (i === slots.length) return;
  }
}

export function naiveSatisfiable(vocab, formulas, sizes) {
  for (const w of allWorlds(vocab, sizes)) if (formulas.every((f) => evaluate(f, w, vocab))) return w;
  return null;
}
