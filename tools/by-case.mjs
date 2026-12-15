#!/usr/bin/env node
// by-case.mjs — the by-case census and its ratchet: how many places in src/*.js ask which print, which chart or
// which device it is, by file and kind; and no file may hold more of them than test/by-case-baseline.json allows.
//
// The places are counted from the text by three expressions (tools/lib/by-case.mjs has them, and the reason). The
// files where deciding by case is the job, src/plan-*.js and src/device-profile.js, are the plan: they are listed
// apart and counted against no one. For every other file and each kind, today's count is at most the baseline's,
// and a file the baseline does not name holds none. test/by-case.test.js asks this command on every run of the units.
// Not read: src/vendor, and the files of src/ that the build writes itself: the geo worker's bundle, whose modules
// are src/*.js and are counted there, and three lists of data made from cards/ and data/, which hold no place.
//
//   node tools/by-case.mjs                     the table by file and kind, the total, the plan's share, the verdict
//   node tools/by-case.mjs --json              the same as JSON, for another tool
//   node tools/by-case.mjs --why src/disc.js   each counted line of that file (it may be given again; --why all
//                                              is every file that holds a place)
//   node tools/by-case.mjs --tighten           lower the baseline to today's counts where they are lower; it never
//                                              raises a number and never names a new file
//   node tools/by-case.mjs --deal              deal the baseline again after places moved between files: today's
//                                              count for every file. Refused where a kind's sum would rise, and
//                                              where a place stands over that was not found leaving another file
//                                              (--deal --all deals those too, on the keeper's word that they moved)
//   node tools/by-case.mjs --since <commit>    also set the baseline against that commit's (read where this tree
//                                              and it both come from; HEAD: the last commit): a kind's sum that is
//                                              higher, or a number that is higher and above what its file holds,
//                                              was raised by a hand, and ends 1. A deal names a file at its count
//                                              of today and raises no sum, so it is not "raised"
//   node tools/by-case.mjs --at <commit>       count that commit instead, read from git; nothing is judged
//   node tools/by-case.mjs --root <folder>     another tree than this one (a checkout, or a scratch copy)
//   node tools/by-case.mjs --baseline <file>   another list than test/by-case-baseline.json (a trial)
//   node tools/by-case.mjs --init              a first baseline from today's counts; refused when there is one
//
// When a file is over, the lines that are new to it are named: the ones that the newest version of the file in git
// which kept within the baseline does not hold, with the commit that brought them. Where git has no such version,
// every line of that kind is listed. A line that is new to its file and left another file in the same change has
// only moved: it is counted as MOVED and not as NEW, and the file it left is named. A line is told by its whole words,
// and the file it left is one that holds fewer than the baseline allows, or is gone, and no longer holds the line: a
// line copied has not moved, nor has one that left a file which took a new place in the same change. A line that left
// once answers once, whatever commits brought its copies: two files that took a copy each answer for one move.
//
// The baseline has one keeper (where several work at once, the one who lands their work), and a lane's change never
// includes the file: a lane whose ratchet says MOVED (or OR MOVED?, where git could not be asked), or says NEW of a
// place the lane moved in a way git does not see (the line reworded, or taken out of its file a commit before it was
// put into the other), says in its report which places moved, and from where. The baseline is written by this
// command, and by no hand. The keeper's cases:
//   Places were taken out: --tighten. While a file is over in a kind, it lowers nothing of that kind.
//   Places moved between files and none was added (a file renamed, a file split in two, a helper put into another
//   file): --deal. It gives every file today's count, so that the file the places came to is named and the one they
//   left is lowered. A deal adds nothing: it is refused where the tree holds more of a kind than the baseline allows
//   in all its files, and where a place that stands over was not found on a line that left another file, for by
//   that it is new. Where the move reworded the line, or took it out of its file in a commit before the one that
//   brought it in, or the tree has no git to ask, the keeper who knows that every one of them moved says so with
//   --deal --all; the sums are held all the same.
//   Two branches that both tightened, and whose baselines git could not merge: with the merged files in place,
//   --tighten puts the two sides together, the lower number of each and today's count where that is lower still;
//   then `git add` the file. A file that then comes out over held a place that one branch added where the other
//   had taken places out; or one branch renamed or split it, and then the two sides together keep neither of its
//   names, the sum that is left allows no deal, and its line is written again by hand.
// A deal raises the line of the file that places went to, so a number raised in the baseline's diff is a deal's or a
// hand's: where a deal wrote it, every line stands at its count of that commit, and --deal run there changes nothing.
// A number raised by hand: --since <commit> reads the baseline of the commit that this tree and <commit> both come
// from (for HEAD, the last commit), and refuses a kind's sum that is higher than there, and a number that is higher
// and above what its file holds, for the command raises a number only in a deal and only to that (the review of Sun
// 13 Dec 2026, S2). test/by-case.test.js asks it of HEAD on every run, so a hand's edit fails before it is committed;
// the gate of a landing asks it of the commit the landing stands on. Where git, the commit or its baseline is not
// there, it says so and judges nothing by it. The first count, which "recorded" keeps, is pinned in that test.
//
// Exit 0: no file holds more than the baseline allows, and --since found nothing raised. 1: otherwise. 2: a wrong
// call.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RULES, isCounted, isGenerated, placesOf, countsOf, census, compare, newPlaces, movedOf, overSums, byLine, sumsOf, tighten, deal, raisedSince, sinceWords, sidesOf, lowerOf, firstBaseline, baselineText, table, report, why } from './lib/by-case.mjs';

