// Local timing context has to work for an isolated replay, parallel checks,
// and their single-worker retry. Neither a busy machine nor a missing signal
// can waive a failure. The original browser's pressure is independent.
import assert from 'node:assert/strict';
import test from 'node:test';
import { formatHostLoad, startHostLoad } from '../tools/lib/host-load.mjs';
import { formatReproReport, sanitizeEpisodeFixture } from '../tools/repro-episode.mjs';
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
  assert.match(formatReproReport(1, 1, e, r), /cannot recover their direction changes/);
  e.diagnostics = { panDrift: { samples: 4, maxErrorPx: 3.75 } };
  assert.match(formatReproReport(1, 1, e, r), /recorded 3.75 CSS px peak in 4 steps · replay 0/);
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
