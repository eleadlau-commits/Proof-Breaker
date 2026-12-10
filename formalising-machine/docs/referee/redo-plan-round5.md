<!-- Independent referee (fresh agent given only the files), on docs/5-redo-plan.md version 5. Saved verbatim. -->

VERDICT: REDO

# Referee report on the redo plan, version 5 (docs/5-redo-plan.md)

## What I did

I read the build review, the four plan reviews and plan v5, then checked the plan against the code and ran calculations of my own. I edited nothing in the repo and consulted no memory. My scripts are in /tmp/refsim5 and /tmp/refz3c.

**Repo and CI**
- `npm test`: 27 of 27 pass in 15.1 s.
- The last three CI runs are green: `df55e86`, `c919021` and `3eaa44b`.
- `lean-status` appears nowhere in the code or the workflows. The overclaiming Lean strings are still at `app.js:155` and around lines 513–530. So row 1's "To do" is accurate.

**Row 12 timings, re-measured.** They match the plan within run-to-run noise:

| Room | My time | Plan |
|---|---|---|
| s12 | 19.97 s | 19.4 s |
| group-own-inverse | 11.96 s | 11.2 s |
| tenants-rent | 2.15 s | 2.0 s |

**Fisher's exact test (5.7).** All three of the plan's values are correct:
- 5/5 against 0/5: p = 2/252 = 0.0079.
- 5/5 against 1/5: p = 12/252 = 0.048. So does 4/5 against 0/5, so "the smallest attributable difference is 4 of 5" holds.
- 4/5 against 1/5: p = 52/252 = 0.206.

**Slip or shift (5.4).** I re-simulated the marginalised rule (M1 also averaged over which sense is true, 20,000 trials) and reproduced the plan's table:
- False splits: 0.045% at n = 20, 0% at 40 and 0% at 100.
- Detection: 49%, 78% and 96%.
- These detection rates assume each claim is shifted with probability 0.3. With exactly 30% of claims shifted, detection is 60%, 93% and 99.9%.

**Power and budget.** The paired-binary power arithmetic is correct as written: SD 0.4 and 80% power give n = 56 for a 15-point effect and n = 126 for 10 points. The calls-per-item total of 48 and the figure 60 × 3 × 48 = 8,640 are also correct. But see E1 and D1.

**z3 probes**
- Initialisation takes 134 ms.
- nlsat settles simple nonlinear cases at once: negated AM-GM, quadratic roots, a cubic, n² mod 4 = 2, and 7 = n·m.
- **z3 leaves `x/0` uninterpreted** for both Real and Int: the model set `/0` to −1. In Lean, `x/0 = 0`. See A1.

**Deontic route.** I checked 5.5 by hand against the readings in `tenants-rent.json`. The per-(t, m) orders remove the two-tenant cycle. With a never-pays outcome present, O(pays | ¬onTime) is true on reading A and false on reading C.

## Short version

v5 is the best version yet. It answers all 14 round-4 changes, most of them correctly:
- the attribution numbers are right;
- the slip/shift rule is properly marginalised, and its table reproduces;
- the addressee-relative deontic order is correct;
- z3's scope and where it runs are settled honestly;
- a prior-work map, a solver-free arm and a ceiling-breaking hypothesis (H6) are added.

Discoverability is now outstanding.

What remains is mostly in measurement, and one item is blocking:
- **The top claim cannot be established at the planned sample size.** The power analysis ignores both the Holm correction and the fact that the top claim is a conjunction of 15–30 tests. At 60 items per domain, the chance of meeting the H2 bar is 0.02–0.37 even if the machine truly beats every arm by 15 points. H1's 8-point bar has 20% power.
- The budget arithmetic undercounts H3, H5 and the solver-free arm.
- H6 does not isolate the invention from generic iterative refinement. Its prior-work row misdescribes Jha et al., whose loop already generates new candidates from oracle answers.
- The counterexample-guided loop overfits the judge's slips.
- The Lean-to-z3 parser for H5 ignores Lean's semantics of `-`, `/` and `%`. Those are exactly the classic miniF2F misformalisations.

---

## A. Correctness and soundness: **strong**

