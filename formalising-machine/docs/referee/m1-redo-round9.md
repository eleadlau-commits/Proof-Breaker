# Referee report: build milestone 1 (redo), round 9

I reviewed commit `059bfe2` on branch `claude/formalising-machine`. I judged only from the files, from the CI log I was given, and from what I ran myself.

- I changed nothing in /home/claude/proof-breaker. `git status --short` there prints nothing, HEAD is still `059bfe2`, and `diff -rq` between the repo's formalising-machine/ and my copy prints nothing.
- I used no network. The one browser run used loopback (127.0.0.1:8766) only, and every other request was aborted.
- I did not read the held-out data.

**My files (all under /tmp/ref9/)**
- The copy is /tmp/ref9/repo/ (formalising-machine/ plus .github/).
- Scripts: timeall.sh, cmp.mjs, sim.mjs, mutate.mjs, mutants.json and shot.mjs.
- Attack claims are in /tmp/ref9/claims/: ceiling.json, ctxbig.json, ctxlow.json and hidctx.json, with the Lean files sim.mjs exported from them.
- Logs: test.log, timings.txt, leanall.log, runs/run-*.txt, status-from-log.json, and mut/summary.txt (each mutant has its own directory and test.log).
- Screenshots: room-*.png.

---

## 1. What I read and what I ran

**What I read**
- README.md.
- docs/4-design.md section 4.12, and docs/5-redo-plan.md 5.10 to 5.12.
- The round 8 report.
- `git diff fabf83c 059bfe2 -- formalising-machine .github`.
- In core/: leanstatus.js, lean.js, proofchip.js (new), and claim.js (floors, `noWorldWhy`, `belowFloor`, the vacuity block, the theorem step, the context step, `makeResidual`).
- cli.js, and app/app.js (the chip, `chipArgs`, the piece cards).
- prompts/formalise.md.
- tools/leancheck/Check.lean and smoke/ (including the new SmokeFake.lean).
- The workflow.
- tests/proofchip.test.js (new), and the new tests in question.test.js and leanstatus.test.js.
- The fixtures default-proof.json, badctx-proof.json and theorem-floor.json.
- The CI Lean job log for run 48629962014.

**What I ran**

- **The test suite.** `node --test` passed 116 of 116 in 98 s.
  - The seeded test reports 74 seeds: 6 flagged before any question, and 68 of 68 caught by questions (2 only by further scenes). The median is 2 questions and the maximum 11.
  - All of this matches README and 4.12.

- **`node cli.js run`** on all 21 examples and all 20 eval claims, each timed alone. All 41 exited 0. Every time is inside README's ranges.

  | Room | Wall time |
  |---|---|
  | group-own-inverse | 44.0 s |
  | s12 | 21.5 s |
  | tenants-rent | 2.54 s |
  | s06 | 1.18 s |
  | s08 | 1.04 s |
  | everything-invertible | 0.59 s |
  | s05 | 0.58 s |
  | every other room | at most 0.33 s |

- **The Lean exports.** `node cli.js lean-all /tmp/ref9/leanout` took 71 s. I compared its output by script (cmp.mjs) with app/lean-status.json:
  - all 43 files (41 exports and 2 proofs files) match by hash;
  - the theorem lists, `proofsFor` and `exportSha` all match;
  - all 43 are `ok` with "standard only";
  - the textual screen passes every file;
  - only GroupOwnInverseProofs binds a proof (`Sq` to `Claim_GroupOwnInverse.Sq_holds`). RationalsDenseProofs binds nothing, which is honest.
  - BirdsFly, EvalS08 and EvalS12 carry "-- No goal for reading …" for their readings with exceptions.

- **The CI log as evidence.**
  - The `LEAN-STATUS-B64` line decodes to a file byte for byte identical to app/lean-status.json.
  - The new smoke case worked on real Lean: `UFM-AXIOM-REPORT n5`, `UFM-AX 0 [] Other.goal_A`, `UFM-AX 0 [] Claim_Smoke.fake`, `UFM-AXIOM-END n5 2`, and no `UFM-PROVES`.
  - `UFM-PROVES Sq Claim_GroupOwnInverse.Sq_holds` appears for the real proof.
  - The replay attack is refused with `UFM-ERROR`, and `sorryAx` is reported.
  - The log still warns that `Lean.Environment.replay` is deprecated.

