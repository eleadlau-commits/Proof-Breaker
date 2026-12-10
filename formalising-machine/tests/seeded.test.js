// The M2 acceptance test: a single seeded error in the proposer's reading is caught through questions
// alone. A simulated person answers every question by the intended reading; the error is caught when a
// verdict contradicts the seeded reading. Every reading of every example and eval claim is seeded,
// except readings with hidden exceptions (known-facts semantics), readings made of several rules, the
// abelian misreading, and the two slowest rooms. The
// seeding operators are not the pieces' operators (pieces swap every/some, put two quantifiers or a
// relation's arguments in the other order, swap and/or, drop "not", and replace a piece by "always
// true"), so the machine is not tested against its own mutations. Here: negation over the wrong scope,
// a restriction joined with the wrong connective ("every A is B" with "&", "some A is B" with "->"),
// and the converse of an "if".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse, print, walk } from '../core/syntax.js';
import { runClaim } from '../core/claim.js';
import { compileClaim } from '../core/claim.js';
import { DEFAULT_BOUND } from '../core/worlds.js';
import { findWorld, not, and } from '../core/worlds.js';

const load = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));

export function seeds(ast) {
  const out = [];
  const each = (pred, change, label) => {
    let i = 0;
    walk(ast, (n) => {
      if (!pred(n)) return;
      const me = i++;
      const m = structuredClone(ast);
      let j = 0;
      walk(m, (x) => { if (pred(x) && j++ === me) change(x); });
      out.push({ label: `${label} at ${print(n).slice(0, 40)}`, ast: m });
    });
  };
  // Negation scope: "not (A and B)" read as "(not A) and B" (also for "or").
  each((n) => n.t === 'not' && !n.sugar && (n.a.t === 'and' || n.a.t === 'or'), (x) => {
    const inner = x.a; for (const k of Object.keys(x)) delete x[k];
    Object.assign(x, { t: inner.t, a: { t: 'not', a: inner.a }, b: inner.b, at: inner.at, id: inner.id });
  }, 'negation scope');
  // The textbook restriction error: "every A is B" written with "&", "some A is B" written with "->".
  each((n) => n.t === 'q' && n.restrict && (n.q === 'forall' || n.q === 'exists'), (x) => {
    x.body = { t: x.q === 'forall' ? 'and' : 'imp', a: x.restrict, b: x.body };
    delete x.restrict;
  }, 'restriction joined with the wrong connective');
  // The converse: "if A then B" written as "if B then A".
  each((n) => n.t === 'imp', (x) => { [x.a, x.b] = [x.b, x.a]; }, 'the converse');
  // (A "wrong name" family, one constant read as another of the same sort, was tried and dropped: no
  // claim here has two constants of one sort in a reading, so it produced no seed at all.)
  return out;
}

// Seeded readings that differ from the intended one in some scene within the bound (an equivalent
// seed is no error at all).
function differs(claim, intended, seeded) {
  const c = compileClaim({ ...claim, readings: [intended, { ...intended, id: 'Seed', formula: seeded }] });
  const [a, b] = c.readings.map((r) => r.ast);
  if (!a || !b) return false; // an ill-sorted seed (arguments of different sorts swapped) is not a plausible error
  const ctx = c.context.map((x) => x.ast).filter(Boolean);
  const bound = claim.bound ?? DEFAULT_BOUND; // the room's own bound
  return findWorld(c.vocab, [...ctx, and(a, not(b))], { bound }).found || findWorld(c.vocab, [...ctx, and(b, not(a))], { bound }).found;
}

// Every example and eval claim, every reading on the plain routes; the two slow rooms (group, s12) are
// left out to keep the suite under a few minutes.
const MAXQ = Number(process.env.SEED_MAXQ || 12);
const SLOW = new Set(['group-own-inverse.json', 's12.json']);
const CASES = [];
for (const d of ['examples', 'eval/claims']) for (const f of fs.readdirSync(new URL(`../${d}/`, import.meta.url)).sort()) {
  if (!f.endsWith('.json') || f === 'index.json' || SLOW.has(f)) continue;
  for (const r of load(`${d}/${f}`).readings || []) if (!r.minimise && !r.misreading && !r.parts?.length) CASES.push([`${d}/${f}`, r.id]);
}

test('a single seeded error in the reading is caught through questions alone (at most 12 questions)', () => {
  let tried = 0, caught = 0;
  const fam = {};
  const asked = [];
  let flagged = 0, byMore = 0;
  const misses = [];
  for (const [file, rid] of CASES) {
    const claim = load(file);
    const intended = claim.readings.find((r) => r.id === rid);
    if (!intended || !intended.formula) continue;
    const ast = compileClaim({ ...claim, readings: [intended] }).readings[0].ast;
    if (!ast) continue;
    for (const s of seeds(ast)) {
      const seeded = print(s.ast, { anchors: true });
      if (!differs(claim, intended, seeded)) continue;
      tried++;
      const c = { ...structuredClone(claim), choices: [], readings: [{ ...intended, id: 'Seed', formula: seeded, choices: {} }], verdicts: [] };
      const truth = compileClaim({ ...claim, readings: [intended] });
      let ok = false; let usedMore = false;
      // A seed that makes the reading true in no world is flagged before any question (the room shows
      // "no finite world"); it is counted apart, since no question is needed to catch it.
      const first = runClaim(c);
      if ((first.readings[0].flags || []).some((f) => f.kind === 'noFiniteWorld' || f.kind === 'inconsistent')) { flagged++; fam[s.label.split(' at ')[0]] = (fam[s.label.split(' at ')[0]] || 0) + 1; continue; }
      for (let q = 0; q < MAXQ && !ok; q++) {
        const r = runClaim(c);
        if (!r.question) break;
        const scene = r.question.scene;
        const want = answerBy(truth, scene, claim);
        if (want === null) { c.verdicts.push({ id: `v${q}`, scene, answer: 'cant' }); continue; }
        c.verdicts.push({ id: `v${q}`, scene, answer: want ? 'counts' : 'not' });
        if (process.env.SEED_TRACE && file.includes(process.env.SEED_TRACE)) console.log(s.label, q, r.question.kind, JSON.stringify(scene.answers), 'intended', want, (scene.description?.text || '').slice(0, 160));
        if (r.question.kind === 'more') usedMore = true;
        ok = runClaim(c).verdictStatus.Seed.contradicted.length > 0;
      }
      if (ok) { caught++; asked.push(c.verdicts.length); if (usedMore) byMore++; } else misses.push(`${file}: ${s.label}`);
      fam[s.label.split(' at ')[0].replace(/ as .*/, '')] = (fam[s.label.split(' at ')[0].replace(/ as .*/, '')] || 0) + 1;
    }
  }
  console.log('seeded errors by kind:', JSON.stringify(fam), `flagged with no question ${flagged}; caught by questions ${caught} of ${tried - flagged}; caught only after the planned questions, by further scenes: ${byMore}; questions needed:`, JSON.stringify(asked.sort((a, b) => a - b)));
  assert.ok(tried >= 10, `only ${tried} seeded errors were inequivalent`);
  assert.equal(caught + flagged, tried, `missed: ${misses.join('; ')}`);
});

import { evaluate } from '../core/claim.js';
import { worldFromJSON } from '../core/world.js';
function answerBy(compiled, scene, claim) {
  if (!scene || !scene.world) return null;
  const w = worldFromJSON(scene.world);
  return evaluate(compiled.readings[0].ast, w, compiled.vocab);
}
