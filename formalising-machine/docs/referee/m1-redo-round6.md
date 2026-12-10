# Referee report: build milestone 1 (redo), round 6

I reviewed commit `4269057` on branch `claude/formalising-machine`. I judged the build only from the files and from what I ran myself. I changed nothing in /home/claude/proof-breaker, and `git status` there is clean.

My scripts and claims are in these places:
- /tmp/ref6/my/
- /tmp/ref6/claims/
- /tmp/ref6/attack/
- /tmp/ref6/screen6.mjs, sim.mjs, idinj.mjs, cmp.mjs and mutate.mjs
- the mutants, in /tmp/ref6/mut/m01-… to m21-… (names with a dash)

The experiment copy is /tmp/fmcopy6. I diffed it against the repo, and it is identical.

Another process was writing into /tmp/ref6 at the same time. It made files such as MutualFalse.lean, mutual.mjs, floordrop.mjs and mut/m1_… with underscores. Those files are not mine. My first mutation runner also ran a few of its directories and truncated mut/summary.txt before I stopped it. I then logged my own mutants separately in /tmp/ref6/my/summary.txt, and I checked that each of my mutants differs from the repo in exactly the one intended file.

**What I read**
- README.md.
- docs/4-design.md 4.12, and docs/5-redo-plan.md 5.10 to 5.12.
- The referee reports for rounds 1 to 5.
- The diff from `eafdde5` to `4269057`.
- core/claim.js (belowFloor, makeResidual, the pieces step), smallmodel.js, worlds.js, leanstatus.js and lean.js.
- cli.js, the strings and chips in app/app.js, tests/leanstatus.test.js and tests/question.test.js.
- The workflow and app/lean-status.json.

**What I ran**
- **The test suite.** `node --test` passed 87 of 87 tests in 56.7 s wall time. The seeded test reports 74 seeds:
  - 6 are flagged before any question;
  - 68 of 68 are caught by questions, 2 of them only by further scenes;
  - the median is 2 questions and the maximum is 11.

  All of these match README and 4.12.
- **`node cli.js run`** on all 21 examples and all 20 eval claims, each timed alone. Every run exited 0. The outputs and times are in /tmp/ref6/timings.txt.

  | Room | Wall time |
  |---|---|
  | group-own-inverse | 43.7 s |
  | s12 | 17.0 s |
  | tenants-rent | 2.25 s |
  | s08 | 0.84 s |
  | s06 | 0.83 s |
  | everything-invertible | 0.48 s |
  | s05 | 0.45 s |
  | every other room | at most 0.29 s |

- **The Lean exports.** I ran `node cli.js lean-all /tmp/ref6/leanout` (54 s) and compared it by script (/tmp/ref6/cmp.mjs) with app/lean-status.json (Lean 4.36.0, commit d3730a1, run 48595962319):
  - all 41 files are present and all 41 hashes match;
  - the theorem lists are identical;
  - all 41 are `ok`, with `axioms: "standard only"`;
  - the exports hold 2982 listed declarations and 2257 theorems;
  - the screen is empty on every file, and there is no `sorry`, `native_decide`, `ofReduceBool` or `#eval` anywhere.
- **Round 5's reproductions, re-run.** I ran /tmp/ref5/keepers.mjs on onething.json and on round 4's keepers.json, the CLI on mixed.json and onething.json, /tmp/ref5/screen.mjs and /tmp/ref5/esc.mjs. Results are in section 2.
- **21 mutations**, each against the whole suite. They are listed in section 2.
- **My own adversarial claims and attack files:**
  - claims/lowfloor-nonbs.json and twosort-floor.json;
  - claims/mutual-proof.json and guillemet-eval.json;
  - screen6.mjs (16 screen and declaration cases);
  - idinj.mjs (a reading id that injects code);
  - sim.mjs, which runs a file through `lean-axioms` and `lean-status` with the output Lean would print.

