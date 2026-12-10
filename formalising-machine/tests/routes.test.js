// Every route has a worked example, and the machine does not depend on any one route being present.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROUTES, rankRoutes } from '../core/routes.js';
import { runClaim, compileClaim } from '../core/claim.js';
import { print } from '../core/syntax.js';

const dir = (d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.json') && f !== 'index.json').map((f) => JSON.parse(fs.readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8')));

test('every route in the catalogue has at least one worked, tested example', () => {
  const used = new Set();
  for (const c of [...dir('examples'), ...dir('eval/claims')]) for (const r of c.readings || []) used.add(r.route || 'classical');
  const missing = ROUTES.filter((r) => !used.has(r.id) && r.built !== false).map((r) => r.id);
  assert.deepEqual(missing, [], 'routes with no example must be marked built: false');
});

test('no route record promises an engine that does not exist', () => {
  for (const r of ROUTES) assert.ok([null, 'cardinality', 'minimisation'].includes(r.engine), `${r.id}: engine ${r.engine}`);
});

// What a route record does: it gives a reading its default view, a name, and cue words for ranking.
// Deleting one must change nothing for claims that do not use it, and must be reported, not crash,
// for claims that do.
const ALL = [...dir('examples').map((c) => ['examples', c]), ...dir('eval/claims').map((c) => ['eval', c])];
const digest = (c) => JSON.stringify({ e: c.errors, r: c.readings.map((r) => [r.id, r.view, r.ast && print(r.ast)]) });

test('deleting any route: claims that do not use it compile and rank exactly as before; claims that do report it and still compile the rest', () => {
  const base = new Map(ALL.map(([, c]) => [c.id, digest(compileClaim(c))]));
  for (const gone of ROUTES.map((r) => r.id)) {
    const routes = ROUTES.filter((r) => r.id !== gone);
    for (const [, c] of ALL) {
      const uses = (c.readings || []).some((r) => (r.route || 'classical') === gone);
      const k = compileClaim(c, { routes });
      if (!uses) assert.equal(digest(k), base.get(c.id), `${c.id} changed when "${gone}" was deleted`);
      else {
        assert.ok(k.errors.some((e) => e.text.includes(`route "${gone}"`)), `${c.id}: deleting "${gone}" is not reported`);
        assert.ok(k.readings.filter((r) => (r.route || 'classical') !== gone).every((r) => r.ast || !base.get(c.id).includes(r.id)), `${c.id}: other readings broke`);
      }
      assert.equal(rankRoutes(c.text, routes).length, ROUTES.length - 1);
    }
  }
});

test('deleting a route leaves a full run of a claim that does not use it unchanged', () => {
  const claim = JSON.parse(fs.readFileSync(new URL('../examples/every-student.json', import.meta.url), 'utf8'));
  const strip = (r) => JSON.stringify({ readings: r.readings, question: r.question, choices: r.choices });
  const before = strip(runClaim(claim));
  for (const gone of ['counting', 'deontic', 'default']) assert.equal(strip(runClaim(claim, { routes: ROUTES.filter((x) => x.id !== gone) })), before);
});

test('every route runs end to end on at least one of its claims, with no errors', () => {
  const SLOW = new Set(['group-own-inverse', 's12']);
  for (const r of ROUTES) {
    const c = ALL.map(([, c]) => c).find((c) => !SLOW.has(c.id) && (c.readings || []).some((x) => (x.route || 'classical') === r.id)) || ALL.map(([, c]) => c).find((c) => (c.readings || []).some((x) => (x.route || 'classical') === r.id));
    const out = runClaim(c);
    assert.deepEqual(out.errors, [], `${r.id} on ${c.id}`);
    assert.ok(out.readings.some((x) => x.route === r.id));
  }
});
