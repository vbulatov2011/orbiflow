#!/usr/bin/env node
// run.mjs — Execute stepped-cost.mjs (or ingest JSON from bench-ios.mjs / bench-safari.mjs /
// bench-desktop.mjs / bench-android.mjs / sync-android.mjs / bench-kernels.mjs), stamp
// commit / machine / flags / knobs / metricVersion / cohort metadata, and idempotently
// upsert JSONL lines into a perf ledger.
//
// Usage:
//   # Run stepped-cost and append to ledger:
//   node tools/perf/run.mjs --trace jets [--html docs/index.html] [--frames 180] [--repeats 3]
//        [--opt key:val,...] [--q key:val,...] [--gpu-stage] [--software]
//        [--label <name>] [--ledger /tmp/orbiflow-perf-ledger.jsonl] [--json]
//
//   # Ingest JSON output from any supported benchmark/telemetry producer:
//   node tools/perf/run.mjs --ingest <file|-> [--source auto|stepped|ios|safari|desktop|android|android-bench|kernels]
//        [--source-run-id <id>] [--scenario <name>] [--label <name>] [--opt key:val] [--q key:val]
//        [--ledger /tmp/orbiflow-perf-ledger.jsonl] [--json]

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSteppedCost } from './stepped-cost.mjs';

export const DEFAULT_LEDGER = '/tmp/orbiflow-perf-ledger.jsonl';
export const LEDGER_SCHEMA = 'orbiflow-perf-ledger/v2';

/** Explicit registry of supported input schemas -> parser, canonical source, and default metricVersion. */
export const SUPPORTED_SCHEMAS = Object.freeze({
  'orbiflow-bench-ios/v2': Object.freeze({ parser: 'ios-v2', source: 'ios', defaultMetricVersion: 'ios/v2' }),
  'fn-bench-ios/v2': Object.freeze({ parser: 'ios-v2', source: 'ios', defaultMetricVersion: 'ios/v2' }),
  'orbiflow-bench-ios/v1': Object.freeze({ parser: 'ios-v1', source: 'ios', defaultMetricVersion: 'ios/v1' }),
  'fn-bench-ios/v1': Object.freeze({ parser: 'ios-v1', source: 'ios', defaultMetricVersion: 'ios/v1' }),
  'orbiflow-bench-safari/v1': Object.freeze({ parser: 'safari-v1', source: 'safari', defaultMetricVersion: 'safari/v1' }),
  'fn-bench-safari/v1': Object.freeze({ parser: 'safari-v1', source: 'safari', defaultMetricVersion: 'safari/v1' }),
  'orbiflow-stepped-cost/v1': Object.freeze({ parser: 'stepped', source: 'stepped', defaultMetricVersion: 'stepped/v1' }),
  'fn-stepped-cost/v1': Object.freeze({ parser: 'stepped', source: 'stepped', defaultMetricVersion: 'stepped/v1' }),
  'orbiflow-stepped-cost/v2': Object.freeze({ parser: 'stepped', source: 'stepped', defaultMetricVersion: 'stepped/v2' }),
  'fn-stepped-cost/v2': Object.freeze({ parser: 'stepped', source: 'stepped', defaultMetricVersion: 'stepped/v2' }),
  'orbiflow-soj-eval/v1': Object.freeze({ parser: 'soj-fleet', source: 'soj', defaultMetricVersion: 'soj/v1' }),
  'orbiflow-eval-fleet/v2': Object.freeze({ parser: 'soj-fleet', source: 'eval-fleet', defaultMetricVersion: 'eval-fleet/v2' }),
  'orbiflow-eval-fleet/v1': Object.freeze({ parser: 'soj-fleet', source: 'eval-fleet', defaultMetricVersion: 'eval-fleet/v1' }),
  'orbiflow-bench-desktop/v1': Object.freeze({ parser: 'desktop-scenarios', source: 'desktop', defaultMetricVersion: 'desktop/v1' }),
  'fn-bench-desktop/v1': Object.freeze({ parser: 'desktop-scenarios', source: 'desktop', defaultMetricVersion: 'desktop/v1' }),
  'orbiflow-bench-android/v1': Object.freeze({ parser: 'android-scenarios', source: 'android-bench', defaultMetricVersion: 'android-bench/v1' }),
  'fn-bench-android/v1': Object.freeze({ parser: 'android-scenarios', source: 'android-bench', defaultMetricVersion: 'android-bench/v1' }),
  'orbiflow-sync-android/v1': Object.freeze({ parser: 'android-sync', source: 'android', defaultMetricVersion: 'android-sync/v1' }),
  'fn-sync-android/v1': Object.freeze({ parser: 'android-sync', source: 'android', defaultMetricVersion: 'android-sync/v1' }),
  'orbiflow-bench-kernels/v1': Object.freeze({ parser: 'kernels', source: 'kernels', defaultMetricVersion: 'kernels/v1' }),
  'fn-bench-kernels/v1': Object.freeze({ parser: 'kernels', source: 'kernels', defaultMetricVersion: 'kernels/v1' }),
});

/** Error thrown on unsupported schemas, source/schema mismatches, or non-empty inputs producing 0 valid rows. */
export class IngestError extends Error {
  constructor(message, { code = 'INGEST_FAILED', summary = null } = {}) {
    super(message);
    this.name = 'IngestError';
    this.code = code;
    this.summary = summary;
  }
}

function safeGit(args, cwd) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function numOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function pickNum(...vals) {
  for (const v of vals) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

function strOrNull(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s.length ? s : null;
}

function boolOrNull(v) {
  return typeof v === 'boolean' ? v : null;
}

/** Recursively sort object keys for deterministic hashing and comparison. */
export function canonicalJson(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  }
  const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
}

/** Normalize a stats block { mean, p50, p95, p99, max }, preserving 0 as 0 and missing as null. */
function normalizeStatBlock(obj, flatCandidates = null) {
  const fromObj = obj && typeof obj === 'object' && obj.n !== 0 ? obj : null;
  const mean = pickNum(flatCandidates && flatCandidates.mean, fromObj && fromObj.mean);
  const p50 = pickNum(flatCandidates && flatCandidates.p50, fromObj && fromObj.p50);
  const p95 = pickNum(flatCandidates && flatCandidates.p95, fromObj && fromObj.p95);
  const p99 = pickNum(flatCandidates && flatCandidates.p99, fromObj && fromObj.p99);
  const max = pickNum(flatCandidates && flatCandidates.max, fromObj && fromObj.max);
  if (mean === null && p50 === null && p95 === null && p99 === null && max === null) {
    return null;
  }
  return { mean, p50, p95, p99, max };
}

function normalizeResolution(rawRes, viewport, innerWidth, innerHeight) {
  if (typeof rawRes === 'string') {
    const m = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(rawRes.trim());
    if (m) return `${m[1]}x${m[2]}`;
    if (rawRes.trim()) return rawRes.trim().toLowerCase();
  }
  if (viewport && typeof viewport === 'object') {
    const w = numOrNull(viewport.width);
    const h = numOrNull(viewport.height);
    if (w !== null && h !== null && w > 0 && h > 0) return `${Math.round(w)}x${Math.round(h)}`;
  }
  if (typeof viewport === 'string') {
    const m = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(viewport.trim());
    if (m) return `${m[1]}x${m[2]}`;
  }
  const iw = numOrNull(innerWidth);
  const ih = numOrNull(innerHeight);
  if (iw !== null && ih !== null && iw > 0 && ih > 0) return `${Math.round(iw)}x${Math.round(ih)}`;
  return null;
}

function deriveViewKey({ view, sig, print, chart, tab, dec } = {}) {
  const explicit = strOrNull(view);
  if (explicit) return explicit;
  const parts = [];
  if (strOrNull(sig)) parts.push(`sig=${sig}`);
  if (strOrNull(print)) parts.push(`print=${print}`);
  if (strOrNull(chart)) parts.push(`chart=${chart}`);
  if (strOrNull(tab)) parts.push(`tab=${tab}`);
  if (dec !== undefined && dec !== null) parts.push(`dec=${dec ? 1 : 0}`);
  return parts.length ? parts.join('|') : null;
}

function normalizeMeasurementFlags({ software = null, gpuStage = null, gpuFrame = null, inPage = null, knobs = null, explicit = null } = {}) {
  const out = {};
  if (software === true) out.software = true;
  if (gpuStage === true) out.gpuStage = true;
  if (gpuFrame === true) out.gpuFrame = true;
  if (inPage && typeof inPage === 'object' && Object.keys(inPage).length) out.inPage = inPage;
  if (knobs && typeof knobs === 'object') {
    const hasQ = knobs.q !== null && knobs.q !== undefined && knobs.q !== '';
    const hasInPage = knobs.inPage && typeof knobs.inPage === 'object' && Object.keys(knobs.inPage).length > 0;
    if (hasQ || hasInPage) {
      out.knobs = {
        ...(hasQ ? { q: knobs.q } : {}),
        ...(hasInPage ? { inPage: knobs.inPage } : {}),
      };
    }
  }
  if (explicit !== null && explicit !== undefined) out.explicit = explicit;
  return Object.keys(out).length ? out : null;
}

function defaultLightweightStamp(overrides = {}) {
  return {
    timestamp: new Date().toISOString(),
    label: overrides.label || 'ingest',
    commit: overrides.commit || 'unknown',
    branch: overrides.branch || '',
    dirty: !!overrides.dirty,
    machine: {
      host: os.hostname(),
      platform: process.platform,
      arch: process.arch,
      cpu: 'unknown',
      cores: 0,
      ...(overrides.machine || {}),
    },
    flags: { opt: null, ...(overrides.flags || {}) },
    knobs: { q: null, ...(overrides.knobs || {}) },
    notes: overrides.notes ?? null,
  };
}

function normalizeStamp(stamp) {
  if (!stamp || typeof stamp !== 'object') return defaultLightweightStamp();
  return {
    timestamp: stamp.timestamp || new Date().toISOString(),
    label: stamp.label || stamp.commit || 'ingest',
    commit: stamp.commit || 'unknown',
    branch: stamp.branch || '',
    dirty: !!stamp.dirty,
    machine: {
      host: os.hostname(),
      platform: process.platform,
      arch: process.arch,
      cpu: 'unknown',
      cores: 0,
      ...(stamp.machine && typeof stamp.machine === 'object' ? stamp.machine : {}),
    },
    flags: {
      opt: null,
      ...(stamp.flags && typeof stamp.flags === 'object' ? stamp.flags : {}),
    },
    knobs: {
      q: null,
      ...(stamp.knobs && typeof stamp.knobs === 'object' ? stamp.knobs : {}),
    },
    notes: stamp.notes ?? null,
  };
}

/**
 * Support both 3-arg `(payload, stamp, opts)` and 2-arg `(payload, opts)` calls
 * (e.g. `buildLedgerRecordsFromIngest(payload, { source: 'auto' })`).
 */
