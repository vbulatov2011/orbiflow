// The ratchet's print reaches a slow reader whole (the refactor's lane tools-ratchet-flush).
//
// tools/ratchet.mjs wrote its last lines and called process.exit() at once. To a pipe Node writes asynchronously, so
// whatever the reader had not taken yet was dropped: over ssh on Mon 14 Dec 2026, 15:58, the M5's whole run printed 186
// of its 229 section records, no count and no verdict line, though it exited 0, and --log on that copy said INVALID.
//
// Here each exit that follows a run's print is read through a pipe that takes one piece and then pauses, and the print
// must be the one a file gets, byte for byte, with the same exit code (0, 1 or 2) and the same words on stderr; where
// the ratchet gives a verdict, its record is the last line, whole. A reader that goes away keeps the exit code as it
// was. The ratchet runs as a copy beside a stand-in for tools/check.mjs, so no browser starts. Each print is more than
// a megabyte, many times what a pipe holds, so a reader this slow never has it all before an exit that does not wait.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { VERDICT_MARKER, parseRun, firstBaseline, baselineText } from '../tools/lib/ratchet.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(HERE, '..');
const MEGABYTE = 1 << 20;
const PAUSE_MS = 2;   // after each piece the reader takes
const GRACE_MS = 500;   // what a held reader gives the ratchet to end after its last word

// A stand-in for tools/check.mjs: --list names the sections of the run in FLUSH_RUN, and a run prints them as
// check.mjs prints its lines (only those a --filter asks for, when one does). It ends without process.exit(), so that
// its own print reaches the ratchet whole.
const STAND_IN = `import fs from 'node:fs';
const run = JSON.parse(fs.readFileSync(process.env.FLUSH_RUN, 'utf8'));
const args = process.argv.slice(2);
if (args.includes('--list')) process.stdout.write(run.sections.map((s) => s.name + '\\n').join(''));
else {
  const asked = args.flatMap((a, i) => (a === '--filter' ? [args[i + 1]] : []));
  const out = [];
  let ok = 0, fail = 0, na = 0;
  for (const s of run.sections) {
    if (asked.length && !asked.some((w) => s.name.includes(w))) continue;
    out.push('# ' + s.name, ...s.lines);
    for (const l of s.lines) { if (l.startsWith('ok ')) ok++; else if (l.startsWith('FAIL ')) fail++; else na++; }
  }
  out.push('ok   no error was logged');
  ok++;
  if (!run.cut) out.push(ok + ' of ' + (ok + fail) + ' checks passed; ' + na + ' not judged (1.0s, 1 worker)');
  process.stdout.write(out.join('\\n') + '\\n');
  process.exitCode = fail ? 1 : 0;
}
`;

/**
 * The run the stand-in prints: 400 sections whose names hold 'section ', and a last one whose name does not (so that
 * --filter 'section ' runs all but one), each with checks that pass (with what they measured), fail and are not
 * judged: 1.3 MB of lines, and a verdict of more than a megabyte.
 */
function aRun({ cut = false } = {}) {
  const sections = [];
  const measured = Array.from({ length: 24 }, (_, i) => `${(4 + i / 7).toFixed(2)} ms`).join(', ');
  const lines = (s) => {
    const out = [];
    for (let k = 0; k < 6; k++) out.push(`ok   check ${k} of ${s}: the picture holds what it was drawn with, in every piece of the print  (${measured})`);
    for (let k = 6; k < 9; k++) out.push(`FAIL check ${k} of ${s}: the stroke keeps the ink it was drawn in, across each of the mirrors  (got 3 of 4 pieces)`);
    for (let k = 9; k < 17; k++) out.push(`n/a  check ${k} of ${s}: the sync mark comes within a frame of its beat  (not judged: this host starts frames late)`);
    return out;
  };
  for (let s = 0; s < 400; s++) {
    const name = `section ${String(s).padStart(5, '0')}: a stand-in for one of the browser checks, its name as long as theirs are`;
    sections.push({ name, lines: lines(s) });
  }
  sections.push({ name: 'the last part of the run, which a filter of its sections leaves out', lines: lines(400) });
  return { sections, cut };
}

