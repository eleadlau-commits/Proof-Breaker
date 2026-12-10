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
npm test                                   # the test suite (about a minute)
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
   plural, context words, command, question, performative, metaphor, self-reference, maths) translate
   into one many-sorted first-order core with counting quantifiers. Every route is considered for every
   sentence and the skipped ones are logged with a reason. Every route has at least one worked, tested
   example (`tests/routes.test.js`).
3. **Worlds.** Each reading is grounded over small domains (sizes 1 up to a bound) and handed to the
   machine's own CDCL SAT solver (`core/sat.js`). A world found is re-checked by direct evaluation. A
   "none" is certified: the solver writes a DRUP refutation and an independent checker (`core/drup.js`)
   accepts it. The Checks panel lists, for every "none", the sizes searched, how many refutations were
   checked, and the size of the largest problem.
4. **The cut-off.** A "never up to the bound" is re-checked one size above the bound, then at double,
   four times and so on, until a world appears or the problem outgrows the budget. If the answer changes, it is marked an artefact of the cut-off and the larger world is shown.
5. **Questions.** Choice points are split by the most even scene that exists. After that, questions
   follow the reading your answers now support: a scene where it says no, one where it says yes, then
   the pieces. Answers are soft: each contradicted answer lowers a reading's weight by the odds of a
   slip (5% by default), and a "missing reading" flag rises when every reading is contradicted.
6. **Pieces.** Each piece of a reading (a quantifier, two quantifiers in a row, a connective, a negation,
   a predicate, a comparison) gets a mutant. A scene that tells the reading from the mutant is the
   piece's reason, and a minimal pair (one fact changed, the answer flips) shows it. For a theorem, each
   hypothesis is dropped in turn, and a counterexample shows it is needed.
7. **Lean.** The export writes the vocabulary as a structure, each reading as a definition, and every
   world and every known-facts question as a theorem checked by `decide`. CI runs Lean v4.36.0 on every
   example and eval claim. CI writes `lean-status.json` with each file's hash, and the app shows "checked
   by Lean" only for an export whose hash CI checked.

## Layout

```
core/       the machine: syntax, vocab, ground, sat, drup, worlds, world, naive (reference evaluator),
            semantics (situation, facts, outcomes), facts (minimisation), pieces, describe (scene text),
            routes, context, claim (runs a claim end to end and writes the trail), lean, leanstatus
app/        the room: index.html, app.js, draw.js, worker.js, propose.js, style.css
examples/   21 worked claims, every route covered
eval/       20 held-out sentences and claims written by fresh proposers from the prompt alone
prompts/    formalise.md, the contract a proposer fills
tests/      node --test
tools/      pull-lean-status.sh: copy CI's Lean status into app/lean-status.json
docs/       DAW analysis, obstacles, dissolutions, design, redo plan; referee reports in docs/referee/
```

## What is checked, and what is trusted

- **Checked:** every world found (direct evaluation); every "none" (independent DRUP checker); every
  Lean theorem (Lean, in CI, matched by hash).
- **Trusted, and cross-checked in the tests against a naive evaluator:** grounding, the Tseitin step,
  the counting encoding.
- **Not certified:** minimality on the default route, the choice of the "best" split, and stated
  reasons from the proposer. Stated reasons are marked "stated", not "checked", and a stated reason
  that contradicts a checked fact is flagged.

## Honest limits (as built)

- Search is bounded. Every "none" states its bound. A reading true in no finite world is flagged
  "either inconsistent, or it needs an infinite domain"; a finite search cannot tell which.
- Two rooms are slow: group-own-inverse takes about 47 s and eval claim s12 about 23 s for a full run
  (tenants-rent about 2.4 s; every other room under 1 s). The first question under 2 s is milestone 2.
- Three of the nine route views are drawn (dots and arrows, known facts, outcomes). Time, tickets,
  scale, valuation and branches fall back to dots: milestone 2.
- Self-reference is classical only. The three-valued (Kleene) engine was dropped.
- Mathlib is not built in CI. Maths runs on finite stand-ins, and proofs written in Lean are checked
  in CI with core Lean only.
- Without a model, "Formalise" cannot write a new claim. A claim written by any LLM from
  `prompts/formalise.md` can be pasted in.
