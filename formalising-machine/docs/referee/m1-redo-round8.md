# Referee report: build milestone 1 (redo), round 8

Note on the report file: I could not save this report as /tmp/ref8/report.md. The file-writing tool refused, saying a subagent must return its findings as text. I did not get around that by another route. The full report follows, and every script, claim, log and mutant it cites is under /tmp/ref8/.

I reviewed commit `fabf83c` on branch `claude/formalising-machine`. I judged only from the files, from the CI log I was given, and from what I ran myself.

- I changed nothing in /home/claude/proof-breaker. `git status --short` there prints nothing, HEAD is still `fabf83c`, and my copy of `formalising-machine/` is identical to the repo (`diff -rq` prints nothing).
- I used no network. The one browser run used loopback (127.0.0.1) only, with every other request aborted.
- I did not read the held-out data.

**My files**
- The copy is /tmp/ref8/repo/ (formalising-machine/ plus .github/workflows/, so the test that reads the workflow finds it). /tmp/fmcopy8 is a link to it.
- Scripts are in /tmp/ref8/: cmp.mjs, sim.mjs, screen8.mjs, mutate.mjs, mutants.json, timeall.sh and shot.mjs.
- Attack claims are in /tmp/ref8/claims/: theorem-floor.json, default-proof.json and badctx-proof.json.
- Logs are /tmp/ref8/test.log, timings.txt and leanall.log, plus the room outputs /tmp/ref8/run-*.txt.
- Mutants are in /tmp/ref8/mut/, one directory each with its test log. The summary is /tmp/ref8/mut/summary.txt.
- Screenshots are /tmp/ref8/room-*.png.

**What I read**
- README.md.
- docs/4-design.md section 4.12, and docs/5-redo-plan.md 5.10 to 5.12.
- The round 7 report.
- `git diff 9a8fe69 fabf83c -- formalising-machine .github`.
- core/leanstatus.js and core/lean.js.
- core/claim.js: the floors, `belowFloor`, the vacuity block, the theorem step and the context question.
- core/worlds.js: `boundText` and `artefactCheck`.
- cli.js.
- app/app.js (the proof chip and `checkLeanStatus`) and app/worker.js.
- tools/leancheck/Check.lean and tools/leancheck/smoke/.
- The workflow, tools/pull-lean-status.sh and app/lean-status.json.
- tests/leanstatus.test.js, tests/question.test.js and the new fixtures.
- The proofs line in prompts/formalise.md.
- The CI Lean job log for run 48618873242 (commit d1647ed).

**What I ran**

- **The test suite.** `node --test` passed 106 of 106 in 72 s.
  - My first run failed one test, which reads the workflow file. That was my layout: the workflow was not at `../.github/` beside the copy. It is not a defect.
  - The seeded test reports 74 seeds. 6 are flagged before any question, and 68 of 68 are caught by questions (2 only by further scenes). The median is 2 questions and the maximum 11.
  - All of this matches README and 4.12.

- **`node cli.js run`** on all 21 examples and all 20 eval claims, each timed alone. All 41 exited 0.

  | Room | Wall time |
  |---|---|
  | group-own-inverse | 38.3 s |
  | s12 | 18.6 s |
  | tenants-rent | 2.30 s |
  | s06 | 1.01 s |
  | s08 | 0.84 s |
  | s05 | 0.50 s |
  | everything-invertible | 0.46 s |
  | every other room | at most 0.31 s |

  These are inside README's ranges, with one exception. group-own-inverse is a little under README's "40 to 55 s" and well under 4.12's "about 52 s". In the browser the same room took 41.8 s.

- **The Lean exports.** `node cli.js lean-all /tmp/ref8/leanout` took 61 s. I compared its output by script (/tmp/ref8/cmp.mjs) with app/lean-status.json:
  - 43 files (41 exports and 2 proofs files), and all 43 hashes match;
  - the theorem lists match, and so do `proofsFor` and `exportSha` for both proofs files;
  - all 43 are `ok` with "standard only", with 3107 parser-listed declarations;
  - the textual screen passes every file.

