<!-- Independent referee (fresh agent given only the files), on docs/5-redo-plan.md version 2. Saved verbatim. -->

VERDICT: REDO

# Referee report on the redo plan, version 2 (docs/5-redo-plan.md)

**What I did.** I read the build review (m1-m5-round1.md), the review of plan version 1 (redo-plan-round1.md), plan version 2, design section 4.8, `core/claim.js`, `core/lean.js`, `core/routes.js`, `examples/tenants-rent.json` and the CI workflow. I edited nothing and consulted no memory.

I also ran some checks myself:
- `npm test`: 27 of 27 pass in 12.5 s.
- `node cli.js run examples/group-own-inverse.json`: 10.1 s.
- tenants-rent: 1.9 s.
- `eval/claims/s12.json`: 14.1 s.
- I tested which hosts the container can reach. huggingface.co, nlp.jhu.edu, zenodo, arXiv, ACL Anthology, Cornell LII and uscode.house.gov are refused by policy. I stopped probing when the proxy asked me to.
- There is no Lean in the container, so I could not check the claim that "Bool predicates fix the rent failure". I also could not see CI.

**Short version.** Version 2 is a real improvement.
- Concepts are now shared definitions with candidate senses.
- Credit assignment goes through concept-local questions or minimal pairs.
- Scope, versions and an impact preview are added.
- SARA, Catala and the misformalisation set replace keys written by the model.
- The in-context baseline is added.
- Most of the 14 build rows now have acceptance tests.

But the plan's central study contradicts the plan's own transfer rules. Its numbers (tax amounts) need arithmetic the plan has just dropped. It is open to contamination and to leakage through file-reading subagents. And it cannot tell "generalisation" apart from reuse, from format learning, or from the repair loop. The novelty mechanism, a retrieved memory of feedback in the proposer's prompt plus solver repair, is close to published prior art. Even if every bar is met, the result would be a solid paper, not a step comparable to LLMs.

---

## A. Correctness and soundness of what is promised: **adequate**

Sound: concepts as shared definitions (5.2), exact posterior sharing over senses for simple concepts, concept-local questions, refusing to transfer facts and outcome scenes, the scope order from narrow to wide, impact preview before a change, hypothesis necessity for theorems, the rationals wording, and Lean strings read from `lean-status.json`.

Unsound or self-contradictory:
1. **The primary study contradicts 5.2.**
   - SARA cases are facts scenes about a whole section ("Does section 151 apply?"). By 5.2's own rule, facts scenes are never transferred.
   - The machine did not choose these scenes, so they will almost never meet the minimal-pair condition.
   - So in arm (c), the library receives essentially **no executable tests** from SARA. The solver repair on section k can only fire on concepts shared with earlier sections, and SARA sections cross-reference each other heavily (§152 "dependent" is used by §151, §2 and §63, for example). That is reuse, the thing round 2 called a memoisation curve.
   - Everything else in (c) is retrieved text in the prompt, as in (b). The plan never says what a SARA case becomes in the library.
2. **Numbers.** SARA's cases turn on dollar amounts, thresholds and tax computations, and about half its answers are numeric.
   - The engine grounds to SAT over small finite sorts (bounds up to about 6), with no integer arithmetic.
   - Row 2 **drops** the cut-off artefact check, which is exactly what makes bounded arithmetic honest.
   - 5.11's "numeric answers are compared as exact values on small domains" is not grounded. $3,000 does not fit on a small domain. Either most of SARA is "reported as not fitting", or numbers are scaled down without an artefact check, which is unsound.
3. **Concept-local scenes are exact only for trivial concepts.** "The scene contains only the concept's arguments" works for `by(x,y) := x <= y`. A real concept's body reads other predicates: "dependent" reads residence, support, age and relationship, and "onTime" reads `paid` and `first`. A test must then interpret the concept's whole closure signature, and nested concepts need joint senses. That brings back the partiality and the joint posterior that 5.2 claims to have removed.
4. **Credit assignment is valid only on condition.** A minimal-pair verdict implies a sense only if the rest of the reading is right. If the person's true reading lies outside the candidate set (a different scope combined with the "incl" sense, say), the "no" is wrongly filed under "excl". This needs:
   - conditional provenance on each test;
   - a missing-sense flag when every sense is eliminated;
   - a rule for telling a slip (`epsilon`) apart from a sense shift. Under soft elimination, a conflict can be either. 5.3 always proposes a split.
