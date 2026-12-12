#!/usr/bin/env node
// dead-presses.mjs — query recent Orbiflow telemetry episodes for real dead-click / noop-click events.
//
// Filters known catalog toggle false alarms (#famous-key double-dispatch in older builds),
// deduplicates legacy double-logged noop-click anomalies, groups real events by
// control / view / build, and exits 1 when real dead/noop presses exist.
//
// Usage:
//   node tools/dead-presses.mjs [--app orbiflow] [--window 24h] [--build <sha>] [--limit 200] [--json] [--warn]

import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_API = 'https://fn-telemetry.mathornament.workers.dev';

function parseArrayField(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string' && val.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function eventTimeMs(ev) {
  const n = Number(ev?.tRelMs ?? ev?.t);
  return Number.isFinite(n) ? n : null;
}

function controlName(ev) {
  const raw = ev?.id || ev?.control || ev?.label || ev?.tag || 'unknown';
  return String(raw).replace(/^#/, '').trim() || 'unknown';
}

/**
 * Returns true if a dead-click telemetry entry is a known catalog-toggle false alarm
 * caused by #famous-key double synthetic click dispatch on builds prior to the fix.
 */
export function isCatalogFalseAlarm(ev, trace = []) {
  if (!ev || typeof ev !== 'object') return false;
  const kind = String(ev.op || ev.kind || '');
  if (kind !== 'dead-click') return false;
  const ctrl = controlName(ev);
  if (ctrl !== 'famous-key') return false;
  const evT = eventTimeMs(ev);
  for (const step of trace) {
    if (!step || step === ev) continue;
    const op = String(step.op || '');
    if (op === 'catalog' || (op === 'click' && controlName(step) === 'famous-key')) {
      const stT = eventTimeMs(step);
      if (evT === null || stT === null || Math.abs(stT - evT) <= 450) return true;
    }
  }
  return false;
}

/**
 * Extract real dead-click and noop-click events from telemetry episodes.
 * Never copies IP addresses, locations, or device secrets.
 */
export function extractDeadPresses(episodes = []) {
  const events = [];
  let filteredFalseAlarms = 0;
  let episodeCount = 0;

  for (const ep of Array.isArray(episodes) ? episodes : []) {
    if (!ep || typeof ep !== 'object') continue;
    episodeCount++;
    const trace = parseArrayField(ep.trace);
    const anomalies = parseArrayField(ep.anomalies);
    const seenInEpisode = [];
    const episodeId = ep.id ?? null;
    const sig = String(ep.sig || '');
    const print = String(ep.print || '');
    const chart = String(ep.chart || '');
    const buildId = String(ep.buildId || '');

    const addIfUnique = (kind, ev, source) => {
      const ctrl = controlName(ev);
      const reason = String(ev.reason || '').trim();
      const tMs = eventTimeMs(ev);
      const dup = seenInEpisode.some((prev) => (
        prev.kind === kind
        && (prev.control === ctrl || (source === 'anomaly' && ctrl === 'unknown'))
        && (tMs === null || prev.tMs === null || Math.abs(prev.tMs - tMs) <= 120)
      ));
      if (dup) return false;
      seenInEpisode.push({ kind, control: ctrl, tMs });
      events.push({
        kind,
        control: ctrl,
        reason,
        sig,
        print,
        chart,
        buildId,
        episodeId,
        tRelMs: tMs,
        source,
      });
      return true;
    };

    for (const step of trace) {
      if (!step || typeof step !== 'object') continue;
      const op = String(step.op || '');
      if (op !== 'dead-click' && op !== 'noop-click') continue;
      if (isCatalogFalseAlarm(step, trace)) {
        filteredFalseAlarms++;
        continue;
      }
      addIfUnique(op, step, 'trace');
    }

    for (const an of anomalies) {
      if (!an || typeof an !== 'object') continue;
      const kind = String(an.kind || '');
      if (kind !== 'dead-click' && kind !== 'noop-click') continue;
      if (isCatalogFalseAlarm(an, trace)) {
        filteredFalseAlarms++;
        continue;
      }
      addIfUnique(kind, an, 'anomaly');
    }
  }

  return { events, filteredFalseAlarms, episodeCount };
}

/** Group dead/noop press events by (kind, control, reason, sig, print, chart, buildId). */
export function summarizeDeadPresses(events = [], { filteredFalseAlarms = 0, episodeCount = 0 } = {}) {
  const byKey = new Map();
  for (const ev of events) {
    if (!ev) continue;
    const key = [ev.kind, ev.control, ev.reason || '', ev.sig || '', ev.print || '', ev.chart || '', ev.buildId || ''].join('|');
    let group = byKey.get(key);
    if (!group) {
      group = {
        kind: ev.kind,
        control: ev.control,
        reason: ev.reason || '',
        sig: ev.sig || '',
        print: ev.print || '',
        chart: ev.chart || '',
        buildId: ev.buildId || '',
        count: 0,
        episodeIds: [],
      };
      byKey.set(key, group);
    }
    group.count++;
    if (ev.episodeId != null && !group.episodeIds.includes(ev.episodeId) && group.episodeIds.length < 8) {
      group.episodeIds.push(ev.episodeId);
    }
  }
  const groups = [...byKey.values()].sort((a, b) => (
    (b.count - a.count)
    || a.kind.localeCompare(b.kind)
    || a.control.localeCompare(b.control)
    || a.sig.localeCompare(b.sig)
  ));
  return {
    total: events.length,
    filteredFalseAlarms,
    episodeCount,
    groups,
  };
}

export function formatSummaryText(summary) {
  const lines = [
    `dead-presses: scanned ${summary.episodeCount} episode(s); real=${summary.total}, filtered_catalog_false_alarms=${summary.filteredFalseAlarms}`,
  ];
  if (summary.groups.length === 0) {
    lines.push('No real dead-click or noop-click events found.');
    return lines.join('\n');
  }
  for (const g of summary.groups) {
    const view = [g.sig, g.print, g.chart].filter(Boolean).join(' · ') || 'unknown-view';
    const why = g.reason ? ` (${g.reason})` : '';
    const build = g.buildId ? ` build=${g.buildId}` : '';
    const eps = g.episodeIds.length ? ` eps=[${g.episodeIds.join(',')}]` : '';
    lines.push(`- ${g.count}x ${g.kind} #${g.control}${why} | ${view}${build}${eps}`);
  }
  return lines.join('\n');
}

export async function fetchEpisodes({
  api = DEFAULT_API,
  app = 'orbiflow',
  window = '24h',
  buildId = '',
  limit = 200,
  fresh = false,
  fetchFn = globalThis.fetch,
} = {}) {
  if (typeof fetchFn !== 'function') throw new Error('fetch is not available');
  const params = new URLSearchParams();
  if (app) params.set('app', app);
  if (window && !buildId) params.set('window', window);
  if (buildId) params.set('buildId', buildId);
  params.set('limit', String(Math.max(1, Math.min(500, Number(limit) || 200))));
  if (fresh) params.set('fresh', String(Date.now()));
  const base = String(api || DEFAULT_API).replace(/\/+$/, '');
  const res = await fetchFn(`${base}/api/episodes?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Collector returned HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data : (Array.isArray(data?.episodes) ? data.episodes : []);
}

export function parseArgs(argv) {
  const out = {
    api: DEFAULT_API,
    app: 'orbiflow',
    window: '24h',
    buildId: '',
    limit: 200,
    json: false,
    warn: false,
    fresh: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--api') out.api = (argv[++i] || DEFAULT_API).replace(/\/+$/, '');
    else if (a === '--app') out.app = argv[++i] || 'orbiflow';
    else if (a === '--window') out.window = argv[++i] || '24h';
    else if (a === '--build' || a === '--buildId') out.buildId = argv[++i] || '';
    else if (a === '--limit') out.limit = Math.max(1, parseInt(argv[++i] || '200', 10) || 200);
    else if (a === '--json') out.json = true;
    else if (a === '--warn') out.warn = true;
    else if (a === '--fresh') out.fresh = true;
    else if (a === '-h' || a === '--help') out.help = true;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node tools/dead-presses.mjs [--app orbiflow] [--window 24h] [--build <sha>] [--limit 200] [--fresh] [--json] [--warn]');
    process.exit(0);
  }
  const episodes = await fetchEpisodes(args);
  const extracted = extractDeadPresses(episodes);
  const summary = summarizeDeadPresses(extracted.events, extracted);
  if (args.json) console.log(JSON.stringify(summary, null, 2));
  else console.log(formatSummaryText(summary));
  process.exit(summary.total > 0 && !args.warn ? 1 : 0);
}

const isMain = process.argv[1]
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  && !process.env.NODE_TEST_CONTEXT;

if (isMain) {
  main().catch((err) => {
    console.error(`dead-presses failed: ${err?.message || String(err)}`);
    process.exit(2);
  });
}