**Sound (checked):**
- 5.5's per-(t, m) least order. Test 1 holds, and so does test 2 once a never-pays outcome is present.
- `Rat` modelled as `Real` for linear terms only. Ordered divisible groups are elementarily equivalent, so the two theories agree there.
- "unknown" is never shown as "no difference".
- The artefact check at n+1 and at 2n, and its "at most 3" test case.
- The Fisher rule.
- The marginalised likelihood-ratio rule.
- The honest status of every build row.

**Remaining errors:**

1. **The Lean surface parser (H5) has no semantics for Lean's partial and truncated operations.** The whitelist includes `-`, `/` and `%` on `Nat` and `Int`. In Lean:
   - `Nat` subtraction truncates (3 − 5 = 0);
   - `x / 0 = 0` and `x % 0 = x`;
   - `Int` `/` and `%` follow Lean's own rounding convention;
   - `Real` `x / 0 = 0`.

   In z3, division by zero is uninterpreted (verified above), and Int subtraction does not truncate. These operations are where many real miniF2F misformalisations live: truncated subtraction, natural-number division, and coercion placement (`↑`). A naive translation would turn a wrong formula into a right one, or the reverse, in exactly the set H5 measures. The translation must encode these semantics explicitly. It must also add non-negativity for `Nat` variables and make casts explicit. Then the translator needs a fixture suite of known miniF2F misformalisation patterns. `Nat.Prime` "as a bounded predicate" must mark every result that depends on it as "bounded only".

2. **Counterexample-guided generation (5.6) overfits slips.** The engine admits a new reading only if it "agrees with every verdict". The judge errs at rate ε, and the plan models this everywhere else with soft elimination. When all candidates fall below 5% of the prior, a slipped verdict is one of the likeliest causes. Demanding agreement with it then manufactures a wrong reading, which H6 would count as a "faithful reading outside pass@N" only if it happened to be right.
   - Fix: before generation, re-ask the verdicts that no candidate satisfies, or admit readings that maximise likelihood under the ε model.
   - Add a test with one seeded slip.

3. **The slip/shift rule is not robust if ε is misspecified.** At an assumed ε = 0.1, with 2 verdicts per claim, my simulation gives these false-split rates:

   | True ε | n = 20 | n = 40 | n = 100 |
   |---|---|---|---|
   | 0.2 | 1.9% | 1.5% | 0.4% |
   | 0.3 | 14% | 20% | 28% |

   At true ε = 0.3, the rate rises with n. Lay judges on hard scenes may well be near 0.3. Use the per-scope ε estimated from re-asks, and add the misspecified case to the pre-registered tests. This is polish, because the display already shows the ε in use.

## B. Answers to the 14 round-4 changes and the 14 build changes: **strong**

**Round-4 changes:**

| # | Status | Remaining gap |
|---|---|---|
| 1 Attribution | Answered; numbers verified | Fisher is run per choice point with no multiplicity statement, and the plan does not say when the 10 extra proposals run in the live app (polish). |
| 2 Slip/shift | Answered; table reproduced | ε misspecification (A3). |
| 3 Deontic | Answered and correct | — |
| 4 z3 scope, where it runs, timing | Answered | The miniF2F recount is deferred to step 0, which is acceptable while the data is blocked. |
| 5 H5 | Mostly | Haiku is primary, "matched correct" is defined, and the minimum is 60 pairs. But the parser semantics are missing (A1), and the budget's 150 pairs is below 3 sources × 60 = 180 (D1). |
| 6 H2 | Answered in form | One judge, a shared pool of 16, all tokens counted, solver-free and random-scene arms, paired CIs, AmbiEnt's target defined. Two gaps: how a word scenario updates the candidates' weights is unspecified (E5), and the pool is not deduplicated (polish). |
| 7 Top-bar protocol | Partly | The cost ratio is ambiguous and nearly vacuous; "expert-level" has no test rule (E3). |
| 8 Budget | Partly | Arithmetic errors, and n is not tied to a power analysis with multiplicity (D1, E1). |
| 9 Domains | Answered | Science is stated as untested, and FOLIO plus AmbiEnt count as one domain. |
| 10 Item counts | Answered as far as possible | Deferred to step 0, with the rule "a hypothesis is testable only at its powered n". |
| 11 H1-L power | Answered | An internal pilot of 4 people is a thin basis for a variance estimate, but taking the larger of that n and 12 bounds the damage. |
| 12 Prior work and ceiling | Answered in form | The H6 rows misstate the difference (F). |
| 13 Displays | Answered | — |
| 14 Signature-free matching | Answered | Capped at 10⁵ bijections, with a greedy fallback and a rule for arity mismatch. |

