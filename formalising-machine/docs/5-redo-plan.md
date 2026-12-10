# 5. Redo plan after the M1–M5 referee report (version 3)

Each version of this plan is refereed by a fresh agent that is given only the files. The reports are
saved verbatim:

- `docs/referee/m1-m5-round1.md`: the build review, with 14 changes.
- `docs/referee/redo-plan-round1.md`: plan version 1.
- `docs/referee/redo-plan-round2.md`: plan version 2.

Version 3 answers the 13 changes from round 2. Section 5.12 maps each one to where it is answered.

## 5.1 What is claimed, and what would count as success

LLMs were a step change because one mechanism did an open-ended class of tasks it was not built for, and
it improved smoothly as data grew by orders of magnitude. This plan makes no claim to that class in
advance. It names the results that would earn the claim, fixes them now, and says what each shortfall
would mean.

**The idea.** For formalisation, the scarce resource has always been *judgement of meaning*. Today only
an expert who can read the formula can give it. The machine changes the unit of judgement:

- The solver turns any two candidate formalisations into a **scene that tells them apart**, for free and
  without limit.
- Judging a scene ("does this situation count?") needs no logic, so a lay person can do it. A small
  model can too, though not always correctly.
- Each verdict is an executable test of meaning. It can be re-run against every later formula.

So meaning data becomes cheap, checkable and accumulable. That is the precondition that made code models
work: plentiful text that runs. Three hypotheses follow, each measured on keys written by people:

| | Hypothesis | Result that supports it | If it fails |
|---|---|---|---|
| H1 | **Scene supervision beats formula supervision for weak judges.** A weak judge who judges scenes steers a strong proposer to more faithful formalisations than the same judge reading formulas, and more faithful than the proposer alone. | On every domain's external key: arm "scenes" − arm "formulas" ≥ 8 points of faithfulness (95% interval above 0), for both a small model and lay people. | The machine is a traceability tool, not a new kind of supervision. Novelty is not claimed. |
| H2 | **Meaning data scales.** Faithfulness on held-out external keys rises log-linearly with the number of judged records (10², 10³, 10⁴), and only when the verdicts are real (not shuffled). | The slope per decade ≥ 3 points, with its interval above 0, in at least 3 of 4 domains. The placebo slope's interval includes 0. | The library is useful for reuse only. That is reported, and the scaling claim is dropped. |
| H3 | **Meaning transfers across domains.** Records from one domain help another. | Out-of-domain memory beats placebo memory by ≥ 3 points in at least 2 domain pairs. | "One mechanism for every statement" is not supported. Per-domain libraries are reported instead. |
| H4 | **Non-experts reach expert faithfulness.** Lay people in the room match the expert gold. | Pilot participants' final formalisations agree with the gold at a rate within 10 points of an expert's, in less time. | Democratisation is not claimed. |

The claim "as good as or better than LLMs as an innovation" is made only if H1, H2 and H3 all hold. If
only H1 holds, the claim is "a new and better way to supervise formalisation". If none holds, the claim
is "an integrated, traceable verification room".

## 5.2 Concepts: the unit of transfer

**A concept** is a named, typed definition with candidate bodies (senses). It is stored in
`library/<scope>.json` in format `ufm/2`. A claim *uses* a concept (`"uses"`); the word "bridge" stays
with context axioms. Senses can call other concepts and vocabulary.

**Closure signature.** A concept's closure is every predicate, function and sort reachable from any of
its senses. For `onTime(v,t,m)`, that is `paid`, `first` and `<` on Day. A concept test is a world over
the closure signature, labelled with the answer for one tuple of arguments ("in this situation, did
tenant t pay month m on time?"). Every sense is evaluated on the test exactly, by the same engine, so
nothing is partial.

**Nested concepts.** If concept A's senses call concept B, the posterior is joint over (A-sense,
B-sense) pairs. Tests on A update the pairs. Tests on B update B's marginal, which conditions A. Readings
are generated lazily: only sense combinations whose joint weight is at least 1% of the leader's are
built. A claim that uses k concepts therefore builds at most the surviving combinations, not 2^k.
At most 16 combinations are built, and pruned ones are listed. Cost: one engine evaluation per test per
surviving combination. Each evaluation is linear in the world's size, so it takes milliseconds.