5. **The deontic derivations in row 6 are wrong.**
   - "Allowed: no *allowed* outcome is strictly better" is circular. It presumably means a best outcome under the preference relation.
   - Single-outcome Allowed/Required questions **cannot split the rent example's own choice point** (survives vs lapses). Readings A and C have the same best set: on-time payment. The distinction lives only in the conditional obligation O(pay late | 1st missed).
   - "Still owed now = not yet met at t" is descriptive, not normative. It is the same on both readings.
   - The plan needs the conditional question: "The 1st has passed unpaid. Is paying late now required?" That is the best outcomes among those where the 1st was missed.
6. **Row 1's present-tense "this fixes the rent failure" is unverified.** In `lean.js:115`, defined predicates stay Prop-valued, so `decide` on readings that use definitions still goes through instance search (`decExistsFin`). The CI also installs `lean4:stable`, which is unpinned, so CI can break when the toolchain moves.
7. **F3 against Mathlib-dropped.** ProofNet, miniF2F and "Beyond Compilation" statements live in Mathlib, over ℝ, ℕ and topology, while Mathlib-in-CI is dropped. The plan does not say:
   - how a Lean statement becomes a `ufm` claim, or who translates it (a model could silently "fix" the error);
   - how infinite carriers are handled.
8. **The 5.1 framing overclaims.** "Adds the claim that would put the machine in the LLM's class": the bars would not establish that, even if met (see F).

## B. Does it answer the 12 round-2 changes and the 14 build changes? **adequate**

**Round-2 changes:**

| # | Status | Remaining problem |
|---|---|---|
| 1 | Mostly answered | Closure signature and nested concepts are unspecified (A3). It does not say how readings are generated automatically from several shared choices, or the cost: k concepts give 2^k readings, each run separately. |
| 2 | Answered, conditionally | Conditional validity, missing sense and slip versus shift (A4). |
| 3 | Answered | Shifts that cause no conflict go undetected, so wrong merges are silent. The month test only shows the case where the senses conflict. |
| 4 | Answered for the library | Two new judgements are untraceable: which memory records were retrieved into the proposer's prompt and why, and each repair round (failing test → change). See C. |
| 5 | **Partly** | External key: yes. Contamination: not addressed. Leakage through subagents: not addressed. Non-inferiority: only for the lease. Wrong-transfer bar: no upper confidence bound. Several documents: SARA is one statute family. The 4.8 evaluation (a model judge given the prose meaning, which round 2 E7 called circular) is untouched. |
| 6 | **Partly dodged** | Limits are stated. The pilot "runs when E has the people", with no commitment and no fallback. |
| 7 | **Partly** | Access is checked and the comparison is committed. Feasibility (A7) and the scoring protocol are vague, and the protocol leaks: if the room is given the corrected statement, finding a split is trivial. |
| 8 | **Answered in form, not in validity** | See E. |
| 9 | **Partly** | The tests are right. Round 2 asked for measured times to be published now; the plan defers them to 4.12. It is not known whether S3 can be found and shown in under 2 s. |
| 10 | Answered | Row 2 keeps a "listed, not built" exit, which round 2 allowed. Row 7 builds 4 views and says nothing of branches or the other promised views. The overlap check needs a named headless browser. |
| 11 | Answered | The derivations are wrong (A5). |
| 12 | **Partly** | "A .mjs writes prompts, subagents answer" leaves the session doing the orchestration by hand. Sampling is non-deterministic: the seeds are only section orders. **Subagents in this container can read the repository**, including SARA's gold Prolog, held-out cases and keys. No sandbox is specified. |

**Build changes:**
- Rows 1, 3, 4, 5, 8, 9, 11 and 13 are concrete.
- Row 2: dropping the artefact check conflicts with SARA and F3 (A2, A7).
- Row 6: wrong derivations (A5).
- Row 7: views beyond four are not addressed.
- Row 10: no test for folding the scope tree.
- Row 12: "every example" is ambiguous about the eval claims. s12 (14 s), which the build review named explicitly, must be included.
- **Row 14's acceptance is "the studies run", but every data host is blocked and the plan only says "until then, specified but not run".** The plan should name the exact hosts and URLs and ask the owner to allow them now. Otherwise change 14 may never be answered.