/** A copy of the ratchet with the stand-in beside it, the runs it prints, their logs and three baselines. */
function aPlace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-ratchet-flush-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  for (const rel of ['tools/ratchet.mjs', 'tools/lib/ratchet.mjs']) put(rel, fs.readFileSync(path.join(REPO, rel)));
  put('tools/check.mjs', STAND_IN);
  put('run.json', JSON.stringify(aRun()));
  put('cut.json', JSON.stringify(aRun({ cut: true })));
  const env = { ...process.env, FLUSH_RUN: path.join(dir, 'run.json') };
  delete env.NODE_TEST_CONTEXT;
  const print = (runFile, more = []) => {
    const r = spawnSync(process.execPath, [path.join(dir, 'tools/check.mjs'), ...more], { encoding: 'utf8', env: { ...env, FLUSH_RUN: path.join(dir, runFile) }, maxBuffer: 64 * MEGABYTE });
    assert.equal(r.error, undefined);
    return r.stdout;
  };
  put('run.log', print('run.json'));
  put('part.log', print('run.json', ['--filter', 'section ']));
  put('cut.log', print('cut.json'));
  const run = parseRun(fs.readFileSync(path.join(dir, 'run.log'), 'utf8'));
  assert.ok(run.valid && run.failed === 1203 && !parseRun(fs.readFileSync(path.join(dir, 'cut.log'), 'utf8')).valid, 'the fixture: a valid run with 1,203 failures, and the same run cut before its footer');
  const all = firstBaseline(run, { at: '2026-12-14', build: 'fixture', on: 'a stand-in' });
  put('all.json', baselineText(all));   // every failure named
  put('most.json', baselineText({ ...all, failing: all.failing.filter((e) => !/^section 0000[012]:/.test(e.section)) }));   // all but three sections' failures
  return { dir, env };
}

/**
 * The ratchet's print and exit: to a file (a file is written at once, so nothing can be lost), or through a pipe read
 * slowly, or through a pipe whose reader goes away after its first piece. A slow reader that holds ('stderr', or the
 * name of a file the ratchet writes at its end) stops after its first piece until the ratchet has said its last word
 * there, gives it GRACE_MS more to end, and only then reads on: a ratchet that ends without waiting for its reader
 * has ended by then, with its print cut, however long its work took.
 */
function ratchet({ dir, env }, args, { slow = false, gone = false, hold = '', runFile = 'run.json' } = {}) {
  return new Promise((resolve, reject) => {
    const file = path.join(dir, 'print.txt');
    const piped = slow || gone;
    const fd = piped ? null : fs.openSync(file, 'w');
    if (hold && hold !== 'stderr') fs.rmSync(path.join(dir, hold), { force: true });
    const child = spawn(process.execPath, [path.join(dir, 'tools/ratchet.mjs'), ...args], {
      cwd: dir, env: { ...env, FLUSH_RUN: path.join(dir, runFile) }, stdio: ['ignore', piped ? 'pipe' : fd, 'pipe'],
    });
    if (fd !== null) fs.closeSync(fd);
    const limit = setTimeout(() => child.kill('SIGKILL'), 120_000);   // a ratchet that never ends fails here, by its signal
    const pieces = [];
    let err = '', ended = false;
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    child.on('exit', () => { ended = true; });
    const said = () => (hold === 'stderr' ? err.length > 0 : fs.existsSync(path.join(dir, hold)));
    const held = async () => {
      while (!ended && !said()) await sleep(5);
      for (let t = 0; t < GRACE_MS && !ended; t += 5) await sleep(5);
    };
    if (slow) {
      let first = true;
      child.stdout.on('data', (d) => {
        pieces.push(d);
        child.stdout.pause();
        if (first && hold) held().then(() => child.stdout.resume());
        else setTimeout(() => child.stdout.resume(), PAUSE_MS);
        first = false;
      });
    }
    if (gone) child.stdout.once('data', (d) => { pieces.push(d); child.stdout.destroy(); });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      clearTimeout(limit);
      resolve({ out: piped ? Buffer.concat(pieces).toString('utf8') : fs.readFileSync(file, 'utf8'), err, code, signal });
    });
  });
}

const lastLine = (text) => text.replace(/\n$/, '').split('\n').pop();
function verdictOf(text) {
  const line = lastLine(text);
  if (!line.startsWith(VERDICT_MARKER)) return null;
  try { return JSON.parse(line.slice(VERDICT_MARKER.length)); } catch { return null; }
}

