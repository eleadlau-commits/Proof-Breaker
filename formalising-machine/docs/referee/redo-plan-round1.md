<!-- Independent referee (fresh agent given only the files), on docs/5-redo-plan.md (first version). Saved verbatim. -->

VERDICT: REDO

# Referee report on the redo plan (docs/5-redo-plan.md), round 2

What I did: read the round-1 report, the plan, the design sections 4.1–4.11 (closely for 4.8), `core/claim.js` (verdicts, `sceneKey`, `applyVerdicts`, `nextQuestion`, `makeResidual`), `app/propose.js`, the claim format (examples, `eval/claims/s12.json`) and `eval/sentences.json`. I ran `npm test` (27/27 pass, 12.7 s) and `node cli.js run examples/group-own-inverse.json`, which takes **11.1 s** today with pieces capped at 4. I edited nothing.

Short version: the 13 engineering fixes are mostly concrete and correctly aimed. The novelty answer, "meaning that compounds", is a real direction, but it is specified at the level of a slogan exactly where it is hardest: what a "concept test" is when every verdict is about a whole sentence. The pre-registered study is circular from end to end, and its bars are met by how the study is built, not by the idea. As written, the plan cannot show that the machine's step change is as good as the LLM step change, and it does not claim a result that would.

---

## A. Correctness and soundness of what is promised: **adequate**

Sound:
- Change 1 (Lean finite mode, plus `lean-status.json` that all UI strings read) and the per-world theorem test fix the round-1 overclaim at its root.
- Hypothesis necessity for valid readings (change 3) is the right replacement for mutation-idle on theorems.
- Measuring the surrogate's `epsilon` from sampled re-asks is the right shape.

Unsound or self-contradictory as promised:
1. **Transferred verdicts are not semantically valid as specified.** In this engine a verdict is a judgement of a *whole reading of a whole sentence* on a scene (`applyVerdicts` evaluates `r.ast` on `v.scene`). A "doesn't count" on clause 3's scene says clause 3's reading is wrong. It does not say *which concept* made it wrong. The plan files that verdict under a concept ("by" for a deadline) and replays it on clause 17 "exactly as if the person had answered here". That is a credit-assignment error. It holds only when the verdict's scene is a minimal pair that differs in that concept alone, and the plan never says so.
2. **Translated scenes are partial.** A scene over a concept's signature, translated into a new claim, leaves every symbol of the new claim that is not bridged uninterpreted. The new reading's answer is then undefined, or it depends on how the gaps are filled. The plan needs a three-valued rule: yes for all completions, no for all completions, otherwise no transfer. That rule costs a solver call per test per reading, and neither the rule nor its cost is mentioned.
3. **Sense stability is assumed.** "by" in a rent clause and "by" in a notice clause may be meant differently even by one speaker. The plan has no scope for a concept (speaker, document, organisation), and no test for when transfer *harms*. "Re-run on every library change" makes settled clauses change after the fact. There is no versioning, no record of which clauses changed, and no step shown to the person.
4. **Internal contradiction between changes 3 and 12.** Searching pieces to the reading's own bound (6 for the group) makes the slowest room slower. It is already 11 s with pieces at 4. The same plan promises the first question in under 2 s for that room. Streaming may rescue the first question, but the plan should state that the size-6 split (the abelian misreading) is the first question and give its measured time.
5. **"Bridge" already means something else.** `claim.bridges` already exists in the format and the engine (context axioms, `core/claim.js:52`, `lean.js:196`). The plan reuses the word for concept instantiation without saying so.
6. Change 13: "density holds in any order with a midpoint operation" is a hypothesis restated as a theorem. That is acceptable as the referee allowed, but the room must not present it as a proof about ℚ. Also, "inconsistent, or needs an infinite domain" cannot be told apart by bounded search. Say so in the room.

## B. Does the plan answer each of the 14 changes concretely? **adequate**

