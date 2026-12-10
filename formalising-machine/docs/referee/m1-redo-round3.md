# Referee report: build milestone 1 (redo), round 3

I reviewed commit `f47549a` on branch `claude/formalising-machine`, on 2026-12-10, with a clean working tree. I judged the work only from the files and from what I ran myself. I changed nothing in the repository. My claims and scripts are in /tmp/ref3. A patched copy of the code, used for one instrumentation experiment, is in /tmp/fmcopy3.

**What I ran**
- `node --test tests/*.test.js`: 66 of 66 pass, in 51.9 s. The seeded test logs 74 seeds: 49 converses, 23 wrong connectives and 2 negation scopes. Of these, 6 are flagged before any question and 68 are caught by questions, 2 of them only by the further scenes. The median is 2 questions and the maximum 11.
- `node cli.js run` on all 21 examples and all 20 eval claims, each one timed. Engine times: group-own-inverse 47 s, s12 20.9 s, tenants-rent 2.4 s, s08 0.98 s, s06 0.95 s, s05 0.53 s, everything-invertible 0.46 s, pets 0.32 s, and every other room under 0.2 s.
- `node cli.js lean-all /tmp/ref3/leanout`, comparing it with `app/lean-status.json` (CI run 48571274939, commit a08b018, Lean 4.36.0). All 41 hashes match, all 41 files are `ok`, and no export contains `sorry`, `native_decide`, `axiom` or `implemented_by`.
- My own claims and seeded errors (described below), question loops driven by simulated answers, and an instrumented copy of `core/pieces.js`.

**What I could not do**
- I made no observations in a browser. I judged the app from its code.
- With no network access, I took `app/lean-status.json` as CI's record.

---

## Round 2's blocking items: are they fixed, and does a test hold each one?

1. **Truncation in the known-facts view carried into every conclusion.** Fixed for the known-facts view, and tested.
   - `cutShort` (`core/claim.js:550`) now feeds every place the round-2 report listed:
     - a reading's holds and fails, which become `open`;
     - the run step;
     - splits (`same` is false when the search was cut short);
     - `loadBearing` (`null`, shown as "not settled");
     - `checkClaim` (`ok: null`);
     - the Checks panel, which no longer says "0 sizes searched".
   - `tests/facts.test.js` holds this. It runs birds-fly, s08 and s12 with the enumeration cut to almost nothing, and I confirmed that test is not vacuous: birds-fly has 3 open results and s08 has 5. It also covers the "at most two birds" case and the case where a reading cannot be asked about.
   - On s12, reading C now reads "not settled whether it can be false", and context c1 reads "not settled as load-bearing or not".
   - **However**, the same class of defect survives on the situation side, through an overwrite in the pieces code, and it shows on a shipped example. See new defect 2.
2. **The missing-reading rule for readings with no finite world.** Fixed for the shipped rationals example only, and tested there (`tests/question.test.js:113`).
   - The rule the fix rests on is "missing only if every reading still standing has `conflict`". But `conflict` is set only for readings written as two or more `parts` (`core/claim.js:245-252`). That is a fact about how the reading was written, not about whether it can be true. It fails both ways. See new defect 1.
3. **Re-check, or drop, the vacuous and one-element flags.** Fixed (`core/claim.js:214-235`).
   - The vacuous case is tested (`tests/question.test.js:126`).
   - The one-element ("trivial") re-check works: my /tmp/ref3/triv.json, "at most one thing or at least four things", reports "holds only in one-element worlds is an artefact of the cut-off: it holds with 4 T". But it has no test, although 4.12 says it is held by a test.
4. **CI's `ok` must mean a proof.** Mostly fixed.
   - `escapeHatches` (`core/leanstatus.js:38-42`) is a list of forbidden words, applied in `cli.js lean-status`, and a seeded-`sorry` test runs the real command (`tests/leanstatus.test.js:61`).
   - It can be slipped past. A Char literal `'"'` earlier in the file makes the string-stripping regex swallow everything up to the next `"`. I tested `def c : Char := '"'` / `theorem t : 1 = 2 := by sorry` / `def d := "x"`, and it returns `[]`.
   - A `run_cmd … addDecl (.axiomDecl …)` also passes, because `axiomDecl` does not match `\baxiom\b`.
   - Round 2 suggested `#print axioms`. That was not done. A rejected file also leaves CI green, because the workflow's exit status comes only from `lean`. I list these under polish, since today's exports are clean, but README:83 and 4.12 state the guarantee without qualification.
