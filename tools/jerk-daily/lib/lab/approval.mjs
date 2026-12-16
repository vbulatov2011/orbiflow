// The approved commit (DESIGN-v3 §8): the device code that may run against his devices is the commit he approved
// (labApproved in the private file), and nothing else. One list of what counts as device code (DEVICE_PATHSPEC), read
// by every device run before anything starts: lib/night.mjs (a night round, an on-demand run), lib/lab/devices.mjs
// (runLab checks it again itself, so a caller that skips lib/night.mjs still meets it), the page's "main has moved on"
// line, and run.mjs --approve-lab. Read-only git; it imports nothing of the dashboard, so any module can use it.
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The checkout this file belongs to (tools/jerk-daily/lib/lab -> the repository's root): the device code that runs. */
export const CODE_ROOT = fileURLToPath(new URL('../../../../', import.meta.url)).replace(/\/$/, '');

/** The device code (DESIGN-v3 §8): the dashboard but its tests, fixtures and two documents (README, CONTRACT), the
 *  suite run on the phones, and the page's files a device run loads into its own process: lib/lab/cells.mjs imports
 *  src/signature.js and src/kinds.js (the page's signatures). The daily reader also imports the shared measurement readers.
 *  Both lib/lab/cells.mjs and lib/lab/devices.mjs import
 *  tools/lib/devices.mjs (his screens: the size of the M5's window). test/night.test.mjs records every file a device
 *  run loads and fails when one is not in this list. The three files that run only on the mini (its script, its
 *  result and play4x.mjs: no device module imports them, and the mini runs origin/main, never the approved commit)
 *  are not device code; lib/lab/mini.mjs is, since lib/lab/devices.mjs imports it.
 *  The files the suite imports by a relative path are added from the commits compared (devicePaths): one list, read by
 *  the check before a run, by the page's "main has moved on" line, and by --approve-lab. */
export const DEVICE_PATHSPEC = Object.freeze([
  'tools/jerk-daily', ':(exclude)tools/jerk-daily/test', ':(exclude)tools/jerk-daily/fixtures', ':(exclude)tools/jerk-daily/README.md',
  ':(exclude)tools/jerk-daily/CONTRACT.md',
  ':(exclude)tools/jerk-daily/lab/mini-lab.sh', ':(exclude)tools/jerk-daily/lab/mini-result.mjs', ':(exclude)tools/jerk-daily/lab/play4x.mjs',
  'tools/sync-android.mjs',
  'tools/lib/devices.mjs', 'src/signature.js', 'src/kinds.js', 'src/region-ppt.js', 'src/uhp-fold.js', 'src/release-turn.js', 'src/ring-wrap.js', 'src/unfold-seams.js',
  'src/riemann-pole.js',
]);
export const SUITE = 'tools/sync-android.mjs';
/** git's empty tree: what --approve-lab compares against before any commit was approved. */
export const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
export const NO_APPROVAL_WHY = 'no approved lab commit (labApproved in ~/.config/jerk-daily.json): no device runs until you approve one (node tools/jerk-daily/run.mjs --approve-lab prints what you would approve)';

function home(text) {
  const h = homedir();
  return h && h !== '/' ? String(text).split(h).join('~') : String(text);
}

function firstLine(e) {
  return home(String(e?.message ?? e).split('\n')[0]).slice(0, 300);
}

/** Read-only git in `repo`: {ok, code, stdout, stderr}. Never prompts, never takes git's optional locks. */
export function gitRead(repo, args, { timeoutMs = 60_000 } = {}) {
  const r = spawnSync('git', ['-C', repo, ...args], {
    encoding: 'utf8', timeout: timeoutMs, maxBuffer: 256 << 20,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' },
  });
  return { ok: r.status === 0 && !r.error, code: r.status, stdout: r.stdout ?? '', stderr: `${r.stderr ?? ''}${r.error ? String(r.error.message) : ''}` };
}
const lines = (text) => String(text ?? '').split('\n').map((l) => l.trimEnd()).filter(Boolean);

const IMPORT_RE = /(?:from\s+|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g;

/** The suite and the files it imports by a relative path at `rev`, as paths from the repository's root (the suite
 *  itself left out). A commit without the suite gives none. */
export function suiteImports(repo, rev) {
  const seen = new Set();
  const queue = [SUITE];
  while (queue.length) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    if (seen.size >= 30) throw new Error(`${SUITE} imports more than 30 files`);
    seen.add(p);
    const r = gitRead(repo, ['show', `${rev}:${p}`]);
    if (!r.ok) continue;
    for (const m of r.stdout.matchAll(IMPORT_RE)) {
      const next = posix.normalize(posix.join(posix.dirname(p), m[1]));
      if (next.startsWith('..') || next.startsWith('/')) throw new Error(`${SUITE} imports ${m[1]}, outside the repository`);
      queue.push(next);
    }
  }
  seen.delete(SUITE);
  return [...seen];
}

/** The device paths for comparing these commits: DEVICE_PATHSPEC and the suite's imports at each. */
export function devicePaths({ repo, revs = ['HEAD'] }) {
  const extra = new Set();
  for (const rev of revs) if (rev && rev !== EMPTY_TREE) for (const p of suiteImports(repo, rev)) extra.add(p);
  return [...DEVICE_PATHSPEC, ...[...extra].filter((p) => !DEVICE_PATHSPEC.includes(p)).sort()];
}

/** Whether a path from the repository's root is device code by DEVICE_PATHSPEC alone (its plain entries and their
 *  ':(exclude)' entries, the only two kinds it holds). */
export function inDevicePathspec(rel) {
  const under = (p, e) => p === e || p.startsWith(`${e}/`);
  const excludes = DEVICE_PATHSPEC.filter((e) => e.startsWith(':(exclude)')).map((e) => e.slice(':(exclude)'.length));
  const includes = DEVICE_PATHSPEC.filter((e) => !e.startsWith(':'));
  return includes.some((e) => under(rel, e)) && !excludes.some((e) => under(rel, e));
}

export function resolveCommit(repo, rev) {
  const r = gitRead(repo, ['rev-parse', '--verify', '--quiet', `${rev}^{commit}`]);
  return r.ok ? r.stdout.trim() : null;
}

/**
 * Before any device run: the device code here is the commit he approved. `git diff <labApproved> HEAD -- <device
 * paths>` must be empty, and so must `git status` of those paths (a change not committed runs too).
 * -> {ok, why, sha, short, head, files, fix}.
 */
export function approvalCheck({ repo = CODE_ROOT, sha } = {}) {
  if (!sha) return { ok: false, why: NO_APPROVAL_WHY, sha: null, short: null, files: [] };
  const given = String(sha).trim();
  if (!/^[0-9a-f]{7,40}$/i.test(given)) return { ok: false, why: `labApproved is not a commit id (${given.slice(0, 12)}): no device runs until you approve a commit`, sha: null, short: null, files: [] };
  if (!gitRead(repo, ['rev-parse', '--git-dir']).ok) return { ok: false, why: 'the device code is not in a git checkout: not run', sha: null, short: given.slice(0, 7), files: [] };
  const full = resolveCommit(repo, given);
  const short = given.slice(0, 7);
  if (!full) return { ok: false, why: `the approved commit ${short} is not in this checkout: not run until it is fetched, or you approve one it has`, sha: null, short, files: [] };
  const head = resolveCommit(repo, 'HEAD');
  let paths;
  try { paths = devicePaths({ repo, revs: [full, 'HEAD'] }); } catch (e) { return { ok: false, why: `the device paths could not be read (${firstLine(e)}): not run`, sha: full, short, head, files: [] }; }
  const d = gitRead(repo, ['diff', '--name-only', full, 'HEAD', '--', ...paths]);
  const st = gitRead(repo, ['status', '--porcelain', '--untracked-files=all', '--', ...paths]);
  if (!d.ok || !st.ok) return { ok: false, why: `git could not compare the device code with the approved commit ${short} (${firstLine((d.ok ? st : d).stderr || 'no answer')}): not run`, sha: full, short, head, files: [] };
  const files = lines(d.stdout);
  const dirty = lines(st.stdout).map((l) => l.slice(3));
  if (!files.length && !dirty.length) return { ok: true, why: null, sha: full, short, head, files: [] };
  const all = [...new Set([...files, ...dirty])];
  const what = [files.length ? `${files.length} ${files.length === 1 ? 'file differs' : 'files differ'} from it` : null,
    dirty.length ? `${dirty.length} not committed` : null].filter(Boolean).join(', ');
  return {
    ok: false, sha: full, short, head, files: all,
    why: `the device code differs from the approved commit ${short}: not run until you approve it (${what}: ${all.slice(0, 4).join(', ')}${all.length > 4 ? ', …' : ''})`,
    fix: `the approved code runs from a checkout of it: git worktree add --detach <folder> ${short}, then node <folder>/tools/jerk-daily/run.mjs`,
  };
}

/** Main has moved on from the approved commit (the night ran the approved one): {mainSha, mainFiles, words}. */
export function mainDiffers({ repo = CODE_ROOT, sha, main = 'origin/main' } = {}) {
  const mainSha = resolveCommit(repo, main);
  if (!mainSha || !sha) return { mainSha, mainFiles: null, words: mainSha ? null : `${main} could not be read` };
  let paths;
  try { paths = devicePaths({ repo, revs: [sha, mainSha] }); } catch (e) { return { mainSha, mainFiles: null, words: `the device paths could not be read (${firstLine(e)})` }; }
  const d = gitRead(repo, ['diff', '--name-only', sha, mainSha, '--', ...paths]);
  if (!d.ok) return { mainSha, mainFiles: null, words: `git could not compare ${main} with the approved commit` };
  const files = lines(d.stdout);
  const short = String(sha).slice(0, 7);
  return {
    mainSha, mainFiles: files.length,
    words: files.length ? `main's device code has changed since the approved ${short}: the night ran ${short} (${files.length} ${files.length === 1 ? 'file' : 'files'})` : null,
  };
}

/** What --approve-lab prints: the device code from the approved commit (or nothing) to `to`. An approved commit this
 *  checkout does not have is compared as nothing (fromMissing). -> {from, to, stat, diff, paths, fromMissing}. */
export function approvalDiff({ repo = CODE_ROOT, from = null, to = 'origin/main' } = {}) {
  const toSha = resolveCommit(repo, to);
  if (!toSha) throw new Error(`${to} is not a commit in this checkout`);
  const known = from ? resolveCommit(repo, from) : null;
  const fromSha = known ?? EMPTY_TREE;
  const paths = devicePaths({ repo, revs: [fromSha, toSha] });
  const stat = gitRead(repo, ['diff', '--no-ext-diff', '--no-color', '--stat=200', fromSha, toSha, '--', ...paths]);
  const diff = gitRead(repo, ['diff', '--no-ext-diff', '--no-color', fromSha, toSha, '--', ...paths]);
  if (!stat.ok || !diff.ok) throw new Error(`git diff failed (${firstLine((stat.ok ? diff : stat).stderr)})`);
  return { from: fromSha, to: toSha, stat: stat.stdout, diff: diff.stdout, paths, fromMissing: Boolean(from && !known) };
}
