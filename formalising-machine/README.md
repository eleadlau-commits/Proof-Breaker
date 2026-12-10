# The formalising machine

A formal statement you can run. Give it a sentence from mathematics, science, law or everyday speech,
and it shows every reasonable formal reading side by side. It runs each reading on small worlds
("scenes"), asks you about the scenes that tell the readings apart, and shows why each piece of each
formula is there. Every step, the machine's and the proposer's, is in a trail with its reason, and
each reading exports to Lean 4.

It never refuses a sentence. A reading the machine cannot settle is shown as open, with the reason.

This README is written from the code as of milestone 1 (correctness). The design is
`docs/4-design.md`. What was built, cut or changed from it is in section 4.12 of that file. The plan
for the rest is `docs/5-redo-plan.md`.

## Run it

Everything is plain ES modules with no dependencies and no build step. Node 22 or later.

```
npm test                                   # the test suite (about a minute and a half; 119 tests)
node cli.js check examples/every-student.json
node cli.js run   examples/every-student.json          # the room as text
node cli.js run   examples/every-student.json --json   # the room as JSON
node cli.js lean  examples/every-student.json out.lean # the Lean 4 export
node cli.js lean-all lean-out                          # every example and eval claim, with manifest.json
node cli.js lean-status lean-out results.txt           # combine CI's Lean results into lean-status.json
```

The app (the "room"): serve this folder over HTTP and open `app/`, for example
`python3 -m http.server` here and then `http://localhost:8000/app/`. The engine runs in a web worker.

## How a sentence becomes formal

1. **A claim.** A proposer (a person, or any LLM given `prompts/formalise.md`) writes a claim in the
   `ufm/1` format: the sentence's words, a vocabulary (sorts, predicates, constants), context items,
   choice points with options, and readings. Each reading is a formula in the core language with every
   piece anchored to the words it comes from (`forall@0 x:Student@1. exists@3 y:Book@4. read@2(x, y)`),
   and a route.
2. **Routes.** 22 routes (plain, counting, time, possibility, obligation, obligation after a breach,
   default, degree, probability, counterfactual, single-case cause, population cause, knowledge, taste,
   plural, context words, command, question, performative, metaphor, self-reference, maths). A route is a
   record: what it is for, cue words that rank it, idioms showing how its sentences are written in the
   one many-sorted first-order core with counting quantifiers, and the view its scenes are drawn in. The
   proposer writes every reading in that core; a route translates nothing by itself. Every route is
   considered for every sentence and the skipped ones are logged with a reason. Every route has a claim
   that runs end to end, and deleting any route record changes nothing for claims that do not use it
   (`tests/routes.test.js`).
3. **Worlds.** Each reading is grounded over small domains (sizes 1 up to a bound) and handed to the
   machine's own CDCL SAT solver (`core/sat.js`). A world found is re-checked by direct evaluation. A
   reading's "never true" or "never false" is certified: the solver writes a DRUP refutation for every
   size and an independent checker (`core/drup.js`) accepts it. The Checks panel lists, for each, the
   sizes searched, how many refutations were checked, and the size of the largest problem. A claim with
   any reading that has hidden exceptions (the default route) runs every one of its readings in the
   known-facts view instead: an enumeration of scenes, capped, and not certified. A search there that
   is cut short is "not settled" wherever its result is used (a reading's "never", a split, "load-
   bearing", a stated reason, a piece), never "none" or "the same"; `tests/facts.test.js` runs those
   claims with the enumeration cut to almost nothing and checks that no such finding appears.
4. **The cut-off.** A reading's "never true" or "never false" up to the bound is re-checked: each sort
   one size above its bound with the other sorts at every size up to theirs (past 27 combinations, at
   their smallest and largest only), then all sorts at double and at four times the bound. If a world
   appears, the "never" was an artefact of the cut-off: the larger world becomes the reading's scene,
   marked "only above the bound", and its flags and pieces follow it. The "vacuous" and "one-element"
   flags are re-checked the same way before they are raised. Splits, idle pieces and hypotheses are not
   re-checked above the bound, the known-facts view is not re-checked at all, and nothing beyond the
   sizes listed is claimed.
5. **Questions.** Choice points are split by the most even scene that exists; an option whose reading
   is true in no scene is not asked about. After that, questions follow the reading your answers now
   support: a scene where it says no, one where it says yes, then the pieces. When those are answered,
   the room keeps going with further scenes, different from every scene judged, at sizes not yet shown
   first, up to as many further scenes as there are size combinations up to the bound.
   Answers are soft: each contradicted answer lowers a reading's weight by the odds of a slip (5% by
   default). A "missing reading" flag rises when every reading is contradicted, or when every
   reading left standing is proved inconsistent (see "Honest limits"). When a reading left standing has
   no scene up to the bound but is not proved inconsistent, the room names both possibilities instead.
   When no question can be found because searches were cut short, the room says which ones. In `tests/seeded.test.js`, 74 single errors seeded
   into the readings of the examples and eval claims are all caught: 6 before any question (the reading
   becomes true in no scene), 68 by questions, within 12 questions each (median 2).