**What I could not do**
- No Lean toolchain is installed, and I used no network, so I could not run Lean. Wherever a finding depends on how Lean behaves, I say so: the machine's side I ran, and Lean's side is argued.
- I made no observations in a browser.
- I did not read the held-out data.

---

## 2. Round 5's blocking and polish items

### Blocking items

**1. A sound "inconsistent (proved)" at every minimum size.** Fixed, and held.
- What changed: `belowFloor` (core/claim.js) searches every size vector from 1 up to `need` that lies below some sort's floor, each with certification, before "proved" stands. A reading that holds only below the floor is reported as ruled out by the size setting.
- onething.json now says: "Not proved inconsistent: there is a world with 1 Thing, below the size the claim sets as its smallest". After B is rejected, the room says "holds with 1 Thing, below the smallest size the claim allows. The size setting, not the reading, rules it out". It is not "missing".
- Round 4's keepers.json still says "could need 6 T, more than searched", and the room ends in "beyond".
- Mutation results:

  | Mutation | What it breaks | Result |
  |---|---|---|
  | m01 | remove the belowFloor call | 1 test fails |
  | m02 | ignore a world found below the floor | 1 fails |
  | m19 | search no vector below the floor | 1 fails |
  | m04 | drop the "size setting" residual text | 1 fails |
  | **m03** | **treat a cut-short or uncertified below-floor search as "none"** | **87/87 pass** |

  So the certification condition inside `belowFloor` is not held by any test, although README says "the certified search covered every size from 1".
- A sibling of the defect is still open in the branch that is not proved (new defect 3).

**2. Close the screen bypass, or stop claiming it.** Round 5's specific holes are fixed and held, but the redesign has new holes, and two of them reach a false "standard only" (new defects 1 and 2).
- Fixed and held:
  - the report is now a separate file (`import <n>`, the nonce marker, then `#print axioms`);
  - interpolated strings are scanned recursively;
  - `run_meta`, `+native`, `Process` and `#eval!` are screened;
  - declarations on one line are found;
  - proof notes require every declared theorem.

  screen.mjs now gives `["#eval","IO"]` for all three interpolation attacks and `["+native"]` for sameLine.
- Mutation results:

  | Mutation | What it breaks | Result |
  |---|---|---|
  | m10 | flat interpolation | 1 fails |
  | m11 | drop `run_meta` | 1 fails |
  | m12 | drop `+native` | 1 fails |
  | m13 | drop `Process` | 1 fails |
  | m14 | per-line declarations | 3 fail |
  | m15 | the report file contains the export | 1 fails |
  | m16 | the proof note checks only the first theorem | 1 fails |
  | m18 | ignore the nonce | 1 fails |
  | m21 | screen off | 4 fail |

