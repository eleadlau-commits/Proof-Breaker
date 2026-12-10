// The "what follows" relation in full, for readings that minimise (defaults) and for comparing them with
// readings that do not. Registered as the 'facts' semantics.
//
// A reading may carry  minimise: [predicates]  (the abnormality predicates, kept out of scenes) and
// fixed: [predicates]  (what is known in a "known facts" scene: e.g. which birds are penguins). Every
// other predicate varies.
//
// Two kinds of scene:
//   world  a complete situation (visible predicates only). Can it happen if the sentence is true? Yes
//          when some setting of the hidden predicates makes the reading and the context true.
//   facts  the fixed predicates are known, nothing else; plus one conclusion. Does it follow? Yes when
//          the conclusion holds in every minimal world of the reading, the context and the facts.
//          For a reading that minimises nothing, "minimal" means every world.
//
// Minimality: a world W is minimal when no world on the same things, with the same fixed facts, has a
// strictly smaller set of abnormal facts. Counter search (one solver call per step):
//   1 find W with the reading, the context, the facts and not-C;
//   2 look for W' with the reading, the context, the facts and abnormal(W') strictly inside abnormal(W);
//   3 if W' exists, block every world whose abnormal set contains W's and go to 1;
//   4 if not, W is a minimal counter: C does not follow.
// If step 1 fails, C follows (within the bound). Minimality is second-order and is not certified.

import { Grounder } from './ground.js';
import { solve } from './sat.js';
import { tuples, key, worldToJSON } from './world.js';
import { sizeVectors } from './worlds.js';
import { registerSemantics } from './semantics.js';
import { describe, thingNames, fill } from './describe.js';
import { allWorlds } from './naive.js';

const MAX_ROUNDS = 200;

function hiddenPreds(vocab, metas) {
  const h = new Set(vocab.predicates.filter((p) => p.hidden).map((p) => p.name));
  for (const m of metas) for (const p of m.minimise || []) h.add(p);
  return h;
}

function ground(vocab, sizes, formulas) {
  const g = new Grounder(vocab, sizes);
  for (const f of formulas) g.assert(g.formula(f));
  return g;
}

function fixPreds(g, vocab, sizes, preds, truth) {
  for (const p of vocab.predicates) {
    if (!preds.has(p.name)) continue;
    for (const t of tuples(p.args || [], sizes)) {
      const v = g.var(`${p.name}:${key(t)}`);
      g.add([truth[p.name]?.has(key(t)) ? v : -v]);
    }
  }
}
function fixTerms(g, vocab, world) {
  for (const c of vocab.constants) if (world.consts[c.name] !== undefined) g.add([g.var(`${c.name}=${world.consts[c.name]}`)]);
  for (const f of vocab.functions) for (const [k, r] of Object.entries(world.funcs[f.name] || {})) g.add([g.var(`${f.name}:${k}=${r}`)]);
}

const asSets = (preds) => { const o = {}; for (const [p, s] of Object.entries(preds || {})) o[p] = s instanceof Set ? s : new Set(s); return o; };

// Can this complete scene happen with the reading (and context) true?
export function consistent(reading, context, vocab, world, hidden) {
  const g = ground(vocab, world.sizes, [...context, reading]);
  const visible = new Set(vocab.predicates.filter((p) => !p.def && !hidden.has(p.name)).map((p) => p.name));
  fixPreds(g, vocab, world.sizes, visible, asSets(world.preds));
  fixTerms(g, vocab, world);
  return solve(g.n, g.clauses, { log: false }).sat === true;
}

// Does the conclusion follow, knowing only the fixed facts?
export function follows(reading, meta, context, vocab, scene) {
  const sizes = scene.sizes;
  const fixed = new Set(meta.fixed || scene.fixed || []);
  const truth = asSets(scene.facts);
  const C = scene.conclusion;
  const base = () => {
    const g = ground(vocab, sizes, [...context, reading]);
    fixPreds(g, vocab, sizes, fixed, truth);
    return g;
  };
  const cLit = (g) => { const v = g.var(`${C.pred}:${key(C.args)}`); return C.value === false ? -v : v; };
  const minimise = meta.minimise || [];
  // Step 1 with blocking.
  const blocks = [];
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const g = base();
    g.add([-cLit(g)]);
    for (const b of blocks) g.add(b.map((name) => -g.var(name)));
    const r = solve(g.n, g.clauses, { log: false });
    if (!r.sat) return true;
    if (!minimise.length) return false;
    const ab = abnormal(g, r.model, vocab, sizes, minimise);
    // Step 2: a world with a strictly smaller abnormal set.
    const g2 = base();
    const abSet = new Set(ab);
    for (const p of vocab.predicates) if (minimise.includes(p.name)) for (const t of tuples(p.args || [], sizes)) {
      const name = `${p.name}:${key(t)}`;
      if (!abSet.has(name)) g2.add([-g2.var(name)]);
    }
    if (ab.length) g2.add(ab.map((name) => -g2.var(name)));
    else return false; // nothing abnormal: W is minimal
    const r2 = solve(g2.n, g2.clauses, { log: false });
    if (!r2.sat) return false; // W is a minimal counter
    blocks.push(ab);
  }
  return null; // capped: undecided
}

