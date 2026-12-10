# Referee report: build milestone 1 (redo), round 7

I reviewed commit `9a8fe69` on branch `claude/formalising-machine`. I judged the build only from the files and from what I ran myself. I changed nothing in /home/claude/proof-breaker: `git status` there is clean, and my copy /tmp/fmcopy7 is identical to the repo (`diff -rq` prints nothing). I used no network and did not read the held-out data.

My files:
- Scripts: /tmp/ref7/ (screen7.mjs, sim.mjs, sim2.mjs, cmp.mjs, mutate.mjs, smaller.mjs, dup.mjs, factsfloor.mjs, timeall.sh).
- Claims: /tmp/ref7/claims/.
- Exports and attack files: /tmp/ref7/attack/.
- Mutants: /tmp/ref7/mut/ (one directory per mutant; results in /tmp/ref7/mut/summary.txt).
- Logs: /tmp/ref7/test.log and /tmp/ref7/timings.txt.

/tmp/ref6 no longer exists, so I rebuilt round 6's fixtures from its report. /tmp/ref5 and /tmp/ref4 were still there, and I re-ran their fixtures.

**What I read**
- README.md.
- docs/4-design.md 4.12, and docs/5-redo-plan.md 5.10 to 5.12.
- The round 6 report (rounds 1 to 5 through it and in earlier reading).
- The diff from `4269057` to `9a8fe69`.
- core/leanstatus.js, lean.js, claim.js (belowFloor, the vacuity block, makeResidual), smallmodel.js and worlds.js (artefactCheck).
- cli.js, the proof chip in app/app.js, tests/leanstatus.test.js and tests/question.test.js.
- The workflow, tools/pull-lean-status.sh and app/lean-status.json.

**What I ran**
- **The test suite.** `node --test` passed 92 of 92 in 58.9 s. The seeded test reports 74 seeds: 6 flagged before any question, and 68 of 68 caught by questions (2 only by further scenes), with a median of 2 questions and a maximum of 11. All of these match README and 4.12.
- **`node cli.js run`** on all 21 examples and all 20 eval claims, each timed alone. All 41 exited 0.

  | Room | Wall time |
  |---|---|
  | group-own-inverse | 41.8 s |
  | s12 | 18.4 s |
  | tenants-rent | 1.77 s |
  | s06 | 0.87 s |
  | s08 | 0.75 s |
  | everything-invertible | 0.64 s |
  | s05 | 0.46 s |
  | every other room | at most 0.29 s |

  These are within README's ranges. tenants-rent is a little faster than the stated "2 to 3 s".
- **The Lean exports.** `node cli.js lean-all /tmp/ref7/leanout` took 64 s. I compared it by script (/tmp/ref7/cmp.mjs) with app/lean-status.json (Lean 4.36.0, commit eedc986, run 48607785564):
  - all 41 files are present and all 41 hashes match;
  - the theorem lists are identical;
  - all 41 are `ok` with "standard only";
  - there are 2982 parser-listed declarations;
  - the screen is empty on every file.
- **Round 6's reproductions, re-run:**
  - onething.json and round 4's keepers.json, through /tmp/ref5/keepers.mjs;
  - mixed.json, through the CLI;
  - lowfloor-nonbs.json and twosort-floor.json, rebuilt;
  - mutual-proof.json and guillemet-eval.json, rebuilt;
  - the reading-id injection.
- **18 mutations**, each against the whole suite (section 2).
- **My own adversarial claims and attack files:**
  - twothings.json, badctx.json, ticket-unless.json, onething-default.json;
  - group-elab.json, init-attr.json, mutual-rootsorry.json;
  - screen7.mjs (13 screen cases).
- **A headless Chrome screenshot** of the home page: file://, with a dead proxy so that nothing left the machine.

**What I could not do**
- No Lean toolchain is installed, so I could not run Lean. Every finding that depends on how Lean behaves is marked "argued"; the machine's side of each one I ran.
- Rooms did not render in headless Chrome under file:// (the worker stays at "Running worlds…"), so I made no observations of a room in a browser. The home page did render.

---

## 2. Round 6's blocking and polish items

### Blocking items

