# Referee report: build milestone 1 (redo), round 1

Reviewed at commit `e58010d` on branch `claude/formalising-machine`, with a clean working tree, on 2026-12-10. I judged it from the files and from what I ran myself.

**What I ran**
- `node --test tests/*.test.js`: 53 of 53 pass, in 2 min 20 s.
- `node cli.js run` on all 21 examples and all 20 eval claims, timed.
- `node cli.js lean-all /tmp/leanout`, with every hash compared against `app/lean-status.json`.
- Scripts in /tmp that replay the app's Lean lookup in Node, drive the question loop with simulated verdicts, measure how far the known-facts search really goes, and feed in three claims I wrote.

**What I could not do**
- A headless-browser check of the room was refused by the session's permission check, so I made no browser observations.
- I had no network access, so I could not see the CI runs themselves. I trust `app/lean-status.json` as a committed record.

## Summary

Milestone 1 delivers most of what it lists, and several earlier failures really are fixed:
- Lean claims in the app now come from a hash-matched CI record. All 41 exports at HEAD match that record exactly and are marked ok. The exports contain no `sorry`, no `native_decide` and no axioms.
- The S3 split of the abelian misreading is the first question.
- Theorems show which hypotheses they need.
- `bench` is gone, and the CLI is tested.
- The rationals room flags "no finite world".
- Certificates are listed in the Checks panel.
- A seeded-error test exists.

Even so, I found four correctness defects in exactly the areas that milestone 1 was meant to make trustworthy:
1. The cut-off artefact check runs, but nothing else in the room uses its result. The room then contradicts itself.
2. The artefact check grows all sorts together, so it misses artefacts.
3. On known-facts readings, pieces are still called "idle, the whole bound searched" after a capped, partly skipped search. This is the same class of false finding that round 1 called its third required change.
4. When the reading the person's answers support can never hold, the room keeps asking about a reading the person has already rejected.

There are also two acceptance gaps (a near-vacuous delete-a-route test, and Home coverage with no test), an item from row 2 that is neither built nor disclosed (the degenerate lint), and about a dozen statements in the README, 4.12, route records and app strings that the code does not back.

The verdict is **REDO**. The defects are concrete and mostly cheap to fix.

---

## A. Correctness of milestone 1: ADEQUATE

### Row by row, and the round-1 points that fall in milestone 1

**Row 1: Lean status from CI.**

Fixed, with one leak.
- `core/leanstatus.js` is the only source of Lean wording. `app/app.js:166`, `:535` and `:548` go through `proofNote`, `leanNote` and `leanSays`.
- I regenerated all 41 exports. Every sha256 equals the one in `app/lean-status.json`, which records run 48555492332 at commit 6b549dd, and every file is `ok: true`.
- I replayed the app's own path in Node: `{...claim, verdicts: []}`, then `runClaim(…, {pieces: true})`, then `exportLean`, then `sha256`, then `lookup`. For five examples it hits the CI record, and it still hits after a verdict.
- No `sorry`, `native_decide`, `axiom` or `implemented_by` appears in any export.
- "One theorem per reading per world" is tested on 4 examples (`tests/leanstatus.test.js:28-46`). I checked all 41 exports by script and found no gaps; the only apparent misses were the `…At` helper definitions.

The leak is that the test guarding Lean wording (`tests/leanstatus.test.js:7-13`) scans only `app/*.js` and `index.html`, one line at a time with a regex. Claim data shown in the History panel is not scanned. `examples/group-own-inverse.json:237` says, unconditionally, "the Lean proof (checked in CI) covers every group". That happens to be true today, since `Sq_holds` is in the record. But it is exactly the unconditional kind of string that round 1's first required change forbade.

**Row 2: artefact check, cuts, routes, delete-a-route, README and 4.12.**

The parts that are built:
- `artefactCheck` (`core/worlds.js:79-97`) does keep doubling, up to 64 times.
- Kleene and Mathlib are cut, and both the README and 4.12 say so.
- The route records no longer claim a three-valued engine.
- `bench` is removed.

Defects:

1. **The artefact finding is ignored by the rest of the room, which then contradicts it.**
   - I ran the claim "There are at most three things" (`/tmp/ref/atmost.json`). The trail says `Reading A: "never false" is an artefact of the cut-off`, and the check found a world at 4 T.
   - Yet the same report carries the flag `always`: "true in every world up to 3 T: a theorem if that is what is meant…" (`core/claim.js:213`). It counts its piece as "idle". The next question ignores the artefact world.
   - The app never renders `holds.cutoff` or `fails.cutoff`; `grep cutoff app/` finds nothing. So README line 51, "the larger world is shown", is false.
   - The existing test (`tests/question.test.js:47-57`) checks only that the trail step exists.

2. **The check grows every sort at once, so it misses artefacts that need one sort large and another small** (`core/worlds.js:80-82`).
   - I ran "There are at most three apples or at least two boxes" (`/tmp/ref/twosort.json`). The reading is false at 4 apples and 1 box.
   - The room reports, marked "checked": `"never false" also holds at 192 A, 192 B, the largest size re-checked`. It then shows the reading as never false and lists 2 idle pieces.
   - The README's "re-checked one size above the bound" reads as a property it does not have.

3. **The artefact check does not run where the docs say it does.**
   - The maths route record (`core/routes.js:84`) says "every 'never up to the bound' is re-checked one size above and at double the bound".
   - In fact only a reading's own holds and fails are re-checked (`core/claim.js:175-176`). Splits marked "same up to 6 G", idle pieces and "not needed" hypotheses are not re-checked.
   - Known-facts claims are never re-checked (`sem.id !== 'situation'`).

4. **The delete-a-route test cannot fail** (`tests/routes.test.js:21-29`).
   - `opts.routes` reaches only `rankRoutes` (`core/claim.js:155`). `compileClaim` always uses the global `ROUTES` (`core/claim.js:43`).
   - So the test checks that filtering an array shortens it by one, plus one run of every-student without "counting", a route every-student never uses.
   - The loop never runs an example that depends on the deleted record against a machine where that record is truly gone. It therefore cannot detect the dependency it names.
   - The underlying fact is that route records are nearly inert: they supply a default view, a name and cue words. Deleting one cannot break much. The test should say that, or truly delete the record from the module and run every example.

5. **"Every route has a tested example" rests on labels** (`tests/routes.test.js:11-16`).
   - The test checks only that some reading carries the route string.
   - Two routes, Time and Cause (single case), appear only in eval claims (s05, s13, s18 and s16). `examples.test.js` does not run eval claims. They run only inside the seeded test and in Lean CI.
   - That is acceptable as "runs", but nothing tests what any route does.

6. **The degenerate lint is listed in row 2's changes, is not built, and is not disclosed.**
   - `grep -ri "degenerate\|junk\|lint" core app tests` finds nothing.
   - students-piano still offers the split "1 group: g1. Nothing of the form '… is in group …'. … Group g1 lifted the piano together", with an empty group.
   - smoking-cancer still splits on "1 person: Ann smokes and gets cancer".
   - 4.12's "Not yet built" list omits the lint, and 4.11 row 5 still says "junk lint in M5".

**Row 3: pieces to the bound, unsettled shown as neutral, hypothesis necessity, the abelian misreading.**

For the plain (situation) semantics this is fixed.
- Pieces are searched over the reading's own bound with a fixed SAT budget. A search that hits the budget becomes `unsettled` (`core/pieces.js:79`).
- The app shows unsettled pieces in neutral style (`app/app.js:438-441`).
- The group room's first question is the 6-element split, with Ab false and Sq true (`tests/question.test.js:34-45` passes, and I confirmed it in the CLI output).
- The group room's trail reads "Reading Sq is a theorem: 2 of 4 hypotheses are needed".

For the known-facts semantics it is not fixed:
- `factsSemantics.find` (`core/facts.js:134-177`) stops at 4096 worlds per size (`:145`) and 512 fact sets (`:161`). It silently skips any size with more than 2^14 worlds (`:224`). It then returns `found: false` with no `budget` field (`:177`).
- `reasons` turns that into `idle: !s.budget`, which is true (`core/pieces.js:71`).
- I measured s12: size {Report 2, Day 3, Outcome 2} is cut at 4096 of 8748 worlds, and size {2, 4, 2} is skipped entirely. The room still says, marked "checked": `Reading C: 0 of 4 pieces have a reason; 4 idle — Idle (no scene tells the reading from … "drop "not"", "ab → always true" … up to 2 Report, 4 Day, 2 Outcome, the whole bound searched): a sign the piece does nothing.`
- "The whole bound searched" is false.
- Separately, calling `~ab(r)` idle is a bad judgement. With `ab` hidden and nothing fixed, every world is consistent with reading C, so the semantics simply cannot see the piece. That is not the piece doing nothing.
- Row 3's acceptance test, "no idle piece below the bound", is asserted only as "idle implies not unsettled" on the group example (`tests/question.test.js:44`). Nothing checks the known-facts path.