export function factsPossible(reading, context, vocab, sizes, fixed, facts) {
  const g = ground(vocab, sizes, [...context, reading]);
  fixPreds(g, vocab, sizes, fixed, asSets(facts));
  return solve(g.n, g.clauses, { log: false }).sat === true;
}

function abnormal(g, model, vocab, sizes, minimise) {
  const out = [];
  for (const p of vocab.predicates) if (minimise.includes(p.name)) for (const t of tuples(p.args || [], sizes)) {
    const name = `${p.name}:${key(t)}`;
    if (model[g.var(name)]) out.push(name);
  }
  return out;
}

// How far the known-facts view enumerates before it stops and says "not settled". Exported so a test
// can shrink them and check that a cut-short search never reads as "none".
export const FACTS_LIMITS = { worlds: 4096, factSets: 512, enumerate: 1 << 14 };

export const factsSemantics = {
  id: 'facts',
  answer(reading, scene, vocab, meta = {}, context = []) {
    const hidden = hiddenPreds(vocab, [meta, scene]);
    if (scene.kind === 'world') return consistent(reading, scene.context || context, vocab, normWorld(scene.world), hidden);
    // Facts impossible on this reading: nothing sensible follows, answer no.
    if (!factsPossible(reading, scene.context || context, vocab, scene.sizes, new Set(scene.fixed || []), scene.facts)) return false;
    return follows(reading, meta, scene.context || context, vocab, scene);
  },
  // Search scenes, smallest first: complete situations, then known-facts questions.
  find(targets, context, vocab, opts = {}) {
    const bound = Math.min(opts.bound ?? 3, 3);
    const hidden = hiddenPreds(vocab, targets);
    const fixed = new Set(targets.flatMap((t) => t.fixed || []));
    const visible = vocab.predicates.filter((p) => !p.def && !hidden.has(p.name));
    const visVocab = { ...vocab, predicates: visible };
    const kinds = opts.kinds || ['world', 'facts'];
    // Truncation is reported, never hidden: a size with too many worlds, a cut list of worlds, or a cut
    // list of fact sets makes a "none" unsettled (budget), not a finding.
    const cut = { worlds: 0, skipped: 0, facts: 0 };
    for (const sizes of sizeVectors(vocab, bound)) {
      // Complete situations: "can this happen?" First pass: only scenes whose exceptions the facts
      // explain (minimal worlds for every minimising reading that says yes), so a question shows a
      // penguin rather than a bird that fails to fly for no reason. Unexplained scenes come last.
      const worlds = kinds.includes('world') ? [...limited(safeWorlds(visVocab, sizes, cut), FACTS_LIMITS.worlds, cut)] : [];
      const TRUE = { t: 'true' };
      const fits = (w) => consistent(TRUE, context, vocab, w, hidden) && targets.every((t) => consistent(t.reading, context, vocab, w, hidden) === t.want);
      const explainedAll = (w) => targets.every((t) => !t.want || !(t.minimise || []).length || explained(t, context, vocab, w, hidden));
      const unexplained = [];
      for (const w of worlds) {
        if (!fits(w)) continue;
        if (explainedAll(w)) return { found: true, scene: { kind: 'world', world: w, sizes } };
        unexplained.push(w);
      }
      // Known facts: the fixed predicates known, one conclusion about a varying predicate.
      const fixedPreds = vocab.predicates.filter((p) => fixed.has(p.name));
      const varying = visible.filter((p) => !fixed.has(p.name));
      const fixedVocab = { ...vocab, constants: [], functions: [], predicates: fixedPreds };
      let n2 = 0;
      if (fixed.size && kinds.includes('facts')) for (const fw of safeWorlds(fixedVocab, sizes, cut)) {
        if (++n2 > FACTS_LIMITS.factSets) { cut.facts++; break; }
        // The known facts must be possible on every reading; otherwise the question is unfair
        // (from impossible facts everything follows).
        if (!targets.every((t) => factsPossible(t.reading, context, vocab, sizes, fixed, fw.preds))) continue;
        for (const p of varying) for (const t of tuples(p.args || [], sizes)) {
          const scene = { kind: 'facts', sizes, facts: fw.preds, fixed: [...fixed], conclusion: { pred: p.name, args: t, value: true } };
          let ok = true;
          for (const tg of targets) {
            const a = follows(tg.reading, tg, context, vocab, scene);
            if (a !== tg.want) { ok = false; break; }
          }
          if (ok) return { found: true, scene: { ...scene, description: describeFacts(scene, vocab) } };
        }
      }
      if (unexplained.length) return { found: true, scene: { kind: 'world', world: unexplained[0], sizes } };
    }
    const budget = cut.worlds + cut.skipped + cut.facts > 0;
    return { found: false, bound: Object.fromEntries(vocab.sorts.map((s) => [s.name, s.size ? s.size[1] : bound])), certified: false, budget, cut };
  },
};