function resolveStampAndOpts(stampOrOpts, maybeOpts) {
  if (maybeOpts !== undefined) {
    return { stamp: normalizeStamp(stampOrOpts), opts: maybeOpts || {} };
  }
  if (!stampOrOpts || typeof stampOrOpts !== 'object') {
    return { stamp: defaultLightweightStamp(), opts: {} };
  }
  const STAMP_KEYS = ['timestamp', 'commit', 'branch', 'dirty', 'machine', 'knobs', 'notes'];
  const OPT_KEYS = ['source', 'scenario', 'sourceRunId', 'sourceFile', 'metricVersion', 'host', 'iframe', 'cohort', 'stamp', 'allowEmpty'];
  const hasStampKey = STAMP_KEYS.some((k) => Object.hasOwn(stampOrOpts, k));
  const hasOptKey = OPT_KEYS.some((k) => Object.hasOwn(stampOrOpts, k));
  if (!hasStampKey && (hasOptKey || Object.keys(stampOrOpts).length === 0)) {
    return {
      stamp: normalizeStamp(stampOrOpts.stamp || null),
      opts: stampOrOpts,
    };
  }
  return { stamp: normalizeStamp(stampOrOpts), opts: {} };
}

/** Compute deterministic sourceRunId from explicit id, payload runId, or canonical payload hash. */
export function computeSourceRunId(payload, { source = 'unknown', schema = null, explicitId = null } = {}) {
  const fromOpt = strOrNull(explicitId);
  if (fromOpt) return fromOpt;
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const direct = strOrNull(payload.sourceRunId)
      || strOrNull(payload.runId)
      || strOrNull(payload.meta && payload.meta.sourceRunId)
      || strOrNull(payload.meta && payload.meta.runId);
    if (direct) return direct;
  }
  const digest = crypto
    .createHash('sha256')
    .update(canonicalJson({ source, schema: schema || null, payload }))
    .digest('hex')
    .slice(0, 16);
  return `${source}-${digest}`;
}

/** Stable deduplication / upsert key for idempotent re-imports by (sourceRunId, scenario, run). */
export function ledgerRecordKey(rec) {
  if (!rec || typeof rec !== 'object') return null;
  const runId = strOrNull(rec.sourceRunId);
  const scenario = strOrNull(rec.scenario);
  if (!runId || !scenario) return null;
  const repeat = numOrNull(rec.run) ?? 1;
  return `${runId}\0${scenario}\0${repeat}`;
}

function attachSummary(records, summary) {
  Object.defineProperty(records, 'summary', {
    value: summary,
    enumerable: false,
    configurable: true,
    writable: false,
  });
  return records;
}

function resolveMetricVersion(row, payload, meta, defaultMetricVersion, opts) {
  const v = opts?.metricVersion
    ?? row?.metricVersion
    ?? payload?.metricVersion
    ?? meta?.metricVersion
    ?? defaultMetricVersion;
  return v !== undefined && v !== null ? v : defaultMetricVersion;
}

function buildCohort({
  metricVersion,
  device = null,
  browser = null,
  host = null,
  iframe = null,
  traceHash = null,
  view = null,
  resolution = null,
  dpr = null,
  tier = null,
  targetRate = null,
  targetHz = null,
  flags = null,
  optFlags = null,
  warmup = null,
  schedulerPath = null,
  measurementMode = null,
} = {}) {
  return {
    metricVersion: metricVersion ?? null,
    device: strOrNull(device),
    browser: strOrNull(browser),
    host: strOrNull(host),
    iframe: boolOrNull(iframe),
    traceHash: strOrNull(traceHash),
    view: strOrNull(view),
    resolution: strOrNull(resolution),
    dpr: numOrNull(dpr),
    tier: tier !== undefined && tier !== null && tier !== '' ? tier : null,
    targetRate: strOrNull(targetRate),
    targetHz: numOrNull(targetHz),
    flags: flags || null,
    optFlags: strOrNull(optFlags),
    warmup: numOrNull(warmup),
    schedulerPath: strOrNull(schedulerPath),
    measurementMode: strOrNull(measurementMode),
  };
}

export function collectStamp({ cwd = process.cwd(), label = '', commit = '', opt = '', q = '', notes = '' } = {}) {
  const sha = commit || safeGit(['rev-parse', '--short', 'HEAD'], cwd) || 'unknown';
  const branch = safeGit(['rev-parse', '--abbrev-ref', 'HEAD'], cwd) || '';
  const statusOut = safeGit(['status', '--porcelain'], cwd);
  const dirty = statusOut.length > 0;
  const cpus = os.cpus() || [];
  return {
    timestamp: new Date().toISOString(),
    label: label || sha,
    commit: sha,
    branch,
    dirty,
    machine: {
      host: os.hostname(),
      platform: process.platform,
      arch: process.arch,
      cpu: cpus[0] ? cpus[0].model : 'unknown',
      cores: cpus.length,
    },
    flags: { opt: opt || null },
    knobs: { q: q || null },
    notes: notes || null,
  };
}

function rejectRow(rejected, reasons, index, id, reason) {
  const idLabel = id || '?';
  rejected.push({ index, id: id || null, reason });
  reasons.push(`row[${index}] (${idLabel}): ${reason}`);
}

function finalizeBuilderResult({ records, inputCount, rejected, reasons, source, schema, defaultMetricVersion, sourceRunId }) {
  const metricVersion = records.length ? records[0].metricVersion : defaultMetricVersion;
  const summary = {
    source,
    schema: schema || null,
    metricVersion,
    sourceRunId,
    inputCount,
    rejectedCount: rejected.length,
    writtenCount: records.length,
    reasons,
    rejected,
    emptySuite: inputCount === 0,
  };
  return { records: attachSummary(records, summary), summary };
}

/** Convert a stepped-cost.mjs report object into JSONL ledger records (one per repeat per scenario). */
function parseStepped(report, stamp, opts = {}) {
  const s = normalizeStamp(stamp);
  const meta = report && report.meta && typeof report.meta === 'object' ? report.meta : {};
  const schema = strOrNull(report && report.schema) || 'orbiflow-stepped-cost/v1';
  const reg = SUPPORTED_SCHEMAS[schema];
  const defaultMetricVersion = reg ? reg.defaultMetricVersion : 'stepped/v1';
  const sourceRunId = computeSourceRunId(report, { source: 'stepped', schema, explicitId: opts.sourceRunId });

  if (!Array.isArray(report && report.runs)) {
    throw new IngestError(`Invalid stepped-cost payload (${schema}): expected runs[] array`, { code: 'INVALID_SHAPE' });
  }

  const runs = report.runs;
  const records = [];
  const rejected = [];
  const reasons = [];
  const seenRepeats = new Map();

  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    if (!r || typeof r !== 'object') {
      rejectRow(rejected, reasons, i, null, 'entry is not an object');
      continue;
    }
    const id = strOrNull(r.id) || strOrNull(r.scenario);
    if (r.err || r.error) {
      rejectRow(rejected, reasons, i, id, String(r.err || r.error));
      continue;
    }
    if (r.ok === false) {
      const msg = Array.isArray(r.errors) && r.errors.length ? r.errors[0] : 'ok=false';
      rejectRow(rejected, reasons, i, id, msg);
      continue;
    }
    if (r.valid === false) {
      const extra = [];
      if (numOrNull(r.invalidSamples)) extra.push(`invalidSamples=${r.invalidSamples}`);
      if (Array.isArray(r.pendingJobIds) && r.pendingJobIds.length) extra.push(`pendingJobIds=[${r.pendingJobIds.join(',')}]`);
      if (r.phaseOk === false) extra.push('phaseOk=false');
      rejectRow(rejected, reasons, i, id, `invalid stepped run${extra.length ? ` (${extra.join(', ')})` : ''}`);
      continue;
    }
    if (!id) {
      rejectRow(rejected, reasons, i, null, 'missing scenario id');
      continue;
    }

    // Support both legacy stepped v1 (`script`/`gpu`) and T1 stepped-v2 (`steppedScriptMs`, `drawScriptMs`, `gpuSyncMs`).
    const steppedObj = (r.steppedScriptMs && typeof r.steppedScriptMs === 'object')
      ? r.steppedScriptMs
      : (r.steppedScript || r.script);
    const script = normalizeStatBlock(steppedObj, {
      mean: pickNum(r.steppedScriptMean, r.scriptMean),
      p50: pickNum(r.steppedScriptP50, r.scriptP50),
      p95: pickNum(r.steppedScriptP95, r.scriptP95),
      p99: pickNum(r.steppedScriptP99, r.scriptP99),
      max: pickNum(r.steppedScriptMax, r.scriptMax),
    });
    const drawObj = (r.drawScriptMs && typeof r.drawScriptMs === 'object')
      ? r.drawScriptMs
      : (r.drawScript || (r.perf && r.perf.scriptTotalMs));
    const drawScript = normalizeStatBlock(
      drawObj,
      {
        mean: numOrNull(r.drawScriptMean),
        p50: numOrNull(r.drawScriptP50),
        p95: numOrNull(r.drawScriptP95),
        p99: numOrNull(r.drawScriptP99),
        max: numOrNull(r.drawScriptMax),
      },
    );
    const gpuSyncObj = (r.gpuSyncMs && typeof r.gpuSyncMs === 'object')
      ? r.gpuSyncMs
      : (r.gpuSync || null);
    const gpu = normalizeStatBlock(gpuSyncObj || r.gpu, {
      mean: pickNum(r.gpuSyncMean, r.gpuMean),
      p50: pickNum(r.gpuSyncP50, r.gpuP50),
      p95: pickNum(r.gpuSyncP95, r.gpuP95),
      p99: pickNum(r.gpuSyncP99, r.gpuP99),
      max: pickNum(r.gpuSyncMax, r.gpuMax),
    });
    const gpuSync = normalizeStatBlock(gpuSyncObj, {
      mean: numOrNull(r.gpuSyncMean),
      p50: numOrNull(r.gpuSyncP50),
      p95: numOrNull(r.gpuSyncP95),
      p99: numOrNull(r.gpuSyncP99),
      max: numOrNull(r.gpuSyncMax),
    });
    const inFrame = normalizeStatBlock(r.inFrame);
    const task = normalizeStatBlock(r.task);
    const frames = pickNum(r.frames, meta.frames);
    const perfFrames = pickNum(r.perfFrames, r.perf && r.perf.frames);
    const syncSamples = pickNum(r.syncSamples, r.sync && r.sync.frames);

    if (!script && !drawScript && !gpu && !inFrame && !task && !r.stages && frames === null) {
      rejectRow(rejected, reasons, i, id, 'no recognized performance metrics');
      continue;
    }

    const repeatCount = (seenRepeats.get(id) || 0) + 1;
    seenRepeats.set(id, repeatCount);
    const runNum = numOrNull(r.run) ?? repeatCount;
    const metricVersion = resolveMetricVersion(r, report, meta, defaultMetricVersion, opts);
    const resolution = normalizeResolution(r.resolution || meta.resolution, r.viewport || meta.viewport, meta.innerWidth, meta.innerHeight);
    const dpr = pickNum(r.dpr, meta.dpr, meta.viewport && meta.viewport.dpr);
    const warmup = pickNum(r.warmup, meta.warmup);
    const optFlag = strOrNull(meta.opt ?? s.flags.opt);
    const knobs = { q: meta.q ?? s.knobs.q ?? null, inPage: r.knobs || null };
    const measurementMode = strOrNull(r.measurementMode)
      || strOrNull(meta.measurementMode)
      || (meta.software ? 'stepped-software' : 'stepped');
    const schedulerPath = strOrNull(r.schedulerPath) || strOrNull(meta.schedulerPath);
    const view = deriveViewKey({ view: r.view || meta.view, sig: r.sig, print: r.print, chart: r.chart, tab: r.tab, dec: r.dec });
    const traceHash = strOrNull(r.traceHash) || strOrNull(r.hash) || strOrNull(meta.traceHash);
    const targetRate = strOrNull(r.targetRate) || strOrNull(meta.targetRate) || strOrNull(r.rate) || strOrNull(meta.rate);
    const targetHz = pickNum(r.targetHz, meta.targetHz, targetRate === '60hz' ? 60 : null);
    const tier = r.tier ?? meta.tier ?? (r.flags && r.flags.tier) ?? null;
    const rawHost = strOrNull(r.host) || strOrNull(meta.siteHost) || strOrNull(meta.appHost) || strOrNull(opts.host) || strOrNull(meta.host);
    const host = rawHost === '<lan-ip>' ? null : rawHost;
    const iframe = boolOrNull(r.iframe) ?? boolOrNull(meta.iframe) ?? boolOrNull(opts.iframe);
    const device = strOrNull(r.device) || strOrNull(meta.device) || strOrNull(meta.host) || strOrNull(s.machine.host);
    const browser = strOrNull(r.browser) || strOrNull(meta.browser) || 'Chromium';
    const cohortFlags = normalizeMeasurementFlags({
      software: !!meta.software,
      gpuStage: !!meta.gpuStage,
      gpuFrame: meta.gpuFrame !== undefined ? !!meta.gpuFrame : null,
      inPage: r.flags || null,
      knobs,
      explicit: r.cohort && r.cohort.flags !== undefined ? r.cohort.flags : (meta.cohortFlags ?? null),
    });

    const cohort = buildCohort({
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
      flags: cohortFlags,
      optFlags: optFlag,
      warmup,
      schedulerPath,
      measurementMode,
      ...(opts.cohort || {}),
    });

    const rec = {
      schema: LEDGER_SCHEMA,
      sourceSchema: schema,
      metricVersion,
      sourceRunId,
      source: 'stepped',
      timestamp: s.timestamp,
      label: s.label,
      commit: (s.commit === 'unknown' && strOrNull(meta.buildId || report.buildId)) || s.commit,
      branch: s.branch,
      dirty: s.dirty,
      machine: { ...s.machine, browser },
      cohort,
      flags: { opt: optFlag, inPage: r.flags || null },
      knobs,
      notes: s.notes,
      scenario: id,
      priority: r.priority ?? null,
      group: r.group ?? null,
      run: runNum,
      frames,
      perfFrames,
      syncSamples,
      software: !!meta.software,
      gpuStage: !!meta.gpuStage,
      script,
      drawScript,
      gpu,
      gpuSync,
      inFrame,
      task,
      disjointTotal: normalizeStatBlock(r.disjointTotal),
      disjointFrames: Array.isArray(r.disjointFrames) ? r.disjointFrames : null,
      stages: r.stages || null,
      meta: {
        buildId: strOrNull(r.buildId) || strOrNull(meta.buildId) || strOrNull(report.buildId),
        gls: numOrNull(r.gls),
        errs: numOrNull(r.errs),
        hasPerf: typeof r.hasPerf === 'boolean' ? r.hasPerf : null,
        sig: strOrNull(r.sig),
        print: strOrNull(r.print),
        chart: strOrNull(r.chart),
        html: strOrNull(meta.html),
        viewport: meta.viewport || null,
        resolution,
        dpr,
        warmup,
        schedulerPath,
        measurementMode,
        invalidSamples: numOrNull(r.invalidSamples),
        pendingJobIds: Array.isArray(r.pendingJobIds) ? r.pendingJobIds : null,
        timelineDeltaMs: numOrNull(r.timelineDeltaMs),
        phaseOk: typeof r.phaseOk === 'boolean' ? r.phaseOk : null,
        unsupportedClocks: Array.isArray(r.unsupportedClocks) ? r.unsupportedClocks : null,
      },
    };
    records.push(rec);
  }

  return finalizeBuilderResult({
    records,
    inputCount: runs.length,
    rejected,
    reasons,
    source: 'stepped',
    schema,
    defaultMetricVersion,
    sourceRunId,
  });
}

