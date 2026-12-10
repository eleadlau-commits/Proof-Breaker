# 5. Redo plan after the M1–M5 referee report (version 6)

## 5.0 What the owner fixed on 2026-12-10, and what follows

E set three things:

- **The app comes first.** The app's build rows (5.12) are built now. The referee checks each build
  milestone, and the studies do not block the build.
- **Total spend is at most £10.** Anything borrowed must be earned back. So:
  - no model call in the studies is paid for: they run as Claude helper agents inside the owner's
    existing plan, at no extra cost;
  - no participant or expert is paid;
  - the only outlay that might happen is a domain name, which is optional and stays under £10.
- **People.** The human pilot is replaced by a free, longer-term online recruitment plan (5.9a).

Under these limits the binding constraint is helper time, not money. So the studies are **staged**
(5.9):

- **Stage 1** is a confirmatory test of the single headline contrast in the one domain that has
  enough items.
- **Stage 2** extends the tests to the other hypotheses and domains, as helper time and volunteers
  allow.

Any claim whose test has not reached its pre-registered n is reported as exploratory.

**Data.** As of 2026-12-10 12:07 the data is in `/mnt/project-files/formalising-machine-data/`, raw,
with a manifest per source:

- SARA v2;
- FOLIO, original release, with two sets of corrections: Fixing-FOLIO (human-verified corrections of
  the validation set) and LINC's cleaned validation set;
- AmbiEnt;
- three miniF2F repositories with full history;
- ProofNet;
- the Catala examples.

FOLIO's revised Hugging Face release is gated behind a login and was **not** fetched, and nothing was
substituted for it. The FOLIO pairs for H5 therefore come from the two correction sets.

A fresh referee, given only the files, reviews every version of this plan. Each report is kept
verbatim in `docs/referee/`:

- `m1-m5-round1.md`: the build, 14 changes.
- `redo-plan-round1.md` to `redo-plan-round5.md`: the reviews of plan versions 1 to 5.

This is version 6. It answers round 5's changes (5.16) on top of round 4's (5.15), and puts the owner's constraints first (5.0). Section 5.15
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
| **As good as or better than LLMs as an innovation** | **Coverage qualifier:** the claim is always worded "on the x% of statements within reach". The x is published per domain in step 0. The words "every statement" are used only if each domain's reach is at least 50%. **H1-Q**: a weak judge with the machine reaches expert-level faithfulness where the proposer alone does not, closes at least half of the proposer's remaining error, and costs at least 10× less expert time (protocol in 5.8). **H2**: solver-found scenes beat solver-free, LLM-written scenarios and every compute-matched baseline. **H6**: the ceiling above is broken. All three must hold in each of the three domains: law, everyday language and maths. If the judge is only Haiku, the claim says "weak model judges". "Non-experts" needs H1-L. |
| A new and better way to supervise formalisation | H1 and H2. |
| Judged meaning accumulates into an asset | H3 or H4. |
| A traceable formalisation room | None of the above holds. |

## 5.2 Prior work, the difference, and the arm that isolates it

| Prior work | What it does | What differs here | Arm that isolates the difference |
|---|---|---|---|
| TiCoder (Lahiri et al. 2022; Fakhoury et al. 2024) | The user judges generated tests to pin down code intent | The domain is meaning across logics (classical, counting, default, deontic, arithmetic), not code. Scenes are solver models, not sampled tests. The judges are lay people. | H2 "solver-free" arm (an LLM writes the distinguishing scenarios); H1-L |
| ClarifyGPT; clarification QA; CLAM | Sample candidates, find where they disagree, ask a clarifying question | Questions are *models that provably separate* the candidates, found by a solver | H2 "solver-free" and "random-scene" arms |
| Jha et al. 2010 (oracle-guided synthesis); query by committee | Ask the oracle about distinguishing inputs, then **generate new candidates consistent with every answer**. This loop is counterexample-guided generation; it is not new here. | The setting: meanings in natural language across logics; scenes in the sentence's own words; noisy weak or lay judges, so generation runs under ε (5.6) | H6 "solver-free refinement" arm |
| LLM plus CEGIS with SMT (Jha, Jha and Ganesh 2023); nl2spec (2023) | An LLM proposes, SMT checks or gives counterexamples; interactive repair of LLM-made temporal specifications by an expert | Here the judge is a lay person or a weak model judging situations, not an expert editing formulas; noise is modelled; several logics are covered | H6 solver-free refinement; H1 "formulas" arm |
| Alloy, Aluminum, Amalgam, Sterling | Model finding to explore and explain a specification an expert wrote | The models are judged as *meaning tests* of natural-language statements, and they drive selection and generation | H2 "random-scene" arm and the "LLM scene, exactly evaluated" arm (search against evaluation) |
| Blackburn and Bos (computational semantics with model builders); model-based semantic parsing | Natural-language meanings run through theorem provers and model builders | Lay verdicts on the built models select among and generate readings | H1 "alone" arm |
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

