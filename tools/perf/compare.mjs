#!/usr/bin/env node
// compare.mjs — Cohort-safe, statistically sound comparison of base vs candidate runs in a JSONL perf ledger.
//
// Usage:
//   node tools/perf/compare.mjs --ledger <path> --base <label|sha> --cand <label|sha>
//        [--scenario <id|csv|regex>] [--metric p50|mean|p95|p99|max] [--strict-flags]
//        [--iters 2000] [--seed 42] [--min-delta-pct 2] [--min-delta-ms 0.05] [--json]
//
// Guarantees:
// - Never compares across different metricVersion or incompatible cohorts (device, browser, host,
//   iframe, traceHash, view, resolution, dpr, tier, targetRate, targetHz, flags, warmup,
//   schedulerPath, measurementMode). Unmatched cohorts and incompatible pairs are surfaced explicitly.
// - Never adds component percentiles (e.g. p95(A) + p95(B)). Computes percentiles AFTER summing
//   paired per-frame disjoint intervals when available, and reports overlapping CPU & GPU separately.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_LEDGER = '/tmp/orbiflow-perf-ledger.jsonl';

export const COHORT_FIELDS = Object.freeze([
  'metricVersion',
  'device',
  'browser',
  'host',
  'iframe',
  'traceHash',
  'view',
  'resolution',
  'dpr',
  'tier',
  'targetRate',
  'targetHz',
  'flags',
  'warmup',
  'schedulerPath',
  'measurementMode',
]);

/** Deterministic 32-bit PRNG (Mulberry32) so bootstrap CIs are reproducible across runs. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function median(values) {
  if (!values || !values.length) return 0;
  const s = values.slice().sort((a, b) => a - b);
  const n = s.length;
  return (n & 1) ? s[(n - 1) >> 1] : 0.5 * (s[(n >> 1) - 1] + s[n >> 1]);
}

function quantileSorted(sorted, p) {
  const n = sorted.length;
  if (!n) return 0;
  if (n === 1) return sorted[0];
  const pos = Math.max(0, Math.min(n - 1, p * (n - 1)));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Nearest-rank (ceiling-index) percentile matching src/perf.js and probe.mjs. */
function percentileCeilSorted(sorted, p) {
  const n = sorted.length;
  if (!n) return 0;
  if (p <= 0) return sorted[0];
  if (p >= 1) return sorted[n - 1];
  return sorted[Math.max(0, Math.min(n - 1, Math.ceil(n * p) - 1))];
}

/** Summarize a numeric series into { n, mean, p50, p95, p99, max } (or null if empty). */
export function summarizeSeries(values) {
  const clean = (values || []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const n = clean.length;
  if (!n) return null;
  clean.sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += clean[i];
  const p50 = (n & 1) ? clean[(n - 1) >> 1] : 0.5 * (clean[(n >> 1) - 1] + clean[n >> 1]);
  return {
    n,
    mean: sum / n,
    p50,
    p95: percentileCeilSorted(clean, 0.95),
    p99: percentileCeilSorted(clean, 0.99),
    max: clean[n - 1],
  };
}

/**
 * Summarize paired per-frame disjoint intervals by summing each frame FIRST, then computing percentiles.
 * Accepts:
 *   - Named parallel arrays: `{ cpu: number[], wait: number[] }`
 *   - Array of per-frame objects: `[{ cpuMs: 10, waitMs: 0 }, ...]` (optional `keys` filter)
 *   - Array of parallel numeric arrays: `[cpuArray, waitArray]`
 * Never adds component percentiles (e.g. p95(A) + p95(B)).
 */
export function summarizeDisjointIntervals(input, { keys = null } = {}) {
  if (!input) return null;

  const seriesMap = {};
  let frameCount = null;

  if (Array.isArray(input)) {
    if (!input.length) return null;
    if (Array.isArray(input[0])) {
      for (let k = 0; k < input.length; k++) {
        const arr = input[k];
        if (!Array.isArray(arr)) throw new Error(`summarizeDisjointIntervals: element ${k} is not an array`);
        if (frameCount === null) frameCount = arr.length;
        else if (arr.length !== frameCount) {
          throw new Error(`summarizeDisjointIntervals: mismatched series length (${arr.length} !== ${frameCount})`);
        }
        seriesMap[`c${k}`] = arr;
      }
    } else if (typeof input[0] === 'object' && input[0] !== null) {
      frameCount = input.length;
      const keySet = new Set();
      if (Array.isArray(keys) && keys.length) {
        for (const k of keys) keySet.add(k);
      } else {
        for (const row of input) {
          if (!row || typeof row !== 'object') continue;
          for (const [k, v] of Object.entries(row)) {
            if (k === 'frame' || k === 'index' || k === 'id') continue;
            if (typeof v === 'number' && Number.isFinite(v)) keySet.add(k);
          }
        }
      }
      if (!keySet.size) return null;
      for (const k of keySet) seriesMap[k] = new Array(frameCount);
      for (let i = 0; i < frameCount; i++) {
        const row = input[i];
        for (const k of keySet) {
          const v = row && typeof row[k] === 'number' && Number.isFinite(row[k]) ? row[k] : NaN;
          seriesMap[k][i] = v;
        }
      }
    } else {
      throw new Error('summarizeDisjointIntervals: array input must contain frame objects or numeric arrays');
    }
  } else if (typeof input === 'object') {
    const entries = Object.entries(input).filter(([k, v]) => (!keys || keys.includes(k)) && Array.isArray(v));
    if (!entries.length) return null;
    for (const [k, arr] of entries) {
      if (frameCount === null) frameCount = arr.length;
      else if (arr.length !== frameCount) {
        throw new Error(`summarizeDisjointIntervals: mismatched length for "${k}" (${arr.length} !== ${frameCount})`);
      }
      seriesMap[k] = arr;
    }
  } else {
    throw new Error('summarizeDisjointIntervals: unsupported input shape');
  }

  if (!frameCount) return null;

  const names = Object.keys(seriesMap);
  const perFrameSums = [];
  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    let valid = true;
    for (let j = 0; j < names.length; j++) {
      const v = seriesMap[names[j]][i];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        valid = false;
        break;
      }
      sum += v;
    }
    if (valid) perFrameSums.push(sum);
  }

  const components = {};
  for (const name of names) {
    components[name] = summarizeSeries(seriesMap[name]);
  }

  return {
    n: perFrameSums.length,
    total: summarizeSeries(perFrameSums),
    components,
    perFrameSums,
  };
}