**Build changes.** All 14 rows have acceptance tests and honest status. The round-1 items carried over have tests. Row 1 can now also cite the green run on `df55e86`.

## C. Discoverability: **outstanding**

Every judgement the room makes now has a stated display or record:
- concept matches, retrieval sets and repair rounds;
- surrogate reasons;
- the 3 best alternative splits, with their expected information gain;
- replay that equals rebuild, and glosses;
- the slip/shift odds, with ε, n and which claims went to which sense;
- the deontic forced pairs, the closure and why each outcome is or is not Best;
- z3 models rendered as finite scenes, and explanations of "unknown";
- generated readings tied to the verdicts that produced them;
- attribution that can actually reach a finding;
- the study's scoring judgements as records, with each H2 point linked to the scenes behind it.

Two small additions would help but are not blocking:
- store what the proposer was shown in each generation round as a stated step;
- show "re-asked before generation" once A2 is fixed.

## D. Feasibility and grounding: **adequate**

**Grounded:**
- the engine and CI state;
- the timings;
- the z3 behaviour in node;
- the plan to keep z3 out of the artifact;
- Playwright in CI;
- honest risk handling for blocked data and a missing API key.

**Not grounded:**

1. **The budget arithmetic is wrong in three places, and too small once n is set correctly.**
   - **H3.** It specifies 300 training items per domain with up to 8 records each, across 3 domains. That is about 7,200 judge calls before evaluation, not "about 3,000".
   - **H5.** Its own minimum of 60 pairs per source across 3 sources is 180 pairs, not 150.
   - **Solver-free.** Each question needs an Opus call to write the scenario and a Haiku call to judge it. That is about 16 calls, not 8.
   - **n.** With n set for the top claim's power (E1, about 126–180 items per domain), H1, H2 and H6 alone need about 126 × 3 × 56 ≈ 21,000 calls, beyond the 15,000 cap. Without a key, that is about 1,000 subagent batches.

2. **H3 at 300 is likely infeasible in law and maths.** SARA has about 376 cases in 9 heavily cross-referenced sections, so 300 training items that are concept-disjoint from the scored items cannot exist there. The reachable part of miniF2F may be under 300. Say now that H3 is likely confirmatory only in everyday language.

3. **The second expert has no fallback and no recruitment plan.** v4 had a fallback; v5 dropped it. The second expert is needed for law and maths: 60 items per domain, timed and unaided. If no expert is available, H1-Q and therefore the top claim are "not established". Say so in 5.11.

4. Still unbuilt and unestimated: `fol2ufm`, `datalog.mjs`, the Lean subset parser, the concept machinery, the counterexample-guided loop and the coi build. Running the 16-reading pools through the engine also costs time: up to 120 pairwise split searches per item. These are acceptable as step-3 work, but no time estimate is given.

## E. Measurement design: **adequate**

Good, and kept:
- external keys, nonce rewrites, freezing, hashes, a scorer-only gold reader;
- placebo and oracle arms, a ceiling pilot;
- Haiku as the primary judge in H5, with the gold-answered room only as a ceiling;
- one judge and a shared pool in every arm;
- the solver-free and random-scene arms;
- H6 against the oracle-selected pass@N;
- the rule that an underpowered result is exploratory.

**Remaining problems:**

