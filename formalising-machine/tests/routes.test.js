// Every route has a worked example, and the machine does not depend on any one route being present.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROUTES, rankRoutes } from '../core/routes.js';
import { runClaim } from '../core/claim.js';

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

test('deleting a route leaves the rest of the machine working', () => {
  for (const gone of ROUTES.map((r) => r.id).filter((id) => id !== 'classical')) {
    const routes = ROUTES.filter((r) => r.id !== gone);
    assert.equal(rankRoutes('Every student read a book.', routes).length, ROUTES.length - 1);
  }
  const claim = JSON.parse(fs.readFileSync(new URL('../examples/every-student.json', import.meta.url), 'utf8'));
  const r = runClaim(claim, { routes: ROUTES.filter((x) => x.id !== 'counting') });
  assert.deepEqual(r.errors, []);
  assert.ok(r.question);
});
