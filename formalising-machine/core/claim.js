// Run a claim end to end: compile it, run every reading, split the options of every choice point,
// justify every piece, test every context item, check the stated reasons, apply the verdicts, choose the
// next question, and write the checked part of the trail. The result is plain data for the room.

import { parse, print, anchorsOf, walk } from './syntax.js';
import { normaliseVocab, checkVocab, checkFormula, usedNames } from './vocab.js';
import { findWorld, not, boundText as boundTextOf, floorsOf, DEFAULT_BOUND, artefactCheck, sizeVectors, either } from './worlds.js';

// Bounds are worded with each sort's smallest size ("with 2 to 3 Thing"), so they never claim sizes that
// were not searched. Every exported function that words a bound sets the floors of its vocabulary first.
let FLOORS = {};
const useFloors = (vocab) => { FLOORS = floorsOf(vocab); GROWS = (vocab?.sorts || []).some((so) => !so.size || so.size[0] !== so.size[1]); };
const boundText = (b) => boundTextOf(b, FLOORS);
// Why a reading may have no world, given what was and was not searched: only the possibilities the
// sizes leave open are named (no "more things" when the claim fixes every size; a world below the
// floor when that search was cut short).
let GROWS = true;
function noWorldWhy(inc) {
  const ways = ['it is inconsistent'];
  if (GROWS) ways.push('it needs more things than were searched, perhaps infinitely many');
  if (inc?.floorCut) ways.push("it holds only below the claim's smallest sizes (that search was cut short)");
  if (ways.length === 1) return { text: "the claim fixes every kind's size, so there are no larger sizes to need: at the only sizes it allows, it is inconsistent", either: false };
  return { text: `either ${ways.slice(0, -1).join(', ')}, or ${ways.at(-1)}`, either: true };
}
import { worldToJSON, worldFromJSON, evaluate } from './world.js';
import { describe, checkTemplate } from './describe.js';
import { reasons, pieceName, hypotheses } from './pieces.js';
import { ROUTES, rankRoutes, routeById, VIEWS } from './routes.js';
import { proposeSlots } from './context.js';
import { semanticsFor } from './semantics.js';
import { noneProvesInconsistent } from './smallmodel.js';
import { describeFacts } from './facts.js';
import { ident } from './lean.js';

export const FORMAT = 'ufm/1';
// Pieces are searched over the reading's whole bound, with a fixed SAT budget per search (deterministic,
// so CI and the browser get the same room); a search that hits the budget is "not settled", never "idle".
// Search budgets for pieces, hypotheses and further scenes. Exported so a test can shrink them and check
// that a cut-short search never reads as "idle", "same" or "not needed".
export const LIMITS = { pieceConflicts: 2_000, pieceGround: 150_000, splitConflicts: 50_000 };

export const STOP_WORDS = new Set(['the', 'a', 'an', ',', '.', ';', ':', '!', '?']);

