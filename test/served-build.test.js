// G2 acceptance tests: isolated temp build, source-only sentinel visibility without rebuilding docs/,
// deliberate stale/mismatched HTML serving aborting as Invalid (exit 2) before the first check, and
// identical byte reuse across jobs=1, jobs=4, full/filtered, and isolated retry.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as LIB from '../tools/lib/ratchet.mjs';
import { findEsbuildBin } from '../tools/lib/esbuild.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(HERE, '..');
const ESBUILD_BIN = findEsbuildBin(REPO) || '';
const LOCAL_PW = path.join(REPO, 'node_modules', 'playwright', 'index.mjs');

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  if (ESBUILD_BIN) env.ESBUILD_BIN = ESBUILD_BIN;
  if (fs.existsSync(LOCAL_PW) && !env.PLAYWRIGHT_MJS) env.PLAYWRIGHT_MJS = LOCAL_PW;
  return env;
}

function runNode(script, args, { cwd = REPO, env = {} } = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: 'utf8',
    env: cleanEnv(env),
    timeout: 420_000,
    maxBuffer: 32 * 1024 * 1024,
  });
}

function runNodeAsync(script, args, { cwd = REPO, env = {} } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd,
      env: cleanEnv(env),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
  });
}

function parseVerdictFromOutput(stdout) {
  const line = String(stdout || '').split('\n').find((l) => l.startsWith(LIB.VERDICT_MARKER));
  return line ? JSON.parse(line.slice(LIB.VERDICT_MARKER.length)) : null;
}

/**
 * Create a disposable repo copy using the REAL tools/build.mjs, tools/ratchet.mjs, tools/lib/ratchet.mjs,
 * and the REAL harness edges of tools/check.mjs with the REAL tools/check/harness.mjs and helpers (with 4 fast test
 * sections, in two files of their own loaded where the real sections stand, verifying the source sentinel,
 * service-worker blocking, and a deterministic flake for retry-byte-reuse verification).
 */
