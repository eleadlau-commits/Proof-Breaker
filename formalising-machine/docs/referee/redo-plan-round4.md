<!-- Independent referee (fresh agent given only the files), on docs/5-redo-plan.md version 4. Saved verbatim. -->

VERDICT: REDO

# Referee report on the redo plan, version 4 (docs/5-redo-plan.md)

**What I did.** I read the build review, the three plan reviews and plan v4. Then I checked these myself:
- `npm test`: 27 of 27 pass in 13.8 s.
- `gh api` on the CI runs:
  - `3eaa44b` is green (run 48538118542).
  - `b183ba0` is green.
  - `32ed8bc` and `11d9f2a` are red.
  - `c919021` was still running when I looked.
- The workflow pins `lean4:v4.36.0`, and its Lean job exports only `lean-all`, so the eval claims are not in it. `lean-status` appears nowhere in the code or in `.github/`.
- `app.js:155`, `:513`, `:517` and `:530` are the overclaiming strings the plan names.
- `tenants-rent.json`: its readings, its context c1 (`better` is a strict order) and its choice points.
- I probed z3-solver 5.5.0 from /tmp/z3probe with a script I wrote in /tmp/refz3:
  - init takes 146 ms in node;
  - Real density, negated, comes back unsat in 116 ms;
  - a `<` versus `<=` threshold split over an uninterpreted sort is sat, with a usable model;
  - x³+y³+z³=33 returns `unknown` after 3 s;
  - the WASM file is **40.5 MB**, and the package README says it **needs SharedArrayBuffer, which means COOP/COEP headers in browsers**.

I did a few small calculations, which appear below. I edited nothing in the repo and consulted no memory.

**Short version.**
- v4 answers every round-3 change in form.
- It is honest where v3 was not: row 1 is now "to do", the limits are stated, and the ladder has a qualitative top bar.
- It adds a real coverage step: the z3 backend, which I confirmed works in node.

Several of the new answers are wrong in ways a calculation or a reading of the example exposes:
- **Repeated attribution can never attribute anything**, by its own rule.
- **The likelihood-ratio split rule fires falsely about 32% of the time** at its own parameters, and more often as verdicts grow.
- **The least-order deontic definition makes the starred rent reading inconsistent** in ordinary multi-tenant scenes.
- **The primary H5 analysis lets the answer key answer the room's questions.**
- **The z3 backend as specified is linear-only**, which contradicts "about half of miniF2F".
- **It is not deployable in the claude.ai artifact the design targets**, and the plan does not discuss this.
- **The call budget is roughly an order of magnitude below what the pre-registered studies need.**

---

## A. Correctness and soundness of what is promised: **adequate**

**Sound and improved:**
- the limits paragraph;
- z3 "unsat" marked uncertified, and "unknown" never shown as "no difference";
- doubling, with a named test case;
- ties broken before the 16 cap, with pruned combinations flagged;
- the cost claim corrected to O(n^q);
- the binding of ψ to a named tenant and month;
- row 1 now honestly "to do".

**Wrong or unsound:**

1. **Repeated attribution (5.5) is vacuous by construction.** With k = 5 and the rule "two 95% intervals overlap means not attributable":
   - Clopper–Pearson gives 5/5 → [0.478, 1] and 0/5 → [0, 0.522]. These overlap.
   - So even the most extreme result possible is "not attributable".
   - The plan's own example (5/5 against 1/5, whose upper bound is about 0.72) would also be reported as not attributable.

   Use a paired or exact test instead: Fisher's exact test on 5/5 against 0/5 gives p ≈ 0.008. Alternatively, raise k so that the extreme case can pass, and state the smallest attributable difference.

2. **The slip/shift rule (5.2) overfits.** M2 is scored with "the best split of the claims", which is maximised, not marginalised, so there is no Occam penalty for the 2^c possible splits.
   - Take the worst case, where each slipped verdict sits on a separable claim. Posterior odds are then (0.9/0.1)^k / 20.
     - k = 2 gives 4.05, so no split. This is the only case the plan tests.
     - k = 3 gives 36, so a split.
   - With 20 verdicts at ε = 0.1, P(k ≥ 3) = 0.32. With 40 verdicts it is 0.78.
   - The threshold does not scale with n.

   Fix: marginalise over assignments of claims to senses (or use a BIC-style penalty). Test the false-split rate at n = 20, 40 and 100 against a pre-set bound (for example ≤ 5%), not one hand-picked case.

