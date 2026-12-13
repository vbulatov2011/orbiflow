// The commit hook (.githooks/commit-msg): a commit that changes the page, its tools or its tests says what it ran
// ("Checks:") and what it answers ("Answers:"). Tried here in a repository of its own, made for the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('../.githooks/commit-msg', import.meta.url));
// git's own variables are left out: with GIT_DIR set (in a hook, or by hand), `git init` and the staging below would go
// to that repository instead of this test's (on Sun 13 Dec 2026 another test's did, into ~/git/orbiflow)
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', env: ENV });

function repoWith(staged) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-hook-'));
  git(dir, 'init', '-q');
  for (const f of staged) {
    fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), 'x\n');
    git(dir, 'add', f);
  }
  return dir;
}
function hook(dir, message) {
  const file = path.join(dir, 'MSG');
  fs.writeFileSync(file, message);
  const r = spawnSync('sh', [HOOK, file], { cwd: dir, encoding: 'utf8', env: ENV });
  return { code: r.status, err: r.stderr || '' };
}
const done = (dir) => fs.rmSync(dir, { recursive: true, force: true });

test('the hook is in the repository, can be run, and package.json turns it on', () => {
  assert.ok(fs.statSync(HOOK).mode & 0o111, 'executable');
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.scripts.hooks, 'git config core.hooksPath .githooks');
  assert.match(pkg.scripts.prepare, /core\.hooksPath \.githooks/);
});

test('a change of the page with neither line is refused, and the refusal says what to write', () => {
  const dir = repoWith(['src/page.js']);
  try {
    const r = hook(dir, 'The Clocks: a shutter\n\nIt turns.\n');
    assert.equal(r.code, 1);
    assert.match(r.err, /no line beginning Checks: Answers:/);
    assert.match(r.err, /Checks: what was run/);
    assert.match(r.err, /Answers: the ask or the note it answers/);
    // one of the two is not enough, and an empty one is none
    assert.match(hook(dir, 'x\n\nChecks: unit 3 of 3\n').err, /no line beginning Answers:/);
    assert.match(hook(dir, 'x\n\nChecks:\nAnswers: his note of 15:13\n').err, /no line beginning Checks:/);
    // a line in a comment of the editor's does not count
    assert.equal(hook(dir, 'x\n\n# Checks: unit 3 of 3\n# Answers: none\n').code, 1);
  } finally { done(dir); }
});

test('a change of the telemetry collector is asked for the two lines too', () => {
  // the collector's source moved here on Sat 12 Dec 2026 (collector/); its changes reach every page's telemetry
  const dir = repoWith(['collector/src/worker.js']);
  try {
    assert.equal(hook(dir, 'The collector: a guard\n').code, 1);
    assert.equal(hook(dir, 'The collector: a guard\n\nChecks: collector 60 of 60\nAnswers: his ask of Sat 12 Dec 2026 (REQUESTS.md)\n').code, 0);
  } finally { done(dir); }
});

test('with both lines it passes; saying none in the open passes too', () => {
  const dir = repoWith(['tools/ratchet.mjs', 'test/ratchet.test.js']);
  try {
    assert.equal(hook(dir, 'The ratchet\n\nChecks: unit 5 of 5; his iPad not tried\nAnswers: his ask of Fri 11 Dec 2026 (REQUESTS.md)\n').code, 0);
    assert.equal(hook(dir, 'A comment\n\nChecks: none (a comment only)\nAnswers: none (my own tidying)\n').code, 0);
  } finally { done(dir); }
});

test('documents alone, a merge, a revert and the commit that stamps a build are let through', () => {
  const docs = repoWith(['README.md', 'REQUESTS.md', 'docs/index.html']);
  try { assert.equal(hook(docs, 'README: a line\n').code, 0); } finally { done(docs); }
  const dir = repoWith(['src/page.js']);
  try {
    assert.equal(hook(dir, 'Merge branch \'main\' of github.com:yaroslavvb/orbiflow\n').code, 0);
    assert.equal(hook(dir, 'Revert "The Clocks: a shutter"\n\nThis reverts commit 8c36efe.\n').code, 0);
    assert.equal(hook(dir, 'Stamp built Orbiflow release artifacts (161e072)\n').code, 0);
    assert.equal(hook(dir, '# a comment first\n\nStamp built Orbiflow release artifacts (161e072)\n').code, 0);
    assert.equal(hook(dir, 'Stamp something else\n').code, 1);
  } finally { done(dir); }
});
