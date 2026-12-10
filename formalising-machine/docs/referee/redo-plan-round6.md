<!-- Independent referee (fresh agent given only the files), on docs/5-redo-plan.md version 6. Saved verbatim. -->

VERDICT: REDO

# Referee report on the redo plan, version 6 (docs/5-redo-plan.md)

## What I did

I read the build review, the five plan reviews and plan v6. I edited nothing and consulted no memory. My scripts are in /tmp/ref6.

**Repo and CI**
- `npm test`: 27 of 27 pass in 13.1 s.
- The last three CI runs (`fe75199`, `df55e86`, `c919021`) are green. The workflow pins Lean v4.36.0 and runs only `lean-all` over the examples, so the eval claims are not checked.
- `lean-status` appears nowhere in the code or `.github/`. Row 1's "To do" is accurate.
- The app keeps everything in `localStorage` (`app.js:31-32`). The proposer needs `window.claude` (`propose.js:8`).

**Data.** I read every MANIFEST.json and listed files without opening any labels.
- SARA v2, AmbiEnt, FOLIO original, Fixing-FOLIO, LINC's cleaned validation set, three miniF2F repos with history, ProofNet (Hugging Face plus GitHub with 346 commits) and Catala are all present.
- FOLIO v2 is recorded as NOT_FETCHED (gated), which matches 5.0.
- The FOLIO original validation file has 204 lines and LINC's file 203.
- Fixing-FOLIO's FOLIO set has 275 raw pairs.

**Arithmetic.** I re-ran every power figure in the plan, re-simulated the slip/shift rule with ε estimated rather than known, and probed z3 (results under A and D).

## Short version

v6 answers round 5 in structure:
- intersection–union testing and gatekeeping;
- stated effect sizes, staging, and a solver-free refinement arm for H6;
- the corrected prior-work rows;
- re-asking before generation;
- Lean semantics with fixtures;
- a coverage qualifier.

It also takes in the owner's new limits honestly: £0 model spend, staged studies, and recruitment after launch. Discoverability remains outstanding. The build rows (5.12) are sound and can go ahead now. Nothing below blocks the app.

The study section still has these defects:
- **Power figures are wrong.** H1's stated joint power at n = 180 is 94%; it is actually 75%, because the 8-point observed bar binds. The "n ≈ 410 if only the LLM-judge effect is 8" figure is also wrong.
- **The chosen n contradicts the plan's own stated effects.** At n = 180, those effects give the top claim about 25% joint power.
- **The helper-run count ignores adaptivity.** Stage 1 needs about 150–195 batches, not 35.
- **The top bar's cost test is undefined in everyday language**, where there is no expert auditor and no expert time reference.
- **H1-L has no bar and no check that participants are lay people.** Its "12 people in 4 weeks" target gives about 15% power.
- **Nothing says where the live app runs, or where volunteer answers are stored, at £0.**

---

## A. Correctness and soundness: **strong**

**Sound (checked):**
- **IUT reasoning.** A conjunction of tests each at α needs no correction, and gatekeeping inside a conjunction is equivalent to it.
- **5.4's marginalised rule.** My re-simulation agrees: false splits 0.025% at n = 20 and 0% at 40 and 100, with ε = 0.1.
- **The deontic definitions in 5.5**, accepted last round.
- **Re-asking before generation** handles the seeded-slip case. After the re-ask, the true sense and the slip-fitting reading tie, so nothing is admitted.
- **Lean semantics in H5.** I checked the z3 side: `div(-7,2) = -4` and `div(7,-2) = -3`. SMT-LIB's Euclidean `div`/`mod` therefore already matches Lean's `Int` `/` and `%` for nonzero divisors. Only division by zero, `Nat` truncation, non-negativity and casts need explicit encoding, and the plan encodes all of them.
- **The budget table:** 88–96 calls per item; 48,600 + 7,200 + 2,200 ≈ 58,000 in total; Stage 1 = 2 + 8 + 16 + 1 = 27 calls per item.

**Errors:**
1. **H1 power at n = 180 is overstated.** The bar needs both a CI that excludes 0 and an observed difference of at least 8 points.
   - At n = 180 the SE is 0.0298, so the CI threshold is 5.8 points and the 8-point bar binds. P(observed ≥ 8 | true 12) = 0.910 per domain, so joint power is **0.754, not "about 94%"**. The 94% ignores the 8-point bar.
   - At n = 88 the CI binds, so the 80% per-domain and 51% joint figures are right.
