VERDICT: REDO

# Referee report: formalising machine, M1–M5, round 1

Reviewed at commit `32ed8bc` (branch `claude/formalising-machine`) on 10 Dec 2026, from the files only.
What I did myself: ran `npm test` (27 of 27 pass, 12.8 s); ran `node cli.js run` on all 14 examples, on
all 20 held-out claims in `eval/claims/` and on one claim I wrote; exported Lean for several examples;
read the CI logs of the last 10 runs; screenshotted Home and 8 rooms at 1500×1100 and clicked through
a verdict, the "Why not mine?" box and the panels.

Short version: the core engine is real and good. It has a CDCL solver, an independent DRUP checker, a
grounder cross-checked against a naive evaluator, a minimisation loop checked against brute-force
circumscription, real minimal pairs, best splits and load-bearing tests. The 20 claims written by fresh
proposers all compile and run, which is real evidence that the format works. But the build claims more
than it does in several places a user will hit. **Lean CI has been red for the last six commits**, on
the flagship law example, while the UI says "re-checked by Lean in CI". Several M5 promises are not
built. Some findings shown in red are false. The product a non-expert meets is not yet clear or
polished. On novelty, the work is a careful integration of known ideas, not a step comparable to LLMs.

---

## A. Correctness and honesty: **weak**

What is solid (checked):
- `core/sat.js` + `core/drup.js`: the solver logs learnt clauses, and the separate checker replays them
  by reverse unit propagation. A forged proof `[[]]` is rejected (tests/core.test.js). Every "none" in a
  room is run with `certify: true`, and found worlds are re-evaluated (`worlds.js` throws if grounding
  and evaluation disagree). This is honest and well done.
- In the tests, grounding is cross-checked against `naive.js` for 10×10 formula pairs at 3 sizes, and
  for `raises`. The minimisation loop is checked against brute-force circumscription (facts.test.js).
- Findings I checked by hand were right: the every-student split; the "by the 1st" inclusive/exclusive
  split; the liar's classical reading being unsatisfiable; the material reading of the counterfactual
  being vacuous; my own claim "No student failed every exam" (it split the two scopes correctly with 1
  student and 2 exams, and flagged my deliberately false `same` claim with ⚑).

What is wrong or overclaimed:
1. **Lean CI is failing, and the UI says the opposite.** The `formalising-machine` workflow failed on
   `8cd697b`, `14addb9`, `19edebf`, `1a1d898`, `11d9f2a` and `32ed8bc`, in every case on the Lean job.
   `lean-out/TenantsRent.lean` stops after 100 errors: `failed to synthesize Decidable ¬readingA w2`
   (the same error at lines 118–360). Meanwhile:
   - the Checks panel says every found world is "re-checked by direct evaluation and, in CI, by Lean";
   - the Lean tab says "Every world below is re-checked by Lean's kernel with `decide` in CI";
   - 4.5 and 4.7 say the same, and M1's acceptance test ("Lean checks the export in CI") no longer holds.

   The commit message of `32ed8bc` ("finite Lean mode for definitions") implies a fix; CI shows there
   is none. Also, `tests/examples.test.js` only asserts `/theorem/` matches the export text, so nothing
   local catches this.
2. **The "proved in Lean" chip is shown on any claim that has a `proofs` entry** (`app.js:154`), in the
   browser, where Lean never ran. 4.1 stage 6 says that where Lean is not available "it is marked
   unchecked". The group proof did in fact pass in CI, but the chip does not know that. If the rent
   example had a proof, it would say "proved" while CI is red.
3. **False "idle" findings on the maths example.** Pieces are searched only up to `PIECE_CAP = 4`
   (`claim.js`), while readings are searched up to 6. In reading `Inv` of group-own-inverse, the piece
   `inv(x) = x`, threaded to "is its own" (words 6–8), is marked **idle up to 4 G**. That is the central
   hypothesis. Its mutant is "every group is abelian", which fails only at size 6 (S3). The room shows a
   red chip "7 idle pieces" and says "a sign the piece does nothing". That finding is false, and it
   follows from a speed cap. The design's own table (4.9) promised that this very misreading would be
   "split only at size 6". The example has no such reading (its only choice point is `same within the
   bound`), so that promise is not met either.