**How a test is earned (credit assignment).** There are two ways:

1. **A concept-local question:** a scene over the closure signature, asked about the concept alone.
2. **A minimal pair** in a whole-sentence scene. The two readings split by the scene differ only in the
   concept's sense, both by syntax and in that scene.

A test earned by a minimal pair carries **conditional provenance**: the senses of every other choice in
the reading at the time. If one of those senses later loses the lead, the test is suspended and shown as
"depends on 'each student' being read as A, which you have since rejected". All other verdicts stay
local to their claim.

**Missing sense.** If every sense's weight falls below 5% of the prior, the concept is flagged "none of
the senses fits your answers". The proposer is then asked for a new sense, which must pass all the
concept's tests.

**Slip or sense shift.** A single verdict that conflicts with the leading sense is first treated as a
possible slip. The machine re-asks with a fresh concept-local scene that tests the same distinction.
Two independent conflicts in one scope make a shift: the machine proposes a split into two senses of
the word, each with its own tests, and asks which sense each clause uses.

Shifts that cause no conflict could merge silently. Every claim that uses a concept therefore gets one
**sense-check question** from a sample of its tests, asked in the new clause's own words, so a silent
shift surfaces. One test (the "month" document) covers the conflicting shift. Another covers a silent
one ("month" used for 30 days in a clause that no earlier test separates).

## 5.3 Scope, versions, impact

Unchanged from version 2:

- Scope runs from narrow to wide: speaker, document, organisation.
- Every library change is a step.
- The impact preview lists the claims whose leading reading would change, before any change is made.
- Affected claims are marked "library changed: review".

## 5.4 Traceability, including the memory

- **The concept page:** senses, tests with who and when, users, weights, conditional provenance and
  suspended tests.
- **Matches:** the proposer's concept matches are stated, challengeable steps.
- **Transfers:** each transfer links to its tests. Surrogate answers show both instances' answers,
  confidences and reasons, plus the error rate in use and a one-click overrule.
- **Disagreement view** between two scopes.
- **The retrieval set is a step.** It lists the records placed in the proposer's context, each with its
  similarity score and the gloss it matched on.
- **Attribution by ablation.** For each choice point in the proposal, the machine re-proposes without
  each group of retrieved records (at most 5 groups, by concept). It reports which group the choice
  depends on: "you chose 'on or before' because of your verdicts on 'by' in clause 3; without them the
  proposer chose 'strictly before'". This costs at most 5 extra proposals, on demand.
- **Each repair round is a step:** the test that failed, the change made, and the gloss before and after.

## 5.5 The flywheel: how meaning data is produced at scale

For each item in a domain's training pool:

1. A proposer writes readings from the informal text alone.
2. The engine finds distinguishing scenes between the readings.
3. A judge answers the scenes.
4. Each verdict becomes a record: (text, scene, readings, verdict, judge, layer). Concept-local
   verdicts also become concept tests (5.2).

**Judges.** There are three layers, each kept separate:

- **Small model:** Haiku 5.5.
- **Surrogate pair:** Opus 5.5 and Haiku 5.5, which must agree with high confidence.
- **People:** in the pilot.

A calibrated sample of the model layers is checked against the external key's own labels where they
exist (SARA's Prolog, FOLIO's gold formulas). That gives each layer's measured `epsilon`. The flywheel
never sees a held-out item.

**Memory at scale.** Records are retrieved by similarity over glosses and text (a local embedding
model if one can be installed, otherwise BM25 over glosses, which is stated). The proposer's context
holds the top 40 records, and solver repair runs with every reachable concept test. There is no fine-tuning, because no
training access exists here. The curve is shown with retrieval, and this limit is stated.

## 5.6 The studies

**Domains and external keys.** Data comes from hosts that are blocked today. The owner was asked on
2026-12-10 to allow:

- `huggingface.co`
- `nlp.jhu.edu`
- `github.com`
- `raw.githubusercontent.com`
- `codeload.github.com`

Until they are allowed, nothing runs and nothing is substituted.

