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
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  graphOf, treeOf, withGone, unitsFor, readMap, kindOf, outlineOfCheck, idsByName, sectionReachOf, sectionsReaching, sectionWhy, selectFor,
  sectionUnitsOf, idsOfSections, homesOf, areasOfSection,
} from './lib/test-graph.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);   // (node --test runs this file too: its name is test-*.mjs)
const self = fileURLToPath(import.meta.url), ROOT = path.join(path.dirname(self), '..');
class Stop extends Error {}
const stop = (words) => { throw new Stop(words); };
/** Whatever was written to stdout, gone out (before a child writes to the same place, and before leaving). */
const flushed = () => new Promise((resolve) => process.stdout.write('', resolve));

function optionsOf(argv) {
  const opt = { run: false, dry: false, json: false, units: false, smoke: false, area: [], base: '', jobs: '', times: '', history: 0, of: 'origin/main', files: [], help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) stop(`${a} needs a value (node tools/test-for.mjs --help)`); return v; };
    if (a === '--run') opt.run = true;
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
  if ([opt.units, opt.smoke, opt.area.length > 0, opt.history > 0].filter(Boolean).length > 1) stop('--units, --smoke, --area and --history are each a choice of their own');
  if (Number.isNaN(opt.history) || opt.history < 0) stop('--history needs a number of commits');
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
    console.log(`  of the ${run.length} that ran sections: median ${pct(summary.share.median)} of the sections' ${summary.share.by} (mean ${pct(summary.share.mean)}, three in four at most ${pct(summary.share.q75)})`);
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
