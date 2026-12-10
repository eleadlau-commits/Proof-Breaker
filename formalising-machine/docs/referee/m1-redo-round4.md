# Referee report: build milestone 1 (redo), round 4

I reviewed commit `664ceac` on branch `claude/formalising-machine`, on 2026-12-10. I judged the work only from the files and from what I ran myself. I changed nothing in /home/claude/proof-breaker; `git status` is clean. My scripts, claims and logs are in /tmp/ref4. A copy of the repository for experiments is in /tmp/fmcopy4, and the mutated copies are in /tmp/ref4/mut/<name>.

**What I read**
- README.md.
- docs/4-design.md 4.12, and docs/5-redo-plan.md 5.10 to 5.12.
- The three earlier referee reports.
- The diff from `f47549a` (round 3) to `HEAD`.
- core/claim.js, worlds.js, pieces.js, smallmodel.js, leanstatus.js and lean.js (proof insertion), plus cli.js, app/app.js, all of tests/*.js and the workflow.

**What I ran**
- `node --test`: 73 of 73 pass, in 64.1 s wall time. The seeded test logs 74 seeds: 6 flagged before any question and 68 caught by questions (2 of them only by further scenes). The median is 2 questions and the maximum 11.
- `node cli.js run` on all 21 examples and all 20 eval claims, each one timed, all with exit code 0. Wall times:

  | Room | Time |
  |---|---|
  | group-own-inverse | 50.2 s |
  | s12 | 20.1 s |
  | tenants-rent | 2.33 s |
  | s06 | 1.17 s |
  | s08 | 0.94 s |
  | everything-invertible | 0.60 s |
  | s05 | 0.49 s |
  | every other room | under 0.4 s |

  All of these are within the ranges README states.
- `node cli.js lean-all /tmp/ref4/leanout`, compared by script with app/lean-status.json (CI run 48578607790, commit 31647d5, Lean 4.36.0):
  - All 41 hashes match, all 41 files are `ok`, and every file is `axioms: "standard only"`.
  - The 2257 exported theorems contain no `sorry`, `native_decide`, `axiom`, `#eval`, `+native` or `ofReduceBool`.
  - No theorem is indented or carries an attribute or modifier.
- **Mutation testing.** I reverted or broke each round-3 fix in a copy and ran the whole suite (results under "Can each Held by test fail?").
- **Adversarial claims, with loops of simulated answers.** keepers.json (small-model soundness), atmost3.json (the stuck room), kf-open.json and keepers-missing.json (the CLI), and round 3's fixtures ratparts, pets1 and idle2. I also ran the Lean-status functions on a crafted proof and a crafted output (spoof.mjs).

**What I could not do**
- I made no observations in a browser. I judged the app from its code.
- No Lean toolchain is installed and I used no network, so I could not run Lean. I took app/lean-status.json as CI's record. My Lean-report finding is shown at the level of the parser, on Lean output written in the format Lean prints. I did not confirm it end to end in Lean.
- I did not read the held-out data.

---

## 2. Round 3's blocking and polish items

### Blocking items

**1. "Missing" against "no finite scene" depended on how the reading was written.** Fixed in structure, but the new proof behind "inconsistent" is unsound (see new defect 1).
- `makeResidual` now calls a reading missing only when the `inconsistent` flag is set (`core/claim.js:642`). That flag comes from `noneProvesInconsistent` (core/smallmodel.js), a Bernays–Schönfinkel-shape check plus a certified search.
- Round 3's fixtures now behave:
  - ratparts (density written as two rules), answered correctly, gives `beyond` with both possibilities named.
  - pets1 (pets as one formula), with three "not" answers, gives `beyond` with both possibilities named.
  - The shipped pets example gives `beyond` (P has a "some" inside an "every").
  - The dog contradiction gives "missing: proved inconsistent".
- Held by tests:
  - The mutation m4 (restore the old `conflict` rule) fails 3 tests.
  - The mutation m5 (drop the shape condition) fails 6 tests.
  - The bound arithmetic is not held. The mutation m5b, which ignores witnesses entirely (`need = consts`), passes all 73 tests.

**2. A cut-short direction was overwritten into "idle".** Fixed in code, but no test holds it.
- `either` (`core/worlds.js:86`) is now used in both branches of `reasons`, in the split loop and in `checkClaim`.
- Group-own-inverse now reads "[open] Reading Ab: 11 of 18 pieces have a reason; 7 not settled". Round 3's pigeonhole idle2 now gives "3 not settled", where round 3 saw "3 idle".
- **No test catches a regression:**
  - m1 (revert `either` in the situation branch of `reasons`) passes 73 of 73.
  - m2 (revert it in the view branch) passes 73 of 73.
  - m3 (revert it in the split loop) passes 73 of 73.
  - With m1 applied, idle2 again reports "3 idle" under the `[checked]` mark (/tmp/ref4/idle.mjs).
- The reason is that both named tests (`tests/question.test.js`, the group test and the LIMITS test) check `p.searched.every(x => x === 'none')`. Here `p.searched` is built from the same merged result that sets `idle`. After a revert, both come from the second direction only, so the check is still consistent and cannot fail.
- Round 3 asked for exactly this test (a seeded hard first direction, such as idle2) and it was not added. 4.12's "Held by" for this row is therefore false.
- The "No open questions" card is fixed. It now reads "Nothing more to ask … Steps marked 'not settled' in the trail stay unsettled", and a stuck room is reported as `open` (see new defect 3 for one false reason in it).

**3. `cli.js run` crashed on questions without a scene.** Fixed, and held for `beyond` (`tests/question.test.js`, the last test). I also ran it by hand:
- kf-open.json prints "No scene to ask (open): …".
- keepers-missing.json prints "No scene to ask (missing): …".

The `missing` and `open` states are not tested, but they share the code path.

**4. Correct every item under E, with a test for each "Held by".** Partly done.
- Fixed:
  - the one-element re-check now has a test (m10 fails it);
  - README now says 73 tests;
  - the textual screen is described as a first filter;
  - `leanNote` now says "not counted as checked … but …" rather than "Lean rejected";
  - the "Nothing more to ask" text is accurate;
  - the old "missing" README sentence is gone.
- Not fixed: the pieces row's "Held by" cannot fail (item 2 above), and new false statements came in (section 4, E).

### Polish items

- **The "beyond" sentence.** Fixed. It now reads "Your answers point to reading Strict, which has no scene up to 5 Q. Either it is inconsistent … or it needs infinitely many things …". It names the carried proof together with its own caveat ("a statement about such orders, not a proof about the rationals themselves"). Tested by a regex on the opening of the sentence.
- **`#print axioms`.** Done. CI appends a `#print axioms` line per theorem (`cli.js lean-axioms`), `lean-status` refuses anything beyond propext, Quot.sound and Classical.choice, refuses a missing report, and exits 2. The workflow sets `status=1` on that exit. Tested with sorryAx, a new axiom and a missing report. The parser can be spoofed, however (new defect 2).
- **A trail mark "open".** Done, by a regex on the step title plus an explicit mark on the stuck step.
- **Home coverage for group.** Done, inside the group test.
- **The timings in 5.12 row 12.** Done: the current figures now sit beside the old ones.

### Can each "Held by" test fail? (mutation results)

| Round-3 fix | Mutation | Result |
|---|---|---|
| `either` in the situation branch of `reasons` | m1 | 73/73 pass: **not held** |
| `either` in the view branch of `reasons` | m2 | 73/73 pass: **not held** |
| `either` in the split loop | m3 | 73/73 pass: **not held** |
| "missing" only when proved inconsistent | m4 | 3 fail: held |
| shape condition ("some" inside "every") | m5 | 6 fail: held |
| small-model bound arithmetic | m5b | 73/73 pass: **not held** |
| stuck room says "open" | m7 | 1 fails: held |
| one-element re-check | m10 | 1 fails: held |

---

## 3. New defects

### New defect 1 (blocking): "inconsistent (proved)" is unsound; a consistent reading is certified inconsistent and then called "missing"

**Where.** `core/smallmodel.js:42-45`. An "at least n x" adds n witnesses, but then walks its body with `underAll = false`. So each "some y" inside it is counted once, when it may need n different witnesses (one for each x). The computed cut-down size is too small.

**Reproduction.** Fixture: /tmp/ref4/claims/keepers.json. Script: /tmp/ref4/keepers.mjs. Run `node /tmp/ref4/keepers.mjs /tmp/ref4/claims/keepers.json`.

The claim has one sort T, sized [1, 4]. Reading A is the conjunction of four parts:
- at least 3 keepers each keep some sheep;
- no sheep is a keeper;
- no two keepers keep the same sheep;
- a universal saying there is no chain of five "keeps" steps.

All four parts are in the shape. The fourth exists only to make sizes of 8 or more too large to ground.

**Output:**

```
holds {"none":true,"certified":true,"bound":{"T":4},"cutoff":[{"label":"one more T","sizes":{"T":5},"result":"none"},{"label":"double","sizes":{"T":8},"result":"budget"}]}
[checked] Reading A is inconsistent with the context (proved)
     No "some" sits inside an "every" and there are no functions, so a world, if there were one, could be cut down to its named things and outer witnesses: 4 T. Every size up to that was searched and each "none" certified.
direct search at 6 T: found = true {"preds":{"keeper":["1","2","4"],"sheep":["0","3","5"],"keeps":["1,3","2,5","4,0"]}}
after rejecting B: true the only reading your answers leave standing (A) is proved inconsistent with the context missing No proposed reading fits: ...
```

**Why it matters.** This is a world the machine's own solver finds, at 6 T, for a reading the room calls "proved, not just searched … certified", and the person is then told that no proposed reading fits.
- The cut-off re-check catches the simpler cases. For example, "at least 2 … some …" at the default bound gives an artefact at 4. But "proved" must not depend on that net.
- The same miscount applies to any "some" nested anywhere under an outer "at least n" (in its restrictor or its body).
- No test exercises the bound arithmetic: m5b, which drops witnesses altogether, passes all 73 tests.

**The fix.** Multiply the witnesses of everything nested under an "at least n" by n, or treat an "at least" with an existential inside it as out of shape. Then add keepers.json and a "bound exceeds the search, so not proved" case as tests.

### New defect 2 (blocking for honesty, cheap to fix): the "decisive" axiom check can be spoofed by the proof text it polices

**Where.** `core/leanstatus.js:71` accepts a theorem if the string `'<name>' does not depend on any axioms` appears **anywhere** in Lean's output. A claim's `proofs[].lean` is pasted verbatim into the export (`core/lean.js:349`), so a proof can print that line itself, for example with `#eval IO.println "…"`. Lean prints it before the real `#print axioms` lines, which come at the end of the file.

**Reproduction.** Run `node /tmp/ref4/spoof.mjs`. A proof of `theorem big … := by decide +native`, followed by `#eval IO.println "'big' does not depend on any axioms"`, gives:

```
textual screen: []
axiomReport: {"ok":true,"bad":[],"missing":[]}
```

Here the Lean output I fed the parser includes the genuine `'big' depends on axioms: [Lean.ofReduceBool]`.

**The textual screen is also easy to slip past.** Comments are stripped before strings, so:
- `def s := "--" theorem t : 1 = 2 := sorry` gives `[]`;
- `"/-"` … `sorry` … `"-/"` gives `[]`.

**Theorems that get no axiom line.** Only theorems at column 0 are listed (`qualifiedTheorems`), so `@[simp] theorem`, `private theorem` and indented theorems get no `#print axioms` line.

**Scope.** Today's 41 exports are clean (checked above). This is a gap in the guarantee that README ("A Lean file counts as checked only if Lean's own `#print axioms` shows …") and 4.12 state without qualification, and the proofs come from outside proposers, including LLMs. I could not run Lean, so the spoof is shown at the parser.

**The fix.** Read only the output after a random marker printed just before the appended lines, and check each answer by its position. Also refuse `#eval`, `#print`, `run_cmd` and `IO` in proof text, and list every declaration (not only those at column 0), or use `lean --json`.

### New defect 3 (polish): the stuck room gives a false reason for pieces that were not cut short

**Where.** `core/claim.js:414` adds every `unsettled` piece to the "cut short" list. But pieces are also `unsettled` when "the reading changes its answer above the bound" (`core/claim.js:290`), and those searches finished.

**Reproduction.** Run `node /tmp/ref4/loop.mjs /tmp/ref4/claims/atmost3.json A 60` ("at most three things", with one predicate). After 2 planned questions and 13 further scenes, the room says:

```
#15 q=open ... No question can be asked, but the room is not finished: 4 searches were cut short (the reason for "or" in reading A; …). A larger budget, or a smaller vocabulary, would let them finish.
```

No search was cut short, and no budget would finish them.

### Smaller defects

- **An unbounded chip.** The "rules conflict" chip has the title "The rules of the starred reading can never all hold" (`app/app.js:177`). On ratparts it shows "rules conflict (certified)" for density, which holds in the rationals. The step itself correctly says "cannot all hold up to 5 Q".
- **Another unbounded chip.** The chip "no finite world" (`app/app.js:176`) is unbounded, while the flag text is bounded.
- **A mixed set of readings left standing.** When some of them are proved inconsistent and others are only "no scene", `beyondWhy` says of all of them "Either it is inconsistent … or it needs infinitely many things".
- **An untested escape in the export.** A proof `title` containing `-/` would close the doc comment the export writes around it (`core/lean.js:349`). Untested.

---

## 4. Ratings

### A. Correctness of milestone 1: ADEQUATE

What holds:
- Round 3's three functional blockers are fixed in code: truncation is combined, "missing" now rests on a proof rule, and the CLI works without a scene.
- 73 of 73 tests pass. All 41 Lean hashes match, with standard axioms only.
- Timings are as stated.

Against that:
- The new proof rule is unsound and certifies a false "inconsistent", which then becomes a false "missing" (new defect 1).
- The "decisive" Lean check is spoofable (new defect 2).
- The fix for round 3's main truncation defect has no test that can fail (m1, m2 and m3 survive).

The defects are again narrower than last round, but one is a false certified claim. That is the worst kind for this product.

### B. "Every step and why": STRONG

What works:
- Steps now carry "open" marks.
- The stuck room lists what was cut short.
- The beyond card names both explanations and the carried proof, with its limits.
- The group pieces say "not settled" truthfully.
- The hypothesis steps state "not needed up to 6 G (certified)".

Not OUTSTANDING, because two reasons a person would follow are false:
- the "proved … could be cut down to 4 T" step (defect 1);
- "searches were cut short … a larger budget would let them finish" (defect 3).

Also, the judgements themselves ("idle up to n", "same up to n", "not needed") are still not exported as Lean-checkable facts.

### C. "Every statement, every route": ADEQUATE

Unchanged: 22 routes and 41 claims, all exported and accepted by Lean. Kleene, Mathlib and the five views are disclosed as cut or deferred, and formalising still needs an outside proposer. Nothing widens coverage. That is milestone 3's job, but the rating reflects the build.

### D. Product quality for a person (milestone 1 scope): ADEQUATE

The room is fast on 39 of 41 claims. Group (50 s) and s12 (20 s) are slow, which is disclosed. Better than last round:
- the rationals flow ends in a readable, honest card that points to the proof;
- the CLI no longer crashes;
- "Nothing more to ask" no longer overclaims.

Still:
- An everyday tenancy reading (pets P) ends with "or it needs infinitely many things".
- "At most three things" asks 13 further scenes and then gives a false budget explanation.
- Nothing was observed in a browser.

### E. Honesty and accuracy of README, 4.12, route records, claim files and app strings: ADEQUATE

False or not backed:
1. README "Honest limits" and the 4.12 soft-elimination row describe the small-model argument as proving inconsistency. As built, it does not, for an "at least" with a "some" inside it (defect 1).
2. The 4.12 pieces row: "Held by … with the piece budget cut to almost nothing, every piece search is 'not settled' and no piece is idle". That test cannot detect the defect it is cited for (m1, m2 and m3 survive).
3. README "What is checked" and the 4.12 lean-status row: "counts only if Lean's `#print axioms` shows every theorem depends on nothing beyond …". The parser accepts a forged line (defect 2).
4. The 4.12 small-model row cites tests, but none checks the bound arithmetic (m5b survives).
5. The app chip "can never all hold" and the stuck-room text "a larger budget … would let them finish" (defect 3).

Accurate:
- the test count, the seeded counts, the timings, the Lean status;
- the route coverage statements;
- the cut and deferred lists;
- the description of the "open" room in the default case.

### F. Novelty against LLMs and AI as an innovation: WEAK

This round adds correctness and trust plumbing: the `either` combinator, a small-model rule, `#print axioms` and the stuck room. The small-model idea is the right direction, since it turns bounded search into proof, but as built it is unsound. Otherwise there is still:
- no claim generation;
- no learning;
- no comparison with an LLM baseline;
- no measured result.

Row 14 has not started. As it stands, the build is a careful integration of known techniques: bounded model finding, distinguishing scenes, circumscription, mutation analysis and DRUP. It is not yet a step change judged as good as LLMs.

---

## 5. Verdict: REDO

### Blocking items

1. **Make "inconsistent (proved)" sound.**
   - In `smallModelBound`, count every existential witness nested under an outer "at least n" n times. The same goes for nested "at least" inside "at least", and for existentials in a restrictor. Alternatively, accept only the plain prenex form (some … some, then every … every).
   - Add as tests:
     - /tmp/ref4/claims/keepers.json (must not be "proved", must not be "missing");
     - a case where the computed size exceeds the search ("not proved: more than searched");
     - a check that mutation m5b fails some test.
   - Better still, export the cut-down argument's premise (the shape and the size) next to the certified "none", so the "proved" step can be inspected.
2. **Make the truncation fix held by a test that can fail.**
   - Add round 3's idle2 (pigeonhole, a hard first direction) as a test: no "idle", and every piece "not settled".
   - Add a split whose first direction is cut short and whose second finds nothing, asserting `open` and not `same`.
   - Confirm that reverting `either` at each of its four call sites fails a test.
3. **Close the axiom-report spoof, or stop calling the check decisive.**
   - Read only the output after a random marker printed just before the appended `#print axioms` lines, matching each answer in order.
   - Refuse `#eval`, `#print`, `run_cmd` and `IO` in `proofs[].lean`.
   - List every declaration, including those with attributes, modifiers or indentation.
   - Strip strings before comments, or tokenise properly.
   - Add the spoof (spoof.mjs) as a test.
4. **Correct every item under E** (1 to 5), each with a test that can fail.

### Polish items

- **The stuck room.** Separate "cut short" from "changes its answer above the bound" and from "cannot be asked about", and give each its true remedy (defect 3).
- **Bound the chips.** For example: "rules conflict up to 5 Q (certified)", and "no world up to 5 Q" rather than "no finite world".
- **A mixed set of readings left standing.** Name which readings are proved inconsistent and which are only without a scene.
- **Further scenes on trivial readings.** Cap them, or stop them when every remaining scene gives every reading the same answer. "At most three things" asks 13 such scenes.
- **The proof title.** Escape `-/` in the title written into the export.

### Better ideas

- **Use proofs to settle "beyond".** The rationals proof (density in any order with a midpoint) shows that a consistent infinite model exists, if the claim also exhibits a nontrivial instance. A short "consistency witness" proof in Lean (an explicit infinite model) would let the room say "needs infinitely many things" outright, rather than "either … or". That is what a person needs.
- **Export the room's own judgements to Lean.** Write "idle up to n", "same up to n", "not needed up to n" and "inconsistent (small model)" as bounded `decide` theorems, together with the small-model lemma, so the reason behind each step is checked by Lean's kernel. This remains the most credible route to an "every step and why" that an LLM cannot imitate.
- **One result type for every search** (found / none-complete / none-certified / open), with a property test that sets every budget to 1 across all claims. That would make defects like round 3's impossible by construction, rather than reliant on call-site discipline.
- **Novelty.** Pre-register one measurable claim against an LLM judge on held-out items. One candidate: the rate at which formalisations that compile but are unfaithful get caught, by questions alone, within k questions. The seeded test already holds the beginnings of this benchmark, with the median at 2 questions. Running an LLM-only baseline on the same 74 seeds would be a cheap first comparison.

### What would raise each rating to OUTSTANDING

- **A:** blocking items 1 to 3 fixed, with tests proven to fail under mutation, and a property test over all claims with every budget cut.
- **B:** every reason a step gives is true under adversarial claims, and the core judgements are Lean-checkable.
- **C:** milestone 3's breadth (generation from a sentence, z3, more views), measured on held-out text as the share "within reach".
- **D:** the first question under 2 s everywhere, Playwright checks, and an end state that never misleads.
- **E:** every "Held by" demonstrably able to fail.
- **F:** a pre-registered result showing that the questions-plus-certificates loop catches unfaithful formalisations that LLMs (as proposer and as judge) miss, at comparable cost.