export function buildLedgerRecordsFromStepped(report, stamp, opts = {}) {
  const { stamp: s, opts: o } = resolveStampAndOpts(stamp, opts);
  return parseStepped(report, s, o).records;
}

/** Convert an ingested bench-ios.mjs (v2 scenarios[] or v1) JSON report into ledger records. */
function parseIos(payload, stamp, opts = {}, { version = 'v2' } = {}) {
  const s = normalizeStamp(stamp);
  const meta = payload && payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  const schema = strOrNull(payload && payload.schema) || (version === 'v1' ? 'orbiflow-bench-ios/v1' : 'orbiflow-bench-ios/v2');
  const reg = SUPPORTED_SCHEMAS[schema];
  const defaultMetricVersion = reg ? reg.defaultMetricVersion : (version === 'v1' ? 'ios/v1' : 'ios/v2');
  const sourceRunId = computeSourceRunId(payload, { source: 'ios', schema, explicitId: opts.sourceRunId });

  let list;
  if (version === 'v2') {
    if (!Array.isArray(payload && payload.scenarios)) {
      throw new IngestError(
        `Invalid ${schema} payload: expected scenarios[] array (got ${Array.isArray(payload && payload.runs) ? 'runs[] instead of scenarios[]' : typeof (payload && payload.scenarios)})`,
        { code: 'INVALID_SHAPE' },
      );
    }
    list = payload.scenarios;
  } else {
    if (Array.isArray(payload && payload.scenarios)) list = payload.scenarios;
    else if (Array.isArray(payload && payload.runs)) list = payload.runs;
    else {
      throw new IngestError(`Invalid ${schema} payload: expected scenarios[] or runs[] array`, { code: 'INVALID_SHAPE' });
    }
  }

  const records = [];
  const rejected = [];
  const reasons = [];

  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r || typeof r !== 'object') {
      rejectRow(rejected, reasons, i, null, 'entry is not an object');
      continue;
    }
    const id = strOrNull(r.id) || strOrNull(r.scenario);
    if (r.error || r.err) {
      rejectRow(rejected, reasons, i, id, String(r.error || r.err));
      continue;
    }
    if (r.ok === false) {
      const msg = Array.isArray(r.errors) && r.errors.length ? r.errors[0] : 'ok=false';
      rejectRow(rejected, reasons, i, id, msg);
      continue;
    }
    if (!id) {
      rejectRow(rejected, reasons, i, null, 'missing scenario id');
      continue;
    }

    // Extract script ms (prefer explicit script*Ms / script / perf.scriptTotalMs; fallback to js*Ms only if all script fields absent)
    const perfScriptObj = r.perf && r.perf.scriptTotalMs && r.perf.scriptTotalMs.n > 0 ? r.perf.scriptTotalMs : null;
    const perfGpuObj = r.perf && r.perf.gpuTotalMs && r.perf.gpuTotalMs.n > 0 ? r.perf.gpuTotalMs : null;

    let script = normalizeStatBlock(r.script || perfScriptObj, {
      mean: pickNum(r.scriptMeanMs, r.scriptMean),
      p50: pickNum(r.scriptP50Ms, r.scriptP50),
      p95: pickNum(r.scriptP95Ms, r.scriptP95),
      p99: pickNum(r.scriptP99Ms, r.scriptP99),
      max: pickNum(r.scriptMaxMs, r.scriptMax),
    });
    let scriptFallbackKind = null;
    if (!script) {
      const jsFallback = normalizeStatBlock(null, {
        mean: numOrNull(r.jsMeanMs),
        p50: numOrNull(r.jsP50Ms),
        p95: numOrNull(r.jsP95Ms),
        p99: numOrNull(r.jsP99Ms),
        max: numOrNull(r.jsMaxMs),
      });
      if (jsFallback) {
        script = jsFallback;
        scriptFallbackKind = 'raf-js';
      }
    }

    const gpu = normalizeStatBlock(r.gpu || perfGpuObj, {
      mean: pickNum(r.gpuMeanMs, r.gpuMean),
      p50: pickNum(r.gpuP50Ms, r.gpuP50),
      p95: pickNum(r.gpuP95Ms, r.gpuP95),
      p99: pickNum(r.gpuP99Ms, r.gpuP99),
      max: pickNum(r.gpuMaxMs, r.gpuMax),
    });

    // Keep perf-frame and sync-sample counts strictly distinct; never coerce missing to 0 or 180.
    const perfFrames = pickNum(r.perfFrames, r.perf && r.perf.frames);
    const syncSamples = pickNum(r.syncSamples, r.sync && r.sync.frames, r.nSamples);
    const frames = pickNum(perfFrames, r.frames, meta.frames);
    const skips = pickNum(r.skips, r.sync && r.sync.skips);
    const skipPct = pickNum(r.skipPct, r.sync && r.sync.skipPct);
    const p99Fps = numOrNull(r.p99Fps);

    const hasRecognizedMetric = !!(
      script
      || gpu
      || perfFrames !== null
      || syncSamples !== null
      || frames !== null
      || skips !== null
      || p99Fps !== null
      || r.sync
      || r.stages
    );
    if (!hasRecognizedMetric) {
      rejectRow(rejected, reasons, i, id, 'no recognized performance metrics');
      continue;
    }

    const metricVersion = resolveMetricVersion(r, payload, meta, defaultMetricVersion, opts);
    const browser = strOrNull(meta.browser) || strOrNull(r.browser) || 'iOS Safari';
    const device = strOrNull(meta.model)
      || strOrNull(meta.device)
      || strOrNull(meta.deviceName)
      || strOrNull(meta.deviceAlias)
      || null;
    const resolution = normalizeResolution(
      r.resolution || meta.resolution,
      r.viewport || meta.viewport,
      r.innerWidth ?? meta.innerWidth,
      r.innerHeight ?? meta.innerHeight,
    );
    const dpr = pickNum(r.dpr, meta.dpr, meta.viewport && meta.viewport.dpr);
    const warmup = pickNum(r.warmup, meta.warmup);
    const optFlag = strOrNull(meta.opt ?? s.flags.opt);
    const knobs = { q: meta.q ?? s.knobs.q ?? null, inPage: r.knobs || null };
    const measurementMode = strOrNull(r.measurementMode)
      || strOrNull(meta.measurementMode)
      || strOrNull(r.mode)
      || strOrNull(meta.mode)
      || (scriptFallbackKind === 'raf-js' ? 'realtime-raf-js' : 'realtime');
    const schedulerPath = strOrNull(r.schedulerPath) || strOrNull(meta.schedulerPath);
    const view = deriveViewKey({
      view: r.view || meta.view,
      sig: r.sig,
      print: r.print,
      chart: r.chart,
      tab: r.tab,
      dec: r.dec,
    });
    const traceHash = strOrNull(r.traceHash) || strOrNull(r.hash) || strOrNull(meta.traceHash);
    const targetRate = strOrNull(r.targetRate) || strOrNull(meta.targetRate) || strOrNull(r.rate) || strOrNull(meta.rate);
    const targetHz = pickNum(r.targetHz, meta.targetHz, targetRate === '60hz' ? 60 : null);
    const tier = r.tier ?? meta.tier ?? (r.flags && r.flags.tier) ?? null;
    const rawHost = strOrNull(r.host) || strOrNull(meta.siteHost) || strOrNull(meta.appHost) || strOrNull(opts.host) || strOrNull(meta.host);
    const host = rawHost === '<lan-ip>' ? null : rawHost;
    const iframe = boolOrNull(r.iframe) ?? boolOrNull(meta.iframe) ?? boolOrNull(opts.iframe);
    const cohortFlags = normalizeMeasurementFlags({
      gpuFrame: meta.gpuFrame !== undefined ? !!meta.gpuFrame : null,
      inPage: r.flags || null,
      knobs,
      explicit: r.cohort && r.cohort.flags !== undefined ? r.cohort.flags : (meta.cohortFlags ?? null),
    });

    const cohort = buildCohort({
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
      flags: cohortFlags,
      optFlags: optFlag,
      warmup,
      schedulerPath,
      measurementMode,
      ...(opts.cohort || {}),
    });

    records.push({
      schema: LEDGER_SCHEMA,
      sourceSchema: schema,
      metricVersion,
      sourceRunId,
      source: 'ios',
      timestamp: s.timestamp,
      label: s.label,
      commit: (s.commit === 'unknown' && strOrNull(meta.buildId)) || s.commit,
      branch: s.branch,
      dirty: s.dirty,
      machine: {
        ...s.machine,
        browser,
        browserVersion: strOrNull(meta.browserVersion),
        gpuRenderer: strOrNull(r.gpuRenderer) || strOrNull(meta.gpu) || strOrNull(meta.gpuRenderer),
        device,
      },
      cohort,
      flags: { opt: optFlag, inPage: r.flags || null },
      knobs,
      notes: s.notes,
      scenario: id,
      priority: r.priority ?? null,
      group: strOrNull(r.group) || strOrNull(r.catId),
      run: numOrNull(r.run) ?? 1,
      frames,
      perfFrames,
      syncSamples,
      software: false,
      gpuStage: false,
      script,
      gpu,
      disjointTotal: normalizeStatBlock(r.disjointTotal),
      disjointFrames: Array.isArray(r.disjointFrames) ? r.disjointFrames : null,
      sync: r.sync || null,
      stages: r.stages || (r.perf && r.perf.stages) || null,
      counts: r.counts || (r.perf && r.perf.counts) || null,
      meta: {
        buildId: strOrNull(r.buildId) || strOrNull(meta.buildId),
        mode: strOrNull(r.mode) || strOrNull(meta.mode),
        suite: strOrNull(meta.suite),
        backend: strOrNull(r.backend),
        sig: strOrNull(r.sig),
        print: strOrNull(r.print),
        chart: strOrNull(r.chart),
        tab: strOrNull(r.tab),
        dec: r.dec !== undefined && r.dec !== null ? (r.dec ? 1 : 0) : null,
        rate: strOrNull(r.rate),
        hz: pickNum(r.hz, r.sync && r.sync.clockHz),
        div: pickNum(r.div, r.sync && r.sync.every),
        durationMs: pickNum(r.durationMs, meta.durationMs),
        skips,
        skipPct,
        p99Fps,
        worstFps: numOrNull(r.worstFps),
        rafFrames: numOrNull(r.rafFrames),
        pops: numOrNull(r.pops),
        popsByKind: r.popsByKind || null,
        anomaliesByKind: r.anomaliesByKind || null,
        fidGrade: strOrNull(r.fidGrade),
        blurry: typeof r.blurry === 'boolean' ? r.blurry : null,
        fidPpt: numOrNull(r.fidPpt),
        worstPpt: numOrNull(r.worstPpt),
        dyeRes: numOrNull(r.dyeRes),
        ghostFrames: numOrNull(r.ghostFrames),
        ghostMax: numOrNull(r.ghostMax),
        ghostGrade: strOrNull(r.ghostGrade),
        tier: r.tier !== undefined ? r.tier : null,
        pageErrors: Array.isArray(r.pageErrors) ? r.pageErrors.length : numOrNull(r.errs),
        fboPassesP50: pickNum(r.counts && r.counts.fboPasses && r.counts.fboPasses.p50),
        html: strOrNull(meta.html),
        viewport: meta.viewport || (resolution ? { resolution } : null),
        resolution,
        dpr,
      },
    });
  }

  return finalizeBuilderResult({
    records,
    inputCount: list.length,
    rejected,
    reasons,
    source: 'ios',
    schema,
    defaultMetricVersion,
    sourceRunId,
  });
}