**ε is measured, not assumed.** ε comes from re-asks, estimated per judge, per view and per scope with
a Beta(1, 9) prior. The rule always uses the current estimate.

**Misspecification.** The referee's simulation found false-split rates of 14–28% when the rule
assumed ε = 0.1 but the true ε was 0.3. Two further tests are pre-registered for the rule with
estimated ε, at true ε = 0.2 and ε = 0.3: the false-split rate must stay at or below 5% at n = 20, 40
and 100.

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

**Re-ask before generating.** A slipped verdict is one of the likeliest reasons that every candidate
fails, so the machine first re-asks each verdict that no candidate satisfies, using a fresh scene that
tests the same distinction. If the re-ask contradicts the first answer, both answers are kept at ε
weight. The pair then counts as one uncertain verdict, not two.

**Generate by likelihood.** The proposer receives:
- the informal text;
- the scenes with their verdicts, rendered as in the room;
- the rejected readings.

It returns up to 4 new readings. The engine computes each reading's likelihood under the ε model (each
verdict either agrees, or is a slip at rate ε). A new reading is admitted only if it beats every
existing candidate's likelihood. It does not have to agree with every verdict. The machine runs at most
3 rounds.

**Records.**
- Each admitted reading is a step marked "generated from your verdicts on scenes 3, 5 and 6".
- What the proposer was shown in each round is stored as a stated step.
- "Re-asked before generation" is shown on the re-asked scenes.

**Test.** One seeded slip among 8 verdicts must lead to a re-ask, not to a generated reading built
around the slip.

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

  A test checks all three cases. Attribution is a separate finding per choice point and is not
  adjusted for multiplicity, so the display says "per choice point". It runs only when the person
  presses "Why this choice?", because it costs 10 proposals.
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
- **Candidate pool:** per item, 16 readings proposed once by Opus 5.5 and shared by every arm. The
  pool is deduplicated by bounded equivalence. The number of distinct readings is reported per item.
  If fewer than 16 are distinct, the arms use the distinct set, and budgets above ⌈log₂(distinct)⌉ are
  marked "saturated".
- **Testing rule.** A claim that needs *all* of its tests to pass is an intersection–union test: each
  component is tested at α = 0.05 and no correction is applied, because a conjunction cannot inflate
  false claims. Holm correction is used only for claims of the form "at least one holds". Within H2,
  arms are tested in a fixed gatekeeping order (below).
- **Tokens:** every arm counts all model tokens, proposer included. Solver CPU time is reported.

**H1: scene supervision beats formula supervision.**

