// lib/builds.mjs — which commit each telemetry build is, whether it is on main, and how far behind main it is.
//
// The page stamps its bundle with `git rev-parse --short=7 HEAD` of the tree it was built from (build.mjs), so a build
// id is a commit id: 'f8e7e84', or an older builder's 'ac1f7bc4@20261207-1705' (the part after '@' is the build's
// time, stripped here). A build git does not know (a local commit never pushed, or a build from another repository:
// on Thu 10 Dec 2026 the laptop's worst build, fb5c68f, was one) is `known: false` and never on main.
//
// The pages (config.app.pages, lib/pages.mjs) each have a repository: Orbiflow's, the headline page, is read first (the
// jobs' own clone, never a session's working copy), then the old page's, frozen since Fri 11 Dec 2026 and
// fetched at most once a day. A build the headline page's repository does not know is looked up in each other page's in
// turn; one found there carries `repoName` (that page's short name) and is judged against that repository's own main,
// never against Orbiflow's.
//
// Read-only git only (`fetch` updates origin/main and nothing else), through the `spawnImpl` it is given, so the tests
// run offline. The calls are batched: one fetch per run at most, one `cat-file --batch-check` for every id, one
// `log --no-walk` for their times and subjects, and one graph walk of the window for ancestry; only a build off main
// costs two more calls of its own, for an exact count.
import { spawnSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dayOf, expandHome } from './day.mjs';
import { pagesOf, pageView, primaryPage } from './pages.mjs';

// The repository a page reads when the config names none: the checkout this code runs from (tools/jerk-daily/lib ->
// the repository's root), which for the jobs is their own clone, the one config.app.pages.orbiflow.repo names.
export const DEFAULT_REPO = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\/$/, '');
export const MAIN_REF = 'origin/main';
const FETCH_TIMEOUT_MS = 60_000;
const GIT_TIMEOUT_MS = 30_000;
const DAY_S = 86_400;
// The ancestry window reaches this far before the oldest build or commit asked about: a commit's committer date can
// trail its parent's by a little (a rebase, a clock), and git's walk by --since stops at the first old commits.
const WINDOW_SLACK_S = 2 * DAY_S;

/** The headline page's repository (config.app.pages, first; config.repo, run.mjs --repo, stands in for it). */
export function repoOf(config) {
  return expandHome(primaryPage(config).repo || DEFAULT_REPO);
}

/** The headline page's folder in its repository (null: the whole repository counts). */
export function repoDirOf(config) {
  return primaryPage(config).repoDir ?? null;
}

/** 'ac1f7bc4@20261207-1705' -> 'ac1f7bc4'; null when what is left is not a commit id (4 to 40 hex digits). Telemetry
 *  is public input, so nothing else ever reaches git's command line. */
export function buildIdOf(build) {
  const id = String(build ?? '').trim().split('@')[0].toLowerCase();
  return /^[0-9a-f]{4,40}$/.test(id) ? id : null;
}

// A build marked dirty identifies its parent revision only. A clean @behind build still has
// a known source and its lag can be measured like any other. Older time suffixes stay valid.
export const dirtyBuild = build => /@(?:[^.]+\.)*dirty(?:\.|$)/i.test(String(build ?? ''));

function defaultSpawn(cmd, args, opts) {
  return spawnSync(cmd, args, opts);
}