| Domain | Key (written by people) | What faithfulness means | Contamination control |
|---|---|---|---|
| Law | **SARA**: statute sections, expert Prolog, test cases. Official train/test split. | Concept level: a concept's leading sense agrees with the gold Prolog definition on every scene up to the bound. Case level: the leading reading answers held-out cases as the gold does. | **Perturbed statutes:** nonce names for every defined term, shuffled section numbers, shifted dates and ages. The perturbed gold is relabelled by running SARA's own rules through a Datalog evaluator in this folder (see Numbers below). |
| Everyday | **FOLIO**: expert first-order formulas for natural-language premises. **AmbiEnt**: ambiguous sentences with disambiguations written by people. | FOLIO: logical equivalence to the gold formula up to the bound, with known gold errors excluded (and used in F3′). AmbiEnt: the room's readings cover the written disambiguations, and its choice points fall where the key marks ambiguity. | Nonce-word rewrites of FOLIO premises, with the gold rewritten the same way. AmbiEnt is reported both raw and with nonce rewrites. |
| Maths | **miniF2F / ProofNet**, the statements over finite or decidable structures (finite algebra, combinatorics with small n, finite orders). | Equivalence with the corrected gold up to the bound. Equivalence on exported instances is checked in Lean CI with `decide`. | Renamed structures and shifted constants. |
| Science | Held for a key: a set of hypotheses with expert-coded logical forms. If none can be fetched, the table reports three domains, and H2's "3 of 4" becomes "3 of 3". | | |

**Numbers (SARA).** SARA's arithmetic cases (tax amounts) are **excluded**, and their count is reported
once the data arrives. Cases whose numbers are only thresholds on small ranges (ages, years) are kept on
finite ordered sorts. For those cases the **cut-off artefact check is restored**: every answer is
recomputed at bound n+1, and an answer that changes is marked an artefact and not scored. Integer
arithmetic (a bit-vector backend) is listed as not built.

The Datalog evaluator (`eval/datalog.mjs`) covers SARA's non-arithmetic rules, with stratified negation.
It is tested against SARA's published answers on the unperturbed cases before it is used to relabel
anything.

**What a SARA case becomes.** Each defined predicate in SARA's Prolog becomes a library concept with a
known gold sense. A case, restricted to the closure signature of a defined predicate, becomes a
concept-local scene labelled by the gold. The flywheel's judges answer such scenes. Their records enter
the library under the 5.2 rules. Whole-case scenes are facts scenes. They are never transferred and
are used only for case-level scoring.

**Arms.** Every arm gets the same informal text:

- (a) Proposer alone.
- (b) In-context memory: the same records as plain text.
- (b+r) (b) plus the same solver repair against the same tests.
- (c) The machine: library, retrieval and repair.
- (c-placebo) (c) with verdicts shuffled within each concept.
- For H1: "scenes" (a judge answers the room's scenes) against "formulas" (the same judge reads the
  candidate formulas with glosses and picks one). The judge, budget and items are the same.

**Design and statistics.**

- **Learning curve.** For each target unit (a SARA section, a FOLIO story, a maths topic), memories
  hold 0, 10², 10³ or 10⁴ records drawn from *other* units, with 3 draws each.
- **Model.** A mixed model of faithfulness on log₁₀(records), with unit fixed effects. Intervals come
  from a hierarchical bootstrap over units, then items.
- **Scoring.** Concept-disjoint: only items whose concepts appear nowhere in memory. Reuse (items whose
  concepts do appear) is scored and reported separately, with SARA's cross-reference graph published.
- **Decisive comparisons:** (c) against (b+r), and (c) against (c-placebo). Each needs a minimum effect
  of 5 points, with its interval above 0.
- **Power.** A ceiling pilot runs arm (a) on 20 items per domain. If arm (a) is already above 90%, the
  domain's bars move to the perturbed version only. The pilot also gives the variance for a power
  analysis. The number of items is then set for 80% power to detect the minimum effect. The bars are
  fixed in `eval/preregistration.md` before any arm runs, and its commit hash is quoted in the report.
- **Wrong transfer.** Clopper–Pearson upper 95% bound ≤ 5%, over at least 150 transfers.
- **Paired items:** McNemar's test.
- **Repeats.** Model sampling cannot be seeded here, so every arm runs 3 times and the spread is
  reported.

