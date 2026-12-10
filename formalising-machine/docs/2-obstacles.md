<!-- This file is the obstacles thread's refereed report (v9), copied unchanged below. It supersedes the
first draft of this file (O1 to O10), which the report keeps and extends. How the design answers it is in
docs/4-design.md, section 4.11. -->

# Obstacles to a universal formalising machine, and how to dissolve them

Status: v9, 10 December 2026. Passed the eighth fresh independent referee (8.7 of 10); v1 to v7 were
each sent back, and every required fix from all eight reviews is addressed. Written for the design thread. All mathematics is in Functor (`fn` blocks and
`fn:` inline code). Lean snippets are code and appear as `lean`.

Contents: 0 verdict and walkthrough · 1 evidence · 2 obstacles (50) · 3 dissolutions, scored and
ranked · 4 rejected routes · 5 impossibility ledger · 6 requirements for the design · 7 prototype
tests · sources.

---

## 0. The verdict

**The bottleneck has moved from proof to statement.** In 2026 machines prove well: by its maker's account, Gauss
formalised the 24-dimensional sphere-packing proof (over 200,000 lines of Lean) in about two weeks, and Claude
Opus 4.5 agents formalised a graduate textbook of about 500 pages (about 130K lines, all 340 targets) in a week.
What machines still cannot do reliably is **write down the statement the person meant**. On 227
graduate statements general one-shot LLMs are faithful about 20 to 27% of the time (as the
paper's text reports; its tables show one model at 32.6%); a tool-using agent
compiles 87.2% of statements but is faithful on only 57.7%. By the paper's judge criterion up to 29.5 points of
"success" is the wrong theorem, checked perfectly; at least 23.8 of those points are confirmed by human
reviewers.

The cause is not a weak translator. **Meaning lives in the person and in the context around the
sentence, and neither has a formal semantics**, so no algorithm can check a formal object against
them (section 5, I1). In a purpose-built test where the context a sentence leans on was withheld,
85 of 146 items had no determinate right answer, and the best model noticed this only 28.2% of the
time.

LLMs met the same wall in code ("how would the machine know what the programmer wants?") and went
around it rather than through it. Two things made that work: **a repository** (most of what a
request leaves unsaid is in the surrounding code) and **tests** (an exact executor plus a judgement
on concrete cases). Nobody needed a theory of intent. The same two moves are available here, and
together with one structural move they are the main findings of this report:

> **D1. Meaning by verdicts on worlds.** The LLM proposes readings. A solver finds a concrete
> situation in which two readings disagree. The person, who cannot read Lean but knows what they
> meant, says whether the statement fits that situation. The judged situations become the
> specification of meaning, the way a test suite is the specification of a program.
>
> **D2. Parametrise, don't resolve.** What cannot be determined becomes an explicit parameter with a
> starred default, never a hidden guess. The floor is the sentence itself as an opaque proposition,
> refined by a defined abstraction order, so every utterance has a formalisation and the only
> question is how far it has been refined.
>
> **D3. Context first.** Before asking the person anything, harvest the missing bits from where they
> already are: the surrounding document, earlier statements, the shared glossary, domain conventions.
> The repository move. Questions are the fallback, not the method.

One consequence of D1 deserves its own line:

> **The judged worlds outlive the formula.** They are a regression suite of *meaning*: when Mathlib
> is upgraded, a definition is refactored or a glossary entry is revised, the worlds are re-run, and
> any change of verdict is a change of meaning that compilation alone would never report. Formalisers
> already guard *definitions* with test examples (Mathlib's test files, sanity lemmas such as "7 is
> prime"); what is new is guarding *statements*, with checks that come from the meaning authority's
> verdicts on separating worlds and carry the typed answer set.

The person's demand to "see every step and why each judgement is made" is met by a fourth element
that is a requirement rather than a dissolution, and is ranked high because the evidence says it also
fixes the models' measured weakness: **the formalisation is a visible derivation of small typed
steps, each threaded to the words it came from** (D5). Locating defects is a measured weakness of models; a
word with no thread is a located omission, and every thread shows what its term denotes, so a
mis-thread becomes something the person can see.

### 0.1 One statement, end to end

Sentence, from a site-safety policy the person is formalising:
"Every inspector signed a checklist for each site, usually on time."

1. **Context first (D3).** "On time" has two readings (by the site's deadline, or by the inspector's
   own schedule). The previous paragraph of the same document defines it as "by the site's own
   deadline", so that choice point is closed from context, with a thread to the paragraph. Without
   context there would be more than twice as many readings (step 2 closes one more).
2. **Readings (D2).** Three quantifiers give six scope orders; adjacent universals commute, so they
   collapse to four readings, in entailment order (S1 entails S2 and S3; each of those entails S4):

   ```fn
   S_1 : exists c, forall i, forall s, "signed"(i, c, s)
   S_2 : forall i, exists c, forall s, "signed"(i, c, s)
   S_3 : forall s, exists c, forall i, "signed"(i, c, s)
   S_4 : forall i, forall s, exists c, "signed"(i, c, s)
   ```

   In words: one checklist covering every site, signed by everyone (S1); each inspector has one
   checklist covering all sites (S2); each site has one checklist signed by every inspector (S3);
   each inspector signed *some* checklist for each site, sharing allowed (S4, the weakest).
   "Usually" has three readings, made precise: U1, most signings overall were on time; U2, each
   inspector was on time on most of their own signings; U3, on time is the rule: every late signing
   carries a recorded excuse (the normative reading of "usually" common in policies: lateness is the
   exception that must be accounted for). A fourth reading, "usually" counting over inspection rounds and scoping
   over the whole sentence, is closed by the same paragraph, which says the policy concerns a single
   round (another choice point settled from context, D3). So `fn: N = 4 times 3 = 12` readings.
3. **Worlds for scope (D1).** Each world must decide all 12 readings, so each fixes the other choice
   point, and fixes it in a way that is not degenerate. If every signing were on time, a person would
   likely call "usually on time" misleading (it implies "not always", O23) and the scope question
   would stall. So in the scope worlds each inspector is late once, with a recorded excuse: U1 (4 of 6
   signings on time), U2 (2 of 3 for each inspector) and U3 all hold, and only scope varies. That is
   the O23 discipline in action. Two inspectors, three sites; a signing is one inspector signing for
   one site. World W2: each site has one checklist, signed by both inspectors; no checklist covers two
   sites. World W1: each inspector signs a separate checklist for each site; no checklist covers two
   sites or carries two signatures. World W5 (used only on one branch): each inspector has one
   checklist covering all three sites, signed by that inspector alone.

   | | S1 | S2 | S3 | S4 |
   |---|---|---|---|---|
   | W2 | false | false | true | true |
   | W1 | false | false | false | true |
   | W5 | false | true | false | true |

   The machine shows W2 first, because it splits the four readings two and two. The person answers
   "W2 fits": survivors S3, S4. W1 separates those; the person answers "W1 doesn't fit": survivor S3.
   Had the first answer been "doesn't fit", the survivors would be S1, S2, and W5 would separate them.
   Either way **two worlds settle scope in the worst case**, which meets the bound
   `fn: ceil(log_2 4) = 2`. (Showing W1 first would have been worse: "doesn't fit" leaves three
   readings and can need a third world. Choosing the most informative world is the job of the
   selection algorithm borrowed from synthesis, section 4.)
4. **Worlds for "usually".** These worlds make **every** scope reading true, so that only timeliness
   varies: three inspectors, four sites, and one checklist covering all four sites, signed by all three
   inspectors for each site (12 signings; S1 to S4 all hold). World W3: inspector A is late on 3 of 4 signings with no excuse; B and C are always on
   time (9 of 12 on time): U1 true, U2 false, U3 false. World W4: every inspector is late on 1 of 4
   signings, never with an excuse: U1 true, U2 true, U3 false. W3 first: "fits" would leave U1 alone;
   the person answers "doesn't fit", leaving U2, U3; W4 separates them, and the person answers "fits":
   survivor U2. Worst case two worlds, meeting `fn: ceil(log_2 3) = 2`.
5. **Derivation (D5).** Every step above is a node: the words it came from, the options, the chosen
   one, the reason, and the evidence (paragraph 2; verdicts on W1 to W4).
6. **Residual.** "Leading reading: S3 with U2. It agrees with all 4 judged worlds; each of the other
   11 proposed readings contradicts at least one verdict. At a 5% verdict error rate its weight is
   about 0.78, because five rivals contradict only one verdict each; re-asking the four worlds later,
   with the same answers, raises it to about 0.99, if repeated errors are independent. Readings never proposed cannot be excluded by
   worlds; you answered no 'neither', which is the only signal that one is missing. Worlds used: up to
   3 inspectors and 4 sites. Open parameters: none. Evidence: 2 choices from context, 4 verdicts from
   you." (Uniform prior. Disagreements with the verdicts W2 fits, W1 doesn't, W3 doesn't, W4 fits: S3 with U2
   has none; S1, S2 or S4 with U2 contradict one (W2 for S1 and S2, W1 for S4), as do S3 with U1 (W3)
   and S3 with U3 (W4); the six remaining combinations contradict two. With odds ratio `fn: r = frac(0.05, 0.95)` the weight is
   `fn: frac(1, 1 + 5 r + 6 r^2) approx 0.78`, and after re-asking
   `fn: frac(1, 1 + 5 r^2 + 6 r^4) approx 0.99`. The second figure assumes independent errors; a
   pragmatic misreading repeats on re-asking, so for implicature-driven errors it is an upper bound.) The strategy's worst case is 4 worlds, equal to the whole-sentence bound
   `fn: ceil(log_2 12) = 4`. The reason is arithmetic, not even splitting (three options cannot be
   split evenly): `fn: ceil(log_2 4) + ceil(log_2 3) = 2 + 2 = 4 = ceil(log_2 12)`. With three
   choice points of three options each, the same one-at-a-time strategy needs 6 worlds against a bound
   of 5 (section 3.4).

---

## 1. The 2026 evidence the report relies on

| Finding | Number | Source |
|---|---|---|
| Compile-but-unfaithful gap, 227 graduate statements, 8 systems | 1.3 to 29.5 points by the two-judge criterion; for the worst system at least 23.8 points confirmed by human review | [Beyond Compilation](https://arxiv.org/html/2606.31002v3) |
| One-shot faithful rate: general LLMs / specialised formalisers / provers | 19.8–27.3% (as the text reports; the paper's tables list one general model at 32.6%) / 10.1–13.8% / 4.6–6.2% | same |
| Real failures that compiled: a condition stated in ambient `fn: C.bb`, making it vacuous; Mathlib's total matrix inverse let `fn: G = {0}` satisfy the hypotheses although `fn: 1 in.not G` | | same |
| A two-judge LLM acceptance criterion vs human majority, on a 59-item audit | 91.5% agreement (95% CI 81.6–96.3); for the full agent, 19.4% of its compile-passing rejections were in fact faithful | same |
| Formal equivalence checker (BEq) on pairs of accepted outputs | 61.4% overall; 47.9% where the encodings differ | same |
| Links (word to term) that involve context or assumptions | 25.5% | [FaithAlign](https://arxiv.org/html/2610.18498v1) |
| Context-withheld subset: items with no determinate answer; share the best model recognises | 85 of 146; 28.2% | same |
| Best model locating defects: defect F1; finds all defects in an item | 47.8%; 34.3% (4.5% with two or more defects) | same |
| Witness generation for misalignment: one Lean-feedback repair pass lifts raw Lean acceptance by 23–61%; the joint metric (accepted *and* correct semantic direction), strict GPT-4.1-mini setting | +23–61% (the source does not say relative or absolute; its GPT-4.1-mini counts imply about 45% relative); 13 of 204 | [FormalRx-CC](https://icml.cc/virtual/2026/82532) |
| Bounded clarifying questions (budgets of 3 and 10) before formalising, 189 tasks | negative strict point estimates with the same model; positive cross-model (up to +6.3 points); 6 of 8 conditions positive among compiling outputs; significance not reported | [Eliciting Specifications](https://neurips.cc/virtual/2026/171451) |
| Test-driven intent clarification in code (TiCoder) | +45.97 points pass@1 within 5 interactions (simulated users); 15-person study: lower cognitive load | [TiCoder](https://arxiv.org/abs/2404.10100) |
| Entailment-graph selection of formulas (one-sided safety) | safe in 20 of 20 vs majority vote 15 of 20; generator, oracle and auditor share one model | [Safe Autoformalization](https://arxiv.org/pdf/2611.31571) |
| Textbook-scale agent formalisation | about $100K with caching (about $300 per target; uncached estimate about four times higher); about 30,000 agent runs; one data type defined three times | [Automatic Textbook Formalization](https://arxiv.org/html/2604.03071v1) |
| Mathlib size, and coverage of one graduate textbook | about 2.2M lines; large parts of the textbook not in Mathlib | same |
| Legal (GDPR) formalisation | errors of scope and abstraction not caught by automated verifiers; over-permissive on exceptions and omissions; defaults confused with classical negation | [GDPR Auto-Formalization](https://arxiv.org/pdf/2604.14607) |
| Gauss (Math, Inc.'s own claims, not independently verified): strong PNT in 3 weeks, later 2–3 days; 24-dimensional sphere packing, 200K+ lines in about 2 weeks; while formalising the 8-dimensional case it found a typo in the published paper | | [IEEE Spectrum](https://spectrum.ieee.org/ai-proof-verification) |

Three consequences shape everything below.

1. **Proof works; statements do not.** Effort spent on proving first optimises the part that already
   works. Proof and disproof attempts are still valuable, but as *probes of the statement* (D4).
2. **The missing information is often not in the sentence.** A quarter of alignment links depend on
   context. A bigger model cannot recover what was never said. The bits must come from context
   (D3) or from the person (D1). Bounded abstract questions gave mixed results (negative point
   estimates for one model, positive across models, significance not reported); asking with concrete
   tests gave a large gain (TiCoder).
3. **LLM judges are filters, not certificates.** The best judging set-up agrees with humans 91.5% of
   the time on its audit sample, and separately, the best model locates all defects in only 4.5% of
   multi-defect items. Anything resting on "a model said faithful" inherits those ceilings.

---

## 2. The obstacles

The design thread's draft (`drafts/2-obstacles.md`) listed ten obstacles, O1 to O10, and named the
most important root: meaning lives in the person. I keep its ten and add forty (O11 to O50).
The additions are the failures the evidence shows are frequent, those that attack Lean as the host,
and those that attack this report's own main dissolution.

### 2.1 Six roots

| Root | Statement | Obstacles |
|---|---|---|
| **Root 1. Meaning is outside the formal system** | The intended meaning has no formal semantics; it can be probed, never checked. | O1, O2, O5, O6, O11, O12, O17, O22, O25, O26, O27, O38, O39 |
| **Root 2. One fixed target is assumed** | One logic, one library, one depth, one kind of utterance. | O3, O4, O7, O10, O13, O21, O29, O30, O49 |
| **Root 3. Sameness and difference are hard to decide** | Between two formal objects, "same meaning" is undecidable in general, and some differences have no finite witness. | O14, O15 |
| **Root 4. The process is opaque and does not compound** | One-shot generation hides its judgements; nothing accumulates across statements. | O8, O9, O16, O18, O19, O28, O43 |
| **Root 5. The human oracle is imperfect** | The person's verdicts, which D1 relies on, are pragmatic, can be steered, can only pick among what is offered, and reach the person through a rendering. | O20, O23, O24, O31, O32, O33, O34, O44, O46, O47 |
| **Root 6. The tools D1 needs are immature in Lean** | Separating worlds must be found and checked against the Lean statement; attention is finite. | O35, O37, O40, O41, O42, O45, O48, O50 |

### 2.2 The catalogue

"Dissolved by" points to section 3. "Ledger" points to section 5, where a limit cannot be removed and
the machine must stay honest about it.

| # | Obstacle | Why it is hard | Dissolved by |
|---|---|---|---|
| O1 | **Ambiguity**: scope, reference, word sense, plurality. | Readings multiply across choice points; the sentence alone does not decide. | D2 (choice points), D3, D1 |
| O2 | **Hidden context**: domain, defaults, jurisdiction, date. | 25.5% of links involve context; on a context-withheld subset most items are undecidable and models rarely notice. | D3 first, then D1; D2 keeps the rest explicit |
| O3 | **Missing vocabulary** ("recession", "fair"). | Mathlib lacks large parts of even one graduate textbook; outside maths almost nothing exists; hand-built world ontologies (Cyc) never reached coverage. | D4 (formalise against an interface) for stating; for proving or computing, the assumptions become a choice point (D4's too-weak probe) |
| O4 | **No single logic fits**: time, modality, obligation, probability, degree, defaults. | Each has its own semantics and automation; GDPR work confused defaults with classical negation. | D6 (logics as libraries in one host; specialists as export routes) |
| O5 | **No faithfulness oracle.** | Category fact (I1); measured gap up to 29.5 points by judge criterion, at least 23.8 human-confirmed. | D1 replaces "is it faithful?" with "does it fit this world?" |
| O6 | **Reviewer mismatch**: who knows the meaning cannot read the formalism. | Structural. | D1 (people judge worlds), D5 (word-to-term threads) |
| O7 | **No natural stopping depth.** | Every concept unfolds further. | D2's abstraction order plus D4's rule: unfold only what the person's purpose needs |
| O8 | **No paired data outside maths.** | Corpora are competition maths and textbooks. | D1 leaves a triple per statement (sentence, formal statement, judged worlds), tagged step by step with its evidence kind; the LLM's world knowledge stands in for a corpus |
| O9 | **Concept drift between statements.** | Seen inside one agent project: one data type defined three times. | D7 (one glossary, versions not copies) |
| O10 | **Statements that seem to resist**: vague, evaluative, metaphorical, paradoxical. | Sorites has no sharp boundary; the liar has no classical truth value. | D2: formalise the statement, not its truth. Vague: threshold parameter. Evaluative: judge and standard as parameters. Metaphor: literal and intended readings as a choice point. Paradox: three routes (ledger I4) |
| O11 | **Vacuity**: the formal statement is trivially true. | The ambient-`fn: C.bb` and `fn: G = {0}` cases compiled and meant nothing. | D4: exhibit an instance of the hypotheses; mutation tests; trivial-proof probe |
| O12 | **Junk values of the host**: in Lean `1 / 0 = 0`, natural subtraction truncates, inverses are total. | The statement can be true *because of* a junk value. | D4's junk lint |
| O13 | **Non-assertions**: questions, commands, promises, definitions. | Forcing them into `Prop` misformalises them. | D2: target type is a choice point (proposition, obligation, set of answers, commitment, new definition) |
| O14 | **Equivalence is undecidable.** | First-order validity is undecidable (a theorem). Separately, current tools are weak even where a proof exists: BEq certifies only 47.9% of differently-encoded accepted pairs. | Mitigated, not dissolved: D1 runs proof search (can confirm sameness) and witness search (can confirm difference) together; the gap is reported (ledger I2) |
| O15 | **Differences only in infinite worlds.** | No finite counterexample may exist (ledger I3, worked example). | D1 tier 2 and tier 3 witnesses; residual states "finite worlds only" |
| O16 | **LLM judges are unreliable referees.** | See section 1; same-family judges share errors. | D8 (trust ledger) |
| O17 | **Purpose-relativity**: prove it, compute with it, check compliance, compare claims. | Same sentence, different right depth and logic. | D2: purpose is the first parameter |
| O18 | **Opaque judgements.** | One-shot generation hides dozens of decisions; that is where errors live. | D5 (visible derivation) |
| O19 | **Cost**: about $300 per textbook target with caching. | A helper for every statement must cost cents for an everyday claim. | D9 (effort scales with stakes); D7 amortises |
| O20 | **Automation bias**: people approve what a confident machine shows. | "Is this right?" invites yes. | D1 asks about worlds, not formulas; D8 shows what each claim rests on |
| O21 | **Lean collapses attitudes.** Lean proves `fn: forall p, p = "True" vee p = "False"` (propositional extensionality with classical logic), though for an undecided p neither disjunct is provable on its own. From it follows `fn: forall p, p implies (B(p) iff B("True"))` for any belief predicate B over `Prop`: Ann believes every truth or none. (Writing out a proof of Fermat's Last Theorem would only make the instance "believes 2 + 2 = 4 iff believes FLT" derivable; the collapse is there regardless.) Separately, in any extensional logic, substitution of equal terms makes "Lois believes Superman flies" and "Lois believes Clark flies" interchangeable once Superman = Clark. | A near-impossibility for "every statement" in the chosen host: belief, knowledge, desire, "says that", "looks for" are hyperintensional. | D6: attitude verbs take *structured* propositions (a deep embedding: a type of formulas, or of senses), not `Prop`. Trade-off: no native automation inside attitude contexts |
| O22 | **Presupposition and bivalence.** "The king of France is bald", "John stopped smoking" presuppose things that may be false. `Prop` is bivalent. | The Russell treatment (false) and the Strawson treatment (no truth value) give different verdicts in exactly the worlds D1 would show. | D2 choice point. The Strawson route is **not** "presupposition implies claim" (that is vacuously true where the presupposition fails, a truth value rather than a gap, and the O11 trap). It is a pair (presupposition, assertion), evaluated in a world as *gap* when the presupposition fails and as the assertion's value otherwise (an `Option Prop`-style or three-valued semantics). D1's "doesn't apply" answer is compared against that gap value, and selects this route |
| O23 | **Human verdicts are pragmatic, not truth-conditional.** People reject "some passed" when all passed (scalar implicature) and "all the unicorns are white" over no unicorns (existential import), and dislike degenerate worlds. | The *smallest* distinguishing world (often with 0 or 1 element) is where verdicts are least reliable. D1 would learn implicatures and call them meaning. | D1 shows minimal-*difference* worlds built from a typical scenario, never minimal-size ones; a "true but misleading" answer separates implicature from entailment; implicature is a recorded choice point |
| O24 | **The intended reading may not be among the candidates.** | D1 can only choose among the readings proposed. A forced choice makes the person pick the less-wrong world and converge confidently on a wrong reading. | D1 makes "neither", "both" and "can't tell" first-class answers; "neither" triggers new readings conditioned on all verdicts so far. Tension with O20 stated as a trade-off |
| O25 | **Source errors**: the statement as written is false or contains a typo, and the person meant the corrected version. | Gauss found a typo in the published 8-dimensional sphere-packing paper. Faithful to the text and faithful to the intent then diverge. | D2 choice point (text vs intent); D4 disproof probe detects it and proposes the nearest true variant, shown as a version |
| O26 | **Generics**: "mosquitoes carry malaria" is true though few do; "ducks lay eggs" is true though only females do. | No quantifier, threshold or "most" captures them; an open problem in semantics. | D2: a generic operator whose semantics is a choice point (majority, normal instances, striking property); D1 worlds (2% of mosquitoes carry malaria: does it fit?) choose among them; ledger I9 records that no route is known to be right |
| O27 | **Discourse and theory scale**: pronouns, definitions introduced earlier, consistency across a document. | FaithAlign shows context errors propagate through a theory; sentence-by-sentence formalisation cannot see them. | D3 (the document is context), D7 (one glossary), D4 (one instance of all assumptions of the document together) |
| O28 | **Ecosystem**: Mathlib names change (statements rot); idiomatic encodings (bundled structures, sets vs predicates) trade against literal faithfulness; definitions are hallucinated or missed. | Frequent Mathlib churn; models invent lemma names. | Pin the library version per formalisation; judged worlds act as regression tests that check *meaning* after an upgrade, not just compilation; keep a literal statement as the specification and an idiomatic one for use, joined by a proved bridge lemma; name retrieval through search tools (`exact?`, Loogle) |
| O29 | **Size and universes**: "all sets", "all structures", "every proposition". | Naive comprehension is inconsistent (Russell); Lean stratifies types into universes. | D6: universe-polymorphic statements as the default route; a set-theory embedding (Mathlib's `ZFSet`) as another; ledger I8 |
| O30 | **Counterfactuals and causation**: "if I had left earlier I would have caught it", "smoking causes cancer". | Mathlib has no counterfactual or causal semantics. | D6 builds two libraries: similarity-ordered worlds (Lewis–Stalnaker) and structural causal models (Pearl). Flagged as the largest library build in the plan |
| O31 | **Non-classical worlds are hard to show.** A deontic ideal world, a probability distribution or a temporal trace is not a small table. | A tenant cannot judge a set of ideal worlds. | D1 renders by kind: obligation as two versions of the same situation ("what happened" and "what should have happened"); time as a timeline; probability in natural frequencies ("of 100 tenants, 30 …"), which people judge far better than percentages |
| O32 | **Opaque predicates in worlds.** In a finite world over an interface (D4), `Recession` gets an arbitrary extension, and nobody can judge "is this a recession?" about an arbitrary model of an uninterpreted predicate. | D1 and D4 interact. | Opaque facts are shown as **stipulations** ("suppose the economy is in recession in Q3"), with the interface's assumptions enforced in every world; the person judges the claim given the stipulations, not the stipulations |
| O33 | **Whose meaning counts.** Statutes, contracts, quotations, scientific and historical texts and theorems from papers have meaning fixed by an author, a counterparty, a court or a community, not by the user; multi-party documents carry conflicting intents; some users have no determinate intent until asked. | D1 assumes one person whose verdicts define meaning. | D2: an **authority** choice point (the user; the author, reconstructed from their other writing; a reasonable reader; a court's canons of construction; the field's convention). D1's verdicts are then the authority's (for a court's canon, worlds are judged against cited precedent or by the user acting as advocate, and recorded as such). Multi-party: each party's verdicts kept separately, and worlds where they diverge shown as the dispute |
| O34 | **The rendering of a world can betray it.** The solver finds a world; the person sees words or a picture made from it. If an LLM writes those words, or an opaque predicate is shown only by its name (`Recession`), the link from word to symbol is assumed, not tested: the original problem moved one step back. | D1's claim to evidence independent of the model depends on it. | Worlds are rendered **deterministically from the model by templates** (tables of elements and of each predicate's extension, timelines, frequency grids); an LLM may add a paraphrase only beside the template, and the paraphrase is parsed back and compared to the world before it is shown. Opaque predicates appear as stipulated rows ("Recession: Q3 yes, Q4 no"), never only as a label. Residual dependence on the model is recorded in the trust ledger |
| O35 | **Lean has no mature model finder.** Lean offers `plausible` (random testing), `decide`, and partial SMT bridges; nothing comparable to Isabelle's Nitpick. Encoding dependent types, type classes, coercions and quotients into a finite model finder is lossy, and a wrong encoding yields "worlds" that are not models of the Lean statement. | Tier 1 of D1 rests on finding separating worlds. | Readings are generated and separated in a **first-order / SMT fragment** first (where model finders are mature), and pushed into Lean once settled; and **every found world is evaluated in Lean** (as a decidable instance) before it is shown, so a lossy encoding can cost a missed world but never a false one. Over non-decidable structures (`fn: R.bb`), evaluation becomes proof search (`norm_num`, `nlinarith`, `grind`) that can fail; **unconfirmed worlds are withheld**, which shrinks tier-1 coverage for mathematics (test 1 measures it). Trade-off: statements outside the fragment fall to instance testing (`plausible`) or to tiers 2 and 3. Building a Lean model finder is a project in its own right and is listed as such |
| O36 | **Further input classes**: other languages, mathematical notation and diagrams; indexicals ("I", "now", "here"); approximate quantities ("about 3 m"); fiction and other non-attitude intensional contexts ("in the novel, Holmes lives at 221B"); documents whose statements contradict one another. | Each is a case where the sentence alone underdetermines the formal object in a distinctive way. | D2 and D3: indexicals are context parameters filled from the utterance's metadata (speaker, time, place); approximate quantities carry a tolerance parameter, and physical quantities carry units as types (dimensional analysis rejects "3 m + 2 s"); fiction is an operator over the story's worlds (a deep embedding, like attitudes); notation and diagrams are parsed to the same choice-point structure; a contradictory document fails D4's one-instance probe, and the machine shows the minimal conflicting set of statements as a D1-style pair rather than formalising past it |
| O37 | **Attention budget at document scale.** At up to 4 worlds per sentence, a 300-clause contract is on the order of 1,000 questions. | No person answers that many. | D3 and D7 close most choice points before any question (shared definitions, repeated terms); questions are **ordered by impact across the document** (a choice point shared by many clauses, or one that flips a downstream verdict the person cares about, first); clauses whose open choice points change no verdict of interest are left at their defaults and marked; D10's verdict model asks only where it is uncertain. Test 8 measures the total |
| O38 | **Arguments and unstated premises (enthymemes).** "He's a man, so he's mortal" leaves the premise "all men are mortal" unsaid. | Reconstructing the missing premise is its own choice point with its own routes, and none of O1, O2, O36 covers it. | D2: an argument is formalised as premises, conclusion and an inference claim; the missing premise is a choice point with routes (the weakest premise that makes the inference valid; the most charitable plausible premise; the field's convention), each shown as a version and judged by D1 worlds where the routes differ |
| O39 | **Reference class in probabilistic and statistical claims.** "This drug reduces risk by 30%": relative or absolute risk, in which population, over what period? | A meaning ambiguity, not a missing logic, so O4 does not cover it. | D2 choice points (reference class, relative vs absolute, time window), D3 harvests them from the study the claim cites, and D1 renders worlds in natural frequencies (O31) |
| O40 | **Training on defaults.** Triples from skipped questions record the machine's defaults, not judged meaning. | Training on them would reinforce the defaults and hide O23 and O24 errors. | D10 trains only on judged steps; each step carries its evidence kind (D8) |
| O41 | **Confirming worlds over non-decidable structures.** | For `fn: R.bb` and similar structures Lean cannot run `decide`; confirmation is proof search. | Unconfirmed worlds are withheld (O35); test 1 reports the confirmation rate separately |
| O42 | **Judging worlds in mathematics.** For a closed statement about a fixed structure (`fn: N.bb`, `fn: R.bb`, one particular group) there is only one world, so model witnesses do not exist; instance witnesses exist only for outer universal variables; and "does the intended statement hold at this instance?" can be as hard as the theorem, so the honest answer is "can't tell". | Mathematics is the Lean-first domain and the main evidence base; D1 gets no information from "can't tell". | Ask **which claim is meant**, not whether it is true: at a concrete instance, show the two readings' instantiated assertions side by side ("at n = 7 with this f, does the statement assert P(7) or Q(7)?"), which needs no proof to judge. When the sentence leaves the ambient structure implicit (ring, field, topology), vary the structure instead, which restores model witnesses. Truth verdicts are used only where the instance is decidable. Test 9 measures it with mathematicians |
| O43 | **Stated reasons may not be real reasons.** An LLM's explanation of a choice is often an after-the-fact rationalisation, not its cause. | The person's first requirement is to see why each judgement was made; a fluent false reason is worse than none. | The "why" of each D5 step is a **typed pointer to evidence** (context thread, judged world, kernel check, probe result) or the honest label "model preference"; prose is model evidence in the trust ledger (D8). Test 11 perturbs the cited evidence and checks that choice and reason move with it |
| O44 | **The machine steers by choosing worlds.** Which worlds are shown, and in what order, can shape verdicts; people may form their intent while answering. | Root 5 names steering; nothing so far counters it. | Counterbalanced or randomised world order where the selection algorithm allows ties; a consistency check that re-asks a key world later (test 4); when intent is visibly forming (verdicts reverse), the machine says so and records the reading as "settled during questioning" |
| O45 | **Translations to other tools must be trusted.** Several routes means exporting to SMT, LTL or answer-set solvers; a wrong translation gives a wrong result on that route. | Found worlds are re-checked in Lean (O35); proofs and "holds" results from external tools are not. | Each route states its trusted base; results are re-checked in Lean by certificate reconstruction where available, otherwise marked lower-trust in D8 |
| O46 | **Realistic worlds against readable worlds.** O23 asks for typical, non-degenerate worlds; a realistic scenario with several predicates becomes a table nobody can judge. | O31 and O34 cover rendering, not size. | Rule: start from the smallest non-degenerate world (no empty or singleton domain a reading quantifies over, no implicature-triggering uniformity) and grow it only by the elements and rows a reading quantifies over or the separation needs. Test 4 reports verdict reliability against world size |
| O47 | **Verdicts are noisy, and hard elimination cannot recover.** One wrong or pragmatic verdict removes the intended reading for good; later consistent answers then converge on a wrong reading with full confidence, and "neither" never fires. | The query bounds assume an oracle that never errs. | Soft elimination weighted by the measured error rate, re-asking any verdict that alone displaced the leader, and a residual that reports the reading's weight, not just "one reading remains" (section 3.4). Error tolerance costs about 1.4 times as many questions at a 5% independent error rate (more for constrained worlds) |
| O48 | **Choosing the most informative world is itself hard.** Optimal decision trees are NP-hard; greedy splitting is a logarithmic-factor approximation; measuring a world's split over an implicit family of readings needs model counting (#P-hard in general). | The walkthrough's "show W2 first" is easy at 12 readings and hard at thousands. | Approximate selection: sample readings from the family, pick a world that splits the sample near evenly, within a time budget; accept a few extra questions as the price. Test 2 reports selection time beside question count |
| O49 | **Identification up to isomorphism, coercions and defaulting.** Informal mathematics says "the" quotient, "the" group of order p, writes `fn: R.bb subseteq C.bb`, and identifies objects along canonical isomorphisms; Lean distinguishes equality, isomorphism and coercion (Buzzard's study of Grothendieck's use of equality is the standard reference). Unannotated numerals elaborate in a default type (`ℕ`), silently changing subtraction and division. | Not ambiguity (O1) and not junk values (O12): a mismatch between informal identification and the host's notion of sameness, and a main source of the "different encodings" failures BEq struggles with (47.9%). | D2 choice point "up to which identification" (equality, a named isomorphism, a coercion); a route that states the claim invariantly and transports it along an equivalence; D1 worlds built on a non-canonical but isomorphic model, so a claim that depends on the representation shows it; D4's junk lint extended to report the elaborated type of every numeral |
| O50 | **No oracle at all.** Batch formalisation of a corpus or library, or texts whose author is unavailable, leaves nobody to judge worlds. | D1's guarantees rest on verdicts; without them the residual changes in kind. | The machine runs D3, D2 and D4 fully, uses D10's verdict model and the reconstructed-author route (O33) to rank readings, and outputs **every surviving reading with its weight and its separating worlds attached as open questions**, labelled "unjudged" in the trust ledger. The residual then says plainly that no human verdict backs the choice, so a later reader can settle the open worlds in minutes |

---

## 3. The dissolutions, scored and ranked

### 3.1 What kind each one is

The brief asks for dissolutions: reframings after which an obstacle stops mattering. Not all ten
entries are that, and the report says so.

| | Name | Kind |
|---|---|---|
| D1 | Meaning by verdicts on worlds | **Dissolution** of O6, and **replaces O5's question** ("is it faithful?", unanswerable) with an answerable one; mitigation of O14 and O20 |
| D2 | Parametrise, don't resolve | **Dissolution** (removes "cannot be formalised" as an outcome) |
| D3 | Context first | **Dissolution** (missing bits that already exist elsewhere stop being missing) |
| D4 | Formalise against an interface; probe the statement | **Dissolution** of O3 and O7 for stating what is meant; for proving or computing it turns "which assumptions describe the concept" into a choice point rather than dissolving O3; the probes are mitigations |
| D5 | Visible derivation | **Requirement** (the person asked for it), with a measured benefit |
| D6 | Logics as libraries in one host | **Standard technique** (shallow embedding), plus a deep embedding for attitudes |
| D7 | One glossary with versions | **Mitigation** |
| D8 | Trust ledger | **Mitigation** |
| D9 | Effort scales with stakes | **Mitigation** |
| D10 | Learn from every resolved statement | **Compounding effect** of D1 and D7 |

### 3.2 Scores

Scale 0 to 3. "Failure removed" estimates the share of the measured failures (section 1) the entry
addresses; "goal unlock" estimates how much of "every statement, several routes, every step visible"
depends on it; "cost" and "risk" are reversed (3 = cheap, 3 = safe). These are judgements, argued in
the cells, not measurements, and the totals are advisory: the ranking below overrides them where a
mitigation would otherwise tie a dissolution.

| | Failure removed | Goal unlock | Cost (3 = cheap) | Risk (3 = safe) | Total | Depends on |
|---|---|---|---|---|---|---|
| D1 | 3: attacks the compile-vs-meaning gap directly | 3: makes faithfulness checkable by non-experts | 2: solver calls plus a few answers | 1: rests on human verdicts (O23, O24) | **9** | D2 (choice points to vary), D3 (fewer questions), D5 (one question per step) |
| D2 | 2: removes guessed closures | 3: "every statement" and "several routes" | 3: representation only | 2: a skipped question leaves the one-shot default | **10** | none |
| D3 | 2: a quarter of alignment links depend on context | 2 | 2: retrieval | 2: retrieved context can be the wrong context, so it is shown and threaded | **8** | D7 |
| D4 | 2: vacuity, junk values, missing libraries | 2 | 2 | 2 | **8** | D2 |
| D5 | 2: defect location is the models' weakest skill | 3: the person's first requirement | 1: slower, verbose | 2: step-wise generation may cost raw accuracy | **8** | none |
| D6 | 1 | 2: other logics and attitudes | 1: libraries to build (O30 is large) | 2 | **6** | none |
| D7 | 1: drift | 1 | 3 | 2 | **7** | none |
| D8 | 1: judge reliance | 1 | 3 | 3 | **8** | none |
| D9 | 0 | 1: makes "every" affordable | 3 | 2 | **6** | D2 |
| D10 | 1 over time | 1 | 3 | 2 | **7** | D1, D7 |

**Ranking, and why it is not just the totals.** D2 scores highest but delivers nothing on its own; it
is the representation the others act on. D1 is ranked first because it is the only entry that turns
the central impossibility (I1) into a workable procedure, and without it D2 is a list of open
parameters. So: **D1, D2, D3, D5, D4, D8, D7, D10, D6, D9.** D5 ties D4 and D8 on total and goes ahead of them
because the person asked for it explicitly and it is D1's unit of interaction. D3 also ties at 8 and goes ahead of D4,
D5 and D8 because it is what keeps D1's question count affordable (O37): every choice point closed
from context is a question nobody has to answer. D6 ranks low on total because most of it
(temporal, deontic, probabilistic encodings) is standard and its large items (counterfactual and causal
libraries) can be deferred; but one piece of it is **not** deferrable: the deep embedding for attitudes
and fiction (O21, O36), without which "every statement" is false in Lean. That piece belongs in the
first prototype. Among equal totals, D7 goes ahead of D10 because D10 learns from D7's entries, and D6
ahead of D9 because D9 only budgets what D6 makes expressible.

### 3.3 Choosing between ways, for the six hardest obstacles

For each, the candidate ways, what each trades away, and why the winner wins.

| Obstacle | Way | Trades away | Verdict |
|---|---|---|---|
| **O5 no faithfulness oracle** | (a) Better one-shot model | Nothing, but cannot recover unsaid information | Keep as D1's proposer |
| | (b) LLM judge | Certainty: 91.5% ceiling, correlated errors | Triage only |
| | (c) Round-trip back-translation | Catches little: a same-model paraphrase is charitable | Rendering only |
| | (d) **Verdicts on worlds (D1)** | Person's attention; certificate replaced by residual | **Winner**: the only option whose deciding evidence comes from the meaning authority rather than the model, provided worlds are rendered deterministically (O34) |
| **O2 hidden context** | (a) Ask the person | Attention; abstract clarifying questions gave mixed results | Fallback |
| | (b) **Harvest context (D3)** | Risk of the wrong context, so it is threaded and shown | **Winner**, first in order |
| | (c) Leave it as a parameter (D2) | Content until closed | Always, for what (a) and (b) leave |
| **O3 missing vocabulary** | (a) Build the definitions first (ontology) | Years; Cyc never converged | Rejected |
| | (b) **Opaque interface plus stated assumptions (D4)** | The result is conditional; for proving, a thin interface can make the claim stronger than intended | **Winner** for stating; for proving, the assumption set becomes a choice point with a too-weak probe |
| | (c) Approximate with nearby Mathlib concepts | Silent change of meaning | Only as a proposed reading, judged by D1 |
| **O15 infinite-only differences** | (a) Restrict to decidable fragments | Expressiveness; most mathematics leaves them | Use where the statement already lies in one |
| | (b) Bounded quantification with stated bounds | Changes the statement | As an explicit route the person can choose |
| | (c) **Named infinite witnesses plus phrase-level diff** | Witness search is open-ended proof search | **Winner** as default; (a) as an accelerator |
| **O21 attitudes in `Prop`** | (a) Ignore (use `Prop`) | Wrong substitutions: false inferences | Rejected |
| | (b) **Deep embedding of formulas under attitude verbs** | Automation inside attitudes | **Winner** |
| | (c) A different host for attitudes | Two sources of truth; breaks D1 and D5 | Rejected |
| **O24 reading not offered** | (a) Strict forced choice | Hides the missing reading | Rejected |
| | (b) **"Neither / both / can't tell" first-class, "neither" regenerates** | Some extra rubber-stamping risk (O20) | **Winner**; the risk is countered by asking about worlds, not formulas |
| | (c) Free-text correction | The person does the formalising | Allowed as an optional note on "neither" |

### 3.4 The dissolutions in detail

#### D1. Meaning by verdicts on worlds. Rank 1.

**Idea.** For two candidate readings, find a world in which they disagree:

```fn
w models phi_A wedge lnot phi_B
```

Here `fn: K` is the set of candidate readings. For long sentences `fn: K` grows factorially and is
not listed: it is held implicitly as the underspecified family of D2 (a version-space or SMT encoding
of the choice points, as in Minimal Recursion Semantics), and worlds are selected over that family. Show the world in the person's terms (O34) and ask
whether the sentence fits it. Each verdict removes every
reading that disagrees with it. The readings still standing are

```fn
V = { r in K : r(w_j) = v_j "for every judged world" w_j }
```

That hard intersection is the idealisation for a person who never errs. People do err (O47), and one
wrong verdict would remove the intended reading for good, after which consistent answers converge
confidently on a wrong one. So elimination is **soft**: with a verdict error rate epsilon (measured
in test 4), a reading that agrees with a(r) verdicts and disagrees with d(r) is weighted

```fn
P(r | "verdicts") propto P(r) times (1 - epsilon)^(a(r)) times epsilon^(d(r))
```

and the confirmation policy re-asks, later in the session, any verdict that by itself displaced the
current leader. How much error tolerance costs depends on the error model. With a fixed number e of lies and
arbitrary yes/no questions, about `fn: log_2 N + e log_2 log_2 N` questions suffice (Rényi–Ulam
search with lies). With independent errors at rate epsilon, the number of errors grows with the
questions, and the cost is multiplicative: about `fn: frac(log_2 N, 1 - H(epsilon))` plus a confidence
term, where H is the binary entropy (noisy binary search, channel capacity); at epsilon = 0.05 that is
about 1.4 times as many questions. Worlds are constrained questions, so even that rate is not
guaranteed; test 2 measures it.

**Answers are not binary.** For each world the person can say: fits; doesn't fit; fits but misleading
(an implicature, O23); doesn't apply (a failed presupposition, O22); can't tell. **A question is one world with one absolute verdict.** It is shown beside a contrast world (the
nearest world where the verdict of the readings in play flips), for context only: the person still
judges the world in front of them, not which of the two "fits better", because a forced comparison
would hide a missing reading (O24). One world is enough to separate two readings, whether or not one
entails the other; the bounds below count such questions.

**Worlds, done right.**
- *Minimal difference, typical size* (O23): start from a typical scenario for the sentence (the LLM
  writes one), and change as little as possible to separate the readings. Never prefer the empty or
  one-element world.
- *Model witnesses versus instance witnesses*: for an everyday or legal statement, a witness is a
  small model (a finite model finder). For a statement about a fixed structure (`fn: R.bb`, a group, a
  matrix), the structure is fixed and a witness is an *assignment* (values of the free variables, a
  specific function), found by Lean's property tester `plausible`, SMT or `decide`. Different
  mechanisms; the prototype measures them separately. Either way, a found world is evaluated in Lean
  against both readings before it is shown (O35).
- *Opaque predicates* appear as stipulations (O32).
- *Mathematics*: for statements about fixed structures, the question is "which instantiated claim is
  meant", not "is it true here" (O42).
- *Non-classical worlds* are rendered by kind (O31).
- **A second kind of question: consequences.** The dual of "does it fit this world?" is "if your
  statement is true, must this also hold?". The solver generates a *distinguishing consequence*
  (entailed by one reading, not by the other) and Lean checks the entailment directly. Consequence
  questions are strongest exactly where worlds are weakest: closed mathematical statements (O42),
  non-classical logics that are hard to render (O31), and opaque predicates (O32). They count in the
  same bounds as world questions and enter the same weighting.

**Three witness tiers.** Tier 1: finite model or instance found automatically. Tier 2: a named
infinite object proposed by the LLM, *with a proof* that it separates the readings; that proof is
open-ended proof search, not a check. The closest published figure, FormalRx-CC's Lean-checkable witnesses of misalignment (13 of 204
jointly accepted and correctly directed in the strict setting; 33 of 204 accepted by Lean raw
and 48 after one repair pass, GPT-4.1-mini, full mode), is a usable pessimistic prior, so tier 2 is treated as a bonus until the prototype
measures it. Readings built on different Mathlib encodings must first be brought into a common
vocabulary before a separating world can be checked, which reintroduces the equivalence-checking
weakness (BEq 47.9%) inside D1. Tier 3: an aligned symbolic difference of the two readings, threaded to
the words that differ, which the person adjudicates at the phrase level.

**How many questions.** Let N be the number of readings after equivalence collapse. (Collapse is
itself undecidable in general, I2, so in practice N counts readings not proved equivalent, with
pairs that no bounded search separates flagged as "probably equivalent".) The unit is one judged
world. Assume verdicts are truth-conditional ("fits" or "doesn't fit"). One world splits the readings
into two groups, so at least

```fn
q ge ceil(log_2 N)
```

worlds are needed, and that bound is reached only when each world splits the survivors evenly.
Worlds are constrained objects: in the worst case each available world separates one reading from the
rest, and if every surviving pair has some separating world, at most `fn: N - 1` worlds are needed.
The answers "misleading", "doesn't apply" and "can't tell" are not truth-conditional; they do not
eliminate readings by themselves (they open choice points, O22 and O23), so they are excluded from
both bounds.

A useful strategy is to vary one independent choice point per world. With `fn: m_i` options at
choice point `fn: i`, that strategy needs between `fn: sum_(i = 1)^k ceil(log_2 m_i)` and
`fn: sum_(i = 1)^k (m_i - 1)` worlds, while the information bound for the whole sentence is
`fn: ceil(sum_(i = 1)^k log_2 m_i)`, which can be smaller (three choice points of size 3: 5 against
6), because one world can vary several choice points at once. Either way, **independent choice points
add, they do not multiply**. Interacting choice points do not decompose, and then only the
whole-sentence bounds apply. In query-learning terms the true cost is the optimal adaptive query complexity
(the depth of the best decision tree over the available worlds), bounded below by `fn: ceil(log_2 N)`
and by the extended teaching dimension XTD (a stronger lower bound than the teaching dimension), and
above by about `fn: frac(2 "XTD" log_2 N, log_2 "XTD")` (Hegedüs), loosely about XTD times
`fn: log_2 N`; prototype test 2 measures the real distribution instead of
assuming the lower bound. Prior work on separating inputs (oracle-guided synthesis, programming by
example) gives algorithms for choosing the most informative world; section 4 lists what is borrowed.
Those algorithms are approximations: choosing the optimal question sequence is NP-hard, greedy
splitting is only a logarithmic-factor approximation, and measuring how a world splits an implicit
family of readings needs model counting (O48).

**Why it is the LLM move.** In code, the model guesses, the interpreter runs, the test decides. Here
the LLM guesses readings (it knows what people tend to mean), the solver finds separating worlds
(exact), and the person's verdict is the test. **The judged worlds are the specification**, and they
outlive the formula: when the library changes or a concept is revised, the worlds are re-run (O28).

**What it dissolves.** O5, O6, O1 and O2 (what context leaves open), O8 (each statement leaves a
triple whose judged steps, and only those, count as evidence of meaning). **What it mitigates.** O14 (difference search runs beside proof search, but the
undecidable gap remains, I2) and O20 (comparing worlds is harder to rubber-stamp than approving a
formula, but not immune).

**What is new, and what is not.** Separating inputs shown to a person are an established idea:
distinguishing inputs in oracle-guided inductive synthesis (Jha, Seshia and colleagues), disambiguation
in programming by example (Mayer and colleagues), trace-based clarification of natural-language
temporal specifications (nl2spec, Cosler and colleagues), countermodels in Isabelle's Nitpick, TiCoder and ambiguity clarification (ClarifyGPT) for code.
Closest of all, psycholinguistics has used the **truth-value judgement task** for decades (Crain and
Thornton): show a scenario, ask whether the sentence fits it. It brings a body of evidence on verdict
biases, and its "condition of plausible dissent" is the O23 discipline under another name. What this
report adds, beyond these and beyond the definition tests formalisers already write, is the application
to arbitrary statements as a formalisation method, the typed answer
set, the authority parameter, and keeping the judged worlds as a regression suite of meaning across library
upgrades and concept revisions.

**Trade-off.** We give up a faithfulness certificate, which cannot exist (I1), for a stated, typed
residual (section 6, requirement 9), and we spend the person's attention, bounded by D3, by
"does not matter here" collapse, and by D2's defaults.

**Risks, stated.** Human verdicts can be wrong or pragmatic (O23); the right reading may be missing
(O24); "neither" adds a little rubber-stamping risk. Prototype test 4 measures verdict reliability on
real people, and test 5 checks that a missing reading produces "neither" rather than false
convergence.

#### D2. Parametrise, don't resolve. Rank 2.

**Idea.** What cannot be determined becomes a parameter, never a hidden guess. The formal object is a
family indexed by open choice points, each with a starred default. Vagueness becomes a threshold:

```fn
"tall"_theta (x) iff "height"(x) ge theta
```

Evaluative claims name their judge and standard; legal claims their jurisdiction and date; target
type, presupposition treatment, generic semantics, text-vs-intent and classical-vs-constructive are
choice points like any other. **Several routes live in one object**, as alternatives side by side with
one starred, not as separate projects.

**The abstraction order, defined.** Write `fn: phi_k` for a formalisation at depth k. It is an
*abstraction* of a deeper one when it is obtained by replacing subterms or subformulas (in Lean, propositions are terms) with fresh opaque
symbols. A
subterm with free variables `fn: x_1, x_2` must be replaced by a fresh *function* symbol applied to
those variables, `fn: c(x_1, x_2)`, never by a bare constant, or bound variables are captured and the
meaning changes:

```fn
phi_k = phi_(k + 1) [t_1 mapsto c_1, t_2 mapsto c_2]
```

Every interpretation M of the deeper formalisation induces one of the shallower (interpret each
`fn: c_j` as the value of `fn: t_j` in M), and truth is preserved:

```fn
M models phi_(k + 1) iff "abs"(M) models phi_k
```

Refinement **adds content** in a precise sense: the symbols `fn: c_j` range freely at depth k, and
are pinned down by structure at depth k + 1, so the admissible interpretations shrink. This is not
strengthening of truth conditions in the ordinary sense: the two formulas are related by entailment
only once the opaque symbols are quantified (`fn: (forall c, phi_k) implies phi_(k + 1)` and
`fn: phi_(k + 1) implies (exists c, phi_k)`). The floor
`fn: phi_0 = P_s`, the sentence as one opaque proposition, admits every interpretation: it has no
content, and the machine says so ("depth 0"). It is therefore not a dodge but the zero of a scale. The
**useful depth** is purpose-relative: for "check compliance", deep enough that every predicate the
rule tests is given as a decidable definition over stated facts (checkable when it is so given;
whether an arbitrary predicate is decidable is not); for "prove", deep enough that the statement
mentions only defined or library concepts; for "compare two claims", deep enough that D1 can find a
separating world or the kernel can prove them equivalent (semi-decidable).

**What it dissolves.** O1, O2, O10, O13, O17, O22, O25, and the "can this be formalised at all?"
objection. **What it only mitigates.** O26 (generics): it offers the known semantics as routes and
lets worlds choose, but no route is known to be right (I9). (Under dependent types an abstraction can fail to type-check when later types mention the
abstracted term; the abstracted symbol then takes those types as extra arguments, and the derivation
records it.)

**Trade-off, said plainly.** For a person who skips every question, the starred defaults are the
one-shot formalisation: same faithfulness as today, plus a visible list of what was assumed. That is
the price of "guide, don't gate", and it is accepted, because a visible guess is strictly better than
an invisible one.

**Prior art.** Underspecified semantic representations (Minimal Recursion Semantics, hole semantics)
represent all scope readings without enumerating them; we reuse that and add D1 to resolve only what
matters.

#### D3. Context first. Rank 3.

**Idea.** The bits a sentence leaves out (I6) usually exist somewhere already. Look in order: the
surrounding document (earlier definitions, the defined terms of a contract, the "throughout, rings
are commutative" line of a paper); earlier formalisations in the shared glossary (D7); the person's
stated purpose and domain; domain conventions (a jurisdiction's legal definitions, a field's
notation). Each harvested choice is **shown, with a thread to its source**, and can be overridden.

**Why.** It is the repository half of the LLM analogy: code generation works because most of what a
request leaves unsaid is in the codebase. It also targets a large share of the measured failure: a quarter of alignment links depend on
context, and when context is withheld on purpose, most items lose a determinate answer.

**Trade-off.** Retrieved context can be the wrong context (an old definition, another jurisdiction);
hence threads and override, and D1 still checks the result when stakes are high. Retrieved text is
also untrusted input: a planted definition or an instruction hidden in a document must not steer the
machine, so harvested material only ever fills choice points (as data, shown with its source), never
changes the machine's behaviour; and harvesting stays inside sources the person has given it, for
privacy.

#### D4. Formalise against an interface; probe the statement. Rank 5.

**Idea.** When a concept has no definition, declare an **interface**: the opaque carriers and
predicates plus only the assumptions the statement relies on, as fields. State the claim over *any*
instance. Unfold a concept into a definition only when the person's purpose needs it.

```lean
structure RecessionModel where
  Economy   : Type
  Quarter   : Type
  next      : Quarter → Quarter
  Declines  : Economy → Quarter → Prop
  Recession : Economy → Quarter → Prop
  -- assumption A1, threaded to "two consecutive quarters":
  two_declines : ∀ e q, Declines e q → Declines e (next q) → Recession e (next q)

-- the claim holds in every model that satisfies the stated assumptions
def Claim (M : RecessionModel) : Prop := ...
```

No global `axiom` is introduced, so an inconsistent assumption cannot pollute the rest of the library,
and assumptions stay parameters, as D2 requires. But if the interface's assumptions are inconsistent,
the structure has no instances, and every claim stated for all instances is vacuously provable. That is
exactly why probe 1 exists.

**Probes.**
1. **An instance exists**: the machine builds one instance of the interface (in Lean, a term of the
   structure). No instance, no acceptance. For a whole document, one instance of all its assumptions
   together (O27).
2. **Mutation tests**: drop each hypothesis; strengthen and weaken the conclusion. A dropped hypothesis
   under which the claim still holds (by proof, or by bounded check, marked which) is often legitimate
   (a redundant contextual hypothesis), so it is surfaced quietly, as a mark on the hypothesis, not a
   warning, unless the claim then becomes provable with no hypotheses at all (vacuity, O11).
3. **Junk lint** (O12): re-check with each junk case excluded (`x ≠ 0`, subtypes instead of truncating
   operations); a change in truth is flagged and threaded to the responsible word.
4. **Proof and disproof as probes**: a proof found instantly by `simp` signals vacuity or a
   tautology; a disproof signals misformalisation or a source error (O25), and the counterexample
   becomes a D1 world.
5. **Too-weak interface**: a claim stated over every instance of a thin interface is *stronger* than
   the intended claim, and can be false or unprovable although the intended claim is true. When the
   claim fails over the interface, the counter-instance is shown as a stipulated world (O32): if the
   person says it is not a real case of the concept, the machine proposes the assumption that excludes
   it, as a new choice point.

**Dissolves.** O3 and O7 for stating what is meant; O11, O12, O25 detection. For proving or computing,
D4 does not dissolve O3: the useful-depth rule brings the missing definitions back, and what D4
contributes is to make "which assumptions describe the concept" an explicit, probed choice point. **Trade-off.** Claims are conditional on visible
assumptions instead of grounded in a complete library; that list is exactly what a person wants to
see.

#### D5. A visible derivation. Rank 4.

**Idea.** The output is a derivation of small typed steps: segment the utterance; resolve references;
name entities; assign types; choose predicates; choose quantifier structure; choose operators (modal,
temporal, deontic, attitude, generic); state assumptions; choose target type; choose route. Each step
records the words it came from, the options, the chosen one, and its **why as a typed pointer to
evidence**: a context thread, a judged world, a kernel check, a probe result, or "model preference"
when nothing else backs it. Prose explanations are allowed only beside the pointer and are labelled
model evidence (O43). Every formal term is threaded to its words; **a word
with no thread is visibly loose**.

**Why ranked high.** It is the person's first requirement, and it makes defects *inspectable* where
one-shot output hides them. Be precise about what threads catch. A loose word catches **omissions**.
Many measured failures are **mis-threads**: in the ambient-`fn: C.bb` case the domain words were
threaded, to the wrong space. Those are caught by showing, at each thread, what the term denotes (its
domain and extension in a judged world) and by D1 worlds that vary that one step. And threads are
produced by models, which are measured to be weak at alignment (about 60% of annotated links
unaligned), so the derivation does not fix the weakness by itself; it exposes it to the person and to
D1. Each D1 question attaches to one step.

**Trade-off.** Slower and more verbose than one shot; constraining generation into steps may cost some
raw accuracy. Accepted for the two reasons above.

#### D6. Logics as libraries in one host. Rank 9.

Lean hosts other logics by their semantics: modal and temporal operators as quantification over
explicit worlds and times; obligation over ideal worlds with an agent and a norm source; probability
via Mathlib's measure theory; defaults via explicit exception predicates with a closed-world switch;
counterfactuals via similarity-ordered worlds; causation via structural causal models (O30, a large
build). **Attitudes and fiction** take a deep embedding (a type of formulas, or of senses) so that
substitution of equivalents and of co-referring names fails where it should (O21, O36); the same deep
embedding hosts the Kripke and paraconsistent routes for the liar (I4), since `Prop` is bivalent. Universe-polymorphic statements handle "all structures" (O29). Where a
fragment has a fast specialist (LTL model checking, SMT, answer-set programming for defaults), the same
object is **exported** as another route and results return with their provenance. The translation out
of Lean is part of each route's trusted base (O45): results are re-checked in Lean where the tool
emits a certificate (proof reconstruction, as SMT bridges do), and otherwise enter the trust ledger as
lower-trust "external tool" evidence.
**Trade-off:** less ergonomics and automation inside Lean, regained through export routes; a zoo of
separate tools is rejected because D1's worlds and D5's steps must live in one model.

#### D7. One glossary with versions. Rank 7.

Every concept introduced (interface, definition, encoding choice) is one glossary entry with its judged
worlds attached. Reuse by default; a different meaning becomes a version (side by side, one starred),
never a silent second definition. Changing an entry re-runs its worlds and shows which earlier
statements change verdict. Dissolves O9, supports D3 and O27, amortises O19.

#### D8. A trust ledger instead of a referee. Rank 6.

Every claim carries its kind of evidence, strongest first: kernel-checked; the person's verdict on a
world; harvested from a cited source; no separating world found up to a stated bound; LLM judges
agreeing (correlated evidence, ranked below any single human verdict); default, not examined. Judges
triage what to show first; they never certify. Dissolves O16, helps O20.

#### D9. Effort scales with stakes. Rank 10.

Purpose and a stakes setting choose the budget: an everyday claim gets depth 1, tier-1 witnesses and at
most two questions, for cents; a contract clause or theorem gets full D4 probes, tier-2 witnesses and
proof attempts. Shallow results say they are shallow (D8).

#### D10. Learn from every resolved statement. Rank 8.

Each resolved statement leaves a triple (sentence, formal statement, judged worlds) and refined
glossary entries: the paired corpus O8 says does not exist, produced as a side effect. Only **judged**
steps count as training signal; steps closed by a starred default are tagged as such and excluded,
otherwise training would reinforce the defaults and hide O23 and O24 errors. The second use completes
the LLM analogy: a **verdict model** trained on judged worlds (as reward models are trained on human
ratings) ranks and pre-filters candidate worlds and predicts verdicts, so the person is asked only
where it is uncertain; its predictions enter the trust ledger as model evidence, never as verdicts.
This is what makes O37 (attention at document scale) tractable over time.

---

## 4. Routes considered and rejected (or demoted)

| Route | Why it is tempting | Why it is not the core | What we keep |
|---|---|---|---|
| A better one-shot autoformaliser | Scores rise every quarter | Cannot recover information that was never said | D1's proposer |
| An LLM judge as arbiter | Cheap | 91.5% ceiling on its audit; correlated errors | Triage (D8) |
| Back-translation as the check | Readable | A same-model paraphrase is charitable | A display projection |
| Abstract clarifying questions | Natural | Mixed results: negative point estimates for the same model, positive cross-model; they ask the person to do the formalising | Questions only from a found world (D1) |
| Classical semantic parsing (DRT/DRS, Boxer, AMR) | Decades of linguistic precision; handles anaphora and scope | Brittle outside its grammar and lexicon; no context or world knowledge | Its representations as D2's choice-point structure; DRT's discourse referents for O27 |
| Controlled languages as user input (Attempto) | Easy to formalise | Moves the burden onto the person; breaks "every statement" | As a machine-generated, readable rendering of each reading |
| Natural-language proof assistants (Naproche/ForTheL) | Readable formal mathematics | A controlled input language; mathematics only | Its style for the readable projection of a mathematical statement |
| One new universal logic | Elegant | No automation, library or community | None |
| A complete ontology of the world first | Answers O3 up front | Cyc never reached coverage | Demand-driven glossary (D4, D7) |
| Separating-input interaction from synthesis and verification (oracle-guided synthesis, programming by example, Nitpick countermodels, trace-based clarification of temporal specifications, TiCoder) | Proven machinery for choosing informative examples | Built for programs and formal specifications, not for meaning in context; no answer set for implicature or presupposition | **Borrowed wholesale** as D1's engine: informative-world selection, countermodel search, the interaction pattern |
| Type-theoretic natural-language semantics in proof assistants (Ranta's Grammatical Framework; Luo and Chatzikyriakidis's modern type theory semantics in Coq; ccg2lambda with Coq; FraCaS-style evaluation) and hyperintensional type theories (Fox and Lappin; Pollard) | The closest tradition to formalising arbitrary sentences in a proof assistant | Grammar-driven: coverage stops at the grammar and lexicon; no mechanism for intent, context or verdicts | GF as a multilingual, deterministic rendering route for worlds and readings (O34, O36); modern-type-theory analyses of common nouns as types, and hyperintensional type theory as the design basis of the attitude embedding (O21, I10) |
| Proving first | The impressive part | Already works; statements are the bottleneck | Proof and disproof as probes (D4), and as a route once the statement is settled |

---

## 5. Impossibility ledger

What cannot be removed, the reason, and how the machine stays honest.

| # | Limit | Why it holds | What the machine does |
|---|---|---|---|
| I1 | No algorithm certifies faithfulness. | Checking needs two formal sides; intent and context have none. | Reports agreement on judged worlds and the residual (D1, D8). |
| I2 | Sameness of two formalisations is undecidable in general, and the two arms of D1 have different limits. | **First-order fragment, proof-search half:** validity is recursively enumerable, so sameness can be confirmed by proof (Church, Turing). **First-order fragment, model-finder half:** satisfiability is not recursively enumerable, so difference cannot be confirmed in general. Restricted to finite worlds, a finite counterexample can be found by enumeration, but by Trakhtenbrot's theorem finite satisfiability is undecidable and finite validity is not recursively enumerable. **Kernel arm (Lean):** *provable* sameness and *provable* difference are each recursively enumerable (search for a proof of the equivalence, or of its negation); the set of pairs that really differ is not. The kernel arm reaches further than the first-order arm because, once readings are quantified over interface structures, "different" becomes an existential claim that can be proved by exhibiting a structure, infinite ones included. The gap is pairs whose difference or sameness is true but unprovable, or independent (I5). | Runs finite witness search and proof search for both directions in parallel. A found world or a proof settles the question; otherwise the residual says "no separating finite world up to size n; no proof either way found". |
| I3 | Some differences have only infinite witnesses, and even checking a given infinite witness can be undecidable. | Readings can agree on every finite world (example below). Over a fixed infinite structure such as `fn: N.bb`, truth of an arbitrary statement is not even arithmetically definable. | Tier-2 named witnesses with proofs, tier-3 phrase-level diff; the residual says "checked on finite worlds only". |
| I4 | The liar has no classical truth value. | The diagonal lemma gives a sentence with `fn: L iff lnot T("code of" L)`; only together with the truth schema does that become `fn: L iff lnot L`. Tarski's theorem (no classical theory of enough strength defines its own truth predicate satisfying the schema) is proved this way. "No truth value" is theory-relative. | Formalises the sentence and never adds a global truth schema. Three routes: classical (prove there is no proposition `fn: L` with `fn: L iff lnot L`), Kripke's partial truth (a truth-value gap), paraconsistent LP (both values). The last two need the deep embedding of D6, since `Prop` is bivalent; the classical route formalises "a proposition equivalent to its own negation", not self-reference itself, which also needs the deep embedding (a sentence that names its own code). Revision and contextual theories of truth are further routes, added on demand through the same embedding. |
| I5 | Some statements are neither provable nor refutable in the host. | Gödel's incompleteness. | Matters to formalising in one place: whether two candidate readings are equivalent can itself be independent of Lean, so D1's kernel arm may never settle it; the residual then rests on the person's verdicts on worlds alone, and says so. For proving the settled statement, the route reports "open". |
| I6 | Ambiguity cannot be resolved below the information the sentence carries. | If N readings remain that differ on worlds that matter, about `fn: log_2 N` bits must come from somewhere. | Gets them from context (D3), then from the person (D1), otherwise leaves starred defaults and visible parameters (D2). |
| I7 | Vague predicates have no sharp boundary. | Sorites: there is no fact to find. | Exposes the threshold; the person may fix it, bound it, or leave it open. |
| I8 | "All sets" has no consistent naive reading. | Russell's paradox; Lean's universe hierarchy. | Universe-polymorphic statement by default, set-theoretic route as alternative, and the choice shown. |
| I9 | Generics have no agreed semantics. | Open problem in linguistics and philosophy. | Offers the known semantics as routes; D1 worlds choose; the ledger says no route is known to be right. |
| I10 | Lean's `Prop` cannot host attitudes faithfully. | Propositional extensionality identifies provably equivalent propositions, and substitution of equal terms holds in any extensional logic. | Deep embedding under attitude verbs (D6). |

**Worked example for I3.** Sentence: "In this queue, everyone gets served eventually." Two readings
about the order `fn: P` of the queue:

```fn
phi_A = forall X subseteq P, X eq.not emptyset implies exists x in X, forall y in X, x le y
phi_B = forall x in P, "the people ahead of" x "are finitely many"
```

Reading A: among any group still waiting there is always a first to serve. Reading B: everyone has only
finitely many people ahead. In every finite queue both hold, so a bounded finite search reports "no
difference". They separate on a queue shaped like the natural numbers followed by one more person
(`fn: omega + 1`): it satisfies A (every group has a first) but not B (the last person has infinitely
many people ahead, and is never served). Only a named infinite witness, with a proof, separates them.

Both readings are second-order (A quantifies over groups; "finitely many" is not first-order
definable), so this example lies outside the first-order setting of I2. A genuinely first-order case: put a function symbol `fn: f` in the vocabulary, and compare a reading
that includes the axiom "if `fn: f` is one-to-one then `fn: f` is onto" with one that omits it. The
axiom holds in every finite structure, so the readings agree on every finite world, yet it is not
valid: on `fn: N.bb` with `fn: f(n) = n + 1`, `fn: f` is one-to-one but misses 0. This is the
phenomenon behind Trakhtenbrot's theorem: some first-order sentences hold in every finite structure
without being valid.

---

## 6. Requirements this hands to the design

Each requirement follows from an obstacle. Where a DAW principle (from `drafts/1-daw-analysis.md`)
does the same job here as in DAW, it is cited with a one-line gloss.

1. **The core loop is harvest, propose, separate, judge** (D3, D1).
2. **Each question is one world, judged absolutely, shown beside its contrast world; the person judges
   situations, never approves formulas.** (D1, O20, O24; DAW **P2**: alternatives side by side on the
   same object, one starred, never replaced. Seeing the contrast beats recalling it.)
3. **The formal object is a family with explicit choice points and starred defaults; nothing blocks on
   a question.** (D2; DAW **P8**: guide, don't gate; nothing is lost.)
4. **The output is a derivation of typed steps, each threaded to its words; loose words are visible.**
   (D5; DAW **P1**: one spine with everything attached by a visible thread, so what belongs to nothing
   is seen. Here the sentence is the spine.)
5. **Every interface is a structure with a built instance, mutation marks, a junk lint and proof /
   disproof probes.** (D4)
6. **Lean is the single source of truth; other logics are libraries; specialist checkers are export
   routes, each a deletable module behind a named interface** so other apps in the repository are not
   touched. (D6; DAW **P10**: modules you can delete; features talk only through named interfaces.)
7. **One glossary entry per concept, with versions.** (D7; DAW **P5**: one place per question, one
   label per idea.)
8. **Each claim shows its kind of evidence as an intensity, computed from the evidence and never
   stored.** (D8; DAW **P3**: status as intensity, so the whole statement's standing is read at a
   glance and cannot disagree with its evidence.)
9. **The residual is a first-class typed object**, the machine's main honest output:

   ```lean
   structure Residual where
     judged    : List (World × Verdict)     -- fits / doesn't fit / misleading / doesn't apply / can't tell
     surviving : List Reading               -- V, the surviving readings
     searched  : Bound × Fragment           -- e.g. finite worlds up to size 6, first-order part
     unresolved : List ChoicePoint          -- with their starred defaults
     evidence  : Step → EvidenceKind        -- the trust ledger; Step = a node of the D5 derivation
   ```
10. **Several projections of one model**: the sentence with threads, the formal statement, the worlds,
    the derivation, the residual. (DAW **P7**: many projections of one model, joined by morphing; each
    view reveals a different failure: loose words, wrong structure, wrong verdicts, unjustified steps.)

---

## 7. What the prototype must test first

| # | Test | Pass criterion | Why first |
|---|---|---|---|
| 1 | **Separating worlds exist and are found fast**, measured separately for model witnesses (everyday, legal) and instance witnesses (mathematics). "Ambiguous" means at least two readings survive equivalence collapse among those proposed by two model families; the pair tested is the two most probable. | For at least 80% of ambiguous items in each 50-item set, a tier-1 world separating the pair is found within 10 seconds, **and every found world is confirmed in Lean** to satisfy one reading and not the other (O35); worlds found but not confirmable in Lean are reported separately (O41). | If tier 1 rarely fires, D1 falls back to phrase-level diffs and loses its force. |
| 2 | **Questions needed**, as a distribution. | Median at most 4 judged worlds to one reading or an all-equivalent residual; report the 90th percentile, the ratio to the `fn: ceil(log_2 N)` lower bound, and world-selection time (O48). | Checks the bounds in practice and the person's patience. |
| 3 | **Faithfulness against a Beyond-Compilation-style audit**, verdicts simulated from the gold statement. | Primary metric: **coverage**, how often the gold reading is among the proposed readings (at least 80%). Given coverage, convergence to gold in at least 95% of items within the test-2 question budget. One-shot comparison reported for context. All figures are upper bounds: the gold statement is itself an annotator's reading. | Necessary, not sufficient. |
| 4 | **Real people's verdicts match their intent.** 30 sentences written by participants, who first record their intended reading privately (a written scenario or a choice among paraphrases). | At least 85% agreement between the reading D1 converges to and the recorded intent, reported with its 95% interval (at 30 sentences this is wide, so the pass needs the Wilson interval's lower end above 70%, which means at least 26 of 30); "neither" and "misleading" rates reported; a test-retest check (the same world shown again later in the session) separates verdict noise from implicature; worlds rendered by template only (O34); the measured error rate is the epsilon of soft elimination (O47); world order counterbalanced across participants, with convergence to the same reading checked (O44); verdict reliability reported against world size (O46). | The central unknown of D1 (O23). |
| 5 | **Missing reading.** The intended reading is deliberately removed from the candidates. | In at least 80% of items the person's answers produce "neither" or an inconsistency, rather than convergence. | Guards against confident wrong convergence (O24). |
| 6 | **Known real failures.** | Catches the ambient-`fn: C.bb` vacuity and the `fn: G = {0}` total-inverse case; flags at least one junk-value dependence in a seeded set. | Known failures; missing them would be disqualifying. |
| 7 | **Breadth of "every".** | A lease clause, a scientific claim with units, a vague claim, an evaluative claim, a generic, a presupposition, an attitude report, an indexical, a sentence from a statute (authority: a court's reading), a question and a command each produce a typed formalisation with visible parameters and a residual. | "Every statement" must be shown across target types. |
| 8 | **Document scale.** A 50-clause document (a lease) formalised end to end. | Total questions reported with and without D3 and D7; report the ratio of the total to the sum of the per-sentence information bounds `fn: ceil(log_2 N)` taken without context; the pass threshold (provisionally one fifth, reflecting that most choice points in a coherent document recur) is set after a pilot, and every open choice point left at a default is marked. | Guards O37: per-sentence success means nothing if a document needs a thousand questions. |
| 9 | **Mathematicians on instance witnesses.** 30 items drawn from the Beyond Compilation statements; mathematicians judge "which claim is meant" pairs (O42) and, separately, truth-at-instance questions. | Agreement with the gold reading at least 85% (lower end of the 95% interval above 70%) for "which claim" pairs; "can't tell" rate reported for both kinds, expected far higher for truth questions. | Test 4 mostly measures everyday sentences; mathematics is the Lean-first domain. |
| 10 | **Meaning regressions across a library upgrade.** Formalise 100 statements with judged worlds on one Mathlib version, upgrade, repair compilation, re-run the worlds. | Report verdict changes that compilation missed. With meaning changes seeded on purpose in a fork: pass if 100% of the seeded changes that alter truth on some judged world are caught; report the share that alter truth only outside the judged worlds, as a coverage measure. | Tests the claim that judged worlds are a regression suite of meaning (O28). |
| 11 | **Reasons are real.** For 50 steps whose why points to evidence, perturb that evidence (change the cited paragraph, flip the judged verdict). | The choice changes, or the step's pointer changes to "model preference", in at least 90% of perturbations; prose reasons that stay the same while the choice changes are counted as rationalisations and reported. | Guards O43: the person's first requirement is a true "why". |

---

## Sources

- [Beyond Compilation: Evaluating Faithful Natural-Language-to-Lean Statement Formalization](https://arxiv.org/html/2606.31002v3)
- [Aligning Faithfulness for Theory-Scale Autoformalization (FaithAlign)](https://arxiv.org/html/2610.18498v1)
- [Counterexample-Carrying FormalRx](https://icml.cc/virtual/2026/82532) and [FormalRx](https://arxiv.org/abs/2607.04655)
- [Safe Autoformalization: Sufficiency and Necessity with Entailment Graphs](https://arxiv.org/pdf/2611.31571)
- [Eliciting Specifications: When Does Interactive Clarification Help?](https://neurips.cc/virtual/2026/171451)
- [LLM-Based Test-Driven Interactive Code Generation (TiCoder)](https://arxiv.org/abs/2404.10100)
- [Automatic Textbook Formalization](https://arxiv.org/html/2604.03071v1)
- [GDPR Auto-Formalization with AI Agents and Human Verification](https://arxiv.org/pdf/2604.14607)
- [IEEE Spectrum on AI proof verification (Gauss, sphere packing)](https://spectrum.ieee.org/ai-proof-verification)
- [Plausible, Lean 4 property testing](https://reservoir.lean-lang.org/@leanprover-community/plausible)
- [Minimal Recursion Semantics](https://www.cl.cam.ac.uk/~aac10/papers/mrs.pdf)
- Hegedüs (bounds on adaptive query complexity via the extended teaching dimension, 1995).
- Rényi and Ulam (search with lies; see Pelc's survey, 2002); Ranta (Grammatical Framework); Luo and Chatzikyriakidis (modern type theory semantics); Mineshima et al. (ccg2lambda); Fox and Lappin, Pollard (hyperintensional semantics).
- Buzzard (Grothendieck's use of equality, 2024).
- Crain and Thornton (the truth-value judgement task, 1998); Cosler et al. (nl2spec, 2023); Mu et al. (ClarifyGPT, 2023).
- Prior art for separating worlds, cited by name: Jha, Gulwani, Seshia, Tiwari (oracle-guided component-based synthesis, 2010) and Jha and Seshia (oracle-guided inductive synthesis); Mayer et al. (user interaction models for disambiguation in programming by example, 2015); Blanchette and Nipkow (Nitpick).
- Standard results cited by name: Church and Turing (undecidability of first-order validity), Trakhtenbrot (finite satisfiability), Tarski (undefinability of truth), Gödel (incompleteness), Kripke (partial truth), Lewis and Stalnaker (counterfactuals), Pearl (structural causal models), Russell (presupposition, comprehension), Strawson (presupposition gaps).
