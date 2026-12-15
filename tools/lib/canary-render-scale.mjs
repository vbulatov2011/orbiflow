// Run in a warmed, continuously drawing Jets or Fluid pattern. Measure the
// actual WebGL backing store independently of the meter and the local log.
export async function renderScaleProbe(changed) {
  const o = window.orbiflow, screen = window.__screen;
  if (!screen || o?.skipLog.getEndpoint() !== '') {
    throw new Error('The scale probe requires a controlled screen with telemetry transport off');
  }
  const canvas = document.querySelector('#stage2 canvas.fluid-gl');
  if (!canvas || !o.fluid().active) throw new Error('No active fluid painter');
  const key = 'fluid.drsScale', original = o.knobs.defs()[key];
  const advance = async ms => {
    const seen = await screen.go({ P: 1000 / 60, ms });
    if (seen.errs.length) throw new Error(seen.errs[0]);
    return seen.pictures;
  };
  const read = () => {
    const { width, height } = canvas;
    const { canvasW, canvasH, drsScale, pops } = o.fidelity.get();
    const { frames, stepCount } = o.fluid();
    return { width, height, area: width * height, canvasW, canvasH, drsScale, frames, stepCount, pops };
  };
  try {
    o.knobs.force({ [key]: 1 });
    await advance(100);
    const marker = o.skipLog.flush('marker'), before = read();
    o.knobs.force({ [key]: changed ? 0.5 : 1 });
    const draws = await advance(250), after = read();
    o.skipLog.flush('marker');
    // An early burst may already have closed the episode with the transition.
    const history = o.skipLog.list(), index = history.lastIndexOf(marker);
    if (index < 0) throw new Error('Missing scale probe marker');
    const episodes = history.slice(index + 1);
    const events = episodes.flatMap(e => (e.tierEvents || []).filter(x => x.kind === 'render-res')
      .map(({ kind, detail, canvasPx, drsScale }) => ({ kind, detail, canvasPx, drsScale })));
    return { before, after, draws, pops: after.pops - before.pops, reported: {
      episodes: episodes.length, events, frames: episodes.reduce((n, e) => n + e.frames, 0),
      pops: episodes.reduce((n, e) => n + e.pops, 0),
      popKinds: episodes.flatMap(e => (e.popEvents || []).map(x => x.kind)),
    } };
  } finally {
    o.knobs.force({ [key]: original.isForced ? original.forced : null });
  }
}

export function judgeScale(row, changed) {
  const { before, after, draws, pops, reported } = row;
  const problems = [], target = changed ? 0.5 : 1;
  if (!(draws > 0 && after.frames > before.frames && after.stepCount > before.stepCount)) problems.push('missing fluid motion');
  if (reported.frames !== draws) problems.push('frame count');
  // Each dimension rounds independently from the CSS extent and device scale.
  const matches = side => Math.abs(after[side] - target * before[side]) <= (changed ? 0.5 : 0);
  if (!(before.area > 0 && after.area > 0 && matches('width') && matches('height'))) problems.push('render dimensions');
  const measured = (s, scale) => s.drsScale === scale && s.canvasW === s.width && s.canvasH === s.height;
  if (!measured(before, 1) || !measured(after, target)) problems.push('measured render scale');
  const events = reported.events;
  if (events.length !== (changed ? 1 : 0)) problems.push('render-res count');
  if (changed && events.length === 1) {
    const px = s => s.width + 'x' + s.height;
    const e = events[0];
    if (e.detail !== px(before) + '->' + px(after) || e.canvasPx !== px(after) || e.drsScale !== target) {
      problems.push('render-res detail');
    }
  }
  // A smaller backing store can look continuous. The separate pixel-grid
  // probe supplies a known visible pop and a matched negative control.
  if (!Number.isSafeInteger(pops) || pops < 0 || reported.pops !== pops) problems.push('pop report');
  if (!changed && pops > 0) problems.push('unexpected control pop');
  return problems;
}
