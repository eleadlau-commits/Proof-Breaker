// Every example end to end: it compiles, every checkable reason in its trail checks, and the
// example-specific findings the design promises (docs/4-design.md, 4.9) hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runClaim } from '../core/claim.js';
import { exportLean } from '../core/lean.js';
import { compileClaim } from '../core/claim.js';

const dir = new URL('../examples/', import.meta.url);
const index = JSON.parse(fs.readFileSync(new URL('index.json', dir)));
const load = (f) => JSON.parse(fs.readFileSync(new URL(f, dir)));
const reports = {};

for (const f of index.files) {
  test(`${f}: compiles, every stated claim checks, Lean export runs`, () => {
    const claim = load(f);
    const r = runClaim(claim);
    reports[claim.id] = r;
    assert.deepEqual(r.errors, [], 'compile errors');
    for (const s of r.trail) for (const c of s.checks || []) assert.equal(c.ok, true, `${s.id}: ${JSON.stringify(c.claim)} — ${c.why}`);
    // A reading kept as a known misreading may lose words: its gaps show exactly what it drops.
    const mis = new Set((claim.readings || []).filter((x) => x.misreading).map((x) => x.id));
    for (const ro of r.readings) if (!mis.has(ro.id)) assert.ok(ro.coverage.value >= 0.99, `${ro.id} leaves words without a thread: ${ro.coverage.gaps}`);
    const lean = exportLean(claim, r, compileClaim(claim));
    assert.match(lean, /theorem/);
  });
}

test('every file in examples/ is listed in the index', () => {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json').sort();
  assert.deepEqual([...index.files].sort(), files);
});

test('rent clause: "by" and "still owed" are each split, and "still owed" strengthens the rule', () => {
  const r = reports['tenants-rent'] || runClaim(load('tenants-rent.json'));
  const by = r.choices.find((c) => c.id === 'by'), breach = r.choices.find((c) => c.id === 'breach');
  assert.ok(by.best && breach.best);
  assert.equal(by.best.scene.answers.A, !by.best.scene.answers.B);
  assert.notEqual(breach.best.scene.answers.A, breach.best.scene.answers.C);
  assert.ok(r.readings.every((x) => !x.holds.none && !x.fails.none));
});

test('pets and animals: the permission reading conflicts (certified), only through the bridge; the possibility reading does not', () => {
  const r = reports['pets-animals'] || runClaim(load('pets-animals.json'));
  const P = r.readings.find((x) => x.id === 'P'), Q = r.readings.find((x) => x.id === 'Q');
  assert.equal(P.holds.none, true);
  assert.equal(P.holds.certified, true);
  assert.equal(Q.holds.none, undefined);
  const b1 = r.context.find((x) => x.id === 'b1');
  assert.equal(b1.loadBearing, true);
  // The smallest collision where the permission is exercised: an allowed outcome with a pet kept.
  const c = P.conflict.collisions.find((x) => x.part === 'r2');
  const w = c.scene.world;
  assert.deepEqual(w.sizes, { Outcome: 1, Tenant: 1, Creature: 1 });
  assert.deepEqual(w.preds.allowed, ['0']);
  assert.deepEqual(w.preds.pet, ['0']);
  assert.deepEqual(w.preds.keeps, ['0,0,0']);
});
