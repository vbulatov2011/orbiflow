// Cover loss and restoration, rim and foreground colour, a reversal,
// near misses, clipping and blur in a single region, all with zero skips.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorkerHandler } from '../src/worker.js';
import { formatPopAndNearMissBatch } from '../../src/skip-log-format.js';
import { describeRiemannPole } from '../../src/riemann-pole.js';
import { slim } from '../../tools/jerk-daily/lib/telemetry.mjs';

const now = 1797123697912;
function api(t, cacheTtlMs = 0, onDb = null) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  onDb?.(db);
  // Use the worker's sequential D1 path and its real SQL.
  function prepare(sql, args = []) {
    assert.ok(Buffer.byteLength(sql) <= 100000, 'D1 statement length ' + Buffer.byteLength(sql));
    const stmt = db.prepare(sql);
    return {
      bind: (...values) => prepare(sql, values.map(v => v ?? null)),
      first: async () => stmt.get(...args),
      all: async () => ({ results: stmt.all(...args) }),
      async run() {
        const result = stmt.run(...args);
        return { success: true, meta: { changes: result.changes, last_row_id: result.lastInsertRowid } };
      },
    };
  }
  const worker = createWorkerHandler({ now: () => now, cacheTtlMs });
  return async (path, body) => {
    const request = new Request('https://collector.test/api/' + path, body ? {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body),
    } : {});
    const response = await worker.fetch(request, { DB: { prepare } });
    const data = response.headers.get('content-type')?.startsWith('text/')
      ? await response.text() : await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    return data;
  };
}

const episode = { app: 'orbiflow', ts: now - 10, deviceId: 'test', sig: '3333', print: 'jets',
  chart: 'uhp', frames: 90, skips: 0, primaryAction: 'wheel', durationMs: 1500 };
function check(record, expected) {
  for (const [key, value] of Object.entries(expected)) assert.equal(record[key], value, key);
}

test('a legacy array containing non-events cannot hide a real copy change', async t => {
  let db;
  const request = api(t, 0, database => { db = database; });
  await request('ingest', { ...episode, pops: 1, popEvents: [{ kind: 'scrolls-copies' }] });
  db.prepare('UPDATE episodes SET pop_events_json = ?').run('["stale",null,{"kind":"scrolls-copies"}]');
  const summary = await request('summary?app=orbiflow');
  assert.deepEqual(summary.kpis.popCauses, { 'scrolls-copies': 1 });
  assert.deepEqual(summary.byCombo[0].popCauses, { 'scrolls-copies': 1 });
});

test('compact reads report pop samples missing at capture even without transport trimming', async t => {
  const request = api(t);
  const events = Array.from({ length: 19 }, (_, i) => ({ t: 1000 + i * 75, kind: 'chroma-pop', score: 0.18 }));
  const batch = formatPopAndNearMissBatch(events, [], 0, null, episode.frames, now - 1500, 1000);
  assert.equal(batch.popEvents.length, 16);
  const { ids: [id] } = await request('ingest', { ...episode, ...batch, pops: events.length });
  const [compact] = (await request('episodes?compact=1')).episodes;
  assert.equal(compact.popsOmitted, 3);
  assert.deepEqual(compact.popCauses, { 'chroma-pop': 16 });
  assert.equal(compact.popEvents, undefined);
  for (const ep of [compact, await request('episodes/' + id), (await request('export?format=json')).episodes[0]]) {
    const daily = slim(ep, {});
    check(daily, { pops: 19, popsOmitted: 3 });
    assert.deepEqual(daily.popKinds, { 'chroma-pop': 16 });
  }
});

test('compact pop omissions use stored array slots, independent of names and unknown histories', async t => {
  let db;
  const request = api(t, 0, database => { db = database; });
  const cases = [
    ['[]', 4], ['[{},{"score":1},{"kind":"chroma-pop"}]', 1],
    ['[null,"old",{},{"kind":"chroma-pop"}]'], ['[1,2,3,4,5]'],
    [null], ['bad json'], ['{"kind":"chroma-pop"}'], ['null'],
  ];
  const { ids } = await request('ingest', { episodes: cases.map((_, i) => ({ ...episode, ts: now - 10 - i, pops: 4 })) });
  const update = db.prepare('UPDATE episodes SET pop_events_json = ? WHERE id = ?');
  cases.forEach(([json], i) => update.run(json, ids[i]));
  const { episodes } = await request('episodes?compact=1');
  assert.equal(episodes.length, cases.length);
  for (const ep of episodes) {
    const [json, omitted] = cases[ids.indexOf(ep.id)];
    assert.equal(ep.popsOmitted, omitted, String(json));
  }
});

test('POST to detail and JSON export preserves signed pop evidence and distinct near misses', async t => {
  const request = api(t);
  const loss = {
    kind: 'flicker-pop', tRelMs: 21, channel: 'rim-intensity-pop', direction: 'drop', flicker: true,
    renderPathFrom: 'domain-gl', renderPathTo: '2d-blur', score: 0.143, thresh: 0.14,
    dL: -0.123, dHF: -0.032, dFine: -0.001, dFg: -0.097, dSat: -0.066, dInk: -0.022,
    dOpp: 0.002, blkColorDelta: 0.116, dRimL: -0.222, dRimC: -0.122, dRimSat: 0.127, dOuterRimC: -0.049,
  };
  const cadence = { kind: 'cadence-jerk-pop', mode: 'play', tRelMs: 518, cv: 0.918, zeroFrac: 0 };
  const label = { kind: 'feature-label-jump', tRelMs: 914, score: 180, thresh: 130, px: 180 };
  const near = { kind: 'zoom-blur-pop', tRelMs: 35, dL: 0.026, dFine: -0.008, d2Fine: -0.011,
    score: 0.119, thresh: 0.12, reason: 'below-threshold', suppressed: false };
  const { ids } = await request('ingest', { ...episode, pops: 3, popEvents: [loss, cadence, label], nearMissPops: [near] });
  assert.equal(ids.length, 1);
  const detail = await request('episodes/' + ids[0]);
  const exported = await request('export?format=json&onlyPops=1');
  assert.equal(exported.episodes.length, 1);
  for (const ep of [detail, exported.episodes[0]]) {
    check(ep, { skips: 0, pops: 3, maxPopScore: 180, anomalyCount: 0 });
    assert.equal(ep.popEvents.length, 3);
    for (const [i, event] of [loss, cadence, label].entries()) check(ep.popEvents[i], event);
    check(ep.nearMissPops[0], near);
  }
});