/**
 * Summarize overlapping CPU and GPU intervals separately — NEVER combines overlapping CPU + GPU
 * into a synthetic total.
 */
export function summarizeOverlappingMetrics({ cpu = null, script = null, gpu = null } = {}) {
  const cpuSeries = script || cpu;
  return {
    script: Array.isArray(cpuSeries) ? summarizeSeries(cpuSeries) : (cpuSeries && typeof cpuSeries === 'object' ? cpuSeries : null),
    gpu: Array.isArray(gpu) ? summarizeSeries(gpu) : (gpu && typeof gpu === 'object' ? gpu : null),
    combined: null,
    note: 'overlapping CPU and GPU intervals are reported separately and never summed',
  };
}

/** Interquartile range: { q25, q50, q75, iqr }. */
export function iqr(values) {
  if (!values || !values.length) return { q25: 0, q50: 0, q75: 0, iqr: 0 };
  const s = values.slice().sort((a, b) => a - b);
  const q25 = quantileSorted(s, 0.25);
  const q50 = quantileSorted(s, 0.5);
  const q75 = quantileSorted(s, 0.75);
  return { q25, q50, q75, iqr: q75 - q25 };
}

/**
 * Deterministic bootstrap 95% CI on (median(cand) - median(base)) in absolute units and % of base median.
 */
export function bootstrapMedianDiff(baseVals, candVals, { iters = 2000, seed = 42 } = {}) {
  const nb = baseVals.length;
  const nc = candVals.length;
  if (nb === 0 || nc === 0) {
    return { diffLo: 0, diffHi: 0, pctLo: 0, pctHi: 0, iters: 0 };
  }
  const rng = mulberry32(seed);
  const bBuf = new Float64Array(nb);
  const cBuf = new Float64Array(nc);
  const diffs = new Float64Array(iters);
  const pcts = new Float64Array(iters);

  for (let k = 0; k < iters; k++) {
    for (let i = 0; i < nb; i++) bBuf[i] = baseVals[Math.floor(rng() * nb)];
    for (let i = 0; i < nc; i++) cBuf[i] = candVals[Math.floor(rng() * nc)];
    bBuf.sort();
    cBuf.sort();
    const mb = (nb & 1) ? bBuf[(nb - 1) >> 1] : 0.5 * (bBuf[(nb >> 1) - 1] + bBuf[nb >> 1]);
    const mc = (nc & 1) ? cBuf[(nc - 1) >> 1] : 0.5 * (cBuf[(nc >> 1) - 1] + cBuf[nc >> 1]);
    const d = mc - mb;
    diffs[k] = d;
    pcts[k] = Math.abs(mb) > 1e-9 ? (100 * d) / mb : (d === 0 ? 0 : Math.sign(d) * 100);
  }

  diffs.sort();
  pcts.sort();
  return {
    diffLo: quantileSorted(diffs, 0.025),
    diffHi: quantileSorted(diffs, 0.975),
    pctLo: quantileSorted(pcts, 0.025),
    pctHi: quantileSorted(pcts, 0.975),
    iters,
  };
}

/**
 * Compare two numeric sample arrays (lower is better, e.g. ms or skips).
 * Returns median, IQR, deltaMs, deltaPct, bootstrap 95% CI, and verdict:
 *   'FASTER' | 'SLOWER' | 'NO DIFFERENCE SEEN'
 */
