# 5. Redo plan after the M1–M5 referee report (version 5)

A fresh referee, given only the files, reviews every version of this plan. Each report is kept
verbatim in `docs/referee/`:

- `m1-m5-round1.md`: the build, 14 changes.
- `redo-plan-round1.md` to `redo-plan-round4.md`: the reviews of plan versions 1 to 4.

This is version 5. It answers round 4's 14 changes and adopts its better ideas 1 to 5. Section 5.15
maps each change to its answer. Parts accepted in earlier rounds are kept and only tightened.

## 5.1 The idea, its limits, its ceiling, and the claim ladder

**The idea.** Formalisation is short of one thing: people who can judge meaning. Today that takes an
expert who can read the formula. The machine moves judgement to **scenes**. When candidate
formalisations disagree, a solver searches for a concrete situation where their answers differ. Anyone
can judge whether that situation counts. Each verdict is an executable test of meaning. When a verdict
eliminates every candidate, the scenes that did it go back to the proposer as counterexamples, and the
proposer must produce a reading consistent with all verdicts so far (5.6). So the machine *selects*
among readings and also *drives the creation* of readings that the proposer did not first produce.

**Limits** (stated so that no claim rests on them):

- A scene exists only where the readings differ within reach. The finite engine reaches structures up
  to a bound. The arithmetic engine (5.3) reaches *linear* integer and real arithmetic. It also
  attempts nonlinear real arithmetic with a measured success rate.
- Search is NP-hard. Search times are published (row 12), and a search that times out says so.
- A verdict transfers between claims only through a concept match, which is a fallible proposer step.

**The ceiling, acknowledged.** Without counterexample-guided generation, the machine's best case is
the proposer's best sample (pass@N). Selection among candidates is prior art (5.2). The result that
would break this ceiling is **H6** (5.8): faithfulness above the proposer's own oracle-selected pass@N
at equal proposer tokens.

**The claim ladder.** The hypotheses are defined in 5.8.

| Claim | Requires all of |
|---|---|
| **As good as or better than LLMs as an innovation** | **H1-Q**: a weak judge with the machine reaches expert-level faithfulness where the proposer alone does not, closes at least half of the proposer's remaining error, and costs at least 10× less expert time (protocol in 5.8). **H2**: solver-found scenes beat solver-free, LLM-written scenarios and every compute-matched baseline. **H6**: the ceiling above is broken. All three must hold in each of the three domains: law, everyday language and maths. If the judge is only Haiku, the claim says "weak model judges". "Non-experts" needs H1-L. |
| A new and better way to supervise formalisation | H1 and H2. |
| Judged meaning accumulates into an asset | H3 or H4. |
| A traceable formalisation room | None of the above holds. |

## 5.2 Prior work, the difference, and the arm that isolates it

| Prior work | What it does | What differs here | Arm that isolates the difference |
|---|---|---|---|
| TiCoder (Lahiri et al. 2022; Fakhoury et al. 2024) | The user judges generated tests to pin down code intent | The domain is meaning across logics (classical, counting, default, deontic, arithmetic), not code. Scenes are solver models, not sampled tests. The judges are lay people. | H2 "solver-free" arm (an LLM writes the distinguishing scenarios); H1-L |
| ClarifyGPT; clarification QA; CLAM | Sample candidates, find where they disagree, ask a clarifying question | Questions are *models that provably separate* the candidates, found by a solver | H2 "solver-free" and "random-scene" arms |
| Jha et al. 2010 (distinguishing inputs); query by committee | Distinguishing inputs for synthesis; disagreement-driven active learning | Applied to natural-language meaning with lay judges; counterexample-guided *generation* of new readings | H6 |
| CodeT; test-time compute; best-of-n with self-verification | Spend more model compute to choose better samples | The extra compute is *judgement on solver scenes* by a weak judge, not model self-assessment | H2 compute-matched baselines, counting all tokens |
| RLHF reward models | Preferences train a reward model | Verdicts are on executable scenes, so they can be re-run against any formula in the vocabulary | H3 (placebo arm and oracle arm) |
| Scalable oversight; weak-to-strong; debate | A weak judge supervises a strong model | The weak judge judges concrete situations, not arguments or answers | H2 debate arm; H1 "formulas" arm |
| Symbolic-equivalence and consistency reranking in autoformalisation (Li et al. 2024) | Rerank candidates by agreement among themselves | Ranking uses the *judge's* verdicts, not agreement between candidates | H2 "LLM-judge" arm; H3 |
| Logic-LM, SatLM, LINC | An LLM translates and a solver reasons | Here the solver *questions the meaning*; it does not just execute a translation | H1 "alone" arm (the translation without questions) |
| SARA, Catala, L4, Logical English | Expert-written executable law | Lay-judged concept tests with shared posteriors, scopes and an impact preview | H4 (no novelty claimed) |
| DreamCoder, LILO, Stitch; "Library learning doesn't" | Libraries that are learned and reused | Concepts are judged meanings with tests; the placebo control catches non-use | H3 and H4 placebo arms |