## C. Discovering every step and why each judgement is made: **adequate**

Strong for the library: the concept page, matches as stated and challengeable steps, transfers with links to tests, surrogate answers with reasons and the error rate in use, one-click overrule, undo into a bin, real replay, and glosses with no symbols.

But the mechanism that carries the novelty claim is the least discoverable part of the system. A proposer conditioned on 40 retrieved records gives no account of *which* record caused *which* choice. Needed:
- **The retrieval set as a step:** the records, their similarity scores and why each was retrieved.
- **An ablation-based attribution per choice point:** re-propose without each retrieved record, or without each group, and report which records the choice depends on. This is cheap with a small number of records.
- **Each repair round as a step:** which test failed, what changed, and the gloss before and after.

Without these, "the machine got better" becomes "the model's prompt changed", which the user cannot inspect.

## D. Feasibility and grounding in the existing code: **adequate**

Grounded:
- The engineering rows.
- Choice points already exist (`choices`, with each reading tagged by options), so shared senses are a natural extension. Note that today tenants-rent encodes "by" as two predicates (`onTime` and `early`), not as one definition with two bodies.
- Soft elimination already exists.

Not grounded:
- SARA numerics (A2).
- Translating SARA cases into facts "checked against SARA's Prolog facts". That needs a Prolog-to-`ufm` mapping that no one has specified.
- Catala to `ufm` (who translates it, how money and dates are handled, and the code is hosted on github.com, which is blocked).
- Lean/Mathlib statements to `ufm` (A7).
- The harness sandbox (B12).
- The cost of automatic reading generation.
- The 2 s goal for the group room after raising the piece bound. Today it takes 10 s with pieces capped at 4.

## E. Measurement design: **weak**

1. **SARA is misused.** It is a key for *legal outcomes judged by experts*, which is fine for faithfulness. But:
   - none of its cases is a verdict on a scene the machine chose;
   - none can enter the library under 5.2 (A1);
   - none is a lay judgement.

   So the primary study tests neither the room's questions nor lay verdicts. Arm (d) ("questions answered from training cases") does not say *whose* training cases. If they are section k's, it is supervised on the target and is not generalisation. If they are not, almost no question is answerable.
2. **Contamination.** SARA (2020, with gold Prolog on GitHub), Catala and the misformalisation sets are almost certainly in Opus's training data. Arm (a) may already reproduce the gold, which leaves a ceiling with no room for +10 points.

   Remedy: perturbed or nonce versions of the statute (renamed terms, shifted thresholds and dates, a technique used in earlier LLM statutory-reasoning work), checked by re-running SARA's own Prolog on them. Also measure the headroom of arm (a) in a pilot before fixing the bar.
3. **Leakage through subagents** (B12). The proposer and surrogates must run with no tool or file access, or in a directory without the gold.
4. **Generalisation is not identified.** A positive slope can come from four sources:
   - (i) reuse of cross-referenced definitions;
   - (ii) learning the format and case style;
   - (iii) the repair loop;
   - (iv) genuine transfer of meaning.

   Required controls:
   - **A placebo memory:** the same records with the verdicts shuffled or flipped. If (c) with real verdicts does not beat (c) with placebo verdicts, nothing about *meaning* was learned.
   - **(b) plus repair:** the in-context memory with the same solver repair. Otherwise (c) beating (b) may be only test-driven repair, which is known (Self-Debugging, LEVER, Logic-LM).
   - **A concept-disjoint score:** score generalisation only on cases whose concepts do not appear in memory, with the dependency graph of SARA's sections made explicit. Report reuse separately.
   - **Equal information:** state whether (c) also gets the statute text that (b) gets.
5. **Statistics.**
   - The unit of generalisation is the section, and there are 9, of very different difficulty. Five random orders cannot separate position from section identity.
   - Use a learning-curve design: for each target section, random memory subsets of sizes 0, 1, 2, 4 and 8 sections, with several draws. Fit a mixed model with section fixed effects and a hierarchical bootstrap (sections, then cases).
   - Held-out cases per section are about 10 to 25, so "+10 points" is 1 to 3 cases. Do a power analysis.
   - The decisive bar, "(c) beats (b) with its interval above 0", has no minimum effect size. A 1-point win would "pass".
   - Use SARA's official train/test split and say so.