2. **H2 power is misstated, and the chosen n contradicts the plan's own assumptions.**
   - "If the LLM-judge effect is only 8 points, n is about 410": if only the LLM-judge components (3 of 12) are at 8 points, the n for 80% joint power is **about 300**. The figure 410 is the n when all 12 are at 8 points.
   - "Joint power … only 4% at 8 points" is likewise the all-at-8 case. With only the LLM judge at 8 it is 38%.
   - The plan's own pre-stated effects (solver-free 12, LLM judge 8, best-of-n 10, debate 10) give **joint power 0.25 at n = 180**, and need **n ≈ 315** for 80%. The text then says the top claim is powered "only if … about 12 points or more", which contradicts the effects it stated a paragraph earlier.
   - Either size n from the stated effects, or state plainly that at the chosen n the pre-registered top claim has about 25% power under the plan's own assumptions.
3. **It is ambiguous whether the top claim needs b = 4 as well as b = 8.** The gatekeeping runs "at b = 8 and then b = 4", but the power counts 12 components (4 steps × 3 domains).
   - If b = 4 is required, there are 24 components, and joint power at 12 points and n = 180 is 0.62.
   - Say which.
4. **Stage 1 is slightly under its stated power.** The claim is "n = 115 gives 80% joint power". H2's component is 0.896, but H1 with its 8-point bar is 0.858 (the 8-point bar binds at n = 115). Joint power is **0.77**. This is polish: n ≈ 125 restores 80%.
5. **Admission by likelihood alone (5.6) is not what protects against slips.** With no prior or complexity term, any reading that fits all verdicts beats any reading that misses one. The rule therefore reduces to "fits every verdict" whenever such a reading exists, so only the re-ask protects against slips. Either give generated readings a prior (for example, admit only if the posterior beats every candidate's when the new reading gets prior 1/(N+1)), or state that the re-ask is the safeguard. This is polish.
6. **Small factual slips (polish):**
   - `Int.div` is now Lean's truncating division. Lean 4's `/` on `Int` is `Int.ediv`.
   - `%` has no meaning on `Real` in Lean.
   - "Nonlinear integer arithmetic returns unknown" is a choice, not a z3 limit. My probes settled `x·y = 91` with 1 < x < y as sat in 35 ms, `n² mod 4 = 3` as unsat in 17 ms, and `x³ + y³ = 1729` as sat in 572 ms.

## B. Answers to round 5's 14 changes and the 14 build changes: **strong**

| R5 # | Status | Remaining gap |
|---|---|---|
| 1 Power and multiplicity | Structure answered | The numbers are wrong and the n is inconsistent (A1–A3) |
| 2 Budget | Arithmetic answered | Run and batch counts ignore adaptivity (D1) |
| 3 H6 isolation, prior work | Answered | — |
| 4 Generation under noise | Answered | Likelihood caveat (A5, polish) |
| 5 Lean semantics | Answered | Naming (A6, polish) |
| 6 H1-Q | Mostly | Cost bar and auditor undefined in everyday language (E2) |
| 7 Coverage qualifier | Answered as round 5 allowed | See F on a floor for the top claim |
| 8 ε misspecification | Answered in form | Number of re-asks and the estimator unspecified (E6) |
| 9–13 | Answered | — |
| 14 | Answered | — |

**Build rows 1–14:** every row has an acceptance test and an honest status. Row 12's exit is bounded. The four round-1 carry-overs have tests.

**Stale text (polish):**
- "5.13 What changed from version 4" and "a key request" are left over from earlier versions.
- 5.8 says the counts "cannot be measured before download", but the data has been downloaded.
- H5 still lists "FOLIO's original and revised releases", but v2 was not fetched.
- The contamination list keeps "Holm correction", which contradicts the new testing rule.

## C. Discoverability: **outstanding**

Everything round 5 found outstanding is kept. v6 adds generation prompts as stated steps, a "re-asked before generation" marker, attribution only on request (labelled "per choice point"), and links from each H2 curve point to the scenes behind it. Every judgement the room makes has a display or a record. I have no required change here.

## D. Feasibility and grounding under the owner's limits: **adequate**

**Grounded:**
- the data is present as described;
- the build rows rest on existing code;
- z3 runs in node;
- coi-serviceworker is a sound way to get cross-origin isolation on free static hosting;
- staging and the drop order fit "app first";
- no study step requires money.

**Not grounded:**
1. **Helper runs ignore adaptivity.** "One helper run covers one (item, arm, role), so its sequential questions share a context" cannot work for adaptive arms with toolless helpers.
   - In the machine arm, scene k+1 is chosen by the engine from answer k. In the solver-free arm, the writer needs the judge's previous answer.
   - Unless a helper can be resumed with new input, which the plan does not establish, each question needs its own judge run (and its own writer run).
   - Stage 1 is then about 1 + 8 + 16–24 + 1 ≈ 26–34 runs per item. That is about 3,000–3,900 runs, or **about 150–195 batches of 20, not 35**. The full programme is close to 2,900 batches, not 550.
   - The constraint the plan itself calls binding (helper time, effectively the plan's usage limits) is never measured. Throughput (runs per day) should be measured in the ceiling pilot, and the Stage 1 schedule set from it.
2. **H1-L's target cannot power H1-L.** One 15-minute session at 3 minutes per item gives about 5 items per person, about 2–3 per condition. The SD of the per-person difference is then about 0.45. At a 12-point effect:

   | People | Power |
   |---|---|
   | 12 | 0.15 |
   | 60 | 0.54 |
   | about 110–120 | 0.80 |

   So "at least 12 within 4 weeks" is far from the n the plan's own rule will produce. Give a realistic n and timeline, or say now that H1-L is expected to be exploratory.
3. **Nothing says where the live app runs or where volunteer answers go.** The app stores only in `localStorage`. A public judging page needs a free answer store and a stated host: a claude.ai artifact with a database, a free serverless tier, or at least an "export answers" fallback. The optional contact address is personal data under UK GDPR, so the consent screen also needs a privacy notice (who holds the data, for how long, how to withdraw).
4. **The FOLIO item unit and counts can be fixed now.** The validation set has about 204 conclusions in about 100 shared premise stories. Fixing-FOLIO has 275 pairs.
   - Stage 1 (n = 115) and everyday H1/H2 (n = 180) must fit inside the corrected-gold pool, with dev items held out for freezing and the ceiling pilot. At 180, that leaves only about 24–95 dev items, depending on the unit.
   - If an item is a conclusion, items within one story are not independent (see E4).

## E. Measurement design: **adequate**

**Good:**
- IUT and gatekeeping;
- stated effects;
- the solver-free, LLM-scene-exactly-evaluated, random-scene and refinement arms;
- one judge and one deduplicated pool;
- corrected FOLIO gold;
- non-inferiority for "expert-level";
- a non-binding futility interim;
- AmbiEnt reported separately;
- external keys, freezing, hashes, and a scorer-only gold reader.

**Problems:**
1. **Power** (A1–A3), blocking.
2. **H1-Q's cost bar is undefined in everyday language**, blocking.
   - The machine arm needs an expert to audit a timed 20% sample.
   - The reference needs an unaided expert's minutes per faithful formalisation.
   - 5.9a recruits only a lawyer and a mathematician. The published correction rates replace the *faithfulness* reference in everyday language, but not the cost.
   - H1-Q must hold in all three domains, so as written the top bar cannot be met. Recruit a logician volunteer for everyday language, or define the reference another way.
3. **H1-L has no bar and no screen for lay participants.**
   - It names no difference, CI rule, or domain.
   - The channels listed (Lean Zulip, logic, law and philosophy communities, Hacker News) will mostly bring people who are not lay.
   - Add an eligibility question (for example, no formal logic course) and analyse by background. Otherwise "non-experts" is not what is measured.
4. **The unit of analysis.** If FOLIO items share premise stories, cluster the paired CI by story (a hierarchical bootstrap was accepted earlier, so make it explicit here) and adjust n.
5. **The SD of 0.4 is an assumption.** A paired binary SD of 0.4 implies about 17% discordant items. If the arms disagree on 30% of items, the SD is about 0.53 and n grows 1.75×. Re-estimate the SD in the ceiling pilot (blinded sample-size re-estimation) before freezing. This is polish.
6. **ε estimation (polish).** My simulation of the rule with ε estimated from re-asks, using a naive Beta(1, 9) on disagreements, gives these false-split rates at true ε = 0.3:

   | Re-asks per cell | n = 20 | n = 40 | n = 100 |
   |---|---|---|---|
   | 5 | 2.5% | 5.4% | 8.6% |
   | 20 | ≤ 1% | ≤ 1% | ≤ 1% |

   So the pre-registered test fails with too few re-asks per cell. Also, a re-ask disagrees at rate 2ε(1−ε), not ε. Specify the estimator, the minimum number of re-asks (or hierarchical pooling across judge, view and scope), and report detection rates under estimated ε.

## F. Novelty against the LLM step change: **strong**

**A genuine candidate?** Yes, in shape. Solver-found scenes turn disagreement about meaning into situations a weak judge can settle, and those verdicts drive both selection and the creation of readings. If H1-Q held in three domains (a weak judge reaching expert-level faithfulness at a tenth of the expert time), that would be "as transformative for formalisation as LLMs were for code" for the statements within reach.

The prior-work map is now accurate:
- oracle-guided synthesis, LLM+CEGIS, nl2spec, TiCoder and ClarifyGPT are credited with the loop;
- the novelty is placed where it lies: natural-language meaning across logics, scenes in the sentence's own words, noisy weak or lay judges;
- each difference has an arm that isolates it (solver-free scenarios, LLM scenes evaluated exactly, solver-free refinement).

**Why not outstanding:**
1. **The top rung has no reach floor.** "On the x% within reach" lets the LLM-class claim stand at any x. A result on, say, 10% of maths and SARA's simplest cases would not be LLM-class, whatever its effect size. Add a minimum reach for the top claim itself (for example, at least a third of each domain's items), separate from the 50% floor that applies to the words "every statement".
2. **The bars are not yet established.** The top claim's bars are undefined in one domain (E2) and run at about 25% power under the plan's own effects (A2). So the bars, as specified, cannot yet establish the claim even if the idea is right.
3. **All three domains are curated benchmarks.** FOLIO's logic stories, competition maths and SARA's toy cases show nothing about statements people actually bring. Better idea 5 below would close this at no cost. This is not blocking.

---

## Criteria status

- **C** is outstanding.
- **A, B and F** are strong.
- **D and E** are adequate.

No criterion other than C is outstanding, so the verdict is REDO. The build work (5.12, steps 1–3 of 5.10) should not wait on this. Every blocking item below concerns the study section and the release definition.

## Required changes

**Blocking:**
1. **Correct the power figures and make n consistent.**
   - H1 joint power at n = 180 is about 75% with the 8-point bar (not 94%).
   - The n for "LLM judge only at 8" is about 300 (not 410).
   - At n = 180 the stated assumed effects give about 25% joint power for the top claim, and need about 315.
   - Either size n from the stated effects, or declare the top claim pre-registered at about 25% power, which in practice makes it exploratory.
   - State whether b = 4 is required (if so, 24 components).
   - Fix Stage 1 (77% at n = 115, or about 125 for 80%).
2. **Recount the helper runs with adaptivity.**
   - Count one run per question for adaptive arms, unless resumption is shown to work.
   - Stage 1 is about 150–195 batches, and the full programme correspondingly more.
   - Measure throughput in the ceiling pilot and schedule Stage 1 from it.
3. **Define H1-Q's cost bar and auditor in everyday language** (a volunteer logician, or another stated reference). Otherwise the top bar cannot hold in that domain.
4. **Give H1-L a bar** (difference, CI, domain or items), an eligibility screen for lay participants, and a realistic n (about 110–120 at 12 points with 5 items per person) and timeline. Alternatively, declare H1-L expected to be exploratory and say how sessions could carry more items.
5. **Specify the live app's host and the free store for volunteer answers**, with a privacy notice for the optional contact address. Say how formalising a new statement works there at £0 (artifact `window.claude`, or the design's paste-in path).
6. **Fix the FOLIO unit of analysis and the counts now**, since the data is here: conclusions or sentences, how many items carry corrected gold, the dev/test split, and clustering by story.