**Leakage control.** Proposers, judges and surrogates run as a custom agent with no tools (defined in
`formalising-machine/eval/agents/`, installed for the run). They receive only their prompt. A **canary**
string is written into every gold file. Any transcript that contains it is voided and reported. Gold
files live outside the folder the run reads from, and the scorer is a script, not an agent.

**F3: compiled but wrong.** This runs on two sets:

- the misformalisation sets' items in the finite or decidable subset;
- FOLIO's documented gold errors (F3′), which are everyday logic within the engine's reach and need no
  Mathlib.

The protocol:

1. The room proposes from the informal text alone. It never sees the correction.
2. A separate toolless translator turns the given (wrong) formula into `ufm`. The translation is
   checked by exporting both to Lean and comparing them on all instances up to the bound in CI.
3. A catch counts only if the room's readings include one equivalent to the correction up to the bound,
   *and* its question separates the wrong formula from it.

The comparison is the same model (Opus 5.5) as a judge given the informal text and the wrong formula,
with McNemar's test.

**The pilot (H4 and the real `epsilon`).** At least 5 people, E included. E was asked on 2026-12-10 for
people and a date, and the date is entered here when given.

- **Material:** one perturbed SARA section, 10 FOLIO stories, and one lease section.
- **Measures:**
  - verdict time;
  - "Can't tell" rate;
  - slip rate, from repeated scenes;
  - sense stability across clauses, from paired concept-local questions;
  - lay agreement with the gold;
  - time against the expert's.

If the pilot has not run within 3 weeks of the build, H4 is reported as "not run", and no claim
depends on it.

**Section 4.8 is replaced** by this section. The model judge given the prose meaning is removed from
every scored comparison.

**Lease study.** It is kept, labelled synthetic and an upper bound. Its only purpose is to show reuse
and harm from planted shifts.

## 5.7 Harness

- **Runner.** `eval/harness.mjs` writes one prompt file per call and a manifest. This session launches
  the toolless agents in batches of about 20 and collects their answers into `eval/transcripts/`
  (prompt, answer, model and hash). The scorer runs offline.
- **Models.** Proposer: Opus 5.5. Small judge: Haiku 5.5. Surrogates: Opus 5.5 and Haiku 5.5.
- **Budget.** It is fixed after the ceiling pilot sets the item counts. It is estimated at 3,000 to
  6,000 calls for H1–H3, run over several sessions, with progress shown on the thread checklist.

## 5.8 Deontic questions, defined

Write `fn: Best(S)` for the outcomes in S that no outcome in S is strictly better than (from the
dyadic relation `better`, given the context).

- **Allowed(o):** o is in Best(all outcomes).
- **Required(φ):** every outcome in Best(all outcomes) satisfies φ.
- **Conditional, written O(φ | ψ):** every outcome in Best(the ψ-outcomes) satisfies φ.

The rent room's key question is conditional: "The 1st has passed unpaid. Is paying late now required?"
That is O(paysAtAll | ¬onTime). It is true on reading A (the duty survives) and false on reading C (it
lapses). A test asserts that this question is the split the room offers for that choice point. "Still
owed" is dropped, because it is descriptive.

## 5.9 The 14 build changes, with acceptance tests