Hypothesis necessity applies only when the "if" part has two or more conjuncts (`core/pieces.js:131`). A one-hypothesis theorem, such as the rationals "Loose" reading, falls back to mutation and shows "5 idle". That is defensible, since the reading really is trivial, but the docs do not say so.

**Row 4: `nextQuestion` follows the leader.**

The every-student test (`tests/question.test.js:9-21`) is real, and it passes. But the fallback is wrong when the leader can never hold (`core/claim.js`, `nextQuestion`: `readingsOut.find((r) => !r.holds?.none)`). It picks the first possible reading, ignoring verdicts.

On pets-animals, answering "Doesn't count" each time (`/tmp/ref/pets.mjs`) gives:

```
2 leading P [["P","0.950",0],["Q","0.050",1]]   Q: piece Q Why "every t:Tenant" is there…
3 leading P [["P","0.997",0],["Q","0.003",2]]   Q: piece Q The scene that shows why …
4 leading P [["P","0.997",0],["Q","0.003",2]]   Q: piece Q Why "every t:Tenant" is there…
```

So the room keeps quizzing the person about Q, which they have rejected twice (weight 0.003). The only surviving reading, P, is impossible, and no "missing reading" message appears. This is round-1 point 5 again (testing an eliminated reading), combined with round-1 point A8. The carried-over pets test checks only the first question (`tests/question.test.js:59-66`).

### Carried-over items

- **The impossible pets split:** the first question is fixed and tested. The loop after verdicts is broken, as shown above.
- **The M2 seeded-error test:** it exists and passes, with 12 of 12 caught by questions and 2 flagged before any question. Its limits:
  - It covers only readings on the plain, counting and maths routes (`tests/seeded.test.js:58`).
  - Two of the four seeding families ("arguments swapped" and "a name read as") produced no inequivalent seed at all. The log reads `{"the converse":6,"restriction joined with the wrong connective":8}`.
  - One case needed exactly the maximum of 10 questions.
  - 4.12 line 406 calls this "14 seeded errors on every example and eval claim". It is 14 seeds on the plain-route readings only.
- **Home coverage computed:** done (`app/app.js:52`, `:66-72`), but **untested**. The plan requires each carried-over item "with a test", and 4.12 itself says it is "held" only "by reading the code". `homeCoverage` needs nothing from the browser except `compileClaim` and `coverage`, so a Node test is trivial.
- **The Checks certificate listing:** built (`app/app.js:530-531`, `certificateOf`) and tested on pets P (`tests/question.test.js:68-72`).

### Other round-1 points in scope

- The rationals "two different numbers" item and the proof are done. The proof `dense_of_midpoint` is honestly described as a theorem about orders with a midpoint, not about ℚ.
- Plan 5.10 still lists row 13 inside milestone 1, while 4.12 moves its z3 part to milestone 3. The plan should be made consistent.

## B. "Every step and why": ADEQUATE

What works:
- The trail now records the artefact checks with every size tried.
- It explains why an option is "not asked".
- It lists hypotheses as needed or not needed, with a counterexample size for each.
- Certificates show sizes, refutations and clause counts.
- "Checked" and "stated" are kept apart.

That is real progress. But a step whose reason is false undermines the principle more than a missing step does:
- the s12 "whole bound searched";
- the artefact step that the reading's flag contradicts;
- the "checked" claim of "also holds at 192 A, 192 B".

Verdicts are still not trail steps (row 5, not due). The question text still uses reading ids, such as "reading Q says no" (row 11, not due).

## C. "Every statement, every route": ADEQUATE

The breadth is good:
- 22 routes, each attached to at least one claim.
- 41 claims, all exported, all Lean-checked in the CI record.
- New worked examples for command, question, performative, metaphor, indexical and knowledge.

