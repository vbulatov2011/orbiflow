// lab/play4x.mjs without a browser (DESIGN-v3 §6c, §7, §8): the rotation's planner on the page's own chart lists, the
// pace of a case, the address kept safe, the telemetry guard, a case's numbers and verdict, the screens of
// tools/lib/devices.mjs, the command line's offline modes. Nothing here starts Chrome: the browser runs on the mini.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import * as X from '../lab/play4x.mjs';
import * as C from '../lib/lab/cells.mjs';
import { readStamp } from '../lib/live.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..');            // tools/jerk-daily/test -> the orbiflow checkout
const PLAY4X = join(HERE, '..', 'lab', 'play4x.mjs');
const SCREENS = await import(pathToFileURL(join(REPO, 'tools', 'lib', 'devices.mjs')).href);
const screen = (id) => SCREENS.pick(id)[0];
const CATALOGUE = JSON.parse(readFileSync(join(REPO, 'data', 'famous-orbifolds.json'), 'utf8'));
const PRINTS14 = Array.from({ length: 14 }, (_, i) => `print${i + 1}`);
const SYNTH_LISTS = { H: ['h1', 'h2', 'h3'], S: ['s1', 's2', 's3'], wallpaper: ['w1', 'w2', 'w3'], frieze: ['f1', 'f2'] };
const SYNTH_CAT = { H: [{ ascii: '237' }, { ascii: '2223' }], S: [{ ascii: '*532' }], wallpaper: [{ ascii: '632' }], frieze: [{ ascii: 'ii' }] };
const nights = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const chartCount = (lists) => Object.values(lists).reduce((s, l) => s + l.length, 0);

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'jd-play4x-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// ------------------------------------------------------------------------------------------------ the rotation
test('the rotation: 14 prints over 7 nights, 2 a night, each in every chart of its kind: 22 cases a night with 11 charts', () => {
  for (const start of ['2026-12-12', '2027-03-01', '2028-02-26']) {
    const seen = new Set();
    for (const night of nights(start, 7)) {
      const plan = X.planRotation({ prints: PRINTS14, lists: SYNTH_LISTS, catalogue: SYNTH_CAT, night });
      assert.equal(plan.slice, 2);
      assert.equal(plan.prints.length, 2);
      assert.equal(plan.cases.length, 22, `${night}: 2 prints × 11 charts`);
      assert.ok(plan.cases.every((c) => !c.status && c.hash && c.source === 'rotation'), 'every case can be taken');
      for (const p of plan.prints) seen.add(p);
      // each print in each chart of each kind, on that kind's surface of the night
      for (const p of plan.prints) for (const [kind, charts] of Object.entries(SYNTH_LISTS)) for (const chart of charts) {
        const c = plan.cases.find((x) => x.want.print === p && x.want.chart === chart && x.kind === kind);
        assert.ok(c, `${night}: ${p} · ${chart}`);
        assert.equal(c.want.sig, plan.surfaces[kind]);
        assert.match(c.hash, new RegExp(`^k=[^&]+&print=${p}&chart=${chart}$`));
      }
    }
    assert.equal(seen.size, 14, `7 nights from ${start} cover every print`);
  }
});

test('the rotation on the page\'s own chart lists: every print in 7 nights, prints × predicated charts cases a night', async () => {
  const { lists, missing } = await X.chartLists(REPO);
  assert.deepEqual(missing, []);
  assert.deepEqual(Object.keys(lists).sort(), ['H', 'S', 'frieze', 'wallpaper']);
  // the lists are the page's: the same as its modules export
  for (const L of X.CHART_LISTS) {
    const m = await import(pathToFileURL(join(REPO, L.file)).href);
    assert.deepEqual(lists[L.kind], m[L.name]);
  }
  const { sphereSubtype, sphereChartsFor } = await import(pathToFileURL(join(REPO, 'src', 'sphere-chart.js')).href);
  const { makeModel, parseSignature } = await import(pathToFileURL(join(REPO, 'src', 'model.js')).href);
  const cat = X.catalogueByKind(CATALOGUE);
  const seen = new Set();
  for (const night of nights('2026-12-12', 7)) {
    const plan = X.planRotation({ prints: PRINTS14, lists, catalogue: cat, night });
    const sCharts = sphereChartsFor(sphereSubtype(makeModel(parseSignature(plan.surfaces.S))));
    const validCharts = chartCount(lists) - lists.S.length + sCharts.length;
    assert.equal(plan.cases.length, 2 * validCharts);
    assert.ok(plan.cases.every((c) => !c.status), plan.cases.filter((c) => c.status).map((c) => c.why).join('; '));
    plan.prints.forEach((p) => seen.add(p));
  }
  assert.equal(seen.size, 14);
});