6. **Pieces.** Each piece of a reading gets a mutant: "every", "some" and "most" (swapped), two
   quantifiers in a row (the other order), a two-place relation between things of one sort (the other
   way round), "and"/"or" (swapped), "not" (dropped), and each predicate or comparison (always true).
   A scene that tells the reading from the mutant is the piece's reason, and a minimal pair (one fact
   changed, the answer flips) shows it. "No", "at least", "at most", "exactly", "share", "raises", "->"
   and "<->" get no mutant yet; the room counts them as "not analysed". For a theorem whose "if" part
   has two or more conditions, each is dropped in turn, and a counterexample shows it is needed; a
   one-condition theorem falls back to mutants.
7. **Lean.** The export writes the vocabulary as a structure (in finite mode, the one CI checks, with
   Bool-valued predicates), each reading as a definition, and every world and every known-facts question
   as a theorem checked by `decide`. For each reading without exceptions it also states `goal_R`, what a
   proof of the reading must prove (R holds in every `Sig` that meets the context); a reading with
   exceptions gets no goal yet, because the export cannot state its minimal-exception meaning. Proofs
   written by a proposer go in a second file that imports the export. CI runs Lean v4.36.0 on every
   example and eval claim: a textual screen first (a refused file is never compiled), then Lean compiles
   each file as a sandbox user that cannot write the checkout or the toolchain, and only the compiled
   `.olean` is copied out. Then the kernel checker, `tools/leancheck/Check.lean`, loads it without
   running any of its code, re-checks every constant in Lean's kernel, and lists each with its axioms
   and which proofs have type `goal_R`, between two markers carrying a fresh random number (see "What is
   checked"). CI writes `lean-status.json` with each file's hash, and the app shows "checked by Lean"
   only for a file whose hash CI checked, whose every constant the kernel accepted and depends on no
   axiom beyond `propext`, `Quot.sound` and `Classical.choice`; and "a Lean proof of this reading" only
   when the checker bound a proof to that reading's `goal_R` (with an impossible context, it says the
   proof holds for nothing).

## Layout

```
core/       the machine: syntax, vocab, ground, sat, drup, worlds, world, naive (reference evaluator),
            semantics (situation, facts, outcomes), facts (minimisation), pieces, describe (scene text),
            routes, context, claim (runs a claim end to end and writes the trail), lean, leanstatus
app/        the room: index.html, app.js, draw.js, worker.js, propose.js, style.css
examples/   21 worked claims; with the eval claims, every route has a claim (time and single-case
            cause appear only in eval claims)
eval/       20 held-out sentences and claims written by fresh proposers from the prompt alone
prompts/    formalise.md, the contract a proposer fills
tests/      node --test
tools/      pull-lean-status.sh: copy CI's Lean status into app/lean-status.json
docs/       DAW analysis, obstacles, dissolutions, design, redo plan; referee reports in docs/referee/
```

## What is checked, and what is trusted