function gitEnv() {
  // never wait on a prompt for credentials, and never take the index lock for a read
  return { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' };
}

/**
 * Runs a command through spawnImpl and always resolves to {ok, status, stdout, stderr, error}. spawnImpl(cmd, args,
 * opts) may answer as child_process.spawnSync does ({status, stdout, stderr, error, signal}) or with a promise of that;
 * opts carries {encoding, input, timeout, maxBuffer, env}.
 */
export async function runCommand(spawnImpl, cmd, args, { input, timeoutMs = GIT_TIMEOUT_MS, maxBuffer = 64 * 1024 * 1024 } = {}) {
  const opts = { encoding: 'utf8', timeout: timeoutMs, maxBuffer, env: gitEnv() };
  if (input !== undefined) opts.input = input;
  let r;
  try {
    r = await (spawnImpl ?? defaultSpawn)(cmd, args, opts);
  } catch (err) {
    return { ok: false, status: typeof err?.code === 'number' ? err.code : null, stdout: String(err?.stdout ?? ''), stderr: String(err?.stderr ?? ''), error: err?.message ?? String(err) };
  }
  const status = r?.status ?? (typeof r?.code === 'number' ? r.code : (r?.error ? null : 0));
  const error = r?.error ? (r.error.message ?? String(r.error)) : (r?.signal ? `killed by ${r.signal} (timeout ${Math.round(timeoutMs / 1000)} s?)` : null);
  return { ok: !error && status === 0, status, stdout: String(r?.stdout ?? ''), stderr: String(r?.stderr ?? ''), error };
}

export function git(spawnImpl, repo, args, opts) {
  return runCommand(spawnImpl, 'git', ['-C', repo, ...args], opts);
}

function failure(what, r) {
  const why = r.error || `exit ${r.status}${r.stderr.trim() ? `: ${r.stderr.trim().split('\n')[0].slice(0, 200)}` : ''}`;
  return new Error(`git ${what} failed (${why})`);
}

// ------------------------------------------------------------------------------------------------ fetch, once a run
// One fetch of origin's main per run and repository: the memo is keyed by the spawnImpl (the run's one default, or a
// test's own fake) and the repository.
const fetchMemo = new WeakMap();

/** `git -C <repo> fetch -q origin main`, at most once per run. Resolves to {fetched, error}: a failed fetch (no
 *  network) is said, and the run goes on with the origin/main it has. `fetch: false` skips it. A frozen page's
 *  repository (config.app.pages.<key>.frozen: the old page) is fetched at most once in his day: the last
 *  fetch is kept in <data root>/fetched.json ({<repo>: ms}), and a later run that day reads the origin/main it has
 *  ({fetched: false, skipped: true, frozen: true}). Without a data root (a test) it is fetched once a run. */
export function fetchMain({ config, spawnImpl, fetch = true, now = Date.now } = {}) {
  if (!fetch) return Promise.resolve({ fetched: false, error: null, skipped: true });
  const key = spawnImpl ?? defaultSpawn;
  const repo = repoOf(config);
  let memo = fetchMemo.get(key);
  if (!memo) fetchMemo.set(key, (memo = new Map()));
  if (!memo.has(repo)) {
    const state = primaryPage(config).frozen && config?.dataDir ? join(config.dataDir, FETCHED_FILE) : null;
    const t = typeof now === 'function' ? now() : Date.now();
    if (state && fetchedToday(state, repo, t, config)) {
      memo.set(repo, Promise.resolve({ fetched: false, error: null, skipped: true, frozen: true }));
    } else {
      memo.set(repo, git(spawnImpl, repo, ['fetch', '-q', 'origin', 'main'], { timeoutMs: FETCH_TIMEOUT_MS }).then((r) => {
        if (!r.ok) return { fetched: false, error: failure('fetch origin main', r).message };
        if (state) noteFetched(state, repo, t);
        return { fetched: true, error: null };
      }));
    }
  }
  return memo.get(repo);
}

// A frozen page's repository: when it was last fetched, per repository, in the data root.
export const FETCHED_FILE = 'fetched.json';
function readFetched(file) {
  try {
    const j = JSON.parse(readFileSync(file, 'utf8'));
    return j && typeof j === 'object' && !Array.isArray(j) ? j : {};
  } catch { return {}; }
}
function fetchedToday(file, repo, t, config) {
  const last = Number(readFetched(file)[repo]);
  if (!Number.isFinite(last) || last > t) return false;
  return config?.day ? dayOf(last, config) === dayOf(t, config) : t - last < 20 * 3_600_000;
}
function noteFetched(file, repo, t) {
  try {
    const tmp = `${file}.tmp-${process.pid}`;
    writeFileSync(tmp, `${JSON.stringify({ ...readFetched(file), [repo]: t }, null, 1)}\n`);
    renameSync(tmp, file);
  } catch { /* the next run fetches again: no harm */ }
}

// ------------------------------------------------------------------------------------------------ main's head
/** {sha, short, commitTs (ms), subject} of origin/main, after the run's one fetch. Throws when git cannot say. */
export async function mainHead({ config, spawnImpl, fetch = true } = {}) {
  const repo = repoOf(config);
  const f = await fetchMain({ config, spawnImpl, fetch });
  const r = await git(spawnImpl, repo, ['log', '-1', '--format=%H%x09%ct%x09%s', MAIN_REF]);
  if (!r.ok) throw failure(`log ${MAIN_REF}`, r);
  const [sha, ct, ...subject] = r.stdout.trim().split('\t');
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw new Error(`git log ${MAIN_REF} answered no commit`);
  const head = { sha, short: sha.slice(0, 7), commitTs: Number(ct) * 1000, subject: subject.join('\t') };
  if (f.error) Object.defineProperty(head, 'warning', { value: f.error, enumerable: false });
  return head;
}

// ------------------------------------------------------------------------------------------------ ids to commits
/** Short ids to full shas in one `cat-file --batch-check`: Map(id -> {sha|null, why|null}). An ambiguous id is asked
 *  again alone as a commit. */
export async function resolveIds({ repo, ids, spawnImpl }) {
  const out = new Map();
  const list = [...new Set(ids)].filter(Boolean);
  if (!list.length) return out;
  const r = await git(spawnImpl, repo, ['cat-file', '--batch-check=%(objectname) %(objecttype)'], { input: list.map((id) => `${id}^{commit}\n`).join('') });
  if (!r.ok) throw failure('cat-file --batch-check', r);
  const lines = r.stdout.split('\n').filter((l) => l.trim() !== '');
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    const line = lines[i] ?? '';
    const m = /^([0-9a-f]{40}) commit$/.exec(line.trim());
    if (m && m[1].startsWith(id)) { out.set(id, { sha: m[1], why: null }); continue; }
    if (/ ambiguous$/.test(line)) {
      const again = await git(spawnImpl, repo, ['rev-parse', '--verify', '-q', `${id}^{commit}`]);
      const sha = again.stdout.trim();
      if (again.ok && /^[0-9a-f]{40}$/.test(sha) && sha.startsWith(id)) { out.set(id, { sha, why: null }); continue; }
      out.set(id, { sha: null, why: 'the id is ambiguous in the repository' });
      continue;
    }
    out.set(id, { sha: null, why: 'git does not know this commit (a local build, a commit never pushed, or another repository)' });
  }
  return out;
}