- **Arms:** "scenes" (the machine at budget b); "formulas" (Haiku reads the 16 candidates with glosses
  and picks one); "alone" (Opus's top reading).
- **Bar:** scenes minus formulas, per domain. The paired, item-level 95% CI must exclude 0, and the
  observed difference must be at least 8 points. Each domain is an intersection–union component.
  - **Power:** at a true effect of 12 points (SD 0.4), n = 88 per domain gives 80% power per domain,
    and about 51% for all three domains jointly. At n = 180 the joint power is about 94%.
  - **n:** 180 per domain, wherever the domain has that many items within reach.

**H1-Q (the top bar).**

- **Expert reference.**
  - Everyday language: FOLIO's published audited gold-error rate.
  - Law and maths: a second, independent expert formalises 60 items per domain unaided. That estimates
    their agreement with the gold to about ±10 points, and this precision is stated.
- **"Expert-level":** faithfulness at or above the expert reference.
- **"Expert-level" is a non-inferiority test.** The machine's faithfulness minus the expert reference
  has a one-sided 95% lower bound above −5 points.
  - For FOLIO, the gold is the **corrected** gold (the Fixing-FOLIO corrections, with LINC's
    cleaned set as a check).
  - The expert reference for FOLIO is the original annotators' agreement with that corrected gold,
    measured on the same items.
- **Cost bar: total cost per faithful audited item.**
  - Cost is the sum of three parts:
    - expert minutes;
    - lay minutes, valued at a third of expert minutes;
    - model cost in pounds, converted at a stated rate, and zero at the margin under the owner's plan.
  - Machine arm: the expert audits a 20% sample, timed. Cost is (audit minutes plus judge time on those
    items) divided by the number of **faithful audited items**.
  - Unaided expert: minutes per faithful formalisation on 60 items.
  - Bar: the ratio is at least 10, with a bootstrap 95% lower bound of at least 5.
- **The second expert** is recruited by volunteer outreach (5.9a). If no second expert takes part,
  H1-Q, and with it the top claim, is "not established" in law and maths. For everyday language the
  published correction rates serve as the expert reference instead.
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
  - **solver-free, labelled by words** (Opus writes a distinguishing scenario in words for the leading
    candidates, and Haiku judges it; Opus then states each candidate's answer to the scenario, and
    weights update from those answers);
  - **LLM scene, exactly evaluated** (the same written scenario is turned into a world by a toolless
    formaliser and every candidate is evaluated on it *exactly* by the engine). This arm separates the
    solver's *search* from the engine's *exact evaluation*;
  - **random-scene** (a random world from the bound);
  - best-of-16 with Opus self-verification at matched tokens;
  - an LLM judge (Opus picks among the 16);
  - debate (two Opus instances and a Haiku judge, at b = 4 and 8 only).
- **Assumed effects** (used for power, stated now): against random-scene, 20 points; against
  solver-free labelled by words, 12 points; against LLM scene exactly evaluated, 8 points; against
  best-of-n with self-verification, 10 points; against the LLM judge, 8 points; against debate,
  10 points.
- **Gatekeeping order**, at b = 8 and then b = 4:
  1. solver-free labelled by words (the headline contrast);
  2. the LLM judge;
  3. best-of-n;
  4. debate;
  5. LLM scene exactly evaluated;
  6. random-scene.

  Each step is tested at α = 0.05 only if every earlier step passed. The top claim needs steps 1–4 to
  pass in every domain; they are intersection–union components. Steps 5 and 6 are diagnostic: they
  say *where* the advantage lies, search or exact evaluation.
- **Power** (computed conservatively, as if the 12 required components, 4 steps × 3 domains, were
  independent).
  - For 80% joint power, n is about 182 per domain if every required effect is 12 points or more.
  - If the LLM-judge effect is only 8 points, n is about 410.
  - At n = 180, joint power is 79% at 12 points but only 4% at 8 points.
  - **n is set at 180 per domain.** The top claim is therefore powered only if the machine beats the
    LLM judge and the other required arms by about 12 points or more. That assumption is stated, not
    hidden. A smaller true effect will most likely be reported as "not established", and that is the
    honest outcome. If the step-0 count within reach is below 180 in a domain, the top claim is exploratory
  in that domain, and this is declared before any arm runs. The likely case is that maths falls short,
  in which case the top claim is exploratory now.
- **Futility interim.** At half n, if the headline contrast's conditional power is below 10%, H2 stops
  and the helper time moves to H6 and H5.
- **AmbiEnt is reported separately.** It is not used in H1-Q's closing error, because the "alone" arm
  cannot know which disambiguation is intended.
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
  **Lean's semantics are encoded explicitly, not left to z3:**
  - `Nat` subtraction truncates: `a - b` becomes `ite(a ≥ b, a - b, 0)`.
  - `x / 0 = 0` and `x % 0 = x` on `Nat`, `Int` and `Real`.
  - `Int` division and modulus follow Lean's convention (`Int.div` and `Int.emod` as Lean 4 core
    defines them for `/` and `%`).
  - Every `Nat` variable gets x ≥ 0.
  - Casts (`↑`) are explicit, and each operation happens in the type Lean elaborates it in.

  A fixture suite checks the translator on known miniF2F misformalisation patterns: truncated
  subtraction, natural-number division where real division was meant, a cast in the wrong place, and
  a strict bound swapped for a non-strict one. Each fixture's wrong and correct versions must come out
  inequivalent. Every result that depends on the bounded `Nat.Prime` is labelled "bounded only".
- **FOLIO:** `eval/fol2ufm.mjs`, a deterministic compiler.

**H6: breaking the candidate ceiling.**