test('a 15th print widens the slice by itself: 3 a night, every print within a week', () => {
  const prints = [...PRINTS14, 'print15'];
  const seen = new Set();
  for (const night of nights('2026-12-12', 7)) {
    const plan = X.planRotation({ prints, lists: SYNTH_LISTS, catalogue: SYNTH_CAT, night });
    assert.equal(plan.slice, 3);
    assert.equal(plan.cases.length, 33);
    plan.prints.forEach((p) => seen.add(p));
  }
  assert.equal(seen.size, 15);
  assert.deepEqual(X.slicePrints(['a'], 5), { size: 1, slices: 1, of: 1, prints: ['a'] });
  assert.equal(X.slicePrints([], 5).prints.length, 0);
});

test('a kind with no surface or no chart list fails its cases with the reason; no prints or no night is one failed case', () => {
  const plan = X.planRotation({ prints: ['a', 'b'], lists: { H: ['disc'], frieze: ['ring'] }, missing: [{ kind: 'S', why: 'src/sphere-chart.js has no list SPHERE_CHARTS: the S charts could not be read' }],
    catalogue: { H: [{ ascii: '237' }] }, night: '2026-12-12' });
  const failed = plan.cases.filter((c) => c.status === 'failed');
  assert.equal(plan.cases.length, 1 * 3);
  assert.deepEqual(failed.map((c) => c.why), ['the catalogue has no frieze surface', 'src/sphere-chart.js has no list SPHERE_CHARTS: the S charts could not be read']);
  const none = X.planRotation({ prints: [], lists: SYNTH_LISTS, catalogue: SYNTH_CAT, night: '2026-12-12' });
  assert.equal(none.cases.length, 1);
  assert.match(none.cases[0].why, /gave no list of prints/);
  const noNight = X.planRotation({ prints: PRINTS14, lists: SYNTH_LISTS, catalogue: SYNTH_CAT, night: 'tonight' });
  assert.match(noNight.cases[0].why, /no night to turn the rotation by/);
  // a verdict for a planned failure: FAIL, with its reason
  const v = X.verdictOf({ ...failed[0] });
  assert.equal(v.verdict, 'FAIL');
});

test('not offered, replaced by the page, a chart that is not the one asked: from what the page shows after a fresh load', () => {
  const want = { print: 'clocks', chart: 'uhp', sig: '433' };
  assert.deepEqual(X.statusOf(want, { print: 'jets', chart: 'uhp', offered: false }), { status: 'not offered', why: "the clocks print is not in this surface's menu" });
  assert.deepEqual(X.statusOf(want, { print: 'figure', chart: 'uhp', offered: true }), { status: 'replaced by the page', why: 'the page shows the figure print instead' });
  assert.equal(X.statusOf(want, { print: 'clocks', chart: 'disc', offered: true }).status, 'failed');
  assert.equal(X.statusOf(want, { print: 'clocks', chart: 'uhp', offered: true }).status, 'measure');
  assert.equal(X.statusOf(null, { print: 'x' }).status, 'measure', 'a cell has no wanted print: measured as it opens');
  // neither ok nor FAIL
  for (const status of ['not offered', 'replaced by the page', 'not reached']) assert.equal(X.verdictOf({ status }).verdict, null);
});

test('the night\'s turn, surfaces and lists agree with lib/lab/cells.mjs\'s rotation input', async () => {
  const input = await C.rotationInput({ root: REPO });
  const { lists } = await X.chartLists(REPO);
  const cat = X.catalogueByKind(CATALOGUE);
  for (const kind of Object.keys(lists)) {
    assert.deepEqual(lists[kind], input.charts[kind], `${kind} charts`);
    assert.deepEqual(cat[kind].map((e) => e.ascii), input.surfaces[kind].map((e) => e.ascii), `${kind} surfaces`);
  }
  for (const night of nights('2026-12-10', 9)) {
    assert.equal(X.nightIndex(night), C.nightNumber(night));
    const plan = X.planRotation({ prints: PRINTS14, lists, catalogue: cat, night });
    const theirs = C.surfacesForNight(input, night);
    for (const kind of Object.keys(lists)) assert.equal(plan.surfaces[kind], theirs[kind].ascii, `${night} ${kind}`);
  }
});

