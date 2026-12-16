// Shared with the collector. A response to an input in an earlier
// episode is timing evidence only. It is never a new gesture or trace.
const valid = n => Number.isFinite(n) && n >= 0 && n <= 600000;
const labels = { 'wheel-pan': 'Pattern wheel pan', 'wheel-zoom': 'Pattern wheel zoom', play: 'Play' };

export function readCameraResponse(raw) {
  const d = raw?.diagnostics;
  const row = Object.hasOwn(d ?? {}, 'cameraResponse') ? d.cameraResponse : raw?.cameraResponse;
  if (!row || Array.isArray(row)) return null;
  const { kind, actualMs, ms } = row;
  if (typeof kind !== 'string' || !Object.hasOwn(labels, kind) || !valid(actualMs)) return null;
  return { kind, actualMs, ...(kind !== 'play' && valid(ms) && ms <= actualMs && { ms }) };
}

export function describeCameraResponse(response, episode) {
  const { kind, actualMs, ms } = response;
  const dispatch = ms !== undefined
    ? ' (' + ms + ' ms to dispatch, ' + Number((actualMs - ms).toFixed(2)) + ' ms after dispatch)'
    : kind === 'play' ? '' : ' (dispatch wait unknown)';
  return labels[kind] + ' started in an earlier episode · ' + actualMs + ' ms to the first changed camera submission' +
    dispatch + '. CPU pressure applies only to this episode' +
    (['pattern', 'both'].includes(episode?.visiblePanes) ? '' : '. Pattern visibility unconfirmed') + '. Display time unknown';
}

// A new Play can start here too. Keep its own peak separate from the
// earlier response. Only Play-on measures a camera start.
export function playEvidence(raw) {
  let peak;
  if (Array.isArray(raw.trace)) {
    for (const step of raw.trace) {
      if (step?.op === 'play' && step.to === 'on' && !step.cancelled && valid(step.actualMs))
        peak = Math.max(peak ?? 0, step.actualMs);
    }
  } else if (valid(raw.playSubmitMs)) peak = raw.playSubmitMs;
  return peak === undefined ? {} : { playSubmitMs: peak };
}

// Submission and display are different events. This reading covers a
// Play start in this recording, independently of any earlier response.
export function describePlayStart(e) {
  const { playSubmitMs } = playEvidence(e);
  if (playSubmitMs == null) return '';
  return playSubmitMs + ' ms from Play to the first changed camera submission' +
    (['pattern', 'both'].includes(e.visiblePanes) ? '' : '. Pattern visibility unconfirmed') + '. Display time unknown';
}