- **Arms at equal proposer tokens:**
  - the machine with counterexample-guided generation;
  - the **oracle-selected pass@N** (the gold picks the best of N samples, N matched to the same tokens);
  - **solver-free refinement** (Opus refines its readings over the same number of rounds using Haiku's
    verdicts on LLM-written scenarios, and Haiku's written critiques). This is the Self-Refine,
    Reflexion and nl2spec-style alternative.
- **Bar:** in each domain, the machine beats both other arms, with paired CIs above 0 (two
  intersection–union components per domain). Beating pass@N shows that the ceiling broke; beating
  solver-free refinement shows that solver scenes broke it. The share of faithful final readings that appear nowhere in the pass@N samples is also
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

## 5.9 Budget, harness and stages (within the £10 limit)

**Calls per item, all arms, one repeat:**

| Step | Calls |
|---|---|
| Pool | 2 |
| Machine | 8 |
| Solver-free labelled by words (Opus writes, Haiku judges, Opus labels) | 16–24 |
| LLM scene, exactly evaluated (Opus writes, formaliser, Haiku judges) | 24 |
| Random-scene | 8 |
| Best-of-n | 4 |
| LLM judge | 4 |
| Debate | 10 |
| H1 formulas | 1 |
| H6: generation, up to 3 | 3 |
| H6: solver-free refinement | 8 |
| **Total** | **about 90** |

At 180 items × 3 domains that is about 48,600 calls. On top of that:

- **H3:** about 7,200 judge calls before evaluation. Its 300-item point is likely feasible only in
  everyday language: SARA's cross-referenced sections and the reachable part of miniF2F probably
  cannot supply 300 concept-disjoint items. H3 is declared confirmatory only where step 0 shows the
  items exist.
- **H5:** at least 60 pairs per source. There are 3 sources: the FOLIO correction sets, miniF2F
  history, and ProofNet history if it has changes. That is at least 180 pairs × about 12 calls, so
  about 2,200 calls.

**The full programme comes to about 58,000 calls.** No model call is paid for, under the owner's £10
limit. Calls run as toolless helper agents in this session.

- **Batching.** One helper run covers one (item, arm, role), so its sequential questions share a
  context. The judge is always a separate run from the proposer. That makes about 20 runs per item and
  about 11,000 runs for the full programme. In batches of 20, that is about 550 batches, which means
  many sessions over weeks. It is therefore staged.

**Stage 1 (confirmatory; runs first, after the app's build milestones):**

- **What:** H2's headline contrast (the machine against solver-free labelled by words) and H1
  (scenes against formulas).
- **Where:** everyday language only, on FOLIO with the corrected gold.
- **Size:** n = 115. That gives 80% joint power for two components at 12 points.
- **Cost:** about 115 × 27 calls, so about 3,100 calls. As helper runs, that is about 700, or about 35
  batches.

**Stage 2:**

- **What:** the remaining H2 arms in everyday language, then H6 and H5.
- **Where:** H5 runs on the FOLIO correction pairs and the miniF2F history pairs.

**Stage 3:**

- **What:** law (SARA) and maths at n = 180, H3 in everyday language, and H4.

**Drop order if helper time runs out:**

1. Debate.
2. Random-scene.
3. Repeats.
4. H3's 300 point.
5. Stage 3's maths domain.

Stage 1's two contrasts are never dropped. Any test that has not reached its pre-registered n is
exploratory.

**Harness.**

- `eval/harness.mjs` writes one prompt file per helper run, plus a manifest.
- Helpers are toolless agents.
- Each transcript is stored with its hash in `eval/transcripts/`.
- The scorer is offline.
- Models: Opus 5.5 as proposer, Haiku 5.5 as weak judge.

## 5.9a Free recruitment of people (replaces the paid pilot)

Recruitment starts after the app is live. Nothing is paid.

- **The judging page.** A "judge scenes" mode in the live app, with three parts:
  - a consent screen that states the purpose, that answers are anonymous and that the person can stop
    at any time;
  - a 15-minute session;
  - the crossover assignment by a fixed seed.

  No personal data is collected beyond an optional contact address.
- **Channels.** These are free to use, and E posts from E's own accounts: logic, law and philosophy
  communities, the Lean Zulip, Hacker News "Show HN", Mastodon, and E's personal and university
  contacts. I draft each post, and E approves and publishes it.
- **Second experts.** One lawyer and one mathematician, asked as volunteers through the same channels,
  for about 3 hours each.
- **Targets and timing.** At least 12 lay people for H1-L, and 1 expert per domain, within 4 weeks of
  launch. If the targets are not met, H1-L and the expert-based parts of H1-Q are "not established".
  The report says so.
- **Earning back.** Nothing is borrowed. If a domain name is ever bought (optional, under £10), the
  app can carry a voluntary "support this" link, so that it can earn the cost back.

## 5.10 Order of work, with the referee at each milestone

1. **Correctness:** rows 1–4, plus the items carried over. Then the referee. (Row 13's core-Lean part,
   the theorem about orders with a midpoint, is done; its z3 part moves to step 3 with z3 itself.)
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
- **Helper time runs short.** Stages and the drop order apply. Whatever is reached is reported, and
  the rest is exploratory.
- **No volunteers or experts.** The claims that need people are "not established". The app ships
  regardless.
- **Money.** Total spend is capped at £10. No study step requires payment.
- **H2 or H6 fails.** The top claim is not made.

## 5.12 The 14 build changes, with acceptance tests

| # | Change | Acceptance test | Status |
|---|---|---|---|
| 1 | CI writes `lean-status.json`. The app's Lean strings (`app.js:155`, `:513`, `:517`, `:530`) read it. Eval claims are added to the Lean job. | A test that every Lean string reads the file; one theorem per reading per world; CI green including the eval claims. | Done in milestone 1; see 4.12 in `docs/4-design.md`. |
| 2 | The artefact check re-checks above the bound (as built: each sort one size up, then all sorts at double and four times the bound; see 4.12). The Kleene engine and Mathlib-in-CI are dropped, and the README says so. (The degenerate lint moves to row 6, where it is also listed.) Every route has a tested example or `built: false` shown in the room. `bench` is removed. The delete-a-route test. The README and 4.12 are written from the code. | Route coverage, the delete-a-route test, every CLI command. | Done in milestone 1; see 4.12 in `docs/4-design.md`. |
| 3 | Pieces are searched to the bound. Unsettled pieces are neutral. Hypothesis necessity. The abelian misreading. | No idle piece below the bound; the S3 split comes first. | Done in milestone 1; see 4.12 in `docs/4-design.md`. |
| 4 | `nextQuestion` follows the leader. | The every-student test. | Done in milestone 1; see 4.12 in `docs/4-design.md`. |
| 5 | Persistent steps of every kind. Undo into a bin. | Save, load, rerun and undo tests. | To do |
| 6 | Deontic questions as in 5.5. "Owed now" is replaced by O(φ\|ψ). The degenerate lint. | The two tests in 5.5; the students-piano and smoking-cancer lint. | To do |
| 7 | Views: scale, tickets, timeline, valuation, branches. "View not built" otherwise. | A Playwright render test per view, in CI. | To do |
| 8 | Mutants: `no`, ±1, `<->`, `&`, `<`/`<=`. | A test per family. | To do |
| 9 | Real replay. | Replay equals rebuild at every k, on two examples. | To do |
| 10 | Visual fixes. | Playwright in CI: stable order, overlap at 1280×800 and 390×844, scope-tree folding; grammar fixtures. | To do |
| 11 | Glosses. | No core symbols in any card. | To do |
| 12 | Speed. Measured 2026-12-10, before the fixes, seconds per full run: s12 19.4; group-own-inverse 11.2; tenants-rent 2.0; s06 1.1; all others under 1. After milestone 1 (pieces searched over the whole bound, both directions, artefact re-checks): group-own-inverse 45–55; s12 20–25; tenants-rent 2–3; s05, s06, s08, everything-invertible 0.4–1.1; all others under 0.5. | First question under 2 s on every example and eval claim, z3 initialisation included where used. At most two rooms may exceed 2 s, each under 5 s, with the cause stated. | To do |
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

## 5.16 Map of round 5's required changes

| # | Change | Where |
|---|---|---|
| 1 | Power and multiplicity (blocking) | 5.8: testing rule, H1 power, H2 assumed effects, gatekeeping and power; "top claim exploratory if n is not reachable" |
| 2 | Budget (blocking) | 5.9: corrected arithmetic, about 58,000 calls, about 550 batches, stages, H3 in everyday language only |
| 3 | H6 isolation and prior work (blocking) | 5.8 H6: solver-free refinement arm; 5.2: Jha row corrected, LLM+CEGIS and nl2spec added |
| 4 | Generation under noise (blocking) | 5.6: re-ask first, likelihood admission, seeded-slip test |
| 5 | Lean semantics (blocking) | 5.8 H5: encoded semantics and fixtures; "bounded only" labels |
| 6 | H1-Q (blocking) | 5.8 H1-Q: cost per faithful audited item, non-inferiority, corrected FOLIO gold; second expert in 5.9a |
| 7 | Coverage qualifier (blocking) | 5.1 ladder: "within reach (x%)", with a 50% floor for "every statement" |
| 8 | ε misspecification (polish) | 5.4 |
| 9 | Solver-free labelling and the exact-evaluation arm (polish) | 5.8 H2 arms |
| 10 | Pool deduplication (polish) | 5.8 "Judge and pool" |
| 11 | AmbiEnt reported separately (polish) | 5.8 H2 |
| 12 | Attribution multiplicity and timing (polish) | 5.7 |
| 13 | Model-finding prior art (polish) | 5.2 |
| 14 | Row 1 on `df55e86`; generation prompts as steps (polish) | 5.12 row 1; 5.6 |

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