5. **Every criterion-E item.** Most were corrected:
   - known-facts truncation;
   - the further-scenes test (now `tests/question.test.js:136`);
   - flags following the artefact;
   - the README description of the known-facts view;
   - the app's missing-reading card, which now shows `q.why`;
   - the header of `leanstatus.js`;
   - route coverage in the examples (I verified by script that only `temporal` and `causal` are missing from the examples);
   - timings (all now within the stated ranges);
   - the wording of row 2;
   - `bench.js` in 4.6;
   - the escape-hatch line.

   Some new inaccuracies came in with the fixes (see E).

**Round 2's polish items:**
- Done:
  - the artefact cap (`ARTEFACT_COMBOS`, stated in the step);
  - a test of the further scenes, with the count of 2 stated in the docs;
  - `differs` uses the room's own bound;
  - "cannot be asked about here" has its own status, with a test;
  - a question is titled from `q.reading` (`app/app.js:388`);
  - the "so … so" wording;
  - the artefact step now comes after the run step.
- Not done:
  - group-own-inverse is still outside the Home coverage test, which is disclosed;
  - the Lean-wording regex is unchanged.

---

## New defects

### New defect 1 (blocking): "missing" against "no finite scene" depends on how the reading was written, and one way gives a false finding

The rule at `core/claim.js:616` treats "the reading has `parts`" as if it meant "the reading's rules collide".

**Case 1: an infinite theory reported as a collision.** /tmp/ref3/ratparts.json is the rationals example, with Strict written as two rules instead of a formula plus context: "between any two there is another" and "there are two different rationals". These two rules are consistent; they hold in ℚ. I answered the first scene correctly ("Loose" is too loose). The room then says:

```
missing true: the only reading your answers leave standing (Strict) cannot be true in any scene up to 5 Q: its rules collide
```

The app card then says "Either one answer was a slip … or the reading you mean was never proposed". This is exactly round 2's defect 2, reached by writing the reading as several rules. It is plausible for maths: axioms are naturally written as parts.

**Case 2: an inconsistent reading reported as possibly infinite.** /tmp/ref3/pets1.json is the pets lease, with each reading written as one formula. Under the same three "Doesn't count" answers the room no longer says "missing". It says "no finite scene left to ask … what a reading that needs infinitely many things looks like … A proof in Lean is the way to settle it", about an inconsistent tenancy rule.

No test covers either case. The pets test passes only because pets is written with `parts`. README:121-124 ("'missing' is kept for readings whose own rules collide") and the 4.12 row therefore describe a distinction the code does not make.

### New defect 2 (blocking): a cut-short search is still read as "idle … searched in full", on the shipped group example

The code at `core/pieces.js:81-85` (and `:74-77` for the known-facts view) runs the first direction, reading and not mutant. If that finds nothing, the code **overwrites** `w` with the second direction, then sets `idle: !w.budget`. A first direction that ran out of budget is thrown away. The split code has the same shape (`core/claim.js:321-322`).

**On the flagship maths example.** I instrumented a copy of the code (/tmp/fmcopy3) and ran every example and eval claim. On **group-own-inverse**, 7 piece searches for reading Ab have the first direction cut short at 5 or 6 G, and the second direction finds nothing. The room shows:

```
Reading Ab: 11 of 18 pieces have a reason; 7 idle
Idle (no scene tells the reading from "every → some", "= → always true", … up to 6 G, every size up to the bound searched in full)
```

"Every size up to the bound searched in full" is false. The searches' own records read `["none","none","none","none","budget","budget"]`. I re-ran each search without the conflict limit (18 to 96 s each), and none finds a world. So the conclusion happens to be right, but the reason given is false. These are 7 of the 18 pieces on the example that row 3 exists for.

**A seeded claim.** On /tmp/ref3/idle2.json, a pigeonhole formula, 8 pigeons and 7 holes, the room reports "3 idle … searched in full". For each of those 3 pieces the first direction is `budget: true`. When a first direction is satisfiable but hard, this pattern yields a false "idle".

**The test that should catch it cannot.** The assertion in `tests/question.test.js:42`, "if idle then not unsettled", can never fail, because the two fields are set as opposites.

**The same masking appears in the end state.** On the "at most two birds" claim, after one answer the room has no question while the split and the reading's "fails" are both open. The app then shows "No open questions: Every choice point is settled, and every scene and piece … has an answer" (`app/app.js:376`). That is false.

