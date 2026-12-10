// When does "no world up to the bound" prove there is no world at all?
//
// For sentences in the Bernays–Schönfinkel shape (no function symbols, and after pushing negations
// inward no "some" inside the scope of an "every"), a model can always be cut down to the named things
// and the witnesses of the outermost "some"s: everything the sentence says is then about those. So if
// there is a model at all, there is one with at most (constants + outer witnesses) things of each sort.
// A "some" nested inside an outer "at least n" may need a different witness for each of the n things,
// so it counts n times (and inside "at least m" inside "at least n", n times m).
// When the search covered that size, its "none" proves inconsistency, and the room may say so.
// Outside the shape (a "some" under an "every", functions, counting quantifiers other than an outer
// "at least", definitions), nothing is proved: the reading may need infinitely many things.

const UNIVERSAL = (q, pol) => (q === 'forall' && pol) || (q === 'exists' && !pol) || (q === 'no' && pol);
const EXISTENTIAL = (q, pol) => (q === 'exists' && pol) || (q === 'forall' && !pol) || (q === 'no' && !pol);

// Returns { inShape: true, witnesses: { sort: n } } or { inShape: false, why }.
export function smallModelBound(formulas, vocab) {
  const witnesses = {};
  const defs = new Set(vocab.predicates.filter((p) => p.def).map((p) => p.name));
  const fail = (why) => { throw Object.assign(new Error(why), { shape: true }); };
  const term = (t) => { if (t && t.t === 'app') fail('it uses a function'); };
  const walk = (f, pol, underAll, mult = 1) => {
    switch (f.t) {
      case 'true': case 'false': return;
      case 'atom': if (defs.has(f.p)) fail(`it uses the definition "${f.p}"`); (f.args || []).forEach(term); return;
      case 'eq': case 'lt': case 'le': term(f.a); term(f.b); return;
      case 'not': return walk(f.a, !pol, underAll, mult);
      case 'and': case 'or': walk(f.a, pol, underAll, mult); return walk(f.b, pol, underAll, mult);
      case 'imp': walk(f.a, !pol, underAll, mult); return walk(f.b, pol, underAll, mult);
      case 'iff': walk(f.a, pol, underAll, mult); walk(f.a, !pol, underAll, mult); walk(f.b, pol, underAll, mult); return walk(f.b, !pol, underAll, mult);
      case 'q': {
        // every x [R]. B = every x. R -> B;  some x [R]. B = some x. R and B;  no x [R]. B = not (some x. R and B)
        const [rPol, bPol] = f.q === 'forall' ? [!pol, pol] : f.q === 'exists' ? [pol, pol] : f.q === 'no' ? [!pol, !pol] : [pol, pol];
        if (UNIVERSAL(f.q, pol)) {
          if (f.restrict) walk(f.restrict, rPol, true);
          return walk(f.body, bPol, true);
        }
        if (EXISTENTIAL(f.q, pol)) {
          if (underAll) fail('a "some" sits inside an "every"');
          witnesses[f.sort] = (witnesses[f.sort] || 0) + mult;
          if (f.restrict) walk(f.restrict, rPol, false, mult);
          return walk(f.body, bPol, false, mult);
        }
        if (f.q === 'atleast' && pol && !underAll) {
          witnesses[f.sort] = (witnesses[f.sort] || 0) + mult * f.n;
          if (f.restrict) walk(f.restrict, pol, false, mult * f.n);
          return walk(f.body, pol, false, mult * f.n);
        }
        return fail(`it uses "${f.q}"${pol ? '' : ' under a "not"'}`);
      }
      default: return fail(`it uses "${f.t}"`);
    }
  };
  try {
    for (const f of formulas) walk(f, true, false);
  } catch (e) { if (e.shape) return { inShape: false, why: e.message }; throw e; }
  const need = {};
  for (const s of vocab.sorts) {
    const consts = vocab.constants.filter((c) => c.sort === s.name).length;
    need[s.name] = Math.max(s.size ? s.size[0] : 1, 1, (witnesses[s.name] || 0) + consts);
  }
  return { inShape: true, need };
}

// Does a "none" up to `bound` (sizes per sort) prove there is no world? Only when every sort's needed
// size is within what was searched.
export function noneProvesInconsistent(formulas, vocab, bound) {
  const r = smallModelBound(formulas, vocab);
  if (!r.inShape) return { proved: false, why: r.why };
  const short = Object.entries(r.need).filter(([s, n]) => (bound[s] ?? 0) < n);
  if (short.length) return { proved: false, why: `a model, if any, could need ${short.map(([s, n]) => `${n} ${s}`).join(', ')}, more than searched` };
  return { proved: true, need: r.need };
}
