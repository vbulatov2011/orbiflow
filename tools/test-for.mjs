#!/usr/bin/env node
// test-for.mjs — the part of the tests a change needs: the unit files that reach the changed files, the browser
// sections of their areas with the smoke, and the four folder scanners; and what it leaves out, and why. His word,
// Sun 13 Dec 2026, 13:13: "I want testing to be more modular so that I can do more work while running a smaller
// part of the test suite."
//
//   node tools/test-for.mjs                  what the change since the merge-base of HEAD and origin/main needs:
//                                            printed, nothing run (as --dry)
//   node tools/test-for.mjs --run            the same, run: the unit files by node --test, then the sections through
//                                            tools/ratchet.mjs (it builds the page, or reuses a build of the same source)
//   node tools/test-for.mjs --units          the unit files alone (and the scanners): enough for a commit in progress
//   node tools/test-for.mjs --smoke          the smoke: its 17 sections and 30 unit files, which touch every area
//   node tools/test-for.mjs --area fluid,ui  those areas' sections (home and also) and the smoke, with the unit files
//                                            that reach their files
//   node tools/test-for.mjs --base <rev>     the change since <rev> (committed or not, files not yet added included)
//   node tools/test-for.mjs <file> ...       as if these files had changed
//   node tools/test-for.mjs --dry            print only (it wins over --run)
//   node tools/test-for.mjs --json           the choice as JSON
//   node tools/test-for.mjs --jobs <n>       the ratchet's workers
//   node tools/test-for.mjs --times <file>   the sections' seconds, for the estimates: a saved run of tools/check.mjs
//                                            or tools/ratchet.mjs, or a table with sectionId and seconds columns
//   node tools/test-for.mjs --history <n> [--of <rev>] [--times <file>]    the last n commits of <rev> (first parents;
//                                            default origin/main) put through today's map and graph: how many needed
//                                            no section, how many everything, and what share the others needed
//   node tools/test-for.mjs --replay <commit> --caught-by <what> ...    a commit that broke a check, its own change (to
//                                            its first parent) in its own tree, through this selector and today's map:
//                                            what it would have chosen, and whether what caught the fault was among it.
//                                            <what>: a unit file, a section's id (sec:...), or words of a section's name
//                                            (words that match several sections are caught only when each was chosen);
//                                            --caught-by again for each catcher, --replay again for each commit
//   node tools/test-for.mjs --replay <file>  the same for a list: a line each, the commit and its catchers, apart by
//                                            tabs (or by spaces where no catcher holds one); a line that begins with
//                                            '#' is a comment. Exit 1 when a catcher was left out
//
// What it takes (tools/test-areas.json says what each file is; tools/lib/test-graph.mjs has the rules):
//   a file the page is built from        the unit files that reach it; its area's sections (home and also) and the smoke
//   tools/check.mjs                      the unit files that reach it; the sections its changed lines stand in, the ones
//                                        that use a name those lines declare, and the smoke; its head (the harness)
//                                        and its runner: everything
//   a file of sections, tools/check/<area>/<name>.mjs (the split)   the unit files that reach it; the sections it
//                                        registers, and the smoke (not its whole area)
//   a helper, tools/check/helpers/       as another tool: the sections whose files import it, through the graph, and
//                                        the smoke (while the map has the helpers in the spine: everything)
//   tools/check/harness.mjs, tools/check/sections.mjs (the registry)   the spine's: everything
//   a test, the collector, jerk-daily, tools/perf, a document      the unit files that reach it; no section
//   another tool                         the unit files that reach it; the smoke
//   any file a section's code in node reaches     also that section: its own statement, or a helper it uses (of the
//                                        head, between sections or of the runner, through every chain of names),
//                                        imports, runs, reads or lists it, or imports or runs a file that reaches it
//   a file deleted, or renamed (its old name)     as if it had changed: the edges that name it stand, so what imports,
//                                        runs, reads or lists it comes (its new name is a file of its own)
//   the spine, a file the map does not know, four areas and more   everything
// The four folder scanners run every time. Anything less than everything is partial: the whole gate (npm run gate)
// is still owed before a build is stamped, before a lane lands, and each night.
//
// Exit 0: what ran passed (or nothing ran). 1: a unit file or a section failed. 2: a wrong call or an invalid run.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  graphOf, treeOf, withGone, unitsFor, readMap, kindOf, outlineOfCheck, idsByName, sectionReachOf, sectionsReaching, sectionWhy, selectFor,
  sectionUnitsOf, idsOfSections, homesOf, areasOfSection, isUnitFile, MAP_FILE,
} from './lib/test-graph.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);   // (node --test runs this file too: its name is test-*.mjs)
const self = fileURLToPath(import.meta.url), ROOT = path.join(path.dirname(self), '..');
class Stop extends Error {}
const stop = (words) => { throw new Stop(words); };
/** Whatever was written to stdout, gone out (before a child writes to the same place, and before leaving). */
const flushed = () => new Promise((resolve) => process.stdout.write('', resolve));