function* limited(it, n, cut) { let i = 0; for (const x of it) { if (i++ >= n) { if (cut) cut.worlds++; return; } yield x; } }

// A complete scene is explained for a minimising reading when its exceptions are as few as the fixed
// facts allow: no world with the same fixed facts has a strictly smaller set of exceptions.
export function explained(t, context, vocab, world, hidden) {
  const sizes = world.sizes;
  const minimise = t.minimise || [];
  const visible = new Set(vocab.predicates.filter((p) => !p.def && !hidden.has(p.name)).map((p) => p.name));
  const w = normWorld(world);
  // The fewest exceptions this scene needs.
  let g = ground(vocab, sizes, [...context, t.reading]);
  fixPreds(g, vocab, sizes, visible, w.preds); fixTerms(g, vocab, w);
  let r = solve(g.n, g.clauses, { log: false });
  if (!r.sat) return false;
  let ab = abnormal(g, r.model, vocab, sizes, minimise);
  for (;;) {
    if (!ab.length) return true;
    const g2 = ground(vocab, sizes, [...context, t.reading]);
    fixPreds(g2, vocab, sizes, visible, w.preds); fixTerms(g2, vocab, w);
    shrink(g2, vocab, sizes, minimise, ab);
    const r2 = solve(g2.n, g2.clauses, { log: false });
    if (!r2.sat) break;
    g = g2; ab = abnormal(g2, r2.model, vocab, sizes, minimise);
  }
  // Could the fixed facts alone do with fewer?
  const fixed = new Set(t.fixed || []);
  const g3 = ground(vocab, sizes, [...context, t.reading]);
  fixPreds(g3, vocab, sizes, fixed, w.preds);
  shrink(g3, vocab, sizes, minimise, ab);
  return solve(g3.n, g3.clauses, { log: false }).sat !== true;
}

// Require the exception set to be strictly inside ab.
function shrink(g, vocab, sizes, minimise, ab) {
  const abSet = new Set(ab);
  for (const p of vocab.predicates) if (minimise.includes(p.name)) for (const t of tuples(p.args || [], sizes)) {
    const name = `${p.name}:${key(t)}`;
    if (!abSet.has(name)) g.add([-g.var(name)]);
  }
  g.add(ab.map((name) => -g.var(name)));
}

function* safeWorlds(vocab, sizes, cut) {
  try { yield* allWorlds(vocab, sizes, { limit: FACTS_LIMITS.enumerate }); } catch { if (cut) cut.skipped++; /* too many: this size is skipped, and the search says so */ }
}

function normWorld(w) {
  return { ...w, preds: asSets(w.preds) };
}

export function describeFacts(scene, vocab) {
  const w = { sizes: scene.sizes, consts: {}, funcs: {}, preds: asSets(scene.facts) };
  const names = thingNames(w, vocab);
  const lines = [];
  for (const s of vocab.sorts) {
    const n = scene.sizes[s.name] ?? 0;
    lines.push({ kind: 'sort', text: `${n} ${n === 1 ? (s.gloss || s.name) : (s.plural || (s.gloss || s.name) + 's')}: ${names[s.name].join(', ')}.` });
  }
  for (const pn of scene.fixed) {
    const p = vocab.predicates.find((x) => x.name === pn);
    for (const t of tuples(p.args || [], scene.sizes)) {
      const args = t.map((e, i) => names[p.args[i]][e]);
      const on = w.preds[pn]?.has(key(t));
      lines.push({ kind: 'fact', text: on ? `${cap(fill(p.say || `{0} is ${pn}`, args))}.` : `${cap(fill(p.sayNot || `it is not the case that ${p.say || pn}`, args))}.` });
    }
  }
  lines.push({ kind: 'closed', text: 'Nothing else is known.' });
  const cp = vocab.predicates.find((x) => x.name === scene.conclusion.pred);
  const cargs = scene.conclusion.args.map((e, i) => names[cp.args[i]][e]);
  const conclusionText = cap(fill(cp.say || `${cp.name}({0})`, cargs));
  return { names, lines, text: lines.map((l) => l.text).join(' ') + ` Conclusion: ${conclusionText}.`, conclusionText };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

registerSemantics(factsSemantics);
export { worldToJSON, describe };