/** {<sha>: {commitTs (ms), subject}} in one `log --no-walk`. */
export async function commitInfo({ repo, shas, spawnImpl }) {
  const out = {};
  const list = [...new Set(shas)].filter((s) => /^[0-9a-f]{40}$/.test(s));
  if (!list.length) return out;
  const r = await git(spawnImpl, repo, ['log', '--no-walk=unsorted', '--format=%H%x09%ct%x09%s', ...list]);
  if (!r.ok) throw failure('log --no-walk', r);
  for (const line of r.stdout.split('\n')) {
    const [sha, ct, ...subject] = line.split('\t');
    if (/^[0-9a-f]{40}$/.test(sha ?? '')) out[sha] = { commitTs: Number(ct) * 1000, subject: subject.join('\t') };
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ ancestry
/**
 * The commit graph of a window, in one walk: every commit reachable from origin/main or from the given tips with a
 * committer date since `sinceSec`. Returns:
 *  - nodes: Map(sha -> {ts (committer, ms), at (author, ms), parents, subject}); main: Set of main's commits;
 *  - ancestorsOf(sha) -> Set (the commit itself included, within the window);
 *  - equivOf(sha) -> the main commit that is the same change (itself when on main; for a commit off main, the main
 *    commit with the same author time and subject, which is what a rebase keeps), or null;
 *  - effective(tip) -> Set of the main commits whose change the tip holds (its ancestors, each through equivOf);
 *  - contains(tip, sha) -> boolean (by ancestry, or by an equivalent change); onMain(sha) -> boolean.
 * Sessions build and deploy from their own branch and rebase onto main before they push: the served page then stamps a
 * commit main holds under another sha (81a52ac, served on Fri 11 Dec 2026, is main's 143d7f08). Exact for commits
 * inside the window, which is meant to start a little before the oldest commit asked about.
 */
export async function ancestry({ repo, tips = [], sinceSec, spawnImpl, headSha = null }) {
  const valid = [...new Set(tips)].filter((s) => /^[0-9a-f]{40}$/.test(s));
  const r = await git(spawnImpl, repo, ['log', `--since=@${Math.floor(sinceSec)}`, '--format=%H%x09%ct%x09%at%x09%P%x09%s', MAIN_REF, ...valid]);
  if (!r.ok) throw failure('log (the window\'s graph)', r);
  const nodes = new Map();
  for (const line of r.stdout.split('\n')) {
    const [sha, ct, at, parents = '', ...subject] = line.split('\t');
    if (!/^[0-9a-f]{40}$/.test(sha ?? '')) continue;
    nodes.set(sha, { ts: Number(ct) * 1000, at: Number(at) * 1000, parents: parents.split(' ').filter(Boolean), subject: subject.join('\t') });
  }
  const memo = new Map();
  const ancestorsOf = (sha) => {
    if (memo.has(sha)) return memo.get(sha);
    const seen = new Set();
    if (nodes.has(sha)) {
      const stack = [sha];
      while (stack.length) {
        const c = stack.pop();
        if (seen.has(c) || !nodes.has(c)) continue;
        seen.add(c);
        for (const p of nodes.get(c).parents) if (!seen.has(p)) stack.push(p);
      }
    }
    memo.set(sha, seen);
    return seen;
  };
  let tip = /^[0-9a-f]{40}$/.test(headSha ?? '') ? headSha : null;
  if (!tip) {
    const head = await git(spawnImpl, repo, ['rev-parse', '--verify', '-q', `${MAIN_REF}^{commit}`]);
    if (!head.ok) throw failure(`rev-parse ${MAIN_REF}`, head);
    tip = head.stdout.trim();
  }
  const main = ancestorsOf(tip);
  const keyOf = (n) => `${n.at}\t${n.subject}`;
  const mainByKey = new Map();
  for (const c of main) {
    const k = keyOf(nodes.get(c));
    if (!mainByKey.has(k)) mainByKey.set(k, c);
  }
  const equivOf = (sha) => {
    if (main.has(sha)) return sha;
    const n = nodes.get(sha);
    return n && n.subject ? (mainByKey.get(keyOf(n)) ?? null) : null;
  };
  const effMemo = new Map();
  const effective = (t) => {
    if (effMemo.has(t)) return effMemo.get(t);
    const out = new Set();
    for (const a of ancestorsOf(t)) {
      const e = equivOf(a);
      if (e) out.add(e);
    }
    effMemo.set(t, out);
    return out;
  };
  return {
    nodes, main, headSha: tip, ancestorsOf, equivOf, effective,
    contains: (t, sha) => Boolean(t && sha) && (ancestorsOf(t).has(sha) || effective(t).has(sha)),
    onMain: (sha) => main.has(sha),
  };
}

// ------------------------------------------------------------------------------------------------ resolveBuilds
const round1 = (x) => Math.round(x * 10) / 10;

// "build: <page> bundles (81a52ac1)": the old page's commit that puts a build's bundles in docs/ names the build. A build
// can never hold the commit that records it, and lacks nothing by it: without this every deployed build would read
// "1 commit behind" until the next one.
// Orbiflow's is "Stamp built Orbiflow release artifacts (bd53fdb)"; its first two stamps named no build, and a stamp
// that names none records the commit it was made on (its one parent).
const BUNDLE_OF = /^(?:build|stamp built)\b[^()]*\(([0-9a-f]{7,40})\)\s*$/i;
const STAMP = /^stamp built\b/i; // only Orbiflow's stamp ever named no build; a "build…" subject is a change
/** True when the commit's subject records the bundles of the build whose commit is `sha` (by the id it names, or, for
 *  a stamp naming none, when `parents` is exactly [sha]). */
export function recordsBuild(subject, sha, parents = null) {
  const text = String(subject ?? '').trim();
  const m = BUNDLE_OF.exec(text);
  if (m) return typeof sha === 'string' && sha.startsWith(m[1].toLowerCase());
  return STAMP.test(text) && !/\([0-9a-f]{4,40}\)\s*$/i.test(text) && Array.isArray(parents) && parents.length === 1 && parents[0] === sha;
}

/** The other pages' repositories, in order: [{key, name (the page's short name), repo (home expanded), repoDir|null}];
 *  a page that names no repository is left out. */
export function otherReposOf(config) {
  return pagesOf(config).slice(1).filter((p) => p.repo)
    .map((p) => ({ key: p.key, name: p.short, repo: expandHome(p.repo), repoDir: p.repoDir }));
}

function unknownBuild(id, why) {
  return {
    id, sha: null, short: id, commitTs: null, subject: null, known: false, onMain: false, state: 'unknown', rebasedAs: null,
    commitsBehind: null, pageCommitsBehind: null, hoursBehind: null, why,
  };
}

/**
 * Every build id the telemetry gave, as git sees it: {<build>: {id, sha, short, commitTs (ms), subject, known, onMain,
 * state, rebasedAs, commitsBehind, pageCommitsBehind, hoursBehind, why}}, keyed by the build exactly as given (so an
 * episode's own `build` finds its entry; findBuild() also takes the bare id).
 *  - onMain: the commit is origin/main or one of its ancestors.
 *  - state: 'on-main'; 'rebased' (off main, but main holds the same change under another sha, `rebasedAs`: built on a
 *    session's branch before its rebase); 'off-main' (work never merged as such: a WIP commit, amended away); 'unknown'.
 *  - commitsBehind: the commits main has whose change the build lacks (`git rev-list --count <sha>..origin/main`, less
 *    the ones it holds under another sha and the commit that records its own bundles, recordsBuild);
 *    pageCommitsBehind: the same, counting only commits that touch the page's folder (repoDirOf: null for Orbiflow,
 *    whose whole repository is the page, and then it is null too), the ones a rebuild would change.
 *  - hoursBehind: from the oldest commit main has that the build lacks to main's head; 0 when it lacks none.
 * The returned object also carries, not enumerable: `head` (mainHead), `warnings` (a fetch that failed) and `graph`
 * (ancestry() of the window, for callers that test containment), and `otherHeads` ({<name>: mainHead of each other
 * repository asked}).
 * A build this repository does not know is then looked up in each other page's repository (otherReposOf), in order:
 * found there, its entry is that repository's answer (onMain, commitsBehind and hoursBehind against that repository's
 * main) plus `repoName` (the page's short name). A repository that cannot answer (missing on this machine, git failing)
 * adds a warning and leaves its builds unknown.
 */
export async function resolveBuilds({ config, builds = [], spawnImpl, fetch = true } = {}) {
  const repo = repoOf(config);
  const out = {};
  const warnings = [];
  const raws = [...new Set([...(builds ?? [])].map((b) => String(b ?? '')).filter((b) => b.trim() !== ''))];
  const head = await mainHead({ config, spawnImpl, fetch });
  if (head.warning) warnings.push(head.warning);
  Object.defineProperty(out, 'head', { value: head, enumerable: false });
  Object.defineProperty(out, 'warnings', { value: warnings, enumerable: false });

  const idOf = new Map(raws.map((raw) => [raw, buildIdOf(raw)]));
  const ids = await resolveIds({ repo, ids: [...idOf.values()].filter(Boolean), spawnImpl });
  const shas = [...new Set([...ids.values()].map((v) => v.sha).filter(Boolean))];
  const info = await commitInfo({ repo, shas, spawnImpl });
  const known = shas.filter((s) => info[s]);
  let graph = null;
  let page = null;
  if (known.length) {
    const sinceSec = Math.min(...known.map((s) => info[s].commitTs / 1000)) - WINDOW_SLACK_S;
    graph = await ancestry({ repo, tips: known, sinceSec, spawnImpl, headSha: head.sha });
    page = await pageCommits({ config, repo, sinceSec, spawnImpl });
  }
  if (graph) Object.defineProperty(out, 'graph', { value: graph, enumerable: false });
  Object.defineProperty(out, 'pageCommits', { value: page, enumerable: false });
  // A build whose history reaches no main commit inside the window (a branch older than the window) is counted
  // exactly by git, without the rebase allowance.
  const exact = new Map();
  for (const sha of known) {
    if (graph.onMain(sha) || graph.effective(sha).size) continue;
    exact.set(sha, await exactBehind({ config, repo, sha, spawnImpl }));
  }
  for (const raw of raws) {
    const id = idOf.get(raw);
    if (!id) { out[raw] = unknownBuild(raw, 'not a commit id'); continue; }
    const res = ids.get(id);
    if (!res?.sha || !info[res.sha]) { out[raw] = unknownBuild(id, res?.why ?? 'git does not know this commit'); continue; }
    const sha = res.sha;
    const onMain = graph.onMain(sha);
    const rebasedAs = onMain ? null : graph.equivOf(sha);
    let commitsBehind, pageCommitsBehind, oldestMs;
    if (exact.has(sha)) {
      ({ commitsBehind, pageCommitsBehind, oldestMs } = exact.get(sha));
    } else {
      const holds = graph.effective(sha);
      const lacking = [...graph.main].filter((c) => !holds.has(c) && !recordsBuild(graph.nodes.get(c)?.subject, sha, graph.nodes.get(c)?.parents));
      commitsBehind = lacking.length;
      pageCommitsBehind = page ? lacking.filter((c) => page.has(c)).length : null;
      oldestMs = lacking.length ? Math.min(...lacking.map((c) => graph.nodes.get(c).ts)) : null;
    }
    out[raw] = {
      id, sha, short: sha.slice(0, Math.max(7, id.length)), commitTs: info[sha].commitTs, subject: info[sha].subject,
      known: true, onMain, state: onMain ? 'on-main' : rebasedAs ? 'rebased' : 'off-main', rebasedAs,
      commitsBehind, pageCommitsBehind,
      hoursBehind: commitsBehind ? (oldestMs === null ? null : round1(Math.max(0, head.commitTs - oldestMs) / 3_600_000)) : 0,
      why: onMain ? null : rebasedAs
        ? `built before a rebase: main holds the same commit as ${rebasedAs.slice(0, 7)}`
        : 'on no branch of main: a commit never merged as such (work in progress, or amended or squashed away)',
    };
  }
  const otherHeads = {}, otherGraphs = {}, otherPages = {};
  Object.defineProperty(out, 'otherHeads', { value: otherHeads, enumerable: false });
  Object.defineProperty(out, 'otherGraphs', { value: otherGraphs, enumerable: false });
  Object.defineProperty(out, 'otherPages', { value: otherPages, enumerable: false });
  for (const other of otherReposOf(config)) {
    const left = raws.filter((raw) => out[raw]?.state === 'unknown' && idOf.get(raw));
    if (!left.length) break;
    let sub;
    try {
      // that page alone (pageView): its repository, folder and freezing, and no further lookups
      sub = await resolveBuilds({ config: pageView(config, other.key), builds: left, spawnImpl, fetch });
    } catch (err) {
      warnings.push(`${other.name}: ${err?.message ?? err}`);
      continue;
    }
    otherHeads[other.name] = sub.head;
    if (sub.graph) otherGraphs[other.name] = sub.graph;
    otherPages[other.name] = sub.pageCommits ?? null;
    for (const w of sub.warnings ?? []) warnings.push(`${other.name}: ${w}`);
    for (const raw of left) if (sub[raw]?.known) out[raw] = { ...sub[raw], repoName: other.name };
  }
  return out;
}

// The commits of the window on main that touch the page's own folder: Set, or null when config names no folder.
async function pageCommits({ config, repo, sinceSec, spawnImpl }) {
  const dir = repoDirOf(config);
  if (!dir) return null;
  const r = await git(spawnImpl, repo, ['rev-list', `--since=@${Math.floor(sinceSec)}`, MAIN_REF, '--', dir]);
  if (!r.ok) throw failure('rev-list (the page\'s commits)', r);
  return new Set(r.stdout.split('\n').map((s) => s.trim()).filter((s) => /^[0-9a-f]{40}$/.test(s)));
}

// A build off main: what main has that it lacks, counted exactly (its branch point may be older than the window).
async function exactBehind({ config, repo, sha, spawnImpl }) {
  const r = await git(spawnImpl, repo, ['log', '--format=%H%x09%ct%x09%P%x09%s', `${sha}..${MAIN_REF}`]);
  if (!r.ok) throw failure(`log ${sha.slice(0, 8)}..${MAIN_REF}`, r);
  const lacking = new Map();
  for (const line of r.stdout.split('\n')) {
    const [c, ct, parents = '', ...subject] = line.split('\t');
    if (!/^[0-9a-f]{40}$/.test(c ?? '') || recordsBuild(subject.join('\t'), sha, parents.split(' ').filter(Boolean))) continue;
    lacking.set(c, Number(ct) * 1000);
  }
  let pageCommitsBehind = null;
  if (repoDirOf(config)) {
    const p = await git(spawnImpl, repo, ['rev-list', `${sha}..${MAIN_REF}`, '--', repoDirOf(config)]);
    if (!p.ok) throw failure(`rev-list ${sha.slice(0, 8)}..${MAIN_REF}`, p);
    pageCommitsBehind = p.stdout.split('\n').map((s) => s.trim()).filter((c) => lacking.has(c)).length;
  }
  const times = [...lacking.values()].filter((t) => Number.isFinite(t) && t > 0);
  return { commitsBehind: lacking.size, pageCommitsBehind, oldestMs: times.length ? Math.min(...times) : null };
}

// ------------------------------------------------------------------------------------------------ lags in use
/**
 * How far `build` was behind `newest`: the commits whose change the newest holds and the build lacks (through rebase
 * equivalents; the commit that records the build's own bundles is never counted), from the graph resolveBuilds keeps.
 * {commitsBehind, pageCommitsBehind, hoursBehind, basis}: hoursBehind runs from the oldest such commit that touches the
 * page (its folder, repoDirOf; basis 'page') to the newest's own commit, or from the oldest of all of them when the
 * repository names no page folder (basis 'all'): another page's commit in this many-page repository changes nothing a
 * rebuild would show. Null when either is unknown to git, they are of different repositories, or no graph was kept.
 */
export function lagBetween(resolved, build, newest) {
  const b = findBuild(resolved, build), n = findBuild(resolved, newest);
  if (!b?.known || !n?.known || !b.sha || !n.sha || (b.repoName ?? null) !== (n.repoName ?? null)) return null;
  const graph = b.repoName ? resolved?.otherGraphs?.[b.repoName] : resolved?.graph;
  const page = b.repoName ? resolved?.otherPages?.[b.repoName] : resolved?.pageCommits;
  if (!graph) return null;
  const basis = page ? 'page' : 'all';
  if (b.sha === n.sha) return { commitsBehind: 0, pageCommitsBehind: page ? 0 : null, hoursBehind: 0, basis };
  const holds = graph.effective(b.sha);
  const lacking = [...graph.effective(n.sha)].filter((c) => !holds.has(c) && !recordsBuild(graph.nodes.get(c)?.subject, b.sha, graph.nodes.get(c)?.parents));
  const counted = page ? lacking.filter((c) => page.has(c)) : lacking;
  const times = counted.map((c) => graph.nodes.get(c)?.ts).filter((t) => Number.isFinite(t));
  return {
    commitsBehind: lacking.length,
    pageCommitsBehind: page ? counted.length : null,
    hoursBehind: counted.length && times.length ? round1(Math.max(0, n.commitTs - Math.min(...times)) / 3_600_000) : 0,
    basis,
  };
}

/**
 * The design's "spoken on a build N commits / H hours behind the newest live build" (DESIGN-v2 §1: newest live = the
 * newest build any of his devices had reported before), for every moment of the day, as a table that needs no git
 * afterwards (it goes into builds.json, and score.mjs reads it):
 *  - timeline: {<repo ('' for this one)>: [{ts, build}]}: walking `episodes` in time order, each time an episode that
 *    `isLive(ep)` ran a build of main's code (on main, or rebased onto it) newer, by commit time, than any before;
 *  - pairs: {<build>: {<newest>: lagBetween(...)}} for every build the episodes ran against every newest of its repo;
 *  - devices: {<devKey>: {frames, staleFrames, stale (share)}} over the episodes `isAttended(ep)`, each judged at its
 *    own time; rows: {<devKey>: {<build>: {lastTs, lag}}}: each build a device ran, judged at its last use there.
 * Measured against main's head at the end of the day instead, every build of the morning reads hours behind by evening
 * (Fri 11 Dec 2026: the iPad's 10:18 build, the newest live then, read "19 commits / 5.1 h behind main").
 */
export function inUseTable({ resolved, episodes = [], staleHours = 2, isLive = () => true, isAttended = (e) => e?.attended === true, devKeys = null } = {}) {
  const mainCode = (b) => Boolean(b?.known && (b.onMain || b.state === 'rebased'));
  const keys = devKeys ? new Set(devKeys) : null;
  const eps = (episodes ?? []).filter(e => e && Number.isFinite(e.ts) && e.build && !dirtyBuild(e.build)
    && (!keys || keys.has(e.devKey))).sort((a, z) => a.ts - z.ts);
  const timeline = {};
  for (const e of eps) {
    if (!isLive(e)) continue;
    const b = findBuild(resolved, e.build);
    if (!mainCode(b) || !Number.isFinite(b.commitTs)) continue;
    const list = (timeline[b.repoName ?? ''] ??= []);
    const last = list[list.length - 1];
    if (!last || b.commitTs > findBuild(resolved, last.build).commitTs) list.push({ ts: e.ts, build: String(e.build) });
  }
  const pairs = {};
  for (const build of new Set(eps.map((e) => String(e.build)))) {
    const b = findBuild(resolved, build);
    if (!b?.known) continue;
    for (const { build: n } of timeline[b.repoName ?? ''] ?? []) {
      if (n === build) continue;
      const lag = lagBetween(resolved, build, n);
      if (lag) (pairs[build] ??= {})[n] = lag;
    }
  }
  const table = { staleHours, timeline, pairs, devices: {}, rows: {} };
  for (const e of eps) {
    if (!isAttended(e)) continue;
    const frames = Number(e.frames) || 0;
    const lag = lagAtFrom(table, resolved, e.ts, e.build);
    const d = (table.devices[e.devKey] ??= { frames: 0, staleFrames: 0, judgedFrames: 0, stale: null });
    d.frames += frames;
    if (lag) { d.judgedFrames += frames; if (lag.stale) d.staleFrames += frames; }
    if (lag) (table.rows[e.devKey] ??= {})[String(e.build)] = { lastTs: e.ts, lag };
  }
  for (const d of Object.values(table.devices)) d.stale = d.judgedFrames > 0 ? Math.round((d.staleFrames / d.judgedFrames) * 1000) / 1000 : null;
  return table;
}

/** The lag of `build` at `ts` from an inUseTable: {commitsBehind, pageCommitsBehind, hoursBehind, newest, stale} | null
 *  (null when the build is unknown to git, or the table never measured it). A build newer than every live one, or one
 *  run before any, is the newest itself: nothing behind. */
export function lagAtFrom(table, resolved, ts, build) {
  if (!table || build == null || dirtyBuild(build)) return null;
  const b = findBuild(resolved, build);
  if (!b?.known) return null;
  const list = table.timeline?.[b.repoName ?? ''] ?? [];
  let lo = 0, hi = list.length - 1, found = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].ts <= ts) { found = list[mid]; lo = mid + 1; } else hi = mid - 1;
  }
  const n = found ? findBuild(resolved, found.build) : null;
  const zero = { commitsBehind: 0, pageCommitsBehind: 0, hoursBehind: 0, basis: 'page', newest: String(build), stale: false };
  if (!found || found.build === String(build) || (n && b.sha === n.sha)) return zero;
  if ((b.onMain || b.state === 'rebased') && Number.isFinite(b.commitTs) && n && b.commitTs > n.commitTs) return zero;
  const lag = table.pairs?.[String(build)]?.[found.build];
  if (!lag) return null;
  return { ...lag, newest: found.build, stale: lag.hoursBehind > (table.staleHours ?? 2) };
}

