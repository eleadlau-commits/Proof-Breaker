// The proof chip: the exact sentences the app shows about a proposer's proof (core/proofchip.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sha256 } from '../core/leanstatus.js';
import { leanLookups, proofChip, proofChipShort } from '../core/proofchip.js';
import { exportProofs, exportLean, readingsWithGoal } from '../core/lean.js';
import { compileClaim, runClaim, contextImpossible } from '../core/claim.js';

const load = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
// CI's record for one claim: its export (any text stands in for it here) and its proofs file.
async function statusFor(claim, name, exportText, proofsEntry) {
  return { toolchain: 't', commit: 'c', run: '1', files: {
    [name]: { sha256: await sha256(exportText), ok: true },
    [`${name}Proofs`]: { sha256: await sha256(exportProofs(claim, name)), ok: true, proofsFor: name, exportSha: await sha256(exportText), ...proofsEntry } } };
}

test('a proof bound by the checker to goal_R is shown as proving the reading, from the proofs file\'s entry', async () => {
  const claim = load('examples/group-own-inverse.json');
  const status = await statusFor(claim, 'GroupOwnInverse', 'EXPORT', { proves: [{ reading: 'Sq', theorem: 'Claim_GroupOwnInverse.Sq_holds' }] });
  const { leanHit, proofsHit, proofsText } = await leanLookups(status, claim, 'EXPORT');
  assert.equal(leanHit.name, 'GroupOwnInverse');
  assert.equal(proofsHit.name, 'GroupOwnInverseProofs', 'the chip reads the proofs file\'s entry, not the export\'s');
  assert.match(proofsText, /^import GroupOwnInverse\n/);
  const note = proofChip({ proof: claim.proofs[0], proofsHit, compiled: compileClaim(claim) });
  assert.equal(note, "proof checked by Lean's kernel: Claim_GroupOwnInverse.Sq_holds has type goal_Sq, so reading Sq holds in every world that meets the context");
  assert.equal(proofChipShort(note), 'Lean proof of this reading');
  // The export's entry carries no "proves": read by mistake, the chip would say "another statement".
  assert.equal(proofChipShort(proofChip({ proof: claim.proofs[0], proofsHit: leanHit, compiled: compileClaim(claim) })), 'Lean proof, of another statement');
  // Not matched at all (another export text): not yet checked.
  const other = await leanLookups(status, claim, 'EXPORT, edited');
  assert.equal(proofChipShort(proofChip({ proof: claim.proofs[0], proofsHit: other.proofsHit, compiled: compileClaim(claim) })), 'proof not yet checked by Lean');
});

test('the chip never quotes the proposer\'s title as the checked statement', async () => {
  const claim = load('examples/group-own-inverse.json');
  claim.proofs[0].title = 'Reading Sq holds for every model';
  const status = await statusFor(claim, 'GroupOwnInverse', 'EXPORT', { proves: [] });
  const { proofsHit } = await leanLookups(status, claim, 'EXPORT');
  const note = proofChip({ proof: claim.proofs[0], proofsHit, compiled: compileClaim(claim) });
  assert.doesNotMatch(note, /every model/);
  assert.match(note, /only for its own statement: no theorem in it has type goal_Sq/);
});

test('round 8: a reading with exceptions has no goal_R, so no proof can be shown as proving it', async () => {
  const claim = load('tests/fixtures/default-proof.json');
  const compiled = compileClaim(claim);
  assert.deepEqual(readingsWithGoal(compiled), ['All', 'Most']);
  const text = exportLean(claim, runClaim(claim, { pieces: false }), compiled);
  assert.doesNotMatch(text, /goal_Normally/);
  assert.match(text, /-- No goal for reading Normally: it has exceptions/);
  // Even a status entry claiming a binding is not believed for a reading with no goal.
  const status = await statusFor(claim, 'BirdsFlyProof', 'EXPORT', { proves: [{ reading: 'Normally', theorem: 'Claim_BirdsFlyProof.Normally_holds' }] });
  const { proofsHit } = await leanLookups(status, claim, 'EXPORT');
  const note = proofChip({ proof: claim.proofs[0], proofsHit, compiled });
  assert.match(note, /only for its own statement: reading Normally has exceptions, and the export states no goal for it yet/);
  assert.doesNotMatch(note, /holds in every world/);
});

test('round 8: with an impossible context, a proof of goal_R is shown as vacuous', async () => {
  const claim = load('tests/fixtures/badctx-proof.json');
  const status = await statusFor(claim, 'BadctxProof', 'EXPORT', { proves: [{ reading: 'B', theorem: 'Claim_BadctxProof.B_holds' }] });
  const { proofsHit } = await leanLookups(status, claim, 'EXPORT');
  const r = runClaim(claim, { pieces: false });
  assert.ok(contextImpossible(r));
  const note = proofChip({ proof: claim.proofs[0], proofsHit, compiled: compileClaim(claim), contextImpossible: contextImpossible(r) });
  assert.match(note, /but no world meets the context at any size the room searched, so as far as was searched this holds for nothing and says nothing about reading B/);
  assert.doesNotMatch(note, /holds in every world/);
  assert.equal(proofChipShort(note), 'Lean proof, vacuous (impossible context)');
});

test('the app builds every proof sentence through core/proofchip.js, from the proofs file\'s entry', () => {
  const app = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');
  assert.ok(!/proof checked|proof written|statement the proof/i.test(app), 'no proof wording of its own');
  assert.match(app, /proofsHit: S\.proofsHit/);
  assert.match(app, /proofChipShort\(proofFull\)/);
  assert.match(app, /contextImpossible: contextImpossible\(S\.report\)/);
});

test('round 9: a context with a world below the floor or above the bound is not called impossible', () => {
  const load2 = (f) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url), 'utf8'));
  const big = runClaim(load2('ctxbig'), { pieces: false });
  assert.deepEqual(big.contextStatus.above, { D: 3 });
  assert.equal(contextImpossible(big), false);
  assert.match(big.trail.find((t) => t.kind === 'context').title, /^The context has no world up to 2 D, but one with 3 D, above the bound$/);
  assert.match(big.question.why, /Raise the bound/);
  assert.doesNotMatch(big.question.why, /every scene would break/);
  const low = runClaim(load2('ctxlow'), { pieces: false });
  assert.deepEqual(low.contextStatus.below, { D: 1 });
  assert.equal(contextImpossible(low), false);
  assert.match(low.trail.find((t) => t.kind === 'context').title, /but one with 1 D, below the claim's smallest sizes$/);
  assert.match(low.question.why, /Widen the sizes/);
  const bad = runClaim(load2('badctx'), { pieces: false });
  assert.equal(contextImpossible(bad), true);
  assert.match(bad.trail.find((t) => t.kind === 'context').title, /nor at the larger sizes re-checked/);
});
