# 2. The obstacles

The goal: a helper that formalises **any** statement (mathematics, science, law, a recipe, an
opinion) into something a machine can check, the way an LLM turns any request into code.

Below are the obstacles that stand between a statement and a trustworthy formal version. Each is
stated as the question a sceptic asks ("but how would the machine know …"), because those are the
questions the machine must make unnecessary, not answer.

| # | Obstacle | The sceptic's question | Example |
|---|---|---|---|
| O1 | **Ambiguity.** One sentence has several readings (scope, reference, word sense, plurality). | Which reading did the speaker mean? | "Every student read a book": one book for all, or a book each? |
| O2 | **Hidden context.** Statements lean on unstated domains, defaults and background facts. | How would it know what is assumed? | "The function is continuous" (on what? which topology?). "You must be 18" (in which country, at which date?). |
| O3 | **Missing vocabulary.** The concepts have no formal definition anywhere. | How would it define "recession", "fair", "ripe"? | Mathlib has groups; no library has "a good friend". |
| O4 | **No single logic fits.** Time, possibility, obligation, probability, degree, defaults, causation, counterfactuals each need their own machinery. | Which logic is the right one? | "Usually birds fly", "If I had left earlier I would have caught it", "Tenants must pay by the 1st". |
| O5 | **Faithfulness has no oracle.** A formal statement that type-checks may still mean something else. Recent work on Lean autoformalisation names exactly this gap between compiling and meaning. | How would anyone know the formal version says what the words say? | `forall x, P x -> Q x` compiles whether the sentence meant all, most or some. |
| O6 | **The checker is the wrong person.** The person who knows what the sentence means usually cannot read the formal language, and the person who can read it does not know what was meant. | Who can review it? | A tenant can judge a lease clause; few can read its deontic-logic encoding. |
| O7 | **No natural stopping depth.** Every concept can be unfolded further (a "book" into pages into …). | How deep is deep enough? | Formalising "a book" as an opaque type vs as a sequence of pages. |
| O8 | **Little paired data outside maths.** Informal-to-formal pairs exist mainly for competition maths. | What would it learn from? | No corpus pairs everyday claims with formal versions. |
| O9 | **Concepts drift between statements.** The same word is formalised differently each time, so formal versions do not connect. | How does the "student" in one statement relate to the "student" in the next? | Two claims about "employees" that cannot be combined. |
| O10 | **Statements that seem to resist.** Vague, evaluative, metaphorical, self-referential or performative sentences. | How do you formalise "this painting is beautiful" or "this sentence is false"? | Vagueness ("tall"), taste, metaphor ("time is a thief"), paradox. |

## 2.1 What these have in common

O1, O2, O5, O6 and O7 are the same obstacle seen from four sides: **meaning lives in the person, and
the formal object gives them no way to see whether it matches.** O3, O4, O9 and O10 are the second
obstacle: **the target is assumed to be one fixed language with one fixed library.** O8 is the
consequence of both: nothing produces checked pairs, so nothing can be learnt.

The dissolutions in `3-dissolutions.md` attack those two roots, not the ten symptoms.
