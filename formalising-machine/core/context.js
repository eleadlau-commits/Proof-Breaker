// The context catalogue: the places context usually hides. Each slot has cue words; a slot whose cue
// fires is proposed as a candidate, and the machine then tests whether it is load-bearing.

export const SLOTS = [
  { id: 'domain', name: 'Domain of "every" and "all"', cues: [/\b(every|all|each|no|any|nobody|everyone)\b/], ask: 'Every … among which things?' },
  { id: 'existential-import', name: 'Existential import', cues: [/\b(every|all|each)\b/], ask: 'Does "every X" imply there are some X?' },
  { id: 'time', name: 'Time of utterance', cues: [/\b(now|today|tomorrow|yesterday|will|was|currently|soon)\b/], ask: 'When is the sentence said?' },
  { id: 'place', name: 'Place or jurisdiction', cues: [/\b(must|law|legal|allowed|tenant|rent|tax|here)\b/], ask: 'Where does it apply?' },
  { id: 'comparison-class', name: 'Comparison class', cues: [/\b(tall|short|big|small|large|cheap|expensive|rich|poor|old|young|fast|slow|heavy)\b/], ask: 'Compared with what?' },
  { id: 'bounds', name: 'Inclusive or exclusive bound', cues: [/\b(by|until|till|between|over|under|before|after|up to|more than|less than)\b/], ask: 'Is the boundary itself included?' },
  { id: 'units', name: 'Units', cues: [/\d/, /\b(degrees|metres|meters|kg|pounds|dollars|hours|minutes)\b/], ask: 'In which units?' },
  { id: 'perspective', name: 'Speaker and perspective', cues: [/\b(i|we|you|beautiful|tasty|rude|good|bad)\b/], ask: 'Whose view?' },
  { id: 'collective', name: 'Collective or distributive', cues: [/\b(the \w+s|together|they|all)\b/], ask: 'Together, or each on their own?' },
  { id: 'exceptions', name: 'Exceptions allowed', cues: [/^(?!.*\b(every|all|each)\b).*\b[a-z]+s\b/i], ask: 'Does one exception make it false?' },
  { id: 'prior', name: 'Prior over possibilities', cues: [/\b(probably|likely|chance|odds|%)\b/], ask: 'Which outcomes count as equally likely?' },
  { id: 'finiteness', name: 'Finiteness', cues: [/\b(most|few|many|%|percent|share|majority)\b/], ask: 'Is the population finite?' },
];

export function proposeSlots(text) {
  const t = text;
  return SLOTS.map((s) => ({ ...s, cued: s.cues.some((c) => c.test(s.id === 'exceptions' ? t : t.toLowerCase())) }));
}