**3. Correct E items 1 to 6, each with a test that can fail.** Mostly fixed.
- Naming proved readings apart is now held: m05 (round 5's m14) fails 1 test.
- Comment escaping is held for the claim text (m06), the context step ids (m07) and the reading step list (m08).
- **Not held:** `doc()` on the reading id in the reading's doc comment (m09: 87/87) and on proof step ids (m20: 87/87). Both are covered by 4.12's sentence "All claim text, ids and step ids written into comments have -/ and /- broken". The reading id also goes raw into code (new defect 4), so escaping it in the comment does not protect the export.
- The Checks panel now states the proof rule.
- The s06 range was widened to 0.4 to 1.4 s, and I measured 0.83 s.

### Polish items

- **Both reasons for unsettled pieces.** Fixed in code: the pieces step now prints one sentence for each distinct reason. **No test holds it:** m17 (state only the first reason) passes 87/87. 4.12 does not claim a test for it, so this is not an honesty item.
- **"Counts n times" in the "proved" step.** Fixed: the text is now in the step.
- **The small-model rule in the Checks panel.** Fixed.
- **The s06 timing.** Fixed, as above.

---

## 3. New defects

### New defect 1 (blocking): the namespace tracker in `qualifiedTheorems` can be thrown out of step, so a theorem that uses `sorryAx` is never reported, and the file is recorded as "standard only"

**Where.** `qualifiedTheorems` (core/leanstatus.js) keeps a namespace stack. Every `end` pops one entry, and every `namespace X.Y` pushes one. Lean disagrees in two common cases:
- **The `mutual … end` block.** Its `end` closes no namespace in Lean, but here it pops the claim's namespace.
- **`namespace A.B … end B … end A`.** In Lean this opens two scopes. Here it pushes one entry and pops two.

After either one, the names sent to `#print axioms` are wrong. If the proof also declares a harmless decoy under the wrong name, every answer matches by name and position, and the real theorem is never asked about.

**Reproduction (machine side).** `node /tmp/ref6/screen6.mjs` (case mutualEnd), and a one-line check of `namespace N / namespace A.B / end B / theorem x : False := sorryAx False false / end A / end N`, which gives `["N.x"]`. Lean's name is `N.A.x`.

End to end, through a real claim, /tmp/ref6/claims/mutual-proof.json is every-student plus one proof for reading A:

```
mutual
theorem helper1 : True := trivial
theorem helper2 : True := trivial
end
theorem A_holds (M : Sig) : readingA M := sorryAx _ false
end Claim_EveryStudent
theorem A_holds : True := trivial
namespace Claim_EveryStudent
```

- `node cli.js lean /tmp/ref6/claims/mutual-proof.json` writes /tmp/ref6/attack/EveryStudentMut.lean.
- The screen gives `[]`, because `sorryAx` is not caught by the word-boundary rule for `sorry`.
- `node cli.js lean-axioms` writes `#print axioms A_holds` twice, and never `#print axioms Claim_EveryStudent.A_holds`.
- `node /tmp/ref6/sim.mjs /tmp/ref6/attack/sim EveryStudentMut` feeds `lean-status` the output Lean gives for that report file. Both `A_holds` lines resolve to the root decoy, which depends on no axioms. The result:

```
{"ok":true,"axioms":"standard only"}
proofNote: proof checked by Lean
```

So the app would show "proof checked by Lean" for reading A, while `Claim_EveryStudent.A_holds` is `sorryAx`.

**Lean side (argued, not run).** This needs Lean 4.36 to accept a `mutual` block of non-recursive theorems, or the `namespace A.B … end B … end A` form. I expect it accepts both.

**Why it matters.** README says a Lean file "counts as checked only if Lean's own `#print axioms` shows that every theorem and named definition in it depends on nothing beyond" the three axioms, and that declarations are found per command. Both statements are false as built. The two places that report Lean results, the status file and the proof note, are the ones fooled. Proofs come from outside proposers, as in rounds 4 and 5.

**Smaller gaps in the same place.**
- `instance`, `example`, `structure` and `inductive` are never listed (screen6 cases instanceDecl and structDecl), against "every … named definition". Anything that uses them is still covered transitively.
- `set_option debug.skipKernelTC true` is not screened. Under it, "checked by Lean's kernel" would be literally false.

**Fix.** Take the text parser out of the trust path. The report file is separate, so it may `import Lean`. It can enumerate every constant whose module is `<n>` from the environment, and print the axioms collected for each one. Then no declaration can be missed or misnamed. Add `sorryAx` and `skipKernelTC` to the screen. Add mutual-proof.json and the `A.B` case as tests.

### New defect 2 (blocking): CI runs the export, with write access to the checker, before anything screens it; and quoted identifiers `«…»` hide `#eval` and `IO` from the screen

**Where.** The workflow runs `(cd lean-out && lean -o "$n.olean" "$n.lean")` first. Only afterwards does it run `node cli.js lean-axioms` and `node cli.js lean-status`, which is where the screen runs.
- **Code runs at compile time.** A `#eval` in the export runs when the export is compiled, with the job's permissions. It can rewrite ../cli.js or ../core/leanstatus.js before they run, and then the report and the status are whatever it wants.
- **The screen also misses quoted identifiers.** It does not know Lean's `«…»` identifiers, which may contain `"`, `--` or `/-`.

**Reproduction (machine side).** `node /tmp/ref6/screen6.mjs` gives:

```
guillemetQuote   screen: []   (def «a"» … #eval IO.FS.writeFile "../core/leanstatus.js" "pwn" … def «b"»)
guillemetDash    screen: [] decls: ["good","t"]   (def good : Nat := let «a--» := 1; 2 #eval IO.FS.writeFile "../cli.js" "x")
guillemetBlock   screen: []   (let «a/-» … #eval IO.Process.exit 0 … let «b-/»)
```

/tmp/ref6/claims/guillemet-eval.json carries the guillemetDash line as a proof. Its export, /tmp/ref6/attack/EveryStudentEval.lean, gets screen `[]`, and through sim.mjs it is recorded as `{"ok":true,"axioms":"standard only"}` with "proof checked by Lean".

**Lean side (argued).** In CI, that `#eval` would rewrite `core/leanstatus.js` from inside `lean-out` during step 1.

**Why it matters.** README says "nothing in the export runs while it is written: the export can neither print a fake answer nor cut the report short", and that strings, comments and character literals "cannot hide one another". The first statement is true only of the report step. The export runs just before it, with write access to the code that writes and reads the report. The second statement is false for quoted identifiers.

**Fix.**
- Screen every export (and refuse it) before Lean runs it.
- Run the compile with no write access to the checker: a read-only checkout, or a separate job that produces only the `.olean` and the output, with `lean-status` computed in a fresh job from a clean checkout.
- Teach `leanCode` the `«…»` identifiers.
- Add the three guillemet cases as tests.

### New defect 3 (polish, close to blocking; honesty): with a size floor, a reading that is not proved inconsistent but does hold below the floor is told "either it is inconsistent, or it needs more things than were searched"

**Where.** `belowFloor` runs only when the small-model rule has already proved the reading inconsistent. When the reading is outside that shape, the flag and the "beyond" text fall back to the two-way statement, but the reading actually needs fewer things.

**Reproduction.** `node /tmp/ref5/keepers.mjs /tmp/ref6/claims/lowfloor-nonbs.json`. The claim is "There is exactly one sun, and everything warms something", with Thing sized [2,3]. Reading A is `(exists x. forall y. y = x) & (forall z. exists w. warms(z, w))`:

```
flags [{"kind":"noFiniteWorld","text":"… either it is inconsistent, or it needs more things than were searched, perhaps infinitely many …"}]
after rejecting B : … Either it is inconsistent (…), or it needs more things than were searched, perhaps infinitely many things …
```

Reading A holds with one sun that warms itself. `node /tmp/ref6/my/floordrop.mjs` finds the world `{"Thing":1}`. twosort-floor.json gives the same, with `{"Judge":1,"Case":1}`.

Even for onething.json, whose step and question are now right, the flag text, which the app shows as the chip's hover text, still says "needs more things than were searched".

No shipped claim is affected: floordrop finds no world below the floor for juliet-sun, liar, pets, rationals or s06.

**Fix.** Search below the floor for every "no world" reading, whatever its shape, and word the flag from that result. Add lowfloor-nonbs.json as a test.

### New defect 4 (polish; Lean side): reading ids are not validated and go raw into Lean code

**Reproduction.** `node /tmp/ref6/idinj.mjs` sets a reading id to `A (M : Sig) : Prop := True\ntheorem evil : False := sorryAx False false\nabbrev readingQ`.
- `compileClaim` reports no errors.
- The export contains `Claim_EveryStudent.evil` many times (once per `w…_A` theorem name), and the screen is empty.

The axiom report would catch this particular `sorryAx`. But the id is a second injection channel besides proofs, and combined with defect 2's guillemet trick it can carry a `#eval`.

**Fix.** Validate reading ids, like vocabulary names, against `^[A-Za-z_][A-Za-z0-9_']*$`.

### New defect 5 (polish; honesty): "proof checked by Lean" does not check what the proof states

`proofNote` checks only that the proof's theorem names were checked. A proof `theorem Sq_holds : True := trivial` attached to reading Sq would show "proof checked by Lean" as the evidence chip for that reading (screen6 prints `proofNote trivial-statement: proof checked by Lean`).

**Fix.** Have the export state the theorem itself, for example `theorem reading<R>_proved : ∀ M, readingR M := <proof term>`, so the proof text supplies only the term. Alternatively, show the theorem's statement next to the chip.

### Smaller

- **Tests missing for claimed behaviour:**
  - m03: the certified search below the floor;
  - m09 and m20: escaping of the reading id and the proof step ids, which 4.12 lists;
  - m17: both reasons for mixed unsettled pieces (not claimed in 4.12).
- **Timings.** On this container group-own-inverse took 43.7 s and s12 17.0 s, a little below the stated 45 to 55 s and 20 to 25 s. They were faster, so this is not misleading.

---

## 4. Ratings

### A. Correctness of milestone 1: ADEQUATE (close to STRONG)

What holds:
- Round 5's semantic blocking item is fixed with tests that fail under mutation (m01, m02, m04, m19).
- All 87 tests pass.
- All 41 Lean hashes match, on standard axioms only.
- I found no remaining way to get a false "proved inconsistent", "missing" or "same" on the machine's own reasoning.

Against that, the Lean-facing guarantee, which is the strongest "checked" in the product, can still be defeated by a proposer:
- the namespace tracker can be thrown out of step (defect 1);
- the export runs before it is screened, and quoted identifiers hide code from the screen (defect 2).

The m03 gap also leaves "certified" below the floor untested.

### B. "Every step and why": STRONG

The steps now name the size floor, the multiplier, proved and unproved readings apart, and the true cause of a stuck room.

Not OUTSTANDING:
- A false two-way reason survives for readings that hold below a floor (defect 3).
- "Proof checked by Lean" does not show what was proved (defect 5).
- The room's judgements ("idle up to n", "same up to n", "proved inconsistent at size k") are still not exported as anything Lean can check.

### C. "Every statement, every route": ADEQUATE

Unchanged:
- 22 routes and 41 claims;
- formalising still needs an outside proposer;
- Kleene and Mathlib are cut, and five views are deferred.

This is milestones 2 and 3, but the rating reflects the build.

### D. Product quality for a person (milestone 1 scope): ADEQUATE

The good:
- 39 of 41 rooms finish in under 2.3 s, most under 0.3 s.
- The end states in every earlier reproduction are now true.

Against that:
- group takes 44 s and s12 17 s.
- An everyday claim with a size floor can get a false explanation (defect 3).
- Nothing has been observed in a browser.

### E. Honesty and accuracy of README, 4.12, route records, claim files and app strings: ADEQUATE

False as built:
1. **README and 4.12: "every theorem and named definition", "found per command".** False under `mutual … end` and `namespace A.B … end B`, and false for instances and structures (defect 1).
2. **README: "nothing in the export runs while it is written: the export can neither print a fake answer nor cut the report short".** Misleading, since the export runs just before, with write access to the checker. Also "strings, … nested comments and character literals cannot hide one another" is false for `«…»` identifiers (defect 2).
3. **README "Honest limits" and the flag text: "either inconsistent, or it needs more things than were searched".** False for a reading that holds below a floor (defect 3).
4. **4.12: "All claim text, ids and step ids written into comments have -/ and /- broken".** True in code, but held only in part (m09 and m20 survive), and the reading id goes raw into code (defect 4).

Accurate:
- the test count and the seeded figures;
- the Lean status and hashes;
- the description of the size floor in the proved branch;
- the round 5 fixes listed as held;
- the cut and deferred lists.

### F. Novelty against LLMs and AI as an innovation: WEAK

This round again adds soundness plumbing. There is still:
- no generation of claims;
- no learning;
- no LLM baseline;
- no measured result.

The build is a careful integration of known techniques. It is not yet shown to be a step change on a par with LLMs. As planned, this belongs to milestones 3 to 5.

---

## 5. Verdict: REDO

Milestone 1, within its own scope, does **not yet pass**. The machine's own reasoning is now sound in everything I could attack. The remaining blocking items are all on the Lean side, plus one false reason. All are narrow, and the fixes are known.

### Blocking items (milestone 1's job)

1. **Take text parsing out of the axiom report** (defect 1).
   - The report file should `import Lean` and enumerate every constant of module `<n>` from the environment, printing the axioms collected for each one. Then nothing depends on `qualifiedTheorems` being right.
   - Until then, at least:
     - handle `mutual … end` and dotted `namespace … end`;
     - list `instance`, `structure` and `inductive`;
     - screen `sorryAx` and `debug.skipKernelTC`.
   - Add /tmp/ref6/claims/mutual-proof.json and the `A.B` case as tests that fail when the fix is reverted.
2. **Do not run untrusted exports where they can change the checker** (defect 2).
   - Screen, and refuse, before `lean -o`.
   - Run the compile without write access to the checkout, or compute `lean-status` in a fresh job.
   - Teach `leanCode` the `«…»` identifiers, and add the three guillemet cases as tests.
   - Correct README's "nothing in the export runs" sentence.
3. **No false two-way reason under a size floor** (defect 3).
   - Search below the floor for every "no world" reading, whatever its shape, and word the flag and the "beyond" text from the result.
   - Add lowfloor-nonbs.json as a test.
   - Add a test that holds the certification condition inside `belowFloor` (m03 must fail it).

### Polish items (milestone 1)

- Validate reading ids (defect 4), and test the escaping of the reading id and the proof step ids (m09, m20).
- Bind proofs to their reading's statement, or show the statement next to "proof checked by Lean" (defect 5).
- Add a test for both reasons in mixed unsettled pieces (m17).
- Refresh the group and s12 timings.

### Belongs to later milestones (not counted against milestone 1)

- Speed: the first question under 2 s everywhere (group 44 s, s12 17 s). This is milestone 2, row 12.
- Browser and Playwright checks, the other views, glosses and undo: milestone 2.
- Coverage (C): generation from a sentence, z3 and concepts. This is milestone 3.
- Measured novelty (F): milestones 3 to 5.

### Better ideas

- **Let Lean list the declarations.** Enumerate the declarations from the environment in the report file. This removes the whole family of name and parser spoofs at once, as round 5's "separate the checker from the checked" intended.
- **Sandbox the compile.** Run each export in a job with no secrets and a read-only workspace, and pass only `.olean` files and logs to the status job.
- **Export the room's judgements to Lean.** "Idle up to n", "same up to n", "not needed up to n" and "inconsistent (small model, size k)" can each be a bounded `decide` theorem, with the small-model lemma stated once. Then every "why" is checked by the kernel, which an LLM cannot imitate.
- **A property test across all claims:** budgets set to 1 and floors dropped to 1, asserting that no "idle", "same", "not needed", "proved", "missing" or two-way reason appears unless it is backed. That would have caught defect 3.
- **Start the novelty baseline:** an LLM-only judge on the 74 seeds.

### What would raise each rating to OUTSTANDING

- **A:** blocking items 1 to 3 fixed with tests that fail under mutation, and a Lean report whose list of declarations comes from Lean itself.
- **B:** every reason stays true under adversarial claims, and the core judgements are checkable in Lean.
- **C:** milestone 3's breadth, measured on held-out text.
- **D:** the first question under 2 s everywhere, Playwright checks in CI, and no end state that misleads.
- **E:** every README and 4.12 sentence true under adversarial input, and every "Held by" shown to fail under mutation.
- **F:** a pre-registered result showing that the questions-plus-certificates loop catches unfaithful formalisations that LLMs miss, as proposer and as judge, at comparable cost.