- **The CI log as evidence.** app/lean-status.json is byte for byte the JSON that the log prints in base64.
  - The log has 43 checker reports, each closed by its nonce marker, and no `UFM-ERROR` for any real file.
  - It shows `UFM-PROVES Sq Claim_GroupOwnInverse.Sq_holds`.
  - In the smoke step, replay refused round 7's attack: "declaration type mismatch, 'Claim_Smoke.bridge' has type True but it is expected to have type False".
  - `UFM-INIT-RAN` was not printed, so the initializer did not run.
  - `sorry` was reported as `UFM-AX 1 [sorryAx] Claim_Smoke.cheat`.
  - `Claim_Smoke.other : True` was not bound to a reading.

- **24 mutations**, each against the whole suite (section 4).

- **Attack claims through the new trust path.** /tmp/ref8/sim.mjs exports a claim and writes the report the kernel checker would print: every constant clean, plus the `UFM-PROVES` lines Lean would print. It then runs `node cli.js lean-status` and prints the app's notes through `lookup`, `proofsLookup`, `leanNote` and `proofNote`.

- **29 new screen probes** (/tmp/ref8/screen8.mjs).

- **The room in a browser.** I used headless Chrome through Playwright, on loopback only.
  - every-student, birds-fly and group-own-inverse rendered with no console errors.
  - The Lean tab said "This export was checked by Lean's kernel (Lean (version 4.36.0 …)) in CI run 48618873242, commit d1647ed". So the app's own export matched CI's hash.
  - On group-own-inverse the summary chip read: "proof checked by Lean's kernel: Claim_GroupOwnInverse.Sq_holds has type goal_Sq, so reading Sq holds in every world that meets the context."

**What I could not do**
- No Lean toolchain is installed, so I could not run Lean. Where a finding depends on Lean behaviour the CI log does not show, it is marked "argued".

---

## 2. Round 7's blocking and polish items

### Blocking items

**1. Lean's verdict could be forged through compile-time or import-time code.** Fixed. The fix is held in CI on real Lean, and partly by the node tests.