export function buildLedgerRecordsFromIos(payload, stamp, opts = {}) {
  const { stamp: s, opts: o } = resolveStampAndOpts(stamp, opts);
  const sch = strOrNull(payload && payload.schema) || 'orbiflow-bench-ios/v2';
  const version = /\/v1$/.test(sch) ? 'v1' : 'v2';
  return parseIos(payload, s, o, { version }).records;
}

/** Convert an ingested bench-safari.mjs JSON report into JSONL ledger records. */
function parseSafari(payload, stamp, opts = {}) {
  const s = normalizeStamp(stamp);
  const meta = payload && payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  const schema = strOrNull(payload && payload.schema) || 'orbiflow-bench-safari/v1';
  const reg = SUPPORTED_SCHEMAS[schema];
  const defaultMetricVersion = reg ? reg.defaultMetricVersion : 'safari/v1';
  const sourceRunId = computeSourceRunId(payload, { source: 'safari', schema, explicitId: opts.sourceRunId });

  if (!Array.isArray(payload && payload.runs)) {
    throw new IngestError(
      `Invalid ${schema} payload: expected runs[] array (got ${Array.isArray(payload && payload.scenarios) ? 'scenarios[] instead of runs[]' : typeof (payload && payload.runs)})`,
      { code: 'INVALID_SHAPE' },
    );
  }

  const runs = payload.runs;
  const records = [];
  const rejected = [];
  const reasons = [];
  const seenRepeats = new Map();

  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    if (!r || typeof r !== 'object') {
      rejectRow(rejected, reasons, i, null, 'entry is not an object');
      continue;
    }
    const id = strOrNull(r.id) || strOrNull(r.scenario);
    if (r.err || r.error) {
      rejectRow(rejected, reasons, i, id, String(r.err || r.error));
      continue;
    }
    if (r.ok === false) {
      const msg = Array.isArray(r.errors) && r.errors.length ? r.errors[0] : 'ok=false';
      rejectRow(rejected, reasons, i, id, msg);
      continue;
    }
    if (!id) {
      rejectRow(rejected, reasons, i, null, 'missing scenario id');
      continue;
    }

    const script = normalizeStatBlock(r.script, {
      mean: pickNum(r.scriptMean, r.scriptMeanMs),
      p50: pickNum(r.scriptP50, r.scriptP50Ms),
      p95: pickNum(r.scriptP95, r.scriptP95Ms),
      p99: pickNum(r.scriptP99, r.scriptP99Ms),
      max: pickNum(r.scriptMax, r.scriptMaxMs),
    });
    const gpu = normalizeStatBlock(r.gpu, {
      mean: pickNum(r.gpuMean, r.gpuMeanMs),
      p50: pickNum(r.gpuP50, r.gpuP50Ms),
      p95: pickNum(r.gpuP95, r.gpuP95Ms),
      p99: pickNum(r.gpuP99, r.gpuP99Ms),
      max: pickNum(r.gpuMax, r.gpuMaxMs),
    });
    const frames = pickNum(r.frames, meta.frames);
    const perfFrames = pickNum(r.perfFrames, r.perf && r.perf.frames);
    const syncSamples = pickNum(r.syncSamples, r.sync && r.sync.frames);

    if (!script && !gpu && !r.sync && !r.stages && frames === null && perfFrames === null) {
      rejectRow(rejected, reasons, i, id, 'no recognized performance metrics');
      continue;
    }

    const repeatCount = (seenRepeats.get(id) || 0) + 1;
    seenRepeats.set(id, repeatCount);
    const runNum = numOrNull(r.run) ?? repeatCount;
    const metricVersion = resolveMetricVersion(r, payload, meta, defaultMetricVersion, opts);
    const browser = strOrNull(meta.browser) || 'Safari';
    const device = strOrNull(meta.device) || strOrNull(meta.host) || strOrNull(s.machine.host);
    const resolution = normalizeResolution(
      r.resolution || meta.resolution,
      r.viewport || meta.viewport || meta.requestedViewport,
      meta.innerWidth,
      meta.innerHeight,
    );
    const dpr = pickNum(r.dpr, meta.dpr, meta.viewport && meta.viewport.dpr);
    const warmup = pickNum(r.warmup, meta.warmup);
    const optFlag = strOrNull(meta.opt ?? s.flags.opt);
    const knobs = { q: meta.q ?? s.knobs.q ?? null, inPage: r.knobs || null };
    const measurementMode = strOrNull(r.measurementMode)
      || strOrNull(meta.measurementMode)
      || strOrNull(r.mode)
      || strOrNull(meta.mode);
    const schedulerPath = strOrNull(r.schedulerPath) || strOrNull(meta.schedulerPath);
    const st = r.state && typeof r.state === 'object' ? r.state : {};
    const view = deriveViewKey({
      view: r.view || meta.view,
      sig: r.sig || st.sig,
      print: r.print || st.print,
      chart: r.chart || st.chart,
      tab: r.tab || st.main,
      dec: r.dec !== undefined ? r.dec : st.dec,
    });
    const traceHash = strOrNull(r.traceHash) || strOrNull(r.hash) || strOrNull(meta.traceHash);
    const targetRate = strOrNull(r.targetRate) || strOrNull(meta.targetRate) || strOrNull(r.rate) || strOrNull(meta.rate);
    const targetHz = pickNum(r.targetHz, meta.targetHz, targetRate === '60hz' ? 60 : null);
    const tier = r.tier ?? meta.tier ?? (r.flags && r.flags.tier) ?? null;
    const rawHost = strOrNull(r.host) || strOrNull(meta.siteHost) || strOrNull(meta.appHost) || strOrNull(opts.host) || strOrNull(meta.host);
    const host = rawHost === '<lan-ip>' ? null : rawHost;
    const iframe = boolOrNull(r.iframe) ?? boolOrNull(meta.iframe) ?? boolOrNull(opts.iframe);
    const cohortFlags = normalizeMeasurementFlags({
      gpuFrame: meta.gpuFrame !== undefined ? !!meta.gpuFrame : null,
      inPage: r.flags || null,
      knobs,
      explicit: r.cohort && r.cohort.flags !== undefined ? r.cohort.flags : (meta.cohortFlags ?? null),
    });

    const cohort = buildCohort({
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
      flags: cohortFlags,
      optFlags: optFlag,
      warmup,
      schedulerPath,
      measurementMode,
      ...(opts.cohort || {}),
    });

    records.push({
      schema: LEDGER_SCHEMA,
      sourceSchema: schema,
      metricVersion,
      sourceRunId,
      source: 'safari',
      timestamp: s.timestamp,
      label: s.label,
      commit: s.commit,
      branch: s.branch,
      dirty: s.dirty,
      machine: {
        ...s.machine,
        browser,
        browserVersion: strOrNull(meta.browserVersion),
        gpuRenderer: strOrNull(r.gpuRenderer) || strOrNull(meta.gpuRenderer),
        device: strOrNull(meta.device),
      },
      cohort,
      flags: { opt: optFlag, inPage: r.flags || null },
      knobs,
      notes: s.notes,
      scenario: id,
      priority: r.priority ?? null,
      group: r.group ?? null,
      run: runNum,
      frames,
      perfFrames,
      syncSamples,
      software: false,
      gpuStage: false,
      script,
      gpu,
      disjointTotal: normalizeStatBlock(r.disjointTotal),
      disjointFrames: Array.isArray(r.disjointFrames) ? r.disjointFrames : null,
      sync: r.sync || null,
      stages: r.stages || null,
      meta: {
        mode: strOrNull(r.mode) || strOrNull(meta.mode),
        gls: numOrNull(r.gls),
        errs: numOrNull(r.errs),
        glErrs: numOrNull(r.glErrs),
        fboPassesP50: pickNum(r.counts && r.counts.fboPasses && r.counts.fboPasses.p50),
        html: strOrNull(meta.html),
        viewport: meta.viewport || null,
        resolution,
        dpr,
        warmup,
      },
    });
  }

  return finalizeBuilderResult({
    records,
    inputCount: runs.length,
    rejected,
    reasons,
    source: 'safari',
    schema,
    defaultMetricVersion,
    sourceRunId,
  });
}

