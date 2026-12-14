// The by-case census's ratchet (tools/by-case.mjs, tools/lib/by-case.mjs): the places in src/*.js that ask which
// print, which chart or which device it is may only become fewer. His word, Sun 13 Dec 2026: "The 706 places to
// decide how to draw frame is too much. It needs to be centralized". This is the file a change of src/ runs, and it
// takes a fraction of a second: the ratchet, and two checks of what the repository holds (the baseline as the tool
// writes it, and the files the build writes itself). The tool's own tests, which make small trees and run the
// command on them, are test/by-case-tool.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { KINDS, GENERATED, isCounted, isPlan, census, compare, baselineText } from '../tools/lib/by-case.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOL = path.join(root, 'tools', 'by-case.mjs'), BASELINE = path.join(root, 'test', 'by-case-baseline.json');
/** Every src/*.js of this tree but the ones the build writes itself, as this file reads them (the tool reads them its own way). */
const srcHere = () => fs.readdirSync(path.join(root, 'src')).filter((f) => /^[^.].*\.js$/.test(f) && !GENERATED.includes(`src/${f}`) && (fs.statSync(path.join(root, 'src', f), { throwIfNoEntry: false }) || { isFile: () => false }).isFile()).map((f) => [`src/${f}`, fs.readFileSync(path.join(root, 'src', f), 'utf8')]);

// ------------------------------------------------------------------------------------------------- the ratchet
/** The command, asked once for the tree here: its verdict, and the baseline set against the last commit's. */
let asked = null;
const theTool = () => {
  if (!asked) {
    const r = spawnSync(process.execPath, [TOOL, '--json', '--since', 'HEAD'], { encoding: 'utf8' });
    assert.ok((r.status === 0 || r.status === 1) && r.stdout, `node tools/by-case.mjs --json --since HEAD ended with ${r.status}: ${r.stderr}`);
    asked = { status: r.status, out: JSON.parse(r.stdout) };
  }
  return asked;
};

test('no file of src/ asks which print, chart or device it is in more places than the baseline allows', (t) => {
  const { out } = theTool();
  // it judged the files that are here: every src/*.js, counted as this file counts them
  const texts = srcHere(), mine = compare(census(texts), JSON.parse(fs.readFileSync(BASELINE, 'utf8')));
  assert.ok(texts.length > 0 && out.read === texts.length, `the tool read ${out.read} files, and src/ holds ${texts.length}`);
  assert.equal(out.judged, true);
  assert.deepEqual([out.total, out.planTotal, out.allowed], [mine.now, mine.plan, mine.allowed]);
  // the rule: for every file and kind, today's count is at most the baseline's, and a file it does not name has none
  assert.ok(out.over.length === 0 && mine.over.length === 0, `\n${out.report.join('\n')}\n`);
  t.diagnostic(out.report[0]);
  t.diagnostic(`the plan (src/plan-*.js, src/device-profile.js) holds ${out.planTotal.all} of ${out.total.all + out.planTotal.all} places (${Math.round(out.share * 100)}%)`);
});

test('the baseline in the repository: one file to a line as the tool writes it, engine files only, and never more than the first count', () => {
  const text = fs.readFileSync(BASELINE, 'utf8');
  let b = null;
  try { b = JSON.parse(text); } catch { assert.fail('test/by-case-baseline.json does not read as JSON: the test before this one says what the command makes of it'); }
  // (a hand edit or a merge that breaks this, or names a file twice, is written again by --tighten, which raises nothing)
  assert.equal(baselineText(b), text, 'test/by-case-baseline.json is not as the tool writes it: node tools/by-case.mjs --tighten writes it again');
  const sum = { print: 0, device: 0, chart: 0 };
  for (const [file, a] of Object.entries(b.files)) {
    assert.ok(isCounted(file) && !isPlan(file), `${file} is named, and is not an engine file of src/`);
    for (const kind of KINDS) { assert.ok(Number.isInteger(a[kind]) && a[kind] >= 0, `${file}, ${kind}: ${a[kind]}`); sum[kind] += a[kind]; }
    assert.ok(a.print + a.device + a.chart > 0, `${file} is named with no place: --tighten takes its line out`);
  }
  for (const kind of KINDS) assert.ok(sum[kind] <= b.recorded[kind], `the baseline allows ${sum[kind]} ${kind} places, more than the ${b.recorded[kind]} first recorded: a number is never raised`);
  assert.equal(b.recorded.total, b.recorded.print + b.recorded.device + b.recorded.chart);
  // the first count itself, by the three expressions as they stood at df5c945 (the review of Sun 13 Dec 2026, S2: a
  // baseline deleted and made again with --init, or "recorded" written higher by a hand, passed every test). It is not
  // written again; a change of the expressions comes with a baseline recorded anew, and changes these numbers here in
  // the same commit
  assert.deepEqual([b.recorded.print, b.recorded.device, b.recorded.chart, b.recorded.total, b.recorded.build], [80, 473, 153, 706, 'df5c945'], 'the first count in test/by-case-baseline.json ("recorded") is not the one that was counted: 80, 473 and 153, 706 in all, at df5c945');
});

test('no number of the baseline was raised since the last commit: the command alone writes it', (t) => {
  // (a number goes down by --tighten, and up only in a deal, to what its file holds and with no kind's sum higher. A
  //  hand's edit of the file here fails before it is committed; the gate of a landing asks the same of the commit the
  //  landing stands on: node tools/by-case.mjs --since <it>. The review of Sun 13 Dec 2026, S2)
  const { status, out } = theTool();
  assert.equal(out.since.commit, 'HEAD');
  if (!out.since.asked) { t.diagnostic(`not asked: ${out.since.why}`); assert.equal(status, out.over.length ? 1 : 0); return; }
  assert.deepEqual(out.since.raised, { sums: [], files: [] }, `\n${out.report.join('\n')}\n`);
  assert.equal(status, out.over.length ? 1 : 0);
});

test('the files left out as the build\'s own are the ones tools/build.mjs names, and each says in its first line that a generator wrote it', () => {
  // (tools/build.mjs is read as text: to import it would run a build)
  const m = /^const GENERATED = new Set\(\[([^\]]*)\]\);/m.exec(fs.readFileSync(path.join(root, 'tools', 'build.mjs'), 'utf8'));
  assert.ok(m, 'tools/build.mjs no longer names the files it generates as `const GENERATED = new Set([…])`: say here where its list is now, and hold GENERATED of tools/lib/by-case.mjs to it');
  const named = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  assert.deepEqual([...GENERATED], named.filter((f) => /^src\/[^/]+\.js$/.test(f)).sort(), 'GENERATED of tools/lib/by-case.mjs is not the files of src/ that tools/build.mjs generates: the census leaves out a file the build writes itself, and no other');
  assert.ok(GENERATED.length > 0 && Object.isFrozen(GENERATED));
  for (const f of GENERATED) {
    assert.ok(!isCounted(f) && !isPlan(f), f);
    // (a file that is left out by its name must be a copy and not an engine: its generator says so in its first line)
    assert.match(fs.readFileSync(path.join(root, f), 'utf8').split('\n', 1)[0], /GENERATED by tools\/build-[a-z-]+\.mjs/, `${f} is left out of the census as generated, and its first line does not say that a generator wrote it`);
  }
});
