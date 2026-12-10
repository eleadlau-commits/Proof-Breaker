// How a reading answers a scene, and how scenes are searched for. Every question is an instance of one
// relation, "what follows": given facts F and a conclusion C, C follows from reading R when C holds in
// every minimal world of R and F (for readings that minimise nothing, every world). Two cases:
//
//   situation  F is a complete world, C is "false": can this happen if the sentence is true?
//   facts      F fixes some predicates, C is one fact: knowing only F, does C follow?
//
// Views change how a scene is drawn and worded, never this relation, so scenes are searched and verdicts
// stored against the same thing the speaker is asked.

import { findWorld, not } from './worlds.js';
import { evaluate } from './world.js';

export const situation = {
  id: 'situation',
  // true: the scene can happen with the reading true; false: it cannot.
  answer(reading, scene, vocab) { return evaluate(reading, scene.world, vocab); },
  // A scene where each target reading gives the wanted answer.
  find(targets, context, vocab, opts) {
    const r = findWorld(vocab, [...context, ...targets.map((t) => (t.want ? t.reading : not(t.reading)))], opts);
    return r.found ? { found: true, scene: { kind: 'world', world: r.world, sizes: r.sizes }, tried: r.tried } : { found: false, bound: r.bound, certified: r.certified, budget: r.budget, tried: r.tried };
  },
};

const registry = new Map([['situation', situation]]);
export function registerSemantics(s) { registry.set(s.id, s); }
export function semantics(id) { return registry.get(id) || situation; }

// Which relation a set of readings must be compared under: minimising readings need the facts relation,
// which also covers plain readings (they minimise nothing).
export function semanticsFor(readings) {
  if (readings.some((r) => r.minimise && r.minimise.length)) return semantics('facts');
  return situation;
}
