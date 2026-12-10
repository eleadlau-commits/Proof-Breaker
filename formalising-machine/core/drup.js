// An independent checker for "no solution" claims (DRUP proofs).
//
// Written separately from sat.js and sharing no code with it. A proof is the solver's learnt clauses
// in order, ending with the empty clause. Each clause must follow from the clauses before it by
// reverse unit propagation: assume every literal of the clause false, propagate units, and reach a
// conflict. If every step passes and the empty clause is reached, the original clauses truly have no
// solution.
//
// checkDRUP propagates with two watched literals, so large proofs are checked in seconds.
// checkDRUPNaive is the same check written as plainly as possible (scan every clause until nothing
// changes); the tests run both on many formulas and require the same verdict.

export function checkDRUP(clauses, proof) {
  if (!proof || !proof.length) return { ok: false, why: 'no proof given' };
  let maxVar = 0;
  for (const c of clauses) for (const l of c) maxVar = Math.max(maxVar, Math.abs(l));
  for (const c of proof) for (const l of c) maxVar = Math.max(maxVar, Math.abs(l));
  const idx = (l) => (l > 0 ? 2 * l : -2 * l + 1);
  const val = new Int8Array(2 * maxVar + 2);          // 1 true, -1 false, 0 unassigned
  const watches = Array.from({ length: 2 * maxVar + 2 }, () => []);
  const units = [];
  let hasEmpty = false;
  const add = (raw) => {
    const c = [...new Set(raw)];
    if (c.some((l) => c.includes(-l))) return;           // a tautology constrains nothing
    if (c.length === 0) { hasEmpty = true; return; }
    if (c.length === 1) { units.push(c[0]); return; }
    watches[idx(c[0])].push(c); watches[idx(c[1])].push(c);
  };
  for (const c of clauses) add(c);

  const trail = [];
  const set = (l) => { val[idx(l)] = 1; val[idx(-l)] = -1; trail.push(l); };
  const value = (l) => val[idx(l)];
  const follows = (lemma) => {
    if (hasEmpty) return true;
    trail.length = 0;
    let conflict = false;
    for (const l of lemma) { if (value(l) === 1) { conflict = true; break; } if (value(l) === 0) set(-l); }
    if (!conflict) for (const u of units) { if (value(u) === -1) { conflict = true; break; } if (value(u) === 0) set(u); }
    for (let q = 0; !conflict && q < trail.length; q++) {
      const falsified = -trail[q];
      const ws = watches[idx(falsified)];
      for (let i = 0; i < ws.length; i++) {
        const c = ws[i];
        if (c[0] === falsified) { c[0] = c[1]; c[1] = falsified; }
        if (value(c[0]) === 1) continue;
        let moved = false;
        for (let k = 2; k < c.length; k++) {
          if (value(c[k]) !== -1) {
            c[1] = c[k]; c[k] = falsified;
            watches[idx(c[1])].push(c);
            ws[i] = ws[ws.length - 1]; ws.pop(); i--;
            moved = true; break;
          }
        }
        if (moved) continue;
        if (value(c[0]) === -1) { conflict = true; break; }
        set(c[0]);
      }
    }
    for (const l of trail) { val[idx(l)] = 0; val[idx(-l)] = 0; }
    return conflict;
  };

  for (let i = 0; i < proof.length; i++) {
    const c = proof[i];
    if (!follows(c)) return { ok: false, why: `step ${i + 1} (${c.join(' ') || 'empty clause'}) does not follow by unit propagation` };
    if (c.length === 0) return { ok: true, steps: i + 1 };
    add(c);
  }
  return { ok: false, why: 'the proof never reaches the empty clause' };
}

export function checkDRUPNaive(clauses, proof) {
  if (!proof || !proof.length) return { ok: false, why: 'no proof given' };
  const known = clauses.map((c) => [...new Set(c)]);
  for (let i = 0; i < proof.length; i++) {
    const c = proof[i];
    if (!followsNaive(known, c)) return { ok: false, why: `step ${i + 1} (${c.join(' ') || 'empty clause'}) does not follow by unit propagation` };
    if (c.length === 0) return { ok: true, steps: i + 1 };
    known.push(c);
  }
  return { ok: false, why: 'the proof never reaches the empty clause' };
}

function followsNaive(known, clause) {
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