test('compact, detail and export preserve the same dye sampling evidence for the daily report', async t => {
  const request = api(t);
  const fidelity = {
    regionPpt: { top: 1.03, center: 0, bottom: 2.107, left: null, right: '1.2', extra: 9 },
    peakRegionPpt: { top: 1.5, bottom: 3.5, left: 1.1, right: 2, center: 32769 },
    peakDyeFootprintCssPx: 2.112,
  };
  const { ids } = await request('ingest', { ...episode, fidelity, dyeFootprintCssPx: 1.32 });
  const detail = await request('episodes/' + ids[0]);
  const exported = await request('export?format=json');
  const [compact] = (await request('episodes?compact=1')).episodes;
  const expected = {
    regionPpt: { top: 1.03, bottom: 2.107 },
    peakRegionPpt: { top: 1.5, bottom: 3.5, left: 1.1, right: 2 },
    dyeFootprintCssPx: 1.32, peakDyeFootprintCssPx: 2.112,
  };
  for (const ep of [detail, exported.episodes[0], compact]) {
    const daily = slim(ep, {});
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual((ep === compact ? ep : ep.fidelity)[key], value, key);
      assert.deepEqual(daily[key], value, 'daily ' + key);
    }
  }
});

// n-1213-094926. The projected point at infinity can be in the middle
// of the screen on any Riemann print, with no timing or blank-frame fault.
const sphere = { ...episode, sig: '**', chart: 'riemann' };
const pole = { v: 1, probes: 5, holes: 3, radius: 43, inner: 2, outer: 171 };
const patchAtPole = { ...pole, probes: 3, holes: 0, finite: 1, inner: 97 };

test('a repeated gap at infinity reaches Issues and the agent brief with zero skips', async t => {
  const request = api(t);
  const cases = [
    ['jets', 'pattern', pole],
    ['weave', 'both', patchAtPole],
    ['kagome', 'pattern', { ...patchAtPole, finite: 3 }],
    ['clocks', 'pattern', { ...pole, inner: 97, holes: 0 }],
    ['waves', 'both', { ...pole, holes: 1 }],
  ];
  const episodes = cases.map(([print, visiblePanes, reading], i) => ({
    ...sphere, ts: now - 100 - i, print, sealId: 'pole-' + i,
    ...(i === 1 ? { visiblePanes, riemannPole: reading }
      : { diagnostics: { visiblePanes, riemannPole: { ...reading, pixels: 'discard' } } }),
  }));
  const { ids } = await request('ingest', { episodes });
  assert.equal(ids.length, cases.length);
  assert.equal((await request('ingest', { episodes })).deduplicated, cases.length);
  for (const path of ['episodes?compact=1', 'episodes', 'export?format=json']) {
    const rows = (await request(path)).episodes;
    assert.equal(rows.length, cases.length);
    for (const [i, ep] of rows.entries()) {
      check(ep, { skips: 0, pops: 0, anomalyCount: 0, blankFrames: 0 });
      assert.deepEqual(ep.riemannPole, cases[i][2]);
      assert.deepEqual(slim(ep, {}).riemannPole, cases[i][2]);
      if (ep.diagnostics) assert.deepEqual(ep.diagnostics.riemannPole, cases[i][2]);
    }
  }
  for (const compact of [0, 1])
    assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes.map(x => x.id), ids.slice(0, 3));
  assert.deepEqual((await request('episodes/' + ids[0])).diagnostics.riemannPole, pole);
  const agent = await request('agent?app=orbiflow');
  assert.deepEqual(agent.recentVisualEpisodes.map(e => e.diagnostics.riemannPole), cases.slice(0, 3).map(c => c[2]));
  assert.deepEqual(agent.recentAnomalyEpisodes, []);
  const detail = describeRiemannPole(pole);
  assert.ok(detail.length > 0);
  for (const path of ['episodes/' + ids[0] + '?format=md', 'agent?format=md', 'export?format=md'])
    assert.ok((await request(path)).includes(detail), path);
  for (const path of ['episodes/' + ids[1] + '?format=md', 'agent?format=md', 'export?format=md'])
    assert.ok((await request(path)).includes(describeRiemannPole(patchAtPole)), path);
  const [header, data, patch] = (await request('export?format=csv')).split('\n');
  const columns = header.split(','), row = data.split(',');
  for (const [name, value] of Object.entries(pole))
    assert.equal(row[columns.indexOf('riemannPole.' + name)], String(value));
  assert.equal(row[columns.indexOf('riemannPole.finite')], '');
  assert.equal(patch.split(',')[columns.indexOf('riemannPole.finite')], '1');
});

test('Riemann pole evidence survives trimmed stills on exit without inferring a frame count', async t => {
  const request = api(t);
  for (const reason of ['request', 'outbox']) {
    const trim = { v: 1, reason, originalBytes: 69000, traceDropped: 72, swipesDropped: 0,
      anomaliesDropped: 0, popsDropped: 0, skipsDropped: 0 };
    const still = { ...sphere, print: 'kagome', frames: 0, durationMs: 50, primaryAction: '', actions: [], reason: 'pagehide',
      diagnostics: { transportTrim: trim, visiblePanes: 'pattern', riemannPole: patchAtPole } };
    const { ids, droppedEmpty } = await request('ingest', { episodes: [
      still, ...[undefined, '0', 0.1].map(frames => ({ ...still, frames })),
      { ...still, chart: 'plane' }, { ...still, diagnostics: { riemannPole: pole } },
    ] });
    assert.equal(droppedEmpty, 5);
    assert.equal(ids.length, 1);
    const saved = await request('episodes/' + ids[0]);
    assert.equal(saved.frames, 0);
    assert.deepEqual(saved.diagnostics.transportTrim, trim);
    assert.deepEqual(saved.diagnostics.riemannPole, patchAtPole);
  }
  assert.deepEqual((await request('episodes?onlyIssues=1&compact=1')).episodes.map(e => e.riemannPole), [patchAtPole, patchAtPole]);
});

