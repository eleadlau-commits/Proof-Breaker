// Scenes in words. A world is described with fixed templates, never by a model: each predicate has a
// role template ("{0} read {1}") that must contain the sentence's own words it is threaded to, so the
// description uses the speaker's words. Facts not listed do not hold, and the description says so.

import { tuples, key } from './world.js';

export function thingNames(world, vocab) {
  const names = {};
  const taken = new Set();
  const prefixes = {};
  for (const s of vocab.sorts) {
    let p = (s.prefix || s.name[0]).toLowerCase();
    let i = 1;
    while (Object.values(prefixes).includes(p)) p = s.name.slice(0, ++i).toLowerCase();
    prefixes[s.name] = p;
  }
  for (const s of vocab.sorts) {
    const n = world.sizes[s.name] ?? 0;
    names[s.name] = [];
    for (let e = 0; e < n; e++) {
      const byConst = vocab.constants.filter((c) => c.sort === s.name && world.consts[c.name] === e).map((c) => c.say || c.name);
      let name = byConst[0] || (s.names && s.names[e]) || (s.ordered && s.unit ? `${s.unit} ${e + 1}` : `${prefixes[s.name]}${e + 1}`);
      while (taken.has(name)) name += "'";
      taken.add(name);
      names[s.name].push(name);
    }
  }
  return names;
}

export function fill(template, args) {
  return template.replace(/\{(\d+)\}/g, (_, i) => args[Number(i)] ?? '?');
}

// Check a role template: one slot per argument, and the threaded words of the sentence appear in it.
export function checkTemplate(pred, words, threadedWords) {
  const errors = [];
  if (!pred.say) return errors;
  const slots = new Set([...pred.say.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1])));
  const arity = (pred.args || []).length;
  for (let i = 0; i < arity; i++) if (!slots.has(i)) errors.push(`the template for ${pred.name} has no slot {${i}}`);
  for (const s of slots) if (s >= arity) errors.push(`the template for ${pred.name} has a slot {${s}} but only ${arity} argument(s)`);
  const lower = pred.say.toLowerCase();
  for (const w of threadedWords || []) {
    const word = (words[w] || '').toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
    if (word && !lower.includes(word)) errors.push(`the template for ${pred.name} ("${pred.say}") does not use the sentence's word "${words[w]}"`);
  }
  return errors;
}

export function describe(world, vocab, { only = null } = {}) {
  const names = thingNames(world, vocab);
  const lines = [];
  for (const s of vocab.sorts) {
    if (only && !only.has(s.name)) continue;
    const n = world.sizes[s.name] ?? 0;
    const label = n === 1 ? (s.gloss || s.name) : (s.plural || `${s.gloss || s.name}s`);
    lines.push({ kind: 'sort', sort: s.name, text: `${n === 0 ? 'No' : n} ${label}${n ? ': ' + names[s.name].join(', ') : ''}.` });
  }
  for (const f of vocab.functions) {
    if (only && !only.has(f.name)) continue;
    const table = world.funcs[f.name] || {};
    for (const t of tuples(f.args, world.sizes)) {
      const r = table[key(t)];
      if (r === undefined) continue;
      const args = t.map((e, i) => names[f.args[i]][e]);
      const text = f.say ? fill(f.say, [...args, names[f.result][r]]) : `${f.name}(${args.join(', ')}) = ${names[f.result][r]}`;
      lines.push({ kind: 'func', name: f.name, text });
    }
  }
  for (const p of vocab.predicates) {
    if (p.def || (only && !only.has(p.name))) continue;
    const set = world.preds[p.name] || new Set();
    const shown = [];
    for (const t of tuples(p.args || [], world.sizes)) {
      if (!set.has(key(t))) continue;
      const args = t.map((e, i) => names[p.args[i]][e]);
      shown.push(p.say ? fill(p.say, args) : `${p.name}(${args.join(', ')})`);
    }
    if (shown.length) for (const text of shown) lines.push({ kind: 'pred', name: p.name, text: cap(text) + '.', added: !!p.added });
    else lines.push({ kind: 'none', name: p.name, text: `Nothing of the form "${p.say ? fill(p.say, (p.args || []).map((_, i) => '…')) : p.name}".`, added: !!p.added });
  }
  lines.push({ kind: 'closed', text: 'Nothing else holds.' });
  return { names, lines, text: lines.map((l) => l.text).join(' ') };
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
