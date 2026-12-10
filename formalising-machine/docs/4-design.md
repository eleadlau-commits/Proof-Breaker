# 4. Design: the formalising machine

The concrete design and build plan for the working prototype. Every element names what it is for: an
obstacle from `2-obstacles.md` (in words, number in brackets), an idea from `3-dissolutions.md`, or a
DAW principle (D1–D13) from `1-daw-analysis.md`. Nothing is here without one.

## 4.1 The loop

```
 sentence ─▶ 1 PROPOSE ─▶ 2 COMPILE ─▶ 3 RUN ─▶ 4 ASK ─▶ 5 DEEPEN ─▶ 6 PROVE ─▶ 7 EXPORT
             every route  names and    worlds,  one       unfold,     proof       Lean 4 (core,
             considered;  sorts        scenes,  choice    add route,  proposed,   and Mathlib
             LLM fills    checked;     reasons, point at  context     repaired    for maths),
             the claim    LLM repairs  context  a time                against     each line
                          until clean                                 Lean        threaded
                ▲                               │
                └──── verdicts (constraints) ◀──┘
```

| Stage | What happens | For |
|---|---|---|
| 1 Propose | Cue words rank the routes (4.3) and context slots (4.4). The proposer (an LLM) considers **every** route and fills the claim format (4.6) for each that fits, or records a skip with a reason. | every route included (Idea F); *little paired data* (O8) bypassed: general knowledge proposes, as with code |
| 2 Compile | Parse and sort-check every formula, every role template and every bridge. The proposer has the compiler as a tool and repairs until clean. | half of *faithfulness has no oracle* (O5) |
| 3 Run | Grounding and SAT (4.5). Per reading: a scene where it holds and one where it fails, in its route's view. Per choice point: the best splitting scene. Per piece: a reason as a minimal pair, or an idle flag. Per context candidate: load-bearing or not, with its scene. Per stated claim in a reason: checked or flagged. | O5, *the checker is the wrong person* (O6) |
| 4 Ask | First the best splitting scene of the first unsettled choice point. When no choice point is unsettled, Ask keeps going: it puts each reading's holds and fails scenes and each piece's minimal pair to the speaker, most informative first, so a confidently wrong single reading is still tested. Answers: Counts / Doesn't count / Can't tell. Verdicts are constraints on whole readings; a "Doesn't count" that leaves no reading standing goes back to Propose with all stored verdicts as constraints. "Can't tell" is stored as the constraint that the reading leaves the scene undecided (a free threshold, or no majority of tickets), and logged. | *ambiguity* (O1), *faithfulness has no oracle* (O5), I7 |
| 5 Deepen | Unfold a concept, add a route's reading, accept or reject a context candidate, raise a bound. Each is a trail step. | *missing vocabulary* (O3), *no single logic fits* (O4), *no stopping depth* (O7) |
| 6 Prove | For a reading over unbounded sorts the proposer writes a Lean proof (or disproof) and repairs it against Lean; the result returns to the claim as a checker layer (D8, D12). Where Lean is not available (the browser) it is marked unchecked. | I5 |
| 7 Export | Lean 4 (4.7). Every world found becomes a concrete model with a theorem proved by `decide`, so Lean's kernel re-checks every "found" claim. "None up to n" claims are re-checked by an independent proof checker (4.5), not by Lean. | the Lean-first requirement |

## 4.2 The room (one claim)

| Element | What it shows | DAW | For |
|---|---|---|---|
| **Spine** | The sentence in word order, words numbered, clauses marked. Each formal piece hangs on its span by a thread; being hung is what makes a word formalised. Unthreaded content words underlined dotted; pieces with no words at the edge, marked **added**, each linked to its assumption. | D1, D2 | O5, O6, *hidden context* (O2) |
| **Scope tree** | Drawn above the spine. Crossing threads mark scope against word order. | D1 | O1 |
| **Readings on spans** | Readings that differ in meaning are stacked on the span they come from, one starred: the options of a choice point, and readings through different logics (universal, most, default), since which logic the speaker meant is itself an ambiguity. Faded readings stay, with the scene that split them off. | D3 (extension in 1.2: readings kept apart from encodings) | O1, O4 |
| **Encodings as versions** | One reading's encodings (core language, Lean core, Lean with Mathlib) are versions of one fragment: same meaning, different target. | D3 | the Lean-first requirement |
| **Fates of pieces** | Derived, as in DAW: **in** (hung on the sentence in the starred reading), **feeding** (not hung, but a piece grown from it is), **loose** (proposed, not hung), **bin** (rejected, kept, can come back). Shown in the summary bar and the History panel, not painted on each piece. | D2, D9 | nothing is lost |
| **Scenes** | Under the spine, small drawings in each route's view, labelled by question. Selected: large, described by role templates, with a minimal-pair partner where it is a reason, and Counts / Doesn't count / Can't tell (or Allowed / Required / Owed, in the outcomes view). Every question is an instance of "what follows" (3.4 A), so any two readings, in any logics, can be split. | – (new: DAW has no equivalent; it is the machine's way to run) | O5, O6, I1 |
| **Why not mine?** | The speaker edits a piece or types an alternative formula; the machine answers with the splitting scene or "same within the bound", logged as a checked step. | D3 (alternatives side by side) | every step and why |
| **Summary bar** | One bar for the claim: coverage, readings live / faded, strongest evidence (stated / no counter-world up to n / proved). No status paint on each symbol. | D4 | I2, I5 |
| **Panels, one per job** | The names of 1.2 where the job is the same: **Properties** (what this concept or piece is, its depth, unfold) · **Versions** (the encodings) · **History** (the trail as a lineage tree with reasons) · **Anchors** (threads, coverage) · **Checks** (solver, certificates, Lean, proof results) · and three jobs DAW has no panel for: **Scene** (the selected scene and its question), **Context** (candidates, status, load-bearing scenes), **Lean** (line by line, each lighting its words and steps). Familiar editor layout. | D7 | *concepts drift* (O9) |
| **Layers** | Verdicts by each person, and checker results, as hideable layers; scenes where layers disagree are marked. | D8 | disagreement made concrete |
| **Trail slider** | A side view: replay the trail; at step k the room shows what existed after step k, and pieces morph in rather than cut in. The default view always shows the current state. | D2; 1.0 item 1 (morphing kept as transition) | every step and why |
| **Next step** | The summary bar suggests the next useful step (an unsettled choice point, an idle piece, an untested context candidate) from the loop's stages, which are data. It never blocks. | D9 (method as data, guide don't gate) | – |
| **Undo and bin** | Every change can be undone per claim; rejecting puts in the bin, never deletes. | D9 | nothing is lost |
| **Home** | Each claim a pane: the sentence down its edge, a miniature of its spine with pieces hung, readings as dots, routes as glyphs, in stable making order. Its line shows **coverage** where DAW's showed a song's length: the honest single number of a claim is how much of it is formalised, and a claim has no meaningful length. An **Unsorted** pane first holds sentences not yet formalised. | D5, D6, D9 | recognising claims; capture never forces a choice |
| **Version mark** | The machine's own version and changes, shown from a mark on Home. | D13 | the tool's history is visible |