Against that:
- The coverage is shown by labels.
- Routes do not translate anything; the proposer writes the core formula. Yet README line 41 says the routes "translate into one many-sorted first-order core".
- The known-facts semantics searches only part of its bound without saying so.
- The artefact check is skipped for known-facts claims.

The README does honestly disclose the views not built, the Kleene cut and the Mathlib cut.

## D. Product quality for a person, as far as milestone 1 touches it: ADEQUATE

Measured full runs:
- rationals-dense: 58.8 s. It was under 1 s before this milestone. Most of the time goes on the artefact check, which doubles up to 320 Q.
- group-own-inverse: 47.7 s.
- s12: 20.7 s.
- pets-animals: 6.0 s, again mostly the artefact check, which goes up to 24 of each sort.
- tenants-rent: 2.4 s.
- s06 and s08: 1.1 s each.

In the app, every rerun calls `checkLeanStatus`, which runs `runClaim` a second time in the worker (`app/worker.js:18-20`, `app/app.js:142`, `:573`). So opening the rationals room costs about two minutes of CPU.

Speed is row 12, so I do not mark it down here, except that this milestone made two rooms much slower and the docs hide it (see E).

The pets loop above is a defect a person will meet. The string "No open questions — every scene for the starred reading has a verdict" (`app/app.js:373`) no longer describes the logic, which now follows the leader.

## E. Honesty and accuracy of the README, 4.12, route records and app strings: ADEQUATE

Claims the code does not back:
1. README:95 and 4.12, last paragraph: "Two rooms are slow … every other room under 1 s". In fact rationals-dense takes 59 s, pets-animals 6 s, and s06 and s08 1.1 s each.
2. README:20 says "about a minute". The suite takes 2 min 20 s.
3. README:51 says "the larger world is shown". It is not, in the app or in the CLI room.
4. README:50-51 and 4.12 describe the artefact check as re-checking "one size above the bound". It grows all sorts together and misses artefacts that need one sort large and another small.
5. `core/routes.js:84` (the maths idiom) says "every 'never up to the bound' is re-checked". Only reading-level holds and fails are re-checked, and only in the situation semantics.
6. README:82 and the app's trusted-base string (`app/app.js:535`) say "Certified: every 'none' (independent DRUP checker)". "None" results from the known-facts semantics are uncertified enumerations that are capped and sometimes skipped. Context load-bearing and conflict-collision searches run with `certify: false`.
7. README:56-57 says "Each piece … (a quantifier, … a connective …) gets a mutant". `no`, `atleast`, `atmost`, `exactly`, `share`, `raises`, `->` and `<->` get none. The room's "N of N pieces have a reason" leaves them out silently. The README does not say so, though 4.12 lists those mutants as not built.
8. 4.12 line 406: "14 seeded errors on every example and eval claim". The test covers only plain, counting and maths readings, and two of its four families produced nothing.
9. 4.12 line 407: "Lean 4 export with Bool vocabulary". Bool is used in finite mode only. every-student exports `read : Student → Book → Prop`.
10. 4.12 "Not yet built" omits the degenerate lint from row 2. 4.11 row 5 still says "junk lint in M5".
11. 4.12 lists "Home coverage … by reading the code" as "Built as designed". The plan requires a test.
12. The `routes.js` header and 4.12 say deleting a route is "tested". The test cannot detect a dependency (see A).
13. `examples/group-own-inverse.json:237` says "(checked in CI)" unconditionally.
14. The status column of the 5.12 table still reads "To do" for rows 1–4. Plan 5.10 and 4.12 disagree on whether row 13 is in milestone 1.
15. The header of `core/leanstatus.js` says adding verdicts changes the export hash. It does not, which is harmless, but it is not what the code does.

## F. Novelty against LLMs and AI as an innovation: WEAK

Milestone 1 adds correctness plumbing:
- Lean status by hash;
- a bounded artefact check;
- hypothesis necessity;
- a fix to how the next question is chosen.

These make the existing loop more trustworthy. They are not new capabilities. Round 1's assessment stands: this is a careful integration of bounded model finding, distinguishing examples, circumscription, vacuity and mutation, and DRUP-checked refutations, aimed at people who are not experts. Nothing yet learns, scales or is measured, and row 14 (5.1–5.9) has not started.

