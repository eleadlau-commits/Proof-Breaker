# 3. Dissolving the obstacles: ideas, trade-offs, judgement

Obstacles are named in words each time, with their number from `2-obstacles.md` in brackets. DAW
principles are D1–D13 from `1-daw-analysis.md`. Technical words are explained the first time.

## 3.1 Start from the analogy, precisely

Why can an LLM write almost any program without anyone answering "but how would the machine know
what I meant"? Not because it knows. It works because code sits inside a loop with five parts:

1. **Cheap proposals.** A model writes a candidate in seconds.
2. **A mechanical gate.** The compiler rejects what cannot mean anything.
3. **Running it.** The program is executed on concrete inputs, and its outputs can be seen.
4. **Judging outputs, not code.** The person checks behaviour ("that total is wrong"), which needs no
   ability to read the code.
5. **Modules.** Functions and libraries let small checked pieces compose into large ones.

Formalisation today has 1 (LLMs propose Lean statements), 2 (Lean type-checks them) and 5 (Mathlib),
but **not 3 and 4**. A formal statement cannot be "run", so its meaning can only be checked by reading
it, and the people who can read it are rarely the people who know what was meant. The obstacles
*ambiguity* (O1), *hidden context* (O2), *faithfulness has no oracle* (O5), *the checker is the wrong
person* (O6) and *no stopping depth* (O7) all sit in that gap.

**The central move: give formal statements a way to run, and show the run as a scene a person can
judge.** Under the hood a statement runs by producing **worlds**: small finite structures where it
comes out true or false (or, for some logics, where something does or does not follow). On the screen
each logic shows its worlds through a **view**: a scene drawn in pictures and described in the
speaker's own words, with one question the speaker can answer without knowing any logic.

## 3.2 What already exists, and what is new

| Part | Prior art |
|---|---|
| Running a formula by finding small worlds | Model finders: Alloy and the small-scope hypothesis (Jackson), Kodkod, Nitpick and Nunchaku; Alloy's Sterling visualiser draws instances |
| Running natural-language meaning with model builders | Blackburn and Bos, *Representation and Inference for Natural Language* (Boxer with Mace and Paradox) |
| English rules tested on scenarios | Kowalski's Logical English; L4 |
| Natural language to first-order logic with LLMs | FOLIO, LINC, Logic-LM |
| Asking about the input that best splits the candidates | Oracle-guided synthesis with distinguishing inputs (Jha, Gulwani, Seshia, Tiwari, 2010); active learning by halving; clarification questions in interactive semantic parsing |
| Interactive disambiguation of English into logic | nl2spec (Cosler et al., 2023), for temporal logic, by editing sub-formula translations |
| Ambiguity kept as choice points | Underspecified semantics: Minimal Recursion Semantics, hole semantics |
| An LLM proposes, the user judges concrete cases to fix intent | TiCoder (Lahiri et al., 2022), for code with tests: the analogy of 3.1, already used for code |
| Minimal scenarios, and why a fact is in a scenario | Aluminum (Nelson et al., 2013); Amalgam (Nelson et al., 2017), a direct precedent for Idea C's reasons |
| Every piece must earn its place | Vacuity detection and coverage in model checking (Beer, Ben-David, Eisner, Rodeh; Kupferman and Vardi; Chockler) |
| Logics as translations into first-order logic | Standard translation (van Benthem); circumscription (McCarthy); deontic logic as modal logic (von Wright, Kanger, Anderson) and dyadic deontic logic (Hansson); counterfactuals by closest worlds (Lewis); structural causal models (Pearl); degree semantics (Kennedy) |
| Test suites of inferences | FraCaS |
| Law as executable code | Catala |
| Checking by translating back | Round-trip autoformalisation; Attempto Controlled English |

Blackburn and Bos already ran natural-language meaning through model builders, and Logical English
already tests rules on scenarios. **What remains new is narrower and is the claim here: lay-judged
views across many logics, with an LLM as proposer and Lean as the target, at universal scope.**
Concretely:

1. **One engine, many views.** Every logic lands in one finite core so one solver runs all of them,
   and each logic has a view that turns its worlds into a scene with a question a lay person can
   answer (3.4 A). Readings from different logics become comparable by the speaker.
