// Each retained run covers one or more skips. Its longest counted gap
// can be shorter than the time between draws after an idle callback.
// Do not join unrelated maxima or infer the cause from the duration.
const positive = (x, limit) => Number.isSafeInteger(x) && x > 0 && x <= limit;
const ms = x => Number.isFinite(x) && x >= 0 && x <= 60000;
const positiveMs = x => ms(x) && x > 0;
const offset = t => Number.isSafeInteger(t) && t >= 0 && t <= 86400000;

function detail(t, gap) {
  if (!positiveMs(t?.drawGapMs) || t.drawGapMs < gap || !positiveMs(t.beatMs) || !positive(t.every, 120)) return;
  const out = { drawGapMs: t.drawGapMs, beatMs: t.beatMs, every: t.every };
  if (offset(t.tRelMs)) out.tRelMs = t.tRelMs;
  if (ms(t.prevWorkMs)) out.prevWorkMs = t.prevWorkMs;
  if (ms(t.startLagMs)) out.startLagMs = t.startLagMs;
  if (t.callback === 'none' && t.betweenMs == null) out.callback = 'none';
  if (['paced', 'still', 'undrawn'].includes(t.callback) && positiveMs(t.betweenMs) && t.betweenMs < t.drawGapMs) {
    out.callback = t.callback;
    out.betweenMs = t.betweenMs;
  }
  return out;
}

function peakOf(r) {
  if (!positiveMs(r?.clockMs)) return;
  const timing = detail(r.clockTiming, r.clockMs);
  const peak = { clockMs: r.clockMs };
  if (positive(r.n, 10000)) peak.n = r.n;
  if (offset(r.tRelMs)) peak.tRelMs = r.tRelMs;
  if (timing) peak.clockTiming = timing;
  return peak;
}

export function frameClockOf(e) {
  if (!positive(e.skips, Number.MAX_SAFE_INTEGER)) return;
  let runs = 0, timed = 0, skips = 0, peak;
  if (Array.isArray(e.skipEvents)) {
    for (const r of e.skipEvents.slice(0, 32)) {
      const p = peakOf(r);
      if (!p || (!p.clockTiming && r.primaryCause !== 'clock') || (r.n != null && !p.n)) continue;
      runs++;
      if (p.clockTiming) timed++;
      // Without a recorded weight the number of skips is unknown.
      skips += p.n ?? NaN;
      if (!peak || p.clockMs > peak.clockMs ||
          (p.clockMs === peak.clockMs && p.clockTiming && !peak.clockTiming)) peak = p;
    }
  } else if (e.frameClock) {
    ({ runs, timed, skips } = e.frameClock);
    peak = peakOf(e.frameClock.peak);
  }
  if (!peak || !positive(runs, Math.min(32, e.skips)) || !Number.isInteger(timed) || timed < 0 || timed > runs ||
      (peak.clockTiming ? !timed : timed === runs)) return;
  if (Number.isFinite(skips) && (!positive(skips, e.skips) || skips < runs)) return;
  if ((peak.n ?? 1) + runs - 1 > (Number.isFinite(skips) ? skips : e.skips)) return;
  return { runs, timed, ...(Number.isFinite(skips) && { skips }), peak };
}

export function describeClock(c) {
  const { runs, skips, timed, peak: p } = c;
  const t = p.clockTiming;
  const parts = [runs + (runs === 1 ? ' retained run' : ' retained runs') +
    (skips ? ' covering ' + skips + (skips === 1 ? ' counted skip' : ' counted skips') : ''),
    'longest counted gap ' + p.clockMs + ' ms' + (t?.tRelMs != null ? ' ending at +' + t.tRelMs + ' ms' : '')];
  if (timed !== runs) parts.push(timed + '/' + runs + ' with draw timing');
  if (t) {
    parts.push(t.drawGapMs + ' ms between draws, target ' + t.beatMs + ' ms every ' + t.every +
      (t.every === 1 ? ' refresh' : ' refreshes'));
    const callbacks = { paced: 'deliberately paced', still: 'idle', undrawn: 'undrawn, reason unknown' };
    parts.push(t.callback === 'none' ? 'no callback observed between draws' : t.callback
      ? 'last callback ' + t.betweenMs + ' ms after previous draw (' + callbacks[t.callback] + ')' : 'callback unknown');
    if (t.prevWorkMs != null) parts.push('previous work ' + t.prevWorkMs + ' ms');
    if (t.startLagMs != null) parts.push('estimated start lag ' + t.startLagMs + ' ms');
  }
  return parts.join(' · ') + '. Screen timing and cause unknown';
}

export function lateStarts(e) {
  const n = e.webkitBegunLate ?? e.diagnostics?.webkitBegunLate;
  return positive(n, 1000000) ? n + (n === 1 ? ' late WebKit start' : ' late WebKit starts') +
    '. May overlap counted skips. Display time unknown' : '';
}

export function onsetTiming(e) {
  const n = e.onsetSkips ?? e.diagnostics?.onsetSkips;
  const ms = e.onsetWorstMs ?? e.diagnostics?.onsetWorstMs;
  if (!positive(n, 1000000)) return '';
  const gap = Number.isFinite(ms) && ms > 0 && ms <= 60000 ? ', longest ' + ms + ' ms' : '';
  return n + (n === 1 ? ' late start' : ' late starts') + gap + '. May overlap counted skips. Display time unknown';
}