Colour carries meaning only: a claim's own colour, and one colour per sort (D7, DESIGN.md §3).

## 4.3 Routes

A route is a record: id, cues, what it adds, idioms, view, size rule, engine features, embedding, and
a hint for the proposer. Every route is considered for every sentence (Idea F).

| Route | Cues (rank only) | Core idiom | View | Engine feature |
|---|---|---|---|---|
| classical | always | as written | situation | – |
| counting | most, few, many, at least, % of | `most x:S [r]. b`, `atleast N`, `share Q` | situation | cardinality |
| temporal | tense, by, until, before, each month | ordered sort `Time`; `<` is earlier; a calendar form with sorts `Month` and `Day`, `dayOf(d, m)` and `first(d, m)`, for dates | timeline | – |
| modal | can, possible, might, necessarily | sort `World`, `acc(w, v)`, constant `actual` | branches | – |
| deontic (standard) | must, shall, may, has to, required, entitled | possible outcomes as a sort; either an `allowed(o)` predicate (must p: p in every allowed outcome; may p: in some) or a preference `better(u, v)` (must p: every p-outcome is preferred to every outcome without p), so scenes compare outcomes a person can judge | outcomes | – |
| deontic (dyadic) | the same, when a rule says what is owed after a breach | ought B given A: among the A-outcomes, B-outcomes are preferred to the others (`better(u, v)`) | outcomes ("owed now?") | – |
| default | bare plurals ("birds fly"), normally, typically | `forall x:Bird. ~ab_fly(x) -> flies(x)`, abnormality minimised | known facts | minimisation |
| degree | gradable adjectives | measure into ordered `Degree`, free threshold per comparison class | scale | – |
| probability | probably, likely, chance, % sure | `share Q w:World [r]. b` over equally weighted possibilities; the number of tickets is fixed by the stated prior (10 by default), never chosen by the solver, so it cannot manufacture a ratio; "probably" is more than half | tickets | cardinality |
| counterfactual | if … had … would | `rank: World -> Degree`, `actual` least; "if A were, B would": every closest A-world is a B-world | closest versions | – |
| causal | because, caused, led to | but-for: A and B hold at `actual`, and the closest worlds without A lack B; sufficiency as another option. A counterfactual with no world where its "if" holds is vacuously true and is flagged | closest versions | – |
| causal (population) | causes (with a general subject: smoking causes cancer) | the share of B among the A is higher than among the not-A, with others held fixed (ceteris paribus as a context item); a structural reading as another option | tickets (a population) | cardinality |
| epistemic | knows, believes, thinks, has heard | per agent, the worlds compatible with what they know `k(a, w, v)`; knowledge also requires truth at `actual` | branches (what they cannot rule out) | – |
| taste | beautiful, tasty, rude, fun | judge-relative: an extra argument for the judge (`speaker` by default); a "most people" reading as another option | situation (with whose judgement) | – |
| plural | together, lifted, met, each | collective: sort `Group`, `member(x, g)`; distributive: each member | situation | – |
| indexical | I, you, here, now, today, tomorrow | constants `speaker`, `now`, `here` | situation | – |
| imperative | starts with a bare verb | what it obliges the addressee to do (deontic, speaker as source) | outcomes | – |
| question | ends with "?" | its answers as the options of one choice point | situation (which answer this scene gives) | – |
| performative | I promise, I hereby | the commitment created, and its conditions as context | outcomes | – |
| metaphor | "X is a Y" with clashing sorts (from the vocabulary) | literal and mapped readings as options | situation | – |
| self-reference | this sentence, this statement | proposition constant tied to its content by context; classical and three-valued options | valuation | two values (Kleene) |
| maths stand-in | numbers, sets, functions, groups, orders, continuity | labelled finite stand-ins: numbers below N with partial `+` and `*`, finite orders, finite groups, finite topologies (opens as a sort with membership and closure conditions) | situation | – |

When no route fits, the proposer may propose a new route record; it must compile, state its view's
question formula and pass the scene checks, and stays marked **proposed** until a person accepts it.

Embedding: within one claim, readings use the union of the routes' vocabularies; a reading with no
`World` sort is read at `actual`; a scene shows only the symbols of the readings in question.

## 4.4 The context catalogue

