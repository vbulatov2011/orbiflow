// The push hook (.githooks/pre-push): a reminder that work gets its entry in the Orbiflow Hub once it is live
// (AGENTS.md, "The Orbiflow Hub"). It prints one line and never stops a push. Tried here in repositories of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('../.githooks/pre-push', import.meta.url));
const ZERO = '0'.repeat(40);
// git's own variables are left out: with GIT_DIR set (in a hook, or by hand), `git init` and the commits below would go
// to that repository instead of this test's (on Sun 13 Dec 2026 another test's did, into ~/git/orbiflow)
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', env: ENV });

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-push-'));
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.email', 'test@example.invalid');
  git(dir, 'config', 'user.name', 'test');
  git(dir, 'config', 'commit.gpgsign', 'false');
  return dir;
}
function commit(dir, file) {
  fs.mkdirSync(path.join(dir, path.dirname(file)), { recursive: true });
  fs.appendFileSync(path.join(dir, file), 'x\n');
  git(dir, 'add', file);
  git(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', `change ${file}`);
  return git(dir, 'rev-parse', 'HEAD').stdout.trim();
}
function push(dir, lines) {
  const r = spawnSync('sh', [HOOK, 'origin', 'git@example.invalid:x.git'], { cwd: dir, input: lines, encoding: 'utf8', env: ENV });
  return { code: r.status, err: r.stderr || '' };
}
const done = (dir) => fs.rmSync(dir, { recursive: true, force: true });
const REMINDER = /Orbiflow Hub: once this is live, give the work its entry: ~\/git0\/flush-util\/hub_entry add orbiflow/;

test('the hook is in the repository and can be run', () => {
  assert.ok(fs.statSync(HOOK).mode & 0o111, 'executable');
});

test('a push of work prints the reminder once and lets the push go', () => {
  const dir = repo();
  try {
    const a = commit(dir, 'README.md');
    const b = commit(dir, 'src/page.js');
    const c = commit(dir, 'collector/src/worker.js');
    const r = push(dir, `refs/heads/main ${c} refs/heads/main ${a}\nrefs/heads/x ${b} refs/heads/x ${a}\n`);
    assert.equal(r.code, 0);
    assert.match(r.err, REMINDER);
    assert.equal(r.err.trim().split('\n').length, 1, 'one line, however many refs');
  } finally { done(dir); }
});

test('a new branch counts what no remote holds yet', () => {
  const dir = repo();
  try {
    const a = commit(dir, 'tools/ratchet.mjs');
    const r = push(dir, `refs/heads/new ${a} refs/heads/new ${ZERO}\n`);
    assert.equal(r.code, 0);
    assert.match(r.err, REMINDER);
  } finally { done(dir); }
});

test('silent for the daily record alone, for a deleted branch and for nothing pushed', () => {
  const dir = repo();
  try {
    const a = commit(dir, 'README.md');
    const b = commit(dir, 'docs/making-of/prompts.json');
    const c = commit(dir, 'docs/making-of/index.html');
    assert.deepEqual(push(dir, `refs/heads/main ${c} refs/heads/main ${a}\n`), { code: 0, err: '' });
    assert.deepEqual(push(dir, `(delete) ${ZERO} refs/heads/old ${b}\n`), { code: 0, err: '' });
    assert.deepEqual(push(dir, ''), { code: 0, err: '' });
  } finally { done(dir); }
});

test('when the remote side is unknown here it reminds rather than stays silent, and never fails', () => {
  const dir = repo();
  try {
    const a = commit(dir, 'docs/making-of/prompts.md');
    const r = push(dir, `refs/heads/main ${a} refs/heads/main ${'f'.repeat(40)}\n`);
    assert.equal(r.code, 0);
    assert.match(r.err, REMINDER);
    assert.equal(push(dir, 'garbage\n\n  \n').code, 0);
  } finally { done(dir); }
});
