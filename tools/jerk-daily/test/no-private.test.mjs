// No private value in this public repository, nor in a published page (DESIGN-v3 §9, §10).
//
// The private values are those of ~/.config/jerk-daily.json (the Intel's; see README, "Private values"): the host
// names, every device's adb serial and UDID, the `refuse` patterns, each at least MIN_PRIVATE_LEN characters long,
// and the home folder. The last test reads that file when it exists, and scans every file git would commit (tracked,
// and untracked files that are not ignored, so the tool's own files count before their first commit): any hit under
// tools/jerk-daily/ fails, and a hit elsewhere fails unless KNOWN_LEAKS names it (empty since Sat 12 Dec 2026, when the
// iPads' UDIDs left the two bench tools). Where the file is absent (the mini, a clone elsewhere) that test skips, and
// test/no-device-ids.test.js looks for the shapes of such values instead. The same scan gates every publish
// (lib/publish.mjs), tested here on synthetic values.
//
// Nothing here prints a value: a hit is a file, a line and a key path. Every value in this file is synthetic
// (SERIAL-TEST-*, a UDID of zeros, example-* names, /home/<someone> folders).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  KNOWN_LEAKS, MIN_PRIVATE_LEN, OWN_TREE, TIER_FLAG, allowedLeak, commands, leakWords, privateNeedles, publish,
  publishLeaks, refusedArgv, scanBuffer, scanFiles, scanText,
} from '../lib/publish.mjs';
import { loadConfig } from '../lib/day.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const PRIVATE_FILE = join(homedir(), '.config', 'jerk-daily.json');
// the repository config, with no private file: the publish tests below hand their synthetic values in themselves
const config = loadConfig(join(ROOT, 'config.json'), null);

const HOME = '/home/tester';
const SERIAL = 'SERIAL-TEST-123';
const SERIAL10 = 'SERIAL-TEST-456';
const UDID = '00000000-0000000000000000';
const SYNTH = Object.freeze({
  _about: 'a synthetic private file: nothing in it is real',
  hosts: { m5: 'm5', mini: 'example-host' },
  m5: { work: '~/work/jd-test', adb: '/opt/example/bin/adb', node: '/usr/local/bin/node' },
  mini: { repo: '/home/someone-else/work/orbiflow', work: '~/work/jd-test' },
  devices: {
    pixel9: { adbSerial: SERIAL, via: 'm5' },
    pixel10: { adbSerial: SERIAL10 },
    ipad: { udid: UDID, via: 'm5' },
  },
  refuse: ['example-nda-mark', 'ex(?:ample)?-box-[0-9]+', 'abc'],
  hostSplit: { study: { url: 'https://example.com/a-private-study', label: 'why' } },
});
const VALUES = [SERIAL, SERIAL10, UDID, 'example-host', 'example-nda-mark', HOME, '/home/someone-else', 'https://example.com/a-private-study'];
const noValue = (x, what) => {
  const s = JSON.stringify(x);
  for (const v of VALUES) assert.ok(!s.includes(v), `${what} names a value (${VALUES.indexOf(v)} of the synthetic list)`);
};

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'jerk-daily-private-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function pageFile(t, body, headline = 'M5 green, Pixel 10 red') {
  const dir = scratch(t);
  mkdirSync(join(dir, 'out'));
  writeFileSync(join(dir, 'out', 'index.html'), body);
  writeFileSync(join(dir, 'out', 'headline.txt'), `${headline}\n`);
  return join(dir, 'out', 'index.html');
}

function fakeSpawn(answers) {
  const calls = [];
  const impl = async (cmd, args) => {
    calls.push([cmd, ...args]);
    const a = answers[args[0]];
    return typeof a === 'function' ? a(args) : (a ?? { code: 1, stdout: '', stderr: 'unexpected call' });
  };
  return { calls, impl };
}

