// Local timing context has to work for an isolated replay, parallel checks,
// and their single-worker retry. Neither a busy machine nor a missing signal
// can waive a failure. The original browser's pressure is independent.
import assert from 'node:assert/strict';
import test from 'node:test';
import { formatHostLoad, startHostLoad } from '../tools/lib/host-load.mjs';
import { formatReproReport, recordingResult, sanitizeEpisodeFixture } from '../tools/repro-episode.mjs';
import { PLAN_MARKER, SECTION_MARKER, RUN_MARKER, parseRun, compare } from '../tools/lib/ratchet.mjs';

function core(user, idle, sys = 0, nice = 0, irq = 0) {
  return { model: 'private model', times: { user, idle, sys, nice, irq } };
}

const start = [core(500, 6000), core(200, 7000)];
const end = [core(1300, 6070, 90, 30, 10), core(1100, 7100)];
function measure({ from = start, to = end, ms = 1000, platform = 'darwin', jobs = 1 } = {}) {
  const reads = [from, to], averages = [[1, 3, 4], [2, 2, 1]];
  let at = 0;
  const finish = startHostLoad({
    maxJobs: jobs, now: () => at,
    system: {
      platform: () => platform,
      cpus: () => reads.shift(),
      loadavg: () => averages.shift(),
    },
  });
  assert.equal(reads.length, 1);
  at = ms;
  const load = finish();
  assert.equal(reads.length, 0);
  return load;
}

test('host busy time comes from all CPU time deltas during one run, without identifying data', () => {
  const load = measure({ jobs: 4 });
  assert.deepEqual(load, {
    logicalCpus: 2, durationMs: 1000, maxJobs: 4, headless: true,
    busyFraction: 0.915, highCpu: true, loadPerCpuStart: [0.5, 1.5, 2], loadPerCpuEnd: [1, 1, 0.5],
  });
  assert.match(formatHostLoad(load), /91\.5% CPU busy.*4 concurrent jobs.*Repeat alone/);
  // A high rolling average can predate a quiet run.
  const quiet = measure({ to: [core(610, 6890), core(310, 7890)] });
  assert.equal(quiet.busyFraction, 0.11);
  assert.equal(quiet.highCpu, false);
  assert.doesNotMatch(formatHostLoad(quiet), /High CPU/);
  const win = measure({ platform: 'win32' });
  assert.equal(win.loadPerCpuStart, null);
  assert.equal(win.busyFraction, 0.915);
});

test('insufficient samples, hot-plug, stalled or regressing counters and failed probes remain unknown', () => {
  const broken = () => { throw Error('private diagnostic'); };
  const failed = startHostLoad({ system: { cpus: broken, loadavg: broken } })();
  for (const load of [
    failed, measure({ ms: 90 }), measure({ from: [] }), measure({ to: null }), measure({ to: [end[0]] }),
    measure({ to: [start[0], end[1]] }), measure({ to: [core(499, 7000), end[1]] }),
    measure({ to: [core(1400, NaN), end[1]] }),
  ]) {
    assert.equal(load.busyFraction, null);
    assert.equal(load.highCpu, null);
    assert.match(formatHostLoad(load), /CPU use unknown/);
    assert.doesNotMatch(JSON.stringify(load), /private/);
  }
});

test('replay fixtures drop the entire location and network record even in nested diagnostics', () => {
  const path = [[0, 25, 0], [34, -25, 0]];
  let nested = { clientLocation: { district: 'private' }, client_ip: 'private' };
  for (let i = 0; i < 12; i++) nested = { more: nested };
  const input = { clientLocation: { district: 'private' }, diagnostics: { nested },
    trace: [{ wheelPath: path, 'Client-Location': 'private', clientIp: 'private' }] };
  const clean = sanitizeEpisodeFixture(input);
  assert.doesNotMatch(JSON.stringify(clean), /private|location|clientip/i);
  assert.deepEqual(clean.trace, [{ wheelPath: path }]);
  assert.ok(input.clientLocation);
});