Against LLMs as an innovation, it is not a step change of equal size or larger. That is no failure of milestone 1, which was not meant to deliver novelty. But the owner asked that novelty be judged as the build now stands, and as it stands it is WEAK.

---

## Verdict: REDO

### Blocking items

1. **Use the artefact finding everywhere.** When `cutoff.artefact` is true:
   - drop or replace the `always` or `noFiniteWorld` flag;
   - mark the reading's "never" as overturned;
   - re-judge pieces against the larger world, or mark them unsettled;
   - show the artefact world in the room.

   Add a test asserting no `always` flag and no idle piece on "at most three things".
2. **Grow one sort at a time in `artefactCheck`** (each sort one size up with the others at every size from their minimum to the bound, then doubling), or state exactly what it covers and stop marking the step "checked" as a general result. Add the two-sort test ("at most three apples or at least two boxes").
3. **Make the known-facts search report truncation.** Return `budget: true` when `limited(…, 4096)`, `n2 > 512` or `safeWorlds` cut or skip a size. Then pieces become "not settled", never "idle, the whole bound searched". Do not call a piece idle when the semantics cannot see its reading at all, such as a hidden predicate with nothing fixed; say "this reading cannot be asked about here" instead. Add a test on s12, or a smaller claim of the same shape.
4. **Fix the `nextQuestion` fallback.** When the leader can never hold, ask about the live reading with the highest weight that can be true. If no live, possible reading remains, raise the "missing reading" message, with the impossible survivor named. Add a pets test that drives the loop with "Doesn't count" for three rounds.
5. **Make the delete-a-route test real.** Pass the routes into `compileClaim` and `runClaim`, or load a copy of the module without the record. Then run every example and eval claim with each record removed, asserting no errors and an unchanged result for claims that do not use that route. Otherwise drop "tested".
6. **Home coverage test:** export `homeCoverage`, or move it to core, and test it in Node, as the plan requires.
7. **The degenerate lint:** build it as row 2 lists, at least the empty-group and empty-comparison-class cases on students-piano and smoking-cancer. Or move it explicitly to row 6 in the plan and list it in 4.12's "Not yet built".
8. **Correct every item in E**: timings, test duration, "larger world shown", "every none certified", "each piece gets a mutant", the seeded scope, Bool, 4.11 row 5, delete-a-route, the group "(checked in CI)" string, the 5.12 status column and 5.10 against 4.12 on row 13. Widen the Lean-wording test to scan the strings of the example and eval claims too.

### Polish items

- Report per-family counts in the seeded test, and make "arguments swapped" and "name read as" produce real seeds. For example, seed only same-sort argument pairs, or add claims that have two constants of one sort. Extend the test beyond the plain routes.
- Stop running `runClaim` twice per rerun in the browser. Compute the Lean export from the report already returned.
- `app/app.js:373`: the "No open questions" text should describe the leader rule.
- Cap the artefact doubling by measured cost, not only by grounding budget, so that rationals (320 Q) and pets (24 of each sort) do not dominate the run time.
- Show "not analysed" pieces (the operators that get no mutant) in the piece count now, even before row 8 adds them.
- For one-hypothesis theorems, say why mutation is used instead of hypothesis necessity.

### Better ideas

- **Turn the machine's judgements into Lean theorems, not only its worlds.** "Idle up to n", "not needed up to n" and "same up to n" can each be exported as a bounded `decide` statement over `Fin k` for every k up to n. Then every "why" in the trail, not just every scene, is checked by the kernel and listed in `lean-status.json`. That would set "every step and why" apart from any LLM explanation in a way an LLM cannot imitate.
- **Replace the doubling heuristic for maths stand-ins with a parametric check.** Where a "never" survives doubling, emit the universally quantified statement as a Lean goal with the proposer's proof slot, so the artefact check ends in "proved for every size" or "open", never in a size like 320.
- On novelty, round 1's ideas F(1) and F(3) remain the only routes that I can see to a result of the kind LLMs produced: verdicts as training signal with a rising curve, and catching real unfaithful theorems that compile, at scale and against an LLM judge. Pre-register one of them now, so that milestone 3 is not the first time novelty is measured.