## 5.3 Coverage: the arithmetic engine, and where it runs

- **Scope.** The backend is z3-solver 5.5.0 (npm, WASM). It is linear integer and real arithmetic
  first. `Rat` is modelled by z3's `Real`, which is sound for linear terms only (the first-order
  theories of ℚ and ℝ agree there). Claims that multiply `Rat` variables are rejected with that reason.
  Nonlinear *real* arithmetic is attempted with nlsat under a 3 s budget. Its success rate is measured
  on a random sample of 50 miniF2F statements before any maths count is published. Nonlinear integer
  arithmetic returns "unknown", and the machine shows it as unknown.
- **Where it runs.** The WASM file is 40.5 MB and needs SharedArrayBuffer, which means the page must
  be cross-origin isolated. So:
  - the CLI, CI and the evaluation harness run it in node;
  - a separate cross-origin-isolated build, served with COOP and COEP headers through a service worker
    (coi-serviceworker), runs it in a Worker;
  - the claude.ai artifact keeps the finite engine only. For arithmetic claims, the room shows
    "arithmetic engine not available in this page. Run `node cli.js run <file>`, or open the full
    build", and lists what was not checked.
- **Timing.** z3 initialisation (measured at about 150 ms in node) counts in row 12's budget wherever
  z3 is used.
- **Display.** A z3 model becomes a finite scene. Only the elements the model names are drawn. An
  `else` default is drawn as one box labelled "every other number". Amounts appear on the scale view.
  For "unknown", the room explains which part was nonlinear or unbounded, and that the search could not
  decide.
- **The artefact check** for the finite engine recomputes every answer at n+1 and at 2n. A test case:
  "at most 3 things" gives one answer at n = 3 and the other at n = 4 and n = 6.

## 5.4 Concepts (accepted parts kept), with the corrected rules

The parts accepted earlier are kept: shared definitions with senses, closure signatures, conditional
provenance, the missing-sense flag, scope, versions, the impact preview, and breaking ties before the
16-combination cap. Cost is `fn: O(n^q)` per evaluation, plus one minimisation for default senses.

**Slip or shift, marginalised.** For a concept in one scope, two models are compared:

- **M1:** one sense, and each verdict is wrong independently at rate ε.
- **M2:** two senses, with each claim assigned to either sense with probability 1/2, *summed over all
  assignments*. Per claim, the likelihood is 0.5 × L(sense 1) + 0.5 × L(sense 2). Prior odds are 1:20.

A split is proposed when the posterior odds for M2 exceed 10.

A simulation at ε = 0.1, with 2 verdicts per claim and 4,000 trials, gave these rates:

| Verdicts | False split | Shift detected (30% of claims) |
|---|---|---|
| 20 | 0.05% | 49% |
| 40 | 0% | 77% |
| 100 | 0% | 96% |

These are pre-registered as tests. The false-split rate must stay at or below 5% at n = 20, 40 and
100. The detection rates are reported.

**Display.** The room shows the odds, ε, n and which claims went to which sense.

## 5.5 Deontic questions: addressee-relative preference

The deontic route's preference is relative to an **addressee and an occasion**:
`better(u, v, t, m)` means outcome u is better than outcome v for tenant t in month m. In general it
is relative to the addressee and the occasion the norm binds. The pairs a reading forces are computed
for each (t, m) separately. For each (t, m), the order is the least strict order containing that
pair's forced pairs, that is, their transitive closure. Write `fn: Best_(t,m)(S)` for the outcomes in S
that no outcome in S beats under that order.

