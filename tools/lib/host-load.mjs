// Context for local browser timings only. Two reads per run, no polling,
// process lists, CPU models or host names. The host includes our own jobs.
// The moving load averages may predate a run or include non-CPU waits.
// Only the CPU counters within the actual run can trigger an advisory.
import os from 'node:os';
import { performance } from 'node:perf_hooks';

const fields = ['user', 'nice', 'sys', 'irq', 'idle'];
const valid = v => Number.isFinite(v) && v >= 0;

function sample(system) {
  let counters = null, load = null;
  try {
    const cpus = system.cpus();
    if (Array.isArray(cpus) && cpus.length) counters = cpus.map(c => fields.map(k => c?.times?.[k]));
  } catch { /* no CPU counters */ }
  try {
    // Windows reports a fixed [0, 0, 0] even when the system is busy.
    if (counters && system.platform() !== 'win32') {
      const avg = system.loadavg();
      if (Array.isArray(avg) && avg.length === 3 && avg.every(valid)) {
        load = avg.map(v => +(v / counters.length).toFixed(3));
      }
    }
  } catch { /* load averages and counters are independent */ }
  return { counters, load };
}

function busyFraction(before, after, ms) {
  // A short error/unsupported response can span only a few counter ticks.
  if (!before || before.length !== after?.length || !valid(ms) || ms < 500) return null;
  let busy = 0, total = 0;
  for (let i = 0; i < before.length; i++) {
    const prevTotal = total;
    for (let j = 0; j < fields.length; j++) {
      const start = before[i][j], end = after[i][j];
      if (!valid(start) || !valid(end) || end < start) return null;
      total += end - start;
      if (fields[j] !== 'idle') busy += end - start;
    }
    if (total === prevTotal) return null;
  }
  return busy / total;
}

/** Start immediately before the browser work. maxJobs is this invocation's
 * concurrency limit, not the number of all jobs running on the host. */
export function startHostLoad({ maxJobs = 1, headless = true, system = os, now = () => performance.now() } = {}) {
  const before = sample(system);
  const start = now();
  return () => {
    const ms = now() - start;
    const after = sample(system);
    const busy = busyFraction(before.counters, after.counters, ms);
    return {
      durationMs: valid(ms) ? Math.round(ms) : null,
      maxJobs, headless,
      logicalCpus: before.counters?.length === after.counters?.length ? before.counters?.length ?? null : null,
      busyFraction: busy === null ? null : +busy.toFixed(4),
      highCpu: busy === null ? null : busy >= 0.90,
      loadPerCpuStart: before.load, loadPerCpuEnd: after.load,
    };
  };
}

export function formatHostLoad(load) {
  const average = a => a ? a.map(x => x.toFixed(2)).join('/') : '?';
  const timing = load.durationMs === null ? 'unknown duration' : `${load.durationMs} ms`;
  const cpu = load.busyFraction === null ? 'CPU use unknown' : `${(100 * load.busyFraction).toFixed(1)}% CPU busy`;
  const jobs = `${load.headless ? 'headless' : 'headed'}, up to ${load.maxJobs} concurrent job${load.maxJobs === 1 ? '' : 's'} in this run`;
  const advice = load.highCpu ? ' · High CPU use may affect timing. Repeat alone on a quieter host.' : '';
  return `${cpu} over ${timing} · ${load.logicalCpus ?? '?'} logical CPUs · load/CPU (1/5/15 min) ${average(load.loadPerCpuStart)} → ${average(load.loadPerCpuEnd)} · ${jobs}${advice}`;
}