1. **BLOCKING: the power analysis ignores multiplicity and the conjunction, so the top claim is unprovable at the planned n.**
   - **H2's bar.** The machine must beat every arm at b = 4 and b = 8, with Holm correction across arms and domains, and all must hold in 3 domains. That is 15–30 tests that must all pass.
   - **Power of that bar.** I simulated it with every true effect at 15 points and SD 0.4. At n = 60 per domain, the probability that every test passes under Holm is:
     - 0.023 with 15 independent tests, 0.31 with 15 tests at ρ = 0.5;
     - 0.0002 with 30 independent tests, 0.20 with 30 tests at ρ = 0.5.
   - **H1.** The 8-point bar at n = 60 with Holm over 3 domains has power 0.20. It needs n ≈ 260, or 196 unadjusted. Its 95% CI half-width at n = 60 is about 10–12 points, so "≥ 8 with the CI excluding 0" really means "observed ≥ 10–12".
   - **The fix.**
     - For claims that require every test to pass, use the intersection–union principle: each test at α = 0.05, with no Holm. Holm is only needed for claims of the form "at least one holds".
     - Even then, at 15 points, the joint power with 15–30 tests is 0.004–0.37 at n = 60. It rises to 0.69–0.90 at n = 126 and to 0.97–0.99 at n = 180.
     - State the effect assumed against each arm. The Opus LLM judge choosing among 16 may sit much closer than 15 points.
     - Size n from that, and rebudget. If the domains cannot supply that n of items within reach, declare now that the top claim will be exploratory.

2. **H6 does not isolate the invention.** Beating the oracle-selected pass@N shows that the ceiling broke, not that solver-found scenes broke it. Iterative refinement with any feedback (Self-Refine, Reflexion, critique by a weak judge) can also produce readings outside the samples.
   - Add a solver-free generation arm at equal tokens: Opus refines its readings with Haiku's verdicts on LLM-written scenarios, or with Haiku's written critiques.
   - Without this arm, H6 supports "refinement beats sampling", which is prior art.

3. **H1-Q's cost bar is nearly vacuous and ambiguous.**
   - "Audit time divided by the number of faithful items", with the audit on a 20% sample, can divide the time spent on 20% of items by the faithful count of all items. That is a 5× bias in the machine's favour. Define it as audit minutes per faithful audited item.
   - Even then, if the Haiku-judged machine reaches expert-level faithfulness, the expert time needed is essentially zero, so the 10× bar adds nothing.
   - Make the cost bar total cost per faithful formalisation (expert minutes, lay minutes and model cost) against the unaided expert.
   - Define "expert-level" as a non-inferiority test with a stated margin, not a comparison of point estimates.
   - For FOLIO, score against the corrected gold. Otherwise "agreement with a gold that has errors" is compared with "the gold's own accuracy", which is a different reference.

4. **The top claim needs a coverage qualifier.** The domains are "the subset the engines can reach". A top claim met on, say, 30% of miniF2F and on SARA's non-arithmetic cases would be stated without that qualifier. Publish the share within reach per domain in step 0, and either require a floor or word the claim as "on the x% of statements within reach". The owner's goal is every statement, so this qualifier is part of what the bar establishes.

5. **The solver-free arm's update rule is unspecified.** Someone must decide how each candidate answers a scenario written in words.
   - If Opus labels the answers, the arm confounds scene generation with labelling errors.
   - Add an "LLM-written scene, formalised into a world and evaluated exactly by the engine" variant. It separates *search* from *exact evaluation*, and so pins down where the novelty lies.

6. **AmbiEnt and closing error (polish).** The "alone" arm cannot know which disambiguation is intended, so closing error is inflated by construction. Compute H1-Q's everyday score on FOLIO, and report AmbiEnt separately.

7. **Pool deduplication (polish).** Deduplicate the 16 readings by bounded equivalence, report the number of distinct readings per item, and state what happens when fewer than 16 are distinct.

## F. Novelty against the LLM step change: **adequate**

**A genuine candidate?** Yes, in shape. A solver turns disagreement between candidate meanings into concrete situations that a weak judge can settle. Counterexample-guided generation then lets those judgements create readings the proposer did not produce. Together they could change who can formalise. The top bar targets the right things:
- a weak judge reaching expert faithfulness;
- beating solver-free and compute-matched alternatives;
- breaking the proposer's own ceiling;
- in three domains.

The prior-work table is a real improvement.

**Why it is not outstanding:**

1. **The H6 rows misstate the difference.**
   - Jha et al. 2010 (oracle-guided synthesis) already generates new candidates consistent with every oracle answer to distinguishing inputs. That loop *is* counterexample-guided generation.
   - LLM-plus-CEGIS loops with SMT checking are already published (for example, Jha, Jha and Ganesh 2023), and so are interactive LLM formalisation loops (nl2spec, 2023).
   - What is actually new is the setting: natural-language meaning across logics, scenes worded in the sentence's own words, and judges who are weak models or lay people.
   - No planned arm isolates that from generic refinement (E2).