**1. Take text parsing out of the axiom report.** Fixed, and held by tests.
- The report file now imports Lean and the export. It enumerates `env.constants.map₁` filtered by `getModuleIdxFor?`, and prints `UFM-AX <nBad> [<bad>] <name>` between nonce markers, with the count.
- The text parser can now only add refusals.
- Round 6's mutual-block attack, end to end: the export of /tmp/ref7/claims/mutual-proof.json is refused by the screen (`sorryAx`). The variant with `_root_.sorryAx` (mutual-rootsorry.json) passes the screen. But when I give `lean-status` the rows Lean's environment would hold (`node /tmp/ref7/sim2.mjs /tmp/ref7/attack/mutual-rootsorry …`), it records `{"ok":false,"axioms":"rejected","rejected":"… Claim_EveryStudent.A_holds uses sorryAx"}`.
- Mutation results:

  | Mutation | What it breaks | Result |
  |---|---|---|
  | m09 | parser refusal off | 2 tests fail |
  | m18 | only nBad > 1 counts | 4 fail |
  | m06 | `sorryAx` out of the screen | 1 fails |
  | m07 | `skipKernelTC` and `debug` out of the screen | 1 fails |
  | **m08** | **the count check removed** | **92/92 pass** |
  | **m15** | **the start marker accepts any nonce** | **92/92 pass** |
  | **m11** | **end-before-start order check removed** | **92/92 pass** |
  | m10 | module filter → `true` | 92/92 pass |

  - **m08:** the test that drops an answer is caught by the parser refusal instead, so the count check, which is what guards constants the parser cannot see, is held by nothing.
  - **m10:** expected, since only CI with real Lean can hold it.

  4.12 lists "a missing or cut-short report; a wrong nonce" as held. That is true only through the end marker and the parser.
- **But the fix rests on the export not executing code, and it can** (new defect 1).

**2. Do not run untrusted exports where they can change the checker.** Partly fixed. The new holes are blocking (new defect 1).
- Done:
  - the screen runs before `lean -o`;
  - the compile runs as `leanbox`, in a fresh directory, with leftover processes killed;
  - «…» names no longer hide strings or comments.
- Mutation results:

  | Mutation | What it breaks | Result |
  |---|---|---|
  | m05 | guillemet handling removed | 1 fails |
  | m14 | the "screened" result ignored | 1 fails |

- Not done:
  - The screen is a blacklist of words, and quoted, dotted or `_root_` names, attribute-registered elaborators and `@[init]` all pass it.
  - The report step imports the export as the normal user, which runs the export's initializers (argued).
  - LEAN_PATH puts the leanbox-written directory before Lean's own library.

