// An independent checker for "no solution" claims (DRUP proofs).
//
// Written separately from sat.js and sharing no code with it. A proof is the solver's learnt clauses
// in order, ending with the empty clause. Each clause must follow from the clauses before it by
// reverse unit propagation: assume every literal of the clause false, propagate units, and reach a
// conflict. If every step passes and the empty clause is reached, the original clauses truly have no
// solution. Deliberately simple (no watched literals) so it is easy to read and trust.

export function checkDRUP(clauses, proof) {
  if (!proof || !proof.length) return { ok: false, why: 'no proof given' };
  const known = clauses.map((c) => [...new Set(c)]);
  for (let i = 0; i < proof.length; i++) {
    const c = proof[i];
    if (!follows(known, c)) return { ok: false, why: `step ${i + 1} (${c.join(' ') || 'empty clause'}) does not follow by unit propagation` };
    if (c.length === 0) return { ok: true, steps: i + 1 };
    known.push(c);
  }
  return { ok: false, why: 'the proof never reaches the empty clause' };
}

function follows(known, clause) {
  const val = new Map();
  for (const l of clause) {
    if (val.get(-l) === true) return true;
    val.set(-l, true); val.set(l, false);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of known) {
      let unassigned = null; let count = 0; let satisfied = false;
      for (const l of c) {
        const v = val.get(l);
        if (v === true) { satisfied = true; break; }
        if (v === undefined) { count++; unassigned = l; if (count > 1) break; }
      }
      if (satisfied || count > 1) continue;
      if (count === 0) return true;
      val.set(unassigned, true); val.set(-unassigned, false); changed = true;
    }
  }
  return false;
}