2. **The speaker is the oracle, for any sentence.** Model finders serve specification experts; nl2spec
   serves people who can read temporal logic. Here the judge needs only to understand the sentence.
3. **The sentence is the spine.** Formal pieces hang on the words they formalise; unformalised words and
   added pieces are visible; scenes are described in the speaker's words.
4. **Vacuity turned into explanation**, with minimal pairs, for non-experts.
5. **A trail whose stated reasons are checked** where they make checkable claims.

Section 4.8 of the design is the test of this claim, including whether people actually judge scenes
correctly.

## 3.3 The impossibilities, and what we trade to get round each

| Impossibility | What we give up | What we get | Why the trade fits the goal |
|---|---|---|---|
| **I1. No algorithm can decide whether a formalisation is faithful.** Meaning is not itself formal. | A proof of faithfulness. | An operational test: faithful **to this speaker** means agreeing with their verdicts on the scenes shown, where the scenes are chosen to split the live readings and to justify each piece. | Code lives by the same definition: correct means passing the tests its owner cares about. |
| **I2. First-order truth is undecidable; model finding is incomplete.** | Completeness of the search. | **Small worlds first**, with the bound always printed ("none with up to n of each kind"). Unbounded certainty from a Lean proof. Evidence and proof are never shown as one. | Most misreadings show in tiny worlds. |
| **I3. Vague words have no sharp edge.** | One sharp threshold. | An explicit free threshold; the degree view lines things up on a scale with the threshold marked; a **can't tell** answer is allowed. | The vagueness is formalised, not hidden. |
| **I4. Self-reference can have no consistent classical value.** | A classical value. | Classical reading: the machine shows the context has **no world**, and says plainly that every reading is then vacuously true, so the finding is the inconsistency. Three-valued reading (true, false, neither) alongside, where the sentence's value is tied to the value of its negation, `fn: "val"(L) = "val"(not L)`, and the only solution is "neither". | Inconsistency is a formal finding, not a refusal. |
| **I5. Infinite domains cannot be drawn.** | Worlds for all of mathematics. | **Labelled finite stand-ins** (numbers below N, finite orders, finite groups, finite topologies) as evidence. Any scene from a stand-in counts only if it **survives doubling N** (the same witnesses, embedded in the range up to 2N, give the same answer); one that only exists because the stand-in was cut off ("every number has a larger one" failing at the top, or "there is a largest number" holding) is marked an **artefact** and never counted. A reading with **no world up to n** (searched from size 1) is labelled "inconsistent, or needs an infinite domain" (whether a finite world exists is undecidable, and contradiction looks the same from here), and the proof stage tries both a refutation and a proof. | The statement still runs; certainty still comes from Lean. |
| **I6. Context is unbounded.** | Writing down all of it. | A fixed catalogue of the places context hides proposes candidates; one is **load-bearing** when dropping it changes a conclusion the room shows (a reading becomes possible or impossible, or two readings stop or start being told apart within the bound); its scene is kept with it. | Context becomes finite and relevant. |
| **I7. Ambiguities multiply** (n two-way choices give `fn: 2^n` readings). | Listing every reading up front. | Readings are built lazily from choice points; questions go one choice point at a time; verdicts are stored as constraints on whole readings and re-applied whenever any choice changes. Choice points that interact (scope with collective/distributive) are merged into one; a choice point with more than four options is split into a tree of smaller ones. | For independent choice points, questions grow with the number of options, not their product; interacting ones cost their product, and are flagged. No verdict is ever lost. |
| **I8. Most concepts have no definition anywhere.** | A library first. | **Opaque concepts**, declared, used, unfolded later. For maths, each concept is mapped to its Mathlib name as a checked step. | Formalisation starts now and deepens. |
| **I9. There is no natural stopping depth** (*no stopping depth*, O7): every concept can be unfolded further. | A universal depth. | The load-bearing test applied to unfolding: an unfolding is suggested only if it changes a conclusion the room shows (a split, a verdict's outcome, a proof). When none does, the room says "deep enough for these questions". New questions can make a deeper unfolding load-bearing later. | Depth is fixed by what the speaker needs to settle, not by the library. |

## 3.4 The ideas

### Idea A. One engine, many views
A world is a finite structure: a few things of each sort (kind), which properties and relations hold,
what each name refers to. The machine **grounds** the formula (writes it out for each concrete thing,
so "for all students" becomes "s1 and s2") and gives the result to a **SAT solver** (a program that
finds a true/false setting satisfying a large logical formula, or shows there is none). Within the
bound the answer is exact.

**One question underlies every logic: what follows?** Each reading R, whatever its logic, defines what
follows from it. Given facts F (a scene, complete or partial) and a conclusion C:

```fn
F "gives"_R C quad "iff" quad C "holds in every minimal world of" R "and" F
```

For a logic that minimises nothing (every route except default), "minimal" just means "every". From
this single relation come both kinds of question a speaker is asked:

- **Can this happen?** Is the scene F possible if the sentence is true, that is, does F with R not lead
  to a contradiction? For a complete scene this is exactly "is the sentence true here?".
- **Does it follow?** Given the scene F, does the sentence let you conclude C?

So **any two readings, from any two logics, are compared the same way**: a splitting scene is a pair
(F, C), or a scene F, on which they give different answers. "Birds fly" read as universal, as most, and
as a default can therefore be split by at most two questions. The prototype asks: "One bird, Tweety, is a
penguin and does not fly. Does the sentence count this?" (universal and most: no; default: yes). If the
answer is no, it asks about three birds, two of which fly (universal: no; most: yes). The known-facts
view splits most from default from the other side, and the room shows it among the scenes: "Tweety is
not a penguin; nothing else is known. Does it follow that Tweety flies?" (most: no; default: yes).

The structures behind some logics are not scenes a lay person can judge directly (ways things ought
to go, closer and further versions of what happened). Each route therefore has a **view**: how F and C
are drawn and how the question is worded. The view never changes the relation underneath, so scenes
are searched and verdicts stored against the same thing the speaker is asked.

| View | F is drawn as | The question, worded |
|---|---|---|
| Situation | One scene: things as dots, properties as rings, relations as arrows | Can this happen? (for a complete scene: is the sentence true here?) |
| Timeline | A scene laid along a time line | the same |
| Outcomes (deontic) | What happened so far, and one candidate outcome | Is this outcome **allowed**? Is it **required**? (allowed: true in some acceptable outcome; required: in every one. Must and may now differ, so neither is idle.) After a breach: is this candidate **owed now**? (true in every best outcome given the breach) |
| Branches | Two to four ways things could go, side by side | Given these possibilities, does it follow? |
| Tickets | Equally likely outcomes as a row of tickets | Given these outcomes, does it follow? (yes / no / can't tell) |
| Closest versions | What happened, and the closest versions where the "if" holds | Given these, does it follow? |
| Known facts | A few facts known, nothing else | Does it follow? (FraCaS-style) |
| Scale | Things lined up on a scale, threshold marked | Can this happen? (yes / no / can't tell) |
| Valuation | The sentence with a value: true, false or neither | Can the sentence have this value? |

**Conflicts between rules are the same relation.** Two rules conflict in a scene when no acceptable
outcome satisfies both: "Tenants may keep pets" with "No animals are allowed in the flats", in the
scene "a tenant with a cat lives in a flat", leaves the permission with no acceptable outcome, and the
room shows that scene as the conflict.

A default licenses a conclusion when it holds in every **minimal** world (one that assumes as few
exceptions as the facts allow). Results are reported per world size, and "follows at every size up to
n" is said only when it does.

Descriptions use a **role template** per predicate ("{0} paid {1} on {2}") that must contain the
sentence's own threaded words and one slot per argument, both checked mechanically. A predicate with
no word (an added one) uses its gloss and is marked **added**.

### Idea B. Ambiguity is data, and meaning is found by questions
Each ambiguity is a **choice point** on a span of the sentence (does "a book" take wide or narrow
scope; does "by the 1st" include the 1st). Its options are stacked on the span, one starred (D3).
For a choice point the machine finds a **splitting scene** (true with one option, false with the
other) and asks the speaker. With three or four options it picks the scene that best halves them:

```fn
w^* = "argmax"_(w in W) min(abs(R_w), abs(R) - abs(R_w))
```

where `fn: R` is the set of live options and `fn: R_w` those true in `fn: w`. This is computed, not
just defined: with at most four options per choice point, the machine asks the solver for a world
for each target split (each subset of options true, the rest false) and takes the most even one that
exists. When an even split exists each time, about `fn: ceil(log_2 abs(R))` questions settle a choice
point; in the worst case it takes `fn: abs(R) - 1`.

A verdict is about a whole reading, not one option, so it is stored as a constraint: "the reading must
give this scene this answer". Whenever any star changes, every option is re-checked against every
stored verdict, so an option faded under one assumption comes back if that assumption is overturned.
Options no scene splits within the bound are marked **same within the bound**, never merged.

### Idea C. Every piece must earn its place, shown as a minimal pair
For each piece (quantifier, predicate, connective) the machine makes a **mutant** with one of a fixed
set of operators: every to some, some to every, and to or, or to and, drop a negation, replace a
predicate by always-true. It finds a scene that tells the original from the mutant: the piece's
**reason**. It is shown as a **minimal pair**: the scene, and next to it the same scene with one fact
changed, where the answer flips. People compare two nearly identical pictures far more reliably than
they judge one (DAW keeps versions side by side on one object, 1.1 D3; that this works because comparison beats recall is our inference). The partner is re-checked against the context and the vocabulary's constraints
(a function must still give one value); if no single change works, a two-fact change is tried, and
otherwise the scene is shown alone. A piece with no reason within the bound is flagged **idle**. (The evaluation in
4.8 uses different error types, so it does not test these operators against themselves.)

### Idea D. The sentence is the spine
The sentence, in word order, is the axis, as DAW's time scale is (D1). Clauses are marks on it. Each
formal piece hangs on the span of words it formalises, by a thread; being hung is what makes a word
formalised (D2), with no separate flag. The scope tree (what sits inside what) is drawn above. Scope
often runs against word order; then threads **cross**, and the crossing is the information: in "Every
student read a book" with one book for all, the thread from "a book" crosses "every student". Status
is one **summary bar** for the claim (coverage, readings standing, evidence) and not paint on every
symbol (D4).

```fn
"coverage" = frac("words with a thread", "words not on the stop-list")
```

The stop-list is published and short (punctuation, and articles only where no reading uses them); a
word on it that has no thread is still shown, since "every", "a" and "by" carry the meaning in these
examples.

### Idea E. The trail: every step and why, and the reasons are checked
Formalisation is a **trail** of steps from the sentence as one opaque proposition (depth 0) to Lean:
context, concepts (each choice of sort and arity), choice points, routes, readings, unfoldings,
proofs, export. Each step is a lineage link with a reason (the one field DAW lacks for this job, per
1.2). Each reason is marked **checked** (backed by a world or proof) or **stated** (words only).

- **Stated reasons that make a checkable claim are checked.** "These two readings differ", "this
  assumption is needed", "this word needs no piece" are written as claims the machine tests; a stated
  reason that contradicts a checked fact is flagged.
- **Alternative vocabularies are kept as readings** joined by a **bridge** (a definition linking the two
  vocabularies, e.g. `fn: "read"_1(x) iff exists y. "read"(x, y)`), so a scene can split them. Choices of
  sort and arity get checked evidence this way.
- **The machine logs its own decisions** as checked steps: which cue words fired which routes, which
  bounds were used and grown, why a scene was picked as the best split (its split counts), which
  candidates the context catalogue proposed and which were load-bearing.
- **The last step is threaded too, with its reasons.** Every Lean line carries a comment with its
  words **and the ids of the trail steps that produced it** (the sort that became a `Sig` field, the
  finiteness step that made it `Fin n`, the context step that made it a hypothesis). Selecting a line
  lights its piece, its words and its steps.
- **The speaker can challenge.** "Why not mine?": the speaker types or edits an alternative formula (or
  picks a piece and changes it); the machine returns the splitting scene, or "same within the bound",
  and logs it as a checked step. The speaker is not limited to the questions the machine picks.
- **Proofs are replayable.** The proof stage records each tactic with Lean's goal before and after it
  and a plain-words gloss of what it did; each becomes a trail step, replayed in the Lean panel.

The default view of the room already shows the current state (D2). The trail is a side view, with a
slider to replay it; transitions morph, they do not cut (1.0 item 1: morphing kept as the way transitions happen; DESIGN.md §4).

### Idea F. Logics are routes; every route is considered every time
Each logic is a **route**: a record of what it adds, its idioms in the core language, its view, its
cue words, and the engine features it needs. For every sentence **every route is considered**: cue
words flag the likely ones mechanically, and the proposer must either fill a route or record a skip
with a reason, which the machine logs. Cue lists miss phrasings ("has to", "is entitled to"), so cues
rank routes; they do not decide them.

When no route fits, the proposer may **propose a new route record**; it must compile, come with its
view's question formula and pass the same scene checks, and stays marked **proposed** until a person
accepts it. "Every statement" therefore never depends on the catalogue being complete.

Most routes are pure data (translations into the core). Four need engine features, stated as such:
counting quantifiers (cardinality constraints), default (minimisation), three-valued (two values per
proposition), and best-split search. Deleting a route record never breaks another route (D12, tested);
the engine features are shared.

Readings from different routes are compared over the **union** of their vocabularies: a plain reading
inside a claim that also has a possible-worlds reading is read at the world `actual`; a scene shows
only the symbols of the readings in question and dims the rest.

### Idea G. Concepts carry across claims; verdicts are data
A concept (Student, Tenant, Group) is a shared object with its own definition and depth, carried by
the claims that use it (D10), so it cannot silently mean two things (*concepts drift*, O9). For maths
each concept maps to a Mathlib name, a checked step. Every verdict is a record (sentence, reading,
scene, answer, who) and the records export as a dataset of checked informal-to-formal pairs (*little
paired data*, O8). Verdicts by different people, and checker results, sit in separate **layers** (D8),
so two parties who read a contract clause differently see the exact scene they disagree on.

## 3.5 Ideas considered and rejected

| Idea | Why not as the core | What survives |
|---|---|---|
| One universal logic (higher-order logic with everything encoded) | Pushes *no single logic fits* (O4) into encodings nobody recognises. | Lean as export and proof target. |
| Back-translation alone | A fluent paraphrase hides scope and strictness errors, and uses the model to check the model. | Glosses; it is also a baseline the evaluation must beat. |
| Let the LLM pick the reading | A silent choice of meaning is the failure being removed. | A starred default (guide, don't gate, D9). |
| Controlled natural language as target | Covers only its grammar. | Fixed role templates for scenes. |
| Executable code as target | One reading, one algorithm; no "for all" over unbounded things. | Worlds are the "execution". |
| Crowdsourced ground truth | The crowd is not the speaker. | Verdict layers for named people. |
| A second computed layout (a "song view" of the formula) | DAW dropped exactly this: the default view must carry the state (D2). | The trail as an optional side view. |

## 3.6 Trade-offs judged

| Choice | Options | Judgement |
|---|---|---|
| Target | one language vs many routes | **Many routes, one engine, many views**, Lean as export. |
| Ambiguity | resolve early vs keep | **Keep** as choice points; resolve by questions; verdicts as constraints. |
| Truth | proof vs bounded search | **Both, marked apart.** |
| Depth | full definitions vs opaque concepts | **Opaque first**, unfold on demand. |
| Who decides | machine vs person | **Machine proposes and stars; the speaker judges scenes.** |
| Scene wording | LLM vs template | **Checked role templates** in the sentence's words. |
| Context | everything vs load-bearing | **Catalogue proposes; load-bearing kept.** |
| Status display | paint every symbol vs summary | **One summary bar** (D4). |

## 3.7 The concrete idea, in one sentence

**A formal statement you can run**: every claim becomes a room where the sentence is the spine and the
logic hangs on its words by threads; every logic is considered and the ones that fit are kept side by
side; and one engine runs each reading by producing small worlds that each logic shows as a scene in
the speaker's own words, so meaning is fixed by answering "does this count?" instead of by reading
logic, and every step from words to a Lean proof is recorded with its reason, checked where it can
be.

It changes the world for the reason running code did: it moves the bottleneck from the few people
who can read the formal object to everyone who understands the sentence. Section 4.8 tests that.