| # | Status | Problem |
|---|---|---|
| 1 | Concrete | Good. Add: a CI step that fails the build if any UI string mentions Lean without reading the status file. |
| 2 | **Vague** | "Route records that promise unbuilt engine features are corrected" does not say whether the artefact check, the Kleene engine, Mathlib-in-CI and junk lint are built or dropped. The referee's C finding (no worked, tested example for the epistemic, imperative, question, performative and metaphor routes, or an honest "listed, not built") is not answered anywhere. |
| 3 | Concrete | Conflicts with 12 (see A4). |
| 4 | Concrete | Good. |
| 5 | Concrete | Good. Add an undo/bin and a trail step for each transfer, surrogate verdict and rejected transfer (the plan mentions only the last). |
| 6 | Mostly concrete | The promised questions were Allowed / Required / Owed-now. The plan swaps in "Was the rule kept?", and gives no derivation of "required" from the dyadic preference relation. The lint is specified. No acceptance test is named (students-piano and smoking-cancer must stop offering their degenerate scenes). |
| 7 | **Unmeasurable** | No example per view, no test, no screenshot criterion. |
| 8 | Concrete | Good. |
| 9 | **Hedged** | "...otherwise it is relabelled" leaves an exit. Pick replay, and give a test: the state at step k equals the state rebuilt from the first k steps. |
| 10 | **Unmeasurable** | No overlap check, no viewport list, no test of element order. Stable order is testable (sort index, constants first) and should be tested. |
| 11 | Concrete | Good. |
| 12 | Concrete, but in tension with 3 | Give numbers for every example, not two. |
| 13 | Concrete | See A6. |
| 14 | **Partly dodged** | The referee asked for F(1) or F(3). F(1) was *training or tuning the proposer on verdicts, measured as proposer faithfulness rising with judged scenes*. The plan replaces it with prompt-conditioning plus a question-count curve, which is a different and weaker quantity. F(3) is demoted to a "stretch" that depends on whether a fetch works. Neither requested result is committed to. |

Also not answered from round 1: A8 (the pets-animals split that is never informative, and the room that keeps asking about a reading that can never hold), the M2 acceptance test ("a seeded single-reading error caught through questions alone"), the Home coverage value read from localStorage, and the Checks panel's per-"none" certificate listing.

## C. Can the user discover every step and why each judgement is made? **adequate**

Gains: trail persistence, real replay, explanations by gloss, "settled by your verdict on clause 3, scene 2".

Missing for the new machinery, which adds the most opaque judgements in the system:
- **Why a concept was matched.** Who proposed the bridge, on what evidence, and what the alternatives were. Matching is the proposer's judgement and must be a stated, challengeable step.
- **Why a transferred verdict applies.** Show the original scene beside its translation, and which symbols were left open and how they were completed (A2).
- **Why the surrogate answered as it did.** Both instances' answers, their confidences and their stated reasons. Show the measured error rate at the moment it is used, and allow the answer to be overruled in one click.
- **A concept page.** Each library concept's candidate senses, its judged tests, which clauses depend on it, and what would change if one verdict flipped (impact analysis before a library edit, not silent re-running afterwards).
- **Disagreement scenes** need the readings each party implies, rendered in glosses. The plan says this but does not specify the view.

Without these, compounding makes the machine *less* discoverable as it grows: answers arrive from elsewhere with no account of why.

## D. Feasibility and grounding in the existing code: **adequate**

Buildable on this engine: verdict records with scenes and `sceneKey`, soft elimination with `epsilon` per layer, the compile tool that returns problems (`propose.js`), and layers on verdicts. A library that holds judged scenes and replays them is a small extension.

Underspecified to the point of blocking:
1. **What a concept is in the format.** Possible answers: a named `definition` with candidate bodies; or a choice point shared across claims; or a signature plus scenes. The simplest *sound* design is neither "signature plus scenes" nor scene translation. Make a library concept a **shared choice point**: a named predicate definition with candidate bodies (e.g. `by(t,d) := t <= d` | `t < d`). Its tests are scenes judged on *that definition's atom alone* (a concept-local question: "rent paid on the 1st: was it paid by the 1st?"). New claims *reference* the definition instead of being translated onto it. Transfer then becomes exact posterior sharing over candidate bodies, with no partial scenes and no credit assignment. The plan should choose this or argue for something else.
2. **Scene kinds.** Facts scenes (defaults: `follows`, `minimise`, `fixed`, hidden predicates) and outcome scenes (deontic preference) depend on the context items and the minimisation set. A translated facts scene is valid only if the context translates too. Not addressed.
3. **The model harness.** The proposer exists only in the browser (`window.claude`). The study needs many offline model calls (writer, proposers, simulated speaker, checker, surrogate ×2) with fixed seeds and logged transcripts. The plan names no harness, no model versions and no budget.
4. **What the simulated speaker can and cannot measure.** It *can* measure question counts and convergence *given a consistent, fully specified key*. It *cannot* measure whether humans can judge the scenes, human slip rates (the true `epsilon`), when people answer "Can't tell", fatigue, or sense drift across a document. Above all, it cannot measure whether a human's meanings actually stay stable across clauses, which is the premise of transfer. When the prose key underdetermines a scene, the speaker invents an answer, and that inflates agreement. The plan never states these limits.

## E. Measurement design: **weak**