test('invalid or hidden Riemann readings stay unknown on ingestion and imported rows', async t => {
  let db;
  const request = api(t, 0, value => { db = value; });
  const invalid = [{ v: true }, { probes: 0 }, { probes: 1000001 }, { holes: -1 }, { holes: 6 },
    { holes: '3' }, { holes: 2.1 }, { radius: 2 }, { radius: 65536 }, { inner: -1 }, { inner: 256 },
    { outer: true }, { outer: 256 }, { outer: undefined }];
  const cases = [
    ...invalid.map(patch => ['pattern', patch]),
    ...[null, 0, -1, true, '1', 1.5, 6].map(finite => ['pattern', { finite }, 'riemann', 'weave']),
    ['both', { finite: 1 }],
    ...[undefined, null, 'unknown', 'mixed', 'surface', 'covered'].map(pane => [pane]),
    ['both', {}, 'disc'],
  ].map(([visiblePanes, patch, chart = 'riemann', print = 'jets'], i) => ({
    ...sphere, ts: now - 50 - i, chart, print, diagnostics: { visiblePanes, riemannPole: { ...pole, ...patch } },
  }));
  const { ids } = await request('ingest', { episodes: cases });
  assert.equal(ids.length, cases.length);
  for (const row of db.prepare('SELECT diagnostics_json FROM episodes').all())
    assert.equal(JSON.parse(row.diagnostics_json).riemannPole, undefined);
  const update = db.prepare('UPDATE episodes SET diagnostics_json=? WHERE id=?');
  for (const [i, record] of cases.entries()) update.run(JSON.stringify(record.diagnostics), ids[i]);
  for (const compact of [0, 1]) {
    const rows = (await request('episodes?compact=' + compact)).episodes;
    assert.equal(rows.length, cases.length);
    for (const ep of rows) {
      assert.equal(ep.riemannPole, undefined);
      assert.equal(ep.diagnostics?.riemannPole, undefined);
    }
    assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes, []);
  }
});

// n-1215-095544. Unfold occupies a guest canvas. A missing outline on
// that canvas is different from stray ink on the hidden Pattern pane.
const unfolded = { ...episode, mode: 'unfold', sig: '∞∞∞', chart: 'disc', primaryAction: 'surface-turn' };
const seams = { v: 1, phase: 3, at: 1000, checks: 4, expected: 38, missing: 2, faint: 0, sampled: 8, weak: 1 };

test('Unfold issues retain one selected frame through sealed retries, exports and the agent brief', async t => {
  const request = api(t);
  const cases = [
    seams,
    { ...seams, phase: 1, at: 330, missing: 0, faint: 1, sampled: 0, weak: 0 },
    { ...seams, phase: 2, at: 540, missing: 0, weak: 8 },
    { ...seams, missing: 0, sampled: 0, weak: 0 },
  ];
  const episodes = cases.map((s, i) => ({
    ...unfolded, ts: now - 100 - i, sealId: 'unfold-' + i,
    ...(i === 0 && { frames: 0 }),
    diagnostics: { visiblePanes: 'covered', unfoldSeams: { ...s, points: 'discard' } },
  }));
  const { ids } = await request('ingest', { episodes });
  assert.equal(ids.length, cases.length);
  assert.equal((await request('ingest', { episodes })).deduplicated, cases.length);
  for (const path of ['episodes?compact=1', 'episodes', 'export?format=json']) {
    const rows = (await request(path)).episodes;
    assert.equal(rows.length, cases.length);
    for (const [i, ep] of rows.entries()) {
      check(ep, { skips: 0, pops: 0, anomalyCount: 0, blankFrames: 0 });
      assert.deepEqual(ep.unfoldSeams, cases[i]);
      assert.deepEqual(slim(ep, {}).unfoldSeams, cases[i]);
      if (ep.diagnostics) assert.deepEqual(ep.diagnostics.unfoldSeams, cases[i]);
    }
  }
  for (const compact of [0, 1])
    assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes.map(x => x.id), ids.slice(0, 2));
  assert.deepEqual((await request('episodes/' + ids[0])).diagnostics.unfoldSeams, seams);
  const agent = await request('agent?app=orbiflow');
  assert.deepEqual(agent.recentVisualEpisodes.map(e => e.diagnostics.unfoldSeams), cases.slice(0, 2));
  assert.deepEqual(agent.recentAnomalyEpisodes, []);
  for (const path of ['episodes/' + ids[0] + '?format=md', 'agent?format=md', 'export?format=md']) {
    const md = await request(path);
    assert.match(md, /Unfold · tiling at 100%\. Of 38 expected strokes, 2 missing and 0 faint/);
    assert.match(md, /1 of 8 sample sites/);
  }
  assert.match(await request('episodes/' + ids[1] + '?format=md'), /Contrast unmeasured/);
  const [header, data] = (await request('export?format=csv')).split('\n');
  const columns = header.split(','), row = data.split(',');
  for (const [name, value] of Object.entries(seams))
    assert.equal(row[columns.indexOf('unfoldSeams.' + name)], String(value));
});

test('Unfold retains a still at exit only when actual renderer checks were recorded', async t => {
  const request = api(t);
  for (const reason of ['hidden', 'pagehide']) {
    const still = { ...unfolded, frames: 0, durationMs: 50, primaryAction: '', actions: [], reason,
      diagnostics: { unfoldSeams: { ...seams, checks: 1 } } };
    const { ids, droppedEmpty } = await request('ingest', { episodes: [
      still, { ...still, frames: undefined }, { ...still, frames: '0' }, { ...still, frames: 0.1 },
      { ...still, diagnostics: { unfoldSeams: { ...seams, checks: 0 } } }, { ...still, mode: 'zip' },
    ] });
    assert.equal(droppedEmpty, 5);
    assert.equal(ids.length, 1);
    const saved = await request('episodes/' + ids[0]);
    assert.equal(saved.frames, 0);
    assert.equal(saved.diagnostics.unfoldSeams.checks, 1);
  }
  assert.equal((await request('episodes?onlyIssues=1&compact=1')).episodes.length, 2);
});