/** The entry of a build in resolveBuilds' answer: by the build as given, else by its bare id, else by a sha prefix. */
export function findBuild(resolved, build) {
  if (!resolved || build === undefined || build === null) return null;
  if (resolved[build]) return resolved[build];
  const id = buildIdOf(build);
  if (!id) return null;
  for (const v of Object.values(resolved)) if (v?.id === id || (v?.sha && v.sha.startsWith(id))) return v;
  return null;
}

/** "on main, 3 commits (2.5 h) behind" | "rebased as 143d7f0, 7 commits behind" | "not on main" | "unknown to git";
 *  a build of another repository says so first: "Orbiflow: main's head". */
export function buildWords(b) {
  if (!b) return 'not resolved';
  if (!b.known) return 'unknown to git';
  if (b.repoName) return `${b.repoName}: ${buildWords({ ...b, repoName: null })}`;
  const behind = b.commitsBehind
    ? `${b.commitsBehind} commit${b.commitsBehind === 1 ? '' : 's'}${b.hoursBehind ? ` (${b.hoursBehind} h)` : ''} behind`
    : 'nothing behind';
  if (!b.onMain) return b.rebasedAs ? `rebased as ${b.rebasedAs.slice(0, 7)}, ${behind}` : `not on main, ${behind}`;
  if (!b.commitsBehind) return 'main\'s head';
  return `on main, ${behind}`;
}

