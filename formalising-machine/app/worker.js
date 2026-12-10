// The engine runs here, off the page's thread, so the room stays smooth while worlds are searched
// (DAW's lesson: motion that stutters breaks the sense of one continuous object).

import { runClaim, compileClaim, activeContext } from '../core/claim.js';
import { exportLean } from '../core/lean.js';
import { parse, print } from '../core/syntax.js';
import { checkFormula } from '../core/vocab.js';
import { semanticsFor } from '../core/semantics.js';
import { describe } from '../core/describe.js';
import { worldToJSON } from '../core/world.js';

self.onmessage = (e) => {
  const { id, cmd, claim, formula, against } = e.data;
  try {
    if (cmd === 'run') {
      // One run serves both the room and the Lean export (the export reads only what the run found).
      const report = runClaim(claim);
      let lean = null;
      try { lean = exportLean(claim, report, compileClaim(claim)); } catch { /* the Lean tab says so */ }
      self.postMessage({ id, report, lean });
    } else if (cmd === 'lean') {
      const report = runClaim(claim, { pieces: true });
      self.postMessage({ id, text: exportLean(claim, report, compileClaim(claim)) });
    } else if (cmd === 'check') {
      self.postMessage({ id, errors: compileClaim(claim).errors });
    } else if (cmd === 'try') {
      // "Why not mine?": compile the speaker's formula and find a scene that splits it from a reading.
      const compiled = compileClaim(claim);
      let alt;
      try { alt = parse(formula); } catch (err) { self.postMessage({ id, errors: [err.message] }); return; }
      const errors = checkFormula(alt, compiled.vocab);
      if (errors.length) { self.postMessage({ id, errors }); return; }
      const R = compiled.readings.find((r) => r.id === against);
      const sem = semanticsFor([R, { minimise: [] }]);
      const ctx = activeContext(compiled);
      let s = sem.find([{ reading: alt, want: true }, { reading: R.ast, want: false }], ctx, compiled.vocab, { certify: true });
      let altSays = true;
      if (!s.found) { s = sem.find([{ reading: alt, want: false }, { reading: R.ast, want: true }], ctx, compiled.vocab, { certify: true }); altSays = false; }
      self.postMessage({ id, formula: print(alt), against, same: !s.found, bound: s.bound, certified: s.certified, altSays,
        scene: s.found ? { kind: s.scene.kind, world: s.scene.world ? worldToJSON(s.scene.world) : undefined, facts: s.scene.facts, conclusion: s.scene.conclusion, description: s.scene.world ? describe(s.scene.world, compiled.vocab) : s.scene.description, answers: { [against]: !altSays, mine: altSays } } : null });
    }
  } catch (err) {
    self.postMessage({ id, error: err.message, stack: err.stack });
  }
};