test('Unfold samples require a renderer check and consistent counters, even in imported rows', async t => {
  let db;
  const request = api(t, 0, value => { db = value; });
  const invalid = [{ v: true }, { phase: 0 }, { phase: 4 }, { at: 1001 }, { at: -1 }, { checks: 0 },
    { checks: 1000001 }, { expected: 0 }, { expected: 20001 }, { missing: 39 }, { missing: '2' },
    { missing: 1.5 }, { missing: -1, faint: 3 }, { faint: -1 }, { faint: 37 },
    { sampled: 17 }, { sampled: -1 }, { weak: undefined }, { weak: -1 }, { weak: 9 }];
  const cases = [
    ...invalid.map(patch => [{}, patch]),
    ...['pattern', 'surface', 'zip', ''].map(mode => [{ mode }]), [{ frames: 0 }, { checks: 0 }],
  ].map(([view, patch], i) => ({
    ...unfolded, ts: now - 50 - i, ...view,
    diagnostics: { unfoldSeams: { ...seams, ...patch } },
  }));
  const { ids } = await request('ingest', { episodes: cases });
  assert.equal(ids.length, cases.length);
  for (const row of db.prepare('SELECT diagnostics_json FROM episodes').all())
    assert.equal(JSON.parse(row.diagnostics_json).unfoldSeams, undefined);
  const update = db.prepare('UPDATE episodes SET diagnostics_json=? WHERE id=?');
  for (const [i, record] of cases.entries()) update.run(JSON.stringify(record.diagnostics), ids[i]);
  for (const compact of [0, 1]) {
    const rows = (await request('episodes?compact=' + compact)).episodes;
    assert.equal(rows.length, cases.length);
    for (const ep of rows) {
      assert.equal(ep.unfoldSeams, undefined);
      assert.equal(ep.diagnostics?.unfoldSeams, undefined);
    }
    assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes, []);
  }
  // Compact SQL must also include a record with this field alone.
  update.run(JSON.stringify({ unfoldSeams: seams }), ids[0]);
  assert.deepEqual((await request('episodes?onlyIssues=1&compact=1')).episodes.map(e => e.unfoldSeams), [seams]);
});

const ringJump = { v: 1, copies: 8, period: 15, colors: 3, moved: 3, steps: 5, shift: 3,
  probes: 2, rows: 64, jumps: 16, hits: 2 };

test('ring join reaches Issues on repeated pixel evidence, independently of Time + Color closure', async t => {
  const request = api(t);
  const closed = { ...ringJump, period: 1, colors: 1, moved: 0, steps: 1, shift: 0, rows: 16, jumps: 8 };
  const geometry = { ...ringJump, probes: 0, rows: 0, jumps: 0, hits: 0 };
  const cases = [
    [ringJump, 'pattern'], [closed, 'both', 'fluid'], [geometry, 'both'],
    [{ ...geometry, probes: 2 }, 'pattern'], [{ ...ringJump, hits: 1 }, 'pattern', 'fluid'],
    [{ ...closed, jumps: 0, hits: 0 }, 'pattern'],
  ];
  const { ids } = await request('ingest', { episodes: cases.map(([wrap, visiblePanes, print = 'jets'], i) => ({
    ...episode, sig: '*22i', chart: 'ring', print, ts: now - 100 - i,
    diagnostics: { visiblePanes, ringWrap: { ...wrap, discard: 'private' } },
  })) });
  assert.equal(ids.length, cases.length);
  for (const path of ['episodes?compact=1', 'episodes', 'export?format=json']) {
    const { episodes } = await request(path);
    assert.equal(episodes.length, cases.length);
    for (const [i, ep] of episodes.entries()) {
      check(ep, { skips: 0, pops: 0, anomalyCount: 0, blankFrames: 0 });
      assert.deepEqual(ep.ringWrap, cases[i][0]);
      assert.deepEqual(slim(ep, {}).ringWrap, ep.ringWrap);
      if (ep.diagnostics) assert.deepEqual(ep.diagnostics.ringWrap, ep.ringWrap);
    }
  }
  for (const compact of [0, 1])
    assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes.map(x => x.id), ids.slice(0, 2));
  const agent = await request('agent?app=orbiflow');
  assert.deepEqual(agent.recentVisualEpisodes.map(e => e.diagnostics.ringWrap), [ringJump, closed]);
  assert.deepEqual(agent.recentAnomalyEpisodes, []);
  assert.deepEqual((await request('episodes/' + ids[0])).diagnostics.ringWrap, ringJump);
  for (const path of ['episodes/' + ids[0] + '?format=md', 'agent?format=md', 'export?format=md']) {
    const md = await request(path);
    assert.match(md, /Ring join/);
    assert.match(md, /16 of 64 sampled rows/);
    assert.match(md, /six o’clock before bloom/);
  }
  assert.match(await request('episodes/' + ids[2] + '?format=md'), /No pre-bloom samples/);
  assert.match(await request('episodes/' + ids[3] + '?format=md'), /No usable ink samples/);
  const [header, data] = (await request('export?format=csv')).split('\n');
  const columns = header.split(','), row = data.split(',');
  for (const [name, value] of Object.entries(ringJump)) assert.equal(row[columns.indexOf('ringWrap.' + name)], String(value));
});

test('invalid or out-of-view ring readings stay absent on ingestion and in historical rows', async t => {
  let db;
  const request = api(t, 0, value => { db = value; });
  const invalid = [{ v: true }, { copies: 0 }, { period: 25 }, { colors: 9 }, { moved: 1 }, { moved: 4 },
    { steps: 13 }, { shift: 5 }, { moved: 0, shift: 0 }, { copies: 15 }, { probes: 1000001 },
    { rows: 65 }, { rows: 15, jumps: 8 }, { jumps: 7 }, { jumps: 65 }, { jumps: 8.5 },
    { hits: 3 }, { hits: '2' }, { period: undefined }];
  const cases = [
    ...invalid.map(patch => ['pattern', patch]),
    ...[undefined, null, 'unknown', 'mixed', 'surface', 'covered'].map(pane => [pane]),
    ['pattern', {}, { chart: 'uhp' }], ['pattern', {}, { print: 'clocks' }], ['both', {}, { frames: 0 }],
  ].map(([visiblePanes, patch, view], i) => ({
    ...episode, sig: '*22i', chart: 'ring', ts: now - 50 - i, ...view,
    diagnostics: { visiblePanes, ringWrap: { ...ringJump, ...patch } },
  }));
  const { ids } = await request('ingest', { episodes: cases });
  assert.equal(ids.length, cases.length);
  for (const row of db.prepare('SELECT diagnostics_json FROM episodes').all())
    assert.equal(JSON.parse(row.diagnostics_json).ringWrap, undefined);
  const update = db.prepare('UPDATE episodes SET diagnostics_json=? WHERE id=?');
  for (const [i, record] of cases.entries()) update.run(JSON.stringify(record.diagnostics), ids[i]);
  for (const compact of [0, 1]) {
    const { episodes } = await request('episodes?compact=' + compact);
    assert.equal(episodes.length, cases.length);
    for (const ep of episodes) {
      assert.equal(ep.ringWrap, undefined);
      assert.equal(ep.diagnostics?.ringWrap, undefined);
    }
    assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes, []);
  }
});