6. **Wrong transfer at ≤2% needs an upper 95% bound and a minimum count of transfers.** With 50 transfers, 1 error has an upper bound of about 10%.
7. **F3's scoring protocol** must forbid the room from seeing the correction. A catch should mean: the room's own readings, proposed from the informal text alone, include one equivalent to the correction within the bound, *and* the question it asks separates the wrong formula from it. The LLM judge must be the same model, with the same informal text.
8. **"Every statement" is measured only on law and maths, and the maths part may be infeasible.** External keys exist for everyday language and logic: AmbiEnt (ambiguity with written disambiguations: a direct key for *readings*), FOLIO / P-FOLIO (gold first-order formulas written by experts, with known annotation errors that the room could catch) and FraCaS. None is used.
9. **4.8 is still circular** (a model judge) and is not reconciled with 5.5.
10. **The lease study** is labelled correctly as an upper bound. Good.

Can the generalisation claim be shown with in-context memory? In principle yes: in-context learning can generalise. But it can only be *attributed to judged meaning* with the placebo, repair-matched and concept-disjoint controls. And a curve over at most 8 sections of memory cannot show the scaling behaviour that made LLMs a step change.

## F. Novelty versus the LLM step change: **weak**

Against prior work:
- **5.5's mechanism (user feedback on interpretations kept in a memory and retrieved into the prompt) is MemPrompt** (Madaan et al. 2022) and teachable reasoning systems (TeachMe, Dalvi et al. 2022).
- **Retrieval-augmented autoformalisation** exists, for example dependency-retrieval autoformalisers (2024–25).
- **Solver or test feedback repair** is Logic-LM, SatLM, LINC, Self-Debugging, LEVER, CodeT and TiCoder.
- **Libraries of concepts** are DreamCoder, LILO, Stitch and ReGAL. Note the cautionary result "Library Learning Doesn't" (Berlot-Attwell et al. 2024): learned libraries were rarely actually reused. That is the exact risk here, and it needs the placebo control.
- **Legal definitions with tests** are Catala modules, Logical English vocabularies, L4 and Blawx.
- **LLMs writing Prolog for SARA** have been studied already. The plan does not position itself against those results.
- **Clarification and active learning** are clarifying questions in semantic parsing, CLAM and ClarifyGPT.

What is genuinely new:
- Lay-judgeable, executable meaning tests whose *exact* posterior over senses is shared across claims and across logics (classical, default, deontic in one "what follows" relation).
- Concept-local questions.
- Scope, version and impact control on meanings.
- Disagreement scenes between two scopes.

These are real and valuable: an excellent systems contribution. But the plan's best case (+10 points on a third of 9 tax sections, in context) is an incremental ML result. LLMs were a step change because of one mechanism that does an open-ended class of tasks it was not built for, improving smoothly with orders of magnitude of data. Nothing here is measured across orders of magnitude, across domains, or with people.

What would get it there (each item measured, all compatible with this environment once hosts are allowed):
1. **A meaning-data flywheel with a scaling curve.** Proposers generate readings, the solver produces distinguishing scenes, and surrogates judge them, with humans on a calibrated sample. This yields 10² → 10⁴ verdict records. Then show held-out faithfulness on *external* keys rising log-linearly with records, across at least 4 domains (SARA perturbed, FOLIO/AmbiEnt everyday, miniF2F-style finite algebra and combinatorics, and one science set), using retrieval at scale. Fine-tuning is not available, so say so and show the curve with retrieval. This is the LLM-shaped result.
2. **Cross-domain transfer.** Meaning records from law improve everyday or maths formalisation and the reverse, against placebo memory. This would support "one mechanism for every statement".
3. **Democratisation result.** Non-experts using the room reach expert-gold faithfulness (SARA Prolog, perturbed; Catala) at a comparable rate, in less time than the experts. This needs the pilot made real: 5 to 10 people, committed, with a date.
4. **F3 made feasible.** Restrict to the subset of statements expressible as finite structures, or add a Lean/SMT stage for parametric scenes. Report the catch rate against the same LLM as judge, with McNemar's test.

---

## Required changes

