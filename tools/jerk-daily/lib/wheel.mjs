// Shared by the Worker, note reader and daily archive. Each trace has at
// most 128 steps. Bound summaries by pane and route, never by device IDs,
// coordinates, paths or unverified pointer labels.
const validMs = x => Number.isFinite(x) && x >= 0 && x <= 600000;
const count = (x, max) => Number.isInteger(x) && x >= 1 && x <= max;
const routeKey = (target, route) => ['pattern', 'surface'].includes(target) &&
  ['pan', 'zoom'].includes(route) ? target + '/' + route : null;

function start(s, batch) {
  if (!validMs(s.actualMs)) return;
  const value = { batch, actualMs: s.actualMs };
  if (validMs(s.ms) && s.ms <= s.actualMs) value.ms = s.ms;
  return value;
}

function gap(s, batch, dt) {
  if (!(validMs(s.maxGapMs) && s.maxGapMs > 0)) return;
  const value = { batch, maxGapMs: s.maxGapMs };
  if (!Number.isInteger(s.gapAtMs) || !validMs(s.gapAtMs) || s.gapAtMs > dt) return value;
  value.gapAtMs = s.gapAtMs;
  // These are the two clocks for the *same* interval. A negative wait
  // at the earlier event would be impossible. Allow three roundings.
  if (validMs(s.gapEventMs) && validMs(s.gapDispatchMs) &&
      s.gapEventMs + s.gapDispatchMs + 0.2 >= s.maxGapMs) {
    value.gapEventMs = s.gapEventMs;
    value.gapDispatchMs = s.gapDispatchMs;
  }
  return value;
}

function draw(s, batch) {
  const first = s.firstEventDrawMs === undefined ? s.firstFrameMs : s.firstEventDrawMs;
  if (!validMs(first)) return;
  const value = { batch, firstEventDrawMs: first };
  if (validMs(s.firstDrawLastEventMs) && s.firstDrawLastEventMs <= first)
    value.firstDrawLastEventMs = s.firstDrawLastEventMs;
  for (const k of ['inputToHandoffMs', 'inputToShownMs'])
    if (validMs(s[k]) && s[k] >= first) value[k] = s[k];
  return value;
}

const last = (s, batch) => validMs(s.lastEventDrawMs) ? { batch, lastEventDrawMs: s.lastEventDrawMs } : undefined;

// A fast first draw can still be handed off or presented much later.
// Keep each clock paired with that batch's draw. Never add their maxima.
const metrics = {
  start: [start, 'actualMs'], dispatch: [start, 'ms'], gap: [gap, 'maxGapMs'], later: [gap, 'gapDispatchMs'],
  draw: [draw, 'firstEventDrawMs'], handoff: [draw, 'inputToHandoffMs'], shown: [draw, 'inputToShownMs'],
  last: [last, 'lastEventDrawMs'],
};

function add(row, step, compact) {
  for (const [key, [read, field]] of Object.entries(metrics)) {
    const s = compact ? step[key] : step;
    if (!s || (compact && !count(s.batch, row.batches))) continue;
    if (read === gap && (compact ? row.events <= row.batches : step.events < 2)) continue;
    if (row.target !== 'pattern' && read === start) continue;
    const v = read(s, compact ? s.batch : row.batches, compact ? 600000 : validMs(s.dt) ? s.dt : -1);
    if (v?.[field] == null || (key === 'dispatch' && !v.ms)) continue;
    const prior = row[key];
    if (!prior || v[field] > prior[field] || (key === 'gap' && v[field] === prior[field] &&
        prior.gapEventMs == null && v.gapEventMs != null)) row[key] = v;
  }
}

export function wheelEvidence(e) {
  const groups = new Map();
  if (Array.isArray(e.trace)) {
    for (const s of e.trace.slice(0, 128)) {
      if (!s || s.cancelled || !['wheel', 'zoom'].includes(s.op) || !count(s.events, 100000)) continue;
      // A wheel can route to zoom. A touch pinch has a different op.
      const target = s.target ?? 'pattern', route = s.routed ?? (s.op === 'zoom' ? 'zoom' : null);
      const key = routeKey(target, route);
      if (!key || (s.op === 'zoom' && route !== 'zoom')) continue;
      const row = groups.get(key) ?? { target, route, batches: 0, events: 0 };
      row.batches++;
      row.events += s.events;
      add(row, s, false);
      groups.set(key, row);
    }
  } else if (Array.isArray(e.wheelTiming) && e.wheelTiming.length <= 4) {
    let batches = 0;
    for (const s of e.wheelTiming) {
      const key = routeKey(s?.target, s?.route);
      if (!key || groups.has(key) || !count(s.batches, 128) || !count(s.events, s.batches * 100000) ||
          s.events < s.batches) return {};
      batches += s.batches;
      if (batches > 128) return {};
      const row = { target: s.target, route: s.route, batches: s.batches, events: s.events };
      add(row, s, true);
      groups.set(key, row);
    }
  }
  const wheelTiming = [...groups.values()].filter(r => r.start || r.draw || r.gap || r.last);
  for (const row of wheelTiming) {
    if (!row.start || row.dispatch?.batch === row.start.batch || row.dispatch?.actualMs > row.start.actualMs ||
        row.dispatch?.ms <= row.start.ms) delete row.dispatch;
    if (!row.gap || row.later?.batch === row.gap.batch || row.later?.maxGapMs > row.gap.maxGapMs ||
        row.later?.gapDispatchMs <= row.gap.gapDispatchMs) delete row.later;
    for (const key of ['handoff', 'shown']) {
      const peak = row[key], field = metrics[key][1];
      if (!peak) continue;
      // The longest draw already carries its own later clocks. A compact
      // row can supply an extra peak only from another, no slower draw.
      if (!row.draw || peak.batch === row.draw.batch || peak.firstEventDrawMs > row.draw.firstEventDrawMs ||
          peak[field] <= row.draw[field]) delete row[key];
      else row[key] = { batch: peak.batch, firstEventDrawMs: peak.firstEventDrawMs, [field]: peak[field] };
    }
    if (row.handoff && row.shown && row.handoff.batch === row.shown.batch &&
        row.handoff.firstEventDrawMs !== row.shown.firstEventDrawMs) {
      // Conflicting descriptions of a single batch cannot be paired.
      delete row.handoff;
      delete row.shown;
    }
  }
  // Emit a stable field order even if the first batch had no camera
  // response and later batches supplied measurements. Archive reruns
  // and compact answers should serialize identically.
  return wheelTiming.length ? { wheelTiming: wheelTiming.map(({ target, route, batches, events, ...peaks }) => {
    const out = { target, route, batches, events };
    for (const key of Object.keys(metrics)) if (peaks[key]) out[key] = peaks[key];
    return out;
  }) } : {};
}

