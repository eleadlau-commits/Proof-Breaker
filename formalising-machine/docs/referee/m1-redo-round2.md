# Referee report: build milestone 1 (redo), round 2

I reviewed commit `3ccd935` on branch `claude/formalising-machine` with a clean working tree, on 2026-12-10. I judged it only from the files and from what I ran myself. I modified nothing in the repository. My scripts and claims are in /tmp/ref2, and a patched copy of the code for one experiment is in /tmp/fmcopy.

**What I ran**
- `node --test tests/*.test.js`: 59 of 59 pass, in 49.5 s.
- `node cli.js run` on all 21 examples and all 20 eval claims, each one timed.
- `node cli.js lean-all /tmp/leanout`, comparing every hash with `app/lean-status.json`. All 41 files match the record (CI run 48565254511, commit c42e96b) and all are `ok`. No export contains `sorry`, `native_decide`, `axiom` or `implemented_by`.
- My own claims, written to break things:
  - "at most three things";
  - a vacuous "if" whose condition first holds above the bound;
  - two claims using the known-facts semantics in which one size is too large to enumerate;
  - a tautology over four sorts.
- Question loops driven by simulated answers on pets, rationals and every-student.
- A script that tracks the Lean hash as answers are added.
- The seeded test, run in a copy with the new "further scenes" questions turned off.

**What I could not do**
- I made no browser observations. Headless Chrome tried to reach an outside update host, which the proxy refused, so I stopped using it. I judged the app from its code instead.
- I had no network access, so I trusted `app/lean-status.json` as CI's record.

---

## Blocking items from round 1: are they fixed and held by a test?

1. **Use the artefact finding everywhere.** Mostly fixed, and tested.
   - When the check finds a world above the bound, that world becomes the reading's scene, marked `beyondBound` (`core/claim.js:185-192`).
   - The "always" and "no finite world" flags disappear, because they are computed from `holds.none` and `fails.none`.
   - Idle pieces become "not settled" (`core/claim.js:277-278`).
   - The question goes to the larger world, and the app and CLI label it "only above the bound".
   - `tests/question.test.js:45-57` holds this.
   - One gap remains. The **vacuous** flag is not re-checked and is not dropped, so the room still contradicts itself (new defect 3 below).

2. **Grow one sort at a time.** Fixed, and tested.
   - `artefactCheck` (`core/worlds.js:101-133`) tries each sort one size up, with every other sort at every size up to its bound.
   - `tests/question.test.js:59-67` checks that "at most 3 apples or at least 2 boxes" fails at 4 apples and 1 box.
   - Two side effects:
     - Doubling is now a fixed pair of factors, 2 and 4 (`ARTEFACT_FACTORS`). Row 2 still says "keeps doubling" and is marked Done.
     - The cost grows as k × b^(k−1) for k sorts with bound b (see polish).

3. **Make the known-facts search report truncation.** Only partly fixed, and **no test exists**.
   - `factsSemantics.find` now returns `budget` and `cut` (`core/facts.js:141-181`).
   - Only the pieces code reads that field (`core/pieces.js`, via `reasons`). The reading's own "never true" and "never false", the "same up to the bound" verdict on splits, and the load-bearing check all ignore it (new defect 1).
   - `grep -rn "unsettled\|not settled\|budget" tests/` finds no test of this path. 4.12 nevertheless says it is "held by `tests/facts.test.js`; s12's pieces read 'not settled'".
   - The hidden-predicate case ("cannot be asked about here") is built at `core/claim.js:282`, and it is also untested.

4. **Fix the `nextQuestion` fallback.** Fixed in the engine, and tested. Defective in the app and in its rule.
   - `core/claim.js:544-548` and `:575-582` work. `tests/question.test.js:69-83` drives pets through three rounds of "Doesn't count". My own loop agrees: after two answers the room says "missing: the only reading your answers leave standing (P) can be true in no scene at all".
   - Two problems remain:
     - The app's missing-reading card still says "Each proposed reading contradicts at least one verdict" (`app/app.js:379`), which is false in this new case. The card also does not name the reading that survives.
     - The rule itself is wrong for readings that need an infinite domain (new defect 2).