export function compareSamples(baseVals, candVals, {
  iters = 2000,
  seed = 42,
  minDeltaPct = 2.0,
  minDeltaMs = 0.05,
} = {}) {
  const b = (baseVals || []).filter(Number.isFinite);
  const c = (candVals || []).filter(Number.isFinite);
  if (!b.length || !c.length) {
    return {
      nBase: b.length,
      nCand: c.length,
      baseMedian: 0,
      baseIqr: 0,
      candMedian: 0,
      candIqr: 0,
      deltaMs: 0,
      deltaPct: 0,
      ci95Ms: [0, 0],
      ci95Pct: [0, 0],
      verdict: 'NO DIFFERENCE SEEN',
      note: 'missing samples',
    };
  }
  const bStat = iqr(b);
  const cStat = iqr(c);
  const deltaMs = cStat.q50 - bStat.q50;
  const deltaPct = Math.abs(bStat.q50) > 1e-9 ? (100 * deltaMs) / bStat.q50 : 0;

  if (b.length < 2 || c.length < 2) {
    return {
      nBase: b.length,
      nCand: c.length,
      baseMedian: bStat.q50,
      baseIqr: bStat.iqr,
      candMedian: cStat.q50,
      candIqr: cStat.iqr,
      deltaMs,
      deltaPct,
      ci95Ms: [deltaMs, deltaMs],
      ci95Pct: [deltaPct, deltaPct],
      verdict: 'NO DIFFERENCE SEEN',
      note: 'insufficient repeats (<2)',
    };
  }

  const boot = bootstrapMedianDiff(b, c, { iters, seed });
  let verdict = 'NO DIFFERENCE SEEN';
  if (boot.diffHi < 0 && deltaPct <= -minDeltaPct && Math.abs(deltaMs) >= minDeltaMs) {
    verdict = 'FASTER';
  } else if (boot.diffLo > 0 && deltaPct >= minDeltaPct && Math.abs(deltaMs) >= minDeltaMs) {
    verdict = 'SLOWER';
  }

  return {
    nBase: b.length,
    nCand: c.length,
    baseMedian: bStat.q50,
    baseIqr: bStat.iqr,
    candMedian: cStat.q50,
    candIqr: cStat.iqr,
    deltaMs,
    deltaPct,
    ci95Ms: [boot.diffLo, boot.diffHi],
    ci95Pct: [boot.pctLo, boot.pctHi],
    verdict,
    note: '',
  };
}

/** Parse JSONL text into an array of ledger records. */
export function parseLedgerLines(text) {
  const out = [];
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      out.push(JSON.parse(line));
    } catch (e) {
      throw new Error(`Invalid JSONL at line ${i + 1}: ${e.message}`);
    }
  }
  return out;
}