function makeDisposableRepo(t, { sentinel = 'FRESH_SRC_SENTINEL_V2', staleSentinel = 'STALE_DOCS_SENTINEL_V1', flakeStateFile = '' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-served-build-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const put = (rel, content) => {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  };
  const copy = (rel) => {
    const dst = path.join(dir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(REPO, rel), dst);
  };

  put('package.json', '{"name":"orbiflow-fixture","type":"module"}\n');
  put('src/page.template.html', '<!doctype html><html><head><meta charset="utf-8"><style>/*__INLINE_CSS__*/</style></head><body><div id="sentinel"></div><script>/*__INLINE_JS__*/</script></body></html>\n');
  put('src/page.css', 'body { margin: 0; background: #111; color: #eee; }\n');
  put('src/page.js', [
    `const SENTINEL = ${JSON.stringify(sentinel)};`,
    'window.__G2_SENTINEL__ = SENTINEL;',
    'const el = document.getElementById("sentinel");',
    'if (el) el.textContent = SENTINEL;',
    'window.orbiflow = { state: () => ({ sentinel: SENTINEL, moving: false, settling: false, print: "jets", kind: "H", sig: "3333" }), setDecompose: () => {}, setPrint: () => {}, setMarks: () => {} };',
    '',
  ].join('\n'));
  put('src/orbiflow-coi-sw.js', '// disposable service worker\nself.addEventListener("fetch", () => {});\n');
  // Stub source modules imported at top of tools/check.mjs
  put('src/turn.js', 'export const qmul = () => [0,0,0,1]; export const qconj = () => [0,0,0,1];\n');
  put('src/hyp.js', 'export const ORIGIN = [0,0,1];\n');
  put('src/chart.js', 'export const chartGeom = () => ({ y0Base: 0, SBase: 1 });\n');
  put('src/play.js', 'export const noop = () => {};\n');
  // Any other module of src/ that tools/check.mjs, or a helper of tools/check/helpers/ (the split, Sun 13 Dec 2026),
  // imports at its top gets an empty stand-in: the fixture's four sections call none of them, and a new check that
  // brings a new import must not break this test (as src/sphere-chart.js did on Sun 13 Dec 2026, when b20385d's import
  // met this fixture on main).
  const helpers = fs.existsSync(path.join(REPO, 'tools', 'check', 'helpers')) ? fs.readdirSync(path.join(REPO, 'tools', 'check', 'helpers')).filter((f) => f.endsWith('.mjs')).map((f) => `tools/check/helpers/${f}`) : [];
  for (const rel of ['tools/check.mjs', ...helpers]) {
    for (const m of fs.readFileSync(path.join(REPO, rel), 'utf8').matchAll(/^(?:export )?const \w+ = await import\(path\.join\(here, '\.\.', 'src', '([\w.-]+)'\)\);/gm)) {
      if (!fs.existsSync(path.join(dir, 'src', m[1]))) put(`src/${m[1]}`, 'export {};\n');
    }
  }
  put('tools/perf/traces.mjs', 'export const TELEMETRY_TRACES = [];\n');
  put('tools/lib/stepped-page.mjs', 'export const steppedInit = () => {}; export const pictureOf = () => null; export const picturesApart = () => 0; export const sharpnessOf = () => 0;\n');
  put('tools/lib/frames.mjs', 'export const noop = () => {};\n');

  // Deliberately STALE committed docs/index.html (different sentinel and old build stamp)
  const staleHtml = `<!doctype html><html><head><meta charset="utf-8"><style>body{}</style></head><body><div id="sentinel">${staleSentinel}</div><script>window.__ORBIFLOW_BUILD__="0000000";window.__ORBIFLOW_BUILD_TS__="2026-01-01T00:00:00.000Z";window.__G2_SENTINEL__=${JSON.stringify(staleSentinel)};</script></body></html>\n`;
  put('docs/index.html', staleHtml);
  put('docs/orbiflow-coi-sw.js', '// stale sw\n');

  // Copy REAL build, ratchet, lib, playwright, devices, and the split's harness and helpers
  for (const rel of [
    'tools/build.mjs',
    'tools/ratchet.mjs',
    'tools/lib/ratchet.mjs',
    'tools/lib/esbuild.mjs',
    'tools/lib/playwright.mjs',
    'tools/lib/devices.mjs',
    'tools/check/harness.mjs',
    ...helpers,
  ]) copy(rel);

  // Splice 4 fast sentinel sections into the REAL tools/check.mjs harness edges
  const realCheck = fs.readFileSync(path.join(REPO, 'tools', 'check.mjs'), 'utf8');
  const startMarker = '// ---- Registered test sections ----';
  const endMarker = '// ---- coordinator / worker pool runner';
  const iStart = realCheck.indexOf(startMarker);
  const iEnd = realCheck.indexOf(endMarker);
  assert.ok(iStart > 0 && iEnd > iStart, 'tools/check.mjs must contain harness section markers');

  // (the four sections stand in two files of their own, as every section of the split does, loaded where the real ones
  // stand: they import what they use from the real harness)
  const FIXTURE_SECTIONS = ['tools/check/fixture/sentinels.mjs', 'tools/check/fixture/flaky.mjs'];
  put(FIXTURE_SECTIONS[0], `import { browser, base, ok, section } from '../harness.mjs';

for (const label of ['alpha', 'beta', 'gamma']) {
  section('sentinel-' + label, async () => {
    const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
    const page = await ctx.newPage();
    await page.goto(base, { waitUntil: 'load' });
    const got = await page.evaluate(() => ({
      sentinel: window.__G2_SENTINEL__,
      text: document.getElementById('sentinel')?.textContent || '',
      swControlled: Boolean(navigator.serviceWorker && navigator.serviceWorker.controller),
      build: window.__ORBIFLOW_BUILD__,
    }));
    ok(got.sentinel === ${JSON.stringify(sentinel)} && got.text === ${JSON.stringify(sentinel)}, 'served browser bytes contain fresh source-only sentinel', '(' + got.sentinel + ')');
    ok(got.swControlled === false, 'service worker is blocked in check browser context');
    await ctx.close();
  }, 1);
}
`);
  put(FIXTURE_SECTIONS[1], `import fs from 'node:fs';
import { browser, base, ok, section } from '../harness.mjs';

section('sentinel-flaky', async () => {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: 'load' });
  const got = await page.evaluate(() => window.__G2_SENTINEL__);
  ok(got === ${JSON.stringify(sentinel)}, 'flaky section also sees fresh source-only sentinel', '(' + got + ')');
  const markerFile = ${JSON.stringify(flakeStateFile)};
  if (markerFile) {
    const seenBefore = fs.existsSync(markerFile);
    if (!seenBefore) fs.writeFileSync(markerFile, 'pass1');
    ok(seenBefore, 'passes on isolated retry (deterministic pass-1 flake)');
  } else {
    ok(true, 'passes on isolated retry (deterministic pass-1 flake)');
  }
  await ctx.close();
}, 1);
`);
  const testSections = `\n${startMarker}\n${FIXTURE_SECTIONS.map((f) => `await import('./${f.slice('tools/'.length)}');`).join('\n')}\n`;
  put('tools/check.mjs', realCheck.slice(0, iStart) + testSections + '\n' + realCheck.slice(iEnd));
  put('test/check-baseline.json', LIB.baselineText({ about: 'fixture', recorded: { at: '2026-12-12', build: 'fixture', on: 'test' }, failing: [] }));

  // Initialize git repo so build.mjs records real sourceRev & sourceDirty
  const gitEnv = cleanEnv({
    GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.invalid',
    GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.invalid',
  });
  const git = (...a) => {
    const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', env: gitEnv });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'fixture base');

  return { dir, staleHtml, staleSha: LIB.sha256Hex(staleHtml), git, sections: FIXTURE_SECTIONS };
}

test('G2 acceptance 1 & 3: source-only sentinel without rebuilding docs/ is checked live across jobs=1, jobs=4, filtered, full, and retry reuses identical bytes', (t) => {
  const flakeMarker = path.join(os.tmpdir(), `orbiflow-g2-flake-${process.pid}-${Date.now()}.flag`);
  t.after(() => fs.rmSync(flakeMarker, { force: true }));

  const { dir, staleSha, sections } = makeDisposableRepo(t, {
    sentinel: 'FRESH_SRC_SENTINEL_V2',
    staleSentinel: 'STALE_DOCS_SENTINEL_V1',
    flakeStateFile: flakeMarker,
  });

  // Now mutate ONLY src/page.js in the working tree (making the tree dirty WITHOUT touching docs/index.html!)
  const pageJsPath = path.join(dir, 'src', 'page.js');
  const dirtySentinel = 'DIRTY_SRC_ONLY_SENTINEL_V3';
  fs.writeFileSync(pageJsPath, fs.readFileSync(pageJsPath, 'utf8').replaceAll('FRESH_SRC_SENTINEL_V2', dirtySentinel));
  // Update the sections' expected sentinel to match the uncommitted src/page.js change
  for (const rel of sections) {
    const p = path.join(dir, rel);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replaceAll('FRESH_SRC_SENTINEL_V2', dirtySentinel));
  }

  // 1) Full run with --jobs 4 (triggers deterministic flake in sentinel-flaky -> isolated retry on IDENTICAL bytes!)
  const r4 = runNode(path.join(dir, 'tools', 'ratchet.mjs'), ['--jobs', '4', '--skip-gen'], { cwd: dir });
  assert.equal(r4.status, 0, `jobs=4 full+retry failed:\n${r4.stdout}\n${r4.stderr}`);
  const v4 = parseVerdictFromOutput(r4.stdout);
  assert.ok(v4, 'structured verdict emitted');
  assert.equal(v4.valid, true);
  assert.equal(v4.status, 'flaky');
  assert.equal(v4.flaky.length, 1);
  assert.equal(v4.flaky[0].section, 'sentinel-flaky');
  assert.equal(v4.build.sourceDirty, true, 'manifest records dirty source tree even when git SHA did not change');
  assert.ok(v4.build.sourceRev && v4.build.sourceRev.length >= 7, 'logs source revision');
  assert.ok(v4.build.bundleStamp?.build && v4.build.bundleStamp?.buildTs, 'logs bundle stamp separately');
  assert.ok(v4.build.servedSha256 && v4.build.servedSha256.length === 64, 'logs served response SHA-256 separately');
  assert.notEqual(v4.build.servedSha256, staleSha, 'must NOT serve stale committed docs/index.html');

  // Verify pass 1 and pass 2 served the EXACT same bytes (identical servedSha256 and bundleStamp!)
  const parts = LIB.splitRatchetOutput(r4.stdout);
  const p1 = LIB.parseRun(parts.first.join('\n'));
  const p2 = LIB.parseRun(parts.again.join('\n'));
  assert.equal(p1.valid, true);
  assert.equal(p2.valid, true);
  assert.equal(p1.build.servedSha256, p2.build.servedSha256, 'retry MUST reuse identical served bytes');
  assert.deepEqual(p1.build.bundleStamp, p2.build.bundleStamp, 'retry MUST reuse identical bundle stamp');
  assert.equal(p1.workers.digests.length, 4, 'all 4 workers verified served digest');
  for (const wd of p1.workers.digests) {
    assert.equal(wd.ok, true);
    assert.equal(wd.servedSha256, p1.build.servedSha256);
    assert.equal(wd.swControlled, false);
  }

  // Verify docs/index.html was left 100% UNTOUCHED
  const docsAfter = fs.readFileSync(path.join(dir, 'docs', 'index.html'), 'utf8');
  assert.equal(LIB.sha256Hex(docsAfter), staleSha, 'docs/index.html must remain untouched');
  assert.ok(docsAfter.includes('STALE_DOCS_SENTINEL_V1'));

  // 2) Filtered run with --jobs 1
  const r1 = runNode(path.join(dir, 'tools', 'ratchet.mjs'), ['--jobs', '1', '--filter', 'sentinel-alpha', '--skip-gen'], { cwd: dir });
  assert.equal(r1.status, 0, `jobs=1 filtered failed:\n${r1.stdout}\n${r1.stderr}`);
  const v1 = parseVerdictFromOutput(r1.stdout);
  assert.equal(v1.valid, true);
  assert.equal(v1.status, 'pass');
  assert.equal(v1.whole, false);
  assert.equal(v1.sectionsRan, 1);
  assert.equal(v1.build.sourceDirty, true);
  assert.equal(LIB.sha256Hex(fs.readFileSync(path.join(dir, 'docs', 'index.html'), 'utf8')), staleSha);
});

test('G2 acceptance 2: deliberately serving stale/mismatched HTML against manifest aborts as Invalid (exit 2) before the first check (disk & live HTTP workers)', async (t) => {
  const { dir } = makeDisposableRepo(t, { sentinel: 'FRESH_CHECK_SENTINEL', staleSentinel: 'STALE_SERVED_SENTINEL' });
  const freshDir = path.join(dir, 'tmp-fresh');
  const staleDir = path.join(dir, 'tmp-stale');
  const freshManifest = path.join(freshDir, 'manifest.json');

  // Build fresh artifact + manifest
  const b = runNode(path.join(dir, 'tools', 'build.mjs'), ['--out-dir', freshDir, '--manifest', freshManifest, '--skip-gen', '--quiet'], { cwd: dir });
  assert.equal(b.status, 0, b.stdout + b.stderr);
  assert.ok(fs.existsSync(freshManifest));

  // Prepare deliberately mismatched stale directory
  fs.mkdirSync(staleDir, { recursive: true });
  fs.copyFileSync(path.join(dir, 'docs', 'index.html'), path.join(staleDir, 'index.html'));
  fs.copyFileSync(path.join(dir, 'docs', 'orbiflow-coi-sw.js'), path.join(staleDir, 'orbiflow-coi-sw.js'));

  // 2a) check.mjs --serve-dir <staleDir> --manifest <freshManifest> -> Invalid (exit 2) BEFORE first check
  const cDisk = runNode(path.join(dir, 'tools', 'check.mjs'), ['--serve-dir', staleDir, '--manifest', freshManifest, '--jobs', '1'], { cwd: dir });
  assert.equal(cDisk.status, 2, `expected exit 2 on stale dir mismatch, got ${cDisk.status}\n${cDisk.stdout}\n${cDisk.stderr}`);
  assert.doesNotMatch(cDisk.stdout, /^(ok {3}|FAIL )/m, 'ZERO checks must run before digest mismatch abort');
  const pDisk = LIB.parseRun(cDisk.stdout);
  assert.equal(pDisk.valid, false);
  assert.ok(pDisk.invalidReasons.some((r) => /digest mismatch/i.test(r)), pDisk.invalidReasons.join('; '));

  // 2b) ratchet.mjs --serve-dir <staleDir> --manifest <freshManifest> -> Invalid (exit 2) BEFORE first check
  const rDisk = runNode(path.join(dir, 'tools', 'ratchet.mjs'), ['--serve-dir', staleDir, '--manifest', freshManifest, '--jobs', '4'], { cwd: dir });
  assert.equal(rDisk.status, 2, `expected ratchet exit 2 on stale dir mismatch, got ${rDisk.status}\n${rDisk.stdout}\n${rDisk.stderr}`);
  const vDisk = parseVerdictFromOutput(rDisk.stdout);
  assert.equal(vDisk.status, 'invalid');
  assert.equal(vDisk.valid, false);
  assert.equal(vDisk.counts.total, 0, 'zero checks ran');

  // 2c) Live HTTP server serving stale bytes against fresh manifest (exercises in-worker Chromium verifyServedBuild!)
  const staleBytes = fs.readFileSync(path.join(staleDir, 'index.html'));
  const staleSw = fs.readFileSync(path.join(staleDir, 'orbiflow-coi-sw.js'));
  const srv = http.createServer((req, res) => {
    const p = (req.url || '/').split('?')[0];
    if (p === '/orbiflow-coi-sw.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
      res.end(staleSw);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    res.end(staleBytes);
  });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  t.after(() => srv.close());
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;

  for (const jobs of ['1', '4']) {
    const cHttp = await runNodeAsync(path.join(dir, 'tools', 'check.mjs'), ['--url', url, '--manifest', freshManifest, '--jobs', jobs], { cwd: dir });
    assert.equal(cHttp.status, 2, `jobs=${jobs} HTTP mismatch expected exit 2, got ${cHttp.status}\n${cHttp.stdout}\n${cHttp.stderr}`);
    assert.doesNotMatch(cHttp.stdout, /^(ok {3}|FAIL )/m, `jobs=${jobs}: ZERO checks must run when browser receives mismatched bytes`);
    const pHttp = LIB.parseRun(cHttp.stdout);
    assert.equal(pHttp.valid, false);
    assert.ok(
      pHttp.invalidReasons.some((r) => /digest mismatch|stamp mismatch|build verification failed/i.test(r)),
      `jobs=${jobs} reasons: ${pHttp.invalidReasons.join('; ')}`,
    );
  }
});