export function compileClaim(claim, { routes = ROUTES } = {}) {
  const errors = [];
  const vocab = normaliseVocab(claim.vocabulary);
  errors.push(...checkVocab(vocab).map((e) => ({ where: 'vocabulary', text: e })));
  const one = (where, src, extraEnv) => {
    try {
      const f = parse(src);
      const errs = checkFormula(f, vocab, extraEnv);
      errors.push(...errs.map((e) => ({ where, text: e })));
      return errs.length ? null : f;
    } catch (e) {
      errors.push({ where, text: `${e.message}${e.pos !== undefined ? ` (at character ${e.pos + 1})` : ''}` });
      return null;
    }
  };
  const context = (claim.context || []).map((c) => ({ ...c, ast: c.formula ? one(`context ${c.id}`, c.formula) : null }));
  // A reading of several sentences (one claim per rule of a document) lists its parts; the reading
  // is their conjunction, and the parts are kept so a conflict can be shown rule by rule.
  const readings = (claim.readings || []).map((r) => {
    // A route record supplies the reading's default view. A reading whose route is not in the
    // catalogue is reported, and falls back to the plain situation view.
    const route = routes.find((x) => x.id === (r.route || 'classical'));
    if (!route) errors.push({ where: `reading ${r.id}`, text: `route "${r.route || 'classical'}" is not in the route catalogue` });
    const parts = (r.parts || []).map((pt) => ({ ...pt, ast: one(`reading ${r.id}, part ${pt.id}`, pt.formula) }));
    const formula = r.formula || parts.map((pt) => `(${pt.formula})`).join(' & ');
    // A reading's id names Lean declarations (readingA, w1_A): only a plain name is usable.
    const idOk = typeof r.id === 'string' && /^[A-Za-z_][A-Za-z0-9_']*$/.test(r.id);
    if (!idOk) errors.push({ where: 'readings', text: `reading id "${String(r.id).slice(0, 40)}" is not a usable name (letters, digits, _ and ', not starting with a digit)` });
    return { ...r, formula, parts, ast: idOk ? one(`reading ${r.id}`, formula) : null, view: r.view || route?.view || 'situation', minimise: r.minimise || [] };
  });
  // Two readings may not share an id, nor ids that become the same Lean name (A' and A_ are both readingA_).
  const leanIds = new Map();
  for (const r of readings) {
    if (typeof r.id !== 'string') continue;
    const k = ident(r.id);
    if (leanIds.has(k)) errors.push({ where: 'readings', text: leanIds.get(k) === r.id ? `two readings share the id "${r.id}"` : `reading ids "${leanIds.get(k)}" and "${r.id}" become the same Lean name (reading${k})` });
    else leanIds.set(k, r.id);
  }
  // minimise and fixed name predicates (the exceptions kept few; what a known-facts question takes as known).
  const predNames = new Set(vocab.predicates.filter((p) => !p.def).map((p) => p.name));
  for (const r of readings) for (const key of ['minimise', 'fixed']) for (const n of r[key] || []) {
    if (!predNames.has(n)) errors.push({ where: `reading ${r.id}`, text: `"${key}" lists "${n}", which is not a declared (undefined) predicate; it must name predicates, not sorts or functions` });
  }
  const bridges = (claim.bridges || []).map((b, i) => ({ ...b, ast: one(`bridge ${b.id || i + 1}`, b.formula) }));
  // Exception predicates (hidden, or minimised by a reading) may appear only in readings: the context is a
  // plain hypothesis in the Lean export, which has no masks for them.
  {
    const exc = new Set(vocab.predicates.filter((p) => p.hidden).map((p) => p.name));
    for (const r of readings) for (const p of r.minimise || []) exc.add(p);
    for (const [kind, items] of [['context item', context], ['bridge', bridges]]) for (const c of items) {
      if (!c.ast) continue;
      const used = new Set(); walk(c.ast, (n) => { if (n.t === 'atom' && exc.has(n.p)) used.add(n.p); });
      if (used.size) errors.push({ where: `${kind} ${c.id}`, text: `uses the exception predicate${used.size === 1 ? '' : 's'} ${[...used].join(', ')}; exceptions may appear only in readings (put this background knowledge into the reading itself, for example as one of its parts)` });
    }
  }
  const defAst = {};
  for (const p of vocab.predicates) if (p.def) {
    try {
      const f = parse(p.def.body, p.def.params || []);
      checkFormula(f, vocab, new Map((p.def.params || []).map((v, i) => [v, p.args[i]])));
      defAst[p.name] = f;
    } catch { /* reported by checkVocab */ }
  }
  // Role templates must use the sentence's own threaded words.
  const words = claim.words || [];
  for (const p of vocab.predicates) {
    const threaded = new Set();
    for (const r of readings) if (r.ast) walk(r.ast, (n) => { if (n.t === 'atom' && n.p === p.name) for (const w of n.at || []) threaded.add(w); });
    errors.push(...checkTemplate(p, words, [...threaded]).map((e) => ({ where: `template ${p.name}`, text: e })));
  }
  return { vocab, context, readings, bridges, errors, defAst };
}

// The context in force: every item that is assumed or stated, plus bridges.
export function activeContext(compiled, { without = null } = {}) {
  return [
    ...compiled.context.filter((c) => c.ast && c.id !== without && (c.status === 'assumed' || c.status === 'stated')).map((c) => c.ast),
    ...compiled.bridges.filter((b) => b.ast && b.id !== without).map((b) => b.ast),
  ];
}

export function coverage(claim, ast) {
  const words = claim.words || [];
  const map = ast ? anchorsOf(ast) : new Map();
  const threaded = [...map.keys()].filter((w) => w < words.length).sort((a, b) => a - b);
  const counted = words.map((w, i) => i).filter((i) => !STOP_WORDS.has(words[i].toLowerCase()) || map.has(i));
  const gaps = counted.filter((i) => !map.has(i));
  const added = [];
  if (ast) walk(ast, (n) => { if ((n.t === 'atom' || n.t === 'q') && !(n.at && n.at.length) && !(n.t === 'q' && n.sortAt && n.sortAt.length)) added.push({ piece: n.id, name: pieceName(n) }); });
  return { threaded, gaps, added, value: counted.length ? (counted.length - gaps.length) / counted.length : 1 };
}

const T = (r, want) => ({ reading: r.ast, want, minimise: r.minimise, fixed: r.fixed });

function sceneOut(scene, vocab, readings, sem, ctx = []) {
  if (!scene) return null;
  const answers = {};
  for (const r of readings) if (r.ast) answers[r.id] = sem.answer(r.ast, scene, vocab, r, ctx);
  const out = { kind: scene.kind, sizes: scene.sizes, answers };
  if (scene.world) { out.world = worldToJSON(scene.world); out.description = describe(scene.world, vocab); }
  if (scene.kind === 'facts') { out.facts = serialisePreds(scene.facts); out.fixed = scene.fixed; out.conclusion = scene.conclusion; out.description = scene.description || describeFacts(scene, vocab); }
  return out;
}

function serialisePreds(preds) { const o = {}; for (const [k, v] of Object.entries(preds || {})) o[k] = [...v].sort(); return o; }

// Scenes are compared by content, so verdicts can be matched to scenes.
export function sceneKey(scene) {
  if (!scene) return '';
  if (scene.world) {
    const w = scene.world;
    const preds = Object.keys(w.preds).sort().map((p) => `${p}:${[...w.preds[p]].sort().join('|')}`);
    const funcs = Object.keys(w.funcs || {}).sort().map((f) => `${f}:${Object.keys(w.funcs[f]).sort().map((k) => `${k}>${w.funcs[f][k]}`).join('|')}`);
    const consts = Object.keys(w.consts || {}).sort().map((c) => `${c}=${w.consts[c]}`);
    return [JSON.stringify(Object.keys(w.sizes).sort().map((k) => [k, w.sizes[k]])), ...consts, ...funcs, ...preds].join(';') + (scene.conclusion ? `?${scene.conclusion}` : '');
  }
  return JSON.stringify(scene);
}

// Verdicts are constraints on whole readings: a reading is contradicted when it answers a judged scene
// differently. "Can't tell" constrains nothing for readings that always decide a scene, and is logged.
export function applyVerdicts(compiled, verdicts, sem, ctx = []) {
  useFloors(compiled.vocab);
  const status = {};
  for (const r of compiled.readings) status[r.id] = { contradicted: [], agrees: [] };
  for (const v of verdicts || []) {
    if (v.answer === 'cant') continue;
    const scene = v.scene.world ? { ...v.scene, world: worldFromJSON(v.scene.world) } : v.scene;
    for (const r of compiled.readings) {
      if (!r.ast) continue;
      const a = sem.answer(r.ast, scene, compiled.vocab, r, ctx);
      if (a === null || a === undefined) continue;
      // "Misleading" means true but an odd thing to say (an implicature, not the truth condition).
      const want = v.answer === 'counts' || v.answer === 'misleading';
      (a === want ? status[r.id].agrees : status[r.id].contradicted).push(v.id);
    }
  }
  return status;
}

export function runClaim(claim, opts = {}) {
  const bound = opts.bound ?? claim.bound ?? DEFAULT_BOUND;
  const t0 = Date.now();
  const compiled = compileClaim(claim, { routes: opts.routes || ROUTES });
  const { vocab } = compiled;
  useFloors(vocab);
  const ctx = activeContext(compiled);
  const readings = compiled.readings.filter((r) => r.ast);
  const sem = cachedSemantics(semanticsFor(readings));
  const qopts = { bound, certify: opts.certify ?? true };
  const trail = [];
  const step = (s) => { trail.push({ id: `m${trail.length + 1}`, by: 'machine', mark: /not settled|cut short/.test(s.title || '') ? 'open' : 'checked', ...s }); };

  // Compile.
  step({ kind: 'compile', title: compiled.errors.length ? `The compiler found ${compiled.errors.length} problem(s)` : 'Every formula, template and definition compiles',
    why: compiled.errors.length ? compiled.errors.map((e) => `${e.where}: ${e.text}`).join(' · ') : 'Names, sorts, arities and role templates all check.' });

  // Routes: every route considered; cues logged.
  const ranked = rankRoutes(claim.text, opts.routes || ROUTES);
  const filled = new Set(readings.map((r) => r.route || 'classical'));
  const skipped = (claim.routes?.skipped || []);
  step({ kind: 'routes', title: `${ranked.filter((r) => r.cued).length} of ${ranked.length} routes cued by words; ${filled.size} filled`,
    why: `Cued: ${ranked.filter((r) => r.cued).map((r) => r.name).join(', ')}. Filled: ${[...filled].map((id) => routeById(id)?.name || id).join(', ')}.`,
    data: { ranked, filled: [...filled], unexplained: ranked.filter((r) => r.cued && !filled.has(r.id) && !skipped.some((s) => s.route === r.id)).map((r) => r.id) } });

  // Context candidates from the catalogue.
  const slots = proposeSlots(claim.text).filter((s) => s.cued);
  step({ kind: 'context-catalogue', title: `${slots.length} context slots cued`, why: slots.map((s) => s.name).join(', ') || 'none' });

  // Readings: a scene where each holds and one where it fails.
  const readingOut = [];
  const ctxOk = findWorld(vocab, ctx, qopts);
  // No world for the context up to the bound: search below the floor and re-check above the bound before
  // saying anything, and word the step from what those searches found.
  let contextStatus = null;
  if (!ctxOk.found) {
    const lowC = belowFloor({ proved: false }, ctx, vocab, bound);
    const artC = lowC.below ? null : artefactCheck(vocab, ctx, { bound });
    contextStatus = { none: true, bound: ctxOk.bound, below: lowC.below || null, above: artC?.artefact?.sizes || null, unsettled: !!(lowC.floorCut || artC?.unsettled) };
    const bt = boundText(ctxOk.bound);
    if (contextStatus.below) step({ kind: 'context', title: `The context has no world ${bt}, but one with ${sizesText(contextStatus.below)}, below the claim's smallest sizes`, why: `Every search adds the context, so at the claim's sizes no reading can be true or false: each reading below shows "never true" and "never false". The context itself is consistent (a world with ${sizesText(contextStatus.below)} meets it); the claim's smallest sizes rule out all of its worlds. Widen the sizes.`, data: { certified: ctxOk.certified } });
    else if (contextStatus.above) step({ kind: 'context', title: `The context has no world ${bt}, but one with ${sizesText(contextStatus.above)}, above the bound`, why: `Every search up to the bound adds the context, so there no reading can be true or false. The context itself is consistent (a world with ${sizesText(contextStatus.above)} meets it; re-checked: ${artC.covers.join('; ')}). The readings' own re-checks above the bound may show scenes; raise the bound to ask about them.`, data: { certified: ctxOk.certified } });
    else step({ kind: 'context', title: `The context has no world ${bt}${artC?.tried?.length ? ', nor at the larger sizes re-checked' : ''}${lowC.floorChecked ? ', nor below the claim\'s smallest sizes' : ''}`, why: `Every search adds the context, so with no world for the context no reading can be true or false in any world searched: each reading below shows "never true" and "never false". That says nothing about the readings; the finding is that the context is inconsistent${GROWS ? ' (or needs more things than were searched)' : ' at the only sizes the claim allows'}${contextStatus.unsettled ? ' (some of the searches below the floor or above the bound were cut short)' : ''}. No question can be asked until the context is fixed.`, data: { certified: ctxOk.certified } });
  }
  for (const r of readings) {
    const holds = sem.find([T(r, true)], ctx, vocab, qopts);
    const fails = sem.find([T(r, false)], ctx, vocab, qopts);
    const cov = coverage(claim, r.ast);
    step({ kind: 'run', title: `Reading ${r.id}: ${holds.found ? 'can be true' : cutShort(holds) ? 'not settled whether it can be true' : 'never true ' + boundText(holds.bound)}, ${fails.found ? 'can be false' : cutShort(fails) ? 'not settled whether it can be false' : 'never false ' + boundText(fails.bound)}`,
      why: `${cutShort(holds) || cutShort(fails) ? `Not settled: ${OPEN_WHY}. ` : ''}Searched worlds ${Object.values(FLOORS).some((f) => f > 1) ? `from each kind's smallest size the claim allows (${Object.entries(FLOORS).map(([k, f]) => `${f} ${k}`).join(', ')}) upward` : 'from size 1 upward'}${holds.found ? `; first world where it holds has ${sizesText(holds.scene.sizes)}` : ''}${fails.found ? `; first where it fails has ${sizesText(fails.scene.sizes)}` : ''}.${(!holds.found || !fails.found) ? ((holds.certified ?? fails.certified) ? ' The "none" is certified by the independent proof checker.' : '') : ''}`,
      refs: { readings: [r.id] } });
    // A "never" up to the bound is re-checked above the bound (one more, then double).
    const artefact = (res, want) => {
      if (res.found || sem.id !== 'situation') return undefined;
      const a = artefactCheck(vocab, [...ctx, want ? r.ast : not(r.ast)], { bound });
      const nNone = a.tried.filter((t) => t.result === 'none').length, nBig = a.tried.filter((t) => t.result === 'budget').length;
      if (!a.tried.length) { step({ kind: 'artefact', title: `Reading ${r.id}: "never ${want ? 'true' : 'false'}" not re-checked above the bound: the claim fixes every kind's size`, why: `Re-checked: nothing. ${a.covers.join('; ')}.`, refs: { readings: [r.id] } }); return { artefact: false, unsettled: false, tried: [], scene: null }; }
      step({ kind: 'artefact', title: `Reading ${r.id}: "never ${want ? 'true' : 'false'}" ${a.artefact ? `is an artefact of the cut-off: it is ${want ? 'true' : 'false'} with ${sizesText(a.artefact.sizes)}` : `still holds at the ${nNone} larger size${nNone === 1 ? '' : 's'} re-checked${nBig ? ` (${nBig} too large to search)` : ''}`}`,
        why: `Re-checked: ${a.covers.join('; ')}. ` + a.tried.map((t) => `${sizesText(t.sizes)} (${t.label}): ${t.result === 'found' ? `a world where it is ${want ? 'true' : 'false'}` : t.result === 'budget' ? 'too large to search' : 'none'}`).join('; ') + '.', refs: { readings: [r.id] } });
      return { artefact: !!a.artefact, unsettled: a.unsettled, tried: a.tried, scene: a.artefact ? sceneOut({ kind: 'world', world: a.artefact.world, sizes: a.artefact.sizes }, vocab, readings, sem, ctx) : null };
    };
    const hArt = artefact(holds, true), fArt = artefact(fails, false);
    // An artefact overturns the "never": the larger world is the reading's scene from now on, marked as
    // found above the bound, so flags, pieces and questions all see it.
    const above = (art) => ({ ...art.scene, beyondBound: true, cutoff: art });
    readingOut.push({ id: r.id, route: r.route || 'classical', view: r.view, formula: print(r.ast), anchored: print(r.ast, { anchors: true }), gloss: r.gloss, label: r.label, choices: r.choices || {},
      holds: holds.found ? sceneOut(holds.scene, vocab, readings, sem, ctx) : cutShort(holds) ? { open: true, bound: holds.bound, why: OPEN_WHY, cut: holds.cut } : hArt?.artefact ? above(hArt) : { none: true, bound: holds.bound, certified: holds.certified, cutoff: hArt, certificate: certificateOf(holds) },
      fails: fails.found ? sceneOut(fails.scene, vocab, readings, sem, ctx) : cutShort(fails) ? { open: true, bound: fails.bound, why: OPEN_WHY, cut: fails.cut } : fArt?.artefact ? above(fArt) : { none: true, bound: fails.bound, certified: fails.certified, cutoff: fArt, certificate: certificateOf(fails) },
      coverage: cov, used: [...usedNames(r.ast, vocab)] });

  }

  // Vacuity: a reading true only in one-element worlds (the "G = {0}" failure), or an "if" whose
  // condition can never hold (true for nothing, like a theorem about an impossible object).
  for (const ro of readingOut) {
    const r = readings.find((x) => x.id === ro.id);
    ro.flags = [];
    // No world at all, with the context: bounded search cannot tell an inconsistent reading from one that
    // needs an infinite domain (density, "every number has a successor"), so it says exactly that. In the
    // known-facts view the search below the floor is that view's own enumeration (never certified), and
    // the cut-down argument is not used.
    const finder = sem.id === 'situation' ? null : (v) => sem.find([T(r, true)], ctx, atSizes(vocab, v), { bound, kinds: ['world'] });
    if (ro.holds.none) ro.inconsistency = belowFloor(sem.id === 'situation' ? noneProvesInconsistent([...ctx, r.ast], vocab, ro.holds.bound) : { proved: false, why: 'in the known-facts view no cut-down argument is made' }, [...ctx, r.ast], vocab, bound, finder);
    if (ro.holds.none && ro.inconsistency.proved && ro.holds.certified) {
      ro.flags.push({ kind: 'inconsistent', text: `inconsistent with the context: no world at all. Proved, not just searched: in this sentence's shape any world could be cut down to ${sizesText(ro.inconsistency.need)}, and every size from 1 up to that was searched, with each "none" certified`, certified: true });
      step({ kind: 'vacuity', title: `Reading ${r.id} is inconsistent with the context (proved)`, why: `No "some" sits inside an "every" and there are no functions, so a world, if there were one, could be cut down to its named things and outer witnesses (a "some" inside an outer "at least n" counts n times): ${sizesText(ro.inconsistency.need)}. Every size from 1 up to that was searched, including any below the smallest size the claim sets, and each "none" certified.`, refs: { readings: [r.id] } });
    } else if (ro.holds.none && ro.inconsistency.below) {
      ro.flags.push({ kind: 'noFiniteWorld', text: `no world with the sizes the claim sets (${boundText(ro.holds.bound)}), but one with ${sizesText(ro.inconsistency.below)}, below the smallest size the claim allows: the size setting, not the reading, rules it out`, certified: ro.holds.certified });
      step({ kind: 'vacuity', title: `Reading ${r.id}: no world with the claim's sizes; one below them`, why: `With the context, no world ${boundText(ro.holds.bound)} makes it true, but a world with ${sizesText(ro.inconsistency.below)} does. The claim's smallest sizes leave that world out; widen them to see it.`, refs: { readings: [r.id] } });
    } else if (ro.holds.none) {
      const nw = noWorldWhy(ro.inconsistency);
      ro.flags.push({ kind: 'noFiniteWorld', text: `no world ${boundText(ro.holds.bound)} where it holds with the context: ${nw.text}${nw.either ? ' (bounded search cannot tell which)' : ''}`, certified: ro.holds.certified });
      step({ kind: 'vacuity', title: `Reading ${r.id}: no world ${boundText(ro.holds.bound)}`, why: `With the context, no world ${boundText(ro.holds.bound)} makes it true${ro.holds.certified ? ' (certified)' : ''}. ${nw.either ? `So ${nw.text}; a finite search cannot tell these apart. Not proved inconsistent: ${ro.inconsistency.why}.` : `So ${nw.text}.`}`, refs: { readings: [r.id] } });
    }
    if (sem.id !== 'situation') continue;
    if (!ro.holds.none) {
      const big = someSortHasTwo(vocab);
      if (big) {
        const w = findWorld(vocab, [...ctx, r.ast, big], qopts);
        // The one-element finding is re-checked above the bound like any "never".
        const art = !w.found ? artefactCheck(vocab, [...ctx, r.ast, big], { bound }) : null;
        if (art?.artefact) step({ kind: 'artefact', title: `Reading ${r.id}: "holds only in one-element worlds" is an artefact of the cut-off: it holds with ${sizesText(art.artefact.sizes)}`, why: `Re-checked: ${art.covers.join('; ')}.`, refs: { readings: [r.id] } });
        else if (!w.found) {
          ro.flags.push({ kind: 'trivial', text: `holds only in worlds with one thing of each kind ${boundText(w.bound)}`, certified: w.certified });
          step({ kind: 'vacuity', title: `Reading ${r.id} holds only in one-element worlds`, why: `Every world where it holds has a single thing of each kind ${boundText(w.bound)}${w.certified ? ' (certified)' : ''}. A statement meant about real structures that only one-element structures satisfy is usually mis-stated (the "G = {0}" failure).`, refs: { readings: [r.id] } });
        }
      }
    }
    if (ro.fails.none && !ro.holds.none) {
      // Below the claim's smallest sizes first: a reading false there is not "a theorem".
      const low = belowFloor({ proved: false }, [...ctx, not(r.ast)], vocab, bound);
      if (low.below) {
        ro.flags.push({ kind: 'always', text: `true in every world ${boundText(ro.fails.bound)}, the sizes the claim allows; but false with ${sizesText(low.below)}, below them: true because of the size setting, not a theorem`, certified: ro.fails.certified, below: low.below });
        step({ kind: 'vacuity', title: `Reading ${r.id}: never false with the claim's sizes, but false below them`, why: `No world ${boundText(ro.fails.bound)} makes it false, but a world with ${sizesText(low.below)} does. The claim's smallest sizes leave that world out, so the reading holds because of them.`, refs: { readings: [r.id] } });
      } else {
        // Sizes the claim fixes are not re-checked above, and a search below the floor may be cut short:
        // then "never false" holds only at the sizes searched, and nothing is called a theorem.
        const capped = fixedSortsIn([r.ast, ...ctx], vocab);
        if (capped.length || low.floorCut) {
          ro.flags.push({ kind: 'always', atClaimSizes: true, capped, floorCut: !!low.floorCut, text: `true in every world ${boundText(ro.fails.bound)}, the sizes the claim allows; ${capped.length ? `the claim fixes the size of ${capped.join(', ')}, and larger sizes were not re-checked` : 'the search below the claim\'s smallest sizes was cut short'}, so it is not shown to be a theorem`, certified: ro.fails.certified });
        } else ro.flags.push({ kind: 'always', text: `true in every world ${boundText(ro.fails.bound)}${low.floorChecked ? ', and in every smaller one' : ''}: a theorem if that is what is meant, otherwise a reading that says nothing`, certified: ro.fails.certified });
      }
    }
    let f = r.ast; const vars = [];
    while (f.t === 'q' && f.q === 'forall' && !f.restrict) { vars.push(f); f = f.body; }
    if (f.t === 'imp') {
      let cond = f.a;
      for (const q of [...vars].reverse()) cond = { t: 'q', q: 'exists', v: q.v, sort: q.sort, body: cond };
      const w = findWorld(vocab, [...ctx, cond], qopts);
      // The vacuity search is a "never" too: re-checked above the bound before it becomes a flag.
      const art = !w.found ? artefactCheck(vocab, [...ctx, cond], { bound }) : null;
      if (art?.artefact) step({ kind: 'artefact', title: `Reading ${r.id}: "its if part can never hold" is an artefact of the cut-off: it holds with ${sizesText(art.artefact.sizes)}`, why: `Re-checked: ${art.covers.join('; ')}. So the reading is not vacuous.`, refs: { readings: [r.id] } });
      else if (!w.found) {
        ro.flags.push({ kind: 'vacuous', text: `its "if" part can never hold ${boundText(w.bound)}, so it is true for nothing`, certified: w.certified });
        step({ kind: 'vacuity', title: `Reading ${r.id} is vacuous`, why: `Its condition has no world ${boundText(w.bound)}${w.certified ? ' (certified)' : ''}, so the reading holds whatever its conclusion says.`, refs: { readings: [r.id] } });
      }
    }
  }

  // Conflicts: a reading of several rules that can never hold. For each rule, the smallest scene in
  // which every other rule holds and this one fails: where the rules collide.
  for (const ro of readingOut) {
    const r = readings.find((x) => x.id === ro.id);
    if (!ro.holds.none || (r.parts || []).length < 2 || r.parts.some((pt) => !pt.ast)) continue;
    const collisions = [];
    for (const pt of r.parts) {
      const others = r.parts.filter((x) => x !== pt);
      const w = findWorld(vocab, [...ctx, ...others.map((x) => x.ast), not(pt.ast)], { ...qopts, certify: false });
      collisions.push({ part: pt.id, text: pt.text, scene: w.found ? sceneOut({ kind: 'world', world: w.world, sizes: w.world.sizes }, vocab, readings, sem, ctx) : null,
        otherParts: others.map((x) => x.id) });
    }
    ro.conflict = { certified: ro.holds.certified, bound: ro.holds.bound, collisions };
    step({ kind: 'conflict', title: `Reading ${r.id}: the rules ${r.parts.map((pt) => `"${pt.text}"`).join(' and ')} cannot all hold ${boundText(ro.holds.bound)}`,
      why: `${ro.holds.certified ? 'Certified by the independent proof checker. ' : ''}${collisions.filter((c) => c.scene).map((c) => `Where the others hold, "${c.text}" fails in a scene with ${sizesText(c.scene.sizes)}.`).join(' ')}`,
      refs: { readings: [r.id] } });
  }

  // Pieces: reasons and minimal pairs.
  const pieceOut = {};
  if (opts.pieces !== false) for (const r of readings) {
    if (readingOut.find((x) => x.id === r.id)?.holds.none) {
      pieceOut[r.id] = [];
      step({ kind: 'pieces', title: `Reading ${r.id}: pieces not analysed`, why: 'The reading can never hold, so every change to a piece that keeps it impossible looks idle. The reason it fails is shown instead (the conflict, or the context).', refs: { readings: [r.id] } });
      continue;
    }
    const ro = readingOut.find((x) => x.id === r.id);
    // A theorem (true in every world): ask which hypotheses it needs instead of mutating pieces.
    if (sem.id === 'situation' && ro?.fails.none) {
      const hs = hypotheses(r.ast, ctx, vocab, { bound, maxConflicts: LIMITS.pieceConflicts, budget: LIMITS.pieceGround, certify: true });
      if (hs) {
        const nodes = new Map(); walk(r.ast, (n) => nodes.set(n.id, n));
        pieceOut[r.id] = hs.map((h) => ({ piece: h.piece, name: `hypothesis ${h.text}`, at: nodes.get(h.piece)?.at || [], label: `drop "${h.text}"`, hypothesis: true,
          needed: h.needed, idle: false, unsettled: h.unsettled, bound: h.bound, certified: h.certified,
          scene: h.world ? sceneOut({ kind: 'world', world: h.world, sizes: h.world.sizes }, vocab, readings, sem, ctx) : null, pair: null }));
        const need = hs.filter((h) => h.needed).length;
        // False below the claim's smallest sizes: not a theorem, and the findings hold only at the claim's sizes.
        const low = ro.flags?.find((f) => f.kind === 'always' && (f.below || f.atClaimSizes));
        if (low) for (const p of pieceOut[r.id]) p.atClaimSizes = true;
        const lowWhy = !low ? '' : low.below ? `It is false with ${sizesText(low.below)}, below the claim's smallest sizes, so what follows holds only at the sizes the claim allows. `
          : low.capped?.length ? `The claim fixes the size of ${low.capped.join(', ')}, and larger sizes were not re-checked, so what follows holds only at the sizes the claim allows. `
          : 'The search below the claim\'s smallest sizes was cut short, so what follows holds only at the sizes searched. ';
        step({ kind: 'pieces', title: low ? `Reading ${r.id} holds at every size the claim allows (${low.below ? 'not a theorem' : 'not shown to be a theorem'}): ${need} of ${hs.length} hypotheses are needed at those sizes` : `Reading ${r.id} is a theorem: ${need} of ${hs.length} hypotheses are needed`,
          why: lowWhy + hs.map((h) => (h.needed ? `Without "${h.text}" there is a counterexample with ${sizesText(h.world.sizes)}.` : h.unsettled ? `Without "${h.text}": not settled ${boundText(h.bound)}.` : `"${h.text}" is not needed ${boundText(h.bound)}${h.certified ? ' (certified)' : ''}: the others already give the conclusion.`)).join(' '), refs: { readings: [r.id] } });
        continue;
      }
    }
    const rs = reasons(r.ast, ctx, vocab, { bound, maxConflicts: LIMITS.pieceConflicts, budget: LIMITS.pieceGround }, sem, r);
    // When the reading's own answer changes above the bound, "idle up to the bound" says nothing.
    const roA = readingOut.find((x) => x.id === r.id);
    if (roA && (roA.holds.beyondBound || roA.fails.beyondBound)) for (const x of rs) if (x.idle) { x.idle = false; x.unsettled = true; x.whyUnsettled = 'the reading changes its answer above the bound, and a search up to the bound cannot show what a piece does there'; }
    // A reading that gives one answer to every scene this view can show (a hidden predicate with
    // nothing known, say) cannot have its pieces told apart by any scene: that is not a piece doing
    // nothing, so it is not called idle.
    if (roA && sem.id !== 'situation' && (roA.holds.none || roA.fails.none)) for (const x of rs) if (x.idle) { x.idle = false; x.unaskable = true; x.whyUnaskable = `reading ${r.id} gives the same answer in every scene this view can show, so no scene can ask about its pieces here`; }
    const nodes = new Map(); walk(r.ast, (n) => nodes.set(n.id, n));
    pieceOut[r.id] = rs.map((x) => ({ piece: x.piece, name: pieceName(nodes.get(x.piece)), at: nodes.get(x.piece)?.at || [], label: x.label, idle: x.idle, unsettled: !!x.unsettled, whyUnsettled: x.whyUnsettled, unaskable: !!x.unaskable, whyUnaskable: x.whyUnaskable, searched: x.searched, mutant: x.mutant, readingSays: x.readingSays,
      scene: x.scene ? sceneOut(x.scene, vocab, readings, sem, ctx) : null,
      pair: x.pair ? { scene: sceneOut({ kind: 'world', world: x.pair.world, sizes: x.pair.world.sizes }, vocab, readings, sem, ctx), changes: x.pair.changes } : null,
      bound: x.bound }));
    const idle = rs.filter((x) => x.idle);
    const open = rs.filter((x) => x.unsettled);
    const unaskable = rs.filter((x) => x.unaskable);
    // Pieces that no mutation operator reaches yet are counted and named, not left out silently.
    const reached = new Set(rs.map((x) => x.piece));
    const unanalysed = [];
    walk(r.ast, (n) => { if (((n.t === 'q' && !['forall', 'exists', 'most'].includes(n.q)) || n.t === 'imp' || n.t === 'iff') && !reached.has(n.id)) unanalysed.push(n.t === 'q' ? `"${n.q}"` : n.t === 'imp' ? '"->"' : '"<->"'); });
    step({ kind: 'pieces', title: `Reading ${r.id}: ${rs.length - idle.length - open.length - unaskable.length} of ${rs.length} pieces have a reason${idle.length ? `; ${idle.length} idle` : ''}${open.length ? `; ${open.length} not settled` : ''}${unaskable.length ? `; ${unaskable.length} cannot be asked about here` : ''}${unanalysed.length ? `; ${unanalysed.length} not analysed` : ''}`,
      why: [idle.length ? `Idle (no scene tells the reading from "${idle.map((x) => x.label).join('", "')}" ${boundText(idle[0].bound)}, searched in full at every size in that range): a sign the piece does nothing.` : '',
        ...[...new Set(open.map((x) => x.whyUnsettled || ''))].map((w) => { const xs = open.filter((x) => (x.whyUnsettled || '') === w); return `Not settled ("${xs.map((x) => x.label).join('", "')}"): ${w || 'the search was cut short before the bound (out of budget, or too many worlds at some size)'}, so nothing is concluded.`; }),
        unaskable.length ? `Cannot be asked about here: ${unaskable[0].whyUnaskable}.` : '',
        !idle.length && !open.length && !unaskable.length ? 'Every piece analysed changes what the reading says in some scene.' : '',
        unanalysed.length ? `Not analysed: ${[...new Set(unanalysed)].join(', ')} (no mutation operator for these yet, so their reason is not shown).` : ''].filter(Boolean).join(' '), refs: { readings: [r.id] } });
  }

  // Choice points: split the options.
  const choiceOut = [];
  const verdictStatus = applyVerdicts(compiled, claim.verdicts, sem, ctx);
  const live = (r) => verdictStatus[r.id].contradicted.length === 0;
  for (const c of claim.choices || []) {
    const opts2 = c.options.map((o) => ({ ...o, readings: readings.filter((r) => (r.choices || {})[c.id] === o.id).map((r) => r.id) }));
    const rep = (o) => readings.find((r) => (r.choices || {})[c.id] === o.id && live(r)) || readings.find((r) => (r.choices || {})[c.id] === o.id);
    const reps = opts2.map((o) => ({ o, r: rep(o) })).filter((x) => x.r);
    const splits = [];
    for (let i = 0; i < reps.length; i++) for (let j = i + 1; j < reps.length; j++) {
      const A = reps[i].r, B = reps[j].r;
      // A split search has a conflict budget too: a hard pair is "not settled", never a hung room.
      const sopts = { ...qopts, maxConflicts: LIMITS.splitConflicts };
      let s = sem.find([T(A, true), T(B, false)], ctx, vocab, sopts);
      if (!s.found) s = either(s, sem.find([T(A, false), T(B, true)], ctx, vocab, sopts));
      splits.push({ a: reps[i].o.id, b: reps[j].o.id, ra: A.id, rb: B.id, scene: s.found ? sceneOut(s.scene, vocab, readings, sem, ctx) : null, same: !s.found && !cutShort(s), open: cutShort(s), bound: s.bound, certified: s.certified });
      step({ kind: 'split', title: s.found ? `"${label(reps[i].o)}" and "${label(reps[j].o)}" are told apart by a scene` : cutShort(s) ? `"${label(reps[i].o)}" and "${label(reps[j].o)}": not settled` : `"${label(reps[i].o)}" and "${label(reps[j].o)}" are the same ${boundText(s.bound)}`,
        why: s.found ? `In the scene, reading ${A.id} says ${yes(s.scene, A, vocab, sem, ctx)} and reading ${B.id} says ${yes(s.scene, B, vocab, sem, ctx)}.` : cutShort(s) ? `No scene told them apart, but ${OPEN_WHY}.` : 'No scene within the bound gives them different answers; they are marked the same within the bound, not merged.',
        refs: { readings: [A.id, B.id], words: c.at || [] } });
    }
    // An option whose reading is true in no scene at all (inconsistent, or needing infinitely many
    // things) cannot be told apart by asking: every scene "splits" it from the rest, and an answer
    // either way says nothing about it. Such options are not asked about; the room shows their flag.
    const never = (x) => readingOut.find((ro) => ro.id === x.r.id)?.holds?.none;
    for (const x of reps.filter((x) => live(x.r) && never(x))) step({ kind: 'not-asked', title: `"${label(x.o)}" is not asked about`, why: `Its reading ${x.r.id} is true in no scene ${boundText(readingOut.find((ro) => ro.id === x.r.id).holds.bound)}, so no answer about a scene could tell it apart from the others.`, refs: { readings: [x.r.id], words: c.at || [] } });
    const liveOpts = reps.filter((x) => live(x.r) && !never(x));
    const best = liveOpts.length >= 2 ? bestSplit(liveOpts.map((x) => x.r), ctx, vocab, sem, qopts) : null;
    if (best) step({ kind: 'best-split', title: `Best question for "${c.title || c.id}"`, why: `Of the target splits tried, the most even one that exists splits the ${liveOpts.length} live options ${best.split.join(' / ')}.`, refs: { words: c.at || [] } });
    choiceOut.push({ id: c.id, title: c.title, at: c.at || [], star: c.star, why: c.why, options: opts2.map((o) => ({ id: o.id, label: o.label, readings: o.readings, live: o.readings.some((id) => live(readings.find((r) => r.id === id) || { id })) })), splits,
      best: best ? { scene: sceneOut(best.scene, vocab, readings, sem, ctx), split: best.split } : null, settled: liveOpts.length < 2 });
  }

  // Context: is each item load-bearing?
  const contextOut = [];
  const items = [...compiled.context, ...compiled.bridges.map((b) => ({ ...b, status: 'bridge', slot: 'bridge' }))];
  if (opts.context !== false) for (const c of items) {
    if (!c.ast) { contextOut.push({ id: c.id, text: c.text, status: c.status, slot: c.slot, why: c.why, formula: c.formula }); continue; }
    const lb = loadBearing(compiled, c.id, readings, vocab, sem, qopts);
    contextOut.push({ id: c.id, text: c.text, status: c.status, slot: c.slot, why: c.why, formula: c.formula, loadBearing: lb.open ? null : lb.changes.length > 0, open: lb.open, changes: lb.changes, scene: lb.scene ? sceneOut(lb.scene, vocab, readings, sem, ctx) : null });
    step({ kind: 'load-bearing', title: `Context ${c.id} is ${lb.changes.length ? 'load-bearing' : lb.open ? 'not settled as load-bearing or not' : 'not load-bearing'}`, why: lb.changes.length ? lb.changes.join('; ') : lb.open ? `No change was found, but ${OPEN_WHY}.` : `Dropping it changes no conclusion the room shows ${boundText(lb.bound || {})}.`, refs: { context: [c.id] } });
  }

  // Stated reasons that make checkable claims.
  const statedOut = (claim.trail || []).map((s) => {
    const checks = (s.claims || []).map((cl) => checkClaim(cl, compiled, readings, vocab, ctx, sem, qopts, contextOut));
    const flagged = checks.some((x) => x.ok === false);
    return { ...s, by: s.by || 'proposer', mark: checks.length && checks.every((x) => x.ok) ? 'checked' : 'stated', checks, flagged };
  });

  // Judged scenes, re-answered by every reading on every run (the regression suite of meaning).
  const verdictScenes = (claim.verdicts || []).map((v) => ({ id: v.id, by: v.by, answer: v.answer,
    scene: sceneOut(v.scene.world ? { ...v.scene, world: worldFromJSON(v.scene.world) } : v.scene, vocab, readings, sem, ctx) }));

  // The residual: what the verdicts leave standing, with soft weights, and what is still open.
  const residual = makeResidual(claim, compiled, verdictStatus, choiceOut, statedOut, bound, readingOut);
  if (residual.missing) step({ kind: 'missing', title: 'No proposed reading fits every verdict', why: `After your ${residual.judged} answers, ${residual.missingWhy}. Either an answer was a slip, or the reading you mean was never proposed: use "Why not mine?" to add it.` });

  // Next question.
  let question = !ctxOk.found ? { kind: 'context', scene: null, why: contextStatus.below ? `The context has no world ${boundText(ctxOk.bound)}, but one with ${sizesText(contextStatus.below)}: the claim's smallest sizes rule out every world of the context, so no scene can be asked about. Widen the sizes.`
      : contextStatus.above ? `The context has no world ${boundText(ctxOk.bound)}, but one with ${sizesText(contextStatus.above)}: no scene up to the bound meets the context, so none can be asked about. Raise the bound.`
      : `The context has no world ${boundText(ctxOk.bound)}${GROWS ? ', nor at the larger sizes re-checked' : ''}, so no scene can be shown: every scene searched breaks the context. Fix the context first: the Context panel lists its items.` }
    : residual.missing ? { kind: 'missing', why: `No proposed reading fits: ${residual.missingWhy}.`, scene: null }
    : nextQuestion(choiceOut, readingOut, pieceOut, claim.verdicts || [], claim, compiled, residual);
  // When every planned question has an answer, the room does not stop while scenes remain: it asks a
  // further scene for the leading reading, different from every scene already judged, on the side
  // (says yes, says no) with fewer answers so far. A wrong reading can hide from a few small scenes;
  // it cannot hide from all of them.
  if (!question && residual.beyondFinite) {
    const id = residual.beyondFinite[0];
    const proofs = (claim.proofs || []).filter((p) => p.reading === id || p.reading == null);
    question = { kind: 'beyond', reading: id, scene: null, why: `Your answers point to ${residual.beyondWhy}.${proofs.length ? ` This claim carries ${proofs.length === 1 ? 'a proof' : 'proofs'}: ${proofs.map((p) => `"${p.title || p.id}"`).join('; ')} (the Checks panel says whether Lean has checked ${proofs.length === 1 ? 'it' : 'them'}).` : ''}` };
    step({ kind: 'beyond', title: `Reading ${id}: no scene left to ask (none exists up to the bound)`, why: question.why, refs: { readings: residual.beyondFinite } });
  }
  if (!question && !residual.missing && sem.id === 'situation' && (claim.verdicts || []).length) {
    const lead = readingOut.find((x) => x.id === residual.leading);
    const R = lead && !lead.holds.none ? readings.find((x) => x.id === lead.id) : null;
    if (R) {
      const judgedWorlds = (claim.verdicts || []).filter((v) => v.scene?.world).map((v) => worldFromJSON(v.scene.world));
      const sides = (claim.verdicts || []).filter((v) => v.scene?.answers?.[R.id] === true).length <= (claim.verdicts || []).filter((v) => v.scene?.answers?.[R.id] === false).length ? [true, false] : [false, true];
      // Sizes not yet shown come first, so further scenes spread out. They stop after as many further
      // scenes as there are size combinations up to the bound: enough for one at every size on average,
      // without asking scene after scene about a reading nothing else competes with.
      const seen = new Set(judgedWorlds.map((w) => JSON.stringify(w.sizes)));
      const vecs = sizeVectors(vocab, bound);
      const furtherAsked = (claim.verdicts || []).filter((v) => v.scene?.further).length;
      const order = furtherAsked >= vecs.length ? [] : [...vecs.filter((v) => !seen.has(JSON.stringify(v))), ...vecs.filter((v) => seen.has(JSON.stringify(v)))];
      const findFresh = (f) => { for (const v of order) { const w = findWorld(vocab, f, { sizes: v, exclude: judgedWorlds, budget: LIMITS.pieceGround, maxConflicts: LIMITS.pieceConflicts }); if (w.found) return w; } return { found: false }; };
      for (const want of sides) {
        const w = findFresh([...ctx, want ? R.ast : not(R.ast)]);
        if (w.found) {
          question = { kind: 'more', reading: R.id, scene: { ...sceneOut({ kind: 'world', world: w.world, sizes: w.sizes }, vocab, readings, sem, ctx), further: true },
            why: `Every planned question has an answer. Here is a further scene where reading ${R.id} says ${want ? 'yes' : 'no'}, different from every scene you have judged; a wrong reading can hide from a few small scenes, not from all of them.` };
          break;
        }
      }
    }
  }

  // No question left: say so truthfully. If searches about the leading reading were cut short, the
  // room is stuck, not finished, and lists them.
  if (!question) {
    const lead = readingOut.find((x) => x.id === residual.leading) || starredReading(claim, readingOut);
    const open = []; const above = [];
    if (lead) {
      if (lead.holds.open) open.push(`whether reading ${lead.id} can be true`);
      if (lead.fails.open) open.push(`whether reading ${lead.id} can be false`);
      for (const p of pieceOut[lead.id] || []) if (p.unsettled) (p.whyUnsettled ? above : open).push(`the reason for "${p.name}" in reading ${lead.id}`);
    }
    for (const c of choiceOut) for (const sp of c.splits) if (sp.open) open.push(`whether "${sp.a}" and "${sp.b}" differ`);
    // Two different causes, two different remedies: a search cut short (budget), and a piece whose
    // reading changes its answer above the bound (the searches finished; a scene up to the bound cannot
    // show what the piece does there).
    const parts = [];
    if (open.length) parts.push(`${open.length} search${open.length === 1 ? ' was' : 'es were'} cut short (${open.join('; ')}); a larger budget, or a smaller vocabulary, would let ${open.length === 1 ? 'it' : 'them'} finish`);
    if (above.length) parts.push(`${above.length} piece${above.length === 1 ? '' : 's'} cannot be settled by a scene up to the bound, because the reading changes its answer above it (${above.join('; ')}); a larger bound, or a proof, would settle ${above.length === 1 ? 'it' : 'them'}`);
    if (parts.length) {
      question = { kind: 'open', reading: lead?.id, scene: null, why: `No question can be asked, but the room is not finished: ${parts.join('. And ')}.` };
      step({ kind: 'open', mark: 'open', title: `No question can be asked: ${[open.length ? `${open.length} search${open.length === 1 ? '' : 'es'} cut short` : '', above.length ? `${above.length} piece${above.length === 1 ? '' : 's'} beyond the bound` : ''].filter(Boolean).join(', ')}`, why: question.why });
    }
  }

  step({ kind: 'time', title: `Run took ${Date.now() - t0} ms`, why: `Bound: ${bound} of each sort unless the claim fixes a size.` });

  return {
    format: FORMAT, id: claim.id, text: claim.text, words: claim.words || [], errors: compiled.errors,
    vocab, routesRanked: ranked, semantics: sem.id, contextStatus,
    readings: readingOut, pieces: pieceOut, choices: choiceOut, context: contextOut,
    verdicts: (claim.verdicts || []).map((v) => ({ ...v })), verdictStatus, residual, verdictScenes,
    trail: [...statedOut, ...trail], question, bound,
  };
}

const label = (o) => o.label || o.id;
const sizesText = (sz) => Object.entries(sz || {}).map(([k, v]) => `${v} ${k}`).join(', ');
function yes(scene, r, vocab, sem, ctx) { const a = sem.answer(r.ast, scene, vocab, r, ctx); return scene.kind === 'facts' ? (a ? 'it follows' : 'it does not follow') : (a ? 'it can happen' : 'it cannot'); }

// Of all target splits of the live options (each subset true, the rest false), the most even that exists.
export function bestSplit(rs, ctx, vocab, sem, opts) {
  useFloors(vocab);
  const k = rs.length;
  if (k > 8) return null;
  const subsets = [];
  for (let mask = 1; mask < (1 << k) - 1; mask++) subsets.push(mask);
  const pop = (m) => m.toString(2).split('').filter((x) => x === '1').length;
  subsets.sort((a, b) => Math.abs(k / 2 - pop(a)) - Math.abs(k / 2 - pop(b)));
  for (const mask of subsets) {
    const targets = rs.map((r, i) => T(r, !!(mask & (1 << i))));
    const s = sem.find(targets, ctx, vocab, opts);
    if (s.found) return { scene: s.scene, split: [rs.filter((_, i) => mask & (1 << i)).map((r) => r.id).join('+'), rs.filter((_, i) => !(mask & (1 << i))).map((r) => r.id).join('+')] };
  }
  return null;
}

// One run asks the same search many times (a split, the best question, a stated "differs" claim);
// the answers are remembered for the run, keyed by the formulas, the wanted answers and the options.
function cachedSemantics(sem) {
  const memo = new Map();
  return {
    ...sem,
    find(targets, ctx, vocab, opts = {}) {
      const key = JSON.stringify([targets.map((t) => [print(t.reading), t.want, t.minimise || [], t.fixed || []]), ctx.map((f) => print(f)), opts.bound, opts.cap, opts.kinds, opts.certify]);
      if (!memo.has(key)) memo.set(key, sem.find(targets, ctx, vocab, opts));
      return memo.get(key);
    },
  };
}

function someSortHasTwo(vocab) {
  const big = vocab.sorts.filter((so) => !so.size || so.size[1] >= 2).map((so) => ({ t: 'q', q: 'exists', v: '_a', sort: so.name, body: { t: 'q', q: 'exists', v: '_b', sort: so.name, body: { t: 'not', a: { t: 'eq', a: { t: 'var', name: '_a' }, b: { t: 'var', name: '_b' } } } } }));
  return big.length ? big.reduce((a, b) => ({ t: 'or', a, b })) : null;
}

// A context item is load-bearing when dropping it changes one of the room's conclusions.
export function loadBearing(compiled, id, readings, vocab, sem, opts) {
  useFloors(vocab);
  const withC = activeContext(compiled);
  const without = activeContext(compiled, { without: id });
  const changes = [];
  let scene = null; let bound; let open = false;
  const conclusions = (ctx) => {
    const out = {};
    const sem0 = sem;
    sem = { ...sem0, find: (...a) => { const r = sem0.find(...a); if (cutShort(r)) open = true; return r; } };
    for (const r of readings) {
      const h = sem.find([T(r, true)], ctx, vocab, { ...opts, certify: false });
      const f = sem.find([T(r, false)], ctx, vocab, { ...opts, certify: false });
      out[`${r.id}:possible`] = h.found; out[`${r.id}:always`] = !f.found;
      if (sem.id === 'situation' && h.found) out[`${r.id}:trivial`] = !findWorld(vocab, [...ctx, r.ast, someSortHasTwo(vocab)].filter(Boolean), { ...opts, certify: false }).found;
      if (!f.found) bound = f.bound;
      out[`${r.id}:failScene`] = f.found ? f.scene : null;
    }
    for (let i = 0; i < readings.length; i++) for (let j = i + 1; j < readings.length; j++) {
      const A = readings[i], B = readings[j];
      const s = sem.find([T(A, true), T(B, false)], ctx, vocab, { ...opts, certify: false, kinds: ['world'] });
      const t = sem.find([T(A, false), T(B, true)], ctx, vocab, { ...opts, certify: false, kinds: ['world'] });
      const any = s.found ? s : t.found ? t : sem.find([T(A, true), T(B, false)], ctx, vocab, { ...opts, certify: false });
      out[`${A.id}|${B.id}:split`] = any.found; out[`${A.id}|${B.id}:scene`] = any.found ? any.scene : null;
      out[`${A.id}|${B.id}:implies`] = !s.found; out[`${B.id}|${A.id}:implies`] = !t.found;
    }
    sem = sem0;
    return out;
  };
  const a = conclusions(withC), b = conclusions(without);
  for (const k of Object.keys(a)) {
    if (k.endsWith('Scene') || k.endsWith(':scene')) continue;
    if (a[k] !== b[k]) {
      const [what, kind] = k.split(':');
      const text = kind === 'possible' ? `without it, reading ${what} ${b[k] ? 'becomes possible' : 'becomes impossible'}`
        : kind === 'always' ? (sem.id === 'facts' ? `without it, reading ${what} ${b[k] ? 'says yes to every question' : 'can say no'}` : `without it, reading ${what} ${b[k] ? 'holds in every world' : 'can fail'}`)
        : kind === 'trivial' ? `without it, reading ${what} ${b[k] ? 'holds only in one-element worlds' : 'holds in larger worlds too'}`
        : kind === 'implies' ? `without it, reading ${what.split('|')[0]} ${b[k] ? 'implies' : 'no longer implies'} reading ${what.split('|')[1]}`
        : `without it, readings ${what.replace('|', ' and ')} ${b[k] ? 'can be told apart' : 'can no longer be told apart'}`;
      changes.push(text);
      if (!scene) scene = kind === 'always' && !b[k] ? b[`${what}:failScene`] : kind === 'split' && b[k] ? b[`${what}:scene`] : null;
    }
  }
  // A change found is a finding even if some other search was cut short; "nothing changes" is not.
  return { changes, scene, bound, open: open && !changes.length };
}

// Sizes below a sort's floor (its `size` minimum) are never searched by the room. Before a reading with
// no world is called inconsistent, or told it may need more things, those smaller sizes are searched
// too: up to the computed size when the cut-down argument proved it (each "none" certified, or the
// proof does not stand), and up to each sort's largest size otherwise. A world found there means the
// size setting, not the reading, rules the reading out.
// Sorts the claim fixes in size (smallest = largest) that these formulas quantify over.
function fixedSortsIn(fs, vocab) {
  const used = new Set();
  for (const f of fs) if (f) walk(f, (n) => { if (n.t === 'q' && n.sort) used.add(n.sort); });
  return vocab.sorts.filter((so) => so.size && so.size[0] === so.size[1] && used.has(so.name)).map((so) => so.name);
}
const atSizes = (vocab, v) => ({ ...vocab, sorts: vocab.sorts.map((s) => ({ ...s, size: [v[s.name], v[s.name]] })) });
function belowFloor(inc, formulas, vocab, bound, finder = null) {
  const floor = (s) => (s.size ? s.size[0] : 1);
  if (!vocab.sorts.some((s) => floor(s) > 1)) return inc;
  const top = (s) => (inc.proved ? Math.max(1, inc.need[s.name]) : (s.size ? s.size[1] : bound));
  const ranges = Object.fromEntries(vocab.sorts.map((s) => [s.name, [1, top(s)]]));
  const small = sizeVectors(vocab, 1, ranges).filter((v) => vocab.sorts.some((s) => v[s.name] < floor(s)));
  let cut = false;
  for (const v of small) {
    const w = finder ? finder(v) : findWorld(vocab, formulas, { sizes: v, certify: true, budget: LIMITS.pieceGround, maxConflicts: LIMITS.pieceConflicts });
    if (w.found) return { proved: false, below: v, why: `there is a world with ${sizesText(v)}, below the size the claim sets as its smallest; the claim's sizes leave it out` };
    if (inc.proved && !w.certified) return { proved: false, why: `the search below the claim's smallest sizes (${sizesText(v)}) was cut short or not certified` };
    if (w.budget || cutShort(w)) cut = true;
  }
  return inc.proved ? { ...inc, floorChecked: small.length } : { ...inc, floorChecked: small.length, ...(cut ? { floorCut: true } : {}) };
}

function checkClaim(cl, compiled, readings, vocab, ctx, sem0, opts, contextOut) {
  const R = (id) => readings.find((r) => r.id === id);
  // A stated claim whose check was cut short is neither backed nor contradicted.
  class Open extends Error {}
  const sem = { ...sem0, find: (...a) => { const r = sem0.find(...a); if (cutShort(r)) throw new Open(); return r; } };
  try {
    switch (cl.type) {
      case 'differs': case 'same': {
        const A = R(cl.a), B = R(cl.b);
        if (!A || !B) return { claim: cl, ok: false, why: 'unknown reading' };
        let s = sem.find([T(A, true), T(B, false)], ctx, vocab, opts);
        if (!s.found) s = either(s, sem.find([T(A, false), T(B, true)], ctx, vocab, opts));
        const ok = cl.type === 'differs' ? s.found : !s.found;
        return { claim: cl, ok, why: s.found ? 'a scene tells them apart' : `no scene tells them apart ${boundText(s.bound)}` };
      }
      case 'loadBearing': case 'notLoadBearing': {
        const c = contextOut.find((x) => x.id === cl.context);
        if (!c || c.loadBearing === undefined) return { claim: cl, ok: false, why: 'unknown context item' };
        if (c.loadBearing === null) return { claim: cl, ok: null, why: `not settled: ${OPEN_WHY}` };
        return { claim: cl, ok: cl.type === 'loadBearing' ? c.loadBearing : !c.loadBearing, why: c.loadBearing ? c.changes.join('; ') : 'dropping it changes nothing shown' };
      }
      case 'possible': case 'impossible': {
        const A = R(cl.reading);
        const s = sem.find([T(A, true)], ctx, vocab, opts);
        return { claim: cl, ok: cl.type === 'possible' ? s.found : !s.found, why: s.found ? 'a world exists' : `no world ${boundText(s.bound)}` };
      }
      case 'implies': {
        const A = R(cl.a), B = R(cl.b);
        // Worlds: every situation A allows, B allows. Known facts (facts semantics): whatever follows
        // from B follows from A, so the counter there is the other way round.
        let s = sem.find([T(A, true), T(B, false)], ctx, vocab, { ...opts, kinds: ['world'] });
        if (!s.found && sem.id === 'facts') s = sem.find([T(A, false), T(B, true)], ctx, vocab, { ...opts, kinds: ['facts'] });
        return { claim: cl, ok: !s.found, why: s.found ? (s.scene.kind === 'facts' ? `a question whose answer follows from ${cl.b} but not from ${cl.a}` : `a situation ${cl.a} allows and ${cl.b} rules out`) : `no situation ${cl.a} allows and ${cl.b} rules out ${boundText(s.bound)}` };
      }
      case 'valid': {
        const A = R(cl.reading);
        const s = sem.find([T(A, false)], ctx, vocab, opts);
        return { claim: cl, ok: !s.found, why: s.found ? 'a counter-world exists' : `no counter-world ${boundText(s.bound)}` };
      }
    }
  } catch (e) { if (e instanceof Open) return { claim: cl, ok: null, why: `not settled: ${OPEN_WHY}` }; return { claim: cl, ok: false, why: e.message }; }
  return { claim: cl, ok: null, why: 'not a checkable kind of claim' };
}

// What to ask next: an unsettled choice point first; then, so a confidently wrong reading is still
// tested, the starred reading's fails and holds scenes and its pieces' minimal pairs, skipping scenes
// already judged.
// After verdicts, questions follow the leading live reading (the residual's leader), not the claim's star:
// the star is the proposer's default, the leader is what the person's answers support.
// What stands behind a "none": each size searched, its SAT problem's size, and whether the independent
// checker accepted the refutation, so the claim "certified" can be inspected in the room.
// A search that found nothing but was cut short (out of budget, or too many worlds to enumerate) has
// settled nothing: every consumer treats it as open, never as "none".
export const cutShort = (res) => !!res && !res.found && !!res.budget;
const OPEN_WHY = 'the search was cut short before the bound (out of budget, or too many worlds at some size), so nothing is concluded';

function certificateOf(res) {
  if (!res.tried) return null; // the known-facts view enumerates; it writes no refutation
  const sizes = (res.tried || []).filter((t) => t.result === 'none' || t.result === 'budget');
  return {
    searched: sizes.length,
    checked: sizes.filter((t) => t.certified).length,
    overBudget: sizes.filter((t) => t.result === 'budget').length,
    largest: sizes.reduce((m, t) => (t.clauses > (m?.clauses ?? -1) ? { sizes: t.sizes, vars: t.vars, clauses: t.clauses } : m), null),
    clauses: sizes.reduce((a, t) => a + (t.clauses || 0), 0),
  };
}

export function nextQuestion(choices, readingsOut, pieces, verdicts, claim, compiled, residual) {
  useFloors(compiled.vocab);
  const judged = new Set((verdicts || []).map((v) => sceneKey(v.scene.world ? { ...v.scene, world: worldFromJSON(v.scene.world) } : v.scene)));
  const fresh = (scene) => scene && !judged.has(sceneKey(scene.world ? { ...scene, world: worldFromJSON(scene.world) } : scene));
  for (const c of choices) if (!c.settled && c.best && fresh(c.best.scene)) return { kind: 'choice', choice: c.id, title: c.title, scene: c.best.scene, why: `Splits the options ${c.best.split.join(' / ')}.` };
  const leader = residual && residual.judged > 0 ? readingsOut.find((r) => r.id === residual.leading) : null;
  let starred = leader || starredReading(claim, readingsOut);
  // A reading true in no scene says "no" to every scene, so questions about it teach nothing; its flag
  // carries the news. Ask about a reading that can be true instead, if there is one.
  if (starred && starred.holds?.none) {
    // The live reading with the highest weight that can be true; none left means a reading is missing.
    const order = residual ? residual.surviving.filter((x) => x.contradicts === 0).map((x) => x.id) : readingsOut.map((r) => r.id);
    starred = order.map((id) => readingsOut.find((r) => r.id === id)).find((r) => r && !r.holds?.none) || null;
  }
  if (!starred) return null;
  for (const which of ['fails', 'holds']) {
    const s = starred[which];
    if (s && !s.none && !s.open && fresh(s)) return { kind: which, reading: starred.id, scene: s, why: which === 'fails' ? `A scene where reading ${starred.id} says no. If it should count, the reading is too strict.` : `A scene where reading ${starred.id} says yes. If it should not count, the reading is too loose.` };
  }
  for (const p of pieces[starred.id] || []) {
    if (p.pair && fresh(p.pair.scene)) return { kind: 'piece', reading: starred.id, piece: p.piece, scene: p.pair.scene, partner: p.scene, why: `Why "${p.name}" is there: these two scenes differ in one fact and reading ${starred.id} answers them differently.` };
    if (p.scene && fresh(p.scene)) return { kind: 'piece', reading: starred.id, piece: p.piece, scene: p.scene, why: `The scene that shows why "${p.name}" is there.` };
  }
  return null;
}

// Soft elimination: a verdict can be a slip (rate epsilon), so a reading's weight falls by the odds
// ratio r = epsilon / (1 - epsilon) for each verdict it contradicts, from a uniform prior.
export function makeResidual(claim, compiled, verdictStatus, choiceOut, statedOut, bound, readingOut = []) {
  useFloors(compiled.vocab);
  const eps = claim.epsilon ?? 0.05;
  const r = eps / (1 - eps);
  const rs = compiled.readings.filter((x) => x.ast);
  const raw = rs.map((x) => r ** verdictStatus[x.id].contradicted.length);
  const total = raw.reduce((a, b) => a + b, 0) || 1;
  const surviving = rs.map((x, i) => ({ id: x.id, weight: raw[i] / total, contradicts: verdictStatus[x.id].contradicted.length, agrees: verdictStatus[x.id].agrees.length }))
    .sort((a, b) => b.weight - a.weight);
  const judged = (claim.verdicts || []).filter((v) => v.answer !== 'cant').length;
  return {
    epsilon: eps, judged, cantTell: (claim.verdicts || []).length - judged,
    surviving, leading: surviving[0]?.id ?? null,
    // A reading is missing when every reading is contradicted, or when every reading the answers leave
    // standing is proved inconsistent (then none can be what the person means). A survivor true in no
    // scene up to the bound is not proof of that: it may need infinitely many things (density). Only the
    // small-model argument (core/smallmodel.js) with a certified search turns "none up to the bound"
    // into "inconsistent"; otherwise both possibilities are named.
    ...(() => {
      const ro = (id) => readingOut.find((x) => x.id === id);
      const never = (id) => ro(id)?.holds?.none;
      const standing = surviving.filter((x) => x.contradicts === 0);
      if (judged > 0 && !standing.length) return { missing: true, missingWhy: 'every reading is contradicted by an answer' };
      if (judged > 0 && standing.every((x) => never(x.id))) {
        const ids = standing.map((x) => x.id).join(', ');
        const one = standing.length === 1;
        const b = boundText(ro(standing[0].id).holds.bound);
        // "Missing" only when inconsistency is proved (small-model shape, certified search).
        if (standing.every((x) => ro(x.id)?.flags?.some((f) => f.kind === 'inconsistent'))) return { missing: true, missingWhy: `the only reading${one ? '' : 's'} your answers leave standing (${ids}) ${one ? 'is' : 'are'} proved inconsistent with the context` };
        // Otherwise both possibilities, and both next steps; readings proved inconsistent are named apart.
        const proved = standing.filter((x) => ro(x.id)?.flags?.some((f) => f.kind === 'inconsistent')).map((x) => x.id);
        const open = standing.filter((x) => !proved.includes(x.id)).map((x) => x.id);
        const oneO = open.length === 1;
        // A reading that holds only below the claim's smallest sizes: the size setting rules it out.
        const low = open.filter((id) => ro(id)?.inconsistency?.below);
        if (low.length === open.length && !proved.length) return { missing: false, beyondFinite: open, beyondWhy: `${oneO ? 'reading' : 'readings'} ${open.join(', ')}, which ${oneO ? 'has' : 'have'} no scene with the sizes the claim sets, but ${oneO ? 'holds' : 'hold'} with ${sizesText(ro(open[0]).inconsistency.below)}, below the smallest size the claim allows. The size setting, not the reading, rules ${oneO ? 'it' : 'them'} out: widen the sizes to see ${oneO ? 'its' : 'their'} scenes` };
        const bo = boundText(ro(open[0]).holds.bound);
        const cutBelow = open.some((id) => ro(id)?.inconsistency?.floorCut);
        const ways = [`${oneO ? 'it is' : 'they are'} inconsistent (then the reading you mean may be missing, or an answer was a slip)`];
        if (GROWS) ways.push(`${oneO ? 'it needs' : 'they need'} more things than were searched, perhaps infinitely many things (then a proof, not a scene, settles it)`);
        if (cutBelow) ways.push(`${oneO ? 'it holds' : 'they hold'} only below the claim's smallest sizes (that search was cut short)`);
        const waysText = ways.length === 1 ? `The claim fixes every kind's size, so there are no larger sizes to need: at the only sizes it allows, ${ways[0]}` : `Either ${ways.slice(0, -1).join(', ')}, or ${ways.at(-1)}; a finite search cannot tell which`;
        return { missing: false, beyondFinite: open, beyondWhy: `${oneO ? 'reading' : 'readings'} ${open.join(', ')}, which ${oneO ? 'has' : 'have'} no scene ${bo}. ${waysText}${proved.length ? `. Reading${proved.length === 1 ? '' : 's'} ${proved.join(', ')}, also left standing, ${proved.length === 1 ? 'is' : 'are'} proved inconsistent` : ''}` };
      }
      return { missing: false };
    })(),
    searched: { bound },
    unresolved: choiceOut.filter((c) => !c.settled).map((c) => ({ id: c.id, star: c.star })),
    evidence: { checked: statedOut.filter((x) => x.mark === 'checked').length, stated: statedOut.filter((x) => x.mark !== 'checked').length, flagged: statedOut.filter((x) => x.flagged).length },
  };
}

// The Home pane's coverage: the starred reading's share of threaded words, computed from the claim
// alone (compiling, no search), so it is never read from storage.
export function claimCoverage(claim) {
  const compiled = compileClaim(claim);
  const st = starredReading(claim, compiled.readings.filter((r) => r.ast).map((r) => ({ ...r, choices: r.choices || {} })));
  return st ? coverage(claim, st.ast).value : null;
}

export function starredReading(claim, readingsOut) {
  const want = {};
  for (const c of claim.choices || []) want[c.id] = c.star;
  return readingsOut.find((r) => Object.entries(want).every(([k, v]) => !(k in r.choices) || r.choices[k] === v)) || readingsOut[0];
}

export { VIEWS, evaluate };

// True only when no world for the context was found anywhere the room searched (up to the bound, below the
// floor, and at the larger sizes re-checked): then every goal holds for nothing that was found.
export const contextImpossible = (report) => !!(report?.contextStatus?.none && !report.contextStatus.below && !report.contextStatus.above);