export function buildLedgerRecordsFromSafari(payload, stamp, opts = {}) {
  const { stamp: s, opts: o } = resolveStampAndOpts(stamp, opts);
  const sch = strOrNull(payload && payload.schema) || '';
  if (/^(orbiflow|fn)-bench-ios\/v2$/.test(sch)) {
    return parseIos(payload, s, o, { version: 'v2' }).records;
  }
  if (/^(orbiflow|fn)-bench-ios\/v1$/.test(sch)) {
    return parseIos(payload, s, o, { version: 'v1' }).records;
  }
  return parseSafari(payload, s, o).records;
}

/** Convert bench-desktop.mjs or bench-android.mjs scenario-list payloads into ledger records. */
function parseProbeScenarios(payload, stamp, opts = {}, { source = 'desktop', defaultMetricVersion = 'desktop/v1' } = {}) {
  const s = normalizeStamp(stamp);
  const meta = payload && payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  const schema = strOrNull(payload && payload.schema) || (source === 'desktop' ? 'orbiflow-bench-desktop/v1' : 'orbiflow-bench-android/v1');
  const sourceRunId = computeSourceRunId(payload, { source, schema, explicitId: opts.sourceRunId });

  if (!Array.isArray(payload && payload.scenarios)) {
    throw new IngestError(`Invalid ${source} payload: expected scenarios[] array`, { code: 'INVALID_SHAPE' });
  }

  const list = payload.scenarios;
  const records = [];
  const rejected = [];
  const reasons = [];

  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r || typeof r !== 'object') {
      rejectRow(rejected, reasons, i, null, 'entry is not an object');
      continue;
    }
    const id = strOrNull(r.id) || strOrNull(r.scenario);
    if (r.error || r.err) {
      rejectRow(rejected, reasons, i, id, String(r.error || r.err));
      continue;
    }
    if (!id) {
      rejectRow(rejected, reasons, i, null, 'missing scenario id');
      continue;
    }

    const script = normalizeStatBlock(r.script, {
      mean: pickNum(r.scriptMeanMs, r.jsMeanMs),
      p50: pickNum(r.scriptP50Ms, r.jsP50Ms),
      p95: pickNum(r.scriptP95Ms, r.jsP95Ms),
      p99: pickNum(r.scriptP99Ms, r.jsP99Ms),
      max: pickNum(r.scriptMaxMs, r.jsMaxMs),
    });
    const gpu = normalizeStatBlock(r.gpu, {
      mean: numOrNull(r.gpuMeanMs),
      p50: numOrNull(r.gpuP50Ms),
      p95: numOrNull(r.gpuP95Ms),
      p99: numOrNull(r.gpuP99Ms),
      max: numOrNull(r.gpuMaxMs),
    });
    const perfFrames = pickNum(r.perfFrames, r.perf && r.perf.frames);
    const syncSamples = pickNum(r.syncSamples, r.sync && r.sync.frames, r.nSamples);
    const frames = pickNum(perfFrames, r.rafFrames, r.frames);
    const p99Fps = numOrNull(r.p99Fps);
    const skips = pickNum(r.skips, r.sync && r.sync.skips);

    if (!script && !gpu && perfFrames === null && syncSamples === null && p99Fps === null && skips === null) {
      rejectRow(rejected, reasons, i, id, 'no recognized performance metrics');
      continue;
    }

    const metricVersion = resolveMetricVersion(r, payload, meta, defaultMetricVersion, opts);
    const browser = strOrNull(meta.browser) || 'Chrome';
    const device = strOrNull(meta.model) || strOrNull(meta.device) || strOrNull(meta.cpu) || strOrNull(s.machine.host);
    const resolution = normalizeResolution(
      r.resolution || meta.resolution,
      r.viewport || meta.viewport,
      meta.innerWidth,
      meta.innerHeight,
    );
    const dpr = pickNum(r.dpr, meta.dpr);
    const targetRate = strOrNull(r.targetRate) || strOrNull(r.rate) || strOrNull(meta.rate);
    const targetHz = pickNum(r.targetHz, meta.targetHz, meta.activeMode && meta.activeMode.fps, targetRate === '60hz' ? 60 : null);
    const view = deriveViewKey({ view: r.view, sig: r.sig, print: r.print, chart: r.chart, tab: r.tab, dec: r.dec });
    const measurementMode = strOrNull(r.measurementMode) || strOrNull(meta.measurementMode) || strOrNull(meta.mode) || 'realtime';
    const optFlag = strOrNull(meta.opt ?? s.flags.opt);
    const knobs = { q: meta.q ?? s.knobs.q ?? null, inPage: r.knobs || null };

    const cohort = buildCohort({
      metricVersion,
      device,
      browser,
      host: strOrNull(r.host) || strOrNull(meta.siteHost) || strOrNull(opts.host) || strOrNull(meta.host),
      iframe: boolOrNull(r.iframe) ?? boolOrNull(meta.iframe) ?? boolOrNull(opts.iframe),
      traceHash: strOrNull(r.traceHash) || strOrNull(r.hash),
      view,
      resolution,
      dpr,
      tier: r.tier ?? meta.tier ?? null,
      targetRate,
      targetHz,
      flags: normalizeMeasurementFlags({ inPage: r.flags || null, knobs }),
      optFlags: optFlag,
      warmup: pickNum(r.warmup, meta.warmup),
      schedulerPath: strOrNull(r.schedulerPath) || strOrNull(meta.schedulerPath),
      measurementMode,
      ...(opts.cohort || {}),
    });

    records.push({
      schema: LEDGER_SCHEMA,
      sourceSchema: schema,
      metricVersion,
      sourceRunId,
      source,
      timestamp: s.timestamp,
      label: s.label,
      commit: s.commit,
      branch: s.branch,
      dirty: s.dirty,
      machine: {
        ...s.machine,
        browser,
        browserVersion: strOrNull(meta.browserVersion),
        gpuRenderer: strOrNull(meta.gpu),
        device,
      },
      cohort,
      flags: { opt: optFlag, inPage: r.flags || null },
      knobs,
      notes: s.notes,
      scenario: id,
      group: strOrNull(r.catId) || strOrNull(r.group),
      run: numOrNull(r.run) ?? 1,
      frames,
      perfFrames,
      syncSamples,
      script,
      gpu,
      sync: r.sync || null,
      stages: r.stages || null,
      meta: {
        backend: strOrNull(r.backend),
        sig: strOrNull(r.sig),
        print: strOrNull(r.print),
        chart: strOrNull(r.chart),
        skips,
        skipPct: numOrNull(r.skipPct),
        p99Fps,
        worstFps: numOrNull(r.worstFps),
        resolution,
        dpr,
      },
    });
  }

  return finalizeBuilderResult({
    records,
    inputCount: list.length,
    rejected,
    reasons,
    source,
    schema,
    defaultMetricVersion,
    sourceRunId,
  });
}