// ------------------------------------------------------------------------------------------------ the pace and the address
test('the pace: his playing address keeps its rate and tc, one not playing gets ×4, an override wins; play=1 is left to Play', () => {
  const his = 'k=433&print=clocks&chart=uhp&rate=5.28&play=1&tc=12.5&skiplog=https%3A%2F%2Fexample.workers.dev&device=x';
  assert.deepEqual(X.paceOf(his), { rate: 5.28, playing: true, given: 'address' });
  assert.equal(X.loadHashOf(his), 'k=433&print=clocks&chart=uhp&rate=5.28&tc=12.5');
  assert.deepEqual(X.paceOf('k=433&play=1'), { rate: 1, playing: true, given: 'page' });
  assert.deepEqual(X.paceOf('k=433&print=jets'), { rate: 4, playing: false, given: 'four' });
  assert.deepEqual(X.paceOf('k=433&rate=-5&play=1'), { rate: -5, playing: true, given: 'address' });
  assert.equal(X.paceOf('k=433', 2).rate, 2);
  assert.equal(X.paceOf('k=433', 'x').rate, 4, 'an override that is not a number is no override');
  assert.equal(X.paceKey(5.28), 'play@4');
  assert.equal(X.paceKey(-4), 'play@4');
  assert.equal(X.paceKey(1), 'play@1');
});

test('the address is kept safe as lib/lab/cells.mjs keeps it (the two copies agree)', () => {
  const long = Array.from({ length: 300 }, (_, i) => `p${i}=${'x'.repeat(5)}`).join('&');
  for (const h of ['', '#', '#k=237&print=jets', 'k=237&SKIPLOG=x&api=y&coi=1&sync=1&repro=2', 'k=237&u=javascript:alert(1)&v=https%3A%2F%2Fx.example', 'k=2*22&tc=1.5&bad key=1&=x&', long]) {
    assert.equal(X.safeHash(h), C.safeHash(h), JSON.stringify(h.slice(0, 40)));
  }
  assert.ok(X.safeHash(long).length <= 2000 && !X.safeHash(long).endsWith('&'));
});

test('the page\'s build is read as lib/live.mjs reads it', () => {
  for (const html of ['<script>window.__ORBIFLOW_BUILD__="f1f0367";window.__ORBIFLOW_BUILD_TS__="2026-12-11T20:01:02Z"</script>',
    'window.__FN_BUILD__ = "15f06a2"', 'no stamp here', '']) {
    assert.deepEqual(X.stampOf(html), readStamp(html));
  }
});

// ------------------------------------------------------------------------------------------------ telemetry stays in the browser
function fakeContext() {
  const routes = [];
  return { routes, route: async (match, handler) => { routes.push({ match, handler }); } };
}

test('every context answers the collector\'s ingest path inside the browser and counts each post', async () => {
  const ctx = fakeContext();
  let posts = 0;
  await X.guardContext(ctx, () => { posts++; });
  assert.equal(ctx.routes.length, 1);
  const { match, handler } = ctx.routes[0];
  assert.equal(match(new URL('https://collector.example.workers.dev/api/ingest')), true);
  assert.equal(match(new URL('http://127.0.0.1:5555/index.html')), false);
  assert.equal(match(new URL('http://127.0.0.1:5555/api/ingest?x=1')), true);
  const fulfilled = [];
  await handler({ fulfill: async (o) => { fulfilled.push(o); } });
  assert.equal(posts, 1);
  assert.equal(fulfilled[0].status, 200);
  assert.deepEqual(JSON.parse(fulfilled[0].body), { ok: true, inserted: 0, ids: [] });

  // a browser another tool launched (play4x.mjs as its Playwright): each new context and page is guarded the same way
  const made = [];
  const browser = { newContext: async () => { const c = fakeContext(); made.push(c); return c; }, newPage: async () => { const c = fakeContext(); made.push(c); return c; } };
  let seen = 0;
  X.guardBrowser(browser, () => { seen++; });
  await browser.newContext({ viewport: { width: 10, height: 10 } });
  await browser.newPage();
  assert.equal(made.length, 2);
  assert.ok(made.every((c) => c.routes.length === 1));
  await made[1].routes[0].handler({ fulfill: async () => {} });
  assert.equal(seen, 1);
});

test('the shim never loads itself as Playwright, by any path', (t) => {
  const dir = scratch(t);
  const link = join(dir, 'pw.mjs');
  symlinkSync(PLAY4X, link);
  const yes = () => true;
  assert.equal(X.playwrightPath(null, { PLAYWRIGHT_MJS: PLAY4X, JD_PLAYWRIGHT: '/opt/example/playwright/index.mjs' }, yes), '/opt/example/playwright/index.mjs');
  assert.notEqual(X.playwrightPath(null, { PLAYWRIGHT_MJS: link }, yes), link);
  assert.notEqual(X.playwrightPath(null, { PLAYWRIGHT_MJS: PLAY4X }, yes), PLAY4X);
  assert.equal(X.playwrightPath(null, { PLAYWRIGHT_MJS: PLAY4X }, () => false), 'playwright');
  assert.equal(X.playwrightPath('/opt/example/repo', {}, (p) => p.startsWith('/opt/example/repo')), '/opt/example/repo/node_modules/playwright/index.mjs');
});