Slots, each with cues, proposed as candidates and tested for being load-bearing: domain of "every" ·
time of utterance · place or jurisdiction · comparison class · inclusive or exclusive bounds (by,
until, between, over) · units · speaker and perspective · existential import · collective or
distributive · exceptions allowed · prior over possibilities · finiteness (assumed when counting).
Status: assumed, stated (in the sentence), questioned, rejected.

## 4.5 Algorithms

- **Grounding.** Each formula is expanded over a concrete world size: quantifiers become conjunctions
  or disjunctions over the things; a term like `f(c)` becomes a choice over which thing it names, with
  one variable per possibility and exactly-one constraints. Defined predicates are unfolded with
  their arguments bound. The result goes to clauses by the Tseitin method (a new variable per
  sub-formula, so the clause count stays linear).
- **Counting quantifiers** (most, at least N, share Q) become cardinality constraints by a sequential
  counter: auxiliary variables "at least j of the first i are true", about `fn: n k` clauses for "at
  least k of n". "Most of the R are B", with the number of R unknown, is encoded as: for each m, if
  exactly m things are R then at least `fn: floor(m/2) + 1` are both. Most and share are false when
  nothing is R (a context slot records this).
- **SAT.** A CDCL solver: unit propagation with two watched literals, clause learning from conflicts,
  non-chronological backjumping, activity-based variable choice, restarts.
- **World search.** Sizes grow from 1 per sort; sizes fixed by the claim or a route are used as given.
  A grounding budget (clauses and time) stops a query, and the scene says "not settled within budget".
  Results are cached by (formula, context, sizes).
- **Best split.** For a choice point with up to 8 options, one query per non-trivial target subset;
  the most even satisfiable split wins; the split counts are logged.
- **Minimisation (default route).** The route splits predicates into *minimised* (the abnormality
  predicates), *fixed* (the premises' predicates, e.g. what is a bird or a penguin) and *varying* (the
  rest, e.g. flies). "The default licenses C given facts F" means C holds in **every** minimal world of
  F. To test it, search for a counter: (1) find W satisfying the default, F and not-C; (2) ask for W'
  satisfying the default and F, on the same things, with the same fixed predicates, and an abnormal set
  strictly inside W's; (3) if W' exists, W is not minimal: block every world with W's fixed predicates
  and an abnormal set containing W's, and go to 1; (4) if not, W is a minimal counter, so C is not
  licensed. If step 1 fails, C is licensed (within the bound). One solver call per step; an iteration
  cap applies and capped results are marked.
- **Three values.** Each proposition gets two variables (is-true, is-false), never both; connectives
  follow Kleene's strong tables; "neither" is both false. Self-reference ties a sentence's value to the
  value of its content (for the liar, the pair for L equals the pair for not-L), not a biconditional
  that must come out true. The Lean export uses the same pair.
- **Minimal pairs.** From a reason scene W, try every single-fact change, keep one that flips the answer
  and still satisfies the context and the vocabulary's constraints; else try two-fact changes; else
  show the scene alone. Cheap: evaluation, not search.
- **Load-bearing context.** Drop the candidate, recompute the room's conclusions (each reading possible?
  holds in every world? each pair split?), and keep the candidate if any changes, with the scene.
- **None up to n.** Search always starts at size 1 for every sort. If a reading has no world up to n,
  the room says "no world up to n: inconsistent, or needs an infinite domain" and the proof stage tries
  both a refutation and a proof. Where a claim needs "at least two different things", that is an
  explicit context item (as in the density example). It never says "no
  finite world": that is undecidable in general. Example: density of the rationals, with the order's
  axioms (irreflexive, transitive, total) and "there are two different numbers" as explicit context
  items, since an empty `<` would satisfy density at every size.
- **Cut-off arithmetic.** Maths stand-ins encode `+` and `*` as relations that may be undefined at the
  top of the range. A term with no value is *undefined*, and formulas are evaluated with Kleene's three
  values (undefined makes a sub-formula "unknown"). A counter-world counts as evidence only if the
  reading is plainly false in it and it **survives doubling N**, defined as: the same witnesses,
  embedded in the range up to 2N, give the same answer. Otherwise it is marked an artefact of the
  cut-off. "Every number has a larger one" fails at the top of the range up to N, but the same witness
  (the top number) has a larger one up to 2N, so the counter-world is an artefact. The check applies to
  every scene from a stand-in, not only counter-worlds: "there is a largest number" holds in every
  finite range, but its witness is not largest up to 2N, so its "holds here" scene is an artefact too.
- **Certificates for "none", and the trusted base.** The SAT solver logs every learnt clause (a DRUP
  log). An independent checker, sharing no code with the solver, replays the log by reverse unit
  propagation and confirms that the clauses have no solution. What stays trusted, and is said so in the
  Checks panel: grounding, the Tseitin step and the counting encoding. They are cross-checked in the
  tests by a naive evaluator that enumerates every world at tiny sizes and must agree with the solver
  on every query. Lean re-checks classical and counting worlds found; minimality (default route) is
  second-order and is marked **uncertified**. Best-split choices are logged, not certified.
- **Why this solver.** The solver is written for this machine (no dependencies) because it must log
  DRUP certificates, take cardinality constraints and incremental queries, run in a Web Worker inside a
  single-folder artifact, and stay small; instances have hundreds to tens of thousands of variables.
  A mature solver compiled to WebAssembly would be faster but heavier, and a bug in the home-made one
  cannot produce a false "none", because the independent certificate checker would reject it, nor a
  false "found", because every found world is re-evaluated directly and, in CI, by Lean.
