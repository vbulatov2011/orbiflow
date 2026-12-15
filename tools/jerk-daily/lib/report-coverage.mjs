// Private, one day at a time. A report may have several named meters or
// none at all. The unit of coverage is the report, never the meter row.
import { classify, handleAlert, visibleReading } from './notes.mjs';
import { isDetectorNote, isRequest } from './score.mjs';
import { acknowledgedDelay, observationGap } from './verdicts.mjs';
import { browserOf, countedSkips } from './telemetry.mjs';
import { sameSurface, surfaceOf } from './surface-view.mjs';
import { loadGroup } from './load-context.mjs';
import { gestureOf, HANDLE_CHECK, returnMeasurement } from './return-reading.mjs';

function exclusion(n, e, config) {
  if (n.afterReach) return 'The archive ends before this note';
  if (!e || n.caught === 'no-telemetry' || !Number.isSafeInteger(e.id) || e.id <= 0)
    return n.nearbyEpisode ? 'Only a nearby visit' : 'No matching episode';
  if (!Number.isSafeInteger(n.ts) || !Number.isSafeInteger(e.ts) || (n.episodeTs != null && n.episodeTs !== e.ts))
    return 'Episode time unconfirmed';
  if (!/^[a-f0-9]{7,40}$/i.test(n.build) || !n.devKey || !['sig', 'print', 'chart'].every(k => n.viewParts?.[k]))
    return 'Incomplete device, build or view';
  if (countedSkips(e, config).whole) return 'Visit excluded from user telemetry';
  if (!sameSurface(n, e)) return 'Surface drawing mismatch';
  const browser = browserOf(e);
  if (n.browser && browser !== n.browser) return 'Browser unconfirmed';
  if (n.devKey === 'ipad' && !['M1', 'M4'].includes(n.devModel)) return 'iPad model unconfirmed';
  if (n.devKey !== e.devKey && !(n.inferred && n.devKey === 'm5' && e.devKey === 'other' && browser === 'Safari'))
    return 'Device mismatch';
  const c = classify(n.text);
  return observationGap(n, e, c, n.namedViewParts ?? c.viewParts);
}

function evidence(n, e, config) {
  // Only ever inspect the selected visit. Don't borrow a count or CPU
  // reading from a nearby tab, a different gesture or a later recheck.
  const mismatch = exclusion(n, e, config);
  const reason = mismatch || (!visibleReading(e) && 'Visit hidden, unfocused or unattended');
  const visit = reason ? null : e;
  const gesture = n.hints?.act ? gestureOf(n, visit) : null;
  const first = returnMeasurement(n, visit, visit ? [visit] : [], gesture);
  const checks = first ? [first, ...(first.also ?? [])].map(m => ({
    label: m.label, detail: visit && m.episodeId === visit.id ? m.detail : null,
  })) : [];
  // Some settled layout checks can report a positive sample without
  // drawing a frame. An empty flush alone provides no usable context.
  if (!visit) {
    // checkHandles never runs on a hidden page. A tab can flush its
    // earlier warning on hide. Keep only the event, without making the
    // hidden visit evidence for other checks, CPU pressure or a return.
    if (!mismatch && e.hand && e.frames > 0 && e.hidden && ['hidden', 'pagehide'].includes(e.reason) &&
        n.symptoms?.includes('faceting') && surfaceOf(e) === 'figure') {
      const alert = handleAlert(e);
      const handle = checks.find(m => m.label === HANDLE_CHECK);
      if (alert && handle) {
        handle.detail = alert + ' before the page hid';
        return { reason: 'Visit ended hidden', checks };
      }
    }
    return { reason, checks };
  }
  if (!(visit.frames > 0) && !checks.some(m => m.detail)) return { reason: 'No frames or settled measurement', checks };
  const cpuPeak = loadGroup(visit.loadContext) === 'unknown' ? null : visit.loadContext.cpuPeak;
  return { episodeId: visit.id, episodeTs: visit.ts, cpuPeak, checks };
}

export function reportCoverage(date, notes, episodes, verdicts, config) {
  const index = new Map(episodes.map(e => [e.id, e]));
  const today = verdicts.rows.filter(r => r.date === date);
  const scored = new Set(today.map(r => r.id));
  const explicit = new Set(today.filter(r => r.basis === 'explicit' && r.outcome === 'miss').map(r => r.id));
  const seen = new Set(), rows = [];
  let represented = 0;
  for (const n of notes) {
    if (!/^n-\d{4}-\d{6}(?:-\d+)?$/.test(n.id) || seen.has(n.id) ||
        !['jerk', 'visual'].includes(n.category) || isRequest(n) ||
        n.symptoms?.some(k => ['asks-for-a-test', 'retracted'].includes(k))) continue;
    seen.add(n.id);
    const covered = scored.has(n.id);
    if (covered) represented++;
    // A different named meter in the same note need not explain the
    // reported miss. Keep that distinction without adding a verdict.
    const reported = isDetectorNote(n) && !explicit.has(n.id) &&
      !n.symptoms?.some(k => ['meter-ui', 'meter-false-alarm'].includes(k)) &&
      !acknowledgedDelay(n);
    if (covered && !reported) continue;
    rows.push({ id: n.id, covered, reported, ...evidence(n, index.get(n.episodeId), config) });
  }
  return { date, total: seen.size, represented, unscored: seen.size - represented, rows };
}