- **Allowed(o) for t, m:** o is in Best_(t,m)(all outcomes).
- **Required(φ) for t, m:** every outcome in Best_(t,m)(all outcomes) satisfies φ at t, m.
- **Conditional O(φ | ψ) for t, m:** every outcome in Best_(t,m)(the ψ-outcomes) satisfies φ at t, m.

Round 1's "Owed now" is replaced by O(φ | ψ), because it was descriptive, not normative. Row 6 records
this.

**Tests:**

1. A scene where Ana pays on time and Ben does not, and the reverse, does not make reading A
   inconsistent.
2. Among the ψ-outcomes the scene finder must include one where Ana never pays. With that outcome
   present, O(pays Ana March | ¬onTime Ana March) is true on A and false on C, in every scene offered
   for that choice point.

**Display.** The outcome view shows the forced pairs, the closure, and why each outcome is or is not
Best.

## 5.6 Counterexample-guided generation (breaks the ceiling)

A new reading is requested when any of these happens:

- the weight of every candidate falls below 5% of the prior;
- the missing-sense flag fires;
- the judge answers "none of these".

The proposer then gets the informal text, the scenes and their verdicts (rendered as in the room), and
the rejected readings. It must return a reading that agrees with every verdict. The engine checks
agreement exactly before the reading is admitted. This repeats for at most 3 rounds. Each admitted
reading is a step marked "generated from your verdicts on scenes 3, 5 and 6".

## 5.7 Traceability

These parts were accepted earlier and are kept:

- the concept page
- matches as steps
- retrieval sets
- repair rounds
- surrogate reasons
- replay equals rebuild
- glosses
- the 3 best alternative splits, with their expected information gain
- the study's judgements as records in `eval/judgements/`

Round 4 asked for these changes:

- **Attribution by Fisher's exact test.** For each choice point, k = 5 proposals are made with the
  retrieved group and 5 without it. A choice is attributed to the group when Fisher's two-sided exact
  test gives p below 0.05.
  - 5/5 against 0/5 gives p = 0.008: attributed.
  - 5/5 against 1/5 gives p = 0.048: attributed. This is the smallest attributable difference at k = 5.
  - 4/5 against 1/5 gives p = 0.21: "not attributable".

  A test checks all three cases.
- **New displays:** the LR odds (5.4), the deontic pairs and closure (5.5), z3 renderings and
  explanations of "unknown" (5.3).
- **Study discoverability.** Every point on the H2 curve links to the scenes and verdicts that moved
  the leading reading at that budget.

## 5.8 Hypotheses and studies

**Domains, counted as three:**

- **law:** SARA;
- **everyday language:** FOLIO and AmbiEnt together, as one domain;
- **maths:** miniF2F, the subset the engines can reach.

Science has no external key that can be fetched here. "Every statement" is therefore **untested in
science**, and the report says so. The top bar needs all three domains. If any domain lacks usable
items, the top claim is "not established". Bars are never lowered.

**Item counts.** The published sizes, to be recounted on download:

- SARA: 9 sections, about 376 cases.
- FOLIO: about 487 premise sets, about 1,430 conclusions.
- AmbiEnt: about 1,645 items.
- miniF2F: 488 statements.

These cannot be measured before download, so they are computed in **step 0 of the pre-registration**,
before any bar is fixed or any arm runs:

- the SARA cases outside linear reach;
- the number of FOLIO gold errors;
- the change pairs per source;
- the linear and nlsat-reachable share of miniF2F.

**Rule:** a hypothesis is testable in a domain only if that domain has at least the n its power
analysis requires. Otherwise it is "exploratory" there and supports no claim.

**Judge and pool (all arms).**

- **Weak judge:** Haiku 5.5, the same model in every arm. The gold never judges, except in the
  arms marked oracle or ceiling.
- **Candidate pool:** per item, 16 readings proposed once by Opus 5.5 and shared by every arm.
- **Tokens:** every arm counts all model tokens, proposer included. Solver CPU time is reported.

**H1: scene supervision beats formula supervision.**

