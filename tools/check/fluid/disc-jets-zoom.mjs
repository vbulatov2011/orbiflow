import { section, errors, ok } from '../harness.mjs';
import { jetsAlone } from '../helpers/jets-alone.mjs';

section('Disc and Klein Jets zoom follows the mean of sharp frames in both directions', async () => {
  const err0 = errors.length;
  for (const id of ['laptop', 'pixel-10']) {
    // One frozen field per direction. The square stays inside the smallest
    // disc in the exposure, including for the off-centre pan with zoom.
    const views = [15, -15].flatMap(rate => [
      ['*642', 'disc', 'zoom', [rate], 1.29],
      // Compare the same ink in both projections. A 3333 Klein zoom-out
      // barely changes the central patch, even off axis.
      ['*642', 'klein', 'zoom', [rate], 1, [0.35, 0]],
    ]);
    if (id === 'laptop') views.push(['3333', 'disc', 'zoom', [15], 1, [0.3, 0], 0.025]);
    const rows = await jetsAlone(id, 'dark', 'movingAgainstSharp', views, { 'fluid.fastShutter': true });
    const pct = x => (100 * x).toFixed(2) + '%';
    const say = r => r.why ? `${r.name} ${r.why}` :
      `${r.name} ${r.steps.toFixed(2)} of ${r.rule.toFixed(2)} steps, light ${pct(r.light)}, error ${pct(r.off)}, sharp error ${pct(r.sharp)}`;
    // Keep the Riemann zoom thresholds. A stationary frame must also lose
    // to the shutter on patches where the absolute error alone is small.
    const good = r => !r.why && r.passes >= 2 && Math.abs(r.steps - r.rule) <= 0.05
      && Math.abs(r.light) < 0.075 && r.off < 0.5 * r.sharp && (r.off < 0.13 * r.sharp || r.off < 0.013);
    ok(rows.length === views.length && rows.every(good),
      `at ${id} size the Jets follow 72 sharp frames through a disc or Klein zoom`, rows.map(say).join(' | '));
  }
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 40);