3. **The least order (5.4) breaks the starred rent reading.**
   - Reading A's clauses quantify over *all* t and m.
   - Take outcome u, where Ana pays on time and Ben does not, and outcome v, the reverse. A forces both better(u, v) and better(v, u).
   - The closure is then reflexive, so 5.4 declares A "inconsistent on that scene".
   - The same happens between "Ana pays late, Ben on time" and "Ana never pays, Ben late", through the late-payment clause.
   - Trade-offs between addressees are the normal case for a norm addressed to all tenants. Binding φ and ψ to "Ana, March" does not help, because the forced pairs are still computed over everyone.

   The fix is to relativise the ordering to the addressee and occasion, `better(u, v, t, m)` or a ceteris-paribus order, and compute Best per (t, m). Otherwise every outcome scene must be restricted to a single tenant and month, and that restriction must be stated and tested.

   The test ("in every scene the room offers…") also has to say that the scene finder must place, among the ψ-outcomes, one where Ana never pays. Otherwise C makes the conditional true too.

4. **Rationals through z3 are reals.** z3 has no `Rat` sort.
   - The first-order theories of ℚ and ℝ agree for *linear* order and arithmetic statements, so density is fine.
   - They disagree once multiplication of variables enters: x·x = 2 is sat over the reals, so a "scene" could show √2 as a rational.

   State that `Rat` is modelled by z3's `Real` and is sound only for linear terms, or reject nonlinear `Rat` claims.

5. **The arithmetic engine is linear, yet the plan claims about half of miniF2F.**
   - 5.3 specifies "`+`, `*` by constants, `<` and thresholds", which is linear arithmetic.
   - miniF2F is dominated by polynomials, powers, products of variables and modular arithmetic with variables. Nonlinear integer arithmetic is undecidable, and z3 returns `unknown`, as my cubes probe did.
   - The table's "estimated at about half, reachable by z3" is unsupported, and it contradicts 5.3.

6. **The Lean → SMT "small deterministic Lean-term printer for the core fragment" (H5) cannot handle miniF2F as stated.** Its statements use Mathlib notation and definitions (ℝ, `Real.sqrt`, `Finset.sum`, `Nat.Prime`). Printing elaborated terms needs Mathlib to elaborate them, and Mathlib-in-CI is dropped. Round-3 A7 is restated, not resolved. Name the approach: either a surface-syntax parser for a whitelisted subset, with the subset counted, or Mathlib in a CI job used only for this.

7. **The "Owed now" question from round 1 was replaced by O(φ|ψ) without saying so.** That is acceptable, but row 6 should say so.

## B. Does it answer the 14 round-3 changes and the 14 build changes? **adequate** (strong on the build rows, weaker on round 3)

| R3 # | Status | Remaining gap |
|---|---|---|
| 1 Row 1 | Answered honestly | Fine. Verified: 3eaa44b green on the pinned toolchain. |
| 2 Overstatements | Answered | — |
| 3 Deontic grounded | Answered in form | Wrong for several tenants (A3). |
| 4 Cost, likelihood ratio, ties | Partly | The LR rule overfits (A2). |
| 5 Vocabulary and AmbiEnt | Answered | Signature-free bijection search over many predicates is exponential. Give a cap or a heuristic, and say what happens to arity mismatches. |
| 6 H2/H3 measure the machine | Mostly | H2's judge is never named (E2). H3's "few-shot Haiku over retrieved records" is again in-context learning, though now honestly labelled. |
| 7 Lay arm | Answered | The power analysis is based on the *Haiku* arm's variance, not on human variance from the pilot. |
| 8 F3 | **Partly** | The primary analysis is circular (E1). The printer does not handle Mathlib (A6). The pair counts are not given. "Matched correct statements" is undefined. |
| 9 Pre-registration rules | Mostly | The budget is not feasible (D3). |
| 10 H4 expert | Answered | The second expert has no workload estimate. |
| 11 Ladder | Answered in form | "10× lower expert time" has no measurement protocol (E3). |
| 12 Item counts | **Partly** | Some counts are missing: SARA cases outside z3's reach, the FOLIO gold-error list, miniF2F/ProofNet change pairs. The miniF2F estimate contradicts 5.3. There is no statement of which hypotheses survive at those counts. |
| 13 Row 12 exit, Playwright in CI | Answered | The z3 load time is not counted in the 2 s first-question budget. |
| 14 Repeated attribution, records | Partly | Attribution is vacuous (A1). The judgement records are good. |

**Build changes.** Every row now has an acceptance test and an honest status. Row 2's "tested example or `built: false` shown in the room" is the right fix. The carried-over items have tests.

## C. Discoverability of every step and judgement: **strong**

