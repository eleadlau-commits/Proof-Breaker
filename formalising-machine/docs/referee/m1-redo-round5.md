# Referee report: build milestone 1 (redo), round 5

I reviewed commit `eafdde5` on branch `claude/formalising-machine` on 2026-12-10. I judged the build only from the files and from what I ran myself. I changed nothing in /home/claude/proof-breaker, and `git status` is clean. My scripts, claims and logs are in /tmp/ref5. The experiment copy is /tmp/fmcopy5, and the mutated copies are in /tmp/ref5/mut/<name>, with one log per mutation and /tmp/ref5/mut/summary.txt.

**What I read**
- README.md.
- docs/4-design.md 4.12, and docs/5-redo-plan.md 5.10 to 5.12.
- The referee reports for rounds 1 to 4.
- The diff from `664ceac` (round 4) to `eafdde5`.
- core/claim.js, smallmodel.js, worlds.js, pieces.js, leanstatus.js, lean.js, ground.js and facts.js (the truncation parts).
- cli.js, app/app.js (the strings and chips), all of tests/*.js, the workflow, tools/pull-lean-status.sh and app/lean-status.json.

**What I ran**
- **The test suite.** `node --test` passed 81 of 81 tests in 65.4 s wall time. The seeded test reports 74 seeds:
  - 6 are flagged before any question;
  - 68 of 68 are caught by questions, 2 of them only by further scenes;
  - the median is 2 questions and the maximum is 11.
- **`node cli.js run`** on all 21 examples and all 20 eval claims. Every run exited 0. Each was timed alone, and s06, s08, s05 and everything-invertible were run three more times:

  | Room | Wall time |
  |---|---|
  | group-own-inverse | 48.6 s |
  | s12 | 20.9 s |
  | tenants-rent | 2.33 s |
  | s06 | 1.28 to 1.36 s |
  | s08 | 0.89 to 1.05 s |
  | everything-invertible | 0.60 to 1.04 s |
  | s05 | 0.56 to 0.67 s |
  | every other room | under 0.37 s |

- **The Lean exports.** I ran `node cli.js lean-all /tmp/ref5/leanout` and compared the result by script with app/lean-status.json (Lean 4.36.0, commit 3f54fb1, run 48587757694):
  - all 41 files are present, and all 41 hashes match;
  - all 41 are `ok`, with `axioms: "standard only"`;
  - the exports hold 2257 theorems and 2982 declarations that get an axiom line;
  - the textual screen finds nothing, and there is no `sorry`, `native_decide`, `ofReduceBool` or `#eval` anywhere.
- **Round 4's reproductions, re-run.**
  - keepers.json, using /tmp/ref4/keepers.mjs.
  - atleast-nest.json.
  - atmost3.json, using /tmp/ref4/loop.mjs.
  - kf-open.json and keepers-missing.json, through the CLI.
  - The spoof and the screen cases, through the new test and my own scripts.
- **19 mutations**, each run against the whole suite. They are listed in section 2.
- **My own adversarial claims and scripts**, all in /tmp/ref5:
  - claims/onething.json, run with keepers.mjs;
  - claims/mixed.json;
  - screen.mjs and attack-proof.lean, for the Lean screen;
  - esc.mjs, for comment escaping in the export.

**What I could not do**
- No Lean toolchain is installed, and I used no network, so I could not run Lean. I took app/lean-status.json as CI's record. My Lean findings are shown at the level of the machine's own screen and parser. The full chain in new defect 2 is argued, not run.
- I made no observations in a browser. I judged the app from its code.
- I did not read the held-out data.

---

## 2. Round 4's blocking and polish items

### Blocking items

**1. Make "inconsistent (proved)" sound under "at least n".** Fixed for "at least", and held.
- `smallModelBound` (core/smallmodel.js) now passes `mult * n` down into the restrictor and the body of an outer "at least n". Nested counts multiply, so "at least 2, at least 2" needs 6.
- keepers.json now reads "Not proved inconsistent: a model, if any, could need 6 T, more than searched". After B is rejected, the room says "beyond" and not "missing".
- New tests:
  - the bound arithmetic, case by case;
  - "could need 6 T, more than searched";
  - keepers as a full room.
- Mutation results:

  | Mutation | Result |
  |---|---|
  | m5b (ignore witnesses; this survived in round 4) | 2 tests fail |
  | m5c (round 4's bug: no multiplier) | 2 tests fail |
  | m5d (drop the shape condition) | 7 tests fail |

- The rule is still unsound in another way: it ignores a sort's minimum size (new defect 1).

**2. A test that fails when each two-way search is reverted.** Fixed, and held. The new test "two-way searches" has one case per call site:
- pigeonhole pieces in the situation view (round 3's idle2);
- a stub view;
- a pigeonhole split with `LIMITS.splitConflicts = 5`.

| Mutation | Site | Result |
|---|---|---|
| m1 | `reasons`, situation branch | fails that test |
| m2 | `reasons`, view branch | fails that test |
| m3 | the split loop | fails that test |
| m13 | `either` itself (ignores the first search's budget) | 2 fail |
| m4 | revert at the fourth site, `checkClaim` | 81/81 pass |

The m4 result is what 4.12 says, and it is correct: the wrapper there throws on any cut-short search before `either` is reached.

**3. Close the axiom-report spoof.** Partly fixed.
- What changed:
  - CI now runs `<n>.axioms.lean`: the export, then `#eval IO.println "UFM-AXIOM-REPORT <32-hex nonce>"`, then one `#print axioms` per declaration.
  - `axiomReport` reads only the output after the last copy of the marker, and matches answers by position.
  - Declarations are now found at any indentation and after attributes and modifiers.
  - The screen is a single left-to-right scan, and now also refuses `#eval`, `#print`, `IO`, `run_cmd`, `elab` and macros.
- Round 4's spoof, its screen cases and the column-0 case are now tests.
- Mutation results:

  | Mutation | What it breaks | Result |
  |---|---|---|
  | m6 | ignore the nonce | 2 fail |
  | m6b | match answers by name, not position | 3 fail |
  | m7 | no string handling in the scan | 1 fails |
  | m11 | column-0 declarations only | 1 fails |
  | m12 | drop `#eval`, `#print`, `IO` from the screen | 2 fail |
  | m6c | drop the answer-count check | 81/81 pass |
  | m7b | keep plain strings as code | 81/81 pass |

  m6c is harmless, because the check by position already covers it. m7b only adds false positives, which is safe.
- But the one-pass scan can still be fooled by an interpolated string with a string inside it. Through that, the guarantee "the screen refuses all of those" fails (new defect 2).

**4. Correct every item under E, with a test for each "Held by".**
- Items 1, 2, 4 and 5 from round 4 are corrected:
  - the small-model text;
  - the pieces row;
  - the bound arithmetic;
  - the chip "can never all hold" and the stuck-room text.
- Item 3 (that the axiom check is decisive) is restated more carefully, but it is still not true as written (new defect 2).
- New untrue statements are listed under E in section 4.

### Polish items

- **The stuck room's causes.** Fixed and held.
  - It now has two lists: searches cut short (remedy: a larger budget) and pieces beyond the bound (remedy: a larger bound, or a proof).
  - atmost3 now ends: "No question can be asked … 4 pieces cannot be settled by a scene up to the bound, because the reading changes its answer above it …".
  - Mutation m9 fails the new test.
  - Left over: when a reading has both kinds of unsettled piece, the pieces step gives only the first piece's reason (`open[0].whyUnsettled`, core/claim.js:308).
- **The cap on further scenes.** Fixed and held.
  - The number of further scenes is capped at the number of size combinations, and scenes are tagged `further`.
  - atmost3 now asks 5 questions in all (2 planned and 3 further), where round 4 saw 15.
  - Mutation m10 fails the test.
- **Bounded chips.** Fixed in code:
  - "no world up to 3 N";
  - "rules conflict up to 5 Q (certified)", with a hover text saying that larger worlds were not searched.
  - The app has no test, but none is claimed.
- **Readings left standing, some proved inconsistent and some not.** Fixed in code. My claims/mixed.json gives: "…reading C, which has no scene up to 3 N. Either it is inconsistent … Reading A, also left standing, is proved inconsistent."
  - **No test holds it:** mutation m14 (`proved = []`) passes 81/81.
  - 4.12's soft-elimination row lists "readings proved inconsistent are named apart" among the things its tests hold.
- **Escaping the proof title.** Fixed and held (mutation m8 fails 1 test). But other text written into comments is still unescaped (new defect 3).

---

## 3. New defects

### New defect 1 (blocking): "proved inconsistent" ignores a sort's minimum size, so a consistent reading is certified as having "no world at all" and then called "missing"

**Where.** In `smallModelBound` (core/smallmodel.js), the needed size is `need = max(s.size[0], 1, witnesses + constants)`. The search (`sizeVectors`, core/worlds.js:16) starts at the sort's minimum `s.size[0]`, not at 1.
- So when the minimum is 2 or more, worlds smaller than the minimum are never searched.
- The cut-down argument, however, produces a world with only (witnesses + constants) things, which may be smaller than that minimum.
- prompts/formalise.md describes `size: [min, max]` as a setting that "keeps scenes small". The 19 sorts in examples and eval claims with a minimum above 1 use it that way (for example `Day [2,3]`, `Version [2,3]`, `Person [2,4]`).

**Reproduction.** Run `node /tmp/ref5/keepers.mjs /tmp/ref5/claims/onething.json`. The claim is "There is exactly one sun, and it shines.":
- the sort is Thing, with `size [2,3]`;
- reading A is `exists x:Thing. shines(x) & (forall y:Thing. y = x)`;
- reading B is `exists x:Thing. shines(x)`.

```
flags [{"kind":"inconsistent","text":"inconsistent with the context: no world at all. Proved, not just searched: in this sentence's shape any world could be cut down to 2 Thing, and every size up to that was searched, with each \"none\" certified","certified":true}]
[checked] Reading A is inconsistent with the context (proved)
after rejecting B : missing= true | the only reading your answers leave standing (A) is proved inconsistent with the context | missing | No proposed reading fits: ...
```

A world with one Thing that shines satisfies A. The room tells the person "proved, not just searched … no world at all", and then "No proposed reading fits". `node cli.js run /tmp/ref5/claims/onething.json` prints the same "[checked] … (proved)" step.

**Why it matters.** This is the same class of failure as round 4's blocking defect 1: a false certified claim that turns into a false "missing". It is narrower, but it is reached by ordinary claims that follow the prompt. Today only juliet-sun's Literal reading is called proved, and that one is genuinely inconsistent, because its context forbids it at any size.

**Fix.**
- Either call a reading proved inconsistent only when the search covered every size from 1 to `need` for each sort (search the sizes below the minimum as well),
- or word the flag and the "missing" text as "with at least 2 Thing, as the claim sets".
- Add onething.json as a test.

### New defect 2 (blocking for honesty): the one-pass screen is fooled by an interpolated string with a string inside it, so `#eval` and `IO` pass the screen, and the guarantee about the random marker stops holding

**Where.** `leanCode` (core/leanstatus.js) keeps an interpolated string `s!"…"` as code, but ends it at the next `"` character. In Lean, `s!"{"/-"}"` is one interpolated string with a string literal inside the braces. The scanner instead sees `s!"{"` and then the start of a block comment `/-`. That "comment" hides everything up to the next `-/`, which can sit inside a later ordinary string `"-/"`.

**Reproduction.** Run `node /tmp/ref5/screen.mjs`:

```
interpNested       screen: [] decls: ["x"]      (hides "#eval do … IO.FS.readFile … IO.Process.exit 0")
interpNestedLine   screen: [] decls: ["x"]      (s!"{"--"}" #eval IO.Process.exit 0)
charInInterp       screen: [] decls: ["x"]
sameLine           screen: [] decls: ["a"]      (theorem a … theorem b … := by decide +native on one line)
plusNative         screen: []                   ("+native" is not screened; the report would catch it if b were listed)
runMeta            screen: []                   (run_meta is not in the list)
```

/tmp/ref5/attack-proof.lean is a sample `proofs[].lean` that does three things:
- reads the nonce from `lean-out/<n>.axioms.lean`;
- prints `UFM-AXIOM-REPORT <nonce>` followed by fake "does not depend on any axioms" lines;
- calls `IO.Process.exit 0` before the real marker runs.

On it, `escapeHatches` gives `[]`. If Lean behaves as I expect (I could not run it), the file exits with code 0, the only marker in the output is the forged one, and `axiomReport` accepts the result for a theorem proved by `decide +native`.

**Two smaller gaps.**
- **Several declarations on one line.** `qualifiedTheorems` reads one declaration per line, so a second theorem on the same line gets no `#print axioms` line.
- **`proofNote` names the wrong theorem.** It names the first column-0 theorem of the proof text. A proof that opens with a trivial helper and puts the real theorem on the helper's line is shown as "proof checked by Lean".

**Scope.** Today's 41 exports are clean. But README says the screen "scans the file once, left to right, so strings, nested comments and character literals cannot hide one another", and that learning the nonce "needs `#eval`, `IO`, … and the textual screen refuses all of those". Both statements are false as built. Proofs come from outside proposers, including LLMs.

**Fix.** The robust fix is to keep the nonce and the report out of the file the proof runs in:
- compile the export to an `.olean`;
- run `#print axioms` from a separate file that imports it;
- or parse `lean --json` output.

The proof text then never sees the nonce and cannot cut the report short. Short of that:
- handle `{…}` nesting in interpolated strings;
- add `run_meta`, `+native` and `Process` to the screen;
- list declarations per command, not per line;
- add these cases as tests.

### New defect 3 (polish; makes a 4.12 statement false): user text is still written raw into Lean comments

**Where.** These are interpolated into comments without `doc()` (core/lean.js):
- the header block comment, with `claim.text` (around line 74);
- `Steps:` with trail step ids (line 210);
- the context step ids (line 198);
- the reading id and route (line 208 onward).

**Reproduction.** Run `node /tmp/ref5/esc.mjs`:
- A claim text containing `-/ theorem evil : True := trivial /-` puts `evil` into the code (`decls with evil: ["evil"]`).
- A trail step id with the same text puts it in twice.
- A sentence that merely contains `/-` (for example "see a/-b") leaves the header comment unterminated, and the export has 0 declarations, against 16 normally. Lean would then fail the file.

4.12 says "Text the export writes into comments has `-/` and `/-` broken". **Fix:** route every piece of claim text and every id through `doc()`, and test with the claim text and a step id.

### Smaller defects

- **No test for naming proved readings apart.** Mutation m14 survives (section 2).
- **One reason for mixed unsettled pieces.** The pieces step states only the first piece's reason when a reading has both kinds (section 2).
- **A timing out of range.** On this container s06 takes 1.28 to 1.36 s in four runs, against README's stated range of 0.4 to 1.1 s ("times vary by about 10%").
- **The Checks panel omits the proof rule.** Its text at app/app.js:548 lists what is "Checked" and "Certified" but leaves out "a reading proved inconsistent (small-model argument)", which README lists.
- **The "proved" step leaves out the multiplier.** It says "cut down to its named things and outer witnesses", but does not mention that witnesses under "at least n" count n times, so a person cannot recompute the size from the text.

---

## 4. Ratings

### A. Correctness of milestone 1: ADEQUATE (close to STRONG)

What holds:
- All four of round 4's blocking items are fixed in code.
- Three of them are now held by tests that I watched fail under mutation:
  - m1, m2, m3 and m13 for the two-way searches;
  - m5b, m5c and m5d for the bound;
  - m6, m6b, m11 and m12 for the report.
- All 81 tests pass, all 41 Lean hashes match on standard axioms only, and the timings are essentially as stated.

Against that:
- The proof rule behind "inconsistent (proved)" still certifies a false "no world at all", and then a false "missing", whenever a sort's minimum size is above 1 (new defect 1).
- The Lean "decisive" check still has a reachable bypass through its own screen (new defect 2).

Both are narrow and cheap to fix. But they sit in exactly the two places where the machine says "proved", so this cannot be STRONG.

### B. "Every step and why": STRONG

Better this round:
- The stuck room now names the true cause and the true remedy.
- Further scenes stop at a stated limit.
- Proved and unproved readings are named apart.
- The chips carry their bound.
- The "not proved" step says why ("could need 6 T, more than searched").

Not OUTSTANDING, because:
- the "proved" step can give a false reason (defect 1), and it omits the "counts n times" arithmetic;
- the room's own judgements ("idle up to n", "same up to n", "not needed", "inconsistent by small model") are still not exported as anything Lean could check.

### C. "Every statement, every route": ADEQUATE

Unchanged: 22 routes and 41 claims, all accepted by Lean. Formalising still needs an outside proposer. Kleene and Mathlib are cut, and five views are deferred. Widening coverage is milestones 2 and 3, but this rating reflects the build.

### D. Product quality for a person (milestone 1 scope): ADEQUATE

The good:
- 39 of 41 rooms run in under 1.4 s.
- The end states no longer mislead in round 4's cases: atmost3 stops after 5 questions with a true reason, and keepers ends in "beyond".
- The CLI handles every state that has no scene.

Against that:
- group-own-inverse takes 49 s and s12 21 s (disclosed).
- An everyday claim can still end in a false "No proposed reading fits" (defect 1).
- Nothing has been observed in a browser.

### E. Honesty and accuracy of README, 4.12, route records, claim files and app strings: ADEQUATE

False or not backed:
1. **README "Honest limits", and the "proved" step and flag** ("every size up to that was searched"; "no world at all"). Sizes below a sort's minimum were not searched (defect 1).
2. **README "What is checked".** It says strings, nested comments and character literals "cannot hide one another", and that the screen "refuses all of those". The 4.12 lean-status row says the same. An interpolated string with a string inside hides `#eval` and `IO` (defect 2).
3. **README and 4.12: "every theorem and named definition".** Declarations that share a line are not listed (defect 2).
4. **4.12: "Text the export writes into comments has -/ and /- broken".** False for the claim text, the step ids, the reading id and the route (defect 3).
5. **4.12's soft-elimination row: "readings proved inconsistent are named apart"**, listed among held items. Mutation m14 survives.
6. **README timing for s06** (measured 1.3 s against a stated 0.4 to 1.1 s). Also the Checks panel text omits the proof rule.

Accurate:
- the test count (81) and the seeded figures (74 seeds; 6 and 68; median 2; at most 11);
- the Lean status and hashes;
- group, s12 and tenants-rent timings;
- the description of the two-way search tests, including the honest note on the fourth site;
- the stuck room and the cap on further scenes;
- the cut and deferred lists.

### F. Novelty against LLMs and AI as an innovation: WEAK

This round again adds soundness plumbing: the multiplier, the nonce marker, the stuck room's causes and the cap. There is still:
- no claim generation;
- no learning;
- no LLM baseline;
- no measured result.

The build is a careful integration of known techniques: bounded model finding, distinguishing scenes, mutation analysis, DRUP and a Bernays–Schönfinkel small-model rule. It is not yet shown to be a step change on a par with LLMs. Row 14 of 5.12 has not started, as planned.

---

## 5. Verdict: REDO

Milestone 1, within its own scope (correctness: rows 1 to 4 plus the carried items), does **not yet pass**. It is close: both blocking items are narrow and cheap, and every other item from round 4 is fixed, mostly with tests that fail under mutation.

### Blocking items (milestone 1's job)

1. **A sound "inconsistent (proved)" at every minimum size.**
   - In `noneProvesInconsistent`, require that the certified search covered every size from 1 (not from the sort's minimum) up to `need` for each sort. Run the missing small sizes when needed.
   - Otherwise, word the flag, the step and "missing" as relative to the claim's size floor.
   - Add /tmp/ref5/claims/onething.json as a test (it must not be "proved" and must not be "missing"), and show that the test fails when the fix is reverted.
2. **Close the screen bypass, or stop claiming it.**
   - Preferably move the axiom report out of the checked file: compile to an `.olean` and `#print axioms` from an importing file, or use `lean --json`. Then the proof can neither read the nonce nor cut the report short.
   - At minimum:
     - parse interpolated strings with their `{…}` nesting;
     - screen `run_meta`, `+native` and `Process`;
     - find declarations per command, not per line;
     - make `proofNote` use the theorem the proof is meant to establish, not the first column-0 one.
   - Add screen.mjs's cases and attack-proof.lean as tests.
   - Correct README "What is checked" and the 4.12 row to match.
3. **Correct E items 1 to 6, each with a test that can fail.** This includes:
   - a test that holds the naming of proved readings apart (m14 must fail it);
   - `doc()` on all comment text (defect 3), with a test using the claim text and a step id.

### Polish items (milestone 1)

- When a reading has both kinds of unsettled piece, state both reasons in the pieces step.
- Explain "counts n times" in the "proved" step, so a person can recompute the size.
- Add the small-model rule to the Checks panel text.
- Re-measure s06, or widen the stated range.

### Belongs to later milestones (not counted against milestone 1)

- Speed: the first question under 2 s, which group (49 s) and s12 (21 s) miss. This is row 12, milestone 2.
- Browser and Playwright checks, the other views, glosses and undo: milestone 2.
- Coverage (C): generation from a sentence, z3 and concepts. This is milestone 3.
- Measured novelty (F): rows 14 and 5.1 to 5.9, milestones 3 to 5.

### Better ideas

- **Separate the checker from the checked.** Report axioms from a file that imports the compiled export. This removes the whole family of spoofs at once, instead of patching a screen over text one hole at a time.
- **Export the room's judgements to Lean.** "Idle up to n", "same up to n", "not needed up to n" and "inconsistent (small model, with the computed size)" can each be a bounded `decide` theorem, with the small-model lemma stated once. Then "why" is checked by Lean's kernel, which an LLM cannot imitate.
- **A property test across all claims:** every budget set to 1, and every size floor dropped to 1, asserting that no "idle", "same", "not needed", "proved" or "missing" appears unless it is backed. That would have caught defect 1 and round 3's defect by construction.
- **Settle "beyond" with a model.** A short Lean proof exhibiting an infinite model (for example ℕ for "no largest number") would let the room say "needs infinitely many things" outright.
- **For novelty:** run an LLM-only judge on the same 74 seeds now. It is cheap, and it starts the pre-registered comparison of "caught within k questions" against "caught by an LLM judge".

### What would raise each rating to OUTSTANDING

- **A:** blocking items 1 and 2 fixed with tests that fail under mutation, plus the all-claims property test above.
- **B:** every reason a step gives stays true under adversarial claims, and the core judgements are checkable by Lean.
- **C:** milestone 3's breadth, measured on held-out text as the share of statements within reach.
- **D:** the first question under 2 s everywhere, Playwright checks in CI, and no end state that misleads.
- **E:** every README and 4.12 sentence true under adversarial input, and every "Held by" shown to fail under mutation.
- **F:** a pre-registered result showing that the questions-plus-certificates loop catches unfaithful formalisations that LLMs (as proposer and as judge) miss, at comparable cost.