/** Convert an ingested sync-android.mjs JSON report into JSONL ledger records. */
function parseAndroidSync(payload, stamp, opts = {}) {
  const s = normalizeStamp(stamp);
  const schema = strOrNull(payload && !Array.isArray(payload) && payload.schema) || 'orbiflow-sync-android/v1';
  const defaultMetricVersion = 'android-sync/v1';
  const sourceRunId = computeSourceRunId(payload, { source: 'android', schema, explicitId: opts.sourceRunId });
  const scenarioOverride = strOrNull(opts.scenario);

  let list;
  let parentDevice = null;
  if (Array.isArray(payload)) {
    list = payload;
  } else if (payload && typeof payload === 'object' && Array.isArray(payload.scenarios)) {
    list = payload.scenarios;
    parentDevice = strOrNull(payload.device);
  } else if (payload && typeof payload === 'object') {
    list = [payload];
  } else {
    throw new IngestError('Invalid sync-android payload: expected object or array', { code: 'INVALID_SHAPE' });
  }

  const records = [];
  const rejected = [];
  const reasons = [];

  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r || typeof r !== 'object') {
      rejectRow(rejected, reasons, i, null, 'entry is not an object');
      continue;
    }
    const scName = scenarioOverride || strOrNull(r.scenario) || strOrNull(r.id) || `android-${r.what || 'run'}`;
    if (r.err || r.error) {
      rejectRow(rejected, reasons, i, scName, String(r.err || r.error));
      continue;
    }

    const frames = numOrNull(r.frames);
    const skips = numOrNull(r.skips);
    const compared = numOrNull(r.compared);
    if (frames === null && skips === null && compared === null && r.panelHz === undefined) {
      rejectRow(rejected, reasons, i, scName, 'no recognized sync-android metrics');
      continue;
    }

    const metricVersion = resolveMetricVersion(r, payload, null, defaultMetricVersion, opts);
    const device = strOrNull(r.device) || parentDevice || null;
    const browser = strOrNull(r.browser) || 'Android Chrome';
    const optFlag = strOrNull(s.flags.opt);
    const cohort = buildCohort({
      metricVersion,
      device,
      browser,
      host: strOrNull(r.host) || strOrNull(opts.host),
      iframe: boolOrNull(r.iframe) ?? boolOrNull(opts.iframe),
      traceHash: strOrNull(r.traceHash) || strOrNull(r.hash),
      view: strOrNull(r.view),
      resolution: normalizeResolution(r.resolution, r.viewport, null, null),
      dpr: numOrNull(r.dpr),
      tier: r.tier ?? null,
      targetRate: strOrNull(r.targetRate) || strOrNull(r.rate),
      targetHz: pickNum(r.targetHz, r.panelHz),
      flags: normalizeMeasurementFlags({ knobs: s.knobs }),
      optFlags: optFlag,
      warmup: numOrNull(r.warmup),
      schedulerPath: strOrNull(r.schedulerPath),
      measurementMode: strOrNull(r.measurementMode) || 'surfaceflinger',
      ...(opts.cohort || {}),
    });

    records.push({
      schema: LEDGER_SCHEMA,
      sourceSchema: schema,
      metricVersion,
      sourceRunId,
      source: 'android',
      timestamp: s.timestamp,
      label: s.label,
      commit: s.commit,
      branch: s.branch,
      dirty: s.dirty,
      machine: { ...s.machine, device, browser },
      cohort,
      flags: s.flags,
      knobs: s.knobs,
      notes: s.notes,
      scenario: scName,
      run: numOrNull(r.run) ?? (i + 1),
      frames,
      perfFrames: numOrNull(r.perfFrames),
      syncSamples: pickNum(r.syncSamples, compared, frames),
      android: {
        ok: typeof r.ok === 'boolean' ? r.ok : null,
        what: strOrNull(r.what),
        face: strOrNull(r.face),
        by: strOrNull(r.by),
        seconds: numOrNull(r.seconds),
        panelHz: numOrNull(r.panelHz),
        compared,
        skips,
        late: numOrNull(r.late),
        lost: numOrNull(r.lost),
        counted: numOrNull(r.counted),
        backed: numOrNull(r.backed),
        pageLateFrames: numOrNull(r.pageLateFrames),
        url: strOrNull(r.url),
      },
      script: null,
      gpu: null,
      stages: null,
    });
  }

  return finalizeBuilderResult({
    records,
    inputCount: list.length,
    rejected,
    reasons,
    source: 'android',
    schema,
    defaultMetricVersion,
    sourceRunId,
  });
}

export function buildLedgerRecordsFromAndroid(payload, stamp, opts = {}) {
  const { stamp: s, opts: o } = resolveStampAndOpts(stamp, opts);
  return parseAndroidSync(payload, s, o).records;
}

/** Convert an ingested bench-kernels.mjs JSON report into JSONL ledger records. */
function parseKernels(payload, stamp, opts = {}) {
  const s = normalizeStamp(stamp);
  const schema = strOrNull(payload && !Array.isArray(payload) && payload.schema) || 'orbiflow-bench-kernels/v1';
  const defaultMetricVersion = 'kernels/v1';
  const sourceRunId = computeSourceRunId(payload, { source: 'kernels', schema, explicitId: opts.sourceRunId });
  const runtime = (payload && !Array.isArray(payload) && strOrNull(payload.runtime)) || 'node';
  const rows = Array.isArray(payload)
    ? payload
    : (Array.isArray(payload && payload.results) ? payload.results
      : (Array.isArray(payload && payload.benchmarks) ? payload.benchmarks
        : (Array.isArray(payload && payload.kernels) ? payload.kernels : null)));

  if (!Array.isArray(rows)) {
    throw new IngestError('Invalid kernels payload: expected array or results[]/benchmarks[]/kernels[]', { code: 'INVALID_SHAPE' });
  }

  const records = [];
  const rejected = [];
  const reasons = [];

  for (let i = 0; i < rows.length; i++) {
    const k = rows[i];
    if (!k || typeof k !== 'object') {
      rejectRow(rejected, reasons, i, null, 'entry is not an object');
      continue;
    }
    const name = strOrNull(k.id) || strOrNull(k.name) || strOrNull(k.kernel);
    if (k.err || k.error) {
      rejectRow(rejected, reasons, i, name, String(k.err || k.error));
      continue;
    }
    if (!name) {
      rejectRow(rejected, reasons, i, null, 'missing kernel name/id');
      continue;
    }

    const p50 = pickNum(k.warmP50Ms, k.warmMedianMs, k.medianMs, k.p50Ms, k.p50);
    const mean = pickNum(k.warmMeanMs, k.meanMs);
    const p95 = pickNum(k.warmP95Ms, k.p95Ms, k.p95);
    const p99 = pickNum(k.warmP99Ms, k.p99Ms, k.p99);
    const max = pickNum(k.warmMaxMs, k.maxMs);
    const coldMs = pickNum(k.coldMs, k.firstMs);
    const script = (mean === null && p50 === null && p95 === null && p99 === null && max === null)
      ? null
      : { mean, p50, p95, p99, max };

    if (!script && coldMs === null) {
      rejectRow(rejected, reasons, i, name, 'no recognized kernel timing metrics');
      continue;
    }

    const metricVersion = resolveMetricVersion(k, payload, null, defaultMetricVersion, opts);
    const optFlag = strOrNull(s.flags.opt);
    const cohort = buildCohort({
      metricVersion,
      device: strOrNull(s.machine.cpu) || strOrNull(s.machine.host),
      browser: runtime,
      host: strOrNull(opts.host) || strOrNull(s.machine.host),
      iframe: null,
      traceHash: null,
      view: null,
      resolution: null,
      dpr: null,
      tier: null,
      targetRate: null,
      targetHz: null,
      flags: normalizeMeasurementFlags({ knobs: s.knobs }),
      optFlags: optFlag,
      warmup: numOrNull(k.warmup),
      schedulerPath: null,
      measurementMode: 'microbench',
      ...(opts.cohort || {}),
    });

    records.push({
      schema: LEDGER_SCHEMA,
      sourceSchema: schema,
      metricVersion,
      sourceRunId,
      source: 'kernels',
      timestamp: s.timestamp,
      label: s.label,
      commit: s.commit,
      branch: s.branch,
      dirty: s.dirty,
      machine: { ...s.machine, runtime },
      cohort,
      flags: s.flags,
      knobs: s.knobs,
      notes: s.notes,
      scenario: String(name),
      run: numOrNull(k.run) ?? 1,
      frames: pickNum(k.iters, k.iterations),
      perfFrames: null,
      syncSamples: null,
      script,
      gpu: null,
      stages: coldMs !== null ? { cold: { mean: coldMs, p50: coldMs, p95: coldMs, p99: coldMs, max: coldMs } } : null,
      meta: {
        runtime,
        checksum: k.checksum ?? null,
        coldMs,
      },
    });
  }

  return finalizeBuilderResult({
    records,
    inputCount: rows.length,
    rejected,
    reasons,
    source: 'kernels',
    schema,
    defaultMetricVersion,
    sourceRunId,
  });
}

export function buildLedgerRecordsFromKernels(payload, stamp, opts = {}) {
  const { stamp: s, opts: o } = resolveStampAndOpts(stamp, opts);
  return parseKernels(payload, s, o).records;
}