### New defect 3 (blocking): `node cli.js run` crashes whenever the question is "missing" or "beyond"

`cli.js:43` reads `r.question.scene.description` while `scene` is `null`. I wrote the state after the correct answer on rationals to /tmp/ref3/rat-beyond.json, and the state after three answers on pets to /tmp/ref3/pets-missing.json. For both, `node cli.js run` throws `TypeError: Cannot read properties of null (reading 'description')` and exits 1. `--json` works.

Row 2's acceptance test is "every CLI command". The command is tested only on states that have a scene. The case is the one this milestone added: the rationals answer.

### Smaller defects

- **The "beyond" text is garbled on the flagship example.** It reads "Your answers support the reading your answers support (Strict) has no scene up to 5 Q." (`core/claim.js:375` joined with `:617`). The test checks only two substrings.
- **The "beyond" card does not point to the proof.** It says "A proof in Lean is the way to settle it", although rationals carries a Lean proof that CI checked. The proof is not found because its `reading` is `null`. The note could say what that proof shows and what it does not.
- **A rejected file is attributed to Lean.** `leanNote` says "Lean rejected this export" for a file that the escape-hatch filter rejected. Lean accepted it (`core/leanstatus.js:24`).
- **Open steps are marked "checked".** Trail steps that say "not settled" carry the mark `checked`. A third mark, "open", would be truthful.

---

## A. Correctness of milestone 1: ADEQUATE

What holds:
- All four of round 2's blocking defects were addressed in substance, each with a test that exercises the real path. That includes the known-facts truncation test with the enumeration cut to almost nothing, and the seeded `sorry` piped through `cli.js lean-status`.
- 66 of 66 tests pass.
- Row 1 holds by hash.
- Rows 2 and 4 and the four carried-over items are built and tested.

Against that:
- The missing-reading fix depends on how the reading was written, and gives a false "its rules collide" on a consistent infinite theory (new defect 1).
- Row 3's guarantee, that a search cut short is never "idle", is broken by an overwrite, on the shipped group example, and the test that should catch it cannot fail (new defect 2).
- A documented CLI command crashes on the state this milestone introduced (new defect 3).

The defects are fewer and narrower than in round 2, but they are in the same two areas: truncation, and the missing-reading rule.

## B. "Every step and why": ADEQUATE (close to STRONG)

What works:
- Each step names what it searched and why it concluded what it did.
- The artefact step lists every size tried.
- Open searches say "not settled" with the reason.
- Pieces that cannot be asked about are distinguished.
- The Trusted-base text is accurate for the known-facts view.

But a person who follows a step must be able to trust its reason, and several still mislead:
- Group's "idle … every size up to the bound searched in full" is false.
- On ratparts, "its rules collide" is false.
- On the flagship rationals example, the person who answered correctly gets a garbled sentence.
- "No open questions: every choice point is settled" appears while a split is open.

## C. "Every statement, every route": ADEQUATE

Breadth is unchanged: 22 routes and 41 claims, all with exports that Lean accepted. Each route runs end to end, and deleting a route is tested. The README is honest about what is cut (Kleene, Mathlib), about which views fall back to dots, about the known-facts view not being re-checked, and about formalising needing an outside proposer. Nothing new widens coverage, which is milestone 3's job.

## D. Product quality for a person (milestone 1 scope): ADEQUATE

The room is fast on 37 of 41 claims. Group (47 s) and s12 (21 s) remain slow, which is disclosed and is row 12's job. Within milestone 1's reach:
- On the flagship rationals example, a correct answer now leads to an honest but ungrammatical card that does not mention the proof the claim carries.
- The text CLI crashes in that same state.
- On an inconsistent everyday reading written as one formula, the person is told to prove it in Lean.

## E. Honesty and accuracy of README, 4.12, route records, claim files and app strings: ADEQUATE

Corrected since round 2: all of the items listed under blocking item 5 above.

Still false, or not backed:
1. README:121-124 and the 4.12 soft-elimination row: "'missing' is kept for readings whose own rules collide". The code keys on `parts`, not on a collision (defect 1).
2. The 4.12 pieces row, "unsettled shown as unsettled", and the comment at `core/claim.js:18`, "a search that hits the budget is 'not settled', never 'idle'". Both are false for the 7 pieces of group (defect 2). The test named as holding this cannot fail.
3. `app/app.js:376`, "Every choice point is settled…", shown when splits or scenes are open.
4. 4.12 says "each line names the test that holds it", and the cut-off row claims the one-element re-check. No test holds that re-check.
5. README:20: "59 tests". There are 66.
6. README:83 and 4.12: "a file that contains `sorry` … is recorded as not checked". This is a word filter that can be slipped past, for example with a Char literal `'"'`. The docs should say "a textual screen" until `#print axioms` is used.
7. `leanNote`: "Lean rejected" a file that Lean accepted.