// What git would commit from `root`: tracked files and untracked ones that are not ignored.
function repoFiles(root) {
  const r = spawnSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ls-files failed (exit ${r.status}): ${String(r.stderr).trim().slice(0, 200)}`);
  return [...new Set(r.stdout.toString('utf8').split('\0').filter(Boolean))];
}
function topLevel(dir) {
  const r = spawnSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

// ------------------------------------------------------------------------------------------------ what is looked for
test('the private values: hosts, serials, UDIDs and refuse patterns of 6 characters or more, and the home folders; tool paths are not', () => {
  assert.equal(MIN_PRIVATE_LEN, 6);
  const { needles, skipped } = privateNeedles(SYNTH, { home: HOME });
  const keys = needles.map((n) => n.key);
  assert.deepEqual(keys, ['hosts.mini', 'devices.pixel9.adbSerial', 'devices.pixel10.adbSerial', 'devices.ipad.udid',
    'refuse[0]', 'refuse[1]', 'hostSplit.study.url', 'home', 'home folder in mini.repo']);
  assert.deepEqual(needles.filter((n) => n.kind === 'pattern').map((n) => n.key), ['refuse[0]', 'refuse[1]']);
  // a host name of 2 letters and a pattern of 3 are left out, and said so: they would match ordinary words
  assert.deepEqual(skipped.map((s) => s.key), ['hosts.m5', 'refuse[2]']);
  for (const s of skipped) assert.match(s.why, /shorter than 6 characters/);
  // the tool paths (m5.*, mini.*), the device's `via`, and the file's own comments are not scanned
  assert.ok(!keys.some((k) => /^(m5|mini)\.|\.via$|^_/.test(k)), keys.join(', '));
  // the page may link the private study (the page is private); the repository may not
  assert.ok(!privateNeedles(SYNTH, { home: HOME, page: true }).needles.some((n) => n.key === 'hostSplit.study.url'));
  // nothing at all in the private file: the home folder alone
  assert.deepEqual(privateNeedles({}, { home: HOME }).needles.map((n) => n.key), ['home']);
  assert.deepEqual(privateNeedles(null, { home: '/' }).needles, []);
});

test('a hit is a line and a key path, one per line and key, never the value', () => {
  const { needles } = privateNeedles(SYNTH, { home: HOME });
  const text = [
    '<p>m5 m5 m5: a short host name is an ordinary word</p>',
    `<p>serial ${SERIAL}</p>`,
    '<p>nothing here</p>',
    `<p>${UDID} and ${UDID} again</p>`,
    '<p>The EXAMPLE-NDA-MARK, in capitals, and Ex-Box-42</p>',
    `<p>${HOME}/drive.unsynced/x</p>`,
  ].join('\n');
  const hits = scanText(text, needles);
  assert.deepEqual(hits, [
    { line: 2, key: 'devices.pixel9.adbSerial' },
    { line: 4, key: 'devices.ipad.udid' },
    { line: 5, key: 'refuse[0]' },
    { line: 5, key: 'refuse[1]' },
    { line: 6, key: 'home' },
  ]);
  noValue(hits, 'a hit');
  assert.deepEqual(scanText('', needles), []);
  assert.deepEqual(scanText(text, []), []);
});

test('a refuse entry is read as the page reads it: a pattern, whatever its case; one that does not compile is looked for as written', () => {
  const as = (refuse) => privateNeedles({ refuse }, { home: null }).needles;
  assert.deepEqual(scanText('a\nexample-box-7 and EX-BOX-42\n', as(['ex(?:ample)?-box-[0-9]+'])), [{ line: 2, key: 'refuse[0]' }]);
  // not a pattern: the text itself
  const raw = as(['((unclosed-example']);
  assert.equal(raw[0].kind, 'literal');
  assert.deepEqual(scanText('x ((unclosed-example y', raw), [{ line: 1, key: 'refuse[0]' }]);
  // a pattern that matches the empty string would match everywhere: left out, and said so
  const { needles, skipped } = privateNeedles({ refuse: ['(?:example)*'] }, { home: null });
  assert.deepEqual(needles, []);
  assert.match(skipped[0].why, /matches everywhere/);
});

test('a binary file is searched byte for byte', () => {
  const { needles } = privateNeedles(SYNTH, { home: HOME });
  const buf = Buffer.concat([Buffer.from([0, 1, 2, 0x0a]), Buffer.from(`xx${SERIAL}\né${UDID}`, 'utf8'), Buffer.from([0, 0xff])]);
  assert.deepEqual(scanBuffer(buf, needles), [{ line: 2, key: 'devices.pixel9.adbSerial' }, { line: 3, key: 'devices.ipad.udid' }]);
  assert.deepEqual(scanBuffer(Buffer.alloc(0), needles), []);
});

test('the allowlist is empty, and an entry is for one key in one file, never under tools/jerk-daily', () => {
  assert.deepEqual(KNOWN_LEAKS, [], 'the two bench tools hold no UDID since Sat 12 Dec 2026: a new leak is mended, not listed');
  assert.equal(allowedLeak('tools/perf/bench-ios.mjs', 'devices.ipad.udid'), null);
  assert.equal(allowedLeak('./tools/perf/bench-safari.mjs', 'devices.ipad.udid'), null);
  const one = [{ file: 'tools/perf/bench-ios.mjs', key: /^devices\.[^.]+\.udid$/, why: 'an entry of the old kind' }];
  assert.ok(allowedLeak('tools/perf/bench-ios.mjs', 'devices.ipad.udid', one));
  assert.ok(allowedLeak('./tools/perf/bench-ios.mjs', 'devices.ipad.udid', one));
  assert.equal(allowedLeak('tools/perf/bench-ios.mjs', 'devices.pixel9.adbSerial', one), null, 'a serial there still fails');
  assert.equal(allowedLeak('tools/perf/bench-ios.mjs', 'home', one), null);
  assert.equal(allowedLeak('tools/perf/bench-desktop.mjs', 'devices.ipad.udid', one), null, 'another file still fails');
  assert.equal(OWN_TREE, 'tools/jerk-daily/');
  const anything = [{ file: 'tools/jerk-daily/lib/x.mjs', key: /./, why: 'an allowlist that names this tree' }];
  assert.equal(allowedLeak('tools/jerk-daily/lib/x.mjs', 'devices.ipad.udid', anything), null, 'never under tools/jerk-daily');
});

test('the scan of files: text and binary alike, a symlink not read twice, a file gone from the tree skipped', (t) => {
  const dir = scratch(t);
  mkdirSync(join(dir, 'tools', 'perf'), { recursive: true });
  mkdirSync(join(dir, 'tools', 'jerk-daily'), { recursive: true });
  writeFileSync(join(dir, 'tools', 'perf', 'bench-ios.mjs'), `// a bench tool\nconst UDID = '${UDID}';\n`);
  writeFileSync(join(dir, 'tools', 'jerk-daily', 'a.mjs'), `// fine\n// still fine\nconst s = '${SERIAL}';\n`);
  writeFileSync(join(dir, 'blob.bin'), Buffer.concat([Buffer.from([0, 0, 0]), Buffer.from(SERIAL10)]));
  writeFileSync(join(dir, 'clean.md'), 'nothing private\n');
  symlinkSync('clean.md', join(dir, 'link.md'));
  const { needles } = privateNeedles(SYNTH, { home: HOME });
  const { hits, scanned } = scanFiles(dir, ['tools/perf/bench-ios.mjs', 'tools/jerk-daily/a.mjs', 'blob.bin', 'clean.md', 'link.md', 'gone.md'], needles);
  assert.equal(scanned, 4, 'the symlink and the missing file are not read');
  assert.deepEqual(hits.map((h) => `${h.file}:${h.line} ${h.key} ${h.allowed ? 'allowed' : 'fails'}`), [
    'tools/perf/bench-ios.mjs:2 devices.ipad.udid fails',
    'tools/jerk-daily/a.mjs:3 devices.pixel9.adbSerial fails',
    'blob.bin:1 devices.pixel10.adbSerial fails',
  ]);
  noValue(hits, 'the hits');
});