const self = fileURLToPath(import.meta.url);
let root = path.join(path.dirname(self), '..'), baselineFile = '';
const opt = { json: false, why: [], tighten: false, deal: false, all: false, init: false, at: '', since: '' };
const stop = (words) => { console.error(words); process.exit(2); };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const value = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) stop(`${a} needs a value (node tools/by-case.mjs --help)`); return v; };
  if (a === '--json') opt.json = true;
  else if (a === '--why') opt.why.push(value());
  else if (a === '--tighten') opt.tighten = true;
  else if (a === '--deal') opt.deal = true;
  else if (a === '--all') opt.all = true;
  else if (a === '--init') opt.init = true;
  else if (a === '--at') opt.at = value();
  else if (a === '--since') opt.since = value();
  else if (a === '--root') root = path.resolve(value());
  else if (a === '--baseline') baselineFile = path.resolve(value());
  else if (a === '-h' || a === '--help') {
    const head = fs.readFileSync(self, 'utf8').split('\n').slice(1);
    console.log(head.slice(0, head.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  } else stop(`unknown argument ${a} (node tools/by-case.mjs --help)`);
}
if (!baselineFile) baselineFile = path.join(root, 'test', 'by-case-baseline.json');
if (opt.at && (opt.tighten || opt.deal || opt.init || opt.since)) stop('--at only counts: a baseline is made, tightened, dealt and set against an earlier one from the files of a tree');
if (opt.since && opt.init) stop('--init makes the first baseline: there is no earlier one to set it against');
if (opt.tighten + opt.deal + opt.init > 1) stop('--init makes the first baseline, --tighten lowers one and --deal deals one again: one of them at a time');
if (opt.all && !opt.deal) stop('--all goes with --deal: it deals the places that were not found leaving another file too (node tools/by-case.mjs --help)');
const fromRoot = (p) => { const r = path.relative(root, p); return r && !r.startsWith('..') && !path.isAbsolute(r) ? r.split(path.sep).join('/') : p; };
const baselinePath = fromRoot(baselineFile);
const git = (args) => { const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); return r.status === 0 ? r.stdout : null; };
const today = () => { const d = new Date(), two = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };   // (the day here, not in Greenwich)

/** The files of the tree: src/*.js as they stand on the disk, committed or not. */
function readTree() {
  const dir = path.join(root, 'src');
  if (!fs.existsSync(dir)) return [];
  const isFile = (f) => { const s = fs.statSync(path.join(dir, f), { throwIfNoEntry: false }); return !!s && s.isFile(); };
  return fs.readdirSync(dir).filter((f) => isCounted(`src/${f}`) && isFile(f)).map((f) => [`src/${f}`, fs.readFileSync(path.join(dir, f), 'utf8')]);
}