- **Mutations.** 20 mutants, each against the whole suite, plus round 8's exact M10 (section 4).

- **Attack claims through the trust path.** sim.mjs exports a claim and builds the status CI would write, with the `UFM-PROVES` lines Lean would print. It then prints what `proofChip` and `proofChipShort` would show, with `contextImpossible` computed exactly as app.js computes it.

- **The room in a browser** (headless Chrome through Playwright, loopback only).
  - every-student, birds-fly and group-own-inverse rendered with no console errors. group-own-inverse was ready in 40.8 s.
  - The summary chip reads "Lean proof of this reading", with the full sentence in its tooltip. It now fits in the header.
  - The Lean tab says the export was checked by Lean's kernel in CI run 48629962014, commit 9c13be7.

**What I could not do**
- No Lean toolchain is installed, so I could not run Lean. Findings that depend on Lean behaviour the log does not show are marked "argued".

---

## 2. Round 8's blocking and polish items

### Blocking items

**1. Default readings and `goal_R`; the vacuous proof under an impossible context.** Fixed for default readings, and held. The impossible-context note was added, but its wording overreaches (new defect 2).

- **Default readings.** lean.js no longer emits `goal_R` for a reading with hidden or minimised predicates. It writes a comment saying why.
- **The chip** refuses a binding even if the status file claims one. It says "only for its own statement: reading Normally has exceptions…".
- **Held.** default-proof.json is a test. N08 (emit the goal anyway), N09 (the chip's no-goal check removed) and N15 (`readingsWithGoal` ignores exceptions) each fail 1 test.
- **The impossible context.** `proofChip` says "…but the context has no world, so this holds for nothing". N10 and N18 each fail 1 test.
  - But the app's own computation of `contextImpossible` is held by nothing. N11 sets it to `false` and passes 116/116.
  - Round 8 also noted the case where the context contains the reading itself. That was not addressed: the chip still says "holds in every world that meets the context", which is true but trivial.

**2. Floor wording.** Fixed as specified, and mostly held. The mirror case for size ceilings is still open (new defect 1).

- **Fixed:**
  - The theorem step now reads "holds at every size the claim allows (not a theorem)" when the reading is false below the floor (N01 and N19 fail).
  - The idle step reads "searched in full at every size in that range" (N04 fails).
  - The no-world step drops "more things" when every size is fixed (N02 and N05 fail).
  - There is a property test over every claim with floors raised and with sizes fixed.
- **Not held:**
  - The `floorCut` possibility is now named in the step (N03) and in the residual (N07), but no test fails when either is removed.
  - The residual's new "no larger sizes" wording is not held either (N06).
  - The property test does not include the "budgets cut" and "dummy default reading" variants that round 8 suggested.
  - The theorem step is still not gated when the search below the floor was cut short (`floorCut`). It says "is a theorem" unqualified, while the flag says the search was cut short. I found this in the code and did not build a fixture.

**3. README step 7.** Fixed. It now describes the proofs file, `goal_R`, the sandbox, the `.olean`-only copy and Check.lean, and it agrees with the workflow and with "What is checked".

**4. Hold the chip.** Fixed in substance, but the app's wiring is still held only by text matches.
- Both sentences now come from a pure module, core/proofchip.js.
- N12 (round 8's M09: the chip reads the export's entry) fails 1 test, and round 8's exact M10 text fails 1 test.
- But app.js is held only by regexes over its source:
  - N13 (the chip shows `proof.title || proofChipShort(proofFull)`) passes 116/116.
  - N11 (no impossible-context check) passes 116/116.
  - N14 (the piece card says "The theorem needs" below the floor) passes 116/116.

### Polish items

- **CI case for a `goal_` declared outside the goal module (M21).** Added, and it works on real Lean (the n5 output above). N17 fails 1 node test, which is a text match on Check.lean, and the CI smoke step holds it for real.
- **Proposer prompt.** Updated. It says to state `goal_A`, that the text goes in a separate file inside `Claim_<Id>`, which words are refused, and that readings with exceptions have no goal.
- **`Kernel.Environment.replay`.** Not done. The CI log still shows the deprecation warning.
- **More screen words.** `#guard`, `#guard_msgs`, `register_simp_attr`, `declare_syntax_cat` and `unsafe…IO` are now refused. N16 fails 1 test.
- **4.12's timing and m11 wording.** Both are refreshed and now true: "38 to 55 s", and m11 "which the empty-report check also catches".
- **Chip overflow.** Fixed. There is a short chip with the full note in its tooltip (screenshot room-group-own-inverse-Lean.png). The trail bar still covers the scene cards, which is milestone 2.

---

## 3. New defects

### New defect 1 (blocking; same class as round 8's item 2): "is a theorem" under a size ceiling

Round 8 asked that no step claim sizes or certainty that were not searched. Floors are now handled, but fixed sizes cap the search from above, and above them nothing is re-checked. A reading that holds only because the claim caps the size is still called "a theorem".

**Reproduction.** /tmp/ref9/claims/ceiling.json has Thing sized [2,2] and reading A: "of any three red things, two are the same", `forall x y z. red(x) & red(y) & red(z) -> (x = y | y = z | x = z)`. It is true with 2 things and false with 3. `node cli.js run` prints:

```
[checked] Reading A: can be true, never false with exactly 2 Thing
[checked] Reading A: "never false" not re-checked above the bound: the claim fixes every kind's size
[checked] Reading A is a theorem: 0 of 3 hypotheses are needed
```

- The flag says "…and in every smaller one: a theorem if that is what is meant". That is hedged.
- The step title is not hedged, and the app's piece cards would say "The theorem needs …".
- The export's `goal_A` ranges over every `Sig`, and it is false with 3 Things. So the room calls a reading a theorem whose Lean goal is false.
- The property test's "fixed" variant does not catch this. It only checks the "theorem" wording when the reading is false below the floor.

**Fix.**
- When any sort the reading uses is fixed in size (so nothing above was re-checked), title the step "holds at the only sizes the claim allows (not re-checked above)", and set `atClaimSizes`.
- Add ceiling.json as a test.

### New defect 2 (blocking for A, B and E): the impossible-context finding is a bounded search worded as a fact, and it contradicts the room and Lean

The context step searches only up to the bound, at the claim's sizes. It does no search below the floor and no re-check above the bound. Yet the step, the "no question" reason and the new proof chip all treat the result as "the context has no world".

**Reproduction A: worlds above the bound.** /tmp/ref9/claims/ctxbig.json has D sized [1,2], the context "at least three dogs" and "every dog barks", and a proof of `goal_A`.
- The room says "The context has no world up to 2 D". It then finds, by its own cut-off re-check, "Reading A: 'never true' is an artefact of the cut-off: it is true with 3 D", and shows that 3-dog scene.
- Its question reason still says: "no scene can be shown: every scene would break the context".
- The export contains `theorem w1_context : context w1 := by decide`, a Lean-checked world that meets the context.
- The chip (from sim.mjs) still says: `[Lean proof, vacuous (impossible context)] … but the context has no world, so this holds for nothing and says nothing about reading A`.

**Reproduction B: a world below the floor.** /tmp/ref9/claims/ctxlow.json has D sized [2,3] and the context "exactly one dog".
- The context step says the context "is inconsistent (or needs more things than were searched)".
- The reading steps just after it say "no world with 2 to 3 D makes it true, but a world with 1 D does". That is a world that meets the context.
- The chip again says "the context has no world, so this holds for nothing", while Lean's `Sig` with one D meets the context.

**Why it matters.** This makes nothing look proved that is not; it errs the other way. But it is a false sentence on the trust path, it contradicts a Lean-checked theorem in the same export, and the context step leaves out the below-floor possibility, the exact wording class round 8 blocked on.

**Fix.**
- Run `belowFloor` and the cut-off re-check on the context, and word the step from their results.
- Set `contextImpossible` only when no world for the context was found anywhere the room searched, and word the chip "the context has no world up to the bound searched".
- Add both claims as tests.

### New defect 3 (blocking for A; small): a hidden predicate in the context breaks the Lean export (Lean behaviour argued)

/tmp/ref9/claims/hidctx.json is birds-fly plus the context item "normal birds fly", `forall x:Bird. ~ab(x) -> flies(x)`, where `ab` is the hidden exception predicate. Background knowledge about `ab` ("penguins are abnormal") is the textbook circumscription shape.

- The claim compiles with no errors, and the room runs.
- The export writes `abbrev context (M : Sig) : Prop := … (Nat.testBit h_ab x.val = true) …` with `h_ab` unbound. Lean will refuse it as an unknown identifier (argued: auto-bound implicits do not apply in a definition's body).
- So CI would mark the file not counted and fail.
- Nothing tells the proposer that hidden predicates may not appear in the context.

**Fix.** Either give the context the reading's masks (and quantify them in `goal_R`, or give no goal), or refuse the claim at compile time with a clear message. Add hidctx.json as a test.

### Smaller

- **The run step under fixed sizes.** It says "Searched worlds from each kind's smallest size the claim allows (2 Thing) upward" when only size 2 was searched.
- **A false reason for some proofs.** A proof whose `reading` names a reading that does not exist, or one that failed to compile, gets the reason "reading X has exceptions". That reason is false.
- **A context that contains the reading.** The chip says the reading "holds in every world that meets the context" with no hint that this is trivial.
- **README's screen sentence.** "every attribute but `simp` and `reducible`, `#guard` and `unsafe…IO`" reads as if `#guard` were allowed. 4.12's screen list omits the new words.
- **README's "Honest limits".** It still says a reading with no world is flagged "either inconsistent, or it needs more things…". Under fixed sizes the wording is now different.
- **Held-by gaps** (section 4): N03, N06, N07, N11, N13 and N14.

---

## 4. Mutation results (20 mutants, whole suite each, plus round 8's exact M10)

| Mutant | What it breaks | Result |
|---|---|---|
| N01 | theorem step not gated below the floor | 1 fails |
| N02 | no-world step always says "more things" | 2 fail |
| N03 | no-world step drops the `floorCut` possibility | **116/116 pass** |
| N04 | idle step back to "every size up to the bound" | 2 fail |
| N05 | context step says "more things" under fixed sizes | 1 fails |
| N06 | residual says "more things" under fixed sizes | **116/116 pass** |
| N07 | residual drops the `floorCut` possibility | **116/116 pass** |
| N08 | export emits `goal_R` for readings with exceptions | 1 fails |
| N09 | chip's no-goal check removed | 1 fails |
| N10 | chip's impossible-context branch removed | 1 fails |
| N11 | app: `contextImpossible: false` | **116/116 pass** |
| N12 | app: chip reads the export's entry (round 8 M09) | 1 fails |
| N13 | app: chip shows the proposer's title (`proof.title \|\| …`) | **116/116 pass** |
| M10 exact | round 8's title-quoting text | 1 fails (proofchip.test.js, a text ban) |
| N14 | app: piece card says "The theorem needs" below the floor | **116/116 pass** |
| N15 | `readingsWithGoal` ignores exceptions | 1 fails |
| N16 | screen allows `#guard` | 1 fails |
| N17 | Check.lean binds `goal_` from any module | 1 fails (a text match), and held by CI smoke on real Lean |
| N18 | short chip shows a vacuous proof as "Lean proof of this reading" | 1 fails |
| N19 | theorem title gated but `atClaimSizes` not set | 1 fails |
| N20 | `proofsLookup` does not compare `exportSha` | 1 fails |

---

## 5. Ratings

### A. Correctness of milestone 1: STRONG

What holds:
- The trust path is sound against everything I tried. No claim of mine made the app or lean-status.json say a reading was proved, or a file checked, when it was not.
- Default readings get no goal, the binding is by exact type to the goal module (confirmed in real Lean), and all 43 hashes match.

Not OUTSTANDING:
- The room calls a reading "a theorem" whose Lean goal is false (defect 1).
- The context finding contradicts the room's own scenes and a Lean-checked theorem (defect 2).
- A valid default-route claim produces a Lean file that cannot compile (defect 3).

### B. Every step and why: STRONG

What holds:
- Floors, fixed sizes, idle pieces and the no-world bodies now read truthfully on every shipped claim.
- The chip names the theorem and the goal it was bound to.

Not OUTSTANDING:
- Steps still contradict each other: "the context is inconsistent" beside "a world with 1 D does" meet the context, and "every scene would break the context" beside a scene that does not.
- "Is a theorem" appears under a size cap.

### C. Every statement, every route: ADEQUATE

This is unchanged from round 8:
- 22 routes and 41 claims;
- an outside proposer is still required;
- deontic and other routes are idioms over uninterpreted predicates.

Defect 3 also shows one natural default-route shape failing in Lean. Breadth is planned for milestones 2 and 3.

### D. Product quality for a person (milestone 1 scope): ADEQUATE

The good:
- The chip fits and reads well.
- The prompt now tells proposers how to write a proof that counts.
- 39 of 41 rooms finish within 2.6 s.

Against that:
- group-own-inverse takes 41 to 44 s, and s12 21 s.
- The trail bar still covers the scene cards.

Speed and visuals are milestone 2.

### E. Honesty and accuracy of docs and strings: STRONG

Accurate:
- README step 7 and "What is checked";
- the test count, the seeded figures and the timings;
- the status file's provenance;
- 4.12's m11 wording.

False or misleading as built:
1. The chip's "the context has no world, so this holds for nothing" in defect 2's cases.
2. The room's "every scene would break the context" while it shows such a scene.
3. "Reading A is a theorem" under a size cap.
4. The "has exceptions" reason for a proof of a missing reading.
5. The ambiguous README screen sentence.
6. 4.12 says the chip's "vacuous" wording is held by tests, but the app's half of that is held by nothing (N11).

### F. Novelty against LLMs and AI: WEAK

Kernel-checked proofs bound by type to the export's own goal, with honest refusals for readings whose meaning the export cannot state, are a real piece of what an LLM cannot fake. But there is still:
- no claim generation;
- no LLM baseline;
- no measured result.

The measured comparison is deferred to milestones 3 to 5. As built, this is a strong checker of formalisations written by others, not yet a demonstrated step change as good as LLMs or better.

---

## 6. Verdict: REDO

All four of round 8's blocking items are fixed in substance. The default-reading hole is closed with a held test, and the trust path held against every forgery I tried. What remains is the same class of fault that round 8 blocked on, plus one export bug: step text and the chip assert more than was searched, in the ceiling case and the impossible-context case, and the default route's natural background knowledge breaks the export.

### Blocking items (milestone 1)

1. **Ceiling theorem** (defect 1).
   - Do not call a reading "a theorem" (title or piece cards) when a sort it uses has a fixed size and nothing above it was re-checked. Do the same when the search below the floor was cut short.
   - Add ceiling.json, and a "fixed sizes, false one size up" case to the property test.
2. **The impossible context** (defect 2).
   - Search below the floor and re-check above the bound before calling the context impossible. Word the step, the question reason and the chip from those results, saying "up to the bound searched".
   - Add ctxbig.json and ctxlow.json as tests.
   - Move the app's `contextImpossible` computation into core so that a test holds it (N11).
3. **A hidden predicate in the context** (defect 3). Export it correctly or refuse it with a message, and add hidctx.json as a test.

### Polish items

- Hold N03, N06, N07, N13 and N14. A pure `summaryEvidence(report, claim, status)` in core would hold the whole summary chip and the piece-card wording.
- Add round 8's other property variants (budgets cut, and a dummy default reading added).
- Move to `Kernel.Environment.replay`.
- Fix the README screen sentence, and list the new screen words in 4.12.
- Drop "upward" when the sizes are fixed.
- Give the correct reason for a proof of a missing reading.
- Note when the context contains or implies the reading.

### Belongs to later milestones (not counted against milestone 1)

- Speed: group-own-inverse takes 41 to 44 s and s12 21 s, against the goal of a first question in under 2 s.
- The trail bar covering cards, and Playwright in CI: milestone 2.
- Breadth (generation, z3, concepts, deontic questions): milestones 2 and 3.
- Measured novelty: milestones 3 to 5.

### What would raise each rating to OUTSTANDING

- **A:** defects 1 to 3 fixed, each with a test that fails under mutation.
- **B:** no two steps that contradict each other, under floors, caps, fixed sizes and impossible contexts, held by the property test with every variant. Optionally, kernel-checked `decide` theorems for the room's bounded judgements.
- **C:** milestone 3's breadth, measured on held-out text.
- **D:** the first question in under 2 s everywhere, and Playwright in CI.
- **E:** every chip and step sentence true in the cases above, and every "held by" in 4.12 shown to fail under mutation (including the app's half of the chip).
- **F:** a pre-registered result showing that the questions-plus-certificates loop catches unfaithful formalisations that LLMs miss, both as proposer and as judge.

The repo at /home/claude/proof-breaker is untouched: `git status` is clean at `059bfe2`.