test('the page is served on 127.0.0.1 only: the page, its worker, nothing else', async (t) => {
  const dir = scratch(t);
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>t</title>');
  writeFileSync(join(dir, 'orbiflow-coi-sw.js'), '// worker');
  const { server, stats, base } = await X.serve(join(dir, 'index.html'));
  t.after(() => server.close());
  assert.equal(server.address().address, '127.0.0.1');
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/index\.html$/);
  assert.equal((await fetch(base)).status, 200);
  assert.equal((await fetch(new URL('/orbiflow-coi-sw.js', base))).status, 200);
  assert.equal((await fetch(new URL('/data/other.json', base))).status, 404);
  assert.equal(stats.notFound, 1);
});

// ------------------------------------------------------------------------------------------------ a case's numbers
function raw({ frames = 150, ghostText = '', pops = 0, kind = 'go', ms = 2500, blurEvery = 2 } = {}) {
  return {
    seen: Array.from({ length: frames }, (_, i) => ({ blur: i % blurEvery === 0, ghosts: 0 })), ms, playKind: kind,
    f: { pops, ghost: { ghostFrames: 4, movingFrames: 140, shutterCoveredPct: 96.4, stepPx: 31.25, maxScore: 0.512, grade: 'moderate', copies: 2.04 } },
    mark: { ghostText },
    perf: { frames: 150, scriptTotalMs: { n: 150, p50: 3.21, p95: 6.5, max: 9 }, gpuTotalMs: { n: 150, p50: 1.1, p95: 2.2, max: 3 } },
  };
}