- **Arms:** "scenes" (the machine at budget b); "formulas" (Haiku reads the 16 candidates with glosses
  and picks one); "alone" (Opus's top reading).
- **Bar:** scenes minus formulas is at least 8 points. The paired, item-level difference has a 95% CI
  that excludes 0, per domain, with Holm correction.

**H1-Q (the top bar).**

- **Expert reference.**
  - Everyday language: FOLIO's published audited gold-error rate.
  - Law and maths: a second, independent expert formalises 60 items per domain unaided. That estimates
    their agreement with the gold to about ±10 points, and this precision is stated.
- **"Expert-level":** faithfulness at or above the expert reference.
- **Expert time.**
  - The second expert's timed minutes per faithful formalisation, unaided, on those 60 items.
  - Against: expert minutes per faithful formalisation in the machine arm. The expert only audits the
    machine's final reading on a 20% sample (timed). Cost is the audit time divided by the number of
    faithful items.
  - Bar: a ratio of at least 10.
- **Closing error:** (machine − alone) / (1 − alone) is at least 0.5, with a paired bootstrap CI above
  0.3.

**H1-L (lay people).**

- **Design:** within-subject crossover. Each person does scenes on some items and formulas on others.
  Items and the order of conditions are counterbalanced with a fixed seed. Each item has 3 minutes.
  E is excluded.
- **Power:** n is set from **human** variance. The first 4 participants form an internal pilot, and
  their data estimate the variance. The pre-registration takes the larger of that n and 12. If the
  lay arm cannot run, H1-L, and every claim that names non-experts, is "not established".
- **Secondary outcome:** choosing splits by expected human accuracy × information gain. Per-view
  agreement comes from the pilot. This is compared with information gain alone, on later participants.

**H2: solver scenes against every alternative at matched compute.**

- **Judge budgets:** b = 1, 2, 4 and 8 judged questions. One adaptive run of 8 gives all four points.
- **Arms:**
  - the machine;
  - **solver-free** (Opus writes a distinguishing scenario in words for the leading candidates; Haiku
    judges it);
  - **random-scene** (a random world from the bound);
  - best-of-16 with Opus self-verification at matched tokens;
  - an LLM judge (Opus picks among the 16);
  - debate (two Opus instances and a Haiku judge, at b = 4 and 8 only).
- **Bar:** the machine beats every arm at b = 4 and b = 8. Each paired item-level difference has a
  95% CI that excludes 0, with Holm correction across arms and domains.
- **The headline contrast** is the machine against solver-free.
- **AmbiEnt.** Each item is run once per written disambiguation. The judge is told the intended
  meaning in words (the disambiguation sentence), and success means the leading reading is equivalent
  to that disambiguation's formalisation.

**H3: verdicts as reranker data.**

- **What it is:** few-shot Haiku over retrieved records. This is honestly in-context learning.
- **Training items:** 10, 30, 100 and 300 distinct items per domain, with at most 8 records each. The
  slope is fitted **per domain**. Concepts are disjoint: an item is scored only if none of its concepts
  is in that domain's training records. Other domains' records are not used in H3.
- **Arms:** real verdicts; shuffled (placebo); oracle; plain text with the same retriever and budget.
- **Bar:** the slope per decade is at least 3 points with its CI above 0, the placebo's CI includes 0,
  and real beats plain text by at least 5 points at 300.

**H4: the library is safe for reuse.**

- **Bar:** non-inferior within the 95% CI. Wrong transfer has a Clopper–Pearson upper bound of at most
  5% over at least 150 transfers.
- No novelty is claimed.

**H5: compiled but wrong.**

- **Pairs:** wrong and corrected versions of the same problem, from:
  - miniF2F releases;
  - FOLIO's original and revised releases;
  - FOLIO's gold-error audits.

  The correct version of each pair is its **matched correct statement**. Each problem contributes both
  versions, so the set is exactly balanced.
- **Primary:** the room's questions answered by **Haiku**. The comparator is the Opus judge given the
  same informal text and formula. The measure is balanced accuracy, with McNemar's test on paired
  items.
- **Ceiling:** the gold-answered room, reported as a coverage diagnostic only.
- **Minimum:** 60 pairs per source for a confirmatory test. Below that the result is exploratory.
- **Lean statements:** a surface-syntax parser for a whitelisted subset (`Nat`, `Int` and `Real`
  literals; `+`, `-`, `*`, `/`, `^` by constants; `%`; `∣`; `Finset.sum` over `range` with a
  constant bound; `Nat.Prime` as a bounded predicate). Everything else is excluded and counted.
- **FOLIO:** `eval/fol2ufm.mjs`, a deterministic compiler.

**H6: breaking the candidate ceiling.**

- **Arms at equal proposer tokens:** the machine with counterexample-guided generation, against the
  **oracle-selected pass@N** (the gold picks the best of N samples, N matched to the same tokens).
- **Bar:** the machine's faithfulness exceeds the oracle-selected pass@N, with a paired CI above 0, in
  each domain. The share of faithful final readings that appear nowhere in the pass@N samples is also
  reported.

**Vocabulary matching (scoring).** Two conditions, reported side by side:

- **(i) Signature given.**
- **(ii) Signature free.** Predicates are grouped by type and arity. Within a group, all bijections
  are searched if there are at most 10⁵ of them. Otherwise a greedy match by pairwise bounded agreement
  is made and improved by local swaps. A predicate whose type or arity matches nothing is unmatched and
  scored as a disagreement. Each match is logged as a record.

**Contamination, freezing and leakage** (accepted in round 4, kept):

- nonce rewrites;
- SARA relabelled by `eval/datalog.mjs`, tested against SARA's published answers first;
- a ceiling pilot on dev items;
- test hashes committed before any run;
- prompts, retrieval and renderer frozen on dev;
- a scorer-only gold reader;
- Holm correction;
- the underpowered-means-exploratory rule;
- toolless agents, canaries, and gold kept outside the run directory.

## 5.9 Budget and harness

**Calls per item** (one repeat):

| Step | Calls |
|---|---|
| Pool | 2 |
| Machine | 8 |
| Solver-free | 8 |
| Random-scene | 8 |
| Best-of-n | 4 |
| LLM judge | 4 |
| Debate | 10 |
| H1 formulas | 1 |
| H6 generation | up to 3 |
| **Total** | **about 48** |

The power calculation uses a paired binary SD of 0.4. Detecting 15 points (the effect the top bar
implies) needs 56 items per domain, and 10 points needs 126.

**Plan.** 60 items per domain × 3 domains × 48 calls comes to about 8,600 calls for H1, H2 and H6.
H5 adds about 1,500 (about 150 pairs × 10). H3 adds about 3,000 (300 training items × 8, plus
evaluation). The total is **about 13,000 calls**. Repeats run on a 20% subsample (about 1,700 more).
**The cap is 15,000.**

**Order arms are dropped in if the cap binds:**

1. debate
2. random-scene
3. the repeats subsample
4. H3's 300 point

The machine, solver-free, best-of-n and LLM-judge arms are never dropped.

**Harness.**

- **Preferred:** an API key as an environment secret. The harness (`eval/harness.mjs`) then calls the
  models directly from node with logged transcripts. E is asked for this, because it is the realistic
  way to run 13,000 calls.
- **Without a key:** calls run as toolless Claude subagents from this session, about 20 per batch.
  13,000 calls is about 650 batches over many sessions. If that proves impractical, the run stops at
  the cap actually reached, and everything beyond it is exploratory.

## 5.10 Order of work, with the referee at each milestone

1. **Correctness:** rows 1–4 and 13, plus the items carried over. Then the referee.
2. **Experience:** rows 5–12. Then the referee.
3. **New pieces:** z3 (node and the cross-origin-isolated build), the addressee-relative deontic order,
   counterexample-guided generation, concepts, the harness, `fol2ufm`, `datalog.mjs` and the Lean
   subset parser. Then the referee.
4. **Pre-registration:** step 0 counts, the ceiling pilot and the internal lay pilot, then freezing.
   Then the referee.
5. **Studies:** H2 first, then H6, H1, H5, H3 and H4. Then the referee on everything.
6. **Release:** the PR and the live app.

## 5.11 Risks

- **Data stays blocked.** Steps 1–3 do not need it.
- **No API key, and subagent batches are too slow.** The cap reached is reported, and the rest is
  exploratory.
- **H2 or H6 fails.** The top claim is not made.

## 5.12 The 14 build changes, with acceptance tests

| # | Change | Acceptance test | Status |
|---|---|---|---|
| 1 | CI writes `lean-status.json`. The app's Lean strings (`app.js:155`, `:513`, `:517`, `:530`) read it. Eval claims are added to the Lean job. | A test that every Lean string reads the file; one theorem per reading per world; CI green including the eval claims. | To do. CI is green on `3eaa44b`, Lean is pinned at v4.36.0, and the finite mode uses Bool vocabulary. |
| 2 | The artefact check keeps doubling. The Kleene engine and Mathlib-in-CI are dropped, and the README says so. The degenerate lint. Every route has a tested example or `built: false` shown in the room. `bench` is removed. The delete-a-route test. The README and 4.12 are written from the code. | Route coverage, the delete-a-route test, every CLI command. | To do |
| 3 | Pieces are searched to the bound. Unsettled pieces are neutral. Hypothesis necessity. The abelian misreading. | No idle piece below the bound; the S3 split comes first. | To do |
| 4 | `nextQuestion` follows the leader. | The every-student test. | To do |
| 5 | Persistent steps of every kind. Undo into a bin. | Save, load, rerun and undo tests. | To do |
| 6 | Deontic questions as in 5.5. "Owed now" is replaced by O(φ\|ψ). The degenerate lint. | The two tests in 5.5; the students-piano and smoking-cancer lint. | To do |
| 7 | Views: scale, tickets, timeline, valuation, branches. "View not built" otherwise. | A Playwright render test per view, in CI. | To do |
| 8 | Mutants: `no`, ±1, `<->`, `&`, `<`/`<=`. | A test per family. | To do |
| 9 | Real replay. | Replay equals rebuild at every k, on two examples. | To do |
| 10 | Visual fixes. | Playwright in CI: stable order, overlap at 1280×800 and 390×844, scope-tree folding; grammar fixtures. | To do |
| 11 | Glosses. | No core symbols in any card. | To do |
| 12 | Speed. Measured 2026-12-10, before the fixes, seconds per full run: s12 19.4; group-own-inverse 11.2; tenants-rent 2.0; s06 1.1; all others under 1. | First question under 2 s on every example and eval claim, z3 initialisation included where used. At most two rooms may exceed 2 s, each under 5 s, with the cause stated. | To do |
| 13 | Rationals: density as a linear statement over z3 `Real` (as `Rat`), plus the core theorem about orders with a midpoint. | A text test, a z3 test and CI. | To do |
| 14 | Novelty: 5.1–5.9. | The pre-registered results. | To do |

**Carried over from round 1**, each with a test:

- the impossible pets split;
- the M2 seeded-error test;
- Home coverage computed;
- the Checks certificate listing.

## 5.13 What changed from version 4

- 5.1: counterexample-guided generation and the ceiling.
- 5.2: a new prior-work map.
- 5.3: z3 scope, where it runs, and its display.
- 5.4: the marginalised LR rule, with simulated rates.
- 5.5: addressee-relative order.
- 5.6: new.
- 5.7: Fisher attribution.
- 5.8: one judge and a shared pool; solver-free and random arms; the expert-time protocol; the H1-L
  power; H5 with Haiku as primary; H6; three domains, counted; matching caps.
- 5.9: the budget and a key request.

## 5.14 Not changed

The core engine, the room, the trail and the Lean export, which earlier rounds accepted.

## 5.15 Map of round 4's required changes

| # | Change | Where |
|---|---|---|
| 1 | Attribution | 5.7 |
| 2 | Slip or shift | 5.4 |
| 3 | Deontic | 5.5; row 6 |
| 4 | z3 scope, where it runs, timing | 5.3; row 12 |
| 5 | H5 | 5.8, H5 |
| 6 | H2 | 5.8, H2 and "Judge and pool" |
| 7 | Top bar protocol | 5.8, H1-Q |
| 8 | Budget | 5.9 |
| 9 | Domains | 5.8, Domains |
| 10 | Item counts | 5.8, item counts and the step-0 rule |
| 11 | H1-L power | 5.8, H1-L |
| 12 | Prior-work section and ceiling | 5.2; 5.1; H6 |
| 13 | Displays | 5.3, 5.4, 5.5 and 5.7 |
| 14 | Signature-free matching | 5.8, vocabulary matching |
