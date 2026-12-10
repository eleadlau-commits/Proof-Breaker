// A CDCL SAT solver (conflict-driven clause learning) with a DRUP proof log.
//
// Variables are 1..n, literals are ±v, clauses are arrays of literals. `solve` returns
// { sat: true, model } with model[v] = true/false, or { sat: false, proof } where proof is the list of
// learnt clauses in order, ending with the empty clause. The proof is checked by drup.js, which shares
// no code with this file, so a bug here cannot turn into a false "no world".
//
// Parts: two watched literals per clause, first-UIP learning with clause minimisation, activity-based
// variable choice (VSIDS) with phase saving, Luby restarts.

export function solve(numVars, clauses, { maxConflicts = 2_000_000, log = true } = {}) {
  const n = numVars;
  const value = new Int8Array(n + 1);          // 0 unassigned, 1 true, -1 false
  const level = new Int32Array(n + 1);
  const reason = new Array(n + 1).fill(null);  // clause index that forced it
  const phase = new Int8Array(n + 1).fill(-1);
  const activity = new Float64Array(n + 1);
  let inc = 1;
  const trail = [];
  const trailLim = [];
  const db = [];                                // clauses (arrays); first two literals are watched
  const watches = new Map();                    // literal -> array of clause indices
  const proof = [];
  const W = (lit) => { let a = watches.get(lit); if (!a) { a = []; watches.set(lit, a); } return a; };
  const litVal = (lit) => { const v = value[Math.abs(lit)]; return lit > 0 ? v : -v; };

  // Heap of variables by activity.
  const heap = []; const pos = new Int32Array(n + 1).fill(-1);
  const less = (a, b) => activity[a] > activity[b];
  const up = (i) => { const x = heap[i]; while (i > 0) { const p = (i - 1) >> 1; if (!less(x, heap[p])) break; heap[i] = heap[p]; pos[heap[i]] = i; i = p; } heap[i] = x; pos[x] = i; };
  const down = (i) => { const x = heap[i]; const len = heap.length; for (;;) { let c = 2 * i + 1; if (c >= len) break; if (c + 1 < len && less(heap[c + 1], heap[c])) c++; if (!less(heap[c], x)) break; heap[i] = heap[c]; pos[heap[i]] = i; i = c; } heap[i] = x; pos[x] = i; };
  const push = (v) => { if (pos[v] >= 0) return; heap.push(v); pos[v] = heap.length - 1; up(heap.length - 1); };
  const pop = () => { const top = heap[0]; const last = heap.pop(); pos[top] = -1; if (heap.length) { heap[0] = last; pos[last] = 0; down(0); } return top; };
  for (let v = 1; v <= n; v++) push(v);
  const bump = (v) => { activity[v] += inc; if (activity[v] > 1e100) { for (let i = 1; i <= n; i++) activity[i] *= 1e-100; inc *= 1e-100; } if (pos[v] >= 0) up(pos[v]); };

  const assign = (lit, why) => {
    const v = Math.abs(lit);
    value[v] = lit > 0 ? 1 : -1; level[v] = trailLim.length; reason[v] = why; trail.push(lit);
  };

  // Load clauses: drop duplicates and tautologies; units go on the trail.
  const units = [];
  for (const c0 of clauses) {
    const c = [...new Set(c0)];
    if (c.some((l) => c.includes(-l))) continue;
    if (c.length === 0) return { sat: false, proof: log ? [[]] : null };
    if (c.length === 1) { units.push(c[0]); continue; }
    const idx = db.length; db.push(c); W(c[0]).push(idx); W(c[1]).push(idx);
  }
  for (const u of units) {
    const lv = litVal(u);
    if (lv === -1) { if (log) proof.push([]); return { sat: false, proof: log ? proof : null }; }
    if (lv === 0) assign(u, null);
  }

  let qhead = 0;
  const propagate = () => {
    while (qhead < trail.length) {
      const p = trail[qhead++];
      const falseLit = -p;
      const ws = W(falseLit);
      let i = 0, j = 0;
      while (i < ws.length) {
        const ci = ws[i++];
        const c = db[ci];
        if (c[0] === falseLit) { c[0] = c[1]; c[1] = falseLit; }
        if (litVal(c[0]) === 1) { ws[j++] = ci; continue; }
        let found = false;
        for (let k = 2; k < c.length; k++) {
          if (litVal(c[k]) !== -1) { c[1] = c[k]; c[k] = falseLit; W(c[1]).push(ci); found = true; break; }
        }
        if (found) continue;
        ws[j++] = ci;
        if (litVal(c[0]) === -1) {
          while (i < ws.length) ws[j++] = ws[i++];
          ws.length = j;
          return ci;
        }
        assign(c[0], ci);
      }
      ws.length = j;
    }
    return -1;
  };

  const seen = new Uint8Array(n + 1);
  const analyze = (confl) => {
    const learnt = [0];
    let pathC = 0; let p = 0; let idx = trail.length - 1;
    const cur = trailLim.length;
    let c = db[confl];
    for (;;) {
      for (const q of c) {
        if (q === p) continue;
        const v = Math.abs(q);
        if (!seen[v] && level[v] > 0) {
          seen[v] = 1; bump(v);
          if (level[v] >= cur) pathC++; else learnt.push(q);
        }
      }
      while (!seen[Math.abs(trail[idx])]) idx--;
      p = trail[idx]; idx--;
      const v = Math.abs(p);
      seen[v] = 0; pathC--;
      if (pathC === 0) break;
      c = db[reason[v]];
    }
    learnt[0] = -p;
    // Minimise: drop literals implied by others in the clause (local minimisation).
    const keep = [learnt[0]];
    for (let k = 1; k < learnt.length; k++) {
      const v = Math.abs(learnt[k]);
      const r = reason[v];
      if (r === null) { keep.push(learnt[k]); continue; }
      const redundant = db[r].every((q) => Math.abs(q) === v || seen[Math.abs(q)] || level[Math.abs(q)] === 0);
      if (!redundant) keep.push(learnt[k]);
    }
    for (let k = 1; k < learnt.length; k++) seen[Math.abs(learnt[k])] = 0;
    let bt = 0, bi = 1;
    for (let k = 1; k < keep.length; k++) { const lv = level[Math.abs(keep[k])]; if (lv > bt) { bt = lv; bi = k; } }
    if (keep.length > 1) { const t = keep[1]; keep[1] = keep[bi]; keep[bi] = t; }
    return { learnt: keep, bt };
  };

  const cancelUntil = (lv) => {
    if (trailLim.length <= lv) return;
    for (let k = trail.length - 1; k >= trailLim[lv]; k--) {
      const v = Math.abs(trail[k]);
      phase[v] = value[v]; value[v] = 0; reason[v] = null; push(v);
    }
    trail.length = trailLim[lv]; trailLim.length = lv; qhead = trail.length;
  };

  const luby = (x) => { let size = 1, seq = 0; while (size < x + 1) { seq++; size = 2 * size + 1; } while (size - 1 !== x) { size = (size - 1) >> 1; seq--; x = x % size; } return 2 ** seq; };
  let conflicts = 0; let restarts = 0; let budget = 100 * luby(0);

  for (;;) {
    const confl = propagate();
    if (confl >= 0) {
      conflicts++;
      if (trailLim.length === 0) { if (log) proof.push([]); return { sat: false, proof: log ? proof : null, conflicts }; }
      const { learnt, bt } = analyze(confl);
      if (log) proof.push(learnt.slice());
      cancelUntil(bt);
      if (learnt.length === 1) assign(learnt[0], null);
      else { const idx = db.length; db.push(learnt); W(learnt[0]).push(idx); W(learnt[1]).push(idx); assign(learnt[0], idx); }
      inc *= 1 / 0.95;
      if (conflicts >= maxConflicts) return { sat: null, conflicts };
      if (--budget <= 0) { restarts++; budget = 100 * luby(restarts); cancelUntil(0); }
      continue;
    }
    let v = 0;
    while (heap.length) { const x = pop(); if (value[x] === 0) { v = x; break; } }
    if (!v) {
      const model = new Array(n + 1).fill(false);
      for (let k = 1; k <= n; k++) model[k] = value[k] === 1;
      return { sat: true, model, conflicts };
    }
    trailLim.push(trail.length);
    assign(phase[v] === 1 ? v : -v, null);
  }
}