5. **Make the delete-a-route test real.** Fixed, and tested.
   - `compileClaim(claim, { routes })` now takes the catalogue (`core/claim.js:24, 43-46`), and `runClaim` passes it through.
   - `tests/routes.test.js:28-43` deletes each of the 22 records. For each of the 41 claims it asserts an unchanged compile digest when the claim does not use that route, and a reported error when it does. The test can now fail.

6. **Home coverage test.** Fixed. `claimCoverage` was moved to core, and `tests/question.test.js:101-111` tests it on every example except group-own-inverse.

7. **Degenerate lint.** Moved to row 6 in the plan (5.12 row 2 and row 6). It is listed under "Not yet built" in 4.12, and 4.11 row 5 now says the same. Resolved as a disclosure.

8. **Corrections under E.** Most were made (see E). Some old ones remain, and the fixes introduced new ones.

---

## New defects

### New defect 1 (blocking): truncation in the known-facts semantics still produces false "none" and "same" findings, marked "checked"

A claim with even one minimising reading runs **every** reading through `factsSemantics` (`core/semantics.js:31-33`). This semantics enumerates worlds and skips any size with more than 2^14 of them.

My claim /tmp/ref2/kf.json is "at most two birds" plus a default reading, with a binary predicate `likes`. Size 3 has 2^15 visible worlds, so it is skipped. The room then says, marked checked:

```
[checked] Reading X: can be true, never false up to 3 Bird
```

"At most two birds" is plainly false with three birds, which is inside the bound. The other outputs agree with the false finding:
- No artefact check runs, because the room skips it outside the situation semantics.
- `fails` is `{"none":true,"bound":{"Bird":3},"certified":false,"certificate":{"searched":0,...}}`, with no sign of truncation.
- The Checks panel would read "none up to 3 Bird (not certified) … 0 sizes searched, 0 refutations checked".

In /tmp/ref2/kf2.json I added the choice "two" against "three". The room reports `[checked] "two" and "three" are the same up to 3 Bird`, and asks no question about the choice.

This also happens on a shipped claim. I wrapped `find` in a counter: on s12, **28** searches return `found: false` with `budget: true`. Only the 4 piece searches are reported as such. Among the rest:
- reading C's "never false up to 2 Report, 4 Day, 2 Outcome";
- every conclusion behind "Context c1 is not load-bearing … up to 2 Report, 4 Day, 2 Outcome".

These claims are therefore false:
- README:54, "When it is cut short it says 'not settled', never 'none'";
- README:9, "A reading the machine cannot settle is shown as open";
- the app's trusted-base string, "when it is cut short it says 'not settled'" (`app/app.js:538`);
- the 4.12 row "an enumeration that reports when it is cut short".

### New defect 2 (blocking, introduced by fix 4): the missing-reading rule rejects the right reading in the maths example

`makeResidual` raises "missing" whenever every reading still standing has `holds.none`. In rationals-dense the intended reading, Strict (density), has no finite world at all, because it needs an infinite domain.

I gave the correct answer "Doesn't count" to the first question: two rationals with nothing between them. The room then answered:

```
1 … lead Strict [["Strict","0.950",0],["Loose","0.050",1]] missing true
the only reading your answers leave standing (Strict) can be true in no scene at all
```

The trail step then tells the person that either an answer was a slip or the reading they mean was never proposed. The app's card adds "Each proposed reading contradicts at least one verdict", which is also false. Strict contradicts nothing.

The room's own "no finite world" flag says, correctly, "either inconsistent, or it needs an infinite domain (bounded search cannot tell which)". The missing-reading message drops that caveat, and also the bound: it says "in no scene at all", where the truth is "in no scene up to 5 Q". The person who answered correctly on the flagship maths claim is told they were wrong. No test covers this case. The pets test passes only because pets' P really is ruled out by its context.

### New defect 3 (blocking, item 1 not complete): the vacuous flag contradicts the artefact world

