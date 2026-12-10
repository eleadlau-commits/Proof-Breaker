// What the app says about a proposer's proof. Pure, so the tests hold the exact sentences the app shows.
// The status file is CI's record (app/lean-status.json); the export text is the app's own export of the
// claim it shows. A proof is matched only through the proofs file CI checked against that very export.
import { sha256, lookup, proofNote, proofsLookup } from './leanstatus.js';
import { exportProofs, ident, readingsWithGoal } from './lean.js';

export async function leanLookups(status, claim, exportText) {
  const leanHit = lookup(status, await sha256(exportText));
  // The proofs file imports the export by its CI module name, so it can only be matched once the export is.
  const proofsText = exportProofs(claim, leanHit ? leanHit.name : 'Export'); // 'Export': the name to save the export under
  const proofsHit = await proofsLookup(status, leanHit, proofsText);
  return { leanHit, proofsText, proofsHit };
}

// One proof's note. `compiled` is the compiled claim; `contextImpossible` is true when the room found no
// world for the context (then every goal holds vacuously).
export function proofChip({ proof, proofsHit, compiled, contextImpossible = false }) {
  if (!proof.reading) return proofNote(proofsHit, null);
  if (!readingsWithGoal(compiled).includes(proof.reading)) {
    const base = proofNote(proofsHit, ident(proof.reading));
    return base.startsWith('proof checked by Lean')
      ? `proof checked by Lean, but only for its own statement: reading ${proof.reading} has exceptions, and the export states no goal for it yet, so no proof can be bound to it`
      : base;
  }
  const note = proofNote(proofsHit, ident(proof.reading));
  if (contextImpossible && /has type goal_/.test(note)) return `${note.replace(/, so reading .*$/, '')}; but no world meets the context at any size the room searched, so as far as was searched this holds for nothing and says nothing about reading ${proof.reading}`;
  return note;
}

// The few words the header chip shows; the full note goes in its tooltip.
export function proofChipShort(note) {
  if (/^proof checked by Lean's kernel/.test(note)) return /holds for nothing/.test(note) ? 'Lean proof, vacuous (impossible context)' : 'Lean proof of this reading';
  if (/^proof checked by Lean/.test(note)) return 'Lean proof, of another statement';
  if (/not counted|rejected/.test(note)) return 'proof not counted by Lean';
  return 'proof not yet checked by Lean';
}