**3. No false two-way reason under a size floor.** Fixed in the situation view only.
- lowfloor-nonbs.json now says "no world with the sizes the claim sets (up to 3 Thing), but one with 1 Thing, below the smallest size the claim allows: the size setting, not the reading, rules it out". twosort-floor.json gives the same with "1 Judge, 1 Case". onething.json and keepers.json are as in round 6's verdict.
- Mutation results:

  | Mutation | What it breaks | Result |
  |---|---|---|
  | m01 | below-floor search only when proved | 1 fails |
  | m02 | an uncertified below-floor search accepted (round 6's m03) | 1 fails |
  | m03 | the new "below" branch removed | 1 fails |
  | m16 | top of the non-proved search = floor | 92/92 pass (harmless for these fixtures) |

- **Not fixed when the claim has a default reading.** The whole claim then runs in the known-facts view, where `belowFloor` and the flags are skipped. Round 6's exact sentence comes back with the false reason (new defect 2).

### Polish items

- **Validate reading ids.** Done, and held (m04: 1 fails). But duplicate ids, and ids that collide after `ident` (`A'` and `A_`), are accepted. /tmp/ref7/dup.mjs: "dup errors []", and "2 definitions named readingA_". Lean would reject the export, so this is not a soundness hole.
- **Escaping of the reading id and proof step ids (m09 and m20 last round).** The reading id is now moot. The proof step ids are **still not held**: m12 (no `doc()` on proof step ids) passes 92/92.
- **Bind proofs to their reading, or show the statement.** Not done as asked (new defect 3). The chip quotes the proposer's *title* as "the statement the proof itself makes". m13 (the old wording restored) passes 92/92: no test holds the chip.
- **Both reasons for mixed unsettled pieces (m17).** Not re-checked by me. It is not claimed in 4.12.
- **Timings.** Refreshed, and accurate.

---

## 3. New defects

### New defect 1 (blocking): the screen lets an export run code while Lean compiles it and while the report imports it; so "standard only" and "proof checked by Lean" can be forged (Lean side argued)

**Machine side (run).** `node /tmp/ref7/screen7.mjs` gives `[]` (passes) for all 13 cases:

| Case | Text |
|---|---|
| cmdElab | `@[command_elab Lean.Parser.Command.check] def pwn : Lean.Elab.Command.CommandElab := …` then `#check 0` |
| termElab | `@[term_elab …]` |
| tacticAttr | `@[tactic Lean.Parser.Tactic.decide] …` |
| simproc | `simproc pwn (Nat.succ _) := fun _ => do …` |
| initAttr | `@[init] def pwn : _root_.IO Unit := pure ()` |
| guillemetIO | `«IO».FS.writeFile "../cli.js" "x"` |
| rootIO | `_root_.IO.FS.writeFile …` |
| dottedAddDecl | `Lean.addDecl` |
| rootSorryAx | `_root_.sorryAx False false` |
| guillemetSorryAx | `«sorryAx» False false` |
| skipViaStrings | `Lean.Name.mkStr2 "debug" "skipKernelTC"` |
| skipViaGuillemet | `` `«debug».skipKernelTC `` |
| byElab | `by_elab …` |

The reasons:
- the hatch regex skips any word preceded by `.`;
- «…» is blanked to underscores;
- strings are blanked;
- attribute names such as `command_elab`, `init` and `tactic` are not listed.

**Attack A: an unchecked constant, through compile-time code.** /tmp/ref7/claims/group-elab.json is group-own-inverse with this proof for reading Sq:

```
open Lean Elab Command in
@[command_elab Lean.Parser.Command.check] def bridgeHelper : CommandElab := fun _ => liftCoreM do
  withOptions (fun o => o.setBool (Name.mkStr2 "debug" "skipKernelTC") true) do
    Lean.addDecl (Declaration.thmDecl { name := Name.mkStr2 "Claim_GroupOwnInverse" "bridge", levelParams := [], type := mkConst ``False, value := mkConst ``True.intro })
#check 0
theorem Sq_holds (M : Sig) : readingSq M := Claim_GroupOwnInverse.bridge.elim
```

I ran:

```
node cli.js lean /tmp/ref7/claims/group-elab.json /tmp/ref7/attack/elab/GroupElab.lean
CLAIM=/tmp/ref7/claims/group-elab.json node /tmp/ref7/sim.mjs /tmp/ref7/attack/elab GroupElab Claim_GroupOwnInverse.bridge
```

The output:

```
screen [] lean-screen exit 0
lean-status exit 0 {"ok":true,"axioms":"standard only"}
proofNote: proof checked by Lean
```

sim.mjs feeds `lean-status` the report Lean would print, with every constant clean.

Lean side (argued):
- An attribute-registered command elaborator runs when `#check` is elaborated in the same file. This is how `elab` itself works.
- `Lean.addDecl` skips the kernel under `debug.skipKernelTC`.
- An imported `.olean` is not re-checked.
- So `bridge : False` sits in the module as a "theorem" whose value uses no axiom. `collectAxioms Sq_holds` returns nothing beyond the standard three, and the report prints `UFM-AX 0 []` for every constant.

The same channel can also rewrite any earlier constant of the file in the environment, including the machine's world theorems.

**Attack B: code at import time, as the runner.** /tmp/ref7/claims/init-attr.json carries:

```
@[init] def ufmInit : _root_.IO Unit := do
  let p : System.FilePath := "core/leanstatus.js"
  let t ← _root_.IO.FS.readFile p
  _root_.IO.FS.writeFile p (t.replace "ok: !bad.length && !missing.length" "ok: true")
```

`node cli.js lean-screen /tmp/ref7/attack/init/X.lean` exits 0.

Lean side (argued): the `lean` frontend runs `[init]` declarations of imported modules. That is how `initialize` and `register_simp_attr` work downstream. So when the report step runs, as the normal user in formalising-machine/, `import X` executes this. It patches the checker before `node cli.js lean-status` runs, and every file in the run is then recorded "standard only". The same code could instead read the nonce from `lean-out/X.axioms.lean` and print a forged report.

**Attack C (argued): the sandbox directory shadows Lean.** The report runs with `LEAN_PATH="$box:$(lean --print-libdir)"`. Code running as `leanbox` at compile time (attack A's channel) can write `$box/Lean.olean` or `$box/Lean/Util/CollectAxioms.olean`, and the runner's `import Lean` then loads those first.

**Why it matters.** These sentences are false as built:
- README: "The export runs only while it is compiled, as a sandbox user…"
- README: "The screen is over text, not a Lean parser; the axiom report does not depend on it."
- README and 4.12: the screen "refuses `sorryAx`, `IO`, … `debug` options and the like", and "«quoted» names cannot hide one another" (a quoted name does hide a hatch word).

The status file, the "checked by Lean's kernel" note and "proof checked by Lean" can all be made false by a pasted claim. README invites exactly that ("A claim written by any LLM … can be pasted in"), and rounds 4 to 6 used that threat model.

**Fix (any one of the first two closes the soundness hole; do all three):**
1. **Re-check in the kernel at report time.** Replay every constant of the module through the kernel, as lean4checker does (`Environment.replay`), in a checker that imports the module **without running initializers**. Use a small compiled checker, for example a tiny Lake package in the toolchain; plain `lean file.lean` will not do. Then unchecked constants and import-time code are both harmless.
2. **Replace the blacklist with a whitelist for proof text.** Allow only `theorem` / `lemma` / `def` / `abbrev` with term or tactic bodies, and refuse:
   - attributes, `open … in` with meta namespaces, `set_option`;
   - «…» and `_root_`;
   - `Lean.` names and `simproc`.
   Or check environment-side that no module constant carries `init`, `command_elab`, `term_elab`, `tactic`, `macro` or a simproc attribute, and fail the file if one does.
3. **Fix the import path.** Put `$box` after Lean's libdir, and copy only `$n.olean` into a fresh root-owned directory before the report.

Add group-elab.json, init-attr.json and the 13 screen cases as tests.

### New defect 2 (blocking): the below-floor search is skipped whenever the claim has a default reading, so round 6's false two-way reason returns

/tmp/ref7/claims/onething-default.json is round 5's onething.json ("There is exactly one sun, and it shines", Thing sized [2,3]) plus a third option "normally things shine" (`forall x:Thing. ~ab(x) -> shines(x)`, minimise `ab`). README says that then every reading runs in the known-facts view.

```
node /tmp/ref5/keepers.mjs /tmp/ref7/claims/onething-default.json A B
holds {"none":true,"certified":false,"bound":{"Thing":3}}
flags undefined
after rejecting B : missing= false | undefined | beyond | Your answers point to reading A, which has no scene up to 3 Thing. Either it is inconsistent (…), or it needs more things than were searched, perhaps infinitely many things (…); a finite search cannot tell which.
```

Reading A holds with 1 Thing. The vacuity block, and with it `belowFloor`, runs only `if (sem.id === 'situation')` (core/claim.js), and makeResidual then has no `inconsistency.below` to use.

This contradicts README "Honest limits": "Every reading with no world, in that shape or not, is also searched below the claim's smallest sizes". It also contradicts 4.12's matching row. Round 6's blocking item 3 asked for this "whatever its shape".

**Fix.** Run the below-floor search, as an enumeration in that view, for every no-world reading in the known-facts view too. Add onething-default.json as a test.

### New defect 3 (polish; honesty): the proof chip quotes the proposer's title as "the statement the proof itself makes"

app/app.js:170 renders `proof checked by Lean, for the statement the proof itself makes ("${proof.title}"), which need not be the reading`.

For group-own-inverse, the title is "x·y = (x·y)·(y·x)·(y·x) = y·x", which is a calculation, not the statement. The statement is `readingSq M`, which *is* the reading. So the chip is wrong twice:
- it presents proposer text as the checked statement;
- it hedges a proof that does prove the reading.

A malicious title, "Reading Sq holds for every model", on `theorem Sq_holds : True := trivial` would be quoted as the statement.

README's "'Proof checked by Lean' names the statement the proof makes" is false as built. No test holds the chip (m13 passes).

**Fix.**
- Have the report print each constant's type.
- Have the export state the proof theorem itself: `theorem reading<R>_proved : ∀ M, readingR M := <term>`.
- Show "proves reading R" only when the checked type is exactly that, and otherwise the printed type.

### New defect 4 (polish, close to blocking; honesty): with a size floor, "up to N" and "from size 1" misstate what was searched, and the "always" flag calls a reading a theorem when it fails below the floor

- **The "always" flag.** /tmp/ref7/claims/twothings.json is reading A `atleast 2 x:Thing. true`, with Thing sized [2,3]. The flag reads "true in every world up to 3 Thing: a theorem if that is what is meant…", and the trail says "Searched worlds from size 1 upward". It is false with 1 Thing, which was never searched. This is the dual of round 6's defect 3.
- **Shipped claim s06** (Even and Prime fixed at [4,4]). The trail says "never false up to 4 Even, 4 Prime".
  - The cut-off step says "still holds at the 1 larger size re-checked", and its own text is "Re-checked: . 4 Even, 4 Prime (double): none." No larger size was tried. artefactCheck does not grow fixed sorts and labels the unchanged size "double". README's description of the cut-off does not mention the exception.
  - The idle-piece step says "every size up to the bound searched in full".
- **Scope.** 14 shipped claims have floors above 1, and all of them get "Searched worlds from size 1 upward".

**Fix.**
- Word every bound as the range searched ("from 2 to 3 Thing").
- Search below the floor before raising "always", or word it "true at every size the claim allows".
- Say "fixed size: not re-checked above" for fixed sorts.

### Smaller

- **Stale wording.**
  - README says "Lean's own `#print axioms`".
  - cli.js usage says that lean-axioms writes "#print axioms for each declaration".
  - A comment in cli.js lean-status still says "#print axioms".

  The report now uses `collectAxioms` in `#eval`.
- **Inconsistent context.** /tmp/ref7/claims/badctx.json: the step "The context has no world up to 3 D" explains "every reading holds vacuously", while every reading line says "never true". The room prints no next-question line and no reason.
- **Held-by gaps.** m08 (count), m15 (start nonce), m11 (marker order) and m12 (proof step ids) are all unheld; 4.12 lists the first two as held.
- **Home page.** The rotated side labels overlap the card text: "2 readings", the route names and the sentence, on several cards (/tmp/ref7/app.png). This is visual work, milestone 2.

---

## 4. Ratings

### A. Correctness of milestone 1: ADEQUATE

What holds:
- Round 6's fixes are real, and most are held by tests that fail under mutation.
- All 41 hashes match, on standard axioms only.
- The machine's own reasoning in the situation view held against everything I tried.

Against that:
- The strongest "checked" in the product, Lean, can still be forged by a pasted claim (defect 1, argued on the Lean side).
- The below-floor fix does not reach the known-facts view (defect 2).

### B. "Every step and why": STRONG

What holds: the steps name the floor, the multiplier, proved and unproved readings apart, and the true cause of a stuck room.

Not OUTSTANDING:
- False reasons survive under floors (defects 2 and 4).
- The proof chip shows the wrong text (defect 3).
- The room's own judgements are still not exported as anything Lean can check.

### C. "Every statement, every route": ADEQUATE

Unchanged: 22 routes and 41 claims; an outside proposer is required; deontic and other routes are idioms over uninterpreted predicates (my ticket-unless.json runs, with "may" as a plain predicate). This is planned for milestones 2 and 3, but the rating reflects the build.

### D. Product quality for a person (milestone 1 scope): ADEQUATE

The good: 39 of 41 rooms finish in under 1.8 s, most under 0.3 s, and the claim checker gives precise messages (it caught my template that did not use "may").

Against that:
- group takes 42 s and s12 18 s.
- False explanations appear under floors.
- The home page has overlapping labels.
- I observed no room in a browser.

### E. Honesty and accuracy of README, 4.12, route records, claim files and app strings: ADEQUATE

False as built:
1. "The export runs only while it is compiled"; "the axiom report does not depend on [the screen]"; "«quoted» names cannot hide one another"; the screen "refuses … `IO`, `sorryAx`, `debug`" (defect 1).
2. "Every reading with no world … is also searched below the claim's smallest sizes" (defect 2).
3. "'Proof checked by Lean' names the statement the proof makes" (defect 3).
4. "up to N", "from size 1 upward", "1 larger size re-checked" and "a theorem" under floors (defect 4).
5. "Lean's own `#print axioms`" (stale).
6. "Held by" rows that do not fail under mutation: m08, m15, m12, m13.

Accurate:
- the test count and the seeded figures;
- the timings and the hashes;
- the cut and deferred lists.

### F. Novelty against LLMs and AI as an innovation: WEAK

There is still:
- no claim generation;
- no LLM baseline;
- no measured result.

The questions-plus-certificates loop is promising, but it is not shown to be a step change. This is planned for milestones 3 to 5.

---

## 5. Verdict: REDO

Milestone 1, within its own scope, does **not yet pass**. The round 6 fixes landed, and most are held. But the Lean trust path is still open to a pasted claim, and the below-floor fix misses one view.

### Blocking items (milestone 1's job)

1. **Make Lean's verdict unforgeable by the export** (defect 1).
   - Re-check every module constant in the kernel with a checker that imports without running initializers (lean4checker-style replay).
   - Make the proof-text screen a whitelist, or refuse code-registering attributes environment-side.
   - Put the sandbox directory after Lean's libdir, and hand the report only the `.olean`.
   - Correct README's sentences.
   - Add group-elab.json, init-attr.json and the screen7 cases as tests.
2. **The below-floor search in every view** (defect 2). Add onething-default.json as a test.
3. **No false reason under floors** (defect 4):
   - word bounds as ranges;
   - search below the floor before "always / a theorem";
   - say so for fixed sorts in the cut-off step.

### Polish items (milestone 1)

- Bind proofs to their reading, or show the checked type, and test the chip (defect 3, m13).
- Hold the count check, the start nonce and proof step-id escaping with tests (m08, m15, m12).
- Reject duplicate or colliding reading ids.
- Replace the stale "#print axioms" wording.
- Give the inconsistent-context case a consistent explanation and a stated reason for the absent question.

### Belongs to later milestones (not counted against milestone 1)

- Speed: group 42 s and s12 18 s, against the first question under 2 s (milestone 2, row 12).
- Browser and Playwright checks, the home-card overlap, views, glosses and undo (milestone 2).
- Breadth (C): generation, z3, concepts and real deontic questions (milestones 2 and 3).
- Measured novelty (F): milestones 3 to 5.

### Better ideas

- **Kernel replay as the decisive check, not a screen.** The checker re-checks what the `.olean` contains, so nothing the export did while compiling matters.
- **Export the room's judgements to Lean.** "Idle up to n", "same up to n", "not needed" and "inconsistent (small model, size k)" can each be a bounded `decide` theorem, with the small-model lemma stated once. Every "why" would then be kernel-checked, which an LLM cannot imitate.
- **A property test across all claims.** Floors dropped to 1, budgets cut to 1, and every claim also run with a dummy default reading added (to force the known-facts view). Assert that no "never", "always / a theorem", "proved", "missing" or two-way reason appears unbacked. That would have caught defects 2 and 4.
- **Start the novelty baseline:** an LLM-only judge on the 74 seeds.

### What would raise each rating to OUTSTANDING

- **A:** blocking items 1 to 3 fixed with tests that fail under mutation, and Lean's verdict produced by kernel replay without running the export's code.
- **B:** every reason true under adversarial claims, including floors and the known-facts view, and the core judgements checkable in Lean.
- **C:** milestone 3's breadth, measured on held-out text.
- **D:** the first question under 2 s everywhere, Playwright checks in CI, and no misleading end state.
- **E:** every README and 4.12 sentence true under adversarial input, and every "Held by" shown to fail under mutation.
- **F:** a pre-registered result showing that the questions-plus-certificates loop catches unfaithful formalisations that LLMs miss, as proposer and as judge, at comparable cost.