My claim /tmp/ref2/vac.json is "If there are four things, every thing is red", over things bounded at 3. The room reports both of these:

```
[checked] Reading A: "never false" is an artefact of the cut-off: it is false with 4 T
[checked] Reading A is vacuous — Its condition has no world up to 3 T (certified), so the reading holds whatever its conclusion says.
```

The flag `vacuous` is set (`core/claim.js:220-228`), and the summary bar would show it as a red chip. At 4 T the condition holds and the reading fails. The vacuity search is itself the cut-off artefact that the check exists to catch, yet it is never re-checked. README:58 says "its flags and pieces follow it", which is false for this flag. The "trivial" (one-element) flag is not re-checked either.

### New defect 4 (blocking): CI would mark a `sorry` proof as "proof checked by Lean"

The proposer's `proofs[].lean` text is pasted into the export verbatim (`core/lean.js:348-349`). CI marks a file `ok` whenever `lean "$f"` exits 0 (`.github/workflows/formalising-machine.yml:30-40`). But `lean` exits 0 on `sorry`, which only raises a warning, and it accepts any `axiom`. Nothing in `core/`, `cli.js`, the workflow or the tests looks for `sorry`, `axiom`, `native_decide` or `implemented_by` (my `grep` over all of them finds only a comment).

So a proposer's proof that ends `:= sorry` would be recorded `ok`, and `proofNote` would say "proof checked by Lean". Today's exports are clean, so nothing false is shown yet. But row 1 exists precisely so that "checked by Lean" is backed by something, and for proofs, which are the only Lean claim that goes beyond finite worlds, it is not.

### Smaller defects found

- The header of `core/leanstatus.js` says "Verdicts do not change the export, so answering questions keeps a match". On every-student the hash matches CI's record through 9 answers, then stops matching from the 10th: a judged "further scene" is a new world, and `collectWorlds` adds it to the export. The app behaves honestly, since it shows "not yet checked", but the comment is false. The new "more" questions caused this.
- 4.12 says the further scenes are held by `tests/question.test.js`. No test asserts a `more` question. They are exercised only inside the seeded test. With them turned off (/tmp/fmcopy, `NOMORE=1`), 66 of 68 seeds are caught; the two missed are s03 (negation scope) and s18 (a converse). So the further scenes are what make the test pass, and the docs should say so.
- In the app, a question is titled from `S.reading`, the reading the user selected, rather than from `q.reading` (`app/app.js:383-385`).
- Trail wording: "…settles nothing, so nothing is concluded" has a doubled "so". The artefact step comes before the run step it qualifies.

---

## A. Correctness of milestone 1: ADEQUATE

What is fixed:
- Row 1 holds. All 41 exports match CI by hash, and the Lean wording test now also scans every claim file (`tests/leanstatus.test.js:15-22`).
- Row 2 has a real delete-a-route test, coverage of every route, and every CLI command tested.
- Row 3 has pieces searched to the bound in the situation semantics, hypothesis necessity, and the S3 split asked first (`tests/question.test.js:32-43`, 42.6 s).
- Row 4 follows the leader.
- The four carried-over items are all built and tested: the pets split, the seeded test, Home coverage and the certificate listing.

Against that:
- Blocking item 3 is half done and untested.
- The new missing-reading rule gives a wrong answer on rationals.
- Item 1 leaves the vacuous flag contradicting the artefact world.
- The "ok" that CI gives a proof does not mean a proof.

Four correctness defects again, in the same areas as round 1, keep this at ADEQUATE.

## B. "Every step and why": ADEQUATE

What works:
- The artefact step now lists exactly what it covers, every size tried, and the result at each.
- The pieces step names the operators that are not analysed and why they are not.
- Truncated pieces say why they are not settled.
- The trail names the impossible survivor in the missing step.
- The Trusted-base text now lists what is and is not certified.

But a person who follows a step must be able to trust its reason, and several steps marked checked give a false one:
- "never false up to 3 Bird";
- "the same up to 3 Bird";
- s12's "not load-bearing";
- "vacuous … holds whatever its conclusion says", beside a world where it fails;
- "can be true in no scene at all" on rationals.

