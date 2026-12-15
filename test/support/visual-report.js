// Real detector and logger with a deterministic clock. Capture the wire
// body in memory and normalize it without opening a socket or database.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createFidelityTracker } from '../../src/fidelity.js';
import { createSkipLogger } from '../../src/skip-log.js';
import { createSyncMonitor } from '../../src/vsync.js';
import { normalizeIngestPayload } from '../../collector/src/stats-ingest.js';
import { COMPACT_EPISODE_SELECT, rowToEpisode } from '../../collector/src/stats-episodes.js';
import { annotateAttended, slim } from '../../tools/jerk-daily/lib/telemetry.mjs';
import { dayOf, loadConfig } from '../../tools/jerk-daily/lib/day.mjs';
import { visualAlerts } from '../../tools/jerk-daily/lib/visual-alerts.mjs';

export function visit(view = {}, extra = {}) {
  let now = 1000, chart = 'disc';
  const sent = [], sync = createSyncMonitor({ targetHz: 60 });
  const tracker = createFidelityTracker({ nowFn: () => now,
    onPop: () => logger.onPopsChanged(), onAnomaly: () => logger.onAnomalyChanged() });
  const logger = createSkipLogger({
    now: () => 1797272834000 + now, perfNow: () => now,
    search: '?skiplog=https://collector.test/ingest', attachLifecycle: false,
    batchDelayMs: 0, idleFlushDelayMs: 0, flushDelayMs: 1000,
    getFidelity: () => tracker.get({ episode: true }), getSync: () => sync.stats(),
    resetFidelityWindow: () => tracker.resetReportWindow(),
    resetImageWindow: tracker.resetImageWindow,
    getView: () => ({ sig: '2*32', kind: 'H', print: 'jets', chart, zoom: 1, tier: 0, url: '#k=2*32', ...view }),
    getAddressHash: () => view.url || '',
    send: (_endpoint, body) => sent.push(JSON.parse(body)),
    ...extra,
  });
  logger.onViewChange('init');
  return { tracker, logger, sent, sync, tick: (ms = 1000 / 60) => now += ms,
    change: () => { chart = 'uhp'; logger.onViewChange('chart'); } };
}

// Compact responses only have the diagnostics projected by the SQL
// query. Calling the compact decoder with an unprojected row loses them.
const schema = readFileSync(new URL('../../collector/schema.sql', import.meta.url), 'utf8');
function storedRow(row, compact) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(schema);
    const keys = db.prepare("PRAGMA table_info(episodes)").all().map(c => c.name).filter(k => Object.hasOwn(row, k));
    db.prepare(`INSERT INTO episodes (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`)
      .run(...keys.map(k => row[k] ?? null));
    return db.prepare(`SELECT ${compact ? COMPACT_EPISODE_SELECT : '*'} FROM episodes`).get();
  } finally { db.close(); }
}

export function throughCollector(episode, compact = false) {
  const result = normalizeIngestPayload(JSON.stringify(episode));
  assert.ok(result.ok, result.error);
  const row = { ...result.items[0].episode, id: 42 };
  return rowToEpisode(storedRow(row, compact), null, { compact });
}

const config = loadConfig(undefined, null);

export function dailyReport(wire) {
  const read = compact => {
    const ep = throughCollector(wire, compact);
    const [row] = annotateAttended([slim(ep, config)], config);
    assert.equal(row.attended, true);
    return row;
  };
  const full = read(false), compact = read(true);
  const daily = row => visualAlerts(dayOf(row.ts, config), [row], config);
  const alerts = daily(full);
  assert.deepEqual(daily(compact), alerts);
  return { full, compact, alerts };
}

export function reportDetector(view, drive, { frames = 60, action = 'drag', jetMotion } = {}) {
  const sync = { frames: 0, skips: 0, clockHz: 60, events: [] };
  const url = '#k=' + view.sig + '&chart=' + view.chart + '&print=' + view.print;
  const v = visit({ url, ...view }, { hostname: 'yaroslavvb.github.io', getSync: () => sync, jetMotion });
  try {
    v.logger.recordAction(action);
    drive(v);
    sync.frames = frames;
    const entry = v.logger.flush('marker');
    assert.equal(v.sent.length, 1);
    return { entry, ...dailyReport(v.sent[0]) };
  } finally { v.logger.close(); }
}