4. **Built features the docs and code describe but that do not exist:**
   - "Maths stand-ins with artefact checks" (M5; 3.3 I5; 4.5 "cut-off arithmetic"; `routes.js` maths
     record: "artefacts of the cut-off marked"). There is no artefact or doubling code anywhere
     (`grep -ri "artefact\|doubl" core app` finds only the route's description string).
   - Three-valued Kleene engine (4.5 "Three values"; `routes.js` `engine: 'three values'`). Not built.
     The liar uses an ordinary function into a 3-element sort. That is a fine encoding, but it is not
     the engine feature claimed.
   - "Deleting a route record never breaks another route (D12, tested)" (3.4 F; `routes.js` header
     "(tested)"; 4.9 test list "delete-a-route"). No such test exists.
   - Junk lint (4.11 row 5, "junk lint in M5"). Not built. Its absence is visible: students-piano shows
     scenes with "1 group: g1. Nothing of the form '… is in group …'. Group g1 lifted the piano
     together", i.e. an **empty group lifting a piano**, offered to the person as the split between
     "All" and "Some".
   - Mathlib proofs in CI (M5; 4.7). CI installs core Lean only. The Versions tab still shows a static
     line about Mathlib mapping.
   - Rationals proof (M5 acceptance: "the group and rationals proofs check"). There is none. The
     rationals example also does not do what 4.9 says ("no finite world (needs infinity), sent to the
     proof stage"). With no "two different numbers" context item, the strict reading holds in a
     1-element world, and the room reports "holds only in one-element worlds" instead.
   - `node cli.js bench` is advertised in `cli.js` usage and crashes (`core/bench.js` is missing).
     `README.md` (listed in 4.9) is missing.
5. **Next-question bug after a verdict.** On every-student, answer "Doesn't count" to the split scene.
   Reading A is now faded, B leads at 95%, and the next question is "A scene where reading A says no. If
   it should count, the reading is too strict." `nextQuestion` → `starredReading` picks the reading by
   the claim's *stars*, ignoring verdicts, so the machine keeps testing a reading the person has already
   eliminated. (`app.js`'s own `starred_()` filters by live readings; `claim.js` does not.)
6. **"Logged as a checked step" is not true for "Why not mine?".** `mineBox` pushes onto
   `S.report.trail`, which the next `rerun()` replaces. The challenge is not saved in the claim, does
   not appear in History until something re-renders, and is lost on the next verdict. Verdicts
   themselves never become trail steps either. The design says "every verdict is a record … logged".
7. **Mutation coverage is narrower than "every piece has a reason" suggests.** `pieces.js` has no
   operator for `no`, `atleast/atmost/exactly`, `share`, `raises`, `->`, `<->`, or strict↔non-strict.
   My claim's reading `no x:Student. forall e:Exam. failed(x,e)` reports "2 of 2 pieces have a
   reason". The quantifier on "No", the word carrying the meaning, is silently not a piece. The count
   should say which pieces were not analysed.
8. The conflict in pets-animals is a whole-reading inconsistency, which is correct. But it makes the
   "permission vs possibility" split uninformative: P is false in *every* scene, so any scene "splits"
   them. If the person answers "Doesn't count", the only live reading left is one that can never hold,
   and the room keeps asking about it.

## B. "Every step and why": **weak**

Good: the History panel lists the proposer's steps (stated) and the machine's steps (checked), with
"Not chosen:" alternatives and the result of each checkable claim (✓/✗). It is the most valuable part
of the room. Lean lines carry word and step ids, and clicking a line lights its words.

Short of the bar:
- **The trail slider does not replay.** `applyStep` only highlights words and prints the step. 3.4 E,
  4.2 and the bar's label ("Drag to replay how this formalisation was made") promise that "at step k
  the room shows what existed after step k". Nothing in the room changes state.
- **The machine's own judgements are explained in its language, not the person's.** Cards read
  `Why "every x:Student" (every → some)`, `Why "=" (= → always true)`, `"every x:G" is idle: no scene
  needs it up to 4 G`. A piece card shows only the reading's answers (`A:no B:no`), not the mutant's
  answer, so the card does not show what the piece rules out. Trail titles like "Reading Sq: 9 of 16
  pieces have a reason; 7 idle" do not say *which* words are idle or what that means for the sentence.
- **Why this scene was chosen is not shown to the person.** The split counts are logged as one line
  ("splits the 2 live options A / B"). There is no "these two readings answer it differently, so your
  answer decides between them" with the readings' glosses. "Splits the options A / B" uses ids the
  person never chose.
- The person's own steps (verdicts, challenges, stars) are not in the trail (see A6). So the trail is
  the machine's story, not the formalisation's.
- "Why not mine?" requires typing core-language formulas. That is a step a non-expert cannot take, and
  it is the only way offered to supply a missing reading.
- For the rent clause, the scope tree (screenshot) is a tangle: overlapping "addedadded" labels, 20+
  boxes, threads crossing everything. The spine principle (D1) is meant to make structure legible. Here
  it hides it.

## C. "Every statement, every route": **weak**

Good: 14 examples across 8 domains, and **20 held-out sentences formalised by fresh proposers from
`prompts/formalise.md` alone, all of which compile and run** (s01–s20; 18 ms to 19 s each). This is the
strongest breadth evidence in the build. Every route is considered and logged, and skips carry reasons.

Short of the bar:
- 9 views are promised (3.4 A table); `draw.js` has 3 drawings (dots and arrows, known facts,
  outcomes/versions rows). Timeline, tickets, scale, valuation and branches fall back to dots. In
  "Tom is tall" the "scale" is a dot labelled "the cut-off", with overlapping labels "the cut-offband 2".
  "It will probably rain" lists ten tickets as text, with no row of tickets.
- No example (and no test) exercises epistemic, imperative, question, performative or metaphor routes,
  or indexicals as constants. The route records for these are cue lists and prose idioms only. Since
  "universal" is the claim, each route needs at least one worked, tested example, or an honest "listed,
  not built" in the room and the docs.
- Maths stand-ins are free structures (any binary operation), not "numbers below N with partial + and
  *". The artefact check that makes stand-ins honest is missing (A4).
- Limits are partly honest: bounds are printed on every "none", and the trusted base is stated. But
  limits that are not built are written as built (A4).

## D. Product quality for a person: **weak**

- **Home**: the vertical sentence on each pane's edge overlaps the miniature, the dots and the route
  labels on 8 of 15 panes (e.g. "If I had left earlier…", "A group in which…", "Tenants may keep
  pets…"). The coverage line reads a value cached in localStorage, so it shows empty until a claim has
  been opened. That breaks "computed, never stored" (D8 in file 2).
- **Room**: the fixed "Trail" bar sits over the second row of scene cards at this viewport and hides
  them in every room I opened.
- **Questions for a non-expert**:
  - The rent clause asks "Do these preferences between outcomes fit the rule?" over rows labelled
    "preferred to none". No tenant thinks about preference orders. 3.4 A and 4.2 promised outcome
    questions "Is this outcome allowed? Is it required? Is it owed now?" with Allowed / Required /
    Owed buttons. `VIEWS.outcomes.answers` has them, but the UI never uses them and shows Counts /
    Doesn't count / True but misleading.
  - A 1-element group with "E·e = e" is offered as the next question for the theorem (what can a person
    learn from it?).
  - smoking-cancer asks about "Ann smokes and gets cancer" with no non-smoker present, where "raises"
    is false only because there is nobody to compare. The honest answer is "Can't tell", and the
    machine treats this scene as a split.
- **Text quality**: "Tom is in height the cut-off", "E·e = e" (capitalised variable), "You: doesnt",
  "Pingu … is not a penguin", "Actual is closer to what happened than V1".
- **Stable places (D5) violated inside scenes**: element order changes between scenes of one claim
  ("Tom, Ann" / "Ann, Tom"; truth values "true, neither, false" / "true, false, neither" / "neither,
  false, true"; numbers "1, 0" / "0, 1"). Pattern recognition across scenes, the point of the DAW
  analysis, needs fixed positions.
- **Speed**: group-own-inverse takes 10 s and s12 ("Reports are due before Friday.") takes 19 s.
  Tenants-rent takes 1.9 s. During that time the whole room shows "Running worlds…".
- Jargon in the default view: readings labelled by route ("classical", "classical") with the same
  label twice; "Splits the options Q / P"; `every u,v:Outcome t:Tenant m:Month`.

## E. Justification and completeness of M1–M5: **weak**

Nothing I found was added without a reason. "True but misleading", soft elimination and the missing-
reading flag each cite an obstacle. But items promised for M1–M5 are missing or broken:
- M1: Lean checks the export in CI. **Broken since M4.**
- M2 acceptance: "a seeded single-reading error is caught through questions alone". No test.
  The room's layers (hideable per person, disagreement marked), undo and bin, fates of pieces, and the
  trail replay are listed in 4.2. None are built (only a "Judging as" field that tags verdicts).
- M4: the calendar form (`dayOf`, `first(d, m)`) is reduced to `first(m)`, which is acceptable. The
  outcome questions (allowed / required / owed) are not built (D).
- M5: artefact checks, Mathlib in CI, rationals proof, junk lint, three-valued engine,
  delete-a-route test. **Not built** (A4).
- The design doc still describes these as built or as M5 deliverables. There is no "as built" section
  for M5 saying what was cut.

## F. Novelty, judged against LLMs as an innovation: **weak**

**How LLMs are used in this build (as asked).** Only as the *proposer*. A model fills `ufm/1` from
`prompts/formalise.md`, with the compiler as a tool (`app/propose.js`), and this works only inside a
claude.ai artifact (`window.claude`). In the repository, "Formalise" says it is unavailable. The 14
examples were hand-authored by the builders, and the 20 held-out claims were written by fresh model
instances offline. No model is used to judge, render scenes or check: by design, scenes come from
templates and judgement comes from the person and the solver. That is a sound division of labour. It
also means the build adds nothing to what models *can do*. It is a verification and clarification
layer around them.

**What is genuinely new here, compared honestly:**
- *Model finding for intent* (Alloy, Kodkod, Nitpick, Sterling, Aluminum/Amalgam). Those serve
  specification experts on formulas they wrote. New here: the scenes are worded in the *sentence's own
  words* through checked role templates, and they are offered to someone who never reads the formula.
  This is incremental: Blackburn and Bos ran NL meaning through model builders 20 years ago, and
  Logical English / L4 test rules on scenarios.
- *Distinguishing inputs over LLM proposals* (Jha et al. 2010; TiCoder 2022; nl2spec 2023; clarifying
  questions in semantic parsing). The same loop moved from code and LTL to many logics. Incremental.
- *One "what follows" relation across logics*, so a default, a counting and a universal reading of the
  same sentence are split by the same search (Birds fly). This is the most original technical piece,
  and it is real for classical, counting, default and deontic preference readings. It is not
  demonstrated for epistemic, modal-branches, temporal or three-valued routes.
- *Vacuity / mutation as explanation with minimal pairs* (Beer et al.; Kupferman–Vardi; Amalgam). A
  known idea, newly aimed at non-experts. Its operators are narrow (A7), and it produces false idles
  under the cap (A3).
- *Checked reasons in a trail* (stated claims that the machine tests and flags). I know of no direct
  precedent in autoformalisation tools. Small, genuinely new and useful.

**Size of the step.** LLMs were a change in *capability*: one general mechanism that does a very wide
class of tasks without task-specific engineering, and that improves with scale and data. This
prototype is a well-engineered *integration* of known techniques (bounded model finding, distinguishing
examples, circumscription, vacuity, DRUP), with hand-built routes and views, evaluated on 34
sentences. It has no learning, no scaling behaviour, no measured result, and its universality rests on
a route catalogue where several entries are only prose. Its novelty level is **not** as good as or
better than that of LLMs as an innovation. It is roughly that of a strong systems paper that combines
prior art, and even that claim is unproven until 4.8's evaluation runs.

**What would have to change to approach that level** (concrete and buildable; each one turns the
machine from a tool around an LLM into a mechanism that gets better on its own):
1. **Verdicts as training signal: a meaning flywheel.** Every verdict is already a record (sentence,
   reading, scene, answer). Use them, plus the solver as a free label source (which reading says yes to
   which scene), to train or prompt-tune the proposer on *distinguishing-scene agreement*, as a reward
   model is trained from preferences. Measure on the 227 "Beyond Compilation" statements: faithfulness
   of the proposer before and after N rounds. A curve that rises with judged scenes is the LLM-style
   result (capability that scales with data). Nothing else in the plan produces one.
2. **A surrogate speaker with escalation.** Have a model answer each scene with a calibrated
   confidence, and ask the human only where the surrogate is unsure or where two surrogates disagree.
   Report human questions per sentence against `ceil(log2 N)` and against the full-human baseline. This
   is active learning with a model as a cheap oracle, and it is the step that makes "formalise every
   statement" economically real.
3. **Catch real unfaithful theorems at scale.** Run the room on Lean statements known to compile but to
   be wrong (the audited 23.8 points in file 2's evidence; ProofNet / miniF2F misformalisation lists).
   Report the catch rate against an LLM judge given the formula and the informal statement. A measured
   win on real mis-statements that compile is the result the field lacks. M6's 40 seeded errors on 20
   sentences are too small and too synthetic to establish it.
4. **Document scale with shared concepts.** Formalise a full 50-clause lease or one statute section
   with one vocabulary. Find all cross-clause conflicts and their smallest scenes, and measure total
   questions against the per-sentence sum (file 2 test 8). Conflicts between clauses found by scenes
   that a tenant can judge would be a product capability no legal DSL offers today.
5. **Disagreement between two people as the output.** Two judges answer independently, and the machine
   returns the *smallest* scene on which their verdict layers differ, with the readings each implies.
   This is "negotiate a contract by scenes". The data model already has `layer`. Build the computation
   and the view.
6. **Beyond small scope for maths.** Add parametric scenes: a pattern over n checked by Lean or SMT,
   and the doubling/artefact test that is promised. Then the maths route says something that holds for
   every size rather than "up to 6", and idle findings on theorems become correct.
7. **Learn which scenes people judge reliably.** Ship study mode, record per-scene agreement, and
   choose splits by expected *human accuracy* × information gain, not information gain alone. That is
   a measurable, new optimisation target for clarification questions.

Until at least (1) or (3) is built and measured, the honest novelty claim is "an integrated,
lay-judgeable verification loop around LLM proposers". That is valuable, and it is not a step on the
scale of LLMs.

---

## Required changes (most important first)

1. **Make Lean CI green and keep it green.**
   - Fix the `Decidable ¬readingX wN` failure for claims with defined predicates (TenantsRent). For
     example, emit `instance : Decidable (readingA M)` via `inferInstanceAs` over the unfolded body, or
     export definitions as `def` with explicit `Decidable` instances, or use the "fallback" in 4.7 and
     emit each world's concrete predicates directly.
   - Add a local test that fails when Lean would. At minimum, run `lean` in the test job when it is
     available, and make the examples test assert per-world theorems, not `/theorem/`.
   - Until CI is green, every UI string saying "in CI, by Lean" must be conditional on a recorded CI
     result (e.g. a `lean-status.json` written by CI and read by the app).
2. **Remove every overclaim, or build the thing.**
   - The "proved in Lean" chip should say "proof written, checked in CI ✓/✗" from that status.
   - Delete "artefacts of the cut-off marked" and `engine: 'three values'` from `routes.js`, or build them.
   - Write the delete-a-route test, or remove "(tested)".
   - Remove `bench` from the CLI usage until M6, and add the README.
   - Add a "4.12 As built at M5" section to the design listing what was cut from M1–M5 and why.
3. **Fix false idle findings.**
   - Search pieces up to the same bound as their reading, or else report the piece as "not settled up to
     4 (reading searched to 6)" in neutral colour, never as idle.
   - Add the group example's promised misreading ("every group is abelian") and show that it splits
     only at size 6.
   - For valid readings (theorems), replace mutation-idle with *hypothesis necessity*: drop each
     hypothesis and check whether the theorem still holds.
4. **Fix `nextQuestion` to use the live leading reading, not the claim's star.** Add a test: after the
   split verdict on every-student, the next question is about B, or there is none.
5. **Persist the person's steps.** Verdicts, stars, challenges and accepted or rejected context should
   be trail steps stored in the claim (and shown in History) with who and when. "Why not mine?" must
   survive a rerun.
6. **Ask non-experts questions they can answer, in the outcomes view first.**
   - Implement the promised Allowed / Required / Owed-now questions over single outcomes, and stop
     asking people to judge "preferences".
   - Never offer a scene whose split exists only because a comparison class is empty (smoking with no
     non-smoker, an empty group lifting a piano). Add the junk / degenerate-scene lint, with a minimum
     population for comparative readings.
   - Never offer a 1-element structure as the next question for a theorem.
7. **Build the missing views or say they are missing.** Draw the scale (things on an axis, threshold
   marked), tickets (a row of tickets), timeline and valuation views. Until then, mark these routes as
   "view not built" in the room.
8. **Broaden piece analysis.** Add mutants for `no`, the counting quantifiers (threshold ±1), `->`
   (→ `<->`, → `&`), `<`↔`<=`, and argument swap only if it is kept apart from the evaluation's seeded
   errors. Any piece not analysed must be listed as such.
9. **Make the trail slider replay.** At step k, show only readings, choice points, context and scenes
   that exist after step k, with morphing transitions, as promised. Otherwise relabel it "highlight
   step".
10. **Fix the visual defects.**
    - Home: stop the vertical edge text overlapping the pane content.
    - Room: the trail bar must not cover scene cards (reserve its height, or dock it).
    - Rent: collapse the scope tree (fold "added" scaffolding into one box per definition, e.g.
      `onTime(u,t,m)`), with no overlapping labels.
    - Stable element order across all scenes of a claim (sort by sort index, constants first).
    - Fix the template grammar ("Tom is in height the cut-off", "E·e", "You: doesnt").
11. **Explain judgements in the person's words.** Piece cards: "Without '{word}', the sentence would
    also allow this scene", showing both the reading's and the mutant's answers. Questions: "Reading
    'a book each' says yes, reading 'one book for all' says no, so your answer decides", using glosses,
    not ids.
12. **Speed.** Bring the 10 s and 19 s rooms under ~2 s to first question. Run the question's scene
    first and stream the rest (pieces, context) into the room as they finish. Make the group and s12
    rooms a test with a time budget.
13. **Rationals example**: add the "two different numbers" context item that 4.5 itself requires, so
    the room shows "no world up to n: inconsistent or needs an infinite domain", and add the Lean proof
    promised in M5 (core Lean is enough for density over an abstract dense order, as a hypothesis-level
    statement).
14. **Novelty: plan and start at least one of F(1) or F(3) as part of M6**, with a pre-registered
    measurement in 4.8. M6 as currently planned (proposer UI, study mode, 60-item benchmark) cannot by
    itself raise the novelty grade.

## Optional suggestions

- Show the residual (`report.residual`) as a visible object in the room: surviving readings with
  weights, open choice points, bound searched. Today it is only a chip.
- Let "Why not mine?" accept an edited *gloss* or a picked option per span, with the proposer turning
  it into a formula, so non-experts can supply a missing reading.
- Cache runs per claim and verdict set in the worker, so a verdict reruns only what it changes.
- Add the favicon (the only 404 on every page).
- In the Checks panel, list per reading which "none" results were certified, with clause and variable
  counts, so the certificate claim is inspectable.