1. **The circularity is total.** One model family writes the lease, writes the key, proposes the formalisations, simulates the speaker, spot-checks the speaker, plays both surrogates, and (in 4.8) judges. The surrogate arm's "error rate" is measured by re-asking the simulated speaker, so it is model-versus-model agreement on the model's own key. It says nothing about a human's meanings. The surrogate and the speaker share priors, so the surrogate arm will look excellent by construction.
2. **The bar is met by construction.** The lease is commissioned "with recurring concepts", and its key is written by one author who will use each concept in one consistent sense. Any memoising system then halves the questions on clauses 11–30. The study cannot fail on the dimension it reports. It contains no clause where transfer *should not* apply (sense shift), so harm is never tested. "Agreement no lower than alone minus 5 points" *permits* a 5-point loss in faithfulness in exchange for fewer questions.
3. **The baselines are weak.** "Alone" is today's machine, a straw man. The decisive ablation is missing: **the LLM proposer given the whole document plus all earlier clauses' verdicts in its prompt** (in-context memory, no executable library), with and without the surrogate. Without it, the study cannot tell "executable meaning tests compound" apart from "an LLM with a transcript remembers". The second matters little for novelty.
4. **"Agreement of the leading reading with the key" is not defined operationally.** The key is prose. Something has to decide whether a formula matches it: a labeller (a model again?), or gold formulas. Undefined.
5. **n is far too small.** One synthetic document of 30 clauses, one run, no seeds, no confidence intervals, no significance test. The held-out arm (20 unrelated sentences) can only show "no effect", which is uninformative.
6. **F3 is optional.** The only external, non-circular test of catching faithfulness errors is a "stretch" that can be skipped. The environment has outbound HTTPS through a proxy, so "if it can be fetched" should be checked now, not left open.
7. The 4.8 evaluation, still unrun, is circular in the same way: a model judge given the intended-meaning prose. It should be redesigned together with this study.

What a valid study needs:
- **External keys** not written by the model family:
  - **SARA** (Holzenberger et al. 2020: US tax statute sections, an expert Prolog formalisation and hand-written test cases with answers). The test cases are a ready-made human key for scenes.
  - **Catala's** published formalisations (US Section 121, French family benefits) as gold formulas.
  - For maths, published misformalisation sets (ProofNet and miniF2F corrections, the audited "Beyond Compilation" statements).
- **Several documents** (at least 3–5 real leases or statute sections, by different authors), with **planted and natural sense shifts** to measure wrong-transfer rate.
- **The in-context-memory baseline.**
- **A non-inferiority bar for faithfulness** (no loss beyond the confidence interval), not "minus 5 points".
- **A small human pilot** (even 5 people) that measures the cross-clause sense-stability premise and the real `epsilon`, with the simulated-speaker results reported explicitly as an upper bound.

## F. Novelty versus the LLM step change: **weak**

**What is genuinely new against prior work:**
- Making lay-judged scenes the *unit of meaning* that persists and is re-run across claims and logics (classical, default, deontic in one "what follows" relation).
- Concept-level meaning tests, with provenance, that a non-expert extends by judging pictures.
- Disagreement scenes between two people's verdict layers. I know of no exact precedent for this in legal formalisation tools.

These are real.

**Why it is incremental as planned:**
- *Library learning that compounds* is DreamCoder / LILO / Stitch, and in specification work, reusable vocabularies and modules: Catala modules, Logical English vocabularies, LegalRuleML ontologies, Cyc / FrameNet senses.
- *Tests that accumulate and gate generation* is test-driven code generation (TiCoder, CodeT, AlphaCode-style filtering).
- *Asking only where uncertain, with a model as a cheap oracle* is standard active learning and LLM-as-annotator with escalation.
- *Distinguishing examples* is Jha et al. and clarification-question semantic parsing.
- *User-specific memory of interpretations* is personalised semantic parsing.

"Meaning that compounds" combines these. The curve it promises (questions fall as concepts recur) is a **memoisation curve**. Any cache shows it on a document written to recur. LLMs were a step change because of **generalisation to unseen tasks from one mechanism that improves with scale**, not because of reuse. Today the plan's mechanism transfers only to the *same* concept, and only through a bridge the proposer must get right.

