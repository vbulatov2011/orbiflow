const lengthPx = value => Number.isSafeInteger(value) && value > 0;
const cssSize = (w, h) => lengthPx(w) && lengthPx(h) ? w + '×' + h : null;
const hasViewport = c => c && (Object.hasOwn(c, 'viewportW') || Object.hasOwn(c, 'viewportH'));

// A viewport fault can survive in either of the two independently
// bounded event lists. Match the same sample across lists before
// dropping the timestamp. Keep repeated observations in the same list.
export function viewportClips(raw) {
  const clips = [];
  function add(event) {
    const clip = {};
    if (['pattern', 'surface'].includes(event?.pane)) clip.pane = event.pane;
    if (['left', 'right', 'top', 'bottom'].includes(event?.edge)) clip.edge = event.edge;
    if (['canvas', 'stage', 'viewport'].includes(event?.source)) clip.source = event.source;
    if (['overflow', 'gap'].includes(event?.direction)) clip.direction = event.direction;
    for (const key of ['topPx', 'bottomPx', 'leftPx', 'rightPx']) {
      if (Number.isFinite(event?.[key])) clip[key] = event[key];
    }
    if (Number.isFinite(event?.offsetPx) && event.offsetPx >= 0) clip.offsetPx = event.offsetPx;
    // A partial or malformed sample must not fall back to the episode
    // size on the next read. Older recordings carried no size at all.
    if (hasViewport(event)) {
      const valid = lengthPx(event.viewportW) && lengthPx(event.viewportH);
      clip.viewportW = valid ? event.viewportW : null;
      clip.viewportH = valid ? event.viewportH : null;
    }
    if (lengthPx(event?.paneW) && lengthPx(event?.paneH)) {
      clip.paneW = event.paneW;
      clip.paneH = event.paneH;
    }
    if (clip.pane || clip.edge || clip.offsetPx != null) clips.push(clip);
  }
  // The compact endpoint and saved days carry the already merged list.
  // The endpoint also includes anomalies, which must not be counted twice.
  if (Array.isArray(raw.viewportClips) && raw.viewportClips.length && !raw.popEvents?.length) {
    raw.viewportClips.slice(0, 56).forEach(add);
    return clips;
  }
  const reported = new Map();
  for (const list of [raw.popEvents, raw.anomalies]) if (Array.isArray(list)) {
    for (const event of list) {
      if (event?.kind !== 'viewport-clip') continue;
      const key = [event.pane, event.source, event.edge, event.direction, event.offsetPx, event.tRelMs,
        event.leftPx, event.topPx, event.rightPx, event.bottomPx, event.viewportW, event.viewportH,
        event.paneW, event.paneH].join('/');
      const count = reported.get(key) ?? 0;
      if (list === raw.popEvents) reported.set(key, count + 1);
      else if (count) {
        reported.set(key, count - 1);
        continue;
      }
      add(event);
      if (clips.length === 56) return clips; // 32 pop events plus 24 anomalies
    }
  }
  return clips;
}

export function clipDetails(clips) {
  const details = new Set();
  for (const c of clips ?? []) {
    const fields = [
      ['surface', 'pattern'].includes(c.pane) && c.pane,
      ['left', 'right', 'top', 'bottom'].includes(c.edge) && c.edge,
      ['overflow', 'gap'].includes(c.direction) && c.direction,
      Number.isFinite(c.offsetPx) && c.offsetPx >= 0 && c.offsetPx + ' CSS px',
    ].filter(Boolean);
    if (fields.length) details.add(fields.join(' '));
  }
  return [...details].join(' · ');
}

// vp describes the recording, typically its first measurement. A clip
// carries the actual CSS box when it fired, possibly after a resize.
function viewportSize(e, clip) {
  if (hasViewport(clip)) return cssSize(clip.viewportW, clip.viewportH);
  const vp = typeof e?.vp === 'string' && /^(\d+)[x×](\d+)$/.exec(e.vp);
  return vp ? cssSize(Number(vp[1]), Number(vp[2])) : null;
}

function originalSize(e, matches) {
  const clips = e?.viewportClips?.filter(c => matches(c, e));
  if (!clips?.length) return viewportSize(e);
  const size = viewportSize(e, clips[0]);
  return clips.every(c => viewportSize(e, c) === size) ? size : null;
}

// Keep an observation at a different size separate, even if it is the
// only low-pressure visit. An original recording stands on its own.
export function viewportReading(original, e, matches, fits, other = false) {
  const clips = e.viewportClips?.filter(c => matches(c, e));
  if (!clips?.length && !(fits > 0)) return;
  const wanted = originalSize(original, matches);
  const hostChanged = e.host !== original?.host;
  const frameChanged = !!e.framed !== !!original?.framed;
  for (const clip of clips?.length ? clips : [null]) {
    const size = viewportSize(e, clip);
    const separate = e !== original && (!size || size !== wanted || hostChanged || frameChanged);
    if (separate !== other) continue;
    const parts = [clip ? 'clipping reported for this pane' : 'successful CSS fit checks at sampled instants · ' + fits];
    if (clip) {
      const detail = clipDetails([clip]);
      if (detail) parts.push(detail);
    }
    parts.push(size ? (clip?.viewportW ? 'at warning ' : 'episode viewport ') + size + ' CSS px' : 'viewport size unknown');
    const pane = cssSize(clip?.paneW, clip?.paneH);
    if (pane) parts.push('pane ' + pane + ' CSS px');
    if (separate) {
      parts.push(wanted ? 'original ' + wanted + ' CSS px' : 'original size unconfirmed');
      if (hostChanged || frameChanged) parts.push('host or embedding differs');
    }
    return { detail: parts.join(' · '), signal: !!clip };
  }
}