// ------------------------------------------------------------------------------------------------ a fake git
/**
 * For tests and --dry-run: a spawnImpl that answers, from an invented history, the git commands this module,
 * lib/recheck.mjs and lib/live.mjs run (fetch, cat-file --batch-check, rev-parse --verify, log and rev-list with
 * --format, --since/--until, -1, --no-walk, A..B and paths, rev-list --count).
 *  - commits: [{sha (40 hex), ct (committer time, s), at (author time, s; default ct), parents: [], subject, body (the
 *    whole message; default the subject), paths: [] (files the commit touches)}]; main: the sha origin/main names.
 *  - failFetch: the fetch fails (no network); calls: an array that receives each git command's arguments after
 *    `-C <repo>`; other(cmd, args, opts): answers any command that is not git (else exit 127).
 * Commits are listed newest first by committer time, as git's log does by default.
 */
export function spawnFromHistory({ commits = [], main = null, failFetch = false, calls = null, other = null } = {}) {
  const bySha = new Map(commits.map((c) => [c.sha, { at: c.ct, parents: [], paths: [], body: c.subject, ...c }]));
  const ok = (stdout) => ({ status: 0, stdout, stderr: '', error: null });
  const fail = (stderr, status = 1) => ({ status, stdout: '', stderr, error: null });
  const resolve = (ref) => {
    const r = String(ref).replace(/\^\{commit\}$/, '');
    if (r === MAIN_REF || r === 'HEAD') return main && bySha.has(main) ? main : null;
    if (bySha.has(r)) return r;
    if (!/^[0-9a-f]{4,40}$/.test(r)) return null;
    const m = [...bySha.keys()].filter((s) => s.startsWith(r));
    return m.length === 1 ? m[0] : m.length > 1 ? 'ambiguous' : null;
  };
  const reach = (tips) => {
    const seen = new Set();
    const stack = [...tips];
    while (stack.length) {
      const s = stack.pop();
      if (!s || seen.has(s) || !bySha.has(s)) continue;
      seen.add(s);
      stack.push(...bySha.get(s).parents);
    }
    return seen;
  };
  const format = (c, f) => f.replace(/%(x[0-9a-f]{2}|H|ct|at|P|s|B)/g, (_, k) => {
    if (k[0] === 'x') return String.fromCharCode(parseInt(k.slice(1), 16));
    return { H: c.sha, ct: String(c.ct), at: String(c.at), P: c.parents.join(' '), s: c.subject, B: `${c.body}\n` }[k];
  });
  return (cmd, args = [], opts = {}) => {
    if (cmd !== 'git') return other ? other(cmd, args, opts) : fail(`${cmd}: not found`, 127);
    const a = args[0] === '-C' ? args.slice(2) : args;
    calls?.push(a);
    const [sub, ...rest] = a;
    if (sub === 'fetch') return failFetch ? fail('fatal: unable to access the remote', 128) : ok('');
    if (sub === 'cat-file') {
      const lines = String(opts.input ?? '').split('\n').filter(Boolean);
      return ok(lines.map((l) => {
        const s = resolve(l);
        return s === 'ambiguous' ? `${l} ambiguous` : s ? `${s} commit` : `${l} missing`;
      }).join('\n') + (lines.length ? '\n' : ''));
    }
    if (sub === 'rev-parse') {
      const s = resolve(rest[rest.length - 1]);
      return s && s !== 'ambiguous' ? ok(`${s}\n`) : fail('', 1);
    }
    if (sub !== 'log' && sub !== 'rev-list') return fail(`git: '${sub}' is not faked`);
    let fmt = '%H', since = -Infinity, until = Infinity, limit = Infinity, noWalk = false, count = false;
    let nameStatus = false;
    const revs = [], paths = [];
    for (let i = 0; i < rest.length; i++) {
      const x = rest[i];
      if (x === '--') { paths.push(...rest.slice(i + 1)); break; }
      if (x.startsWith('--format=')) fmt = x.slice(9);
      else if (x.startsWith('--since=@')) since = Number(x.slice(9));
      else if (x.startsWith('--until=@')) until = Number(x.slice(9));
      else if (x === '-1') limit = 1;
      else if (x.startsWith('--no-walk')) noWalk = true;
      else if (x === '--name-status') nameStatus = true;
      else if (x === '--no-renames') continue; // fixture paths have no rename pairs
      else if (x === '--count') count = true;
      else if (x.startsWith('-')) return fail(`option ${x} is not faked`);
      else revs.push(x);
    }
    let shas;
    if (noWalk) shas = revs.map(resolve).filter((s) => s && s !== 'ambiguous');
    else {
      const include = new Set(), exclude = new Set();
      for (const r of revs) {
        const range = /^(.+)\.\.(.+)$/.exec(r);
        const [from, to] = range ? [resolve(range[1]), resolve(range[2])] : [null, resolve(r)];
        if (range && (!from || from === 'ambiguous')) return fail(`fatal: bad revision '${r}'`, 128);
        if (!to || to === 'ambiguous') return fail(`fatal: bad revision '${r}'`, 128);
        for (const s of reach([to])) include.add(s);
        if (from) for (const s of reach([from])) exclude.add(s);
      }
      shas = [...include].filter((s) => !exclude.has(s)).sort((x, y) => bySha.get(y).ct - bySha.get(x).ct || (x < y ? -1 : 1));
    }
    const matches = p => !paths.length || paths.some(d => p === d || p.startsWith(`${d.replace(/\/$/, '')}/`));
    const touches = c => !paths.length || c.paths.some(matches);
    const list = shas.map((s) => bySha.get(s)).filter((c) => c.ct >= since && c.ct <= until && touches(c)).slice(0, limit);
    if (count) return ok(`${list.length}\n`);
    if (sub === 'rev-list') return ok(list.map((c) => `${c.sha}\n`).join(''));
    return ok(list.map(c => {
      const changes = nameStatus ? c.paths.filter(matches).map(p => 'M\t' + p + '\n').join('') : '';
      return format(c, fmt) + '\n' + changes;
    }).join(''));
  };
}