/** The same files as a commit holds them, out of git's own store: no checkout, and the tree here is not touched. */
function readCommit(commit) {
  const ls = git(['ls-tree', '-z', commit, 'src/']);
  if (ls === null) stop(`git knows no commit "${commit}" in ${root}`);
  const blobs = [];
  for (const entry of ls.split('\0')) { const m = /^\d+ blob ([0-9a-f]+)\t(.+)$/s.exec(entry); if (m && isCounted(m[2])) blobs.push({ file: m[2], sha: m[1] }); }
  if (!blobs.length) return [];
  const r = spawnSync('git', ['-C', root, 'cat-file', '--batch'], { input: `${blobs.map((b) => b.sha).join('\n')}\n`, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] });
  if (r.status !== 0) stop(`git did not give the files of ${commit}`);
  const texts = [];
  let at = 0;
  for (const b of blobs) {
    // (each answer: "<name> blob <bytes>", a line end, the bytes, a line end)
    const end = r.stdout.indexOf(10, at), head = r.stdout.toString('utf8', at, end).split(' '), size = Number(head[2]);
    if (end < 0 || head[0] !== b.sha || head[1] !== 'blob' || !Number.isInteger(size)) stop(`git did not give ${b.file} of ${commit}`);
    texts.push([b.file, r.stdout.toString('utf8', end + 1, end + 1 + size)]);
    at = end + 1 + size + 1;
  }
  return texts;
}

const BACK = 40;   // how many versions of one file are asked of git, going back
const versions = new Map();   // (a file's places at a commit, kept: a file that is over in two kinds is read once)

/** A file's places as a commit holds it: none where the commit has no such file, or git has no such commit. */
function placesAt(commit, file) {
  const key = `${commit} ${file}`;
  if (!versions.has(key)) versions.set(key, placesOf(git(['show', `${commit}:./${file}`]) || ''));
  return versions.get(key);
}

/**
 * For a file and kind that is over: the lines that are new. They are the ones that the newest version of the file
 * which kept within the baseline does not hold: the committed one when the change is not committed yet, or else an
 * earlier one, and then the commit after it is the one that brought them. `fresh` is the same as places, and `before`
 * the commit the tree stood at before they came; both are for moves() and are not printed.
 */
function newLines(o) {
  const every = () => ({ lines: byLine(o.places), told: o.allowed ? 'none' : 'all', since: null });
  const log = git(['log', '-n', String(BACK), '--format=%H%x09%h%x09%s', '--', o.file]);
  if (log === null) return every();                              // no git, or no repository around this tree
  const commits = log.split('\n').filter(Boolean).map((l) => { const [sha, commit, ...s] = l.split('\t'); return { sha, commit, subject: s.join('\t') }; });
  let then = null, after = null;
  for (const c of commits) {
    const places = placesAt(c.sha, o.file);                      // (a commit that took the file away holds nothing of it)
    if (places[o.kind].length <= o.allowed) { then = places; break; }
    after = c;
  }
  if (then === null) { if (commits.length >= BACK) return every(); then = placesOf(''); }   // (before its first commit the file held nothing)
  const fresh = newPlaces(o.places, then[o.kind]);
  return { lines: byLine(fresh), told: 'git', since: after ? { commit: after.commit, subject: after.subject } : null, fresh, before: after ? `${after.sha}^` : 'HEAD' };
}

const depths = new Map();
/** How many commits a commit stands on, itself counted: of two commits on one line of history, the later has more. */
function depthOf(commit) {
  if (!depths.has(commit)) { const n = Number((git(['rev-list', '--count', commit]) || '').trim()); depths.set(commit, Number.isInteger(n) ? n : 0); }
  return depths.get(commit);
}

/**
 * Which of the new lines only moved. For every file and kind that is over, and whose new lines git could tell: how
 * many of them stand on a line that another file of the tree lost in the same change, by the line's words. The other
 * file is one that holds fewer places of the kind than the baseline allows it, or is gone; what it lost is what it
 * held at the commit before the new lines came (the last commit, when they are not committed yet) and holds no more.
 * Sets `moved` and `from` on the entry. A line that left once answers once, whatever commits brought its copies: two
 * files that took a copy each, in two commits, of a line that left once are one move and one copy. A line that left
 * one commit earlier than it arrived is not found, nor is one that was reworded on its way: both read as new.
 */
