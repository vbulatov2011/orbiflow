import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, openBare, rest } from '../harness.mjs';

// ---- the ghost meter at rest (found by tools/draw-sweep.mjs, Sun 13 Dec 2026) ----
// The meter measures a sphere's travel, Peirce's pan, a flat pattern's Riemann view and the log-polar pan between
// two views it remembers. A view set while nothing moved (an address opened in the open tab, another surface) was
// not taken, and the next Play's first picture was charged the whole of it: one ghost frame for a picture that
// had none. test/meter-rest.test.js has the list of views; here is the page, under three prints. The picture is
// looked at for a moment before Play, as it is by him: for half a second after an address is applied the meter
// counts nothing, and a Play pressed within it hid the step that the meter had measured all the same.
section('a view that is set while nothing moves is no travel to the ghost meter: an address opened in the open tab, then Play, counts no ghost frame', async () => {
  const err0 = errors.length, out = [];
  for (const print of ['clocks', 'chain', 'draw']) {
    const hash = `k=532&chart=stereo&print=${print}&marks=0`;
    const { ctx, page: P } = await openBare(contextOf(pickDevices('laptop')[0]), hash);
    await rest(P);
    const play = async () => {
      await P.evaluate(() => { window.orbiflow.fidelity.reset(); window.orbiflow.goOn(true); });
      await P.waitForFunction(() => window.orbiflow.play()?.kind === 'go', null, { timeout: 10000 });
      await P.waitForTimeout(900);
      const g = await P.evaluate(() => { const g = window.orbiflow.fidelity.get().ghost; return { frames: g.ghostFrames, max: g.maxScore, moving: g.movingFrames }; });
      await P.evaluate(() => window.orbiflow.goOn(false));
      await rest(P);
      return g;
    };
    const first = await play();
    const turned = await P.evaluate(() => new URLSearchParams(window.orbiflow.state().address).get('v'));
    // (the address the page opened with, in the tab that is open: the view goes back to where it began, and nothing moves)
    await P.evaluate((hash) => { location.hash = hash + '&again=1'; }, hash);
    await P.waitForFunction((turned) => new URLSearchParams(window.orbiflow.state().address).get('v') !== turned, turned, { timeout: 10000 }).catch(() => null);
    await rest(P);
    await P.waitForTimeout(900);
    const back = await P.evaluate(() => new URLSearchParams(window.orbiflow.state().address).get('v'));
    const second = await play();
    out.push({ print, well: first.frames === 0 && first.moving > 20 && back !== turned && second.frames === 0 && second.moving > 20 && second.max < 0.5, say: `${print}: ${first.frames} of ${first.moving} moving frames a ghost, then, the view set back ${back !== turned}, ${second.frames} of ${second.moving} (the worst ${second.max.toFixed(2)})` });
    await ctx.close();
  }
  ok(out.every((o) => o.well), 'the sphere of 532 in its stereographic chart, under the Clocks, Voronoi and Draw: Play, the opening address opened again, a look of a second, Play: neither Play counts a ghost frame, and the second one\'s worst picture is far from one', out.map((o) => o.say).join('; '));
  ok(errors.length === err0, 'and nothing is logged', errors.slice(err0, err0 + 3).join(' | '));
}, 12);
