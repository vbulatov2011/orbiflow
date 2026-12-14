// Strict allowlist for episode diagnostics. The browser reports coarse
// CPU pressure. Neither pressure nor a timer tells us which app caused it.
const statuses = new Set(['observed', 'pending', 'unsupported', 'blocked', 'error', 'stale']);
const levels = new Set(['nominal', 'fair', 'serious', 'critical']);

export function sanitizeLoadContext(raw) {
  if (!raw || raw.v !== 1 || !statuses.has(raw.cpuStatus)) return null;
  if (raw.cpuStatus === 'observed' && !levels.has(raw.cpuPeak)) return null;
  const clean = { v: 1, cpuStatus: raw.cpuStatus };
  if (Number.isInteger(raw.logicalCores) && raw.logicalCores > 0 && raw.logicalCores <= 256) clean.logicalCores = raw.logicalCores;
  if (Number.isFinite(raw.memoryGiB) && raw.memoryGiB >= 0.125 && raw.memoryGiB <= 256) clean.memoryGiB = raw.memoryGiB;
  if (raw.cpuStatus === 'observed') {
    clean.cpuPeak = raw.cpuPeak;
    if (levels.has(raw.cpuLast)) clean.cpuLast = raw.cpuLast;
  }
  for (const key of ['cpuUpdates', 'lagSamples']) {
    if (Number.isInteger(raw[key]) && raw[key] >= 0) clean[key] = Math.min(1000000, raw[key]);
  }
  if (Number.isInteger(raw.lagLate) && raw.lagLate >= 0 && clean.lagSamples !== undefined) {
    clean.lagLate = Math.min(clean.lagSamples, raw.lagLate);
  }
  if (typeof raw.longTaskSupported === 'boolean') clean.longTaskSupported = raw.longTaskSupported;
  for (const key of ['cpuAgeMs', 'lagMaxMs', 'longTaskTotalMs']) {
    if (key === 'lagMaxMs' && !clean.lagSamples) continue;
    if (key === 'longTaskTotalMs' && !clean.longTaskSupported) continue;
    if (Number.isFinite(raw[key]) && raw[key] >= 0) clean[key] = Math.round(Math.min(86400000, raw[key]) * 10) / 10;
  }
  return clean;
}

// Keep in step with the selected-window query in sql-queries.js. A
// still-fresh observation can count even with no change in this window.
export function cpuPressureCode(load) {
  if (load?.v !== 1 || load.cpuStatus !== 'observed' || !levels.has(load.cpuPeak)) return 0;
  return load.cpuPeak === 'serious' || load.cpuPeak === 'critical' ? 2 : 1;
}