**Strong:**
- the concept page;
- matches as steps;
- the retrieval set;
- repair rounds;
- surrogate reasons;
- replay equals rebuild;
- glosses;
- the top 3 alternative splits with expected information gain;
- the study's own judgements as `eval/judgements/` records linked to each number.

**Not outstanding:**
1. Attribution never yields a finding (A1). As planned, the person will see "not attributable" everywhere.
2. **New judgements without a stated display:**
   - **The LR split:** show the odds, ε, n and which claims went to which sense.
   - **The deontic least order:** show the forced pairs, the closure and why each outcome is or is not Best, in the outcome view.
   - **z3 scenes over unbounded sorts:** z3 models contain `else` defaults and cardinality constraints, so state how they are rendered as a finite, judgeable scene and how "unknown" is explained.
3. In the study, each H2 budget point should link to the exact scenes and verdicts that moved the leader. Otherwise the curve itself is not discoverable.

## D. Feasibility and grounding: **adequate**

**Grounded:**
- the CI state;
- the app line numbers;
- the z3 claims in node;
- toolless agents;
- Playwright in CI;
- honest fallbacks when data, people or the second expert are missing.

**Not grounded:**
1. **z3 in the shipped app.**
   - The design (4-design.md, "Why this solver") requires a small, single-folder artifact that runs in a Web Worker. The whole app is 952 KB today, and the proposer exists only inside the claude.ai artifact.
   - z3's WASM is 40.5 MB and needs SharedArrayBuffer, so the page must be cross-origin isolated (COOP/COEP).
   - The plan must say where the arithmetic engine runs in the live app: a cross-origin-isolated host, coi-serviceworker, CLI/CI only, or no arithmetic in the artifact. It must also say what the room shows when the engine is absent.
   - 5.10's "too slow" risk misses this entirely.
2. **Linear-only z3 versus the miniF2F domain** (A5), and **the printer without Mathlib** (A6). The maths domain may again be close to empty. That matters, because the top bar needs 3 domains, and "everyday logic" (FOLIO) and "ambiguity" (AmbiEnt) are both everyday English. Counting them as two of the 3 domains is generous. Science has no key at all.
3. **The budget is not realistic.** A rough count for H2 alone, at a modest 60 test items per domain × 3 domains × 3 repeats:
   - the machine: about 8 proposer samples plus 1+2+4+8+16 judge calls;
   - best-of-n with self-verification: about 2n per budget, summing to about 62;
   - the LLM judge: 5;
   - debate: about 15.

   That is roughly 120 calls per item per repeat, or about 65,000 calls, against a cap of 8,000. By the plan's own rule, the result would be "exploratory" before H1, H3 and H5 start. Publish a per-hypothesis call budget derived from the power analysis, and cut arms, budgets or repeats so the total fits. Every call also passes through this session in batches of 20, so state the number of sessions needed.
4. Unbuilt and unestimated: `fol2ufm`, `datalog.mjs` with z3, the Lean printer, the per-addressee least order, the bijection search. Order of work step 3 bundles all of them with no estimate. The dataset hosts are still blocked, and no lay people or second expert are committed. The fallbacks for these are honest.

## E. Measurement design: **adequate**

Kept from v3 and good: pre-registration hashes, freezing on dev, a scorer-only gold reader, canaries, Holm, an underpowered-means-exploratory rule, bars never lowered, oracle and placebo arms, and a records cap.

**Remaining problems:**

1. **H5's primary analysis is circular.** The room's questions are "answered by the gold (the correct version, evaluated on the scene)".
   - For a wrong item, the room then flags exactly when the formula disagrees with the correct version on a scene it asked about. That is the label itself, filtered only by whether a separating scene was asked.
   - For a matched correct item, the gold *is* the formula, so specificity is 100% by construction.
   - The LLM judge sees only the text and the formula.
   - Balanced accuracy then compares an oracle-assisted arm with an unassisted one.

   Make the Haiku-answered (or human-answered) room primary. Report the gold-answered room as a ceiling or coverage diagnostic only. Give the LLM judge the same weak-judge budget if a judge is in the loop.