## C. "Every statement, every route": ADEQUATE

The breadth is unchanged: 22 routes and 41 claims, all Lean-checked. The README now says that routes translate nothing and that Kleene and Mathlib were cut. Against that:
- README:91, "examples/ 21 worked claims, every route covered", is false. The temporal and causal routes appear only in eval claims; I checked by script.
- The known-facts semantics still claims searches it never completed, which bears on "never refuse, show open" in the very domain of defaults and law.

## D. Product quality for a person (milestone 1 scope): ADEQUATE

Better than round 1:
- rationals now takes 0.1 s, against 59 s in round 1.
- pets takes 0.3–0.4 s.
- The app runs the engine once per rerun (`app/worker.js:15-20`).
- The "No open questions" text describes the leader rule.

Measured now:
- group-own-inverse takes 49–54 s and s12 takes 21.7 s.
- The new per-sort plan makes a plain tautology over four sorts take 37.8 s, of which 36.8 s is the artefact check (110 sizes).

The worst problems a person would meet:
- On rationals, a correct answer is greeted with "no reading fits".
- In pets, the missing-reading card states a false reason and does not name P.

## E. Honesty and accuracy of README, 4.12, route records, claim files and app strings: ADEQUATE

Corrected since round 1:
- "larger world shown";
- the description of the artefact check;
- the maths route record;
- "every none certified";
- "each piece gets a mutant";
- the seeded scope and counts (74 seeds; 49, 23 and 2 by family; 6 flagged; 68 caught; median 2, all of which match the test log);
- Bool;
- 4.11 row 5;
- the routes header;
- the group "(checked in CI)" string;
- the 5.12 status column;
- 5.10 against 4.12 on row 13.

Still false or unbacked:
1. README:54, README:9, `app/app.js:538` and the 4.12 known-facts row: truncation "says 'not settled', never 'none'" (defect 1).
2. The 4.12 known-facts row says it is held by `tests/facts.test.js` and s12. No such test exists.
3. The 4.12 questions row says the further scenes are held by `tests/question.test.js`. No such test exists.
4. README:58 and the 4.12 cut-off row: "its flags and pieces follow it". The vacuous and trivial flags do not.
5. README:53 says "Readings with hidden exceptions … use the known-facts view". In fact every reading of such a claim does. README:55 says every reading's "never" is re-checked above the bound. That is never done for those claims, and the README does not say so.
6. `app/app.js:379`: "Each proposed reading contradicts at least one verdict", which is false in the new missing case.
7. The header of `core/leanstatus.js` says verdicts never change the export.
8. README:91: "every route covered" by the examples.
9. README:115-116 timings. Engine time for s06 is 1.05–1.09 s and for s08 1.05 s, against the stated "between 0.5 and 1 s". pets is 0.27–0.40 s, against "under 0.3 s". The errors are small, but the line was corrected last round and is wrong again.
10. 5.12 row 2 is marked Done with "keeps doubling", but the build doubles twice (2× and 4×). 4.12 does not list this as a change.
11. 4.11 prose (`docs/4-design.md`, the divergence paragraph) still says "presupposition gets a gap value (three-valued route), and junk values are linted (M5)". This contradicts the Kleene cut and row 6. The 4.6 layout still lists `bench.js`.
12. README:82 and 4.12: "every Lean theorem … checked". A proof containing `sorry` would be counted too (defect 4).

## F. Novelty against LLMs and AI as an innovation: WEAK

This milestone adds correctness plumbing:
- per-sort artefact search;
- truncation flags on pieces;
- a corrected question fallback;
- further scenes;
- a real delete-a-route test.

None of these is a new capability. The system remains a careful, inspectable integration of bounded model finding, distinguishing scenes, circumscription, mutation and DRUP-checked refutations, aimed at people who are not experts. It still does not learn, scale or measure anything, and row 14 has not started. Against LLMs as an innovation, it is not yet a step change of equal size or larger. That is not milestone 1's job, but as the build stands the rating is WEAK.

---

## Verdict: REDO