## F. Novelty against LLMs and AI as an innovation: WEAK

This round adds correctness plumbing: truncation propagation, flag re-checks, the escape-hatch screen and a "beyond" state. None of it is a new capability. The system remains a careful, inspectable integration of bounded model finding, distinguishing scenes, circumscription, mutation analysis and DRUP-certified refutations. It still does not generate claims itself, learn, scale or measure anything against an LLM baseline, and row 14 has not started. As the build stands it is not a step change against LLMs. That is not milestone 1's job, but the rating must reflect the build.

---

## Verdict: REDO

### Blocking items

1. **Make "missing" against "no finite scene" depend on meaning, not on how the reading is written.**
   - Stop using `conflict` (which only means "has parts") as evidence of impossibility.
   - Two honest routes:
     - (a) Treat every survivor with `holds.none` alike: "no scene up to the bound: inconsistent, or needs infinitely many things". Offer both next steps: "a reading may be missing" and "prove it".
     - (b) Better: certify "inconsistent" only where a small-model property backs it. For example, in the Bernays–Schönfinkel (∃*∀*, no functions) fragment, "no model up to the number of constants plus existentials" proves inconsistency. Or certify it where the reading without the context has a model and the conflict is between the reading and the context, and say so.
   - Add tests: ratparts (density written as two rules, answered correctly, must not say "missing" or "collide"), and pets written as one formula (must not suggest that infinity is the explanation, or must say both).
2. **Never let one search's truncation be overwritten by another's.**
   - In `reasons` (both branches), the split loop and anywhere else that runs two searches into one variable, combine them: found if either is found; open if neither is found and either was cut short; none only if both completed.
   - Re-run group-own-inverse. Its 7 pieces must read "not settled", or be searched to completion with a budget stated in the step.
   - Replace the assertion that cannot fail (`tests/question.test.js:42`) with a test using a seeded hard first direction (as in /tmp/ref3/idle2.json) that asserts "not settled".
   - Make the "No open questions" card true. When any split, scene or piece of the leader is open, say "No question can be asked: N searches were cut short", and list them.
3. **Fix `node cli.js run` for questions without a scene ("missing", "beyond"),** and test both. The rationals answer and the pets three-answer state are ready-made fixtures.
4. **Correct every item under E,** with a test for each "held by" in 4.12, including the one-element re-check.

### Polish items

- Fix the "beyond" sentence ("Your answers support the reading your answers support…"). Mention the proof the claim carries, and say exactly what it shows and what it does not (orders with a midpoint, not ℚ).
- Replace the word screen with `#print axioms` on every listed theorem, accepting only `propext`, `Quot.sound` and `Classical.choice`. Make CI fail when a file is rejected. Change `leanNote` to "not counted: contains …" rather than "Lean rejected".
- Add a trail mark "open" for steps that settled nothing, instead of "checked".
- Include group-own-inverse in the Home coverage test, comparing only `claimCoverage` against the starred reading's coverage computed without a full run.
- 5.12 row 12's "measured before the fixes" timings (group 11.2 s) now contradict README and 4.12 (47–55 s). Add the current figure beside them.

### Better ideas

- **One result type for every search** (found / none-complete / none-certified / open), with a single combinator for "either direction". Both of this round's truncation defects come from building results by hand, and this would rule them out by construction. A property test that sets every budget to 1 and checks every claim for "never", "same", "idle" or "not load-bearing" would then cover the situation view as well as the known-facts view.
- **Small-model certificates.** Recognise fragments with the finite model property (Bernays–Schönfinkel, monadic, two-variable). There, "no world up to N" is a proof of inconsistency, so "missing" can be certified rather than guessed. Many everyday and legal readings fall in these fragments.
- Export the room's own judgements ("idle up to n", "same up to n", "not needed up to n") as bounded `decide` theorems, so that the reason behind each step in the trail is checked by Lean's kernel. This remains the most credible route to an "every step and why" that an LLM cannot imitate.
- On novelty, pre-register one measurable claim now, against an LLM judge on held-out items. One candidate: the rate at which formalisations that compile but are unfaithful get caught, by questions alone, within k questions.