function moves(v, c) {
  const lost = new Map();   // (what the files of a kind lost since a commit: asked once)
  const asked = v.over.filter((o) => o.fresh).map((o) => {
    const key = `${o.before} ${o.kind}`;
    if (!lost.has(key)) lost.set(key, v.under.filter((u) => u.kind === o.kind).map((u) => ({ file: u.file, places: newPlaces(placesAt(o.before, u.file)[o.kind], c.files[u.file] ? c.files[u.file][o.kind] : []) })));
    return { o, left: lost.get(key) };
  });
  // (what answers out of one commit's pool is taken out of the kind's other pools too, so that a line answers once in
  //  all of them. The file whose lines came last asks first: it may take only what left after them, and a file whose
  //  lines came earlier then finds what left between the two. Files whose lines came in one commit ask by their names)
  if (new Set(asked.map((a) => a.o.before)).size > 1) asked.sort((x, y) => depthOf(y.o.before) - depthOf(x.o.before));
  for (const { o, left } of asked) {
    const also = [...new Set(asked.filter((a) => a.o.kind === o.kind && a.left !== left).map((a) => a.left))].flat();
    Object.assign(o, movedOf(o.fresh, left.filter((l) => l.file !== o.file), also));
  }
}

/**
 * The baseline as an earlier commit holds it, for --since: read at the commit that this tree and the named one both
 * come from, so that a branch which has not yet taken that commit's newer, lower baseline is not said to have raised
 * anything. For HEAD that is the last commit itself. { commit, asked: true, at, baseline }, or { commit, asked: false,
 * why } where git, the commit or the file is not there. A name that git does not know is a wrong call.
 */
function baselineSince(commit) {
  const no = (why) => ({ commit, asked: false, why }), head = () => git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']) !== null;
  if (path.isAbsolute(baselinePath)) return no(`${baselinePath} is not a file of this tree`);
  if (!head()) return no('there is no git, or no commit of this tree, to ask');
  let at = 'HEAD';
  if (commit !== 'HEAD') {
    const sha = git(['rev-parse', '--verify', '--quiet', `${commit}^{commit}`]);
    if (sha === null) stop(`git knows no commit "${commit}" in ${root}`);
    at = (git(['merge-base', sha.trim(), 'HEAD']) || '').trim().slice(0, 7);
    if (!at) return no(`git knows no commit that this tree and ${commit} both come from`);
  }
  const text = git(['show', `${at}:./${baselinePath}`]);
  if (text === null) return no(`the commit ${at} holds no ${baselinePath}`);
  let b = null;
  try { b = JSON.parse(text); } catch { /* (said below) */ }
  if (!b || typeof b.files !== 'object' || !b.files || Array.isArray(b.files)) return no(`${baselinePath} of the commit ${at} does not read as a baseline`);
  return { commit, asked: true, at, baseline: b };
}

/** JSON that also reads: a key to a line, and each entry of a long list or table on a line of its own. */
function jsonText(o) {
  const one = (x) => JSON.stringify(x);
  const value = (x) => {
    if (!x || typeof x !== 'object' || one(x).length <= 110) return one(x);
    return Array.isArray(x) ? `[\n${x.map((e) => `  ${one(e)}`).join(',\n')}\n ]` : `{\n${Object.entries(x).map(([k, e]) => `  ${one(k)}: ${one(e)}`).join(',\n')}\n }`;
  };
  return `{\n${Object.entries(o).map(([k, x]) => ` ${one(k)}: ${value(x)}`).join(',\n')}\n}`;
}