test('release direction reaches full and compact rows, with only visible flagged turns in Issues', async t => {
  const request = api(t);
  const turn = { v: 1, source: 'touch', at: 'rim', beforePx: 3.25, afterPx: 2, angleDeg: 45, samples: 3, flagged: 1 };
  const wheel = { ...turn, source: 'wheel', at: 'center', angleDeg: 179.9 };
  const quiet = { ...turn, source: 'mouse', angleDeg: 0, flagged: 0 };
  const cases = [
    [turn, undefined], [wheel, 'both'], [quiet, 'pattern'], [{ ...quiet, source: 'pen', angleDeg: 44.9 }, 'pattern'],
    [turn, 'surface'], [turn, 'mixed'], [turn, 'covered'], [turn, undefined, { mode: 'surface' }],
    [{ ...turn, source: 'pair' }, 'pattern', { frames: 0 }],
  ];
  const { ids } = await request('ingest', { episodes: cases.map(([r, visiblePanes, patch], i) => ({
    ...episode, sig: '*642', chart: 'disc', ts: now - 100 - i, ...patch,
    diagnostics: { visiblePanes, releaseTurn: { ...r, discard: 'private' } },
  })) });
  assert.equal(ids.length, cases.length);
  for (const path of ['episodes?compact=1', 'episodes', 'export?format=json']) {
    const { episodes } = await request(path);
    assert.equal(episodes.length, cases.length);
    for (const [i, ep] of episodes.entries()) {
      check(ep, { skips: 0, pops: 0, anomalyCount: 0 });
      assert.deepEqual(ep.releaseTurn, cases[i][0]);
      if (ep.diagnostics) assert.deepEqual(ep.diagnostics.releaseTurn, ep.releaseTurn);
    }
  }
  for (const compact of [0, 1])
    assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes.map(x => x.id), ids.slice(0, 2));
  const agent = await request('agent?app=orbiflow');
  assert.deepEqual(agent.recentVisualEpisodes.map(e => e.diagnostics.releaseTurn), [turn, wheel]);
  assert.deepEqual(agent.recentAnomalyEpisodes, []);
  assert.deepEqual((await request('episodes/' + ids[0])).diagnostics.releaseTurn, turn);
  for (const path of ['episodes/' + ids[0] + '?format=md', 'agent?format=md', 'export?format=md']) {
    const md = await request(path);
    assert.match(md, /Release direction/);
    assert.match(md, /45°/);
  }
  const [header, data] = (await request('export?format=csv')).split('\n');
  const columns = header.split(','), row = data.split(',');
  for (const [name, value] of Object.entries(turn)) assert.equal(row[columns.indexOf('releaseTurn.' + name)], String(value));
});

test('release readings with invalid counts, sources or distances stay unknown even in older rows', async t => {
  let db;
  const request = api(t, 0, value => { db = value; });
  const turn = { v: 1, source: 'touch', at: 'rim', beforePx: 2, afterPx: 2, angleDeg: 60, samples: 3, flagged: 1 };
  const invalid = [{ v: true }, { source: 'other' }, { at: 'top' }, { angleDeg: 44 }, { angleDeg: 181 },
    { beforePx: 0 }, { afterPx: '2' }, { afterPx: 8193 }, { samples: 0 }, { samples: 1000001 },
    { flagged: 0 }, { flagged: 4 }, { flagged: true }];
  const cases = invalid.map(patch => ({ releaseTurn: { ...turn, ...patch } }));
  const { ids } = await request('ingest', { episodes: cases.map((diagnostics, i) => ({
    ...episode, ts: now - 50 - i, diagnostics,
  })) });
  async function absent() {
    for (const compact of [0, 1]) {
      const { episodes } = await request('episodes?compact=' + compact);
      assert.equal(episodes.length, cases.length);
      for (const ep of episodes) {
        assert.equal(ep.releaseTurn, undefined);
        assert.equal(ep.diagnostics?.releaseTurn, undefined);
      }
      assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes, []);
    }
  }
  await absent();
  const update = db.prepare('UPDATE episodes SET diagnostics_json=? WHERE id=?');
  for (const [i, patch] of cases.entries()) update.run(JSON.stringify(patch), ids[i]);
  await absent();
});

test('half-plane edge estimates survive ingestion and flag only measured risks without creating events', async t => {
  const request = api(t);
  const direct = { n: 15, left: 5, right: 3, unknown: 2, limit: 28, periodPx: 0, views: 4 };
  const wrapped = { ...direct, periodPx: 30.81, left: 0, right: 0, unknown: 0 };
  const right = { ...wrapped, right: 2 };
  const unresolved = { ...wrapped, unknown: 30 };
  const cases = [
    { fidelity: { uhpFold: { ...direct, discard: true } }, diagnostics: { prevView: { visiblePanes: 'surface' } } },
    { uhpFold: right, print: 'fluid', diagnostics: { visiblePanes: 'both' } },
    { uhpFold: wrapped }, { uhpFold: unresolved },
    { uhpFold: direct, diagnostics: { visiblePanes: 'surface' } },
    { uhpFold: direct, diagnostics: { visiblePanes: 'mixed' } },
    { uhpFold: direct, mode: 'surface' },
  ];
  const expected = [direct, right, wrapped, unresolved, direct, direct, direct];
  const { ids } = await request('ingest', { episodes: cases.map((patch, i) => ({ ...episode, ts: now - 50 - i, ...patch })) });
  assert.equal(ids.length, cases.length);
  for (const path of ['episodes?compact=1', 'episodes', 'export?format=json']) {
    const { episodes } = await request(path);
    assert.equal(episodes.length, cases.length);
    for (const [i, ep] of episodes.entries()) {
      check(ep, { skips: 0, pops: 0, anomalyCount: 0 });
      assert.deepEqual((ep.fidelity ?? ep).uhpFold, expected[i]);
      assert.deepEqual(slim(ep, {}).uhpFold, expected[i]);
    }
  }
  for (const compact of [0, 1]) {
    const { episodes } = await request('episodes?onlyIssues=1&compact=' + compact);
    assert.deepEqual(episodes.map(x => x.id), ids.slice(0, 2));
  }
  const agent = await request('agent?app=orbiflow');
  assert.deepEqual(agent.recentVisualEpisodes.map(e => e.metrics.uhpFold), [direct, right]);
  assert.deepEqual(agent.recentAnomalyEpisodes, []);
  assert.deepEqual((await request('episodes/' + ids[0])).fidelity.uhpFold, direct);
  for (const path of ['episodes/' + ids[0] + '?format=md', 'agent?format=md', 'export?format=md']) {
    const md = await request(path);
    assert.match(md, /left 5\/15, right 3\/15, unknown 2 · direct fold/);
    assert.match(md, /Visible gaps unconfirmed/);
  }
  assert.match(await request('episodes/' + ids[2] + '?format=md'), /left 0\/15, right 0\/15, unknown 0 · period 30\.81 CSS px/);
  const [header, data] = (await request('export?format=csv')).split('\n');
  const columns = header.split(','), row = data.split(',');
  for (const [name, value] of Object.entries(direct)) assert.equal(row[columns.indexOf('uhpFold.' + name)], String(value));
});