test('replay measurements never stand in for missing original pan or wheel history', () => {
  const e = { trace: [{ op: 'wheel', events: 3 }] };
  const r = { replay: { panDrift: { samples: 5, maxErrorPx: 0 } } };
  assert.match(formatReproReport(1, 1, e, r), /recorded unknown · replay 0 CSS px peak in 5 steps/);
  assert.match(formatReproReport(1, 1, e, r), /Wheel path unavailable in 1 batch\. Replaying totals cannot recover the direction changes/);
  e.diagnostics = { panDrift: { samples: 4, maxErrorPx: 3.75 } };
  assert.match(formatReproReport(1, 1, e, r), /recorded 3.75 CSS px peak in 4 steps · replay 0/);
});

const motion = {
  v: 1, solver: 'flat', frames: 20, wallMs: 400, clockFrames: 20, clockMs: 400, simMs: 200, steps: 10,
  childFrames: 0, childSteps: 0, childClockMs: 0, childSimMs: 0, fixedFrames: 20, pairs: 2,
  unmatchedPairs: 0, patches: 4, observedMs: 200, travelPx: 6,
  picturePairs: 16, pictureHeld: 8, pictureMaxRun: 5, pictureUnclear: 0, pictureMs: 320,
  pictureFixedPairs: 16, pictureFixedHeld: 8, pictureFixedMs: 320,
  pictureDeltaRuns: 1, pictureDeltaMedian: 1, pictureDeltaPeak: 10,
};

test('CLI and JSON keep the Jets scene, solver and draw gaps separate for each machine', () => {
  const longest = { source: 'pattern', durationMs: 68, thresh: 33.33 };
  const ep = { diagnostics: { jetMotion: { ...motion, extra: 'private' } }, anomalies: [
    { kind: 'sampled-scene-repeat' }, { kind: 'sampled-scene-repeat' }, { kind: 'other' },
    { kind: 'draw-gap', ...longest, score: 68 }, { kind: 'draw-gap', source: 'pane', durationMs: 41, thresh: 33 },
  ] };
  const replay = { jetMotion: { ...motion, simMs: 400, travelPx: 0 }, sceneAlerts: ['sampled-scene-pulse'],
    drawGap: { source: 'surface', durationMs: 38, thresh: 17 } };
  const run = { original: { skips: 0 }, replay, parity: 'full', hostLoad: measure() };
  const json = JSON.parse(JSON.stringify(recordingResult(ep, run)));
  assert.deepEqual(json.original, { skips: 0, jetMotion: motion, sceneAlerts: ['sampled-scene-repeat'], drawGap: longest });
  assert.deepEqual(json.replay, replay);
  assert.equal(json.parity, 'full');
  assert.deepEqual(json.timingCautions, ['replay-host-busy', 'headless-replay']);
  const report = formatReproReport(1, 1, ep, json);
  assert.match(report, /Recorded Jets motion .*0\.5 simulated s\/s.*30 CSS px\/s.*8\/16 held.*10 peak.*scene alerts sampled-scene-repeat/);
  assert.match(report, /Replay Jets motion .*1 simulated s\/s.*dye 0 CSS px\/s.*scene alerts sampled-scene-pulse/);
  assert.match(report, /Longest draw gap · recorded pattern 68 ms .*33\.33 ms.*replay surface 38 ms .*17 ms/);
  assert.deepEqual(sanitizeEpisodeFixture(ep).diagnostics.jetMotion, motion);
});

test('a replay keeps the original timing evidence separate, including the legacy Pixel grid', () => {
  const run = { replay: { skips: 8, fpsMotion: 45 }, original: { skips: 0 } };
  const ep = { by: 'shown', drawHz: 60, stood: { hz: 120, ms: 3692, by: [3, 10, 198, 11, 1] } };
  assert.match(formatReproReport(1, 1, ep, run), /Recorded on device · Browser timing grid · 11 at 25 ms, 1 at 33 ms or longer.*Event spacing unknown/);
  ep.stood.presentation = { pairs: 120, held: 2, lost: 0, spacing: { intervals: 1, within1s: 1, maxMs: 800 } };
  const measured = recordingResult(ep, run);
  assert.deepEqual(measured.original.presentation.spacing, ep.stood.presentation.spacing);
  assert.equal(measured.replay.presentation, undefined);
  assert.match(formatReproReport(1, 1, ep, run), /Recorded on device · Browser timing · 2 held, 0 lost.*longest 800 ms/);
});

