# 5. Redo plan after the M1–M5 referee report

The referee's round-1 review of the build (`docs/referee/m1-m5-round1.md`) graded every criterion
weak and asked for 14 changes. The heaviest finding was about novelty: the build is "a well-engineered
integration of known techniques ... no learning, no scaling behaviour, no measured result". This plan
answers that finding first, because the fixes should serve the idea and not the other way round. Then
it maps every required change to the work that answers it.

## 5.1 The novelty gap, stated precisely

LLMs changed what machines can do in one way above all: **capability that grows with data**, through
one general mechanism and no task-specific engineering. For code, two things around the model made
that capability usable: a **repository** (most of what a request leaves unsaid is already written down
nearby) and **tests** (an executor plus judgements on concrete cases, which accumulate and are re-run
for ever).

The build so far has the tests half for a single sentence: scenes are executable judgements of meaning.
But every claim starts from zero. A verdict on "is paying on the 1st paying *by* the 1st?" is spent on
one sentence and then forgotten. Nothing accumulates, so nothing scales: each new sentence costs the
person the same questions as the first. That is why the referee placed it at "a strong systems paper".

## 5.2 The idea: meaning that compounds

**Every verdict becomes a meaning test, attached to concepts, and meaning tests transfer.** The machine
keeps a *meaning library*: concepts (a word sense, such as "by" for a deadline, or "pet") with their
formal candidates, and the scenes a person has judged for them. A new sentence that uses a known
concept inherits that concept's tests. Its candidate readings are run against the tests automatically,
so readings already ruled out never reach the person, and the person is asked only about distinctions
the library has never seen. Each new answer is a new test, and it serves every later sentence.

The analogy with LLMs is close in mechanism, not just in spirit:

| LLMs for code | The formalising machine after the redo |
|---|---|
| Trained on a corpus; ability grows with data | The library grows with every verdict; questions per new sentence fall as it grows |
| The repository supplies context the request omits | The library supplies meanings the sentence omits (context first, report D3) |
| Unit tests check generated code, accumulate and are re-run | Meaning tests check proposed readings, accumulate and are re-run on every claim and every library change (report D1 consequence) |
| The model is conditioned on the surrounding code | The proposer is conditioned on the library's tests and must pass them (the compiler tool reports violations) |
| Code review only where tests do not decide | The person is asked only where the library and a surrogate do not decide |

Three mechanisms make this concrete. Each is buildable on the existing engine.

1. **Transfer of verdicts (deterministic).** A library concept has a *signature* (its sorts and
   predicates) and a set of judged scenes over that signature, each with the answer and the reading
   family it was asked about. A new claim declares which of its vocabulary items instantiate which
   library concepts (a bridge, checked by the compiler for matching arity and sorts). Each judged scene
   is translated through the bridge into the new claim's vocabulary and answered by each new reading.
   A reading that contradicts an inherited verdict is down-weighted exactly as if the person had
   answered here (soft elimination, the same `epsilon`), and the History panel shows "settled by your
   verdict on clause 3, scene 2". This is new: model finders and clarification loops answer each
   question once, for one formula.