test('invalid or mismatched half-plane measurements cannot turn into clean readings or quiet issues', async t => {
  let db;
  const request = api(t, 0, value => { db = value; });
  const fold = { n: 3, left: 2, right: 1, unknown: 0, limit: 40, periodPx: 27.3, views: 1 };
  const invalid = [{ n: 0 }, { n: 49 }, { left: true }, { left: 4 }, { right: -1 }, { unknown: 4 },
    { periodPx: 32769 }, { views: null }, { limit: '40' }, { limit: 49 }];
  const cases = [{}, { uhpFold: fold, chart: 'disc' }, { uhpFold: fold, print: 'scrolls' },
    ...invalid.map(patch => ({ fidelity: { uhpFold: { ...fold, ...patch } } }))];
  const { ids } = await request('ingest', { episodes: cases.map((patch, i) => ({ ...episode, ts: now - 50 - i, ...patch })) });
  assert.equal(ids.length, cases.length);
  const absent = async () => {
    for (const compact of [0, 1]) {
      const { episodes } = await request('episodes?compact=' + compact);
      assert.equal(episodes.length, cases.length);
      for (const ep of episodes) assert.equal((ep.fidelity ?? ep).uhpFold, undefined);
      assert.deepEqual((await request('episodes?onlyIssues=1&compact=' + compact)).episodes, []);
    }
  };
  await absent();
  // Exercise old rows independently of the current ingest sanitizer.
  const update = db.prepare('UPDATE episodes SET fidelity_json=? WHERE id=?');
  for (const [i, patch] of cases.entries()) update.run(JSON.stringify({ uhpFold: patch.uhpFold ?? patch.fidelity?.uhpFold }), ids[i]);
  await absent();
});

test('compact dye sampling leaves missing and malformed historical readings unknown', async t => {
  let db;
  const request = api(t, 0, database => { db = database; });
  const { ids } = await request('ingest', { episodes: [episode, { ...episode, ts: now - 20 }] });
  db.prepare('UPDATE episodes SET fidelity_json = ? WHERE id = ?').run(JSON.stringify({
    regionPpt: { top: 0, left: -1, private: 2 }, peakRegionPpt: [1, 2],
    dyeFootprintCssPx: '1.32', peakDyeFootprintCssPx: 32769,
  }), ids[1]);
  const { episodes } = await request('episodes?compact=1');
  assert.equal(episodes.length, 2);
  for (const ep of episodes) {
    for (const key of ['regionPpt', 'peakRegionPpt', 'dyeFootprintCssPx', 'peakDyeFootprintCssPx'])
      assert.equal(ep[key], undefined, key);
  }
});

test('regional measurements and cadence causes survive compact, detail and export', async t => {
  const request = api(t);
  const events = [
    { kind: 'partial-blank', topBlackFrac: 0.995, botBlackFrac: 0, lumaStd: 0.049 },
    { kind: 'uhp-top-blur', topSharpness: 0.0212, botSharpness: 0.0782, topBlurRatio: 0.271 },
    { kind: 'center-pixelated', imgSharpness: 0.238, centerSharpness: 0.0237, edgeSharpness: 0.0712, worstPpt: 3.21 },
    { kind: 'zoom-quality-pop', fromPath: 'domain-gl', toPath: '2d', atlasPpt: 0.421 },
    { kind: 'motion-cadence-jerk', mode: 'coast', headingJump: true, freezeJump: false, impulseJump: false },
    { kind: 'wheel-cadence-jerk', impulseJump: true, sawtooth: false },
    { kind: 'feature-label-jump', score: 191.43, thresh: 109.4 },
  ];
  const { ids } = await request('ingest', { ...episode, anomalies: events, pops: 0 });
  const list = await request('episodes?compact=1&anomalyKind=partial-blank');
  const exported = await request('export?format=json&onlyAnomalies=1');
  const detail = await request('episodes/' + ids[0]);
  for (const ep of [detail, list.episodes[0], exported.episodes[0]]) {
    check(ep, { skips: 0, pops: 0, anomalyCount: events.length });
    for (const [i, event] of events.entries()) check(ep.anomalies[i], event);
  }
});

