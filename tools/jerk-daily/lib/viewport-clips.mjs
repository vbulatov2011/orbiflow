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
        event.leftPx, event.topPx, event.rightPx, event.bottomPx].join('/');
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