1. **Make SARA and 5.2 consistent.** Say exactly what a SARA case becomes in the library. Either:
   - define concept-local tests derived from SARA's Prolog definitions (gold senses per concept, cases restricted to the closure signature of each defined predicate); or
   - concede that SARA tests in-context memory only, and redesign the primary study so it exercises transfer of judged scenes.
2. **Solve numbers before using SARA.** Either restore the cut-off artefact check, or add integer arithmetic (a bit-vector or SMT backend), or restrict to the entailment cases with no arithmetic and state the count. Do not "drop" the artefact check while promising numeric answers.
3. **Specify concept closure:** test scenes over the closure signature of the concept's definition, joint senses for nested concepts, the cost of generating readings from k shared choices, conditional provenance on transferred tests, a missing-sense flag, and a rule for slip versus sense shift.
4. **Fix the deontic derivations.** Non-circular Allowed/Required, plus the conditional question O(B | A) ("the 1st has passed: is paying late required?"). Add a test that this question splits survives from lapses on tenants-rent.
5. **Identify generalisation.** Add:
   - a placebo memory (shuffled verdicts);
   - a (b)+repair arm;
   - concept-disjoint scoring, with SARA's cross-reference graph and reuse reported separately;
   - equal information across arms;
   - the learning-curve design with section fixed effects and a hierarchical bootstrap;
   - a power analysis;
   - a **minimum effect size** for the decisive comparison;
   - an upper confidence bound for wrong transfer.
6. **Control contamination and leakage.**
   - Perturbed or nonce statute variants, re-labelled by SARA's own Prolog.
   - A pilot that measures the ceiling of arm (a) before fixing bars.
   - Proposer and surrogate subagents with no file or tool access, or a sandboxed directory without the gold.
   - Sampling settings and repeat runs.
7. **Make F3 feasible and leak-free.** Name the subset that the finite engine (or an added Lean/SMT stage) can express, and say who translates Lean to `ufm` and how that translation is checked. The room must never see the correction. Use the same model as judge.
8. **Cover "every statement" in measurement.** Add at least one external key for everyday language (AmbiEnt, FOLIO/P-FOLIO or FraCaS), with no seeded errors from the model family.
9. **Commit the human pilot,** with a date and a minimum of 5 people. Measure sense stability across clauses, the real `epsilon` and lay agreement with expert gold. Redesign 4.8 so it is no longer a model judge given the prose meaning.
10. **Traceability for the memory:** retrieval sets as steps, attribution by ablation per choice point, and repair rounds as steps.
11. **Ask for data access now.** List the exact hosts and URLs (SARA, Catala, the misformalisation sets, AmbiEnt, FOLIO) for the owner to allow, so that change 14 can be answered.
12. **Close the loose build rows.**
    - Publish the measured times now. Show the S3 split first, and its time, under the raised piece bound.
    - Include the eval claims (s12) in the 2 s test.
    - Verify the rent fix in CI and note that defined predicates are still Prop.
    - Pin the Lean toolchain.
    - Address the views beyond four (branches and the rest), with a "view not built" flag where they are missing.
    - Add a test for folding the scope tree.
    - Name the headless browser used for the overlap check.
13. **Reword 5.1.** Claim "in the LLM's class" only if the scaling and cross-domain results in F(1) and F(2) are met. State in advance what result short of that would mean.

## Better ideas

- **Use SARA's gold Prolog to derive concept-local tests automatically.** Each defined predicate in the Prolog becomes a concept, its gold sense is known, and small scenes over its closure signature can be generated and labelled by the Prolog. This gives a clean, exact transfer benchmark with a human-authored key.
- **AmbiEnt as the everyday key.** It already gives several readings per sentence with disambiguations, which is exactly the room's choice-point structure. It measures whether the room's splits match what humans consider ambiguous.
- **FOLIO's annotation errors as an F3 analogue for everyday logic.** Published audits have found errors in FOLIO's gold first-order formulas. These are wrong statements that compile, outside maths, within the engine's finite reach, and they avoid the Mathlib problem entirely.
- **Choose questions by expected human accuracy × information gain,** once the pilot gives per-view agreement. This is a new, measurable objective for clarification.
- **Run the placebo-memory control first.** It is cheap and decisive. If shuffled verdicts help as much as real ones, the novelty route through memory is dead, and the plan saves the full study budget.