test('all four motion-leading edges retain the measured span, excess, share and travel with zero skips', async t => {
  const request = api(t);
  const kind = 'edge-color-band';
  const events = ['top', 'bottom', 'left', 'right'].map((edge, i) => ({
    kind, edge, source: 'chain', tRelMs: 100 + 2100 * i,
    flipCssPx: 18.5 + i, excessCssPx: 14.5 + i, flipShare: i ? 0.317 : 1, travelCssPx: 7.3,
  }));
  const { ids: [id] } = await request('ingest', { ...episode, sig: '442', print: 'chain', chart: 'plane',
    durationMs: 7000, frames: 420, anomalies: events });
  const list = await request('episodes?compact=1&onlyIssues=1');
  const detail = await request('episodes/' + id);
  const exported = await request('export?format=json&anomalyKind=' + kind);
  const agent = await request('agent?anomalyKind=' + kind);
  for (const ep of [detail, list.episodes[0], exported.episodes[0], agent.recentAnomalyEpisodes[0]]) {
    check(ep.metrics ?? ep, { skips: 0, pops: 0, anomalyCount: events.length });
    for (const [i, event] of events.entries()) check(ep.anomalies[i], event);
  }
  for (const md of [await request('episodes/' + id + '?format=md'), await request('agent?format=md')]) {
    for (const { tRelMs, kind, ...fields } of events) {
      const line = md.split('\n').find(s => s.includes(`+${tRelMs}ms ${kind}`) && s.includes('flipCssPx='));
      assert.ok(line, 'edge evidence at ' + tRelMs);
      for (const [key, value] of Object.entries(fields)) assert.ok(line.includes(`${key}=${value}`), key);
    }
  }
});

test('invalid edge measurements stay absent and cannot remove the detector record', async t => {
  const request = api(t);
  const kind = 'edge-color-band';
  const { ids: [id] } = await request('ingest', { ...episode, anomalies: [
    { kind, edge: 'diagonal', flipCssPx: '12', excessCssPx: -1, flipShare: 1.01, travelCssPx: [5], raw: 'discard' },
    { kind, edge: 'left', flipCssPx: 12, excessCssPx: 13, flipShare: false, travelCssPx: 1e9 },
    { kind: 'viewport-clip', edge: 'right', flipCssPx: 12, excessCssPx: 11, flipShare: 1, travelCssPx: 5 },
  ] });
  const { anomalies, anomalyCount } = await request('episodes/' + id);
  assert.equal(anomalyCount, 3);
  const [bad, partial, other] = anomalies;
  check(bad, { kind });
  check(partial, { kind, edge: 'left', flipCssPx: 12 });
  check(other, { kind: 'viewport-clip', edge: 'right' });
  for (const key of ['raw', 'edge', 'flipCssPx', 'excessCssPx', 'flipShare', 'travelCssPx']) {
    assert.ok(!(key in bad), key);
    if (key !== 'edge') assert.ok(!(key in other), key);
    if (key !== 'edge' && key !== 'flipCssPx') assert.ok(!(key in partial), key);
  }
});

test('additional evidence is bounded, typed and limited to named fields', async t => {
  const request = api(t);
  const { ids } = await request('ingest', { ...episode, pops: 1,
    popEvents: [{ kind: 'chroma-pop', dHF: -80, dRimC: 99, zeroFrac: -4, flicker: 'true',
      dInk: [1], dSat: '0.6', renderPathFrom: 'https://wrong.invalid', renderPathTo: 'x'.repeat(25), extra: 2 }],
    anomalies: [{ kind: 'partial-blank', topBlackFrac: 2, botBlackFrac: -12, topSharpness: null,
      fromPath: 'a b', headingJump: 'no', extra: 'ignored' }],
  });
  const { popEvents: [pop], anomalies: [an] } = await request('episodes/' + ids[0]);
  check(pop, { dHF: -10, dRimC: 10, zeroFrac: 0 });
  check(an, { topBlackFrac: 1, botBlackFrac: 0 });
  for (const key of ['dInk', 'dSat', 'flicker', 'renderPathFrom', 'renderPathTo', 'extra']) assert.ok(!(key in pop), key);
  for (const key of ['topSharpness', 'headingJump', 'fromPath', 'extra']) assert.ok(!(key in an), key);
});

// Sweep pop-only, shared histories, repeated and unsampled events,
// near misses and future names through list, dashboard and bulk reads.
test('popKind selects episodes once by exact retained pop evidence, independently of anomalyKind', async t => {
  const request = api(t, 15000);
  const scroll = 'scrolls-copies';
  const clock = 'clocks-copies';
  const future = 'x'.repeat(48);
  const swipe = { op: 'drag', target: 'pattern', t: 5, dt: 90, ptr: 'touch',
    x0: 0.1, y0: 0.25, x1: 0.6, y1: 0.7, dist: 0.7 };
  const episodes = [
    { pops: 9, popEvents: [{ kind: scroll }, { kind: scroll }, { kind: 'chroma-pop' }] },
    { skips: 1, pops: 2, popEvents: [{ kind: clock }, { kind: future }], anomalies: [{ kind: 'viewport-clip' }] },
    { pops: 1, popEvents: [{ kind: scroll + '-extra' }], anomalies: [{ kind: scroll }] },
    { nearMissPops: [{ kind: scroll }] },
    { pops: 5 },
  ].map((fields, i) => ({ ...episode, ts: now - 10000 - i, swipes: [swipe], ...fields }));
  const { ids } = await request('ingest', { episodes });
  assert.equal(ids.length, episodes.length);
  for (const [kind, i, counts] of [[scroll, 0, { [scroll]: 2, 'chroma-pop': 1 }],
    [clock, 1, { [clock]: 1, [future]: 1 }], [future, 1, { [clock]: 1, [future]: 1 }]]) {
    const q = '?app=orbiflow&popKind=' + kind;
    const list = await request('episodes' + q + '&compact=1');
    assert.equal(list.total, 1, kind);
    const [ep] = list.episodes;
    check(ep, { id: ids[i], skips: episodes[i].skips, pops: episodes[i].pops, anomalyCount: i });
    assert.deepEqual(ep.popCauses, counts);
    assert.ok(!ep.popEvents?.length, 'compact view carries counts only');
    const summary = await request('summary' + q);
    assert.equal(summary.kpis.totalEpisodes, 1);
    assert.equal(summary.kpis.totalPops, episodes[i].pops);
    assert.deepEqual(summary.kpis.popCauses, counts);
    assert.deepEqual(summary.byCombo[0].popCauses, counts);
    const swipes = await request('swipes' + q + '&includeCorpus=1');
    assert.deepEqual(swipes.swipes.map(s => s.episodeId), [ids[i]]);
    const agent = await request('agent' + q);
    assert.equal(agent.filters.popKind, kind);
    assert.deepEqual(agent.kpis.popCauses, counts);
    const out = await request('export' + q + '&format=json');
    assert.equal(out.filters.popKind, kind);
    assert.deepEqual(out.episodes.map(e => e.id), [ids[i]]);
    assert.equal(out.episodes[0].popEvents.length, episodes[i].popEvents.length);
  }
  for (const condition of [scroll.toUpperCase(), 'scrolls', 'copies', future + 'z', scroll + '&onlySkips=1',
    scroll + '&anomalyKind=' + scroll, scroll + '%27%20OR%201=1--']) {
    assert.equal((await request('episodes?popKind=' + condition)).total, 0, condition);
  }
  assert.equal((await request('episodes?popKind=' + clock + '&anomalyKind=viewport-clip')).total, 1);
  assert.equal((await request('episodes?anomalyKind=' + scroll)).episodes[0].id, ids[2]);
  for (const [first, second, i] of [[clock, scroll, 1], [scroll, clock, 0]]) {
    const result = await request(`episodes?popKind=${first}&popKind=${second}`);
    assert.deepEqual(result.episodes.map(e => e.id), [ids[i]], 'first parameter determines cache key');
  }
});