### Blocking items

1. **Carry truncation in the known-facts semantics into every conclusion.**
   - Any `found: false` with `budget: true` must become "not settled" wherever it is used:
     - the reading's holds and fails;
     - the `run` trail step;
     - the "same up to the bound" verdict on splits;
     - `bestSplit`;
     - every conclusion inside `loadBearing`;
     - stated-claim checks;
     - the Checks panel, which must not say "0 sizes searched".
   - Add tests: /tmp/ref2/kf.json-style claims for a reading and for a split, and s12 (reading C, context c1).
   - Then correct README:9 and :54, `app/app.js:538` and the 4.12 row.
2. **Fix the missing-reading rule for readings with no finite world.**
   - A survivor flagged `noFiniteWorld` is not proof that a reading is missing. Say instead that it has no finite scene up to the bound, that it may need an infinite domain, and that finite scenes cannot ask about it further. Point to its proof if one exists.
   - Keep "missing" for survivors whose impossibility comes from a conflict or the context. Even then, say "up to the bound", not "at all".
   - Make the app's card show `q.why` and name the survivor.
   - Add tests on rationals (answer the Loose scene "Doesn't count") and on pets.
3. **Re-check, or drop, the vacuous and trivial flags against the artefact.**
   - When the reading's answer changes above the bound, or when the vacuity search itself has an artefact, the flag must not say "true for nothing".
   - Add a test with "If there are four things, every thing is red" over things bounded at 3.
4. **Make CI's `ok` mean a proof.**
   - Fail any file that contains `sorry`, `axiom`, `native_decide`, `implemented_by` or `@[extern]`. Better still, run `#print axioms` on each listed theorem and accept only the standard three.
   - Add a test with a seeded `sorry` proof that checks the pipeline's script, or a check in `cli.js lean-status` that rejects such files.
5. **Correct every item under E**, with a test for each "held by" claim in 4.12, or remove the claim.

### Polish items

- The artefact plan costs k × b^(k−1) searches plus the doubled sizes: 37.8 s for a four-sort tautology. Cap it by measured cost and say so in the step. Either restore "keeps doubling" under a budget, or change row 2's wording and list the change in 4.12.
- Add a test that asserts a `more` question and its spread over sizes. In the docs, say that 2 of the 68 seeds are caught only by further scenes.
- `differs` in the seeded test uses bound 4, while the room uses 3 (`tests/seeded.test.js:57`). Use the room's bound.
- Show "the reading cannot be asked about here" as its own status, not as "not settled", and test it.
- Title a question from `q.reading`.
- The Lean-wording regex for claim files is easy to slip past (for example "Lean confirms"). Prefer a schema in which Lean results can only appear in a `lean` field.
- Include group-own-inverse in the Home coverage test (`claimCoverage` itself is cheap; only the comparison with a full run is slow).
- Fix the trail wording ("so … so") and put the artefact step after the run step it qualifies.
- Update `docs/4-design.md` 4.6 (`bench.js`) and the 4.11 divergence paragraph.

### Better ideas

- **One result type for every search:** found, none-certified, none-complete-uncertified, or incomplete. Make every consumer (flags, splits, pieces, load-bearing, questions, Lean, app) branch on it, so that "incomplete" can never be read as "none". A single property test that runs every claim with an enumeration limit of 1 would then show that no "never", "same" or "idle" appears anywhere.
- **Replace the enumeration in the known-facts semantics with SAT-based circumscription:** a minimal model by iterated SAT, which `core/facts.js` already half does in `shrink`. That removes the truncation and makes those "none" results certifiable by the DRUP checker too.
- Round 1's suggestion stands: export the machine's judgements as bounded `decide` theorems ("idle up to n", "not needed up to n", "same up to n"), so that every "why" in the trail is checked by Lean's kernel. That is the most credible route to an "every step and why" that an LLM cannot imitate.
- On novelty, pre-register one measurable claim now: verdicts as a training signal with a rising curve, or catching unfaithful theorems that compile, at scale, against an LLM judge. Then milestone 3 will not be the first time novelty is measured.