test('the files scanned are what git would commit: tracked and untracked ones, never ignored ones', (t) => {
  const dir = scratch(t);
  const git = (...args) => {
    const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args[0]}: ${r.stderr}`);
  };
  git('init', '-q');
  mkdirSync(join(dir, 'tools', 'jerk-daily'), { recursive: true });
  writeFileSync(join(dir, '.gitignore'), '*.log\nnode_modules/\n');
  writeFileSync(join(dir, 'tracked.md'), 'x\n');
  writeFileSync(join(dir, 'tools', 'jerk-daily', 'new.mjs'), 'x\n');
  writeFileSync(join(dir, 'run.log'), 'x\n');
  mkdirSync(join(dir, 'node_modules'));
  writeFileSync(join(dir, 'node_modules', 'dep.js'), 'x\n');
  git('add', 'tracked.md');
  assert.deepEqual(repoFiles(dir).sort(), ['.gitignore', 'tools/jerk-daily/new.mjs', 'tracked.md']);
  assert.equal(topLevel(dir) !== null, true);
});

// ------------------------------------------------------------------------------------------------ the publish gate
test('publish: a page that holds a private value is not sent, a dry run included, and the refusal says where and which key, never the value', async (t) => {
  const out = pageFile(t, `<!DOCTYPE html>\n<title>x</title>\n<p>adb -s ${SERIAL} shell</p>\n`);
  const s = fakeSpawn({});
  const r = await publish(out, config, { spawnImpl: s.impl, privateValues: SYNTH, home: HOME });
  assert.equal(s.calls.length, 0, 'not even sheep info ran');
  assert.equal(r.published, false);
  assert.equal(r.refused, 'private');
  assert.deepEqual(r.leaks, [{ where: 'index.html', line: 3, key: 'devices.pixel9.adbSerial' }]);
  assert.match(r.why, /^the page holds a private value \(index\.html:3 devices\.pixel9\.adbSerial\): nothing was sent/);
  noValue(r, 'the refusal');

  const dry = await publish(out, config, { dryRun: true, spawnImpl: s.impl, privateValues: SYNTH, home: HOME });
  assert.equal(s.calls.length, 0);
  assert.equal(dry.dryRun, true);
  assert.equal(dry.refused, 'private');
  assert.equal(dry.command, null, 'a dry run says it would run nothing');
  assert.match(dry.why, /^dry run: the page holds a private value \(index\.html:3 /);

  // the home folder; a refuse pattern in another case; a UDID in the version's name
  const out2 = pageFile(t, `<p>${HOME}/drive.unsynced/artifacts/x</p>\n<p>an Example-Box-7</p>\n`, `iPad ${UDID} green`);
  const r2 = await publish(out2, config, { spawnImpl: s.impl, privateValues: SYNTH, home: HOME });
  assert.equal(s.calls.length, 0);
  assert.deepEqual(r2.leaks.map((l) => `${l.where}:${l.line} ${l.key}`), ['index.html:1 home', 'index.html:2 refuse[1]', '--name:1 devices.ipad.udid']);
  noValue(r2, 'the refusal');
  assert.equal(leakWords(r2.leaks, 2), 'index.html:1 home, index.html:2 refuse[1], and 1 more');

  // with no private file, the home folder is still looked for
  const out3 = pageFile(t, `<p>${homedir()}/somewhere</p>\n`);
  if (homedir().length >= MIN_PRIVATE_LEN) {
    const r3 = await publish(out3, config, { spawnImpl: s.impl, privateValues: {} });
    assert.deepEqual(r3.leaks.map((l) => l.key), ['home']);
  }
});

test('publish: a clean page goes out, private, and says which keys it scanned', async (t) => {
  const out = pageFile(t, '<!DOCTYPE html>\n<title>Orbiflow: the state of jerk, daily</title>\n<p>m5 and the mini, all clean</p>\n');
  const later = fakeSpawn({
    info: { code: 0, stdout: '{"id": "00000000-0000-4000-8000-000000000000", "visibility": "private"}\n', stderr: '' },
    publish: { code: 0, stdout: '{"ok": true, "action": "updated", "url": "https://spacesheep.dev/@someone/orbiflow-jerk-daily", "tier": "private"}\n', stderr: '' },
  });
  const r = await publish(out, config, { spawnImpl: later.impl, privateValues: SYNTH, home: HOME });
  assert.equal(r.published, true, r.why);
  assert.equal(r.action, 'update');
  const argv = later.calls[1];
  assert.ok(argv.includes(TIER_FLAG), 'an update carries --private: sheep refuses it if the live space is not private');
  assert.ok(!argv.some((a) => /scrub/.test(a)));
  assert.deepEqual(r.scan.keys, ['hosts.mini', 'devices.pixel9.adbSerial', 'devices.pixel10.adbSerial', 'devices.ipad.udid', 'refuse[0]', 'refuse[1]', 'home', 'home folder in mini.repo']);
  assert.deepEqual(r.scan.skipped, ['hosts.m5', 'refuse[2]']);
  noValue(r, 'the result');

  const first = fakeSpawn({
    info: { code: 0, stdout: '{"query": "orbiflow-jerk-daily", "found": false}\n', stderr: '' },
    publish: { code: 0, stdout: '{"ok": true, "action": "new", "tier": "private"}\n', stderr: '' },
  });
  const c = await publish(out, config, { spawnImpl: first.impl, privateValues: SYNTH, home: HOME });
  assert.equal(c.action, 'create');
  assert.ok(first.calls[1].includes('--new') && first.calls[1].includes(TIER_FLAG));

  // the space turned shared between sheep info and the publish: sheep refuses (the tier expected is private)
  const raced = fakeSpawn({
    info: { code: 0, stdout: '{"id": "00000000-0000-4000-8000-000000000000", "visibility": "private"}\n', stderr: '' },
    publish: { code: 1, stdout: '{"ok": false, "message": "refused: orbiflow-jerk-daily is public, and you asked for private. Nothing sent."}\n', stderr: '' },
  });
  const rr = await publish(out, config, { spawnImpl: raced.impl, privateValues: SYNTH, home: HOME });
  assert.equal(rr.published, false);
  assert.match(rr.why, /you asked for private\. Nothing sent/);
});

test('every publish command is --private; --scrub-ok, another tier or a flag hidden in a value never reaches sheep', () => {
  const c = commands('/d/out/index.html', config, 'M5 green');
  for (const argv of [c.create, c.update]) {
    assert.ok(argv.includes('--private'), argv.join(' '));
    assert.ok(!argv.some((a) => /^--(scrub-ok|link|signed-in|visibility|drop|base)/.test(a)), argv.join(' '));
    assert.equal(refusedArgv(argv), null);
  }
  const good = ['sheep', 'publish', '/d/out/index.html', '--space', 'orbiflow-jerk-daily', '--private', '--as-rendered', '--name', 'x', '--json'];
  assert.equal(refusedArgv(good), null);
  for (const [extra, said] of [
    [['--scrub-ok', 'because'], /--scrub-ok is never passed/],
    [['--scrub-ok=because'], /--scrub-ok is never passed/],
    [['--link'], /--link is not a flag this tool passes/],
    [['--signed-in'], /--signed-in is not a flag/],
    [['--visibility', 'public'], /--visibility is not a flag/],
    [['--drop'], /--drop is not a flag/],
    [['--base', 'abc123'], /--base is not a flag/],
  ]) assert.match(refusedArgv([...good, ...extra]) ?? '', said, extra.join(' '));
  assert.match(refusedArgv(good.filter((a) => a !== '--private')), /every publish is --private/);
  assert.match(refusedArgv(['sheep', 'publish', '/p', '--name', '--private']), /--name has no value of its own/);
  assert.match(refusedArgv(['sheep', 'info', 'x']), /not a sheep publish command/);

  // a headline or a title that starts like a flag is only words
  const odd = commands('/d/out/index.html', { ...config, publish: { ...config.publish, title: '--link', emoji: '-x' } }, '--scrub-ok because the day was red');
  assert.equal(odd.update[odd.update.indexOf('--name') + 1], 'scrub-ok because the day was red');
  assert.equal(odd.create[odd.create.indexOf('--title') + 1], 'link');
  assert.equal(odd.create[odd.create.indexOf('--emoji') + 1], 'x');
  assert.throws(() => commands('/x', { ...config, publish: { ...config.publish, space: '--link' } }, 'h'), /config\.publish\.space .* refused/);
  for (const tier of ['link', 'signed-in', 'public']) {
    assert.throws(() => commands('/x', { ...config, publish: { ...config.publish, tier } }, 'h'), /only ever published private/, tier);
  }
});

test('publishLeaks reads the page and the words sent with it, and an unreadable page counts as a leak', (t) => {
  const { needles } = privateNeedles(SYNTH, { home: HOME, page: true });
  const out = pageFile(t, 'clean\n');
  const argv = ['sheep', 'publish', out, '--new', '--slug', 'orbiflow-jerk-daily', '--title', `Orbiflow ${SERIAL}`, '--private', '--description', 'clean', '--name', 'clean'];
  assert.deepEqual(publishLeaks(out, [argv], needles), [{ where: '--title', line: 1, key: 'devices.pixel9.adbSerial' }]);
  const gone = publishLeaks(join(dirname(out), 'missing.html'), [], needles);
  assert.equal(gone.length, 1);
  assert.match(gone[0].key, /the page could not be read/);
});

// ------------------------------------------------------------------------------------------------ this repository
test('this repository holds none of the private values of ~/.config/jerk-daily.json (the known leaks allowed, by file:line)', {
  skip: existsSync(PRIVATE_FILE) ? false : 'no ~/.config/jerk-daily.json here (it is the Intel\'s): nothing to look for',
}, (t) => {
  let priv;
  try {
    priv = JSON.parse(readFileSync(PRIVATE_FILE, 'utf8'));
  } catch (e) {
    // never e.message: a JSON error quotes the text near the fault
    assert.fail(`~/.config/jerk-daily.json could not be read as JSON (${e.name}); its text is not printed`);
  }
  const root = topLevel(ROOT);
  if (!root) { t.skip('not a git checkout: no file list to scan'); return; }
  const { needles, skipped } = privateNeedles(priv);
  for (const s of skipped) t.diagnostic(`not scanned: ${s.key} (${s.why})`);
  t.diagnostic(`scanned for: ${needles.map((n) => n.key).join(', ')}`);
  const files = repoFiles(root);
  const { hits, scanned } = scanFiles(root, files, needles);
  assert.ok(files.some((f) => f.startsWith(OWN_TREE)), 'the tool\'s own files are in the list');
  assert.ok(scanned > 50, `only ${scanned} files read`);
  for (const h of hits.filter((x) => x.allowed)) t.diagnostic(`allowed, a leak the repository already held: ${h.file}:${h.line} ${h.key}`);
  const bad = hits.filter((x) => !x.allowed).map((x) => `${x.file}:${x.line} ${x.key}`);
  assert.deepEqual(bad, [], 'private values in files git would commit (file:line and key path; the values are never printed)');
});