/** Convert an ingested orbiflow-soj-eval/v1 or eval-fleet/v1|v2 report into ledger records. */
function parseSojOrFleet(payload, stamp, opts = {}, { source = 'soj', defaultMetricVersion = 'soj/v1' } = {}) {
  const s = normalizeStamp(stamp);
  const meta = payload && payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  const schema = strOrNull(payload && payload.schema)
    || (source === 'eval-fleet' ? 'orbiflow-eval-fleet/v2' : 'orbiflow-soj-eval/v1');
  const reg = SUPPORTED_SCHEMAS[schema];
  const defMv = reg ? reg.defaultMetricVersion : defaultMetricVersion;
  const sourceRunId = computeSourceRunId(payload, { source, schema, explicitId: opts.sourceRunId });

  const rows = Array.isArray(payload && payload.scenarios)
    ? payload.scenarios
    : (Array.isArray(payload && payload.results) ? payload.results : null);
  if (!Array.isArray(rows)) {
    throw new IngestError(`Invalid ${schema} payload: expected scenarios[] or results[] array`, { code: 'INVALID_SHAPE' });
  }

  const deviceLabel = strOrNull(payload?.device?.label)
    || strOrNull(payload?.deviceLabel)
    || strOrNull(meta.model)
    || strOrNull(meta.label)
    || null;
  const browser = strOrNull(payload?.device?.browser)
    || strOrNull(payload?.browser)
    || strOrNull(meta.browser)
    || null;
  const buildId = strOrNull(payload?.build?.buildId)
    || strOrNull(payload?.buildId)
    || strOrNull(meta.buildId)
    || null;

  const records = [];
  const rejected = [];
  const reasons = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r || typeof r !== 'object') {
      rejectRow(rejected, reasons, i, null, 'entry is not an object');
      continue;
    }
    const id = strOrNull(r.id) || strOrNull(r.scenario);
    if (r.error || r.err) {
      rejectRow(rejected, reasons, i, id, String(r.error || r.err));
      continue;
    }
    if (!id) {
      rejectRow(rejected, reasons, i, null, 'missing scenario id');
      continue;
    }

    const script = normalizeStatBlock(r.script, {
      mean: pickNum(r.scriptMeanMs, r.jsMeanMs),
      p50: pickNum(r.scriptP50Ms, r.jsP50Ms),
      p95: pickNum(r.scriptP95Ms, r.jsP95Ms),
      p99: pickNum(r.scriptP99Ms, r.jsP99Ms),
      max: pickNum(r.scriptMaxMs, r.jsMaxMs),
    });
    const gpu = normalizeStatBlock(r.gpu, {
      mean: numOrNull(r.gpuMeanMs),
      p50: numOrNull(r.gpuP50Ms),
      p95: numOrNull(r.gpuP95Ms),
      p99: numOrNull(r.gpuP99Ms),
      max: numOrNull(r.gpuMaxMs),
    });
    const perfFrames = pickNum(r.perfFrames, r.perf && r.perf.frames);
    const syncSamples = pickNum(r.syncSamples, r.sync && r.sync.frames, r.nSamples, r.frames);
    const frames = pickNum(r.frames, perfFrames, r.nSamples);
    const skips = pickNum(r.skips, r.sync && r.sync.skips);
    const skipPct = pickNum(r.skipPct, r.sync && r.sync.skipPct);

    if (!script && !gpu && frames === null && perfFrames === null && syncSamples === null && skips === null && numOrNull(r.p99Fps) === null) {
      rejectRow(rejected, reasons, i, id, 'no recognized performance metrics');
      continue;
    }

    const metricVersion = resolveMetricVersion(r, payload, meta, defMv, opts);
    const resolution = normalizeResolution(
      r.resolution || meta.resolution || payload?.device?.resolution,
      r.viewport || meta.viewport || payload?.device?.viewport,
      meta.innerWidth ?? payload?.device?.innerWidth,
      meta.innerHeight ?? payload?.device?.innerHeight,
    );
    const dpr = pickNum(r.dpr, meta.dpr, payload?.device?.dpr);
    const optFlag = strOrNull(meta.opt ?? s.flags.opt);
    const view = deriveViewKey({ view: r.view, sig: r.sig, print: r.print, chart: r.chart, tab: r.tab, dec: r.dec });
    const cohort = buildCohort({
      metricVersion,
      device: deviceLabel,
      browser,
      host: strOrNull(r.host) || strOrNull(opts.host) || strOrNull(meta.siteHost),
      iframe: boolOrNull(r.iframe) ?? boolOrNull(meta.iframe) ?? boolOrNull(opts.iframe),
      traceHash: strOrNull(r.traceHash) || strOrNull(r.hash),
      view,
      resolution,
      dpr,
      tier: r.tier ?? meta.tier ?? null,
      targetRate: strOrNull(r.targetRate) || strOrNull(r.rate),
      targetHz: pickNum(r.targetHz, r.hz),
      flags: normalizeMeasurementFlags({ inPage: r.flags || null, knobs: s.knobs }),
      optFlags: optFlag,
      warmup: pickNum(r.warmup, meta.warmup),
      schedulerPath: strOrNull(r.schedulerPath) || strOrNull(meta.schedulerPath),
      measurementMode: strOrNull(r.measurementMode) || strOrNull(meta.measurementMode) || strOrNull(meta.mode) || source,
      ...(opts.cohort || {}),
    });

    records.push({
      schema: LEDGER_SCHEMA,
      sourceSchema: schema,
      metricVersion,
      sourceRunId,
      source,
      timestamp: s.timestamp,
      label: s.label,
      commit: buildId || s.commit,
      branch: s.branch,
      dirty: s.dirty,
      machine: { ...s.machine, device: deviceLabel, browser },
      cohort,
      flags: s.flags,
      knobs: s.knobs,
      notes: s.notes,
      scenario: id,
      run: numOrNull(r.run) ?? 1,
      frames,
      perfFrames,
      syncSamples,
      script,
      gpu,
      sync: (syncSamples !== null || skips !== null || skipPct !== null)
        ? { frames: syncSamples, skips, skipPct }
        : (r.sync || null),
      stages: r.stages || null,
      meta: {
        buildId,
        suite: strOrNull(r.suite) || strOrNull(payload && payload.suite),
        pops: numOrNull(r.pops),
        ghostFrames: numOrNull(r.ghostFrames),
        fidGrade: strOrNull(r.fidGrade),
        hoP50Ms: pickNum(r.hoP50Ms, r.hoP50),
        hoMaxMs: pickNum(r.hoMaxMs, r.hoMax),
      },
    });
  }

  return finalizeBuilderResult({
    records,
    inputCount: rows.length,
    rejected,
    reasons,
    source,
    schema,
    defaultMetricVersion: defMv,
    sourceRunId,
  });
}

export function buildLedgerRecordsFromSojOrFleet(payload, stamp, sourceOrOpts = 'soj') {
  const source = typeof sourceOrOpts === 'string' ? sourceOrOpts : (sourceOrOpts?.source || 'soj');
  const opts = typeof sourceOrOpts === 'object' && sourceOrOpts ? sourceOrOpts : {};
  const { stamp: s, opts: o } = resolveStampAndOpts(stamp, opts);
  const defMv = source === 'eval-fleet' ? 'eval-fleet/v2' : `${source}/v1`;
  return parseSojOrFleet(payload, s, o, { source, defaultMetricVersion: defMv }).records;
}

/** Resolve explicit parser & source from schema version and requested `--source`. */
export function resolveIngestDispatch(payload, source = 'auto') {
  if (!payload || typeof payload !== 'object') {
    throw new IngestError('Ingested JSON payload must be a non-null object or array', { code: 'INVALID_PAYLOAD' });
  }

  const reqSource = String(source || 'auto').trim().toLowerCase();
  const rawSchema = !Array.isArray(payload) && typeof payload.schema === 'string' ? payload.schema.trim() : '';

  // 1. Explicit schema dispatch whenever payload declares `schema`.
  if (rawSchema) {
    const entry = SUPPORTED_SCHEMAS[rawSchema];
    if (!entry) {
      throw new IngestError(
        `Unsupported schema "${rawSchema}". Supported schemas: ${Object.keys(SUPPORTED_SCHEMAS).join(', ')}`,
        { code: 'UNSUPPORTED_SCHEMA' },
      );
    }
    if (reqSource !== 'auto') {
      const compatible = reqSource === entry.source
        || ((reqSource === 'android' || reqSource === 'android-cdp') && entry.source === 'android-bench');
      if (!compatible) {
        throw new IngestError(
          `Source/schema mismatch: requested --source "${reqSource}" does not match schema "${rawSchema}" (expected "${entry.source}")`,
          { code: 'SOURCE_SCHEMA_MISMATCH' },
        );
      }
    }
    return { parser: entry.parser, source: entry.source, schema: rawSchema };
  }

  // 2. Schema-less dispatch: explicit `--source` or runner/shape detection.
  const runner = !Array.isArray(payload) && payload.meta && typeof payload.meta.runner === 'string'
    ? payload.meta.runner.trim().toLowerCase()
    : '';

  if (reqSource !== 'auto') {
    if (reqSource === 'ios') {
      if (Array.isArray(payload.scenarios)) return { parser: 'ios-v2', source: 'ios', schema: 'orbiflow-bench-ios/v2' };
      if (Array.isArray(payload.runs)) return { parser: 'ios-v1', source: 'ios', schema: 'orbiflow-bench-ios/v1' };
      throw new IngestError('Invalid iOS payload: expected scenarios[] (v2) or runs[] (v1)', { code: 'INVALID_SHAPE' });
    }
    if (reqSource === 'safari') return { parser: 'safari-v1', source: 'safari', schema: 'orbiflow-bench-safari/v1' };
    if (reqSource === 'stepped') return { parser: 'stepped', source: 'stepped', schema: 'orbiflow-stepped-cost/v1' };
    if (reqSource === 'soj') return { parser: 'soj-fleet', source: 'soj', schema: 'orbiflow-soj-eval/v1' };
    if (reqSource === 'eval-fleet') return { parser: 'soj-fleet', source: 'eval-fleet', schema: 'orbiflow-eval-fleet/v2' };
    if (reqSource === 'desktop') return { parser: 'desktop-scenarios', source: 'desktop', schema: 'orbiflow-bench-desktop/v1' };
    if (reqSource === 'android-bench' || reqSource === 'android-cdp') return { parser: 'android-scenarios', source: 'android-bench', schema: 'orbiflow-bench-android/v1' };
    if (reqSource === 'android') {
      if (runner === 'bench-android' || (Array.isArray(payload.scenarios) && payload.suite !== 'telemetry')) {
        return { parser: 'android-scenarios', source: 'android-bench', schema: 'orbiflow-bench-android/v1' };
      }
      return { parser: 'android-sync', source: 'android', schema: 'orbiflow-sync-android/v1' };
    }
    if (reqSource === 'kernels') return { parser: 'kernels', source: 'kernels', schema: 'orbiflow-bench-kernels/v1' };
    throw new IngestError(`Unsupported --source: ${reqSource}`, { code: 'UNSUPPORTED_SOURCE' });
  }

  if (runner === 'bench-ios') {
    return Array.isArray(payload.scenarios)
      ? { parser: 'ios-v2', source: 'ios', schema: 'orbiflow-bench-ios/v2' }
      : { parser: 'ios-v1', source: 'ios', schema: 'orbiflow-bench-ios/v1' };
  }
  if (runner === 'bench-safari') return { parser: 'safari-v1', source: 'safari', schema: 'orbiflow-bench-safari/v1' };
  if (runner === 'bench-desktop') return { parser: 'desktop-scenarios', source: 'desktop', schema: 'orbiflow-bench-desktop/v1' };
  if (runner === 'bench-android') return { parser: 'android-scenarios', source: 'android-bench', schema: 'orbiflow-bench-android/v1' };
  if (!Array.isArray(payload) && payload.suite === 'telemetry' && Array.isArray(payload.scenarios)) {
    return { parser: 'android-sync', source: 'android', schema: 'orbiflow-sync-android/v1' };
  }
  if (!Array.isArray(payload) && (payload.panelHz !== undefined || (payload.sync && payload.compared !== undefined))) {
    return { parser: 'android-sync', source: 'android', schema: 'orbiflow-sync-android/v1' };
  }
  if (
    (!Array.isArray(payload) && (payload.kernels || payload.benchmarks || payload.runtime))
    || (Array.isArray(payload) && payload[0] && (payload[0].checksum !== undefined || payload[0].warmMedianMs !== undefined || payload[0].coldMs !== undefined))
  ) {
    return { parser: 'kernels', source: 'kernels', schema: 'orbiflow-bench-kernels/v1' };
  }
  if (!Array.isArray(payload) && Array.isArray(payload.runs)) {
    return { parser: 'stepped', source: 'stepped', schema: 'orbiflow-stepped-cost/v1' };
  }
  throw new IngestError(
    'Unable to auto-detect ingested JSON source; pass --source stepped|ios|safari|desktop|android|android-bench|android-cdp|eval-fleet|soj|kernels or include a supported schema field',
    { code: 'UNKNOWN_SOURCE' },
  );
}

/**
 * Explicitly dispatch, validate, and convert an ingested JSON payload into ledger records + ingest summary.
 * Throws IngestError on unsupported schemas, invalid shapes, or non-empty inputs yielding 0 valid rows.
 */
