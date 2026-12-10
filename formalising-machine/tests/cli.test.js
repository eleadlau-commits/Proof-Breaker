// Every command of cli.js runs and does what its usage line says.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cli = (args, env = {}) => execFileSync('node', ['cli.js', ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } });
const ex = 'examples/every-student.json';

test('check: ok for a good claim, the problems and exit 1 for a bad one', () => {
  assert.equal(cli(['check', ex]).trim(), 'ok');
  const bad = path.join(os.tmpdir(), `ufm-bad-${process.pid}.json`);
  const c = JSON.parse(fs.readFileSync(path.join(root, ex), 'utf8'));
  c.readings[0].formula = 'forall x:Student. reads(x)';
  fs.writeFileSync(bad, JSON.stringify(c));
  const r = spawnSync('node', ['cli.js', 'check', bad], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /reads/);
});

test('run: the room as text, and as JSON with --json', () => {
  const text = cli(['run', ex]);
  assert.match(text, /Reading A/);
  assert.match(text, /Trail:/);
  const j = JSON.parse(cli(['run', ex, '--json']));
  assert.ok(j.readings.length >= 2 && j.question);
});

test('lean: the export to stdout and to a file, the same text', () => {
  const out = path.join(os.tmpdir(), `ufm-${process.pid}.lean`);
  const a = cli(['lean', ex]);
  cli(['lean', ex, out]);
  assert.equal(fs.readFileSync(out, 'utf8'), a);
  assert.match(a, /theorem w1_A/);
});

test('lean-all and lean-status: files, manifest with hashes, and the combined status', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufm-lean-'));
  cli(['lean-all', dir], { UFM_ONLY: 'every-student,s01' });
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  assert.deepEqual(Object.keys(m).sort(), ['EvalS01', 'EveryStudent']);
  assert.match(m.EveryStudent.sha256, /^[0-9a-f]{64}$/);
  fs.writeFileSync(path.join(dir, 'results.txt'), 'EveryStudent ok\nEvalS01 fail\n');
  const nonce = 'a1'.repeat(16);
  const { qualifiedTheorems } = await import('../core/leanstatus.js');
  const ax = qualifiedTheorems(fs.readFileSync(path.join(dir, 'EveryStudent.lean'), 'utf8')).map((n) => `UFM-AX 0 [] ${n}`);
  assert.ok(ax.length > 3);
  fs.writeFileSync(path.join(dir, 'EveryStudent.nonce'), nonce);
  fs.writeFileSync(path.join(dir, 'EveryStudent.check.txt'), [`UFM-AXIOM-REPORT ${nonce}`, ...ax, `UFM-AXIOM-END ${nonce} ${ax.length}`].join('\n'));
  const s = JSON.parse(cli(['lean-status', dir, path.join(dir, 'results.txt')], { LEAN_TOOLCHAIN: 'test', GITHUB_SHA: 'abc', GITHUB_RUN_ID: '1' }));
  assert.equal(s.files.EveryStudent.ok, true);
  assert.equal(s.files.EvalS01.ok, false);
  assert.equal(s.files.EvalS01.rejected, undefined, 'a file Lean failed is reported as failed, not as screened');
  assert.equal(s.toolchain, 'test');
});

test('usage: no command prints the usage and exits 0; an unknown command exits 1', () => {
  assert.match(cli([]), /usage/);
  assert.equal(spawnSync('node', ['cli.js', 'bench'], { cwd: root }).status, 1);
});

test('lean-all: a claim with proofs gets <Name>Proofs.lean, tied in the manifest to its export\'s hash', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ufm-leanp-'));
  cli(['lean-all', dir], { UFM_ONLY: 'group-own-inverse' });
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  assert.deepEqual(Object.keys(m).sort(), ['GroupOwnInverse', 'GroupOwnInverseProofs']);
  assert.equal(m.GroupOwnInverseProofs.proofsFor, 'GroupOwnInverse');
  assert.equal(m.GroupOwnInverseProofs.exportSha, m.GroupOwnInverse.sha256);
  assert.match(fs.readFileSync(path.join(dir, 'GroupOwnInverseProofs.lean'), 'utf8'), /^import GroupOwnInverse\n/);
});