test('a case\'s numbers: the top line\'s ghosts beside the meter\'s moving frames, shutter share and worst step; pops; ms a frame', () => {
  const s = X.summarize(raw({ ghostText: '3 ghosts' }));
  assert.equal(s.frames, 150);
  assert.equal(s.ghostFrames, 3);
  assert.equal(s.meterGhostFrames, 4);
  assert.equal(s.movingFrames, 140);
  assert.equal(s.shutterCoveredPct, 96.4);
  assert.equal(s.ghostStepPx, 31.25);
  assert.equal(s.ghostGrade, 'moderate');
  assert.equal(s.blurredFrames, 75);
  assert.equal(s.msP50, 4.31);
  assert.equal(s.msP95, 8.7);
  assert.equal(s.fps, 60);
  const clean = X.summarize(raw());
  assert.equal(clean.ghostFrames, 0);

  const measured = (x) => ({ id: 'n1', profile: 'laptop', rate: 4, status: 'measured', ...x });
  assert.deepEqual(X.verdictOf(measured(clean)), { verdict: 'ok', flags: [] });
  assert.deepEqual(X.verdictOf(measured(X.summarize(raw({ ghostText: '2 ghosts' })))).verdict, 'ok', 'two ghosts pass, as in clocks-sweep');
  assert.match(X.verdictOf(measured(s)).flags[0], /3 ghosts counted/);
  assert.match(X.verdictOf(measured(X.summarize(raw({ pops: 1 })))).flags[0], /1 pop on the page's meter/);
  assert.match(X.verdictOf(measured(X.summarize(raw({ kind: 'stop' })))).flags[0], /Play stopped \(stop\)/);
  assert.match(X.verdictOf(measured(X.summarize(raw({ frames: 100, ms: 30000 })))).flags[0], /only 100 of 150 frames/);
  assert.match(X.verdictOf({ status: 'dropped', why: 'telemetry was on: not measured' }).flags[0], /telemetry was on/);

  const ok = { ...measured(clean), ...X.verdictOf(measured(clean)), shows: { sig: '433', print: 'clocks', chart: 'uhp' } };
  assert.match(X.lineOf(ok), /^ok {3}n1 \(laptop\) ×4: 433 · clocks · uhp: 150 frames, 0 ghosts \(140 moving; the meter's shutter cover 96\.4 %, the blur seen on in 75 frames; the worst ghost's step 31\.25 px\), 0 pops, 4\.31 ms a frame/);
  const bad = { ...measured(s), ...X.verdictOf(measured(s)) };
  assert.match(X.lineOf(bad), /^FAIL n1 .* — 3 ghosts counted$/);
  assert.match(X.lineOf({ id: 'r', status: 'not offered', why: 'x' }), /^-- {3}r: not offered \(x\)$/);
  const k = X.countsOf([ok, bad, { status: 'not offered' }, { status: 'replaced by the page' }, { status: 'not reached' }, { status: 'dropped', verdict: 'FAIL', telemetry: { posts: 2 } }]);
  assert.deepEqual(k, { cases: 6, measured: 2, notOffered: 1, replaced: 1, notReached: 1, failed: 2, withGhosts: 1, withPops: 0, posts: 2 });
});

// ------------------------------------------------------------------------------------------------ his screens, the spec, the command line
test('his screens come from tools/lib/devices.mjs; an iPad replay says it is Chromium and tells nothing of WebKit', async () => {
  const devices = await X.loadDevices(REPO);
  for (const id of ['laptop', 'ipad-chrome', 'pixel-9', 'pixel-10']) assert.deepEqual(devices.get(id), screen(id), id);
  assert.equal(devices.get('all'), null, 'a group is not one screen');
  assert.equal(devices.get('no-such-screen'), null);
  const ipad = X.engineNote(devices.get('ipad-chrome'));
  const pad = screen('ipad-chrome');
  assert.ok(ipad.startsWith(`headless Chromium at the size of ${pad.name} (${pad.viewport.width}×${pad.viewport.height} at ${pad.dpr}×, touch), not the device`), ipad);
  assert.match(ipad, /tells nothing of WebKit's drawing or timing/);
  const pixel = X.engineNote(devices.get('pixel-9'));
  const p9 = screen('pixel-9');
  assert.ok(pixel.includes(`${p9.viewport.width}×${p9.viewport.height} at ${p9.dpr}×`), pixel);
  assert.doesNotMatch(pixel, /WebKit/);
});

test('the spec\'s cases: the address made safe, the pace from it, the cell\'s reason kept as `picked`', () => {
  const cases = X.specCases({ cases: [
    { id: 'n1', source: 'named', cell: 'hyperbolic · clocks · uhp · play@4', hash: 'k=433&print=clocks&chart=uhp&rate=5.28&play=1&skiplog=https%3A%2F%2Fx.example', rate: 5.28,
      why: 'the 15:15 note on the iPad (ghosting), at ×5.28', notes: [{ id: 7, hhmm: '15:15', devKey: 'ipad' }], profile: 'ipad-chrome' },
    { id: 'u1', source: 'used', hash: 'k=3333&print=jets&chart=disc&rate=4&play=1', rank: 1 },
    { id: 'gone', hash: 'skiplog=https%3A%2F%2Fx.example' },
  ] }, { profile: 'laptop' });
  assert.equal(cases.length, 2, 'an address with nothing a lab may open is left out');
  assert.equal(cases[0].hash, 'k=433&print=clocks&chart=uhp&rate=5.28&play=1');
  assert.equal(cases[0].rate, 5.28);
  assert.equal(cases[0].pace, 'play@4');
  assert.equal(cases[0].picked, 'the 15:15 note on the iPad (ghosting), at ×5.28');
  assert.equal(cases[0].why, undefined);
  assert.equal(cases[0].profile, 'ipad-chrome');
  assert.equal(cases[1].profile, 'laptop');
  assert.equal(cases[1].rank, 1);
});

test('the command line: --size-of and --plan need no browser; a wrong call exits 2', () => {
  const node = (...args) => spawnSync(process.execPath, [PLAY4X, '--repo', REPO, ...args], { encoding: 'utf8', timeout: 60_000 });
  const l = screen('laptop');
  const size = node('--size-of', 'laptop');
  assert.equal(size.status, 0, size.stderr);
  assert.equal(size.stdout.trim(), `${l.viewport.width}x${l.viewport.height} ${l.dpr}`);
  const plan = node('--plan', '--night', '2026-12-12', '--prints', PRINTS14.join(','));
  assert.equal(plan.status, 0, plan.stderr);
  const j = JSON.parse(plan.stdout);
  assert.equal(j.prints.length, 2);
  assert.ok(j.cases.length >= 2 && j.cases.length % 2 === 0);
  assert.ok(j.cases.every((c) => c.hash === null || X.safeHash(c.hash) === c.hash));
  for (const bad of [['--device', 'pixel-9'], ['--hash', 'k=433'], ['--size-of', 'no-such-screen'], ['--frobnicate']]) {
    const r = node(...bad);
    assert.equal(r.status, 2, `${bad.join(' ')}: ${r.stderr}`);
  }
  assert.equal(X.parseArgs(['--device', 'pixel-9']).bad, '--device needs --hash');
  assert.equal(X.parseArgs(['--frames', '5']).frames, 10, 'at least 10 frames');
});
