// Private, one day at a time. A report may have several named meters or
// none at all. The unit of coverage is the report, never the meter row.
import { barGrade, classifyReport, handleAlert, visibleReading } from './notes.mjs';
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
  // Keep the original instrument reading beside a missing comparison.
  // Neither a final grade during zoom nor a skip total can establish
  // what was visible at a particular scale or time.
  if (visit.frames > 0 && visit.jetsZoomChanged && n.symptoms?.includes('blurry') && barGrade(visit)) {
    checks.push({ label: 'Sharpness at the end of the recording',
      detail: `The bar read ${barGrade(visit)}. Zoom changed during this recording. No fixed-scale comparison.` });
  }
  if (visit.frames > 0 && n.symptoms?.includes('meter-overcount') && n.symptoms.includes('skips') &&
      Number.isSafeInteger(visit.skips) && visit.skips >= 0) {
    const { counted } = countedSkips(visit, config);
    checks.push({ label: 'Skip count for the whole recording',
      detail: `${counted} counted in ${visit.frames} frames. The number of visible skips is unknown.` });
  }
  const cpuPeak = loadGroup(visit.loadContext) === 'unknown' ? null : visit.loadContext.cpuPeak;
  return { episodeId: visit.id, episodeTs: visit.ts, cpuPeak, checks };
}

export function reportCoverage(date, notes, episodes, verdicts, config, queue = []) {
  // A second record with the same ID makes the reading ambiguous. A
  // nearby visit cannot repair this or supply a pressure reading.
  const index = new Map();
  for (const e of episodes) index.set(e.id, index.has(e.id) ? null : e);
  const wanted = new Set(queue.flatMap(f => f.noteIds ?? []));
  const queueOnly = [], meterRows = [];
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
    // A verdict can be unknown, or about just one symptom. Keep the
    // selected visit's checks regardless of ranking or agreement. Each
    // note appears in exactly one list, including on days with no queue.
    const list = !covered || reported ? rows : wanted.has(n.id) ? queueOnly : meterRows;
    const visit = index.get(n.episodeId);
    const receipt = evidence(n, visit, config);
    if (visit === null && n.episodeId != null) receipt.reason = 'Several recordings share the episode ID';
    list.push({ id: n.id, covered, reported, ...receipt });
  }
  return { date, total: seen.size, represented, unscored: seen.size - represented, rows,
    ...(queueOnly.length && { queueOnly }), ...(meterRows.length && { meterRows }) };
}
