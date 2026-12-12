#!/usr/bin/env node
// ratchet.mjs — the browser checks, held: a change may not add a failing check.
//
// It runs tools/check.mjs (or reads a saved run), and sets the checks that fail against the ones known to fail
// on main, test/check-baseline.json. A failure that is not named there is NEW: exit 1. A new failure is run once
// more by itself before it counts, because some checks time the machine. A named check that passes now is
// "mended", and --tighten takes it out of the list, so the list only ever gets shorter.
//
// Why (docs/reports/why-you-find-problems-first, section 5): where this page came from, main went from 2
// failing browser checks to 85 in four days, and commits that reported no checks broke the page twice in a night.
//
//   node tools/ratchet.mjs                          every section (long: run it on a lab machine)
//   node tools/ratchet.mjs --filter Clocks --filter "Time + Color"     the sections a change touches
//   node tools/ratchet.mjs --jobs 4 --url <url>     as tools/check.mjs takes them
//   node tools/ratchet.mjs --log run.log            judge a run that was saved (check.mjs's own output)
//   node tools/ratchet.mjs ... --tighten            and take what is mended, or gone, out of the baseline
//   node tools/ratchet.mjs --log run.log --init [--also second.log]    a first baseline from a whole run
//   node tools/ratchet.mjs --log run.log --accept '<section>' '<words>' --why '<reason>'   name one on purpose
//
// Exit 0: no new failure. 1: a new failure. 2: a wrong call, or a run that did not finish.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseRun, compare, tighten, firstBaseline, baselineText, report, entryOf, keyOf, baselineKeys } from './lib/ratchet.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.join(here, '..');
const BASELINE = path.join(repo, 'test', 'check-baseline.json');
const opt = { log: '', also: '', tighten: false, init: false, accept: null, why: '', on: '', pass: [] };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--log') opt.log = argv[++i] || '';
  else if (a === '--also') opt.also = argv[++i] || '';
  else if (a === '--tighten') opt.tighten = true;
  else if (a === '--init') opt.init = true;
  else if (a === '--accept') opt.accept = { section: argv[++i] || '', what: argv[++i] || '' };
  else if (a === '--why') opt.why = argv[++i] || '';
  else if (a === '--on') opt.on = argv[++i] || '';
  else if (a === '--filter' || a === '--jobs' || a === '-j' || a === '--url') opt.pass.push(a, argv[++i] || '');
  else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 22).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
  else { console.error(`unknown argument ${a} (node tools/ratchet.mjs --help)`); process.exit(2); }
}
const today = () => new Date().toISOString().slice(0, 10);
const buildOf = () => { try { return execFileSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };

/** tools/check.mjs, run; its lines go by as they come and are kept. */
function runChecks(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(here, 'check.mjs'), ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; process.stdout.write(d); });
    child.on('close', (code) => resolve({ out, code }));
  });
}

let text = '', live = false;
if (opt.log) {
  if (!fs.existsSync(opt.log)) { console.error(`no such file: ${opt.log}`); process.exit(2); }
  text = fs.readFileSync(opt.log, 'utf8');
} else {
  live = true;
  const r = await runChecks(opt.pass);
  text = r.out;
  if (r.code !== 0 && r.code !== 1) { console.error(`tools/check.mjs ended with ${r.code}: nothing is judged`); process.exit(2); }
}
const run = parseRun(text);
if (!run.said) { console.error('the run has no line with its count ("N of M checks passed"): it did not finish, and nothing is judged'); process.exit(2); }
if (!run.sections.length) { console.error('the run names no section ("# <name>" lines): it was made by a tools/check.mjs older than the ratchet'); process.exit(2); }

if (opt.init) {
  const also = opt.also ? parseRun(fs.readFileSync(opt.also, 'utf8')) : null;
  const b = firstBaseline(run, { at: today(), build: buildOf(), on: opt.on || 'headless Chrome', also });
  fs.writeFileSync(BASELINE, baselineText(b));
  console.log(`test/check-baseline.json: ${b.failing.length} failing checks named (${b.failing.filter((e) => e.flaky).length} of them flaky), of ${run.total} in ${run.sections.length} sections`);
  process.exit(0);
}
if (!fs.existsSync(BASELINE)) { console.error('no test/check-baseline.json: make one from a whole run with --init'); process.exit(2); }
let baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));

if (opt.accept) {
  if (!opt.why.trim()) { console.error('--accept needs --why "<the reason this failure is let onto main>"'); process.exit(2); }
  const c = run.checks.find((x) => x.section === opt.accept.section && x.what === opt.accept.what && x.status === 'FAIL');
  if (!c) { console.error('no failing check with that section and those words in the run'); process.exit(2); }
  if (!baselineKeys(baseline).has(c.key)) baseline.failing.push(entryOf(c, today(), { why: opt.why.trim() }));
  fs.writeFileSync(BASELINE, baselineText(baseline));
  console.log(`named in the baseline: [${c.section.slice(0, 60)}] ${c.what.slice(0, 120)}`);
}

let verdict = compare(run, baseline);
if (live && verdict.fresh.length) {
  // a new failure is run once more, its section alone, before it counts
  const sections = [...new Set(verdict.fresh.map((c) => c.section))];
  console.log(`\n${verdict.fresh.length} new failure${verdict.fresh.length === 1 ? '' : 's'} in ${sections.length} section${sections.length === 1 ? '' : 's'}: run once more, alone`);
  const again = await runChecks([...opt.pass.filter((_, i) => opt.pass[i - (i % 2)] !== '--filter'), '--jobs', '1', ...sections.flatMap((s) => ['--filter', s])]);
  const second = new Map(parseRun(again.out).checks.map((c) => [c.key, c.status]));
  const once = verdict.fresh.filter((c) => second.get(c.key) === 'ok');
  if (once.length) {
    console.log(`failed once and passed alone (${once.length}): not counted; a check that fails by turns is a fault of the check`);
    for (const c of once) console.log(`  - [${c.section.slice(0, 70)}] ${c.what.slice(0, 200)}`);
    verdict = { ...verdict, fresh: verdict.fresh.filter((c) => second.get(c.key) !== 'ok') };
  }
}
console.log('');
for (const l of report(run, verdict)) console.log(l);
if (opt.tighten && (verdict.mended.length || verdict.gone.length)) {
  baseline = tighten(baseline, verdict);
  fs.writeFileSync(BASELINE, baselineText(baseline));
  console.log(`test/check-baseline.json: ${verdict.mended.length + verdict.gone.length} taken out, ${baseline.failing.length} left`);
}
process.exit(verdict.fresh.length ? 1 : 0);