**What would get it there (one or more, each measured):**
1. **Generalisation, not reuse.** Show that verdicts on concepts X₁…Xₙ improve formalisation of *unseen* concept Y. Train a scene-verdict predictor (or tune the proposer, the original F1) on accumulated (scene, reading, verdict) records, with the solver as a free label source. Report held-out accuracy on *new concepts* rising log-linearly with judged scenes. That is the LLM-shaped result.
2. **A capability claim nobody can make today.** Non-experts using the room produce formalisations of real statute or lease text that match expert gold (SARA, Catala) at a rate comparable to expert formalisers, in a fraction of the time. That would be "formalisation democratised" in the way LLMs democratised code.
3. **A measured win on real compiled-but-wrong statements** (F3, made core): the room's catch rate against a strong LLM judge given formula and statement, on a published misformalisation set, with McNemar's test.
4. **Document-scale conflict discovery** on a real statute or lease: all cross-clause conflicts, each with a smallest scene a tenant can judge, validated against expert annotation.

Until (1), or (2) and (3) together, show results, the honest claim stays: "an integrated, lay-judgeable verification loop with reusable meaning tests". That is valuable, and it is not as good as LLMs as an innovation.

---

## Required changes

1. **Define the library concept formally in `ufm/2`.** Adopt shared definitions with candidate bodies, and concept-local judged scenes, as the unit of transfer (or justify another design). Specify how transfer works for partial scenes, facts scenes and outcome scenes. Rename the plan's "bridge" so it does not collide with `claim.bridges`.
2. **Solve credit assignment explicitly.** A sentence-level verdict becomes a concept test only through a minimal pair that differs in that concept alone, or through a concept-local question asked directly. Otherwise it stays local to the claim. Add a test: a verdict caused by a different concept is never transferred.
3. **Scope and version the library.** Scope each concept to a speaker, document or organisation. Record every library change as a step. Show an impact preview (which clauses' leading readings would change) *before* applying a change. Add a test where one word is used in two senses in one document and is not merged.
4. **Make every new judgement discoverable.** Bridge or concept matches as stated, challengeable proposer steps. Both surrogates' answers, confidences and reasons, plus the error rate in use. A concept page with its tests and dependants. Transfers shown as original scene beside translated scene.
5. **Redesign the study to remove circularity.**
   - Use external keys: SARA's statutes and test cases, Catala's formalisations, at least one real lease. Add planted and natural sense shifts.
   - Use a different model family for the speaker and surrogate than for the proposer, where possible, and state the remaining shared-prior risk.
   - Define "agreement with the key" operationally, against gold formulas or SARA cases.
   - Add the **in-context-memory LLM baseline**.
   - Use several documents and seeds, with confidence intervals.
   - Replace "minus 5 points" with non-inferiority within the confidence interval, and report the wrong-transfer rate with a bar (for example at most 2% of transferred verdicts wrong).
6. **State the simulated speaker's limits in the plan,** and run a small human pilot (5 people, a single lease section) that measures sense stability across clauses and the real `epsilon`. Report simulated results as an upper bound.
7. **Make F3 core, not a stretch.** Check now whether a published misformalisation set can be fetched (outbound HTTPS exists). Commit to the comparison against an LLM judge with McNemar's test.
8. **Commit to a generalisation measurement** (F(1) or the cross-concept curve described under F). Without it, change 14 is not answered.
9. **Resolve the conflict between changes 3 and 12.** Publish measured times per example after raising the piece bound, and make the size-6 split for the group the first question.
10. **Give changes 2, 7, 9 and 10 acceptance tests.**
    - 2: say for each of the artefact check, the Kleene engine, Mathlib-in-CI and junk lint whether it is built or dropped, and give each listed route (epistemic, imperative, question, performative, metaphor) a tested example or a "listed, not built" in the room.
    - 7: one example and one render test per view.
    - 9: a replay-equals-rebuild test, with no relabel exit.
    - 10: a stable-order test and an overlap check at named viewports.
11. **Answer the round-1 items the plan omits:** A8 (the pets-animals split), the M2 acceptance test, Home coverage computed rather than cached, and the Checks certificate listing. Specify the Allowed / Required / Owed-now derivation from the dyadic relation.
12. **Name the offline model harness:** models, versions, seeds, transcripts stored, budget.

## Better ideas

- **Concept-local questions are themselves the product.** "Rent paid at 23:59 on the 1st: paid by the 1st?" is easier for a lay person than a whole-clause scene, transfers cleanly, and turns a lease into a short glossary that is checked by its own tests. It is the natural lay counterpart to Catala's definitions.
- **Use SARA's test cases as scenes,** rendered through templates. It gives a human key and a direct comparison with an expert formalisation in one dataset.
- **Expected-human-accuracy × information gain** for choosing splits (round-1 idea F7) fits naturally once concept-local questions exist. It is a new, measurable optimisation target.
- **Disagreement scenes across documents:** run a landlord's library against a tenant's library on the same lease and output the smallest set of scenes that would settle all their differences. That is a negotiation artefact no legal DSL produces.

Memory: I consulted none, and nothing from memory is used in this report.