2. **A surrogate speaker with escalation (model, measured).** For a scene the library cannot settle,
   two independent model instances answer it from the sentence, its document and the library, each
   with a confidence. If both agree with high confidence, the answer is recorded as a *surrogate*
   verdict (its own layer, never mixed with the person's, always shown). If they disagree or either is
   unsure, the scene goes to the person. Surrogate verdicts are re-asked of the person later at a
   sampled rate, which measures their error rate; that rate is the surrogate layer's `epsilon`.
3. **The proposer must pass the library (model, checked).** When the proposer formalises a new
   sentence, the compiler tool also runs the inherited meaning tests and reports every violated test as
   a problem to fix, exactly as failing unit tests are reported to a code model. The proposer is
   told which concept and scene, in words.

Together these give the property the referee asked for: **a capability that grows with use**, with
one general mechanism (scenes plus verdicts) and no per-domain engineering. They also give something no
existing tool offers: a person's or an organisation's meanings as a growing, executable, shared asset
that any non-expert extends by judging pictures, and that machines reuse automatically.

**Disagreement as an output (built on the same library).** Two people's verdict layers on the same
concept yield the *smallest scene on which they disagree*, with the readings each implies. "Negotiate
a contract by scenes": for a lease, landlord and tenant judge independently and the machine shows the
one situation they read differently. (Referee idea F5; the data model already has layers.)

## 5.3 What will be measured (pre-registered before building)

**Document study (the scaling curve).** A separate model writes a 30-clause lease (plain, realistic,
with recurring concepts: deadlines, payments, notice, permissions, pets, repairs, guests) and, apart
from it, an intended-meaning key per clause. Fresh proposers formalise each clause from the contract
alone, in clause order. Verdicts are supplied by a *simulated speaker* that answers each scene from the
key (a model instance given only the key and the scene, its answers spot-checked against the key by a
second instance). Three arms over the same clauses:

- **Alone:** each clause on its own (today's machine).
- **Library:** transfer of verdicts and library-conditioned proposals.
- **Library + surrogate:** as above, with the surrogate answering what it confidently can.

Reported: questions to the (simulated) person per clause against clause index, for each arm; total
questions against the sum of the per-clause bounds `fn: ceil(log_2 N_i)`; final agreement of the leading
reading with the key, per arm; surrogate error rate on the re-asked sample. **Bars, fixed now:** the
library arm asks at most half the questions of the alone arm over clauses 11–30, with agreement no lower
than the alone arm's minus 5 points; the surrogate arm asks at most a quarter, with the same agreement
bar. If a bar is missed, the result is reported as missed.

**Held-out sentences (the existing set).** The 20 claims in `eval/` are run through the same three arms
in a second order (shuffled), with the 20 intended meanings as the key: this checks that transfer helps
across unrelated sentences only where concepts recur, and does no harm where they do not.

**Real mis-statements (referee idea F3), as a stretch.** If a public list of Lean statements that
compile but were judged unfaithful can be fetched from this environment, the room is run on a sample of
them and its catch rate is compared with an LLM judge given the formula and the informal statement. If
it cannot be fetched, this is reported and left for later; it is not replaced with synthetic items.

## 5.4 The 14 required changes, and where each is answered

| # | Referee's required change | Answer in the redo |
|---|---|---|
| 1 | Lean CI green, kept green; Lean claims conditional on recorded CI results | Done first: finite mode for claims with definitions or an order (fixes the rent failure). CI writes `lean-status.json` (per file, per theorem) as an artifact and into the published app; every Lean string in the app reads it ("checked in CI on commit …" or "not yet checked"). A test asserts that each exported world has one theorem per reading and that every example exports. |
| 2 | Remove overclaims or build | A section 4.12 "As built" lists what exists and what was cut, with reasons; route records that promise unbuilt engine features are corrected; `bench` is removed from the CLI until it exists; the delete-a-route test is written; a README for the folder is added. |
| 3 | False idle findings | Pieces are searched to the reading's own bound. A piece not settled within the piece bound is shown as "not settled up to n" in neutral colour, never as idle. For valid readings (theorems), mutation is replaced by **hypothesis necessity**: drop each hypothesis and search for a counterexample; the group example gains the misreading "every group is abelian", split only at size 6. |
| 4 | Next question after a verdict | `nextQuestion` follows the leading live reading (residual), not the claim's star; a test covers the every-student case. |
| 5 | Persist the person's steps | Verdicts, stars, challenges ("Why not mine?") and context decisions become trail steps in the claim file, with who and when, shown in History, surviving reruns. |
| 6 | Questions non-experts can answer | Outcomes view: single-outcome questions ("Is this allowed?", "Was the rule kept?", "Is rent still owed now?") computed from the preference or allowed relation, not "do these preferences fit". A degenerate-scene lint: no question whose split rests on an empty comparison class or group, a minimum population for comparative readings, and no one-element structure offered for a theorem. |
| 7 | Missing views | Scale (things on an axis with the threshold), tickets (a row of tickets, filled or not), timeline (an ordered axis with events), valuation (the sentence and its value). Any route still without its view says so in the room. |
| 8 | Broader piece analysis | Mutants for `no`, counting thresholds ±1, `->` to `<->` and `&`, `<` to `<=` and back; every piece not analysed is listed. Argument swap stays out, because it is a seeded error in the evaluation. |
| 9 | Real replay | The trail slider rebuilds the room as it stood after step k: readings, choice points, context and scenes that exist by then, with a short morph between states; otherwise it is relabelled. |
| 10 | Visual defects | Home pane text, the trail bar docked so it never covers cards, scope tree folded per definition, stable element order across scenes, template grammar fixes. |
| 11 | Explanations in the person's words | Piece cards: "Without '{word}', the sentence would also allow this scene." Questions name readings by their glosses: "'A book each' says yes, 'one book for all' says no, so your answer decides." |
| 12 | Speed | The question's scene is computed first and shown; pieces and context stream in. A time-budget test for the group example and the slowest held-out claim: first question under 2 s. |
| 13 | Rationals | The "two different numbers" context item; the room then reports "no world up to n: inconsistent, or needs an infinite domain"; a core-Lean proof that density holds in any order with a midpoint operation, stated as a theorem over the exported signature. |
| 14 | Novelty in M6 | Sections 5.2 and 5.3: transfer, surrogate, library-conditioned proposals, disagreement scenes, and the pre-registered document study. |

## 5.5 Order of work, with the referee at every step

1. Correctness: changes 1, 3, 4, 13; then 2 (the "As built" section written last, from the code).
2. Referee on correctness (A, E).
3. The person's experience: changes 5, 6, 7, 9, 10, 11, 12, 8.
4. Referee on B, C, D.
5. The library, transfer, disagreement scenes, surrogate, library-conditioned proposer; then the
   pre-registered document study and the held-out run.
6. Referee on everything, F included; redo until every criterion is outstanding.
7. M6's remaining items (study mode, the 4.8 evaluation), the PR and the live app.

## 5.6 What could make the idea fail, and what then

- **Concepts do not recur enough** in real text for transfer to matter. The lease study is chosen
  because leases do recur; the held-out arm checks the unrelated case. If transfer saves little, the
  result is reported as such and the novelty claim is narrowed.
- **Bridges between a new claim and the library are wrong.** A wrong bridge transfers a verdict that
  does not apply. Mitigation: bridges are checked for shape by the compiler, every transferred verdict
  is visible with its source, and a person can reject a transfer in one click (it becomes a step).
- **Surrogates agree and are wrong.** The sampled re-asks measure this; the surrogate layer's weight is
  set from the measured rate, and surrogate verdicts never settle a choice point alone when the stakes
  field of the claim says high.