function main() {
  const texts = opt.at ? readCommit(opt.at) : readTree();
  if (!texts.length) stop(`no src/*.js ${opt.at ? `in ${opt.at}` : `under ${root}`}: nothing was counted`);
  const c = census(texts);
  const whyFiles = [...new Set(opt.why.flatMap((w) => {
    if (w === 'all') return Object.keys(c.files).filter((f) => countsOf(c.files[f]).all);
    const names = [w.replace(/^\.\//, ''), `src/${path.basename(w)}`, fromRoot(path.resolve(w))], file = names.find((t) => c.files[t]), made = names.find(isGenerated);
    if (!file) stop(made ? `${made} is written by the build (GENERATED in tools/build.mjs): the census does not read it. The geo worker's bundle is counted in its modules of src/, and the lists of data are made from cards/ and data/` : `${w} is not one of the ${c.read} files that were read (src/*.js)`);
    return [file];
  }))];

  if (opt.init) {
    if (fs.existsSync(baselineFile)) stop(`${baselinePath} is there already, and a number in it is never raised: --tighten lowers it`);
    const b = firstBaseline(c, { at: today(), build: (git(['rev-parse', '--short', 'HEAD']) || '').trim() });
    fs.mkdirSync(path.dirname(baselineFile), { recursive: true });
    fs.writeFileSync(baselineFile, baselineText(b));
    console.log(`${baselinePath}: ${b.recorded.total} places in ${Object.keys(b.files).length} files (print ${b.recorded.print}, device ${b.recorded.device}, chart ${b.recorded.chart})`);
    return 0;
  }

  let baseline = null, tightened = '', text = '';
  if (!opt.at) {
    if (!fs.existsSync(baselineFile)) stop(`no ${baselinePath}: --init makes the first one`);
    text = fs.readFileSync(baselineFile, 'utf8');
    let merged = false;
    try { baseline = JSON.parse(text); } catch (e) {
      // (a merge that git could not finish leaves both sides in the file: together they are the lower number of each)
      const two = sidesOf(text);
      try { baseline = two ? lowerOf(JSON.parse(two.ours), JSON.parse(two.theirs)) : null; } catch { baseline = null; }
      if (!baseline) stop(`${baselinePath} does not read as JSON: ${e.message}`);
      if (!opt.tighten) stop(`${baselinePath} holds the marks of a merge that did not go through. node tools/by-case.mjs --tighten puts its two sides together: the lower number of each, and today's count where that is lower still`);
      merged = true;
    }
    if (!baseline || typeof baseline.files !== 'object' || !baseline.files || Array.isArray(baseline.files)) stop(`${baselinePath} has no "files"`);
    if (opt.tighten) {
      const before = compare(c, baseline), next = tighten(baseline, c), nextText = baselineText(next), zero = { print: 0, device: 0, chart: 0 };
      // (a line that a hand wrote as null, 0 or "" allows nothing, and the file may have no row: it allows none of any kind)
      const took = before.allowed.all - sumsOf(next).all, files = Object.keys(baseline.files).filter((f) => JSON.stringify((before.rows.find((r) => r.file === f) || {}).allowed || zero) !== JSON.stringify(next.files[f] || zero)).length;
      // (a kind in which a file is over is left as it is: what its other files hold fewer may be what moved)
      const held = [...new Set(before.over.map((o) => o.kind))].filter((kind) => before.under.some((u) => u.kind === kind));
      if (nextText !== text) fs.writeFileSync(baselineFile, nextText);
      baseline = next;
      tightened = `${baselinePath}: ${merged ? 'the two sides of the merge put together, the lower number of each; ' : ''}${took ? `${took} place${took === 1 ? '' : 's'} taken out in ${files} file${files === 1 ? '' : 's'}; it allows ${sumsOf(next).all} now`
        : nextText !== text && !merged ? 'no number changed; written again as the tool writes it (one file to a line, in order, and the tool\'s words of "about")' : 'nothing to tighten'}${held.length ? `; nothing of ${held.join(' or ')} was lowered while a file is over in it` : ''}`;
    }
  }
  let v = compare(c, baseline), before = null, dealt = '';
  for (const o of v.over) Object.assign(o, newLines(o));
  moves(v, c);
  if (opt.deal) {
    const d = deal(baseline, c), was = sumsOf(baseline), sums = overSums(v), one = sums.fresh === 1;
    if (d.rose.length) {
      dealt = `${baselinePath}: NOT dealt again. A deal gives every file today's count and adds nothing, and the tree holds more than the baseline allows in all its files: ${d.rose.map((r) => `${r.kind} ${r.holds}, allowed ${r.allowed}`).join('; ')}. What was added is taken out first; places that only moved leave each kind's sum as it was.`;
    } else if (sums.fresh && !opt.all) {
      // (the ways a place that moved is not found, each where it applies: git was asked for a file that holds a new one, or it was not)
      const fresh = v.over.filter((o) => overSums({ over: [o], excess: o.now - o.allowed }).fresh), how = [
        fresh.some((o) => Number.isInteger(o.moved)) ? 'the move reworded the line, or took it out of its file in a commit before the one that brought it in (a move made in two commits, taken out first)' : '',
        fresh.some((o) => !Number.isInteger(o.moved)) ? 'git could not be asked' : '',
      ].filter(Boolean).join(', or ');
      dealt = `${baselinePath}: NOT dealt again. Of the ${v.excess} place${v.excess === 1 ? '' : 's'} that stand${v.excess === 1 ? 's' : ''} over, ${sums.fresh} ${one ? 'was' : 'were'} not found on a line that left another file: by that ${one ? 'it is' : 'they are'} new, and a deal adds nothing. Take ${one ? 'it' : 'them'} out. Where ${how}, a lane says in its report which places moved, and from where, and --deal --all deals on the word of the one who runs it that every one of them moved.`;
    } else {
      const nextText = baselineText(d.baseline), named = Object.keys(d.baseline.files).filter((f) => !baseline.files[f]), gone = Object.keys(baseline.files).filter((f) => !d.baseline.files[f]);
      if (nextText !== text) fs.writeFileSync(baselineFile, nextText);
      if (v.over.length) before = report(v, { baselinePath });
      dealt = nextText === text ? `${baselinePath}: nothing to deal: every file's line is its count of today`
        : `${baselinePath}: dealt again: today's count for each of ${Object.keys(d.baseline.files).length} files${named.length ? `; newly named: ${named.join(', ')}` : ''}${gone.length ? `; named no more: ${gone.join(', ')}` : ''}; it allows ${sumsOf(d.baseline).all} now, and allowed ${was.all}.${v.over.length ? ` Of the ${v.excess} place${v.excess === 1 ? '' : 's'} that stood over, ${sums.moved} stood on lines that left another file${sums.fresh ? ` and ${sums.fresh} did not: ${one ? 'it was' : 'they were'} dealt on the word of the one who ran this that ${one ? 'it' : 'they'} moved` : ''}.` : ''}`;
      baseline = d.baseline;
      v = compare(c, baseline);
    }
  }
  const words = report(v, { baselinePath });
  // (--since: the baseline as it stands now, after a --tighten or a --deal of this run, against that commit's)
  const since = opt.since ? baselineSince(opt.since) : null;
  if (since && since.asked) since.raised = raisedSince(baseline, since.baseline, c);
  const raised = !!since && since.asked && since.raised.sums.length + since.raised.files.length > 0;
  if (since) words.push(...sinceWords(since, { baselinePath }));

  if (opt.json) {
    const counts = (plan) => Object.fromEntries(v.rows.filter((r) => r.plan === plan && r.all).map((r) => [r.file, { print: r.print, device: r.device, chart: r.chart }]));
    console.log(jsonText({
      tree: opt.at || 'the files here',
      read: v.read,
      rules: Object.fromEntries(Object.entries(RULES).map(([kind, rule]) => [kind, rule.source])),
      files: counts(false),
      plan: counts(true),
      total: v.now,
      planTotal: v.plan,
      share: v.share,
      judged: v.judged,
      baseline: v.judged ? baselinePath : null,
      allowed: v.judged ? v.allowed : null,
      over: v.over.map(({ places, fresh, before, ...o }) => o),
      under: v.under,
      excess: v.excess,
      slack: v.slack,
      ...(tightened ? { tightened } : {}),
      ...(dealt ? { dealt } : {}),
      ...(before ? { before } : {}),
      ...(since ? { since: (({ baseline: b, ...rest }) => rest)(since) } : {}),
      ...(whyFiles.length ? { places: Object.fromEntries(whyFiles.map((f) => [f, c.files[f]])) } : {}),
      report: words,
    }));
  } else if (whyFiles.length) {
    const allowedOf = (file) => (v.rows.find((r) => r.file === file) || {}).allowed || null;
    for (const f of whyFiles) for (const l of why(f, c.files[f], { allowed: allowedOf(f), judged: v.judged })) console.log(l);
    console.log(`\n${words[0]}`);
    if (since) for (const l of sinceWords(since, { baselinePath })) console.log(l);
  } else {
    for (const l of table(v)) console.log(l);
    console.log('');
    if (before) { console.log('before the deal:'); for (const l of before) console.log(`  ${l}`); console.log('after it:'); }
    for (const l of words) console.log(l);
  }
  if ((tightened || dealt) && !opt.json) console.log(tightened || dealt);
  return v.over.length || raised ? 1 : 0;
}

// (the code is set and the command left to end by itself, so that a long answer into a pipe is not cut short)
process.exitCode = main();