2. **H2 is underspecified where it decides the top claim.**
   - (a) **Who answers the scenes?** It must be the weak judge (Haiku), with the same judge in the LLM-judge and debate baselines. The gold must not be the judge.
   - (b) **Candidate pool.** All arms must select from the same candidate pool, with pool size growing with budget. With N readings the machine saturates at ⌈log₂N⌉ questions, so a 16-scene axis needs pools of 16 or more, or the curve is flat by construction.
   - (c) **Compute.** Count *all* model tokens, the proposer's included, not only judge tokens. Report solver CPU time.
   - (d) **The ablation that isolates the invention is missing:** an arm where an LLM writes distinguishing scenarios or clarifying questions with no solver, as in ClarifyGPT or TiCoder-style generation, plus a random-scene arm. Without them, a win cannot be credited to *solver-found* scenes rather than to "asking the judge targeted questions", which is prior art.
   - (e) Replace "95% intervals do not overlap" with a paired, item-level difference CI excluding 0. Overlap tests are nonstandard and needlessly conservative.
   - (f) For AmbiEnt, say what the target reading is. An ambiguous item has no single gold, so specify which disambiguation the judge is told is intended.
3. **The top bar's "10× lower expert time" has no protocol.** Nothing measures expert time to formalise the same items unaided, or expert time spent inside the machine. Specify:
   - the expert task and timing;
   - the item sample;
   - the cost definition (expert minutes per faithful formalisation);
   - the arm it is compared against.

   Define "expert-level" on enough items to estimate the second expert's agreement with the gold to within ±5 points, or use published inter-annotator or gold-error rates (for example FOLIO's audited error rate) as the expert reference, and say which.
4. **H1-L power.** Derive n from human variance, from the pilot or from TiCoder-type published effects, not from the Haiku arm.
5. **Counts for H5.** Give the number of real change pairs per source, and the power for a balanced-accuracy difference at that n. If too few exist, H5 is exploratory, and the plan should say so now.
6. **H3** uses up to 1,000 distinct training items, which requires pooling domains. Say whether the slope is per domain or pooled, and how concept-disjointness is enforced across domains.

## F. Novelty versus the LLM step change: **adequate**

**Is it a candidate for the class?** In shape, yes. The idea is to make meaning supervision a cheap, lay-judgeable, executable channel by having a solver turn disagreement between candidate formalisations into concrete situations. The top bar is the right kind of bar: a weak judge reaching expert faithfulness at 10× lower expert cost across domains. If it were met on keys that represent "every statement", it would be a step change in who can formalise. That is a plausible analogue of what LLMs did for code.

**Against prior work:**
- **The H2 mechanism is the code-world loop moved to logic:**
  - TiCoder;
  - ClarifyGPT (sample programs, find inputs where they disagree, ask a clarifying question);
  - Jha et al.'s distinguishing inputs;
  - query-by-committee active learning;
  - CodeT-style execution agreement as test-time compute.

  New here: solver-found models instead of sampled inputs, across logics (classical, counting, default, deontic, and now arithmetic), judged by lay people in the sentence's own words. That is a real extension. Its distinctiveness is not isolated by any planned arm (E2d).
- **H3 reranking:**
  - RLHF reward models;
  - symbolic-equivalence and semantic-consistency reranking in autoformalisation (Li et al., 2024);
  - Logic-LM, SatLM and LINC.

  Verdict records as reranker data is RLHF-shaped. As few-shot Haiku over retrieved records it is still in-context learning, now honestly named.
- **Scalable oversight, weak-to-strong and debate.** The weak-judge framing is theirs. Debate is a baseline, which is right.
- **SARA, Catala and L4.** Executable legal meaning is known. Lay-judged concept tests with posterior sharing are new, but they sit in H4, which claims no novelty.
- **Library learning.** The placebo arm targets the known failure mode.

**v4 has no prior-work section.** Nowhere does it say, per prior system, what differs and which arm isolates the difference. Novelty is a judging criterion, so this omission matters.

**What keeps it from the class at the plan stage:**
1. **The ceiling is the proposer's candidate set.** The machine selects among readings an LLM proposes. It does not create meaning the LLM cannot produce. The missing-sense flag only reports that a sense is missing. The judgement-compute axis saturates at ⌈log₂N⌉ and is bounded by pass@N. LLMs created capability. As planned, this is an oversight and selection layer whose best case is the LLM's best sample, and the ladder does not acknowledge that.
2. **Universality is not tested where it is hardest.**
   - The arithmetic is linear only.
   - Nonlinear maths and analysis are excluded.
   - Science has no key.
   - Two of the four "domains" are everyday English.
3. **The top bar is not measurable as written.** There is no protocol for expert time (E3), and the decisive arm (H2) has no named judge and no solver ablation (E2).
4. **The budget makes the top claim likely to end "exploratory"** (D3).

---

## Required changes