test('empty samples cannot manufacture pops or crowd out a measured legacy event', async t => {
  const request = api(t);
  const junk = [null, '', 1, [], {}, { kind: '   ' }, { kind: false }, { kind: {} }, { t: 5, tier: 2 },
    { score: true }, { score: [] }, { score: null }, { score: ' ' }, { score: 'NaN' }, { dFine: {} }];
  const measured = [{ dL: -0.18 }, { score: '0.123' }, { dRimC: 0.042 }, { kind: 'named-pop' }];
  const { ids } = await request('ingest', { episodes: [
    { ...episode, popEvents: junk, nearMissPops: junk },
    { ...episode, ts: now - 20, popEvents: [...Array(32).fill({}), ...measured] },
    { ...episode, ts: now - 30, pops: 5, popEvents: junk, nearMissPops: [{ dHF: -0.025 }] },
  ] });
  const empty = await request('episodes/' + ids[0]);
  check(empty, { pops: 0, totalPops: 0 });
  assert.deepEqual(empty.popEvents, []);
  assert.deepEqual(empty.nearMissPops, []);
  const legacy = await request('episodes/' + ids[1]);
  check(legacy, { pops: 4, totalPops: 4 });
  assert.deepEqual(legacy.popEvents.map(e => e.kind), ['visual-jump', 'visual-jump', 'visual-jump', 'named-pop']);
  assert.equal(legacy.popEvents[0].dL, -0.18);
  assert.equal(legacy.popEvents[1].score, 0.123);
  assert.equal(legacy.popEvents[2].dRimC, 0.042);
  const counterOnly = await request('episodes/' + ids[2]);
  assert.equal(counterOnly.pops, 5);
  assert.deepEqual(counterOnly.popEvents, []);
  assert.equal(counterOnly.nearMissPops[0].dHF, -0.025);
  const filtered = await request('episodes?popKind=visual-jump');
  assert.deepEqual(filtered.episodes.map(e => e.id), [ids[1]]);
});

test('fresh, empty, unknown and incomplete spatial reads stay distinct on every episode route', async t => {
  const request = api(t);
  const image = { imageSamples: 2, imageSource: 'canvas', imgSharpness: 1.5, centerSharpness: 0.34,
    edgeSharpness: 0.2, centerBlurRatio: 1.7, lumaMean: 0.4, lumaStd: 0.07, flatFrac: 0,
    whiteFrac: 0, blackFrac: 0, seamScore: 0 };
  const cases = [
    image, { fidelity: { ...image, imageSource: 'gpu' } }, { ...image, imageSamples: 0 },
    {}, { imageSamples: 5 }, { ...image, imageSamples: -1 }, { ...image, imageSamples: '1' },
    { ...image, whiteFrac: 1.3 }, { ...image, imageSource: 'private' },
  ];
  const { ids } = await request('ingest', { episodes: cases.map((fields, i) => ({
    ...episode, ...fields, ts: now - 10 - i, blankFrames: 0, blankProbes: 0, metricVersion: 2, skips: 1,
  })) });
  const lists = [(await request('episodes?compact=1')).episodes, (await request('episodes')).episodes,
    (await request('export?format=json')).episodes, (await request('agent?recent=10')).recentSkippedEpisodes.map(e => e.metrics)];
  for (const rows of lists) {
    assert.equal(rows.length, cases.length);
    check(rows[0], image);
    check(rows[1], { ...image, imageSource: 'gpu' });
    check(rows[2], { imageSamples: 0, imageSource: undefined, lumaMean: null, imgSharpness: null });
    for (const row of rows.slice(3, 8)) check(row, { imageSamples: undefined, imageSource: undefined });
    check(rows[8], { imageSamples: 2, imageSource: undefined });
  }
  assert.match(await request('episodes/' + ids[1] + '?format=md'), /2 image sample.*gpu/);
  const empty = await request('episodes/' + ids[2] + '?format=md');
  assert.match(empty, /no image sample/);
  assert.doesNotMatch(empty, /luma=0\.4/);
});

test('a repeat surface warning after the last draw survives the real exit filter, even during cooldown', async t => {
  const { visit } = await import('../../test/support/visual-report.js');
  const request = api(t);
  for (const reason of ['hidden', 'pagehide']) {
    const { tracker, logger, tick, sent } = visit({ mode: 'surface', surfaceView: 'figure' });
    const hit = () => tracker.observeSurfaceAlias({
      probeAlias(_t, done) { done({ aliasTeeth: 6, aliasPeriodPx: 13, aliasContrast: 8 }); return true; },
    }, tick(250), false, () => true);
    try {
      hit();
      logger.flush('manual');
      hit();
      logger.flush(reason);
      const second = sent.at(-1);
      assert.equal(second.reason, reason);
      assert.equal(second.frames, 0);
      assert.equal(second.anomalyCount, 0);
      // Today's logger adds a fallback action. Exercise the same evidence
      // both with that label and without it, as allowed by the wire format.
      const result = await request('ingest', { ...second, ts: now - sent.length, deviceId: reason,
        ...(reason === 'hidden' ? { actions: [], primaryAction: '' } : {}) });
      assert.equal(result.inserted, 1, reason);
      const row = await request('episodes/' + result.ids[0]);
      assert.equal(row.diagnostics.surfaceAliasRisks, 1);
      assert.equal(row.skips + row.pops + row.anomalyCount, 0);
    } finally { logger.close(); }
  }
  assert.equal((await request('episodes?onlyIssues=1&compact=1')).episodes.length, 2);
});