**Polish:**
7. Add a reach floor for the top claim itself (F1).
8. Specify the ε estimator (re-ask disagreement is 2ε(1−ε)), the minimum number of re-asks or hierarchical pooling, and report detection under estimated ε.
9. Give generated readings a prior in 5.6, or say that the re-ask is the safeguard.
10. Fix the Lean names (`Int.ediv`, no `%` on `Real`). Attempt nonlinear integer arithmetic with a timeout instead of returning "unknown" outright.
11. Re-estimate the paired SD in the ceiling pilot before freezing n.
12. Remove the stale text: "changed from version 4", "key request", "cannot be measured before download", FOLIO "revised releases" in H5, and "Holm correction" in the kept list.

## Better ideas

1. **A paste-in proposer as the public path.** The live app shows `prompts/formalise.md` with a copy button. The user runs it in any free chatbot and pastes the JSON back. Formalisation then costs £0 for everyone, and the path the design already allows becomes the product.
2. **Give every adaptive question a fresh judge run.** It costs more runs, but it matches the ε model's independence assumption, which a judge that remembers its own earlier answers breaks.
3. **Attempt nonlinear integer arithmetic in z3 with a 3 s timeout.** My probes settled factorisation, quadratic-residue and sum-of-cubes queries in 17–572 ms. This is the cheapest way to raise maths reach, the domain the plan expects to fall short.
4. **Recruit lay judges through free participant-exchange sites** (SurveyCircle, SurveySwap, r/SampleSize) alongside the expert channels, with an eligibility screen.
5. **Measure real-world reach from the live app.** With consent, log which submitted statements fall within reach and report that share. It is the honest denominator for "every statement", taken from real use rather than benchmarks, and it costs nothing.

Memory: none consulted, and nothing from memory is used in this report.