| # | Change | Acceptance test |
|---|---|---|
| 1 | **Done:** Lean CI green on `b183ba0` (run 48536233935). Finite mode uses Bool-valued vocabulary. Defined predicates stay `Prop` abbrevs over Bool fields, and `decide` handles them (verified in that run). The toolchain is pinned to v4.36.0. CI writes `lean-status.json`, and the app reads it. | CI green on the head. A test checks that every Lean claim in `app/` comes from the status file. A test checks one theorem per reading per world. |
| 2 | Overclaims. The artefact check is **restored** (5.6). The Kleene engine and Mathlib-in-CI are dropped and stated. The degenerate lint is built. Every route has a tested example or `built: false`, which the room shows. `bench` is removed. The delete-a-route test is written. The README and 4.12 are written from the code. | A route-coverage test. The delete-a-route test. Every CLI command runs. |
| 3 | Pieces are searched to the reading's bound. Pieces not settled are neutral. Theorems use hypothesis necessity. The abelian misreading is added. | No idle piece below the bound. The S3 split is the group room's first question. |
| 4 | `nextQuestion` follows the leader. | The every-student test. |
| 5 | Persistent steps for every kind of step, including retrieval, repair, matches, transfers and overrules. Undo into a bin. | A save, load and rerun test. An undo test. |
| 6 | Outcome questions as defined in 5.8. The degenerate lint. | The conditional-split test on tenants-rent. The students-piano and smoking-cancer lint tests. |
| 7 | Views: scale, tickets, timeline, valuation. **Branches** (a tree of next states for temporal and counterfactual routes) is built for missed-train. Every other route view without a picture shows "view not built". | A render test per view, checked in Playwright Chromium (already installed for screenshots). Screenshots in `docs/screens/`. |
| 8 | Mutants: `no`, ±1, `<->`, `&`, `<`/`<=`. | A test per family. |
| 9 | Real replay. | Replay at step k equals a rebuild from the first k steps, for every k, on two examples. |
| 10 | Visual fixes. | A stable-order test. An overlap check in Playwright Chromium at 1280×800 and 390×844. A test that folding the scope tree per definition gives one box per definition. Grammar fixtures. |
| 11 | Glosses in all cards. | No core symbols in any card. |
| 12 | Speed. Measured now (2026-12-10, before the fixes), in seconds per full run: s12 19.4; group-own-inverse 11.2; tenants-rent 2.0; s06 1.1; every other example and eval claim under 1. The first question is computed first, and the rest streams in. | First question in under 2 s on **every example and every eval claim**, s12 and the group room included. The S3 split's time is measured. If a room misses the target, it is listed with its time. |
| 13 | Rationals wording, and the theorem about orders with a midpoint. | A text test and CI. |
| 14 | Novelty: 5.1–5.7. | The pre-registered results, whatever they are. |

**Round-1 items carried over, each with a test:**
- the impossible pets split;
- the M2 seeded-error test;
- Home coverage computed;
- the Checks certificate listing.

## 5.10 Order of work, with the referee at each step

1. Correctness: rows 1–4, 13 and the carried-over items. Then the referee.
2. Experience: rows 5–12. Then the referee.
3. Library, closure, provenance, memory traceability, harness, toolless agents and the Datalog
   evaluator. Then the referee.
4. Pre-registration: the ceiling pilot, then fixing the bars. Then the referee on the pre-registration.
5. The studies and F3. The pilot when people are available. Then the referee on everything.
6. The PR and the live app.

## 5.11 Risks

- **Data stays blocked.** Steps 1–4 do not need the data. The studies wait, and the thread says so.
- **Retrieval does not scale like training.** The H2 curve is flat. That is reported, H2 fails, and the
  claim falls back as 5.1 states.
- **Few SARA cases are non-arithmetic.** The count is reported. The law domain then rests on perturbed
  SARA concepts plus the lease.
- **"Library learning doesn't"** (rarely reused libraries). The placebo and concept-disjoint scores
  catch this directly. The placebo control runs first, because it is cheap and decisive.

## 5.12 Map of the round-2 required changes

| # | Required change | Where |
|---|---|---|
| 1 | SARA consistent with 5.2 | 5.6, "What a SARA case becomes" |
| 2 | Numbers | 5.6, "Numbers" (arithmetic excluded, artefact check restored) |
| 3 | Closure, nesting, cost, provenance, missing sense, slip versus shift | 5.2 |
| 4 | Deontic derivations and the conditional question | 5.8, row 6 |
| 5 | Identifying generalisation | 5.6, arms and design |
| 6 | Contamination and leakage | 5.6, contamination column, leakage, ceiling pilot, repeats |
| 7 | F3 feasible and leak-free | 5.6, F3 and F3′ |
| 8 | Everyday key | FOLIO and AmbiEnt |
| 9 | The pilot committed, 4.8 redesigned | 5.6, pilot (people and date asked of E) |
| 10 | Memory traceability | 5.4 |
| 11 | Data access asked now | 5.6 (hosts listed, E asked on 2026-12-10) |
| 12 | Loose build rows | 5.9, rows 1, 7, 10 and 12 |
| 13 | 5.1 reworded | 5.1 (claims conditional on H1–H3, fallbacks stated) |