function optionsOf(argv) {
  const opt = { run: false, dry: false, json: false, units: false, smoke: false, area: [], base: '', jobs: '', times: '', history: 0, of: 'origin/main', replay: [], files: [], help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) stop(`${a} needs a value (node tools/test-for.mjs --help)`); return v; };
    if (a === '--replay') opt.replay.push({ spec: value(), catchers: [] });
    else if (a === '--caught-by') { const v = value(); if (!opt.replay.length) stop('--caught-by names what caught the commit of the --replay before it'); opt.replay[opt.replay.length - 1].catchers.push(v); }
    else if (a === '--run') opt.run = true;
    else if (a === '--dry') opt.dry = true;
    else if (a === '--json') opt.json = true;
    else if (a === '--units') opt.units = true;
    else if (a === '--smoke') opt.smoke = true;
    else if (a === '--area') opt.area.push(...value().split(',').map((x) => x.trim()).filter(Boolean));
    else if (a === '--base') opt.base = value();
    else if (a === '--jobs' || a === '-j') opt.jobs = value();
    else if (a === '--times') opt.times = path.resolve(value());
    else if (a === '--history') opt.history = Number(value());
    else if (a === '--of') opt.of = value();
    else if (a === '-h' || a === '--help') opt.help = true;
    else if (a.startsWith('-')) stop(`unknown argument ${a} (node tools/test-for.mjs --help)`);
    else opt.files.push(a);
  }
  if ([opt.units, opt.smoke, opt.area.length > 0, opt.history > 0, opt.replay.length > 0].filter(Boolean).length > 1) stop('--units, --smoke, --area, --history and --replay are each a choice of their own');
  if (Number.isNaN(opt.history) || opt.history < 0) stop('--history needs a number of commits');
  if (opt.replay.length && (opt.run || opt.files.length || opt.base)) stop('--replay runs nothing and takes no files and no --base: each commit is its own change');
  return opt;
}

const git = (...args) => {
  const r = spawnSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  return r.status === 0 ? r.stdout : null;
};
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

/** The sections tools/check.mjs registers, as --list-json gives them, or null. */
function listed() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs'), '--list-json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  if (r.status !== 0) return null;
  try { return JSON.parse(r.stdout); } catch { return null; }
}

/** Files and statuses between two trees (a rename gives both its names), from `git diff --name-status`. */
function namesOf(out) {
  const files = new Set();
  for (const line of (out || '').split('\n').filter(Boolean)) {
    const parts = line.split('\t');
    for (const f of parts.slice(1)) files.add(f);
  }
  return [...files];
}

/** git's hunks (-U0) of one file: [{ oldStart, oldCount, newStart, newCount }]. */
function hunksOf(diff) {
  const out = [];
  for (const m of (diff || '').matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    out.push({ oldStart: Number(m[1]), oldCount: m[2] === undefined ? 1 : Number(m[2]), newStart: Number(m[3]), newCount: m[4] === undefined ? 1 : Number(m[4]) });
  }
  return out;
}

/** The sections' seconds by id, from a saved run's section records or a table with sectionId and seconds columns. */
function timesOf(file) {
  if (!file) return null;
  if (!fs.existsSync(file)) stop(`no such file: ${file}`);
  const text = fs.readFileSync(file, 'utf8'), out = new Map();
  for (const line of text.split('\n')) {
    if (!line.startsWith('@@orbiflow-section-v1 ')) continue;
    try { const r = JSON.parse(line.slice('@@orbiflow-section-v1 '.length)); if (r.sectionId && Number.isFinite(r.ms) && !out.has(r.sectionId)) out.set(r.sectionId, r.ms / 1000); } catch {}
  }
  if (out.size) return out;
  const rows = text.split('\n').filter(Boolean).map((l) => l.split('\t'));
  const head = rows.shift() || [], id = head.indexOf('sectionId'), sec = head.indexOf('seconds');
  if (id < 0 || sec < 0) stop(`${file}: neither a run's section records nor a table with sectionId and seconds columns`);
  for (const r of rows) if (r[id] && Number.isFinite(Number(r[sec]))) out.set(r[id], Number(r[sec]));
  return out;
}

// ------------------------------------------------------------------------------------------------ a commit replayed
// (the lane `enough` of the tests' spec: main-check's culprits replayed through the selector. A commit that broke a
// check is put through this selector and today's map as it stood: its own change, in its own tree, with the sections
// its own tools/check.mjs registered; the question is whether `npm run t` would have run what caught it.)

/** A section's id as tools/lib/ratchet.mjs's sectionIdOf makes it from its name (for a tree older than --list-json). */
const idOfName = (name) => `sec:${crypto.createHash('sha256').update(String(name)).digest('hex').slice(0, 12)}`;