// Each exit of tools/ratchet.mjs that follows a run's print (of a saved run with --log, or of a run of the stand-in),
// and what it ends with: its exit code, the verdict's, its last line, its words on stderr. Most end with a verdict of
// more than a megabyte, written at once, which no reader takes in the instant before an exit that does not wait. The
// three of --init end with a line or none: the run's lines before it are what such an exit would cut, so their reader
// holds (above) until the ratchet has said its last word, the baseline it writes or its words on stderr.
const CASES = [
  { name: '--log, every failure named', args: ['--log', 'run.log', '--baseline', 'all.json'], code: 0, verdict: 0 },
  { name: '--log, new failures', args: ['--log', 'run.log', '--baseline', 'most.json'], code: 1, verdict: 1 },
  { name: '--log, a run cut before its footer', args: ['--log', 'cut.log', '--baseline', 'all.json'], code: 2, verdict: 2 },
  { name: '--log --tighten, refused for new failures', args: ['--log', 'run.log', '--baseline', 'most.json', '--tighten'], code: 1, verdict: 1, stderr: /^--tighten disabled/ },
  { name: '--log --tighten, refused for a part of the run', args: ['--log', 'part.log', '--baseline', 'all.json', '--tighten'], code: 2, verdict: 0, stderr: /^--tighten disabled/ },
  { name: 'a run, every failure named', args: ['--baseline', 'all.json'], code: 0, verdict: 0 },
  { name: 'a run, new failures (run once more, alone)', args: ['--baseline', 'most.json'], code: 1, verdict: 1 },
  { name: 'a run cut before its footer', args: ['--baseline', 'all.json'], runFile: 'cut.json', code: 2, verdict: 2 },
  { name: 'a run --tighten, refused for new failures', args: ['--baseline', 'most.json', '--tighten'], code: 1, verdict: 1, stderr: /^--tighten disabled/ },
  { name: 'a run --tighten, refused for a part of the run', args: ['--baseline', 'all.json', '--tighten', '--filter', 'section '], code: 2, verdict: 0, stderr: /^--tighten disabled/ },
  { name: 'a run --init', args: ['--init', '--baseline', 'init.json'], hold: 'init.json', code: 0, last: /^init\.json: 1203 failing checks named \(0 of them flaky\), of 3610 in 401 sections$/ },
  { name: 'a run --init, refused for a run cut before its footer', args: ['--init', '--baseline', 'init.json'], runFile: 'cut.json', hold: 'stderr', code: 2, stderr: /^cannot --init from invalid run: / },
  { name: 'a run --init --also, refused for an --also cut before its footer', args: ['--init', '--also', 'cut.log', '--baseline', 'init.json'], hold: 'stderr', code: 2, stderr: /^cannot --init with invalid --also run: / },
];

test('the ratchet exits only once a slow reader has its whole print: each exit after a run, with its exit code', async (t) => {
  const place = aPlace(t);
  for (const c of CASES) {
    await t.test(c.name, async () => {
      const opts = { runFile: c.runFile };
      const file = await ratchet(place, c.args, opts);
      assert.equal(file.code, c.code, `exit code ${c.code} (stderr: ${file.err.slice(0, 300)})`);
      assert.ok(file.out.length > MEGABYTE, `a print of more than a megabyte, many times what a pipe holds (${file.out.length} bytes)`);
      if (c.verdict !== undefined) assert.equal(verdictOf(file.out)?.exitCode, c.verdict, `to a file the last line is the verdict record, exit ${c.verdict}`);
      if (c.last) assert.match(lastLine(file.out), c.last, 'its last line');
      if (c.stderr) assert.match(file.err, c.stderr, 'its words on stderr');
      else assert.equal(file.err, '', 'nothing on stderr');

      const slow = await ratchet(place, c.args, { ...opts, slow: true, hold: c.hold });
      assert.ok(slow.out === file.out, `through a slow pipe the print stops at byte ${slow.out.length} of ${file.out.length}; its last line begins ${JSON.stringify(lastLine(slow.out).slice(0, 60))}`);
      assert.equal(slow.code, file.code, 'the same exit code through a slow pipe');
      assert.equal(slow.signal, null, 'no signal');
      assert.equal(slow.err, file.err, 'the same words on stderr');
      if (c.verdict !== undefined) assert.equal(verdictOf(slow.out)?.exitCode, c.verdict, 'through a slow pipe the last line is the verdict record, whole');

      // A reader that goes away takes nothing more, and the ratchet leaves with the code a file gets, as it did before
      // it waited for a reader. (A run whose reader goes away dies of the broken pipe while it prints, before any exit,
      // as it did before: so only --log here.)
      if (c.args[0] === '--log') {
        const gone = await ratchet(place, c.args, { ...opts, gone: true });
        assert.equal(gone.code, file.code, 'a reader that goes away after its first piece: the same exit code');
        assert.equal(gone.signal, null, 'a reader that goes away after its first piece: no signal');
      }
    });
  }
});