2. **The table omits the nearest model-finding prior art** that round 1 named:
   - Alloy, Aluminum, Amalgam and Sterling (model finding to explore specifications);
   - Blackburn and Bos (natural-language meaning run through model builders);
   - interactive and model-based semantic parsing.

   This is polish.
3. **The top claim's bars would not establish the claim as planned.** They are unpowered (E1), they lack the coverage qualifier (E4), and their cost bar is nearly vacuous (E3). If these are fixed and the bars are met, the result would honestly be "a new paradigm for supervising formalisation within reach". Whether that equals the LLM step change then depends on how much of each domain is within reach, and this is what E4 makes visible.

---

## Criteria status

- C is **outstanding**.
- A and B are strong.
- D, E and F are adequate.

## Required changes

**Blocking:**

1. **Power and multiplicity.**
   - Use intersection–union tests (each at α = 0.05) for every claim that requires all of its tests to pass. Keep Holm only for claims of the form "at least one holds".
   - State the effect assumed against each H2 arm, and size n per domain for the joint power of the conjunction (about 126–180 items at 15 points).
   - Re-derive H1's bar and its n at 8 points.
   - Reconcile n with the items each domain has within reach. If n is not reachable, declare the top claim exploratory now.
2. **Budget.**
   - Fix the arithmetic: H3 needs about 7,200 calls before evaluation, H5 needs at least 180 pairs, and the solver-free arm needs about 16 calls per item.
   - Recompute the total at the corrected n, and set the cap and drop order from it.
   - State the number of subagent sessions needed without an API key.
   - State that H3 at 300 items is likely feasible only in everyday language.
3. **H6 isolation and the prior-work correction.**
   - Add a solver-free refinement arm at equal tokens.
   - Correct the Jha row, add LLM-plus-CEGIS and nl2spec, and state the real difference.
4. **Generation under noise.** Re-ask, or use maximum likelihood under ε, before admitting a generated reading. Add a test with a seeded slip.
5. **Lean semantics in the H5 parser.**
   - Encode `Nat` truncated subtraction, Lean's division and modulo conventions, x/0 = 0, `Nat` non-negativity and explicit casts.
   - Add fixtures of known miniF2F misformalisations.
   - Label every result that depends on the bounded `Nat.Prime` as bounded.
6. **H1-Q.**
   - Define the cost as total cost per faithful audited item.
   - Define "expert-level" as a non-inferiority test with a margin.
   - Score FOLIO against the corrected gold.
   - Add a fallback and a recruitment plan for the second expert: without one, the top claim is not established.
7. **Coverage qualifier.** Publish the share within reach per domain in step 0, and add a floor or the "within reach (x%)" wording to the top claim.

**Polish:**

8. Pre-register the slip/shift false-split rate at a misspecified ε (0.2 and 0.3), and use the per-scope estimate of ε.
9. Specify the solver-free arm's labelling rule, and add the "LLM scene evaluated exactly" variant.
10. Deduplicate the pool by bounded equivalence, and report the number of distinct readings.
11. Report AmbiEnt separately from H1-Q's closing error.
12. Say whether attribution is multiplicity-adjusted, and when it runs in the live app.
13. Add the model-finding and semantic-parsing prior art to 5.2.
14. Note the green CI run on `df55e86` in row 1, and store each generation round's prompt as a stated step.

## Better ideas

- **Gatekeeping order.** Test the headline contrast (the machine against solver-free) first, then the other arms in a fixed sequence. Combined with intersection–union for the conjunction, this recovers most of the power that Holm discards.
- **A futility interim on H2.** H2 runs first. Stop at half n if the machine against solver-free is clearly null, and save the budget for H6 and H5.
- **Measure ε directly.** A per-judge, per-view ε from cheap re-asks feeds the slip/shift rule, generation under noise, and the "expected human accuracy × information gain" objective in one place.
- **"LLM scene, exactly evaluated" as a diagnostic arm.** It tells the owner whether the advantage comes from the solver's *search* or from the engine's *exact evaluation*. That bears directly on which part of the idea is new.

Memory: none consulted, and nothing from memory is used in this report.