/** The commits and their catchers: each --replay with its --caught-by, or the lines of a file each names. */
function replayList(items) {
  const out = [];
  for (const { spec, catchers } of items) {
    const file = path.resolve(spec);
    if (catchers.length || !fs.existsSync(file) || !fs.statSync(file).isFile()) { out.push({ spec, catchers }); continue; }
    for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const parts = (line.includes('\t') ? line.split('\t') : line.split(/ +/)).map((s) => s.trim()).filter(Boolean);
      out.push({ spec: parts[0], catchers: parts.slice(1) });
    }
  }
  return out;
}

/** A commit's tree in a folder of its own: its files written, but for docs/, whose names the tree holds unwritten (the graph names them and parses none). */
function treeOfCommit(commit, dir) {
  const tar = spawnSync('git', ['-C', ROOT, 'archive', '--format=tar', commit, '--', '.', ':(exclude)docs'], { maxBuffer: 1 << 30, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  if (tar.status !== 0) stop(`git archive ${commit}: ${String(tar.stderr || '').trim().split('\n')[0]}`);
  const x = spawnSync('tar', ['-x', '-f', '-', '-C', dir], { input: tar.stdout, maxBuffer: 1 << 26 });
  if (x.status !== 0) stop(`tar, for ${commit}: ${String(x.stderr || '').trim().split('\n')[0]}`);
  const tree = treeOf(dir);
  for (const f of (git('ls-tree', '-r', '--name-only', commit, '--', 'docs') || '').split('\n').filter(Boolean)) {
    tree.files.add(f);
    for (let d = path.posix.dirname(f); d !== '.' && !tree.dirs.has(d); d = path.posix.dirname(d)) tree.dirs.add(d);
  }
  return tree;
}

/**
 * The sections a tree's tools/check.mjs registers: by --list-json where it has it; else by --list, their ids made from
 * their names as they were then; else null. (An older tools/check.mjs took an option it did not know for none and ran
 * every section in a browser: it is asked only what its text shows it answers, and stopped after two minutes.)
 */
function listedIn(dir) {
  const file = path.join(dir, 'tools', 'check.mjs');
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  const json = text.includes("'--list-json'"), names = text.includes("'--list'");
  if (!json && !names) return null;
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [file, json ? '--list-json' : '--list'], { cwd: dir, encoding: 'utf8', env, maxBuffer: 1 << 26, timeout: 120000, killSignal: 'SIGKILL' });
  if (r.status !== 0) return null;
  if (!json) return r.stdout.split('\n').filter(Boolean).map((name) => ({ id: idOfName(name), name }));
  try { return JSON.parse(r.stdout); } catch { return null; }
}

/** One commit replayed in the folder `dir`: what the selector chooses for its change, and each catcher's fate. */
function replayOne({ commit, parent, files, catchers, dir, map, homesToday }) {
  const tree = treeOfCommit(commit, dir);
  const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
  const listed = listedIn(dir);
  const graph = graphOf(dir, { tree: withGone(tree, files), read });
  const checkText = tree.files.has('tools/check.mjs') ? read('tools/check.mjs') : '';
  const outline = checkText ? outlineOfCheck(checkText) : null;
  const ids = outline && listed ? idsOfSections(sectionUnitsOf({ outline, tree, read }), listed) : null;
  const reach = checkText ? sectionReachOf(checkText, graph, outline) : { outline: null, of: new Map(), files: new Map(), dirs: new Map() };
  // (a section in a file of tools/check/<area>/ has its folder for its home; one still in its tools/check.mjs, the home
  // its id has today, or where no section has that id today (taken out or renamed since), the home the commit's own map
  // gave it while the map kept homes (its `sections`, home first))
  let homesThen = [];
  try { const own = JSON.parse(read(MAP_FILE)); if (own && own.sections) homesThen = Object.entries(own.sections).filter(([, l]) => Array.isArray(l) && l[0]).map(([id, l]) => [id, l[0]]); } catch {}
  const homesGiven = new Map([...homesThen, ...(homesToday || [])]);
  const ctx = { map, graph, listed: listed || [], sections: { reach, ids }, ...(homesGiven.size ? { homes: homesGiven } : {}) };
  if (checkText && files.includes('tools/check.mjs')) {
    const before = parent ? git('show', `${parent}:tools/check.mjs`) : null;
    ctx.check = { outline, ids, before: before ? outlineOfCheck(before) : null, hunks: hunksOf(git('diff', '-U0', parent || EMPTY_TREE, commit, '--', 'tools/check.mjs')) };
  }
  let sel = selectFor(ctx, files);
  if (!listed && !sel.whole && (sel.sections.ids.size || files.some((f) => kindOf(map, f).kind !== 'noPage'))) {
    sel = { ...sel, whole: true, why: 'its tools/check.mjs could not list its sections', units: { all: true, files: new Map() }, sections: { all: true, ids: new Map() } };
  }
  const homes = new Map([...homesGiven, ...homesOf(ids)]);
  const areasOf = (id) => areasOfSection(map, id, homes.get(id));
  const homeless = (listed || []).filter((s) => !areasOf(s.id).length).length;
  const fate = catchers.map((c) => {
    if (isUnitFile(c)) {
      const there = tree.files.has(c);
      const why = !there ? '' : sel.units.all ? `everything: ${sel.why}` : sel.units.files.get(c) || '';
      return { catcher: c, kind: 'unit', there, caught: Boolean(why), why: why || (there ? 'its run reaches none of the changed files, by the graph' : 'no such unit file in that tree') };
    }
    if (!listed) return { catcher: c, kind: 'section', there: null, caught: sel.sections.all, why: sel.sections.all ? `everything: ${sel.why}` : 'its tools/check.mjs could not list its sections' };
    const like = listed.filter((s) => (c.startsWith('sec:') ? s.id === c : s.name.includes(c)));
    if (!like.length) return { catcher: c, kind: 'section', there: false, caught: false, why: 'no such section in that tree' };
    // (words may match several sections, and the one that caught the fault may be any of them: each is judged, and the
    // catcher is caught only when every one was chosen; the words say how many matched and which were left out. The
    // review of Mon 14 Dec 2026, S3: one chosen had made them all caught)
    const matches = like.map((s) => {
      const chosen = sel.sections.all || sel.sections.ids.has(s.id), areas = areasOf(s.id);
      return { id: s.id, name: s.name, areas, chosen, why: chosen ? (sel.sections.all ? `everything: ${sel.why}` : sel.sections.ids.get(s.id)) : `its areas ${areas.join(', ') || 'none (no home)'}; the change's ${[...sel.areas].join(', ') || 'none'}; no section's code in node reaches a changed file of it` };
    });
    const left = matches.filter((m) => !m.chosen), areas = [...new Set(matches.flatMap((m) => m.areas))];
    const short = (name) => (name.length > 60 ? `${name.slice(0, 60)}...` : name);
    const why = matches.length === 1 || sel.sections.all ? matches[0].why
      : !left.length ? `${matches.length} sections match its words, each chosen: ${matches.map((m) => `${m.id} by ${m.why}`).join('; ')}`
        : `${matches.length} sections match its words, ${left.length} left out: ${left.map((m) => `${m.id} "${short(m.name)}" (${m.why})`).join('; ')}; a section's id, or more of its words, judges the one that caught it`;
    return { catcher: c, kind: 'section', ids: like.map((s) => s.id), names: like.map((s) => s.name), areas, there: true, caught: !left.length, why, matches };
  });
  return {
    files, whole: sel.whole, why: sel.why, areas: [...sel.areas].sort(), notes: sel.notes,
    units: { all: sel.units.all, chosen: sel.units.all ? graph.units.length : sel.units.files.size, of: graph.units.length },
    sections: { all: sel.sections.all, chosen: sel.sections.all ? (listed || []).length : sel.sections.ids.size, of: (listed || []).length, listedBy: listed ? (checkText.includes("'--list-json'") ? '--list-json' : '--list') : null },
    homeless, catchers: fate,
  };
}

/** --replay: each commit of the list replayed (replayOne), said; exit 1 when a catcher that was in its tree was left out. */
function replay(opt, map, homesToday) {
  const list = replayList(opt.replay);
  if (!list.length) stop('--replay: no commit');
  const rows = [];
  for (const { spec, catchers } of list) {
    const commit = (git('rev-parse', '--verify', '-q', `${spec}^{commit}`) || '').trim();
    if (!commit) stop(`no such commit: ${spec}`);
    const parent = (git('rev-parse', '--verify', '-q', `${commit}^1`) || '').trim();
    const [date, subject] = (git('log', '-1', '--format=%cI%x1f%s', commit) || '').trim().split('\u001f');
    const files = namesOf(git('diff', '--name-status', '-M', parent || EMPTY_TREE, commit));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-replay-'));
    try {
      rows.push({ commit: commit.slice(0, 7), parent: parent ? parent.slice(0, 7) : null, date, subject, ...replayOne({ commit, parent, files, catchers, dir, map, homesToday }) });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  const all = rows.flatMap((r) => r.catchers);
  const summary = {
    commits: rows.length, catchers: all.length, caught: all.filter((c) => c.caught).length,
    leftOut: all.filter((c) => c.there !== false && !c.caught).length, notThere: all.filter((c) => c.there === false).length,
    whole: rows.filter((r) => r.whole).length,
  };
  if (opt.json) { console.log(JSON.stringify({ summary, rows }, null, 1)); return summary.leftOut ? 1 : 0; }
  console.log(`replay: ${rows.length} commit${rows.length === 1 ? '' : 's'}, each its own change in its own tree, through this selector and today's map`);
  for (const r of rows) {
    console.log(`\n${r.commit}  ${(r.date || '').slice(0, 16).replace('T', ' ')}  ${(r.subject || '').slice(0, 90)}`);
    console.log(`  the change: ${r.files.length} file${r.files.length === 1 ? '' : 's'}${r.files.length ? `: ${r.files.slice(0, 8).join(', ')}${r.files.length > 8 ? ', ...' : ''}` : ''}`);
    if (r.whole) console.log(`  chose: everything (${r.why}): unit files all ${r.units.of}; sections all ${r.sections.of}`);
    else console.log(`  chose: unit files ${r.units.chosen} of ${r.units.of}; sections ${r.sections.chosen} of ${r.sections.of}${r.areas.length ? ` (areas ${r.areas.join(', ')})` : ''}; partial`);
    if (r.homeless) console.log(`  (${r.homeless} section${r.homeless === 1 ? '' : 's'} of that tree with no home: no section has ${r.homeless === 1 ? 'its id' : 'their ids'} today, nor does its own map give one; chosen only by their code's reach, a changed line or the smoke)`);
    for (const c of r.catchers) console.log(`  ${c.catcher}: ${c.there === false ? 'not in that tree' : c.caught ? 'caught' : 'LEFT OUT'} (${c.why})`);
  }
  console.log(`\nin all: ${summary.caught} of ${summary.catchers} catchers chosen; ${summary.leftOut} left out; ${summary.notThere} not in their commit's tree; ${summary.whole} of ${summary.commits} commits chose everything`);
  return summary.leftOut ? 1 : 0;
}

async function main() {
  const opt = optionsOf(process.argv.slice(2));
  if (opt.help) {
    const head = fs.readFileSync(self, 'utf8').split('\n').slice(1);
    console.log(head.slice(0, head.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return 0;
  }
  const map = readMap(ROOT);
  const list = listed();
  const times = timesOf(opt.times);
  // what each section's code reaches in node, and its ids: the statements of tools/check.mjs that register sections and
  // the files of sections of tools/check/<area>/, as far as the split has gone (with no tools/check.mjs, no section
  // reaches anything; with one that cannot be read section by section, reach is null and the selector takes everything)
  const checkPath = path.join(ROOT, 'tools', 'check.mjs');
  const checkText = fs.existsSync(checkPath) ? fs.readFileSync(checkPath, 'utf8') : '';
  const outlineNow = checkText ? outlineOfCheck(checkText) : null;
  const treeNow = treeOf(ROOT);
  const sectionIds = outlineNow && list ? idsOfSections(sectionUnitsOf({ outline: outlineNow, tree: treeNow, read: (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8') }), list) : null;
  const homes = homesOf(sectionIds);
  if (opt.replay.length) return replay(opt, map, sectionIds ? homes : null);
  const sectionsOf = (g) => (checkText
    ? { reach: sectionReachOf(checkText, g, outlineNow), ids: sectionIds }
    : { reach: { outline: null, of: new Map(), files: new Map(), dirs: new Map() }, ids: new Map() });

  // ------------------------------------------------------------------------------------------------ the change
  // (read before the graph is made: a file the change deletes, or the old name of one it renames, stays in the graph's
  // tree, so that what imports, runs, reads or lists it comes as it would for a change of it; withGone)
  let changed = [], base = '', baseWords = '';
  if (opt.history) {
    // (the replay's commits are read below)
  } else if (opt.files.length) {
    changed = opt.files.map((f) => path.relative(ROOT, path.resolve(process.cwd(), f)).split(path.sep).join('/'));
    baseWords = `as if ${changed.length === 1 ? 'this file had' : `these ${changed.length} files had`} changed`;
  } else if (!opt.smoke && !opt.area.length) {
    if (opt.base) {
      base = (git('rev-parse', '--verify', '-q', `${opt.base}^{commit}`) || '').trim();
      if (!base) stop(`no such revision: ${opt.base}`);
      baseWords = `the change since ${opt.base} (${base.slice(0, 7)})`;
    } else {
      for (const up of ['origin/main', 'main']) {
        base = (git('merge-base', 'HEAD', up) || '').trim();
        if (base) { baseWords = `the change since ${base.slice(0, 7)}, where HEAD and ${up} part`; break; }
      }
      if (!base) { base = 'HEAD'; baseWords = 'the change not yet committed'; }
    }
    changed = [...new Set([...namesOf(git('diff', '--name-status', '-M', base)), ...(git('ls-files', '--others', '--exclude-standard') || '').split('\n').filter(Boolean)])].sort();
  }
  const graph = graphOf(ROOT, { tree: withGone(treeNow, changed) });
  const sections = sectionsOf(graph);

  // ------------------------------------------------------------------------------------------------ the replay
  if (opt.history) {
    if (!list) stop('node tools/check.mjs --list-json failed: no sections to replay against');
    const commits = (git('rev-list', '--first-parent', `-n${opt.history}`, opt.of) || '').split('\n').filter(Boolean);
    if (!commits.length) stop(`no commits of ${opt.of}`);
    const total = (ids) => (times ? ids.reduce((s, id) => s + (times.get(id) || 0), 0) : ids.length);
    const all = total(list.map((s) => s.id));
    const rows = [];
    for (const c of commits) {
      const parent = (git('rev-parse', '--verify', '-q', `${c}^1`) || '').trim() || EMPTY_TREE;
      const files = namesOf(git('diff', '--name-status', '-M', parent, c));
      // (what the sections reach is today's tools/check.mjs; the lines a commit changed in it are read in its own. A
      // commit that changed a name today's tree does not hold, deleted then or since, gets a graph of its own in which
      // that name stands, as the default path's does for a file it deletes)
      const goneHere = files.filter((f) => !treeNow.files.has(f) && !treeNow.dirs.has(f));
      const g = goneHere.length ? graphOf(ROOT, { tree: withGone(treeNow, goneHere) }) : graph;
      const ctx = { map, graph: g, listed: list, sections: g === graph ? sections : sectionsOf(g) };
      if (files.includes('tools/check.mjs')) {
        const now = git('show', `${c}:tools/check.mjs`), then = parent === EMPTY_TREE ? null : git('show', `${parent}:tools/check.mjs`);
        const outline = now ? outlineOfCheck(now) : null;
        ctx.check = { outline, ids: idsByName(outline, list), before: then ? outlineOfCheck(then) : null, hunks: hunksOf(git('diff', '-U0', parent, c, '--', 'tools/check.mjs')) };
      }
      const sel = selectFor(ctx, files);
      const ids = sel.sections.all ? list.map((s) => s.id) : [...sel.sections.ids.keys()];
      rows.push({
        commit: c.slice(0, 7), files: files.length, whole: sel.whole, why: sel.why, areas: [...sel.areas],
        units: sel.units.all ? 'all' : sel.units.files.size, sections: sel.sections.all ? 'all' : ids.length,
        share: ids.length ? total(ids) / all : 0,
      });
    }
    const run = rows.filter((r) => r.sections === 'all' || r.sections > 0), whole = rows.filter((r) => r.whole);
    const shares = run.map((r) => r.share).sort((a, b) => a - b);
    const at = (q) => shares[Math.min(shares.length - 1, Math.floor(q * shares.length))];
    const kinds = {};
    for (const r of whole) { const k = /is the spine's/.test(r.why) ? 'spine' : /four and more/.test(r.why) ? 'four areas or more' : /^tools\/check\.mjs/.test(r.why) ? 'the harness of tools/check.mjs' : 'not known to the map'; kinds[k] = (kinds[k] || 0) + 1; }
    const unitCounts = rows.filter((r) => r.units !== 'all').map((r) => r.units).sort((a, b) => a - b);
    const summary = {
      commits: rows.length, of: opt.of, first: rows[rows.length - 1].commit, last: rows[0].commit,
      noSection: rows.length - run.length, everything: whole.length, everythingBy: kinds, part: run.length - whole.length,
      share: { by: times ? 'seconds' : 'count of sections', median: at(0.5), mean: shares.reduce((s, x) => s + x, 0) / (shares.length || 1), q75: at(0.75) },
      unitFiles: { everything: rows.length - unitCounts.length, medianOfTheRest: unitCounts[Math.floor(unitCounts.length / 2)] ?? 0, of: graph.units.length },
    };
    if (opt.json) { console.log(JSON.stringify({ summary, rows }, null, 1)); return 0; }
    const pct = (x) => `${Math.round(100 * x)} %`;
    console.log(`${summary.commits} commits of ${opt.of} (${summary.first} to ${summary.last}), through today's map and graph:`);
    console.log(`  no section          ${summary.noSection}`);
    console.log(`  everything          ${summary.everything}${Object.keys(kinds).length ? ` (${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')})` : ''}`);
    console.log(`  a part              ${summary.part}`);
    if (run.length) console.log(`  of the ${run.length} that ran sections: median ${pct(summary.share.median)} of the sections' ${summary.share.by} (mean ${pct(summary.share.mean)}, three in four at most ${pct(summary.share.q75)})`);
    else console.log('  (none of them ran a section)');
    console.log(`  unit files: everything for ${summary.unitFiles.everything}; for the others a median of ${summary.unitFiles.medianOfTheRest} of ${summary.unitFiles.of}`);
    return 0;
  }

  // ------------------------------------------------------------------------------------------------ the choice
  const ctx = { map, graph, listed: list || [], sections };
  if (checkText) {
    const before = base ? git('show', `${base}:tools/check.mjs`) : null;
    ctx.check = {
      outline: outlineNow, ids: sections.ids, before: before ? outlineOfCheck(before) : null,
      hunks: changed.includes('tools/check.mjs') ? hunksOf(base ? git('diff', '-U0', base, '--', 'tools/check.mjs') : git('diff', '-U0', 'HEAD', '--', 'tools/check.mjs')) : [],
    };
    if (opt.files.includes('tools/check.mjs') && !ctx.check.hunks.length) ctx.check.hunks = [{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 }];
  }

  let sel;
  if (opt.smoke) {
    sel = { whole: false, why: '', notes: [], areas: new Set(), units: { all: false, files: new Map() }, sections: { all: false, ids: new Map() } };
    for (const u of [...map.smoke.units, ...map.always]) sel.units.files.set(u, map.always.includes(u) ? 'always (a folder scanner)' : 'the smoke');
    for (const id of map.smoke.sections) sel.sections.ids.set(id, 'the smoke');
    baseWords = 'the smoke';
  } else if (opt.area.length) {
    const bad = opt.area.filter((a) => !map.areas.includes(a));
    if (bad.length) stop(`no such area: ${bad.join(', ')} (the areas: ${map.areas.join(', ')})`);
    const files = [...graph.tree.files].filter((f) => { const k = kindOf(map, f); return k.kind === 'page' && opt.area.includes(k.area); });
    sel = { whole: false, why: '', notes: [], areas: new Set(opt.area), units: { all: false, files: unitsFor(graph, files) }, sections: { all: false, ids: new Map() } };
    for (const u of map.always) if (!sel.units.files.has(u)) sel.units.files.set(u, 'always (a folder scanner)');
    for (const s of ctx.listed) { const of = areasOfSection(map, s.id, homes.get(s.id)), hit = of.find((a) => opt.area.includes(a)); if (hit) sel.sections.ids.set(s.id, of[0] === hit ? `area ${hit}` : `area ${hit} (it also sweeps it)`); }
    // (and the sections whose code in node reaches a file of those areas, as for a change of that file)
    if (sections.reach && sections.ids) {
      for (const f of files) for (const i of sectionsReaching(sections.reach, f)) for (const id of sections.ids.get(i) || []) if (!sel.sections.ids.has(id)) sel.sections.ids.set(id, `it ${sectionWhy(sections.reach, i, f)}`);
    } else if (ctx.listed.length) {
      sel = { ...sel, whole: true, why: 'tools/check.mjs could not be read section by section, so what its sections reach in node is not known', units: { all: true, files: new Map() }, sections: { all: true, ids: new Map() } };
    }
    for (const id of map.smoke.sections) if (!sel.sections.ids.has(id)) sel.sections.ids.set(id, 'the smoke');
    baseWords = `the areas ${opt.area.join(', ')}`;
  } else {
    sel = selectFor(ctx, changed);
    if (!list && !sel.whole && (sel.sections.ids.size || changed.some((f) => kindOf(map, f).kind !== 'noPage'))) {
      sel = { ...sel, whole: true, why: 'node tools/check.mjs --list-json failed, so no section can be named', units: { all: true, files: new Map() }, sections: { all: true, ids: new Map() } };
    }
    if (opt.units) sel = { ...sel, sections: { all: false, ids: new Map() } };
  }

  // ------------------------------------------------------------------------------------------------ what it says
  const names = new Map((list || []).map((s) => [s.id, s.name]));
  const secIds = sel.sections.all ? (list || []).map((s) => s.id) : [...sel.sections.ids.keys()];
  const sum = (ids) => (times ? ids.reduce((s, id) => s + (times.get(id) || 0), 0) : null);
  const leftOut = (list || []).filter((s) => !sel.sections.all && !sel.sections.ids.has(s.id));
  const leftByArea = {};
  for (const s of leftOut) { const home = areasOfSection(map, s.id, homes.get(s.id))[0] || '?'; leftByArea[home] = (leftByArea[home] || 0) + 1; }
  const unitFiles = sel.units.all ? graph.units : [...sel.units.files.keys()].sort();
  const unitsLeft = sel.units.all ? 0 : graph.units.filter((u) => !sel.units.files.has(u)).length;
  // (why what is left out is left out: each mode says it once, for all it leaves out)
  const areasAsked = opt.area.length === 1 ? `area ${opt.area[0]}` : `areas ${opt.area.join(', ')}`;
  const leftWhy = opt.smoke ? { units: 'not the smoke, nor a folder scanner', sections: 'not the smoke' }
    : opt.area.length ? { units: `none of them imports, runs, reads or lists a file of the ${areasAsked}`, sections: `not of the ${areasAsked}, and their code in node reaches no file of it` }
      : { units: 'none of them imports, runs, reads or lists a changed file, through any chain', sections: opt.units ? '--units runs no section' : 'no changed file is of their areas, and their code in node reaches none' };
  const onlySmoke = secIds.length > 0 && secIds.every((id) => map.smoke.sections.includes(id));
  const areasWord = sel.whole ? 'everything' : opt.smoke ? 'smoke' : opt.units ? 'units' : [...sel.areas].sort().join(',') || (secIds.length ? (onlySmoke ? 'smoke' : 'sections') : 'units');
  const checksLine = `Checks: t ${areasWord} (unit files ${sel.units.all ? 'all' : `${unitFiles.length} of ${graph.units.length}`}; sections ${sel.sections.all ? `all ${secIds.length}` : `${secIds.length} of ${(list || []).length}`}${sel.whole || (!secIds.length && !opt.units) ? '' : ': partial'})`;

  if (opt.json) {
    console.log(JSON.stringify({
      base: base || null, what: baseWords, changed, whole: sel.whole, why: sel.why, notes: sel.notes, areas: [...sel.areas],
      units: { all: sel.units.all, files: sel.units.all ? [] : unitFiles.map((f) => ({ file: f, why: sel.units.files.get(f) })) },
      sections: { all: sel.sections.all, ids: secIds.map((id) => ({ id, name: names.get(id) || null, why: sel.sections.all ? sel.why : sel.sections.ids.get(id) })) },
      leftOut: { units: unitsLeft, unitsWhy: unitsLeft ? leftWhy.units : null, sections: leftOut.length, byHome: leftByArea, sectionsWhy: leftOut.length ? leftWhy.sections : null },
      seconds: times ? { chosen: sum(secIds), all: sum((list || []).map((s) => s.id)) } : null,
      checks: checksLine,
    }, null, 1));
    if (!opt.run || opt.dry) return 0;
  } else {
    console.log(`test-for: ${baseWords}${changed.length ? `: ${changed.length} file${changed.length === 1 ? '' : 's'}` : ''}`);
    for (const [file, what, brings] of sel.notes) console.log(`  ${file}  (${what}): ${brings}`);
    if (sel.whole) console.log(`everything: ${sel.why}`);
    if (sel.units.all) console.log(`\nunit files: all ${graph.units.length} (node --test)`);
    else {
      console.log(`\nunit files: ${unitFiles.length} of ${graph.units.length}`);
      for (const f of unitFiles) console.log(`  ${f}  ${sel.units.files.get(f)}`);
    }
    if (opt.units) console.log('\nsections: none (--units)');
    else if (sel.sections.all) console.log(`\nsections: all ${secIds.length}${times ? ` (${Math.round(sum(secIds))} section-seconds)` : ''}`);
    else if (!secIds.length) console.log('\nsections: none: no changed file is a part of the page, a tool or a section, and no section\'s code in node reaches one');
    else {
      console.log(`\nsections: ${secIds.length} of ${(list || []).length}${times ? ` (${Math.round(sum(secIds))} of ${Math.round(sum((list || []).map((s) => s.id)))} section-seconds)` : ''}`);
      for (const id of secIds) console.log(`  ${id}  ${sel.sections.ids.get(id)}: ${(names.get(id) || '').slice(0, 90)}`);
    }
    if (!sel.whole && (!sel.sections.all || unitsLeft)) {
      const words = Object.entries(leftByArea).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${n}`).join(', ');
      console.log('');
      if (unitsLeft) console.log(`left out: ${unitsLeft} unit files: ${leftWhy.units}`);
      if (leftOut.length) console.log(`left out: ${leftOut.length} sections (by home: ${words}): ${leftWhy.sections}`);
      console.log('partial: the whole gate (npm run gate) is still owed before a build is stamped or a lane lands');
    }
    console.log(`\n${checksLine}`);
  }
  if (!opt.run || opt.dry) return 0;

  // ------------------------------------------------------------------------------------------------ the run
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  let worst = 0;
  const unitArgs = sel.units.all ? ['--test'] : ['--test', ...unitFiles];
  console.log(`\n$ node ${sel.units.all ? '--test' : `--test (${unitFiles.length} files)`}`);
  await flushed();
  const u = spawnSync(process.execPath, unitArgs, { cwd: ROOT, stdio: 'inherit', env });
  const unitsCode = u.status === null ? 2 : u.status;
  worst = Math.max(worst, unitsCode);
  let ratchetCode = null;
  if (!opt.units && (sel.sections.all || secIds.length)) {
    const args = [path.join(ROOT, 'tools', 'ratchet.mjs'), ...(opt.jobs ? ['--jobs', opt.jobs] : []), ...(sel.sections.all ? [] : secIds.flatMap((id) => ['--section-id', id]))];
    console.log(`\n$ node tools/ratchet.mjs ${sel.sections.all ? '(every section)' : `(${secIds.length} sections by --section-id)`}${opt.jobs ? ` --jobs ${opt.jobs}` : ''}`);
    await flushed();
    const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit', env });
    ratchetCode = r.status === null ? 2 : r.status;
    worst = Math.max(worst, ratchetCode);
  }
  console.log(`\ntest-for: unit files ${unitsCode === 0 ? 'passed' : `failed (exit ${unitsCode})`}${ratchetCode === null ? '; no section run' : `; sections ${ratchetCode === 0 ? 'held' : `exit ${ratchetCode}`}`}${sel.whole ? '' : '; partial'}`);
  console.log(checksLine);
  return worst === 0 ? 0 : worst === 1 ? 1 : 2;
}

// (it leaves once what it wrote has gone out: process.exit() straight after a long write to a pipe cuts it at
// 65,536 bytes on a Mac, as tools/check.mjs found)
const leave = (code) => { process.exitCode = code; process.stdout.write('', () => process.exit(code)); };
main().then(leave, (err) => {
  process.exitCode = 2;
  process.stderr.write(err instanceof Stop ? `test-for: ${err.message}\n` : `${err && err.stack ? err.stack : err}\n`, () => process.exit(2));
});