- **Interacting choice points.** Two choice points interact when a scene's answer depends on both at
  once (found when a split for one changes with the other's option); they are merged into one, and a
  merged point is never split apart again. Best split enumerates target subsets for up to 8 options
  (at most 254 queries); above that it picks greedily from sampled splits. Split counts are logged.
- **Responsiveness.** The solver runs in a Web Worker so the room stays smooth (DAW's 30 to 60 fps
  lesson, 1.0 item 11).

## 4.6 The claim format (`ufm/1`, versioned)

```json
{
  "format": "ufm/1",
  "id": "every-student",
  "text": "Every student read a book.",
  "words": ["Every", "student", "read", "a", "book"],
  "routes": { "considered": ["classical", "counting", "..."], "filled": ["classical"],
              "skipped": [{ "route": "deontic", "why": "no rule or permission is stated" }] },
  "vocabulary": {
    "sorts": [{ "name": "Student", "gloss": "a student", "size": [1, 3] },
              { "name": "Book", "gloss": "a book", "size": [1, 3] }],
    "constants": [], "functions": [],
    "predicates": [{ "name": "read", "args": ["Student", "Book"], "say": "{0} read {1}" }]
  },
  "context": [{ "id": "c1", "slot": "existential import", "text": "There is at least one student.",
                "formula": "exists x:Student. true", "status": "assumed", "why": "..." }],
  "choices": [{ "id": "scope", "at": [0, 3], "title": "One book for all, or a book each?",
                "options": [{ "id": "each" }, { "id": "same" }], "star": "each", "why": "..." }],
  "readings": [{ "id": "A", "choices": { "scope": "each" }, "route": "classical",
                 "formula": "forall@0 x:Student@1. exists@3 y:Book@4. read@2(x, y)" }],
  "bridges": [],
  "trail": [{ "id": "t1", "kind": "concept", "title": "...", "why": "...",
              "claims": [{ "type": "differs", "a": "A", "b": "B" }],
              "alternatives": [{ "option": "...", "whyNot": "..." }], "refs": { "words": [2] } }],
  "proofs": [], "verdicts": []
}
```

`@` anchors in formulas are the threads (word numbers; `2-4` for a run), and the only place anchors are
stored: a concept's words are derived from the formulas that use it (1.2: no second store beside the
anchors). The file holds the process (trail,
verdicts) and the product (readings, export) as two layers of one file (D11). Older format versions
keep opening (D12).

## 4.7 The Lean export