/** Read JSONL records from a ledger file path. */
export function readLedger(ledgerPath = DEFAULT_LEDGER) {
  const abs = path.resolve(ledgerPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Ledger file not found: ${abs}`);
  }
  return parseLedgerLines(fs.readFileSync(abs, 'utf8'));
}

// ---- Cohort extraction, normalization & compatibility checking ----

function numOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function strOrNull(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s.length ? s : null;
}

function boolOrNull(v) {
  return typeof v === 'boolean' ? v : null;
}

function canonicalJson(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
}

function normalizeResolution(val) {
  if (!val) return null;
  if (typeof val === 'string') {
    const m = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(val.trim());
    return m ? `${m[1]}x${m[2]}` : (val.trim().toLowerCase() || null);
  }
  if (typeof val === 'object') {
    if (typeof val.resolution === 'string') return normalizeResolution(val.resolution);
    const w = numOrNull(val.width);
    const h = numOrNull(val.height);
    if (w !== null && h !== null && w > 0 && h > 0) return `${Math.round(w)}x${Math.round(h)}`;
  }
  return null;
}

function deriveViewFromMeta(meta) {
  if (!meta || typeof meta !== 'object') return null;
  const parts = [];
  if (strOrNull(meta.sig)) parts.push(`sig=${meta.sig}`);
  if (strOrNull(meta.print)) parts.push(`print=${meta.print}`);
  if (strOrNull(meta.chart)) parts.push(`chart=${meta.chart}`);
  if (strOrNull(meta.tab)) parts.push(`tab=${meta.tab}`);
  if (meta.dec !== undefined && meta.dec !== null) parts.push(`dec=${meta.dec ? 1 : 0}`);
  return parts.length ? parts.join('|') : null;
}

function normalizeCohortFlags(rec, { strictFlags = false } = {}) {
  const cFlags = rec.cohort && rec.cohort.flags !== undefined ? rec.cohort.flags : undefined;
  const out = {};

  if (rec.software === true) out.software = true;
  if (rec.gpuStage === true) out.gpuStage = true;
  if (rec.gpuFrame === true) out.gpuFrame = true;

  if (cFlags !== undefined && cFlags !== null) {
    if (typeof cFlags === 'object' && !Array.isArray(cFlags)) {
      for (const [k, v] of Object.entries(cFlags)) {
        if (v === undefined || v === null) continue;
        if ((k === 'software' || k === 'gpuStage' || k === 'gpuFrame') && v === false) continue;
        out[k] = v;
      }
    } else {
      out.explicit = cFlags;
    }
  }

  if (typeof rec.flags === 'string' && rec.flags.trim()) {
    out.explicit = rec.flags.trim();
  } else if (rec.flags && typeof rec.flags === 'object' && !Array.isArray(rec.flags)) {
    if (rec.flags.inPage && typeof rec.flags.inPage === 'object' && Object.keys(rec.flags.inPage).length) {
      out.inPage = rec.flags.inPage;
    }
    const extraKeys = Object.keys(rec.flags).filter((k) => k !== 'opt' && k !== 'inPage' && rec.flags[k] !== undefined && rec.flags[k] !== null);
    if (extraKeys.length) {
      const extra = {};
      for (const k of extraKeys) extra[k] = rec.flags[k];
      out.extra = extra;
    }
    if (strictFlags && strOrNull(rec.flags.opt)) {
      out.opt = strOrNull(rec.flags.opt);
    }
  }

  if (strictFlags && rec.cohort && strOrNull(rec.cohort.optFlags)) {
    out.opt = strOrNull(rec.cohort.optFlags);
  }

  if (rec.knobs && typeof rec.knobs === 'object') {
    const hasQ = rec.knobs.q !== null && rec.knobs.q !== undefined && rec.knobs.q !== '';
    const hasInPage = rec.knobs.inPage && typeof rec.knobs.inPage === 'object' && Object.keys(rec.knobs.inPage).length > 0;
    if (hasQ || hasInPage) {
      out.knobs = {
        ...(hasQ ? { q: rec.knobs.q } : {}),
        ...(hasInPage ? { inPage: rec.knobs.inPage } : {}),
      };
    }
  }

  return Object.keys(out).length ? canonicalJson(out) : null;
}

/** Extract normalized cohort metadata from a ledger record (supports both v2 and legacy v1 records). */
export function extractCohort(rec, { strictFlags = false } = {}) {
  const c = (rec && rec.cohort && typeof rec.cohort === 'object') ? rec.cohort : {};
  const m = (rec && rec.meta && typeof rec.meta === 'object') ? rec.meta : {};
  const mach = (rec && rec.machine && typeof rec.machine === 'object') ? rec.machine : {};

  const rawMv = rec.metricVersion ?? c.metricVersion ?? (rec.source ? `${rec.source}/v1` : 'legacy/v1');
  const metricVersion = rawMv !== null && rawMv !== undefined ? String(rawMv) : 'legacy/v1';

  const rawTier = c.tier ?? rec.tier ?? m.tier ?? null;
  const tier = rawTier !== null && rawTier !== undefined && rawTier !== '' ? String(rawTier) : null;

  const browser = strOrNull(c.browser ?? rec.browser ?? mach.browser ?? mach.runtime);
  const device = strOrNull(c.device ?? rec.device ?? mach.device ?? mach.host);
  const host = strOrNull(c.host ?? rec.host ?? m.host);
  const iframe = boolOrNull(c.iframe ?? rec.iframe ?? m.iframe);
  const traceHash = strOrNull(c.traceHash ?? rec.traceHash ?? m.traceHash);
  const view = strOrNull(c.view ?? rec.view ?? deriveViewFromMeta(m));
  const resolution = normalizeResolution(c.resolution ?? rec.resolution ?? m.resolution ?? m.viewport);
  const dpr = numOrNull(c.dpr ?? rec.dpr ?? m.dpr);
  const targetRate = strOrNull(c.targetRate ?? rec.targetRate ?? m.rate);
  const targetHz = numOrNull(c.targetHz ?? rec.targetHz ?? m.targetHz ?? (rec.android && rec.android.panelHz));
  const warmup = numOrNull(c.warmup ?? rec.warmup ?? m.warmup);
  const schedulerPath = strOrNull(c.schedulerPath ?? rec.schedulerPath ?? m.schedulerPath);
  const measurementMode = strOrNull(c.measurementMode ?? rec.measurementMode ?? m.measurementMode ?? m.mode);
  const flags = normalizeCohortFlags(rec, { strictFlags });

  return {
    metricVersion,
    device,
    browser,
    host,
    iframe,
    traceHash,
    view,
    resolution,
    dpr,
    tier,
    targetRate,
    targetHz,
    flags,
    warmup,
    schedulerPath,
    measurementMode,
  };
}

function normalizedCohortField(field, value) {
  if (value === null || value === undefined) return null;
  if (field === 'browser' && typeof value === 'string') return value.toLowerCase();
  if (field === 'resolution' && typeof value === 'string') return value.toLowerCase();
  if (field === 'targetRate' && typeof value === 'string') return value.toLowerCase();
  return value;
}

/** Deterministic string key representing a normalized cohort. */
export function cohortKey(cohort) {
  const norm = {};
  for (const field of COHORT_FIELDS) {
    norm[field] = normalizedCohortField(field, cohort ? cohort[field] : null);
  }
  return canonicalJson(norm);
}

/** Compare two cohorts field-by-field and return exact mismatched fields and values. */
export function diffCohorts(cohortA, cohortB) {
  const mismatchedFields = [];
  const details = {};
  for (const field of COHORT_FIELDS) {
    const va = normalizedCohortField(field, cohortA ? cohortA[field] : null);
    const vb = normalizedCohortField(field, cohortB ? cohortB[field] : null);
    if (va !== vb) {
      mismatchedFields.push(field);
      details[field] = {
        base: cohortA ? cohortA[field] : null,
        cand: cohortB ? cohortB[field] : null,
      };
    }
  }
  return {
    compatible: mismatchedFields.length === 0,
    mismatchedFields,
    details,
  };
}

function matchesRef(rec, ref) {
  if (!rec || !ref) return false;
  if (rec.label === ref || rec.commit === ref) return true;
  if (typeof rec.commit === 'string' && rec.commit.length >= 4 && ref.length >= 4) {
    if (rec.commit.startsWith(ref) || ref.startsWith(rec.commit)) return true;
  }
  return false;
}

function matchesScenarioFilter(scenarioId, spec) {
  if (!spec) return true;
  const parts = String(spec).split(',').map((s) => s.trim()).filter(Boolean);
  for (const p of parts) {
    if (scenarioId === p) return true;
    try {
      if (new RegExp(p, 'i').test(scenarioId)) return true;
    } catch { /* literal compare already handled */ }
  }
  return false;
}

function extractStat(obj, metric) {
  if (!obj || typeof obj !== 'object') return NaN;
  const v = obj[metric];
  return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
}

/**
 * Extract a genuine per-frame disjoint total metric from a ledger record.
 * NEVER adds component percentiles (e.g. script.p95 + gpu.p95).
 */
function extractDisjointTotalStat(rec, metric) {
  if (!rec || typeof rec !== 'object') return NaN;
  if (Array.isArray(rec.disjointFrames) && rec.disjointFrames.length) {
    const sum = summarizeDisjointIntervals(rec.disjointFrames);
    return sum && sum.total ? extractStat(sum.total, metric) : NaN;
  }
  if (rec.disjointIntervals && typeof rec.disjointIntervals === 'object') {
    const sum = summarizeDisjointIntervals(rec.disjointIntervals);
    return sum && sum.total ? extractStat(sum.total, metric) : NaN;
  }
  if (rec.disjointTotal && typeof rec.disjointTotal === 'object') {
    return extractStat(rec.disjointTotal, metric);
  }
  return NaN;
}

function overallVerdict(scriptCmp, gpuCmp, disjointTotalCmp) {
  if (disjointTotalCmp && disjointTotalCmp.verdict !== 'NO DIFFERENCE SEEN') return disjointTotalCmp.verdict;
  const sv = scriptCmp ? scriptCmp.verdict : 'NO DIFFERENCE SEEN';
  const gv = gpuCmp ? gpuCmp.verdict : 'NO DIFFERENCE SEEN';
  if (sv === 'SLOWER' && gv !== 'FASTER') return 'SLOWER';
  if (gv === 'SLOWER' && sv !== 'FASTER') return 'SLOWER';
  if (sv === 'FASTER' && gv !== 'SLOWER') return 'FASTER';
  if (gv === 'FASTER' && sv !== 'SLOWER') return 'FASTER';
  return 'NO DIFFERENCE SEEN';
}

function compactCohortLabel(cohort) {
  const parts = [];
  if (cohort.metricVersion) parts.push(`mv=${cohort.metricVersion}`);
  if (cohort.device) parts.push(cohort.device);
  if (cohort.browser) parts.push(cohort.browser);
  if (cohort.host) parts.push(`host=${cohort.host}`);
  if (cohort.iframe !== null) parts.push(`iframe=${cohort.iframe}`);
  if (cohort.resolution) parts.push(`${cohort.resolution}${cohort.dpr ? `@${cohort.dpr}x` : ''}`);
  else if (cohort.dpr !== null) parts.push(`@${cohort.dpr}x`);
  if (cohort.tier !== null) parts.push(`tier=${cohort.tier}`);
  if (cohort.targetRate) parts.push(cohort.targetRate);
  else if (cohort.targetHz !== null) parts.push(`${cohort.targetHz}Hz`);
  if (cohort.warmup !== null) parts.push(`warmup=${cohort.warmup}`);
  if (cohort.schedulerPath) parts.push(`sched=${cohort.schedulerPath}`);
  if (cohort.measurementMode) parts.push(cohort.measurementMode);
  return parts.join(' · ') || 'default';
}

/**
 * Compare all matching (scenario, cohort) pairs between `base` and `cand` across ledger records.
 * Incompatible cohorts and metric versions are never lumped; they are exposed in `unmatchedCohorts`
 * and `incompatiblePairs`.
 */
export function compareLedger(records, {
  base,
  cand,
  scenario = null,
  metric = 'p50',
  strictFlags = false,
  iters = 2000,
  seed = 42,
  minDeltaPct = 2.0,
  minDeltaMs = 0.05,
} = {}) {
  if (!base || !cand) {
    throw new Error('compareLedger requires both --base and --cand');
  }
  const baseRecs = (records || []).filter((r) => matchesRef(r, base) && matchesScenarioFilter(r.scenario, scenario));
  const candRecs = (records || []).filter((r) => matchesRef(r, cand) && matchesScenarioFilter(r.scenario, scenario));

  const groupByScenarioAndCohort = (list) => {
    const byScenario = new Map();
    for (const r of list) {
      const sc = r.scenario || 'unknown';
      const cohort = extractCohort(r, { strictFlags });
      const cKey = cohortKey(cohort);
      if (!byScenario.has(sc)) byScenario.set(sc, new Map());
      const cMap = byScenario.get(sc);
      if (!cMap.has(cKey)) cMap.set(cKey, { scenario: sc, cohortKey: cKey, cohort, records: [] });
      cMap.get(cKey).records.push(r);
    }
    return byScenario;
  };

  const bBySc = groupByScenarioAndCohort(baseRecs);
  const cBySc = groupByScenarioAndCohort(candRecs);
  const allScenarios = [...new Set([...bBySc.keys(), ...cBySc.keys()])];

  const cmpOpts = { iters, seed, minDeltaPct, minDeltaMs };
  const comparisons = [];
  const unmatchedCohorts = [];
  const incompatiblePairs = [];
  const onlyBase = [];
  const onlyCand = [];

  for (const sc of allScenarios) {
    const bCohorts = bBySc.get(sc) || new Map();
    const cCohorts = cBySc.get(sc) || new Map();

    if (!bCohorts.size) {
      onlyCand.push(sc);
      for (const cg of cCohorts.values()) {
        unmatchedCohorts.push({
          side: 'cand',
          scenario: sc,
          cohortKey: cg.cohortKey,
          cohort: cg.cohort,
          count: cg.records.length,
          reason: 'only in cand',
          mismatchedFields: [],
        });
      }
      continue;
    }

    if (!cCohorts.size) {
      onlyBase.push(sc);
      for (const bg of bCohorts.values()) {
        unmatchedCohorts.push({
          side: 'base',
          scenario: sc,
          cohortKey: bg.cohortKey,
          cohort: bg.cohort,
          count: bg.records.length,
          reason: 'only in base',
          mismatchedFields: [],
        });
      }
      continue;
    }

    const unmatchedBase = [];
    const unmatchedCand = [];
    const allKeys = [...new Set([...bCohorts.keys(), ...cCohorts.keys()])];

    for (const cKey of allKeys) {
      const bg = bCohorts.get(cKey);
      const cg = cCohorts.get(cKey);
      if (!bg) { unmatchedCand.push(cg); continue; }
      if (!cg) { unmatchedBase.push(bg); continue; }

      const bList = bg.records;
      const cList = cg.records;
      const source = cList[0].source || bList[0].source || 'stepped';

      const bScript = bList.map((r) => extractStat(r.script, metric)).filter(Number.isFinite);
      const cScript = cList.map((r) => extractStat(r.script, metric)).filter(Number.isFinite);
      const bDrawScript = bList.map((r) => extractStat(r.drawScript, metric)).filter(Number.isFinite);
      const cDrawScript = cList.map((r) => extractStat(r.drawScript, metric)).filter(Number.isFinite);
      const bGpu = bList.map((r) => extractStat(r.gpu, metric)).filter(Number.isFinite);
      const cGpu = cList.map((r) => extractStat(r.gpu, metric)).filter(Number.isFinite);
      const bGpuSync = bList.map((r) => extractStat(r.gpuSync, metric)).filter(Number.isFinite);
      const cGpuSync = cList.map((r) => extractStat(r.gpuSync, metric)).filter(Number.isFinite);

      // Disjoint total ONLY from paired per-frame disjoint intervals or tagged disjointTotal — NEVER s + g!
      const bDisjoint = bList.map((r) => extractDisjointTotalStat(r, metric)).filter(Number.isFinite);
      const cDisjoint = cList.map((r) => extractDisjointTotalStat(r, metric)).filter(Number.isFinite);

      const scriptCmp = bScript.length && cScript.length ? compareSamples(bScript, cScript, cmpOpts) : null;
      const drawScriptCmp = bDrawScript.length && cDrawScript.length ? compareSamples(bDrawScript, cDrawScript, cmpOpts) : null;
      const gpuCmp = bGpu.length && cGpu.length ? compareSamples(bGpu, cGpu, cmpOpts) : null;
      const gpuSyncCmp = bGpuSync.length && cGpuSync.length ? compareSamples(bGpuSync, cGpuSync, cmpOpts) : null;
      const disjointTotalCmp = bDisjoint.length && cDisjoint.length ? compareSamples(bDisjoint, cDisjoint, cmpOpts) : null;

      // Skips comparison for android, ios, safari when present
      let skipsCmp = null;
      const bSk = bList
        .map((r) => numOrNull(r.android && r.android.skips) ?? numOrNull(r.sync && r.sync.skips) ?? numOrNull(r.meta && r.meta.skips))
        .filter(Number.isFinite);
      const cSk = cList
        .map((r) => numOrNull(r.android && r.android.skips) ?? numOrNull(r.sync && r.sync.skips) ?? numOrNull(r.meta && r.meta.skips))
        .filter(Number.isFinite);
      if (bSk.length && cSk.length && (source === 'android' || bSk.some((v) => v > 0) || cSk.some((v) => v > 0))) {
        skipsCmp = compareSamples(bSk, cSk, { ...cmpOpts, minDeltaMs: 0.5 });
      }

      // Per-stage breakdown
      const stageKeys = new Set();
      for (const r of bList) if (r.stages) for (const k of Object.keys(r.stages)) stageKeys.add(k);
      for (const r of cList) if (r.stages) for (const k of Object.keys(r.stages)) stageKeys.add(k);
      const stages = {};
      for (const st of stageKeys) {
        const bs = bList.map((r) => r.stages && extractStat(r.stages[st], metric)).filter(Number.isFinite);
        const cs = cList.map((r) => r.stages && extractStat(r.stages[st], metric)).filter(Number.isFinite);
        if (bs.length && cs.length) {
          stages[st] = compareSamples(bs, cs, cmpOpts);
        }
      }

      const verdict = source === 'android' && skipsCmp
        ? skipsCmp.verdict
        : overallVerdict(scriptCmp, gpuCmp, disjointTotalCmp);

      const baseOpt = strOrNull(bList[0].flags && bList[0].flags.opt);
      const candOpt = strOrNull(cList[0].flags && cList[0].flags.opt);

      comparisons.push({
        scenario: sc,
        source,
        metric,
        metricVersion: bg.cohort.metricVersion,
        cohortKey: cKey,
        cohort: bg.cohort,
        optFlags: { base: baseOpt, cand: candOpt, differed: baseOpt !== candOpt },
        nBase: bList.length,
        nCand: cList.length,
        verdict,
        script: scriptCmp,
        drawScript: drawScriptCmp,
        gpu: gpuCmp,
        gpuSync: gpuSyncCmp,
        disjointTotal: disjointTotalCmp,
        // `total` is ONLY populated from genuine per-frame disjoint intervals; overlapping CPU & GPU stay separate.
        total: disjointTotalCmp,
        totalNote: disjointTotalCmp
          ? 'computed from paired per-frame disjoint intervals before percentile aggregation'
          : (scriptCmp && gpuCmp ? 'overlapping CPU (script) and GPU are reported separately; component percentiles are never summed' : null),
        skips: skipsCmp,
        stages: Object.keys(stages).length ? stages : null,
      });
    }

    // Record incompatible cohort pairs and unmatched cohorts explicitly
    for (const bg of unmatchedBase) {
      const otherSide = unmatchedCand.length ? unmatchedCand : [...cCohorts.values()];
      const allDiffFields = new Set();
      for (const cg of otherSide) {
        const diff = diffCohorts(bg.cohort, cg.cohort);
        for (const f of diff.mismatchedFields) allDiffFields.add(f);
        incompatiblePairs.push({
          scenario: sc,
          baseCohortKey: bg.cohortKey,
          candCohortKey: cg.cohortKey,
          baseCohort: bg.cohort,
          candCohort: cg.cohort,
          baseCount: bg.records.length,
          candCount: cg.records.length,
          mismatchedFields: diff.mismatchedFields,
          details: diff.details,
        });
      }
      unmatchedCohorts.push({
        side: 'base',
        scenario: sc,
        cohortKey: bg.cohortKey,
        cohort: bg.cohort,
        count: bg.records.length,
        reason: 'incompatible cohort',
        mismatchedFields: [...allDiffFields],
      });
    }

    for (const cg of unmatchedCand) {
      const otherSide = unmatchedBase.length ? unmatchedBase : [...bCohorts.values()];
      const allDiffFields = new Set();
      for (const bg of otherSide) {
        const diff = diffCohorts(bg.cohort, cg.cohort);
        for (const f of diff.mismatchedFields) allDiffFields.add(f);
        if (!unmatchedBase.length) {
          incompatiblePairs.push({
            scenario: sc,
            baseCohortKey: bg.cohortKey,
            candCohortKey: cg.cohortKey,
            baseCohort: bg.cohort,
            candCohort: cg.cohort,
            baseCount: bg.records.length,
            candCount: cg.records.length,
            mismatchedFields: diff.mismatchedFields,
            details: diff.details,
          });
        }
      }
      unmatchedCohorts.push({
        side: 'cand',
        scenario: sc,
        cohortKey: cg.cohortKey,
        cohort: cg.cohort,
        count: cg.records.length,
        reason: 'incompatible cohort',
        mismatchedFields: [...allDiffFields],
      });
    }
  }

  const counts = {
    faster: comparisons.filter((c) => c.verdict === 'FASTER').length,
    slower: comparisons.filter((c) => c.verdict === 'SLOWER').length,
    unchanged: comparisons.filter((c) => c.verdict === 'NO DIFFERENCE SEEN').length,
  };

  return {
    schema: 'orbiflow-perf-compare/v2',
    base,
    cand,
    metric,
    strictFlags,
    matchedBaseRecords: baseRecs.length,
    matchedCandRecords: candRecs.length,
    counts,
    comparisons,
    unmatchedCohorts,
    incompatiblePairs,
    onlyBase,
    onlyCand,
  };
}

function f2(x) { return Number.isFinite(x) ? x.toFixed(2) : '-'; }
function fPct(x) { return Number.isFinite(x) ? `${x >= 0 ? '+' : ''}${x.toFixed(1)}%` : '-'; }

function formatMetricLine(name, cmp, unit = 'ms') {
  if (!cmp) return '';
  return (
    `  ${name.padEnd(16)}`
    + ` base ${f2(cmp.baseMedian).padStart(6)} (IQR ${f2(cmp.baseIqr).padStart(5)})`
    + ` -> cand ${f2(cmp.candMedian).padStart(6)} (IQR ${f2(cmp.candIqr).padStart(5)}) ${unit}`
    + ` | ${fPct(cmp.deltaPct).padStart(7)} [95% CI ${fPct(cmp.ci95Pct[0])}, ${fPct(cmp.ci95Pct[1])}]`
    + ` | ${cmp.verdict}${cmp.note ? ` (${cmp.note})` : ''}`
  );
}

export function formatCompareReport(res) {
  const lines = [];
  lines.push(`compare: base="${res.base}" (${res.matchedBaseRecords} rec) vs cand="${res.cand}" (${res.matchedCandRecords} rec) | metric=${res.metric}`);
  lines.push(`summary: ${res.counts.faster} FASTER, ${res.counts.slower} SLOWER, ${res.counts.unchanged} NO DIFFERENCE SEEN`);
  if (!res.comparisons.length) {
    lines.push('  (no matched scenario+cohort pairs found)');
  }
  for (const c of res.comparisons) {
    const cohortStr = c.cohort ? ` | ${compactCohortLabel(c.cohort)}` : '';
    lines.push(`\n${c.scenario} [${c.source}, n=${c.nBase} vs ${c.nCand}${cohortStr}] => ${c.verdict}`);
    if (c.script) lines.push(formatMetricLine('script', c.script));
    if (c.drawScript) lines.push(formatMetricLine('drawScript', c.drawScript));
    if (c.gpu) lines.push(formatMetricLine('gpu', c.gpu));
    if (c.gpuSync) lines.push(formatMetricLine('gpuSync', c.gpuSync));
    if (c.disjointTotal) lines.push(formatMetricLine('disjointTotal', c.disjointTotal));
    if (c.skips) lines.push(formatMetricLine('skips', c.skips, 'sk'));
    if (c.stages) {
      for (const [stName, stCmp] of Object.entries(c.stages)) {
        lines.push(formatMetricLine(`stage:${stName}`, stCmp));
      }
    }
  }
  if (res.incompatiblePairs && res.incompatiblePairs.length) {
    lines.push(`\nincompatible cohort pairs (${res.incompatiblePairs.length}):`);
    for (const p of res.incompatiblePairs) {
      lines.push(`  - ${p.scenario}: differs on [${p.mismatchedFields.join(', ')}] (base n=${p.baseCount} vs cand n=${p.candCount})`);
    }
  }
  if (res.unmatchedCohorts && res.unmatchedCohorts.length) {
    lines.push(`\nunmatched cohorts (${res.unmatchedCohorts.length}):`);
    for (const u of res.unmatchedCohorts) {
      const diff = u.mismatchedFields && u.mismatchedFields.length ? ` [differs: ${u.mismatchedFields.join(', ')}]` : '';
      lines.push(`  - [${u.side}] ${u.scenario} (n=${u.count}): ${compactCohortLabel(u.cohort)} — ${u.reason}${diff}`);
    }
  }
  if (res.onlyBase.length) lines.push(`\nonly in base: ${res.onlyBase.join(', ')}`);
  if (res.onlyCand.length) lines.push(`only in cand: ${res.onlyCand.join(', ')}`);
  return lines.join('\n');
}

function parseCliArgs(argv) {
  const opts = {
    ledger: DEFAULT_LEDGER,
    base: '',
    cand: '',
    scenario: null,
    metric: 'p50',
    strictFlags: false,
    iters: 2000,
    seed: 42,
    minDeltaPct: 2.0,
    minDeltaMs: 0.05,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { opts.help = true; continue; }
    if (a === '--json') { opts.json = true; continue; }
    if (a === '--strict-flags') { opts.strictFlags = true; continue; }
    const next = argv[i + 1];
    if (a === '--ledger') { opts.ledger = next; i++; }
    else if (a === '--base') { opts.base = next; i++; }
    else if (a === '--cand') { opts.cand = next; i++; }
    else if (a === '--scenario') { opts.scenario = next; i++; }
    else if (a === '--metric') { opts.metric = next; i++; }
    else if (a === '--iters') { opts.iters = Number(next); i++; }
    else if (a === '--seed') { opts.seed = Number(next); i++; }
    else if (a === '--min-delta-pct') { opts.minDeltaPct = Number(next); i++; }
    else if (a === '--min-delta-ms') { opts.minDeltaMs = Number(next); i++; }
    else throw new Error(`Unknown option: ${a}`);
  }
  return opts;
}

const isMain = (() => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help || !opts.base || !opts.cand) {
    console.log(
      'Usage: node tools/perf/compare.mjs --ledger <path> --base <label|sha> --cand <label|sha>\n'
      + '       [--scenario <id|csv|regex>] [--metric p50|mean|p95|p99|max] [--strict-flags]\n'
      + '       [--iters 2000] [--seed 42] [--min-delta-pct 2] [--min-delta-ms 0.05] [--json]',
    );
    process.exit(opts.help ? 0 : 2);
  }
  const records = readLedger(opts.ledger);
  const res = compareLedger(records, opts);
  if (opts.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(formatCompareReport(res));
  }
  process.exit(0);
}
