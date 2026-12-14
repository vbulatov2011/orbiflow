import { section, ok, open, rest } from '../harness.mjs';
import { HY } from '../helpers/hy.mjs';
import { inertialHelpers } from '../helpers/inertial-helpers.mjs';

section('inertial scrolling: rounds and return', async () => {
  const HIS = 'k=3333&p=01a.a23&c=2.63392_0_0&v=1_-1.5590779669_1.0163410078_1.0628051956';
  const W = (await open({ viewport: { width: 1440, height: 900 } }, HIS, true)).page;
  await rest(W); await W.waitForTimeout(600);
  const { play, sameHome, circle, aside } = await inertialHelpers(W);
  await aside();
  const before = await W.evaluate(() => { window.orbiflow.shot(); return window.orbiflow.scene().cones.filter((q) => !q.port && q.p[2] < Math.cosh(2.4)).map((q) => [q.f, q.p[0], q.p[1], q.p[2]]); });
  const e = await play(circle(120, 3, 66));
  const after = await W.evaluate(() => { window.orbiflow.shot(); return window.orbiflow.scene().cones.filter((q) => !q.port && q.p[2] < Math.cosh(9)).map((q) => [q.f, q.p[0], q.p[1], q.p[2]]); });
  const offE = Math.max(...before.map((p) => Math.min(...after.filter((q) => q[0] === p[0]).map((q) => HY.dist(q.slice(1), p.slice(1))))));
  ok(before.length >= 6 && offE < 1e-4 && e.all > 20, 'far from where the page opened, three rounds of the fingers bring the picture back to where it was, not turned', `(${before.length} cone points within ${offE.toExponential(1)} of where they were; on the way it turned ${e.all.toFixed(0)} degrees, as the rule has it)`);
  { const strokes = [];
    for (let q = 0; q < 8; q++) { strokes.push(...circle(120, 0.25, 66, (q * Math.PI) / 2)); if (q === 0) strokes.splice(3, 0, { probe: true }); strokes.push({ wait: 300 }); }
    const f = await play(strokes), same = sameHome(f.homes[0], f.homes[f.homes.length - 1]);
    ok(f.homes.length === 2 && same.seen >= 4 && same.worst < 1e-4, 'two rounds of the fingers in eight strokes, lifted between them: the picture keeps the bearings it set out with', `(${same.seen} cone points of the home picture within ${same.worst.toExponential(1)}; turned ${f.turn.toFixed(2)} degrees in all${f.lost ? ', ' + f.lost + ' frames not followed' : ''})`);
  }
  { const there = []; for (let i = 0; i < 50; i++) there.push({ w: [6, 2] });
    await W.waitForTimeout(1400);
    const b4 = await W.evaluate(() => { window.orbiflow.shot(); return window.orbiflow.scene().cones.filter((q) => !q.port && q.p[2] < Math.cosh(2.4)).map((q) => [q.f, q.p[0], q.p[1], q.p[2]]); });
    await play(there.concat(there.map((mv) => ({ w: [-mv.w[0], -mv.w[1]] }))));
    const aft = await W.evaluate(() => { window.orbiflow.shot(); return window.orbiflow.scene().cones.filter((q) => !q.port && q.p[2] < Math.cosh(9)).map((q) => [q.f, q.p[0], q.p[1], q.p[2]]); });
    const off = Math.max(...b4.map((p) => Math.min(...aft.filter((q) => q[0] === p[0]).map((q) => HY.dist(q.slice(1), p.slice(1))))));
    ok(b4.length >= 6 && off < 1e-4, 'two fingers 300 px out and the same way back, in one go: the picture is back where it was', `(${off.toExponential(1)} off)`);
  }
  await W.context().close();
}, 17);
