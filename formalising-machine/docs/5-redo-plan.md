# 5. Redo plan after the M1–M5 referee report (version 4)

Every version of this plan goes to a fresh referee who is given only the files. Each report is saved
verbatim in `docs/referee/`:

- `m1-m5-round1.md`: the build, 14 changes.
- `redo-plan-round1.md`, `redo-plan-round2.md` and `redo-plan-round3.md`: plan versions 1–3.

This is version 4. It answers the 14 changes in round 3; section 5.14 maps each one. The design parts
that round 3 accepted are kept and tightened, not reopened.

## 5.1 The idea, its limits, and the claim ladder

**The idea.** In formalisation the scarce resource is judgement of meaning. Today that judgement needs
an expert who can read the formula. The machine moves judgement to **scenes**: when two candidate
formalisations disagree, a solver searches for a concrete situation in which they give different
answers. Anyone can judge whether that situation "counts". Each verdict is an executable test, so it
can be re-run against later formulas in the same vocabulary, or in a vocabulary that a recorded concept
match connects to it.

**Limits, stated here so that no claim rests on them:**

- **Bounds.** A scene exists only if the two readings differ on some structure the solver can reach.
  - The finite engine reaches structures up to a bound.
  - The arithmetic backend (5.3) reaches integer and rational arithmetic and some unbounded domains
    through z3.
  - Readings that differ only beyond both reaches get no scene. The room says so ("no difference found
    up to n, and none in arithmetic").
- **Cost.** Finding a scene is NP-hard in general. Search time is measured and published (5.11,
  row 12), and a search that runs out of time is reported as such.
- **Vocabulary.** A verdict transfers to another claim only through a concept the claim uses, and the
  match is a fallible proposer step (5.2).

**The claim ladder, fixed now.** Hypotheses H1–H5 are defined in 5.7.

| Claim | Requires |
|---|---|
| **As good as or better than LLMs as an innovation** | **Qualitative bar.** A weak judge using the machine reaches *expert-level* faithfulness on perturbed, held-out, human-keyed items where the frontier proposer alone does not. It closes at least half of the proposer's remaining error, at a cost in expert time at least 10× lower, in at least 3 domains with external keys (H1-Q). And the machine's own judgement-compute curve dominates the compute-matched LLM frontier (H2). If the weak judge is only Haiku, the claim says "weak model judges". "Non-experts" needs the lay arm (H1-L). |
| A new and better way to supervise formalisation | H1 (scene supervision beats formula supervision, at least 8 points) and H2. |
| Judged meaning accumulates into a reusable asset | H3 (a verdict-trained reranker improves with records and fails under placebo) or H4 (reuse with no measured harm). |
| A traceable formalisation room | None of the above holds. |

## 5.2 Concepts: the unit of transfer

These parts were accepted in round 3: the shared definitions with senses (`ufm/2`, `library/<scope>.json`,
`uses`), closure signatures, conditional provenance with suspension, the missing-sense flag, scope,
versions and the impact preview. Round 3 asked for corrections, made here:

- **Cost.** Evaluating a sense on a test world costs `fn: O(n^q)` (n the world size, q the quantifier
  depth). A sense that uses defaults costs one minimisation per test, which is a solver call. The
  published times (5.11) include both.
- **Slip or sense shift, by likelihood ratio.** For a concept in one scope, compare two models:
  - M1: one sense, with each verdict wrong independently at rate ε (the layer's measured rate).
  - M2: two senses, with the best split of the claims between them. Its prior odds are 1:20 against.

  A split is proposed only when the posterior odds favour M2 by more than 10. One conflicting verdict
  first triggers a re-ask with a fresh scene that tests the same distinction. A test covers the
  silent-shift case and the slip case: 2 slips among 20 verdicts at ε = 0.1 must *not* split.
- **Ties before the cap.** Before combinations of senses are built, the machine asks concept-local
  questions about the concept with the highest entropy. It stops when at most 16 combinations have
  weight of at least 1% of the leader's, or when no concept-local question can reduce the count.
  Only then does the cap apply. Pruned combinations are listed and flagged "pruned without a question".

## 5.3 Coverage: an arithmetic and unbounded backend

`z3-solver` 5.5.0 (the npm WASM build) installs and runs here. A test run on 2026-12-10 solved an
integer system and returned a model. It becomes the second engine behind one interface,
`findScene(readingA, readingB, context)`:

- **Finite engine:** sorts without arithmetic, as now, with DRUP certificates.
- **Arithmetic engine:** sorts typed `Int` or `Rat`, and functions such as `+`, `*` by constants, `<`
  and thresholds. It returns a model as a scene. Amounts are shown on the scale view. Quantifiers over
  unbounded sorts are tried with z3's model-based instantiation, and "unknown" is reported as unknown,
  never as "no difference".
- **Certificates.** z3 answers "unsat" without a proof the machine can check. These answers are marked
  "found by z3, not certified" in the Checks panel. Where the claim is core-Lean expressible over `Nat`
  or `Int`, CI re-checks it with `decide` or `omega`. `lean-status.json` (row 1) records which.
- **What this opens:** SARA's amounts, miniF2F statements with concrete numbers, and the rationals'
  density as an actual statement about `Rat`.
- **The artefact check** stays for the finite engine. Every finite answer is recomputed at n+1 and at
  2n (doubling), and an answer that changes at either size is an artefact. A test checks a known case:
  "there are at most 3 things" gives one answer at n = 3 and the other at n = 4 and n = 6.

## 5.4 Deontic questions, grounded in the engine

Readings constrain `better` but do not determine it. So, in every outcome scene, `better` is
**the least strict order containing the pairs that the reading forces** on that scene's outcomes. That
is the transitive closure of the forced pairs. The engine computes it directly (forced pairs, then
closure) and checks that it is irreflexive. If it is not, the reading is inconsistent on that scene, and
the room says so.

Write `fn: Best(S)` for the outcomes in S that no outcome in S beats under this least order.

- **Allowed(o):** o is in Best(all outcomes).
- **Required(φ):** every outcome in Best(all outcomes) satisfies φ.
- **Conditional, written O(φ | ψ):** every outcome in Best(the outcomes satisfying ψ) satisfies φ.

**Binding.** Each deontic question is about one named tenant and one named month in the scene ("Ana,
March"). φ and ψ are evaluated at that tenant and month only.

**Test.** In every scene the room offers for the rent example's survives-or-lapses choice point,
O(pays Ana March | ¬onTime Ana March) is true on reading A and false on reading C.

## 5.5 Traceability, including the study's own judgements

The parts accepted in round 3 stay as they are:

- the concept page;
- matches as challengeable steps;
- the retrieval set with scores;
- repair rounds as steps;
- surrogate reasons and error rates;
- replay that equals a rebuild;
- glosses everywhere.

Round 3's three gaps are fixed:

- **Repeated attribution.** For each choice point, the machine proposes k = 5 times with all retrieved
  records and 5 times without each group. It reports frequencies: "'on or before' in 5/5 with your
  verdicts on 'by', 1/5 without". When the two 95% intervals overlap, it reports "not attributable".
- **Alternative splits.** The question card can open the 3 best candidate scenes, with their expected
  information gain and size. That shows why this question was chosen over the others.
- **The study's judgements are records.** Every vocabulary match to a gold signature, every reading
  matched to an AmbiEnt disambiguation, every exclusion (and its reason), and every accepted F3
  translation is written to `eval/judgements/` as a JSON record. The study report links each number to
  the records behind it.

## 5.6 Verdict data at scale (the flywheel)

For each training item:

1. A toolless proposer writes readings from the informal text alone.
2. The engines find distinguishing scenes.
3. A judge answers them.
4. Each verdict becomes a record (text, scene, readings, verdict, judge, layer).

**Judge layers**, always kept separate:

- **Haiku 5.5:** the weak model.
- **Surrogate pair:** Opus and Haiku agreeing.
- **Oracle:** the external gold, used only in the oracle arm.
- **People:** in the pilot.

**Records per item are capped at 8**, so that scaling counts distinct items, not repeated questions
about the same item.

## 5.7 Hypotheses and the studies

**H1: scene supervision beats formula supervision for weak judges.**

- **Arms:**
  - "scenes": the judge answers the room's questions;
  - "formulas": the judge reads the candidate formulas with their glosses and picks one;
  - "alone": the proposer's top reading.
- **Budget.** Each item gets the same judge time: 3 minutes for people, and a matched token budget for
  Haiku. The other cost measure is reported too.
- **H1-Q** is the qualitative version, with its bar in 5.1. "Expert-level" means agreement with the
  gold at or above the agreement of a second, independent expert with that gold (see H1-L).

**H1-L, the lay arm.**

- **Design.** Within-subject crossover. Each person does both conditions on different items. Item sets
  and condition order are counterbalanced and randomised by a fixed seed.
- **People.** n is set by a power analysis on the Haiku arm's variance, with at least 12 lay people. E
  is excluded from the lay arms, because E knows the hypotheses.
- **The second expert** for "expert-level" is a person E is asked to find. If none is found, H1-Q's
  human version is "not established".
- **If the lay arm cannot run,** H1-L and every claim that names non-experts are "not established".

**H2: the machine's own scaling axis (judgement compute).**

- For each held-out item, plot faithfulness against the number of judged scenes (1, 2, 4, 8, 16) and
  against cost (judge tokens, or judge minutes for people).
- **Compute-matched baselines** at each budget:
  - best-of-n with self-verification by the proposer;
  - an LLM judge choosing among n candidates;
  - two-model debate judged by Haiku.
- **Bar.** The machine's curve is above every baseline at 3 or more budget points, with 95% intervals
  that do not overlap, in at least 3 domains. Holm correction is applied across domains.
- No library is involved, so H2 is attributable to the scene mechanism itself.

**H3: verdicts as a reward model.**

- Records train a scene-verdict predictor: few-shot Haiku over retrieved records, or a small local model
  if a model host is allowed. The predictor reranks proposer samples by the predicted verdicts on their
  distinguishing scenes.
- **x-axis:** distinct training items (10, 30, 100, 300, 1000, as many as the pool allows).
- **Arms:**
  - real verdicts;
  - shuffled verdicts (placebo);
  - oracle verdicts (the ceiling);
  - (b) the same records, the same retriever and the same 40-record budget, given to the proposer as
    plain text with no reranker.
- **Bar.** The slope per decade is at least 3 points, with its interval above 0. The placebo slope's
  interval includes 0. Real beats (b) by at least 5 points at the largest size.
- **Scoring is concept-disjoint**, and is renamed honestly: H3 tests *verdict records as training data
  for a reranker*, not the library.

**H4: the library (reuse) is safe.**

- **Setting:** items whose concepts *are* in the library (reuse, scored separately), where the library's
  tests and repair fire.
- **Bar.** Faithfulness is non-inferior within the 95% interval while questions fall. Wrong transfer
  has a Clopper–Pearson upper bound of at most 5% over at least 150 transfers.
- No novelty is claimed from H4.

**H5: compiled-but-wrong statements (F3).**

- **Sets.** Real wrong–correct pairs, taken from the version histories of public benchmarks:
  - statements changed between miniF2F releases;
  - statements changed between FOLIO's original and revised releases;
  - FOLIO's published gold-error audits;
  - ProofNet statements that were later corrected, if a corrected release exists.

  The sets are mixed 1:1 with matched correct statements.
- **Task.** Each item is a formula plus its informal text: is the formula faithful?
- **The room:** it proposes from the informal text alone and never sees the other version. It flags
  "not faithful" if the formula is not equivalent, within reach, to the reading its questions select.
  The questions are answered by the gold (the correct version, evaluated on the scene) in the primary
  analysis, and by Haiku in the secondary one.
- **The LLM judge:** Opus 5.5, given the same informal text and formula.
- **Primary measure:** balanced accuracy (the mean of sensitivity and specificity). Both are reported.
  McNemar's test is run on paired items.
- **Translation into `ufm`:**
  - FOLIO's FOL goes through a deterministic compiler, `eval/fol2ufm.mjs`.
  - Lean statements go through a toolless translator, whose output is checked for equivalence with
    z3 against the original. The original's arithmetic and finite parts are compiled to SMT by a small
    deterministic Lean-term printer for the core fragment.
  - Statements that need Mathlib structures beyond arithmetic (topology, analysis) are excluded and
    counted.

**Domains and keys** (hosts requested from E on 2026-12-10). The counts are approximate, from the
papers, and are recounted on download.

| Domain | Key | Approx. size | Usable for |
|---|---|---|---|
| Law | SARA: 9 sections, expert Prolog, about 376 cases with a train/test split | With z3, amounts are in reach. The cases not expressible are counted. | H1, H2, H3, H4 |
| Everyday logic | FOLIO: about 487 premise sets with gold FOL, about 1,430 conclusions | Nearly all, by `fol2ufm` | H1, H2, H3, H5 |
| Ambiguity | AmbiEnt: about 1,645 sentences with disambiguations | All, for coverage of readings | H1 (coverage of readings), H2 |
| Maths | miniF2F: 488 statements | The arithmetic and number-theory share, estimated at about half, reachable by z3 | H1, H2, H5 |

If fewer than 3 domains have usable keys, the "at least 3 domains" bars cannot be met, and every claim
that needs them is "not established". Bars are never lowered to the number of domains that happen to
be available.

**Vocabulary matching for scoring.** Both conditions are run and reported:

- (i) **Signature given:** the proposer gets the gold predicate names and types.
- (ii) **Signature free:** a deterministic search over bijections between proposer and gold predicates
  (types must agree, argument permutations included) picks the one that maximises bounded equivalence.
  The match is a record in `eval/judgements/`.

**AmbiEnt scoring without a model judge.** Each written disambiguation is an unambiguous sentence. A
separate toolless proposer formalises it alone, and the engines check whether some reading of the room
is equivalent to it. This is labelled "model-formalised, engine-checked".

**Contamination.**

- Nonce rewrites: defined terms and entities are renamed, and thresholds and dates are shifted.
- Perturbed SARA gold is relabelled by SARA's own rules, through `eval/datalog.mjs` (stratified
  negation, plus z3 for amounts). That evaluator is first tested against SARA's published answers.
- A ceiling pilot runs arm "alone" on 20 dev items per domain. Bars apply to the perturbed sets.

**Pre-registration and freezing** (`eval/preregistration.md`):

- **Before the ceiling pilot:**
  - Data is split into dev and test by SARA's split, or by a seeded split.
  - SHA-256 hashes of the test files are committed.
- **Frozen on dev, before any test item runs:**
  - prompts;
  - judge prompts;
  - retrieval settings;
  - the scene renderer.
- **Who reads test gold.** The orchestrating session never opens test gold. A scorer script reads it,
  and its output is the only thing the session sees.
- **Multiplicity.** Holm correction over the named comparisons: H1 per domain; H2 per domain; H3's two
  decisive contrasts.
- **Underpowered results.** If the power analysis needs more items than exist, that hypothesis is
  "exploratory" and supports no claim.
- **Budget.** At most 8,000 model calls. If the budget runs out, the results so far are exploratory.
- **Repeats.** Every arm runs 3 times, and the spread is reported.

**Leakage.**

- Proposers, judges and translators run as a custom agent with no tools.
- Each gold file holds a canary string. Any transcript that contains it is voided.
- Gold lives outside the directory the run reads from.

**The pilot.** E has been asked for people and a date, and both are entered here when known.

- **The H1-L crossover** comes first.
- **It also measures:**
  - the "Can't tell" rate;
  - the slip rate, from repeated scenes;
  - cross-clause sense stability, from paired concept-local questions;
  - verdict time.

## 5.8 Harness

- **Runner.** `eval/harness.mjs` writes one prompt file per call and a manifest. This session runs the
  toolless agents in batches of about 20 and stores (prompt, answer, model, hash) in
  `eval/transcripts/`. The scorer is offline.
- **Models.** Proposer: Opus 5.5. Weak judge: Haiku 5.5. LLM judge and debate: Opus 5.5 and
  Haiku 5.5.

## 5.9 Order of work, with the referee at each milestone

1. **Correctness.** Rows 1–4 and 13, and the carried-over items. Then the referee.
2. **The person's experience.** Rows 5–12. Then the referee.
3. **New pieces.** The z3 backend, the deontic least order, the concept library, the harness, the
   toolless agents, `fol2ufm` and `datalog.mjs`. Then the referee.
4. **Pre-registration.** The ceiling pilot (dev only), then freezing. Then the referee on the
   pre-registration.
5. **The studies,** in this order: H2 (cheap, and it decides the top claim), then H1, H5, H3 and H4.
   Then the referee on everything.
6. **The PR and the live app.**

## 5.10 Risks

- **Data stays blocked.** Steps 1–3 do not need it.
- **z3 is too slow in the browser.** The arithmetic engine runs in a Web Worker with a time budget, and
  "unknown" is reported as unknown.
- **H2 fails.** The top claim is not made, as the ladder says.

## 5.11 The 14 build changes, with acceptance tests

| # | Change | Acceptance test | Status |
|---|---|---|---|
| 1 | CI writes `lean-status.json` (per file, per theorem, toolchain, commit). The app's Lean strings (`app.js:155`, `:513`, `:517`, `:530`) read it, and say "not yet checked" otherwise. The eval claims are added to the Lean job. | A test fails if any Lean string in `app/` does not read the status file. One theorem per reading per world. CI is green with the eval claims. | **To do.** Done so far: CI green on `3eaa44b` with Lean pinned to v4.36.0. Finite mode uses Bool vocabulary, and defined predicates are `Prop` abbrevs decided through `decExistsFin`/`decForallFin`. |
| 2 | Overclaims. The artefact check is kept with doubling (5.3). The Kleene engine and Mathlib-in-CI are dropped and stated. The degenerate lint. Every route has a tested example or `built: false`, shown in the room. `bench` is removed. The delete-a-route test. The README and 4.12 written from the code. | Route coverage, delete-a-route and every CLI command run, each as a test. | To do |
| 3 | Pieces searched to the bound. Unsettled pieces shown as neutral. Hypothesis necessity for theorems. The abelian misreading. | No idle piece below the bound. The S3 split comes first. | To do |
| 4 | `nextQuestion` follows the leader. | The every-student test. | To do |
| 5 | Persistent steps of every kind, with undo into a bin. | Save, load, rerun and undo tests. | To do |
| 6 | Deontic questions as in 5.4. The degenerate lint. | The conditional split on every offered scene. The students-piano and smoking-cancer lint. | To do |
| 7 | Views: scale, tickets, timeline, valuation and branches. Every other route shows "view not built". | A Playwright render test per view, **run in CI** (Chromium installed in the workflow). | To do |
| 8 | Mutants: `no`, ±1, `<->`, `&`, `<`/`<=`. | A test per family. | To do |
| 9 | Real replay. | Replay equals a rebuild at every k, on two examples. | To do |
| 10 | Visual fixes. | Stable order, the overlap check at 1280×800 and 390×844, and scope-tree folding, all as Playwright tests in CI. Grammar fixtures. | To do |
| 11 | Glosses in every card. | No core symbols in any card. | To do |
| 12 | Speed. Measured 2026-12-10, before the fixes (seconds per full run): s12 19.4; group-own-inverse 11.2; tenants-rent 2.0; s06 1.1; every other room under 1. | First question in under 2 s on every example and eval claim. **Bounded exception:** at most two rooms may exceed 2 s, each under 5 s, with the cause stated. | To do |
| 13 | Rationals as a statement about `Rat` through z3, plus the core theorem about orders with a midpoint. | A text test, the z3 answer test and CI. | To do |
| 14 | Novelty: 5.1–5.8. | The pre-registered results, whatever they are. | To do |

**Carried over from round 1, each with a test:**

- the impossible pets split;
- the M2 seeded-error test;
- Home coverage computed;
- the Checks certificate listing.

## 5.12 What changed from version 3

- 5.1: the limits are stated, and the ladder has a qualitative top bar.
- 5.2: the cost, the likelihood-ratio rule, and ties broken before the cap.
- 5.3: new, the z3 backend and doubling.
- 5.4: the least order and the binding.
- 5.5: repeated attribution, alternative splits and the study's judgement records.
- 5.7: H2 is the judgement-compute curve, H3 is the reward model, H4 is the honest library, and H5 is
  balanced accuracy on real version pairs. It also adds the lay crossover, vocabulary matching,
  pre-registration rules and item counts.
- 5.11: row 1 is corrected, and rows 7, 10 and 12 are tightened.

## 5.13 Not changed

The core engine, the room, the trail and the Lean export, which earlier rounds accepted.

## 5.14 Map of the round-3 required changes

| # | Required change | Where |
|---|---|---|
| 1 | Row 1 corrected | 5.11, row 1 (marked to do; CI green on `3eaa44b`; eval claims added) |
| 2 | Overstatements removed | 5.1, limits |
| 3 | Deontic questions grounded | 5.4 |
| 4 | Cost, likelihood ratio, ties | 5.2 |
| 5 | Vocabulary matching, AmbiEnt without a model judge | 5.7 |
| 6 | H2/H3 measure the machine | 5.7: H2 is judgement compute; H3 is renamed, with the same retriever and budget, distinct items, a cap of 8 and an oracle arm |
| 7 | The lay arm designed | 5.7, H1-L |
| 8 | F3 fixed | 5.7, H5 |
| 9 | Pre-registration rules | 5.7, pre-registration and freezing |
| 10 | The H4 expert | 5.7, H1-Q and H1-L (second expert, E excluded) |
| 11 | The ladder recalibrated | 5.1 |
| 12 | Item counts | 5.7, domains table |
| 13 | The row 12 exit bounded, Playwright in CI | 5.11, rows 7, 10 and 12 |
| 14 | Repeated attribution, scoring records | 5.5 |
