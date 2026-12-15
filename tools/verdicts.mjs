#!/usr/bin/env node
// Offline. Read the local archive, never the collector, never a device.
// node tools/verdicts.mjs --from 2026-12-02 --to YYYY-MM-DD [--read-notes] [--out FILE]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { loadConfig, addDays, dayOf, dayBounds } from './jerk-daily/lib/day.mjs';
import { annotateAttended, slim } from './jerk-daily/lib/telemetry.mjs';
import { readRange } from './jerk-daily/lib/store.mjs';
import { readNotes } from './jerk-daily/lib/notes.mjs';
import { cleanWithReading, observations, pressureCounts, verdictSummary } from './jerk-daily/lib/verdicts.mjs';

export async function collect({ from, to, config, readMissing = false }) {
  for (const d of [from, to]) {
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || addDays(d, 0) !== d) throw new Error('Expected a date in YYYY-MM-DD form');
  }
  if (from > to) throw new Error('The start date must precede or equal the end date.');
  const pad = 15 * 60000;
  const episodes = readRange({ config, fromMs: dayBounds(from, config).fromMs - pad,
    toMs: dayBounds(to, config).toMs + pad, map: r => slim(r, config) });
  annotateAttended(episodes, config);
  const daily = new Map();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const file = join(config.dataDir, 'days', date, 'notes.json');
    const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).notes : null;
    if (!saved && !readMissing) continue;
    const raw = saved || await readNotes({ date, config });
    const { fromMs, toMs } = dayBounds(date, config);
    const eps = episodes.filter(e => e.ts >= fromMs - pad && e.ts < toMs + pad);
    // Rerun the production selection rules. Earlier daily files contained
    // only a list of nearby ids, not the matched episode or action.
    daily.set(date, { rows: observations(date, raw, eps, config),
      telemetry: eps.some(e => e.ts >= fromMs && e.ts < toMs) });
  }
  return verdictSummary(from, to, daily);
}

// Keep labels in the reference, predictions in the candidate. A model
// cannot improve its result by dropping hard cases or changing a label.
export function comparePredictions(reference, predictions, meter) {
  const comparable = reference.rows.filter(r => r.meter === meter && r.observed != null);
  // Older snapshots retained the candidate ID even when the join rejected
  // it. An explicit human verdict is still useful, but cannot calibrate a
  // detector against an unrelated episode.
  const linked = comparable.filter(r => r.episodeId != null && r.build && r.readings !== null);
  // A yes/no prediction cannot decide whether a count was too high.
  const known = linked.filter(r => r.outcome !== 'overcount');
  const byId = new Map();
  for (const p of predictions.filter(p => p.meter === meter)) {
    if (byId.has(p.id)) throw new Error('Duplicate prediction for ' + p.id);
    byId.set(p.id, p);
  }
  const result = { misses: 0, falseAlarms: 0, previousMisses: 0, previousFalseAlarms: 0,
    byPressure: pressureCounts(known),
    cleanWithReadingByPressure: pressureCounts(known.filter(cleanWithReading)),
    faults: 0, clean: 0, missing: 0, unlinked: comparable.length - linked.length, overcounts: linked.length - known.length };
  for (const r of known) {
    const p = byId.get(r.id);
    result[r.expected ? 'faults' : 'clean']++;
    if (r.observed !== r.expected) result[r.expected ? 'previousMisses' : 'previousFalseAlarms']++;
    if (typeof p?.predicted !== 'boolean' || p.episodeId !== r.episodeId || p.build !== r.build) {
      result.missing++;
      continue;
    }
    if (p.predicted !== r.expected) result[r.expected ? 'misses' : 'falseAlarms']++;
  }
  result.accept = result.faults > 0 && result.clean > 0 && !result.missing &&
    result.misses <= result.previousMisses && result.falseAlarms <= result.previousFalseAlarms;
  return result;
}

async function main() {
  const { values } = parseArgs({ options: {
    from: { type: 'string', default: '2026-12-02' }, to: { type: 'string' },
    'read-notes': { type: 'boolean' }, out: { type: 'string' }, data: { type: 'string' },
    compare: { type: 'string' }, meter: { type: 'string' },
  } });
  if (values.compare) {
    if (!values.meter) throw new Error('--compare requires --meter');
    const reference = JSON.parse(readFileSync(new URL('../data/verdicts.json', import.meta.url)));
    const result = comparePredictions(reference, JSON.parse(readFileSync(values.compare)), values.meter);
    console.log(result);
    if (!result.accept) process.exitCode = 1;
    return;
  }
  const config = loadConfig();
  if (values.data) config.dataDir = values.data;
  const result = await collect({ from: values.from, to: values.to ?? dayOf(Date.now(), config),
    config, readMissing: values['read-notes'] });
  console.log(result.from, 'through', result.to, '·', result.count, 'observations in', result.days, 'days');
  console.table(result.groups);
  if (result.missingDays.length) console.log('No notes file', result.missingDays.join(', '));
  if (result.missingTelemetryDays.length) console.log('No telemetry', result.missingTelemetryDays.join(', '));
  if (values.out) writeFileSync(values.out, JSON.stringify(result, null, 2) + '\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
