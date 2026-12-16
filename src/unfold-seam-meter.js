import { checkOutlines } from './unfold-outline-check.js';
import { readSeamSites } from './unfold-probe.js';
import { readUnfoldSeams } from './unfold-seams.js';

// Inspect actual submissions after the draw. Stay off the renderer's
// clock: no extra draws, no reads during camera exposure or playback.
// Always inspect arrival at a stop, even just after another check.
export function createUnfoldSeamMeter({ inspect = checkOutlines, probe = readSeamSites } = {}) {
  let best, cancel, checks, lastAt, lastPhase, last, wasStill, epoch = 0;
  function reset() {
    epoch++;
    cancel?.();
    cancel = best = null;
    wasStill = false;
    checks = lastPhase = 0;
    last = lastAt = -Infinity;
  }
  reset();
  function frame(info) {
    const { phase, at, now, gl, width, height, still } = info;
    const stop = at === 1000 || phase === 2;
    const settled = still && !wasStill;
    wasStill = still;
    if (!Number.isFinite(now) || (!settled && phase === lastPhase && (!stop || at === lastAt) && now - last < 400)) return;
    last = now; lastAt = at; lastPhase = phase;
    const outline = inspect(info);
    if (!outline) return;
    const { expected, missing, faint, sites } = outline;
    const value = readUnfoldSeams({ v: 1, phase, at, checks: checks + 1, expected, missing, faint, sampled: 0, weak: 0 });
    if (!value) return;
    checks++;
    const gaps = m => m.missing + m.faint;
    // Keep all counts on a single frame. An unsampled frame cannot
    // erase contrast evidence on a frame with the same number of gaps.
    function select() {
      if (!best || gaps(value) > gaps(best) ||
          (gaps(value) === gaps(best) && (value.sampled || !best.sampled))) best = value;
    }
    select();
    if (!still || !sites?.length || gaps(value) < gaps(best)) return;
    cancel?.();
    const token = epoch;
    cancel = probe(gl, width, height, sites, result => {
      if (token !== epoch) return;
      value.sampled = result.sampled;
      value.weak = result.weak;
      select();
    });
  }
  return { frame, reset, snapshot: () => best && readUnfoldSeams({ ...best, checks }) };
}
