// Routes: one record per logic. A route is data: what it is for, which cue words rank it, how its idioms
// are written in the core language, and which view shows its scenes by default. A route does not
// translate anything: the proposer writes each reading in the core language, guided by the idioms.
// Every route is considered for every sentence; cues only rank them. Deleting a record changes nothing
// for claims that do not use it, and is reported for claims that do (tests/routes.test.js).

export const VIEWS = {
  situation: { name: 'Situation', ask: 'Can this happen, if the sentence is true?', complete: 'Is the sentence true here?', answers: ['Counts', "Doesn't count", "Can't tell"] },
  timeline: { name: 'Timeline', ask: 'Can this happen, if the sentence is true?', complete: 'Is the sentence true here?', answers: ['Counts', "Doesn't count", "Can't tell"] },
  outcomes: { name: 'Outcomes', ask: 'Is this outcome allowed? Is it required?', complete: 'Was the rule kept here?', answers: ['Allowed', 'Required', 'Not allowed', "Can't tell"] },
  branches: { name: 'Branches', ask: 'Given these possibilities, does it follow?', complete: 'Given these possibilities, is the sentence right?', answers: ['Counts', "Doesn't count", "Can't tell"] },
  tickets: { name: 'Tickets', ask: 'Given these equally likely outcomes, does it follow?', complete: 'Given these outcomes, is the sentence right?', answers: ['Counts', "Doesn't count", "Can't tell"] },
  closest: { name: 'Closest versions', ask: 'In these closest versions, does it follow?', complete: 'Given these, is the sentence right?', answers: ['Counts', "Doesn't count", "Can't tell"] },
  facts: { name: 'Known facts', ask: 'Knowing only this, does it follow?', complete: 'Knowing only this, does it follow?', answers: ['Follows', "Doesn't follow", "Can't tell"] },
  scale: { name: 'Scale', ask: 'Can this happen, if the sentence is true?', complete: 'Is the sentence true here?', answers: ['Counts', "Doesn't count", "Can't tell"] },
  valuation: { name: 'Valuation', ask: 'Can the sentence have this value?', complete: 'Can the sentence have this value?', answers: ['Yes', 'No', "Can't tell"] },
};

const R = (id, name, view, cues, idiom, about, extra = {}) => ({ id, name, view, cues, idiom, about, engine: null, ...extra });

