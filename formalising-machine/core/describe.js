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
  // Things named by a constant take its name; the others take the sort's names in order, skipping
  // names already used, so a scene never shows two things with one name.
  for (const s of vocab.sorts) taken.clear(), (() => {
    const n = world.sizes[s.name] ?? 0;
    names[s.name] = [];
    const constName = (e) => vocab.constants.filter((c) => c.sort === s.name && world.consts[c.name] === e).map((c) => c.say || c.name)[0];
    const used = new Set([...Array(n).keys()].map(constName).filter(Boolean));
    const pool = (s.names || []).filter((x) => !used.has(x));
    let next = 0;
    for (let e = 0; e < n; e++) {
      let name = constName(e);
      if (!name) {
        name = pool[next++] || (s.ordered && s.unit ? `${s.unit} ${e + 1}` : `${prefixes[s.name]}${e + 1}`);
      }
      while (taken.has(name)) name += "'";
      taken.add(name);
      names[s.name].push(name);
    }
  })();
  return names;
}

export function fill(template, args) {
  return template.replace(/\{(\d+)\}/g, (_, i) => args[Number(i)] ?? '?');
}

// Check a role template: one slot per argument, and the threaded words of the sentence appear in it.
const AUX = new Set(['is', 'are', 'was', 'were', 'be', 'been', 'am', 'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall', 'should']);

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
    if (AUX.has(word)) continue; // forms of "be" and "do" change with the template's grammar
    if (word && !lower.includes(word) && !lower.split(/[^\p{L}\p{N}']+/u).some((t) => stem(t) === stem(word))) errors.push(`the template for ${pred.name} ("${pred.say}") does not use the sentence's word "${words[w]}"`);
  }
  return errors;
}

// A rough English stem, so "flies" uses the word "fly" and "rents" uses "rent".
export function stem(w) {
  w = w.toLowerCase();
  if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
  else if (w.length > 4 && /(ches|shes|sses|xes|zes)$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  else if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  return w.length > 3 ? w.replace(/e$/, '') : w;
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
      lines.push({ kind: 'func', name: f.name, text: cap(text) + '.' });
    }
  }
  for (const p of vocab.predicates) {
    if (p.def || p.hidden || (only && !only.has(p.name))) continue;
    const set = world.preds[p.name] || new Set();
    const shown = [];
    for (const t of tuples(p.args || [], world.sizes)) {
      if (!set.has(key(t))) continue;
      const args = t.map((e, i) => names[p.args[i]][e]);
      shown.push(p.say ? fill(p.say, args) : `${p.name}(${args.join(', ')})`);
    }
    // A one-place predicate with a "sayNot" template spells out who lacks it (closed world made explicit).
    const all = tuples(p.args || [], world.sizes);
    if (p.sayNot && (p.args || []).length === 1 && all.length <= 6) {
      for (const t of all) {
        const args = t.map((e, i) => names[p.args[i]][e]);
        const on = set.has(key(t));
        lines.push({ kind: on ? 'pred' : 'not', name: p.name, text: cap(fill(on ? p.say : p.sayNot, args)) + '.', added: !!p.added });
      }
      continue;
    }
    if (shown.length) for (const text of shown) lines.push({ kind: 'pred', name: p.name, text: cap(text) + '.', added: !!p.added });
    else lines.push({ kind: 'none', name: p.name, text: `Nothing of the form "${p.say ? fill(p.say, (p.args || []).map((_, i) => '…')) : p.name}".`, added: !!p.added });
  }
  lines.push({ kind: 'closed', text: 'Nothing else holds.' });
  return { names, lines, text: lines.map((l) => l.text).join(' ') };
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
