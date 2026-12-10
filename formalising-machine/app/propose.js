// The proposer: an LLM fills the claim format for a new sentence, with the compiler as its tool, and
// repairs its output until it compiles, as with code. Available only where the page can ask Claude
// (the published artifact); elsewhere the examples and pasted claims still work.

let samplePromise = null;
function getSample() {
  if (!samplePromise) samplePromise = (async () => {
    if (!window.claude || typeof window.claude.use !== 'function') return null;
    try { return await window.claude.use('sample'); } catch { return null; }
  })();
  return samplePromise;
}

export async function proposerAvailable() { return !!(await getSample()); }

export async function proposeClaim(text, { check, onStatus = () => {} }) {
  const sample = await getSample();
  if (!sample) throw new Error('the proposer is not available here');
  const contract = await (await fetch('../prompts/formalise.md')).text();
  const instructions = `${contract}\n\n---\nFormalise this sentence. Answer with the claim as one JSON object and nothing else.\n\nSentence: ${text}`;
  let last = null;
  const tools = [{
    name: 'check_claim',
    description: 'Compile a ufm/1 claim: checks the vocabulary, every formula, every role template. Returns the list of problems (empty when it compiles).',
    inputSchema: { type: 'object', properties: { claim: { type: 'object' } }, required: ['claim'] },
    execute: async ({ claim }) => {
      onStatus('Compiling the proposal…');
      const res = await check(claim);
      last = claim;
      return { problems: res.errors.map((e) => `${e.where}: ${e.text}`) };
    },
  }];
  const res = await sample(instructions, { tools, modelTier: 'complex', cache: false, onText: () => onStatus('The proposer is writing…') });
  const m = /\{[\s\S]*\}/.exec(res.text || '');
  const claim = m ? JSON.parse(m[0]) : last;
  if (!claim) throw new Error('no claim came back');
  claim.format = 'ufm/1';
  claim.id ||= text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || `claim-${Date.now()}`;
  claim.text ||= text;
  claim.trail = [...(claim.trail || [])].map((s) => ({ ...s, by: s.by || 'proposer' }));
  const final = await check(claim);
  if (final.errors.length) onStatus(`Opened with ${final.errors.length} compile problem(s) left; they are listed in Checks.`);
  return claim;
}