- **Core Lean 4 for every claim.** The vocabulary becomes `structure Sig` with a field per sort,
  predicate, function and constant, plus decidability fields made instances. A reading is
  `def readingA (M : Sig) : Prop`. Context is `def context (M : Sig) : Prop`, a hypothesis, never an
  axiom (so the liar's context cannot make the file prove everything).
- **Finite sorts.** If a claim uses counting, its sorts are finite in Lean (a size field, things are
  `Fin n`), and that is a trail step from the finiteness context slot. Counting is defined by counting.
- **Worlds.** Each is an `abbrev w1 : Sig` over `Fin n`, so instances unfold (if that proves fragile
  under `decide`, the fallback emits each world's concrete types and predicates directly, with a
  theorem that they are the projections), with
  `theorem w1_context : context w1 := by decide` and `theorem w1_A : readingA w1 := by decide` (or
  `¬ readingA w1`). A prelude in each file proves decidability of "for all" and "there is" over
  `Fin n` (core Lean has no `Fintype`).
- **Mathlib for maths claims.** Each maths concept is mapped to a Mathlib name or definition (Group to
  `Group`, abelian to `∀ a b : G, a * b = b * a`, rationals to `ℚ`), the mapping is a trail step, and
  the proof stage targets that file. CI checks it against a pinned Mathlib.
- **Threads and reasons.** Every line carries a comment with its words and the ids of the trail steps
  that produced it.
- **Replayable proofs.** The proof stage runs Lean with the goal state printed after each tactic; each
  tactic, its goal before and after, and a plain-words gloss become trail steps.

## 4.8 Evaluation: does it catch what others miss, and can people judge scenes?

Pre-registered before the build. **Items:** 40 seeded wrong formalisations and 20 real ones, all on
**held-out sentences** (none of the examples the pipeline is built on). The real ones are written by a
fresh model from `prompts/formalise.md`. For every sentence the intended meaning is written in prose
**before** the room runs on it; in the prototype run that prose is written by a separate model and is
marked as a stand-in, and in the study it is written by the person who chose the sentence. Before any
arm runs, two labellers working apart mark each real item right or wrong against the prose;
disagreements are settled and the labels fixed. At least 40 correct formalisations are included to
count false alarms.

1. **Seeded errors held out from Idea C:** quantifier scope permuted, arguments swapped, a predicate
   replaced by another of the same shape (wrong vocabulary), strict for non-strict, a counting
   threshold moved, the wrong route (universal for default), a context item dropped or added.
2. **Five arms, one judge.** The judge is a model given the sentence, the intended meaning in prose
   (so ambiguous items are well posed), and exactly one artefact: (a) the room's scenes as rendered pictures with their questions;
   (b) a back-translation of the formalisation; (c) the formula itself (the strongest baseline: a
   capable reader of logic); (d) random scenes of the same number and sizes; (e) the room's scenes as
   text only, to separate the pictures from the words. It answers: does the
   formalisation match the meaning? Each item is judged three times and the majority is used; the
   spread is reported.
3. **Bar.** Scenes (a) must catch more wrong formalisations than each other arm, by a margin
   significant under McNemar's test on the paired items (p < 0.05), with false alarms no higher than
   arm (c)'s plus 5 points. Reported per error type, including where scenes lose.
4. **The loop end to end.** For each held-out sentence, the questions are answered according to the
   intended meaning (the prose turned into verdicts by the labellers). Reported: how often the starred
   reading ends equal to the intended meaning, and how many questions it took. Breadth on the same
   sample: routes filled and skipped, how many sentences needed a newly proposed route, average
   coverage, idle pieces.
5. **People.** A study mode exports scenes with their questions and records answers, so the claim that
   non-experts judge scenes correctly can be measured with 5 to 10 people, starting with the
   outcomes and closest-versions views. Bar: at least 80% agreement with the intended meaning on
   splitting scenes, and higher than the same people's agreement when shown back-translations. The prototype ships the mode; running the study needs the
   person. A model judge is a stand-in for a lay judge, and the report says so.

The deterministic part (scenes produced, which errors some scene separates) runs in CI; the judged
arms run once, with transcripts in `docs/evaluation.md`.

## 4.9 The prototype

```
formalising-machine/            self-contained; one CI workflow outside it, path-filtered
  README.md
  docs/                         DAW analysis, obstacles, dissolutions, design, evaluation, referee
  core/                         the machine: plain ES modules, no dependencies, no DOM
    syntax.js vocab.js          formula language, compiler
    ground.js sat.js            grounding, cardinality, CDCL
    worlds.js pieces.js         queries, best split, minimal pairs, minimisation, context, three values
    views.js describe.js        route views; scenes in role templates
    routes.js context.js        route records and context slots with cues
    lean.js                     Lean export (core and Mathlib)
    claim.js                    run a claim end to end; the checked trail
  app/                          the room (index.html, app.js, style.css; no build step)
  examples/                     worked claims
  prompts/formalise.md          the contract the proposer fills
  tests/                        node --test: modules, every example, delete-a-route
  cli.js                        node cli.js check | run | lean | lean-all | lean-status
.github/workflows/formalising-machine.yml
```

| Example | Domain | Exercises |
|---|---|---|
| Every student read a book. | language | scope choice point, crossing threads, the question game |
| Tenants must pay the rent by the 1st of each month. | law | outcomes view; an ordered day sort with "the 1st of" as a function; "by" inclusive or exclusive; the dyadic "still owed" reading for late rent; the preference context item is checked and found not load-bearing (and an early draft's context item, "the 1st is the first day", was caught making "before the 1st" impossible) |
| "Tenants may keep pets." with "No animals are allowed in the flats." | law, two claims | shared concepts across claims (O9); "pets are animals" as an explicit bridge; the cross-claim query returns the **smallest** conflicting scene, whatever it is |
| Smoking causes cancer. | science | population causal route; ceteris paribus as context; a share-based reading against a but-for reading |
| A group in which every element is its own inverse is abelian. | maths | definitions unfolded; both readings searched up to size 6: no counter-world for the intended one, while the misreading "every group is abelian" is split only at size 6; Mathlib proof in CI |
| Between any two rationals there is another. | maths | no finite world (needs infinity), sent to the proof stage |
| Birds fly. | generics | universal, most and default (known-facts view, minimisation) side by side |
| Tom is tall. | vague | scale view, free threshold, can't tell |
| It will probably rain tomorrow. | forecasting | tickets view, stated prior, indexical "tomorrow" |
| If I had left earlier, I would have caught the train. | counterfactual | closest-versions view |
| The students lifted the piano. | plurals | collective vs distributive |
| This sentence is false. | paradox | classical: no world, every reading vacuous; three-valued: "neither" |
| This painting is beautiful. | taste | judge-relative reading against a "most people" reading |

**Order of work** (each milestone has an acceptance test and ends usable):

| Milestone | Builds | Accepted when |
|---|---|---|
| M1 | Formula language, compiler, grounding, CDCL with DRUP, certificate checker, naive evaluator; classical and counting routes; "Every student read a book" end to end with Lean core export | solver agrees with the naive evaluator on every test query; Lean checks the export in CI |
| M2 | Pieces and minimal pairs, best split, verdicts as constraints, load-bearing context, trail with checked claims; the room (spine, threads, scenes, panels, Home) | the example's scope choice point is settled by one question in the room; every piece has a reason or an idle flag; a seeded single-reading error is caught through questions alone |
| M3 | Default route (minimisation) and the known-facts view; "Birds fly" | the three readings are split by the two questions in 3.4 A |
| M4 | Deontic (standard and dyadic), temporal with calendar; the lease examples and the cross-claim conflict | the smallest conflict scene is found using the "pets are animals" bridge, which is shown load-bearing; "may" as permission and as possibility are split, and only the permission conflicts |
| M5 | Remaining routes and examples; maths stand-ins with artefact checks; Mathlib proofs in CI | every example runs; the group and rationals proofs check |
| M6 | Proposer in the artifact, study mode, benchmark, evaluation transcripts | benchmark runs in CI; evaluation reported against the pre-registered bar |

**Formalise any sentence.** As a claude.ai artifact the app asks Claude to formalise a new sentence,
with the compiler and world finder as tools. From the repository with no model, it opens the examples,
and a claim written by any LLM from `prompts/formalise.md` can be pasted in.

**Referee.** A fresh reviewer, given only the files, judges the plan, prototype and reports against the
person's bar; anything short of outstanding is redone. Reports in `docs/referee/`.

## 4.10 Honest limits

- Search is bounded and budgeted; every "none found" states its bound. Proofs are checked only where
  Lean runs (CI, or a machine with Lean).
- The proposer can choose a poor vocabulary; bridges, reasons, coverage, verdicts and the benchmark
  catch much of that, not all (I1).
- Cue lists rank routes and miss phrasings; considering every route is what guarantees coverage, at the
  cost of proposer time.
- Probability uses equal weights over listed possibilities; other priors are recorded, not computed.
- The people study is designed and shipped, not yet run. Abstract scenes are an untested premise for
  lay judges, so the outcomes and closest-versions views are piloted first.

## 4.11 How the design answers the obstacles report

The obstacles thread's refereed report (file 2) reached the same core from the obstacle side: meaning
by verdicts on worlds (its D1), parametrise, don't resolve (D2), context first (D3), a visible
derivation (D5). Its ten requirements and eleven tests are met as follows. "Built" means it is in the
prototype with a test or a CI check; "planned" names the milestone.

| Report requirement | Where it lives here | Status |
|---|---|---|
| 1 Loop: harvest, propose, separate, judge | 4.1 loop; context catalogue (4.4); best split (4.5); verdicts | Built, except harvesting from a pasted document, which is the proposer's job (M6) |
| 2 One world per question, judged absolutely, beside its contrast | Question card; a piece question shows its minimal-pair partner side by side | Built |
| 3 A family with choice points and starred defaults; nothing blocks | Readings on spans, stars, "Can't tell" | Built |
| 4 Typed steps threaded to words; loose words visible | Trail (stated and checked steps), spine threads, coverage | Built |
| 5 Interfaces with a built instance, mutation marks, junk lint, probes | `Sig` with concrete worlds; mutants (Idea C); `valid` and `possible` claims as probes; junk lint with the maths stand-ins | Partly built; the junk (degenerate-scene) lint is redo-plan row 6 |
| 6 Lean as the single source of truth; logics as libraries; deletable modules | See the divergence below; routes and semantics are registries, each a deletable module | Built, with the divergence |
| 7 One glossary entry per concept, with versions | Concepts carried across claims (Idea G) | Planned (M6) |
| 8 Evidence shown as intensity, computed, never stored | Summary bar chips are computed from each run | Built |
| 9 The residual as a typed object | `report.residual`: judged, cant-tell count, surviving readings with weights, bound searched, unresolved choice points with stars, evidence counts | Built (in the engine; shown in the summary bar) |
| 10 Several projections of one model | Spine, formula, scenes, trail, residual, Lean panel | Built |

**Adopted from the report in this round, each for a named obstacle.**

- **Soft elimination** (O47, verdict noise). A reading's weight falls by the odds ratio
  `fn: r = frac(epsilon, 1 - epsilon)` per contradicted verdict, from a uniform prior, with
  `fn: epsilon = 0.05` unless the claim sets it. One slip no longer removes the right reading; the
  summary bar shows the leading reading and its weight.
- **"True but misleading"** (O23, implicature). A fourth answer: the scene makes the sentence true, but
  it is an odd thing to say. It counts as true for every reading and is logged, so pragmatics never
  rewrites truth conditions.
- **Missing reading** (O24, test 5). When every proposed reading contradicts a verdict, the machine
  stops asking and says so, and offers "Why not mine?" to add the reading.
- **Judged scenes as a regression suite of meaning** (O28). Every run re-answers every judged scene
  with every reading, and the Lean export re-proves each judged scene's answers with `decide`, so a
  changed definition that changes a verdict is reported, not just a broken build.

**One divergence, and why.** The report asks for Lean as the single source of truth with other logics
as libraries inside it. Its own Lean traps say why the prototype does not: Lean has no mature model
finder, and the machine's core move is finding separating worlds. So worlds are found by the
machine's own finite engine, and every found world, judged scene and known-facts question is then
confirmed by Lean's kernel (`decide`, in CI). Lean stays the checker of record for everything the
engine claims to have found; "none found" claims are checked by the independent DRUP checker instead.
The report's other Lean traps are handled as it suggests: beliefs and the liar go through a deep
embedding route (M5). (As built: the three-valued route was cut, and the junk-value lint is redo-plan
row 6; see 4.12.)

**The report's eleven tests.** Test 1 (separating worlds found fast and confirmed in Lean) runs on every
example in CI. Test 5 (missing reading) is a unit test. Test 2 (questions needed) is reported by the
benchmark (M6); the "Birds fly" test already checks at most two questions for each intended reading.
Tests 6 and 7 (known failures; breadth of "every") are the M4 and M5 examples. Tests 3, 4, 8, 9, 10
and 11 need people, large corpora or a Mathlib upgrade; they are designed in 4.8 and shipped as study
mode, not run in the prototype.

## 4.12 As built (milestone 1 of the redo, 2026-12-10)

Written from the code, not from the plan. Where this section and 4.1–4.11 differ, this section is
what exists. Each line names the test that holds it. Referee reports: `docs/referee/m1-redo-round*.md`.

**Built**

| Part | Where | Held by |
|---|---|---|
| Core language, compiler, sorts, anchors | `core/syntax.js`, `core/vocab.js` | `tests/core.test.js` (round-trip; unknown names, sorts, arities) |
| Grounding, own CDCL SAT, counting encoding | `core/ground.js`, `core/sat.js` | `tests/core.test.js`: grounding agrees with `core/naive.js` on every query |
| DRUP certificates and an independent checker (two watched literals, plus the plain checker as a reference) | `core/drup.js` | `tests/drup.test.js`: both checkers agree on 300 random formulas and on corrupted proofs |
| A reading's "never true" or "never false" is certified; the room lists sizes, refutations and clause counts | `core/worlds.js`, `certificateOf` in `core/claim.js` | `tests/question.test.js` |
| The cut-off re-check of a reading's "never" (situation view only): each sort one size up with the others at every size up to theirs (past 27 combinations, their smallest and largest only), then all sorts at double and four times; sorts the claim fixes in size are not re-checked, and the step says so. An artefact becomes the reading's scene, marked "only above the bound"; its flags and pieces follow it; the "vacuous" and "one-element" flags are re-checked the same way | `artefactCheck`, `core/claim.js` | `tests/question.test.js`: "at most 3 things" (no "always" flag, no idle piece); "at most 3 apples or at least 2 boxes" (fails at 4 apples and 1 box); "if there are four things, every thing is red" (not vacuous); "at most one thing or at least four" (not one-element) |
| Known-facts view: minimisation with fixed facts; an enumeration that reports when it is cut short, and every consumer (a reading's "never", splits, load-bearing, stated reasons, pieces) treats a cut-short search as "not settled"; a reading the view cannot ask about has its pieces marked "cannot be asked about here" | `core/facts.js`, `cutShort` in `core/claim.js` | `tests/facts.test.js`: birds-fly, s08 and s12 run with the enumeration cut to almost nothing show no "never", "same", "idle" or "not load-bearing"; "at most two birds" beside a default reading says "not settled"; the unaskable case |
| 22 routes, each with a claim that runs end to end; deleting a route record changes nothing for claims that do not use it and is reported for claims that do | `core/routes.js`, `compileClaim(claim, { routes })` | `tests/routes.test.js` |
| Pieces and splits searched in both directions; the two searches are combined by `either`, so a direction cut short makes the result "not settled", never "idle" or "the same"; split searches have a conflict budget (`LIMITS.splitConflicts`); scope and relation direction are pieces; operators with no mutant are counted as "not analysed" | `core/pieces.js`, `either` in `core/worlds.js`, the split loop in `core/claim.js` | `tests/question.test.js`, "two-way searches": one case per call site (a pigeonhole first direction for situation pieces; a stub view for other pieces; a pigeonhole option with the split budget cut). Reverting `either` at any of the three sites fails it (checked by hand on 2026-12-10). The fourth site, in stated-reason checks, cannot differ: a cut-short search there stops the check before `either` is reached |
| Hypotheses of a theorem with two or more conditions: each dropped, and a counterexample shows it is needed | `hypotheses` in `core/pieces.js` | the group example: the 6-element split comes first |
| Questions follow the leading reading; an option or reading true in no scene is not asked about; when the planned questions are answered, further scenes, new, at sizes not yet shown first, at most as many as there are size combinations up to the bound | `nextQuestion`, `runClaim` | `tests/question.test.js` (every student; pets for three rounds; a further scene on every-student; "at most three things" stops within 5 questions) |
| Soft elimination with a slip rate; a missing reading when every reading is contradicted, or when every reading standing is proved inconsistent (Bernays–Schönfinkel shape: a computed small-model bound covered by the certified search); each "some" under an outer "at least n" counts n times in that bound; a reading standing with no scene that is not proved inconsistent gets both possibilities named (inconsistent, or needing more things than were searched), and a proof if the claim carries one; readings proved inconsistent are named apart; every size from 1 up to the computed bound is searched, including sizes below a sort's smallest size, and a reading that holds only there is reported as ruled out by the size setting; every reading with no world, in the shape or not and in either view, is searched below the floor too; a reading never false at the claim's sizes is searched below them before it is called a theorem, by the flag and by the hypothesis step; step bodies name only the possibilities the sizes leave open (no "more things" when every size is fixed); bounds under a floor are worded as ranges ("with 2 to 3 Thing"); sorts of fixed size are said to be not re-checked above; an impossible context is explained as such, with a reason for asking nothing | `makeResidual`, `core/smallmodel.js`, `belowFloor` | `tests/facts.test.js`; `tests/question.test.js` (the bound arithmetic, case by case; round 4's keepers claim, consistent at 6 but not found up to 4, is not called inconsistent or missing; round 5's "exactly one sun" with suns sized 2 to 3 is not proved and not missing; readings named apart ("every number has a bigger one" beside a contradiction); round 6's "exactly one sun, and everything warms something" (outside the shape, holds below the floor); round 7's `tests/fixtures/onething-default.json` (the known-facts view), `twothings.json` ("always" below the floor), `badctx.json` (impossible context) and s06 (fixed sizes); round 8's `theorem-floor.json`; a property test that runs every claim but the two slow ones with floors raised and with sizes fixed, and finds no unbacked "up to", "every size", "more things" or "theorem"; a below-floor search cut short leaves the reading unproved; an inconsistent reading in the small-model shape; pets; rationals; density written as two rules) |
| A room that cannot find a question says why: searches cut short (remedy: a larger budget), or pieces whose reading changes its answer above the bound (remedy: a larger bound, or a proof); such steps carry the mark "open" in the trail | `nextQuestion` in `core/claim.js` | `tests/facts.test.js` ("at most two birds", after one answer); `tests/question.test.js` ("at most three things": no mention of a budget) |
| A seeded single error is caught by questions alone | `tests/seeded.test.js` | every reading of every example and eval claim, except those with hidden exceptions, those made of several rules, the abelian misreading and the two slowest rooms: 74 seeds (49 converses of an "if", 23 restrictions joined with the wrong connective, 2 negations over the wrong scope); 6 make the reading true in no scene and are flagged before any question; the other 68 are caught within 12 questions each (median 2; the run on 2026-12-10 needed at most 11), 2 of them only by the further scenes asked after the planned questions. The seeded readings are compared at the room's own bound. Seeding operators are kept apart from the pieces' operators |
| Lean 4 export; worlds and known-facts questions as `decide` theorems; in finite mode, the one CI checks, Bool-valued vocabulary; known exceptions fix the hidden mask | `core/lean.js` | CI, Lean v4.36.0, every example and eval claim |
| Proofs kept out of the export, in `<Name>Proofs.lean`, which imports it; the export defines `goal_R` per reading without exceptions ("R holds in every `Sig` that meets the context"; a reading with exceptions gets none, since `∀ M, reading_R M` would only say "can be true for some choice of exceptions"); a proof counts for reading R only if the kernel checker finds a clean theorem whose type is exactly `goal_R`, and the proofs file counts only on top of the counted export, matched by both hashes. The app's proof chip (short text, full note in its tooltip) says "a Lean proof of this reading" only then, "vacuous" when the context has no world, and "of another statement" otherwise; every sentence comes from `core/proofchip.js` | `exportProofs`, `goalName`, `readingsWithGoal` in `core/lean.js`; `proofNote`, `proofsLookup` in `core/leanstatus.js`; `core/proofchip.js`; `app/app.js` | `tests/proofchip.test.js` (the chip reads the proofs file's entry, not the export's; the proposer's title is never quoted; round 8's default-reading and impossible-context claims; app.js has no proof wording of its own); `tests/leanstatus.test.js` ("proofs are not in the export"; "a proof counts for a reading only when…"; "a proofs file counts only on top of a counted export"; "the app matches a proofs file only against the very export"); `tests/cli.test.js` (the manifest ties the proofs file to the export's hash); CI: `UFM-PROVES Sq Claim_GroupOwnInverse.Sq_holds` from real Lean |
| `lean-status.json` from CI, matched by hash. CI screens each file first (a refused file is never compiled), compiles it as a sandbox user (`leanbox`) with no write access to the checkout or the toolchain, kills leftover processes, and copies only the `.olean` into a directory the sandbox cannot write. The kernel checker `tools/leancheck/Check.lean` loads it without running initializers, replays every constant of the module through Lean's kernel, and prints each with its non-standard axioms, the `goal_R` bindings and the count, between markers with a fresh nonce; Lean's library is first on `LEAN_PATH`; module names like Lean's own are refused. A file counts only if the kernel accepts the module, the report is complete (the count matches), every constant is clean, and every theorem the text parser finds is among the module's constants; otherwise it is recorded as not counted, the app says why, and CI fails. The textual screen is a first layer only: one recursive scan (strings, interpolations, nested comments, character literals) refusing `sorry`, `axiom`, `#eval`, `IO`, `elab`, macros, `debug` options, «quoted» names, `_root_`, the `Lean` and `System` namespaces, and every attribute but `simp` and `reducible`. Claim text, reading ids, step ids and proof titles written into comments have `-/` and `/-` broken; reading ids must be plain names, distinct after the Lean renaming | `core/leanstatus.js`, `cli.js` (`lean-screen`, `lean-status`), `tools/leancheck/Check.lean`, the workflow, `tools/pull-lean-status.sh` | CI's regression step on real Lean (`tools/leancheck/smoke/`): a constant added under `skipKernelTC` at compile time is refused on replay, an initializer does not run, `sorry` is reported, a theorem of another type is not bound, a `goal_A` declared outside the export binds nothing. `tests/leanstatus.test.js`: a seeded `sorry`; a cut-short report; a wrong nonce; the count (m08) and the start nonce (m15) each on their own, and the marker order (m11, which the empty-report check also catches); a kernel refusal; round 4's spoof; rounds 5 to 7's screen attacks (round 7's 13 bypasses and its two attack claims, `tests/fixtures/group-elab.json` and `init-attr.json`); proof-title and step-id escaping (m12); the checker never enables initializers and the library comes first. `tests/question.test.js` (reading ids carrying code, duplicate and colliding ids are refused) |
| Every CLI command | `cli.js` | `tests/cli.test.js` |
| Home coverage computed from the claim each time, never stored | `claimCoverage` in `core/claim.js` | `tests/question.test.js` (every example; group-own-inverse inside the group test, which already pays for its full run) |

**Cut, with the reason**

- **The three-valued (Kleene) engine.** The liar is formalised classically: no consistent valuation,
  and the room says so. A third value would need a second semantics in the solver and in the Lean
  export for one route. The route record no longer claims it.
- **Mathlib in CI.** Mathlib would add a Lake project and a multi-gigabyte dependency to a folder that is
  meant to stay self-contained with no build step, for two proofs. Maths runs on finite stand-ins, and
  proofs are written in core Lean (the rationals example proves density for any order with a midpoint
  operation, not for ℚ). Density over the rationals as a z3 `Real` statement moves to milestone 3.
- **`bench`.** The seeded-error benchmark moved into `tests/seeded.test.js`.

**Changed from the design**

- The trail marks each step "checked" or "stated". A machine step whose claim was searched is
  "checked"; a proposer's reason is "stated" until a search backs it.
- The pets example: the permission reading is true in no scene. The design asked a question to split
  it from the possibility reading. That question taught nothing, so the room flags the reading, asks
  about the other, and says a reading is missing if only the impossible one is left standing.
- Self-reference and the maths idiom were described as built when they were not. The route records
  now say what runs, and say that routes translate nothing: the proposer writes the core formula.
- The artefact check does not keep doubling: it tries each sort one size up, then double and four times
  the bound, and stops there. Doubling further made two rooms take a minute for no finding.
- The seeded-error test found that a preference written the wrong way round (`better(v, u)` for
  `better(u, v)`) escaped every question in the obligation examples. Relation direction became a
  piece, and seeded argument swaps left the test, since the test must not use the pieces' operators.

**Not yet built (milestone 2 and later, `docs/5-redo-plan.md` 5.12)**

Steps saved with undo; deontic questions (allowed, required, owed after a breach) and the degenerate
lint (empty groups, an empty comparison class), both row 6; the time, tickets, scale, valuation and
branches views; mutants for "no", the counting quantifiers, "->" and "<->", ±1 and `<`/`<=`; real
replay of steps; the visual fixes; glosses in every card; the first question under 2 s (group-own-inverse takes
38 to 55 s and s12 17 to 25 s for a full run today); Playwright tests in CI; z3 and shared concepts.