export const ROUTES = [
  R('classical', 'Plain', 'situation', [/./], 'as written',
    'Plain first-order logic: every, some, and, or, not, if.'),
  R('counting', 'Counting', 'situation', [/\b(most|few|many|several|at least|at most|exactly|majority|half|\d+ ?%|percent)\b/],
    'most x:S [r]. b · atleast N x:S. b · share Q x:S. b',
    'Counting quantifiers: most, at least N, a share Q.', { engine: 'cardinality' }),
  R('temporal', 'Time', 'timeline', [/\b(by|until|before|after|always|never|when|while|each (day|week|month|year)|every (day|week|month|year)|will|was|had|yesterday|tomorrow)\b/, /\b\w+ed\b/],
    'an ordered sort Time (or Month and Day); < is earlier',
    'Things that happen at times: deadlines, tense, "always", "until".'),
  R('modal', 'Possibility', 'branches', [/\b(can|could|possible|possibly|might|necessarily|must be)\b/],
    'a sort World, acc(w, v), a constant actual',
    'What could be, or must be, the case.'),
  R('deontic', 'Obligation', 'outcomes', [/\b(must|shall|may|has to|have to|required|allowed|permitted|forbidden|entitled|ought|should|prohibited|no \w+ (is|are) allowed)\b/],
    'a sort of possible outcomes (role "outcomes") with allowed(o): must p: p in every allowed outcome, may p: in some; or a preference better(u, v) (rank "better"): must p: every p-outcome is preferred to every outcome without p',
    'Rules: what is required, allowed or forbidden.'),
  R('deontic-dyadic', 'Obligation after a breach', 'outcomes', [/\b(late|breach|fail(s|ed)? to|otherwise|penalty|fee)\b/],
    'ought B given A: among the A-outcomes, the B-outcomes are preferred (better(u, v))',
    'What is owed once a rule has already been broken.'),
  R('default', 'Default', 'facts', [/^(?!.*\b(every|all|each|some|no|most)\b)\s*[a-z]+s\b\s+[a-z]+/i, /\b(normally|typically|usually|generally|tend to)\b/],
    'forall x:S. ~ab(x) -> p(x), with abnormality minimised',
    'Generics and defaults: true unless there is a reason for an exception.', { engine: 'minimisation' }),
  R('degree', 'Degree', 'scale', [/\b(tall|short|big|small|large|cheap|expensive|rich|poor|old|young|hot|cold|fast|slow|heavy|light|long|many|few)\b/],
    'a measure into an ordered sort Degree; a free threshold per comparison class',
    'Vague words with a threshold that depends on context.'),
  R('probability', 'Probability', 'tickets', [/\b(probably|likely|unlikely|chance|odds|\d+ ?% (sure|likely|chance)|perhaps|maybe)\b/],
    'share Q w:World [r]. b over equally likely possibilities (the number of tickets is fixed by the prior)',
    'How likely something is, as a share of equally likely outcomes.', { engine: 'cardinality' }),
  R('counterfactual', 'Counterfactual', 'closest', [/\bif\b.*\b(had|were)\b.*\bwould\b/, /\bwould have\b/],
    'a sort of versions of events (role "versions", rank "closer") with a constant actual closest; every closest A-version is a B-version',
    'What would have happened if things had been different.'),
  R('causal', 'Cause (single case)', 'closest', [/\b(because|caused|causes|led to|made|due to|so that)\b/],
    'but-for: A and B at actual, and the closest worlds without A lack B',
    'One thing causing another, in one case.'),
  R('causal-population', 'Cause (population)', 'tickets', [/\b(causes|increases the risk|raises|lowers|reduces)\b/],
    'raises x:S [A(x)]. B(x): B is more frequent among the A than among the rest, others held fixed (a context item)',
    'A general cause across a population: smoking causes cancer.', { engine: 'cardinality' }),
  R('epistemic', 'Knowledge and belief', 'branches', [/\b(knows?|knew|believes?|thinks?|thought|has heard|is sure|doubts?)\b/],
    'per agent, k(a, w, v): the worlds a cannot rule out; knowing p also needs p at actual',
    'What someone knows or believes.'),
  R('taste', 'Taste and value', 'situation', [/\b(beautiful|ugly|tasty|delicious|rude|fun|boring|good|bad|nice|awful|great)\b/],
    'an extra argument for the judge (speaker by default); a "most people" reading as another option',
    'Judgements that depend on who is judging.'),
  R('plural', 'Plural', 'situation', [/\b(together|lifted|carried|met|gathered|surrounded|each other|the \w+s\b)/],
    'collective: a sort Group with member(x, g); distributive: each member',
    'Groups acting together or each on their own.'),
  R('indexical', 'Context words', 'situation', [/\b(i|you|we|here|now|today|tomorrow|yesterday|this|that)\b/],
    'constants speaker, addressee, now, here',
    'Words whose meaning depends on who says them, where and when.'),
  R('imperative', 'Command', 'outcomes', [/^\s*(please\s+)?(close|open|do|don't|take|give|go|come|stop|start|make|put|send|call|be|let)\b/i],
    'what it obliges the addressee to do, with the speaker as the source',
    'Commands and requests.'),
  R('question', 'Question', 'situation', [/\?\s*$/],
    'its possible answers as the options of one choice point',
    'A question, formalised as its set of possible answers.'),
  R('performative', 'Performative', 'outcomes', [/\b(i (hereby|promise|declare|swear|bet|name|resign|apologise|apologize))\b/],
    'the commitment it creates, with its conditions as context',
    'Sentences that do something by being said: promises, declarations.'),
  R('metaphor', 'Metaphor', 'situation', [/\bis (an?|the) \w+\b/],
    'literal and mapped readings as options, the mapping made explicit',
    'Figurative language: the literal and the mapped meaning, side by side.'),
  R('self-reference', 'Self-reference', 'valuation', [/\bthis (sentence|statement|claim)\b/],
    'a proposition tied to its content by context, in classical two-valued logic: a liar sentence then has no consistent valuation, and the room shows that (a three-valued option is not built)',
    'Sentences about themselves, such as the liar.'),
  R('maths', 'Maths (finite stand-ins)', 'situation', [/\b(number|numbers|prime|even|odd|group|set|function|continuous|rational|integer|real|order|element|abelian|sum|product|divides)\b/],
    'labelled finite stand-ins: numbers below N, finite orders, finite groups; a reading’s "never true" or "never false" up to the bound is re-checked above the bound (each sort one size up, then all sorts at double and four times), and an artefact is shown as the reading’s scene; splits, idle pieces and hypotheses are not re-checked',
    'Mathematics, run on small finite cases; proofs written in Lean are checked in CI.'),
];

export const routeById = (id, routes = ROUTES) => routes.find((r) => r.id === id);

// Rank every route for a sentence: cue matches first. Every route is returned; none is dropped.
export function rankRoutes(text, routes = ROUTES) {
  const t = text.toLowerCase();
  return routes.map((r) => {
    const hits = r.cues.filter((c) => c.test(r.id === 'default' ? text : t)).length;
    return { id: r.id, name: r.name, cued: r.id === 'classical' || hits > 0, hits };
  }).sort((a, b) => Number(b.cued) - Number(a.cued) || b.hits - a.hits);
}