1. **Attribution:** replace the CI-overlap rule with Fisher's exact test (or a Bayesian rule), with a k at which 5/5 against 0/5 can pass. State the smallest attributable difference, and test that the plan's own example is classified correctly.
2. **Slip/shift:** marginalise over sense assignments (or penalise the number of splits). Pre-register the false-split rate (≤ 5%) and test it at n = 20, 40 and 100 with ε = 0.1, plus a true-shift detection rate.
3. **Deontic:** relativise preference to addressee and occasion (`better(u, v, t, m)`, or compute Best per bound (t, m)), or restrict outcome scenes to one tenant and month, and say so. Add these tests:
   - a two-tenant trade-off scene does not make A inconsistent;
   - the conditional split holds with a never-pays ψ-outcome present;
   - row 6 records that "Owed now" was replaced by O(φ|ψ).
4. **z3 scope:**
   - state that the backend is linear, and model `Rat` as `Real` for linear terms only;
   - recount miniF2F under that restriction, or add nonlinear real arithmetic (nlsat) with a measured success rate on a sample of miniF2F statements;
   - say where z3 runs in the live app, given 40 MB of WASM and the COOP/COEP requirement, and what the room shows without it;
   - add z3 initialisation to row 12's timing.
5. **H5:**
   - make the room answered by a weak judge primary, with the gold-answered room as a ceiling only;
   - define "matched correct statements";
   - give the pair counts per source and the power;
   - replace the "Lean-term printer" with a named, feasible approach for Mathlib-syntax statements, with the excluded set counted.
6. **H2:**
   - name the judge (Haiku), the same in all arms;
   - use a shared candidate pool that grows with budget;
   - count all tokens;
   - add a solver-free arm (LLM-generated distinguishing scenarios or clarifying questions) and a random-scene arm;
   - use paired difference CIs;
   - define AmbiEnt's target reading.
7. **The top bar:** a protocol for expert time and "expert-level". Specify the task, the timing, the item sample, the cost per faithful formalisation and the comparator. Do the same for the second expert's agreement, with a precision target, or use a published expert-error reference.
8. **Budget:** a per-hypothesis call budget derived from the power analyses that sums to the cap, or a raised cap with a realistic session count. Pre-specify which arms are dropped first.
9. **Domains:** state whether FOLIO and AmbiEnt count as one domain or two for the "3 domains" bars. Add one non-English-everyday key (science, or nonlinear maths) or state that "every statement" is untested there.
10. **Item counts (round-3 #12, unfinished):**
    - SARA cases outside z3's linear reach;
    - FOLIO gold-error count;
    - miniF2F/ProofNet change pairs;
    - the linear-only miniF2F share;

    then a line per hypothesis on whether it remains testable at that count.
11. **H1-L:** derive the power from human variance.
12. **Add a prior-work section.** It should cover TiCoder, ClarifyGPT, Jha et al., query-by-committee, CodeT/test-time compute, RLHF reward models, scalable oversight, weak-to-strong and debate, symbolic-equivalence autoformalisation reranking, Logic-LM/SatLM/LINC, SARA, Catala and L4, clarification QA, and library learning. For each, give the specific difference and the arm that isolates it. Acknowledge the candidate-set ceiling in 5.1, and say what result would break it (see better idea 1).
13. **Discoverability of the new judgements:** display the LR odds, the deontic forced pairs and closure, and finite renderings of z3 models and "unknown" explanations. Link each H2 budget point to its scenes.
14. **Signature-free matching:** give the cap or heuristic for the bijection search, and the rule for arity or type mismatch.

## Better ideas

1. **Break the candidate-set ceiling: scene-guided generation.** When the judge's verdicts eliminate every candidate, or the missing-sense flag fires, feed the contradicting scenes back to the proposer as counterexamples (CEGIS-style) and measure how often a new, gold-equivalent reading appears that was not in the original pass@N. "Faithfulness above the proposer's own pass@N" is the result that would separate this from selection-only prior work (TiCoder, ClarifyGPT, reranking). It is the closest available analogue to a capability gain.
2. **Use the solver-free arm as the headline contrast.** If solver-found scenes beat LLM-written disambiguating scenarios at equal tokens and equal judge, the novelty is isolated in one number.
3. **Ship z3 outside the artifact first.** Run the arithmetic engine in the CLI and CI, and in a cross-origin-isolated build. Keep the artifact on the finite engine, with an "arithmetic not available here" state. This avoids staking the live app on a 40 MB, COOP/COEP-dependent dependency.
4. **For the deontic route, use addressee-relative orders across the whole route,** not just rent. That is also what makes conflicts between clauses addressed to different parties (landlord against tenant) meaningful.
5. **Choose splits by expected human accuracy × information gain,** using the pilot's per-view agreement (repeated from round 3, still unadopted). It is cheap, new and measurable.

Memory: none consulted, and nothing from memory is used in this report.