export function ingestPayload(payload, stampOrOpts, maybeOpts) {
  const { stamp, opts } = resolveStampAndOpts(stampOrOpts, maybeOpts);
  const { parser, source, schema } = resolveIngestDispatch(payload, opts.source || 'auto');

  let result;
  if (parser === 'ios-v2') result = parseIos(payload, stamp, opts, { version: 'v2' });
  else if (parser === 'ios-v1') result = parseIos(payload, stamp, opts, { version: 'v1' });
  else if (parser === 'safari-v1') result = parseSafari(payload, stamp, opts);
  else if (parser === 'stepped') result = parseStepped(payload, stamp, opts);
  else if (parser === 'soj-fleet') result = parseSojOrFleet(payload, stamp, opts, { source, defaultMetricVersion: SUPPORTED_SCHEMAS[schema]?.defaultMetricVersion || `${source}/v1` });
  else if (parser === 'desktop-scenarios') result = parseProbeScenarios(payload, stamp, opts, { source: 'desktop', defaultMetricVersion: 'desktop/v1' });
  else if (parser === 'android-scenarios') result = parseProbeScenarios(payload, stamp, opts, { source: 'android-bench', defaultMetricVersion: 'android-bench/v1' });
  else if (parser === 'android-sync') result = parseAndroidSync(payload, stamp, opts);
  else if (parser === 'kernels') result = parseKernels(payload, stamp, opts);
  else throw new IngestError(`No parser registered for ${parser}`, { code: 'UNSUPPORTED_SOURCE' });

  const { records, summary } = result;
  if (summary.inputCount > 0 && summary.writtenCount === 0) {
    const preview = summary.reasons.slice(0, 5).join('; ');
    throw new IngestError(
      `Ingest produced 0 valid rows from ${summary.inputCount} input item(s) [${source}/${schema}]: ${preview || 'all rows rejected'}`,
      { code: 'ZERO_VALID_ROWS', summary },
    );
  }

  return {
    records,
    summary,
    ...summary,
  };
}

/**
 * Auto-detect or explicitly dispatch JSON payload and return ledger records array
 * (with non-enumerable `.summary` attached).
 * Accepts either `(payload, stamp, opts)` or `(payload, opts)`.
 */
export function buildLedgerRecordsFromIngest(payload, stampOrOpts, maybeOpts) {
  const { records } = ingestPayload(payload, stampOrOpts, maybeOpts);
  return records;
}

function recordSignatureWithoutTimestamp(rec) {
  if (!rec || typeof rec !== 'object') return '';
  const copy = { ...rec };
  delete copy.timestamp;
  return canonicalJson(copy);
}

/**
 * Append/upsert JSONL records to ledgerPath idempotently by `(sourceRunId, scenario, run)`.
 * Legacy lines lacking `sourceRunId` are preserved untouched.
 */
export function appendLedger(ledgerPath, records, { idempotent = true } = {}) {
  const abs = path.resolve(ledgerPath || DEFAULT_LEDGER);
  const incoming = Array.isArray(records) ? records : [];
  if (!incoming.length) {
    let existingCount = 0;
    if (fs.existsSync(abs)) {
      const txt = fs.readFileSync(abs, 'utf8');
      existingCount = txt.split(/\r?\n/).filter((l) => l.trim()).length;
    }
    return { path: abs, appended: 0, updated: 0, unchanged: 0, deduplicated: 0, total: existingCount };
  }

  fs.mkdirSync(path.dirname(abs), { recursive: true });

  if (!idempotent) {
    const lines = `${incoming.map((rec) => JSON.stringify(rec)).join('\n')}\n`;
    fs.appendFileSync(abs, lines, 'utf8');
    return { path: abs, appended: incoming.length, updated: 0, unchanged: 0, deduplicated: 0, total: incoming.length };
  }

  const existingLines = [];
  const keyToIndex = new Map();
  if (fs.existsSync(abs)) {
    const raw = fs.readFileSync(abs, 'utf8');
    const split = raw.split(/\r?\n/);
    for (let i = 0; i < split.length; i++) {
      const line = split[i].trim();
      if (!line) continue;
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch (e) {
        throw new Error(`Invalid existing JSONL in ${abs} at line ${i + 1}: ${e.message}`);
      }
      const key = ledgerRecordKey(parsed);
      if (key) keyToIndex.set(key, existingLines.length);
      existingLines.push(parsed);
    }
  }

  let appended = 0;
  let updated = 0;
  let unchanged = 0;
  let mutatedExisting = false;
  const newRows = [];

  for (const rec of incoming) {
    const key = ledgerRecordKey(rec);
    if (key && keyToIndex.has(key)) {
      const idx = keyToIndex.get(key);
      const prev = existingLines[idx];
      if (recordSignatureWithoutTimestamp(prev) === recordSignatureWithoutTimestamp(rec)) {
        unchanged++;
      } else {
        existingLines[idx] = rec;
        mutatedExisting = true;
        updated++;
      }
    } else {
      const idx = existingLines.length;
      if (key) keyToIndex.set(key, idx);
      existingLines.push(rec);
      newRows.push(rec);
      appended++;
    }
  }

  if (mutatedExisting) {
    const content = `${existingLines.map((rec) => JSON.stringify(rec)).join('\n')}\n`;
    const tmpPath = `${abs}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, content, 'utf8');
    fs.renameSync(tmpPath, abs);
  } else if (newRows.length) {
    const lines = `${newRows.map((rec) => JSON.stringify(rec)).join('\n')}\n`;
    fs.appendFileSync(abs, lines, 'utf8');
  }

  return {
    path: abs,
    appended,
    updated,
    unchanged,
    deduplicated: updated + unchanged,
    total: existingLines.length,
  };
}

function parseCliArgs(argv) {
  const opts = {
    ledger: DEFAULT_LEDGER,
    label: '',
    commit: '',
    notes: '',
    ingest: null,
    source: 'auto',
    sourceRunId: '',
    scenario: '',
    html: null,
    trace: 'jets',
    frames: null,
    repeats: 3,
    warmup: null,
    opt: '',
    q: '',
    gpuStage: false,
    software: false,
    oracleSave: null,
    oracleCheck: null,
    oracleTol: 0,
    viewport: '1280x960',
    dpr: 2,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { opts.help = true; continue; }
    if (a === '--gpu-stage') { opts.gpuStage = true; continue; }
    if (a === '--software') { opts.software = true; continue; }
    if (a === '--json') { opts.json = true; continue; }
    const next = argv[i + 1];
    if (a === '--ledger') { opts.ledger = next; i++; }
    else if (a === '--label') { opts.label = next; i++; }
    else if (a === '--commit') { opts.commit = next; i++; }
    else if (a === '--notes') { opts.notes = next; i++; }
    else if (a === '--ingest') { opts.ingest = next; i++; }
    else if (a === '--source') { opts.source = next; i++; }
    else if (a === '--source-run-id') { opts.sourceRunId = next || ''; i++; }
    else if (a === '--scenario') { opts.scenario = next; i++; }
    else if (a === '--html') { opts.html = next; i++; }
    else if (a === '--trace') { opts.trace = next; i++; }
    else if (a === '--frames') { opts.frames = Number(next); i++; }
    else if (a === '--repeats') { opts.repeats = Number(next); i++; }
    else if (a === '--warmup') { opts.warmup = Number(next); i++; }
    else if (a === '--opt') { opts.opt = next || ''; i++; }
    else if (a === '--q') { opts.q = next || ''; i++; }
    else if (a === '--oracle-save') { opts.oracleSave = next; i++; }
    else if (a === '--oracle-check') { opts.oracleCheck = next; i++; }
    else if (a === '--oracle-tol') { opts.oracleTol = Number(next); i++; }
    else if (a === '--viewport') { opts.viewport = next; i++; }
    else if (a === '--dpr') { opts.dpr = Number(next); i++; }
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
  if (opts.help) {
    console.log(
      'Usage:\n'
      + '  node tools/perf/run.mjs --trace <id|jets|all> [--html <path>] [--frames 180] [--repeats 3]\n'
      + '       [--opt key:val,...] [--q key:val,...] [--gpu-stage] [--software]\n'
      + '       [--label <name>] [--ledger /tmp/orbiflow-perf-ledger.jsonl] [--json]\n'
      + '  node tools/perf/run.mjs --ingest <file|-> [--source auto|stepped|ios|safari|desktop|android|android-bench|kernels]\n'
      + '       [--source-run-id <id>] [--scenario <name>] [--label <name>] [--ledger /tmp/orbiflow-perf-ledger.jsonl] [--json]',
    );
    process.exit(0);
  }

  const stamp = collectStamp({
    label: opts.label,
    commit: opts.commit,
    opt: opts.opt,
    q: opts.q,
    notes: opts.notes,
  });

  let records = [];
  let summary = null;
  let ok = true;
  try {
    if (opts.ingest) {
      const rawText = opts.ingest === '-'
        ? fs.readFileSync(0, 'utf8')
        : fs.readFileSync(path.resolve(opts.ingest), 'utf8');
      const payload = JSON.parse(rawText);
      const res = ingestPayload(payload, stamp, {
        source: opts.source,
        scenario: opts.scenario,
        sourceRunId: opts.sourceRunId || null,
      });
      records = res.records;
      summary = res.summary;
    } else {
      const report = await runSteppedCost({
        html: opts.html || undefined,
        trace: opts.trace,
        frames: opts.frames,
        repeats: opts.repeats,
        warmup: opts.warmup,
        opt: opts.opt,
        q: opts.q,
        gpuStage: opts.gpuStage,
        software: opts.software,
        oracleSave: opts.oracleSave,
        oracleCheck: opts.oracleCheck,
        oracleTol: opts.oracleTol,
        viewport: opts.viewport,
        dpr: opts.dpr,
        quiet: opts.json,
      });
      ok = report.ok;
      const res = ingestPayload(report, stamp, {
        source: 'stepped',
        sourceRunId: opts.sourceRunId || null,
      });
      records = res.records;
      summary = res.summary;
    }
  } catch (err) {
    if (opts.json) {
      console.log(JSON.stringify({
        ok: false,
        error: err && err.message ? err.message : String(err),
        code: err && err.code ? err.code : 'ERROR',
        summary: err && err.summary ? err.summary : null,
      }));
    } else {
      console.error(`run.mjs error: ${err && err.message ? err.message : err}`);
    }
    process.exit(1);
  }

  const written = appendLedger(opts.ledger, records);
  if (opts.json) {
    console.log(JSON.stringify({
      ok,
      ...written,
      label: stamp.label,
      commit: stamp.commit,
      summary,
      records,
    }));
  } else {
    const emptyNote = summary && summary.emptySuite ? ' (empty suite)' : '';
    const rejNote = summary && summary.rejectedCount ? `, rejected=${summary.rejectedCount}` : '';
    const dedupNote = written.deduplicated ? `, updated=${written.updated}, unchanged=${written.unchanged}` : '';
    console.log(
      `\nLedger write: appended=${written.appended}${dedupNote}${rejNote}${emptyNote}`
      + ` (label=${stamp.label}, commit=${stamp.commit}${stamp.dirty ? '-dirty' : ''}) -> ${written.path}`,
    );
  }
  process.exit(ok ? 0 : 1);
}
