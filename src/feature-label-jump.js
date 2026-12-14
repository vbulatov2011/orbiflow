// Cut shows one pill per feature. In projected charts the winning copy can
// change every draw. Compare the *painted* displacement with the nearest
// eligible continuation, in CSS pixels, while the painter visits those sites.
// No second projection pass, buffer readback or layout reads.
export function createFeatureLabelTracker() {
  const names = [];
  let frame = 0, taken = 0, kind, chart, width, height;

  function reset() { names.length = 0; }

  function begin(k, c, w, h) {
    if (kind !== k || chart !== c || width !== w || height !== h) reset();
    kind = k; chart = c; width = w; height = h;
    frame++;
  }

  function visible(x, y) { return x >= 0 && x < width && y >= 0 && y < height; }

  function candidate(f, x, y) {
    const last = names[f];
    if (!last || last.frame !== frame - 1 || !visible(x, y)) return;
    const dx = x - last.x, dy = y - last.y;
    last.near2 = Math.min(last.near2, dx * dx + dy * dy);
  }

  function place(f, text, x, y) {
    if (!visible(x, y)) return;
    const last = names[f] || (names[f] = {});
    const consecutive = last.frame === frame - 1 && last.text === text;
    last.dist = consecutive ? Math.hypot(x - last.x, y - last.y) : 0;
    last.near = consecutive ? Math.sqrt(last.near2) : Infinity;
    last.frame = frame; last.text = text; last.x = x; last.y = y;
    last.near2 = Infinity;
  }

  function take(stepPx) {
    if (taken === frame) return null;
    taken = frame;
    if (!Number.isFinite(stepPx) || stepPx <= 0) return null;
    let worst = null, copies = 0, total = 0, thresh = 0;
    for (const site of names) {
      if (!site || site.frame !== frame) continue;
      // A whole pill height, and at least three times both camera motion
      // and local travel. An isolated site cannot trip this even near a
      // projection singularity: its own motion is also the nearest travel.
      const limit = Math.max(18, 3 * stepPx, 3 * site.near);
      if (site.dist <= limit) continue;
      copies++;
      total += site.near;
      if (!worst || site.dist > worst.dist) { worst = site; thresh = limit; }
    }
    if (!worst) return null;
    return {
      kind: 'feature-label-jump', source: 'cut', pane: 'pattern', channel: 'label',
      x: worst.x, y: worst.y, px: worst.dist, score: worst.dist, thresh,
      copies, meanStepPx: total / copies, stepPx,
    };
  }

  return { begin, candidate, place, take, reset };
}