- **Checked:** every world found (direct evaluation); a reading never true or never false, two options
  the same up to the bound, a hypothesis not needed (independent DRUP checker); a reading proved
  inconsistent (the small-model argument below, with a certified search of every size from 1 up to
  its computed size); every Lean file (Lean, in CI, matched by hash). Proofs written by a proposer
  are not in the machine's export: they go in a second file, `<Name>Proofs.lean`, which imports the
  export, and the export states what a proof of each reading R must prove, `goal_R`: R holds in every
  `Sig` that meets the context (readings with exceptions get no goal yet). Each file is compiled by Lean as a sandbox user with no write access to
  the checkout or the toolchain, after a textual screen has passed it; only the compiled `.olean` is
  copied out, to a directory the sandbox cannot write. Then `tools/leancheck/Check.lean` loads that
  `.olean` without running any of its code (no initializers), has Lean's kernel re-check every constant
  the module declares (replay, as lean4checker does), and lists for each the axioms it depends on, with
  Lean's own library first on the path so no compiled file can stand in for part of Lean. A file counts
  as checked only if the kernel accepts every constant and none depends on anything beyond `propext`,
  `Quot.sound` and `Classical.choice` (so `sorry`, a new `axiom`, `native_decide`, or a constant added
  at compile time without the kernel is refused), and CI fails when a file is refused. The list comes
  from the compiled module, not from a parser of the text (a text parser's list can only add a
  refusal); it is read between a start and an end marker carrying a fresh nonce, and the end marker's
  count must match. A proofs file counts only on top of the counted export it imports, and only for
  that export's exact text. "Proves reading R" is shown only when the checker finds a theorem whose
  type is exactly `goal_R`; any other proof is shown as checked "only for its own statement". The
  textual screen is a first layer, not the guarantee: it scans the file once, recursively (strings,
  interpolations, nested comments, character literals), and refuses `sorry`, `axiom`, `#eval`, `IO`,
  `elab`, macros, `debug` options, «quoted» names, `_root_`, the `Lean` and `System` namespaces, and
  every attribute but `simp` and `reducible`; it also refuses `#guard` and `unsafe…IO`. CI also runs the checker on known attacks (a constant
  added under `skipKernelTC`, an initializer, `sorry`, a theorem of the wrong type, a `goal_A` declared outside the export) and fails if any
  gets through.
- **Trusted, and cross-checked in the tests against a naive evaluator:** grounding, the Tseitin step,
  the counting encoding.
- **Not certified:** idle pieces, the cut-off re-check, context and conflict searches, every search in
  the known-facts view, minimality on the default route, the choice of the "best" split, and stated
  reasons from the proposer. Stated reasons are marked "stated", not "checked", and a stated reason
  that contradicts a checked fact is flagged.

## Honest limits (as built)

- Search is bounded. Every "none" states its bound. A reading true in no scene up to the bound is
  called inconsistent only when that is proved: the reading has the Bernays–Schönfinkel shape (no
  functions, no "some" under an "every" once negations are pushed in, an outer "at least" allowed), so
  any model has one no larger than a bound computed from the formula, and the certified search
  covered every size from 1 up to that bound, including sizes below a sort's smallest size as the
  claim sets it (`core/smallmodel.js`, `belowFloor` in `core/claim.js`). Every reading with no world,
  in that shape or not and in either view (in the known-facts view, by that view's enumeration), is also
  searched below the claim's smallest sizes; one that holds only there is reported as ruled out by the
  size setting, not by its meaning. Likewise a reading never false at the claim's sizes is searched
  below them before it is called "a theorem". Bounds under a size floor are worded as the range
  searched ("with 2 to 3 Thing"), and a sort whose size the claim fixes is said to be not re-checked
  above the bound; a reading never false is not called a theorem when the claim fixes a size it uses
  (larger sizes are not re-checked). A context with no world up to the bound is searched below the floor
  and re-checked above the bound before it is called impossible. Exception predicates may appear only in
  readings, not in the context (the claim is refused with that reason). Otherwise
  it is flagged "either inconsistent, or it needs more things than were searched, perhaps infinitely
  many"; a finite search cannot tell which, and the room says so, naming both, and
  points to a proof if the claim carries one. Searches that run out of budget are "not settled".
- Two rooms are slow: a full run of group-own-inverse takes 38 to 55 s and of eval claim s12 17 to
  25 s. tenants-rent takes 2 to 3 s; s05, s06, s08 and everything-invertible 0.4 to 1.4 s; every
  other room under 0.5 s (measured several times on 2026-12-10 on the build container; times vary by
  about 10%). The first question under 2 s is milestone 2.
- Three of the nine route views are drawn (dots and arrows, known facts, outcomes). Time, tickets,
  scale, valuation and branches fall back to dots: milestone 2.
- Self-reference is classical only. The three-valued (Kleene) engine was dropped.
- Mathlib is not built in CI. Maths runs on finite stand-ins, and proofs written in Lean are checked
  in CI with core Lean only.
- Without a model, "Formalise" cannot write a new claim. A claim written by any LLM from
  `prompts/formalise.md` can be pasted in.