test('legacy bundles and missing motion never turn retained samples or replay results into recorded alerts', () => {
  const old = { status: 'done', replay: { intervalWorstMs: 200 } };
  for (const ep of [{ jetMotion: motion }, { diagnostics: { jetMotion: motion }, anomalies: [] }]) {
    assert.deepEqual(recordingResult(ep, old).original, { jetMotion: motion });
    const report = formatReproReport(1, 1, ep, old);
    assert.match(report, /Recorded Jets motion .*scene alerts unknown/);
    assert.match(report, /Replay Jets motion · unknown · scene alerts unknown/);
    assert.doesNotMatch(report, /sampled-scene|Longest draw gap/);
  }
  const measured = { original: { sceneAlerts: ['sampled-scene-repeat'] }, replay: { jetMotion: motion, sceneAlerts: [] } };
  const report = formatReproReport(1, 1, { print: 'fluid' }, measured);
  assert.match(report, /Recorded Jets motion · unknown · scene alerts unknown/);
  assert.match(report, /Replay Jets motion .*scene alerts none/);
  const ep = { jetMotion: { ...motion, v: 2 }, anomalies: [{ kind: 'sampled-scene-pulse' }] };
  const bad = { replay: { jetMotion: { ...motion, solver: 'private' }, sceneAlerts: ['private'],
    drawGap: { source: 'private', durationMs: 75, thresh: 40 } } };
  assert.deepEqual(recordingResult(ep, bad), { original: { sceneAlerts: ['sampled-scene-pulse'] }, replay: {} });
  assert.match(formatReproReport(1, 1, ep, bad), /Recorded Jets motion · unknown · scene alerts sampled-scene-pulse/);
});

test('reports separate recorded browser pressure and lag from CPU use on the replay host', () => {
  const context = {
    v: 1, cpuStatus: 'observed', cpuPeak: 'serious', cpuLast: 'fair', cpuAgeMs: 30,
    cpuUpdates: 3, lagSamples: 4, lagLate: 2, lagMaxMs: 79, longTaskSupported: true, longTaskTotalMs: 204,
  };
  const raw = { diagnostics: { loadContext: { ...context, driver: 'private driver', model: 'private model' } } };
  const ep = sanitizeEpisodeFixture(raw);
  assert.deepEqual(ep.diagnostics.loadContext, context);
  const res = { hostLoad: measure(), status: 'unsupported', replay: { skips: 5 } };
  const report = formatReproReport(1, 1, ep, res);
  assert.match(report, /Recorded browser · CPU pressure observed · peak serious, last fair.*2\/4.*79 ms.*204 ms/);
  assert.match(report, /Replay: +5 skips/);
  assert.match(report, /Replay host · 91\.5% CPU busy/);
  assert.match(report, /UNSUPPORTED:.*does NOT pass/);
  const stale = formatReproReport(1, 2, { diagnostics: { loadContext: { ...context, cpuStatus: 'stale' } } }, res);
  assert.match(stale, /CPU pressure stale/);
  assert.doesNotMatch(stale, /serious|fair/);
  assert.doesNotMatch(formatReproReport(1, 1, {}, res), /Recorded browser/);
});

test('advisory output survives the check parser with identical failures and baseline decisions', () => {
  for (const jobs of [1, 4]) {
    const hostLoad = measure({ jobs });
    const section = 'cadence', sectionId = 'a', runId = 'r';
    function result(include) {
      return parseRun([
        PLAN_MARKER + JSON.stringify({ runId, selectedSections: [{ id: sectionId, name: section }] }),
        '# cadence', 'FAIL observed a skip',
        SECTION_MARKER + JSON.stringify({ runId, section, sectionId, checks: [{ status: 'FAIL', what: 'observed a skip' }] }),
        'ok   no error was logged', '1 of 2 checks passed',
        ...(include ? ['Check host · ' + formatHostLoad(hostLoad)] : []),
        RUN_MARKER + JSON.stringify({ runId, exitKind: 'check_fail', ...(include ? { hostLoad } : {}) }),
      ].join('\n'));
    }
    const before = result(false), after = result(true), baseline = { failing: [] };
    assert.equal(after.valid, true);
    assert.deepEqual(after.runMeta.hostLoad, hostLoad);
    assert.deepEqual(compare(after, baseline), compare(before, baseline));
    assert.equal(compare(after, baseline).fresh.length, 1);
  }
});
