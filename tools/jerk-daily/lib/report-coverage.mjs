// Private, one day at a time. A report may have several named meters or
// none at all. The unit of coverage is the report, never the meter row.
import { classifyReport, handleAlert, visibleReading } from './notes.mjs';
import { isDetectorNote, isRequest } from './score.mjs';
import { acknowledgedDelay, isNoteId, observationGap } from './verdicts.mjs';
import { browserOf, countedSkips, dragSubmission } from './telemetry.mjs';
import { sameSurface, surfaceOf } from './surface-view.mjs';
import { loadGroup } from './load-context.mjs';
import { gestureOf, HANDLE_CHECK, returnMeasurement } from './return-reading.mjs';

function exclusion(n, e, config) {
  if (n.afterReach) return 'The archive ends before this note';
  if (n.source === 'typed' && n.inspection && !e) return 'Unfocused window. See the report for the inspection link';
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
  const c = classifyReport(n);
  return observationGap(n, e, c, n.namedViewParts ?? c.viewParts);
}

// A delayed mesh or layout sample can be the selected episode after the
// gesture has stopped. Keep only that measurement. A fit with no draw,
// timestamps and pressure cannot stand in for the missing gesture.
function settledEvidence(n, e, checks) {
  if (e.frames !== 0 || !visibleReading(e)) return false;
  const c = classifyReport(n);
  const symptoms = [];
  if (n.symptoms?.includes('cut-band') && c.actHint === 'cut' &&
      (!e.act || ['ambient', 'view', 'load'].includes(e.act))) symptoms.push('cut-band');
  if (n.symptoms?.includes('clipped') && c.clip?.pane) symptoms.push('clipped');
  if (!symptoms.length) return false;
  const first = returnMeasurement({ text: n.text, category: 'visual', symptoms }, e, [e], null);
  if (!first) return false;
  let found = false;
  for (const m of [first, ...(first.also ?? [])]) {
    const check = checks.find(x => x.label === m.label);
    if (check && m.episodeId === e.id && m.detail) {
      check.detail = m.detail;
      found = true;
    }
  }
  return found;
}

function evidence(n, e, config) {
  // Only ever inspect the selected visit. Don't borrow a count or CPU
  // reading from a nearby tab, a different gesture or a later recheck.
  const mismatch = exclusion(n, e, config);
  const reason = mismatch || (!visibleReading(e) && 'Visit hidden, unfocused or unattended');
  const visit = reason ? null : e;
  // A response to earlier input can survive without a new gesture. Only
  // relax this one condition, keeping the same view, time and device.
  const carriedOnly = mismatch === 'Gesture mismatch' && visibleReading(e);
  const receiver = carriedOnly ? e : visit;
  const gesture = n.hints?.act ? gestureOf(n, visit) : null;
  const first = returnMeasurement(n, visit, receiver ? [receiver] : [], gesture, { carriedOnly });
  const checks = [];
  for (const m of first ? [first, ...(first.also ?? [])] : []) {
    checks.push({ label: m.label, detail: receiver && m.episodeId === receiver.id ? m.detail : null });
    // A submission after an earlier contact does not time a new drag.
    // Both kinds of sample can occur in this recording.
    const s = m.responseOnly;
    if (receiver && s?.episodeId === receiver.id) checks.push({
      label: s.input + ' response without movement',
      detail: `${dragSubmission(s.ms, s.dispatchMs)}. No new movement on that contact. Gesture and display time unknown`,
    });
  }
  // Some settled layout checks can report a positive sample without
  // drawing a frame. An empty flush alone provides no usable context.
  if (!visit) {
    // A comparison with fast scrolling can select the stationary Jets
    // episode. Its fixed-camera dye reading is independent of scrolling.
    // Keep the same probe and settings checks as an ordinary return.
    if (mismatch === 'Gesture mismatch' && n.symptoms?.includes('simulation-speed') &&
        ['jets', 'fluid'].includes(e.print) && visibleReading(e)) {
      const dye = returnMeasurement({ ...n, symptoms: ['simulation-speed'] }, e, [e], null);
      const check = checks.find(x => x.label === dye?.label);
      if (check && dye.episodeId === e.id && dye.detail) {
        check.detail = dye.detail;
        return { reason: 'Fixed-camera measurement only. Gesture unconfirmed', checks };
      }
    }
    if (mismatch === 'Gesture mismatch' && settledEvidence(n, e, checks))
      return { reason: 'Settled measurement only. Gesture unconfirmed', checks };
    if (carriedOnly && checks.some(m => m.detail))
      return { reason: 'Response timing only. Gesture unconfirmed', checks };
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
    // An exit can retain a timing grid or a warning from before the
    // switch. Offer its inspector separately. It supplies no positive
    // probe, accepted visit or pressure reading here.
    if (!mismatch && e.hand === true && Number.isSafeInteger(e.frames) && e.frames > 0 &&
        ['hidden', 'pagehide'].includes(e.reason)) {
      return { reason: 'Active visit ended on hide or navigation. Final samples may include the switch',
        exit: { id: e.id, ts: e.ts, excluded: countedSkips(e, config).apart.hiding ?? 0 }, checks };
    }
    return { reason, checks };
  }
  if (!(visit.frames > 0) && !checks.some(m => m.detail)) return { reason: 'No frames or settled measurement', checks };
  const cpuPeak = loadGroup(visit.loadContext) === 'unknown' ? null : visit.loadContext.cpuPeak;
  return { episodeId: visit.id, episodeTs: visit.ts, cpuPeak, checks };
}

export function reportCoverage(date, notes, episodes, verdicts, config, queue = []) {
  const index = new Map(episodes.map(e => [e.id, e]));
  const wanted = new Set(queue.flatMap(f => f.noteIds ?? []));
  const queueOnly = [];
  const today = verdicts.rows.filter(r => r.date === date);
  const scored = new Set(today.map(r => r.id));
  const explicit = new Set(today.filter(r => r.basis === 'explicit' && r.outcome === 'miss').map(r => r.id));
  const seen = new Set(), rows = [];
  let represented = 0;
  for (const n of notes) {
    if (!isNoteId(n.id) || seen.has(n.id) ||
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
    // An explicit meter judgement can already be in the agreement table
    // while the original episode lacks the measurement needed to debug it.
    // Retain those checks for the queue without changing coverage totals.
    const extra = covered && !reported;
    if (extra && !wanted.has(n.id)) continue;
    (extra ? queueOnly : rows).push({ id: n.id, covered, reported, ...evidence(n, index.get(n.episodeId), config) });
  }
  return { date, total: seen.size, represented, unscored: seen.size - represented, rows,
    ...(queueOnly.length && { queueOnly }) };
}