- **The checker.** `tools/leancheck/Check.lean` loads the compiled module with `importModules`. It replays every constant of the module through the kernel (`Environment.replay`, against the module's own imports), then runs `collectAxioms` on the replayed environment. The CI log shows it refusing round 7's attack A (a constant added under `skipKernelTC`). It also shows it not running an initializer (attack B).

- **Proofs bound to the reading.** Proofs are no longer in the export. They go in `<Name>Proofs.lean`, which imports the export. A theorem counts for reading R only if its type is exactly the export's `goal_R` (`∀ M : Sig, context M → readingR M`). This closes round 7's defect 3 in substance. New defect 1 covers one class of reading where the binding misleads.

- **Attack C (the sandbox directory shadowing Lean).** Closed:
  - LEAN_PATH is now `$LIB:$box` for the compile and `$LIB:$clean` for the checker.
  - Only the `.olean` is copied, with `sudo cat`, into a directory the sandbox cannot read or write.
  - Module names like Lean's own are refused.

- **The screen.** It now refuses «», `_root_`, `Lean`, `System`, and every attribute except `simp` and `reducible`. All 13 of round 7's cases and both attack claims are tests.

- **Mutation results:**

  | Mutation | What it breaks | Result |
  |---|---|---|
  | M18 | `Lean` taken out of the screen | 3 tests fail |
  | M19 | the attribute whitelist off | 1 fails |
  | M20 | `$clean` before Lean's library in the workflow | 1 fails |
  | M22 | no replay in Check.lean | 106/106 pass |
  | M21 | `UFM-PROVES` for a `goal_` constant from any module | 106/106 pass |

  - M22 is held by CI's smoke step (SmokeElab must give `UFM-ERROR`), not by the node suite. That is acceptable, because only Lean can hold it.
  - M21 is held by nothing, and the smoke step has no case for it either. Without the module check, a proofs file could declare `abbrev X.goal_A : Prop := True` and prove that. The check is present and correct today; it only lacks a regression case.

- **What remains (argued; not blocking):**
  - **The screen is still a word list.** `#guard (unsafeBaseIO …)`, `#guard_msgs`, `register_simp_attr`, `declare_syntax_cat`, `notation` and `infix` all pass it (screen8.mjs).
    - `#guard` evaluates code while Lean compiles. I found no way to reach file or process effects without using a blocked word.
    - If someone found one, the code would run as `leanbox`. It could write any bytes into its own `.olean`, which the checker then memory-maps. Replay does not protect against a crafted `.olean` that attacks the loader.
    - This is the known limit of lean4checker-style checking, and the screen and the sandbox both stand in front of it.
  - **The job token** is read-only (Contents: read), so it is not at risk.
  - **`Environment.replay` is deprecated** in 4.36, and the log warns about it. The next toolchain bump will need `Kernel.Environment.replay`.

**2. The below-floor search was skipped in the known-facts view.** Fixed, and held.
- `belowFloor` now runs for every reading with no world, in either view. In the known-facts view it uses that view's own enumeration.
- tests/fixtures/onething-default.json (round 7's claim) now gives "holds with 1 Thing, below the smallest size the claim allows", with no "more things than were searched".
- M01 (the known-facts finder made to find nothing) fails 1 test.

**3. False wording under size floors.** Partly fixed. What remains is smaller, but still blocking (new defect 2).

- **Fixed, and held:**
  - Bounds are worded as ranges ("with 2 to 3 Thing", "with exactly 4 Even, exactly 4 Prime"). M02 fails 1 test.
  - The run step says "from each kind's smallest size the claim allows (2 Thing) upward". M03 fails 1 test.
  - The "always" flag searches below the floor first, and twothings.json now says "true because of the size setting, not a theorem". M04 fails 1 test.
  - Fixed sorts are "not re-checked above the bound: the claim fixes every kind's size", with no "double". M05 and M06 each fail 1 test.
- **Not fixed:**
  - The theorem step still calls a reading "a theorem" right after the flag says it is not one.
  - The idle-piece step still says "every size up to the bound searched in full" under fixed sizes. Round 7 named that exact sentence.

### Polish items

- **The proof chip quoting the proposer's title.** The wording is fixed: `proofNote` now says "proves reading R" only from a `UFM-PROVES` line for a clean theorem, and "only for its own statement" otherwise. But the chip itself is still held by nothing:
  - M10 restores round 7's exact title-quoting wording in app.js, and passes 106/106.
  - M09 passes the export's status entry instead of the proofs file's, so group-own-inverse's real proof would show as "only for its own statement". It also passes 106/106.
  - The functions the chip calls are held: M11 and M12 each fail 1 test.
- **m08, m15 and m12.** These are now held. M14 (count check off), M15 (start nonce: any) and M17 (no `doc()` on proof step ids) each fail 1 test.
  - M16 (the end-before-start check removed) passes 106/106. But this mutant changes nothing in effect: with the markers out of order the slice is empty, and "Lean listed no declarations" refuses the file anyway.
  - 4.12 says m11 is held "on its own". That overstates it, but no harm follows.
- **Duplicate or colliding reading ids.** Refused, and held: M08 fails 1 test.
- **The stale "#print axioms" wording.** It is gone from README, cli.js and the code. But README step 7 still describes the old pipeline (new defect 3).
- **The inconsistent-context explanation.** Fixed, and held: M07 fails 1 test.
  - The step now says that every reading shows "never true" and "never false" because of the context.
  - The room asks nothing, and gives the reason "Fix the context first". The app has a matching question card.

---

## 3. New defects

### New defect 1 (blocking; honesty of the trust path): for a reading with hidden exceptions, `goal_R` only means "can be true", so a trivial proof makes the app say the reading "holds in every world"

In the export, a reading with hidden predicates (the default route) looks like this, from /tmp/ref8/leanout/BirdsFly.lean:

```
abbrev readingNormallyAt (M : Sig) (h_ab : Nat) : Prop := (∀ x, (¬ testBit h_ab x) → M.flies x = true)
/-- Reading Normally can be true in M: some choice of exceptions makes it true. -/
abbrev readingNormally (M : Sig) : Prop := ∃ m_ab : Fin (2 ^ M.nBird), readingNormallyAt M m_ab.val
abbrev goal_Normally : Prop := ∀ M : Sig, context M → readingNormally M
```

`goal_Normally` holds in every model: take every bird as an exception (mask 2^n − 1). A short core-Lean proof exists (argued; it needs `Nat.testBit` of `2^n - 1`). No minimisation appears anywhere in `goal_R`.

**Reproduction.** /tmp/ref8/claims/default-proof.json is birds-fly with such a proof attached to reading Normally. I ran:

```
node /tmp/ref8/sim.mjs claims/default-proof.json BirdsFlyProof Normally=Claim_BirdsFlyProof.Normally_holds
```

sim.mjs gives lean-status the report Lean would print. The output:

```
screen on proofs file: []
proof for Normally: proof checked by Lean's kernel: Claim_BirdsFlyProof.Normally_holds has type goal_Normally, so reading Normally holds in every world that meets the context
```

The same room shows a scene where reading Normally says no ("Tweety is a penguin. … Conclusion: Tweety flies" does not follow). So the app would claim a Lean proof that the reading holds everywhere, next to the room's own counter-scene.

**Why it matters.** The round asked whether a proposer's claim can make the app say a reading is proved when it is not. Here it can. It takes no bypass, only an ordinary eval-style claim with a default reading and a one-line proof. Every eval claim is written by an outside proposer and checked by CI.

**Fix.**
- For readings with hidden predicates or `minimise`, do not emit `goal_R`, or do not bind `UFM-PROVES` to it, until the export can state the minimal-model meaning.
- Or word the note from the definition: "can be true, for some choice of exceptions, in every world that meets the context".
- Add the claim as a test.

**Related (polish): an impossible context.** With an impossible context, every `goal_R` can be proved vacuously. /tmp/ref8/claims/badctx-proof.json gives "so reading B holds in every world that meets the context", while the same room says "The context has no world up to 3 D". The note should say that the context has no world. The same applies when the context contains the reading itself.

### New defect 2 (blocking; round 7 item 3 not finished): "a theorem" and "every size up to the bound" under size floors

1. **"Is a theorem" straight after "not a theorem".** /tmp/ref8/claims/theorem-floor.json has Thing sized [2,3] and reading A, `forall x. red(x) & blue(x) -> exists y. ~(y = x)`. `node cli.js run` prints these two consecutive trail steps:

   ```
   [checked] Reading A: never false with the claim's sizes, but false below them
   [checked] Reading A is a theorem: 0 of 2 hypotheses are needed
   ```

   - The flag says "true because of the size setting, not a theorem".
   - The hypothesis step in core/claim.js (`if (sem.id === 'situation' && ro?.fails.none)`) ignores the below-floor result.
   - Its "not needed" findings hold only at the claim's sizes. Below the floor, both conditions are needed.
   - The app's piece cards then say "The theorem needs …".

2. **Idle pieces under fixed sizes.** Shipped claim s06 says: "Idle (no scene tells the reading from … with exactly 4 Even, exactly 4 Prime, every size up to the bound searched in full)". Only size 4 was searched. Round 7 quoted this sentence.

3. **The body of the no-world step.** For s06 readings B and D it says: "With the context, no world up to the bound makes it true … a reading that needs more things than were searched (perhaps infinitely many)". The claim fixes the sizes at exactly 4, so there are no larger sizes to need.
   - When the search below the floor is cut short (`floorCut`), the third possibility, a world below the floor, is not named either. I found this in the code; I did not build a fixture for it.

**Fix.**
- Gate the theorem step on the below-floor result, as the flag already is.
- Word every step body from `boundText` and the floors.
- Add the property test round 7 suggested: run every claim with floors raised, budgets cut and a dummy default reading added, and assert that no unbacked "theorem", "up to", "every size" or "more things" appears.

### New defect 3 (blocking for E; small fix): README step 7 still describes the old, unsafe pipeline

README's "How a sentence becomes formal", step 7, says: "then a separate report file imports Lean and the export and lists, from Lean's own environment, every constant of the export's module with the axioms it depends on".

- That is round 7's design, the one that ran the export's initializers. The workflow no longer has report files.
- "What is checked", a page later, describes Check.lean correctly, so the README contradicts itself about its central guarantee.
- Step 7 also does not mention the proofs file or `goal_R`.

### Smaller

- **The proposer contract was not updated.** prompts/formalise.md still says only that a proof is "a Lean 4 proof over the exported `Sig`". It says nothing about stating `goal_<R>`, the separate file, or the namespace. An LLM that follows the prompt will write proofs that count "only for their own statement".
- **The chip overflows the header.** On group-own-inverse at 1280×800 (/tmp/ref8/room-group-own-inverse-Lean.png):
  - the long proof chip pushes "◂ Claims" onto two lines and hides the sentence;
  - the chip itself is cut off at "…meets the contex";
  - the trail bar also covers the scene cards.

  Visual work belongs to milestone 2, but the chip text is new in this round.
- **Timing text.** 4.12 says group-own-inverse takes "about 52 s", and README says "40 to 55 s". I measured 38.3 s on the command line and 41.8 s in the browser.
- **Shared state.** `FLOORS` in core/claim.js is module-level state, set by each exported entry point. It is correct for the current callers, but fragile.
- **Held-by gaps.** These mutants are held by nothing:
  - M09 and M10 (the chip);
  - M21 (`goal_` from another module, unheld in CI too);
  - M24 (the workflow checks a proofs file whose export was not built). M24 is harmless, because lean-status requires the export to be counted.

---

## 4. Mutation results (24 mutants, whole suite each)

| Mutant | What it breaks | Result |
|---|---|---|
| M01 | known-facts below-floor finder finds nothing | 1 fails |
| M02 | `boundText` ignores floors | 1 fails |
| M03 | run step back to "from size 1 upward" | 1 fails |
| M04 | "always" without the below-floor search | 1 fails |
| M05 | fixed-sort artefact step off | 1 fails |
| M06 | fixed sorts "doubled" again | 1 fails |
| M07 | impossible-context question off | 1 fails |
| M08 | duplicate ids allowed | 1 fails |
| **M09** | **chip reads the export's entry, not the proofs file's** | **106/106 pass** |
| **M10** | **chip quotes the proposer's title (round 7's wording)** | **106/106 pass** |
| M11 | `proofsLookup` without the export binding | 1 fails |
| M12 | `UFM-PROVES` accepted for theorems that are not clean | 1 fails |
| M13 | proofs counted without a counted export | 1 fails |
| M14 | count check off (round 7's m08) | 1 fails |
| M15 | start marker with any nonce (m15) | 1 fails |
| M16 | marker order check off (m11) | 106/106 pass (no effect: the file is still refused) |
| M17 | no `doc()` on proof step ids (m12) | 1 fails |
| M18 | `Lean` out of the screen | 3 fail |
| M19 | attribute whitelist off | 1 fails |
| M20 | `$clean` before Lean's library | 1 fails |
| **M21** | **Check.lean binds `goal_` from any module** | **106/106 pass (not in CI smoke either)** |
| M22 | Check.lean without replay | 106/106 pass (held by CI smoke, argued) |
| M23 | `goal_R` weakened to `context M → True` | 1 fails |
| M24 | workflow checks proofs whose export was not built | 106/106 pass (harmless) |

---

## 5. Ratings

### A. Correctness of milestone 1: STRONG

What holds:
- The Lean path is now the right design: kernel replay of the compiled module, no initializers, Lean's library first on the path, and proofs bound by type to the export's own goal. Real Lean in CI shows it refusing round 7's attack.
- All 43 hashes match, and the status file is exactly CI's.
- The machine's searches held against everything I tried.

Not OUTSTANDING:
- For default readings, `goal_R` proves only "can be true", while the app says "holds" (defect 1).
- The theorem step contradicts the below-floor finding (defect 2).

### B. Every step and why: STRONG

What holds:
- Step titles now name floors, ranges, fixed sizes and the impossible context truthfully.
- A person can follow a real proof from the chip to `goal_Sq` in the Lean tab.

Not OUTSTANDING:
- Two consecutive steps contradict each other: "not a theorem", then "is a theorem".
- Step bodies still say "every size up to the bound" and "more things" where the claim fixes the sizes.

### C. Every statement, every route: ADEQUATE

This is unchanged from round 7:
- 22 routes and 41 claims;
- an outside proposer is still required;
- deontic and other routes are idioms over uninterpreted predicates.

Breadth is planned for milestones 2 and 3, but the rating reflects the build.

### D. Product quality for a person (milestone 1 scope): ADEQUATE

The good:
- For the first time, I saw rooms work in a browser: no errors, the Lean status matched, and the proof chip worked end to end.
- 39 of 41 rooms finish in at most 2.3 s, and most in under 0.3 s.

Against that:
- group-own-inverse takes 38 to 42 s, and s12 19 s.
- The chip overflows the header.
- The prompt does not tell proposers how to write a proof that counts.

### E. Honesty and accuracy of docs and strings: STRONG

Accurate:
- the test count and the seeded figures;
- the hashes and where the status file came from;
- the description of Check.lean in "What is checked";
- the floor wording in step titles.

False as built:
1. README step 7 (the old report-file pipeline).
2. "Reading R holds in every world that meets the context", for default readings.
3. "Reading A is a theorem", under a floor.
4. "Every size up to the bound searched in full", under fixed sizes.
5. 4.12's "about 52 s".
6. 4.12's "held by" for the chip, which mutation does not bear out.

### F. Novelty against LLMs and AI: WEAK

Kernel-checked proofs bound to the reading's own goal are a real piece of what an LLM cannot fake. But there is still:
- no claim generation;
- no LLM baseline;
- no measured result.

The measured comparison is planned for milestones 3 to 5. As built, this is a strong checker for formalisations written by others, not yet a demonstrated step change.

---

## 6. Verdict: REDO

Milestone 1, within its own scope, is close but not OUTSTANDING.

- Round 7's central hole, a forgeable Lean verdict, is closed by the right mechanism, with real CI evidence.
- What remains:
  - one way for an ordinary claim to make the app overstate a Lean proof;
  - the unfinished floor wording;
  - a stale README paragraph about the trust path.

### Blocking items (milestone 1)

1. **Default readings and `goal_R`** (defect 1).
   - For readings with hidden predicates or `minimise`, either do not emit or bind `goal_R`, or word the proof note as what `goal_R` says ("can be true for some choice of exceptions").
   - Add default-proof.json as a test.
   - Make the note say when the context has no world.
2. **Finish the floor wording** (defect 2).
   - Gate "Reading R is a theorem" (and the app's "The theorem needs") on the below-floor result.
   - Word the idle step and the no-world step from the floors and fixed sizes.
   - Add theorem-floor.json and the cross-claim property test.
3. **Correct README step 7** so it describes Check.lean, the proofs file and `goal_R` (defect 3).
4. **Hold the chip.** Add a test that fails under M09 and M10, for example by producing the summary text with a small pure function that app.js shares.

### Polish items

- Add a CI smoke case for a `goal_A` declared outside the goal module (M21).
- Update prompts/formalise.md: proofs must state `goal_<R>`, and they are pasted inside the claim's namespace, in a separate file.
- Move to `Kernel.Environment.replay` before the next toolchain bump.
- Consider adding `#guard`, `unsafe…` names, `register_simp_attr` and `declare_syntax_cat` to the screen. It is only the first layer, but `#guard` runs code at compile time.
- Refresh 4.12's timing ("about 52 s"), and reword its "m11 held on its own".
- Fit the proof chip in the header: shorten it, and put the theorem name in a tooltip.

### Belongs to later milestones (not counted against milestone 1)

- Speed: group-own-inverse takes 38 to 42 s and s12 19 s, against the goal of a first question in under 2 s (row 12).
- Visual fixes, Playwright in CI, views, glosses and undo: milestone 2.
- Breadth (generation, z3, concepts, real deontic questions): milestones 2 and 3.
- Measured novelty: milestones 3 to 5.

### What would raise each rating to OUTSTANDING

- **A:** defects 1 and 2 fixed, with tests that fail under mutation.
- **B:** no two steps that contradict each other, and every step body true under floors and fixed sizes, held by the property test. Optionally, export the room's own bounded judgements as `decide` theorems ("idle up to n", "not needed", "inconsistent by the small-model bound"), so every "why" is kernel-checked.
- **C:** milestone 3's breadth, measured on held-out text.
- **D:** the first question in under 2 s everywhere, Playwright in CI, and a chip that fits.
- **E:** README and 4.12 true sentence by sentence, and every "held by" shown to fail under mutation.
- **F:** a pre-registered result showing that the questions-plus-certificates loop catches unfaithful formalisations that LLMs miss, both as proposer and as judge.

The repo at /home/claude/proof-breaker is untouched: `git status` is clean at `fabf83c`.