export function wheelLabel(r) {
  return (r.target === 'surface' ? 'Surface' : 'Pattern') + ' wheel ' + r.route;
}

export function wheelWait(r) {
  // Callback spacing alone can reflect ordinary pauses in the input.
  return Math.max(0, r.start?.ms || 0, r.dispatch?.ms || 0, r.gap?.gapDispatchMs || 0,
    r.later?.gapDispatchMs || 0, r.start?.actualMs || 0, r.draw?.firstEventDrawMs || 0, r.last?.lastEventDrawMs || 0,
    r.draw?.inputToHandoffMs || 0, r.draw?.inputToShownMs || 0,
    r.handoff?.inputToHandoffMs || 0, r.shown?.inputToShownMs || 0);
}

export function describeWheel(r) {
  const { start: s, dispatch: w, gap: g, later, draw: d, handoff, shown, last: l } = r;
  const parts = [r.batches + (r.batches === 1 ? ' batch' : ' batches') + ' · ' +
    r.events + (r.events === 1 ? ' event' : ' events')];
  const at = x => r.batches > 1 ? ' (batch ' + x.batch + ')' : '';
  if (s) {
    const wait = s.ms > 0 ? ' from first nonzero input, ' + s.ms + ' ms to dispatch and ' +
      Number((s.actualMs - s.ms).toFixed(2)) + ' ms after dispatch'
      : s.ms === 0 ? ', recorded dispatch wait 0 ms, older timing origins uncertain' : ', timing origin unknown';
    parts.push('longest camera submission ' + s.actualMs + ' ms' + wait + at(s));
  }
  if (w) parts.push('longest initial dispatch wait ' + w.ms + ' ms, submission ' + w.actualMs + ' ms' + at(w));
  if (d) parts.push('first handler to draw up to ' + d.firstEventDrawMs + ' ms' + at(d) +
    (d.firstDrawLastEventMs != null ? ', latest handler before that draw ' + d.firstDrawLastEventMs + ' ms earlier' : '') +
    (d.inputToHandoffMs != null ? ', handoff ' + d.inputToHandoffMs + ' ms' : '') +
    (d.inputToShownMs != null ? ', browser presentation timestamp ' + d.inputToShownMs + ' ms' : ''));
  const pairedDraw = x => ', first handler to draw ' + x.firstEventDrawMs + ' ms' + at(x);
  const shared = handoff && shown && handoff.batch === shown.batch;
  const shownWait = shown && 'longest wait for a browser presentation timestamp ' + shown.inputToShownMs + ' ms';
  if (handoff) parts.push('longest wait for handoff ' + handoff.inputToHandoffMs + ' ms' +
    (shared ? ', ' + shownWait : '') + pairedDraw(handoff));
  if (shown && !shared) parts.push(shownWait + pairedDraw(shown));
  if (l) parts.push('last handler to draw up to ' + l.lastEventDrawMs + ' ms' + at(l));
  if (g) parts.push('longest callback gap ' + g.maxGapMs + ' ms' + at(g) +
    (g.gapAtMs != null ? ', ending ' + g.gapAtMs + ' ms into the batch' : '') +
    (g.gapEventMs != null ? ', browser events ' + g.gapEventMs + ' ms apart, later dispatch wait ' +
      g.gapDispatchMs + ' ms' : ', event spacing and later dispatch wait unknown'));
  if (later) parts.push('another callback gap ' + later.maxGapMs + ' ms' + at(later) +
    ', browser events ' + later.gapEventMs + ' ms apart, later dispatch wait ' + later.gapDispatchMs + ' ms');
  return parts.join(' · ') + '. Screen timing and cause unconfirmed';
}
