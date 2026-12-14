import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, baseFor, open, rest } from '../harness.mjs';
import { CHART } from '../helpers/chart.mjs';

section('his note of Fri 11 Dec 2026, 16:40, from the iPad: the half-plane has no strip under its rim ("there is a black strip at the bottom ... so that I don\'t have this strip")', async () => {
  const err0 = errors.length;
  const wide = pickDevices('ipad-chrome,ipad-safari'), phones = pickDevices('pixel-10,pixel-9');
  // ---- 16:40: how much of the picture, from its foot up, has nothing drawn in it (the page reads its picture
  // back on white; under the rim the half-plane draws nothing). With the chain, whose lines run down to the rim.
  const bare = (pg) => pg.evaluate(() => {
    const sh = window.orbiflow.shot(), d = sh.data, w = sh.w, h = d.length / 4 / w, r = document.getElementById('c2').getBoundingClientRect();
    let rows = 0;
    for (let y = h - 1; y >= 0; y--) {
      let white = true;
      for (let x = 0; x < w; x += 2) { const i = 4 * (y * w + x); if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) { white = false; break; } }
      if (!white) break;
      rows++;
    }
    return (rows * r.height) / h;
  });
  {
    const rows = [], said = [];
    // (the list: his surface, a surface with a cusp, one with a funnel, a handle; at his wide screens and a phone)
    for (const device of [...wide, phones[0]]) {
      const { ctx: xc, page: P } = await open({ ...contextOf(device), colorScheme: 'dark' }, 'k=3333&chart=uhp&print=chain&marks=0', true, true);
      for (const sig of ['3333', '23i', '23f', 'o2']) {
        await P.goto(baseFor() + '#k=' + sig + '&chart=uhp&print=chain&marks=0'); await P.reload();
        await P.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.state().chart === 'uhp', null, { timeout: 30000 }).catch(() => null);
        await rest(P); await P.waitForTimeout(700);
        const q = await P.evaluate(() => { const s = window.orbiflow.state(), r = document.getElementById('c2').getBoundingClientRect(); return { zoom: s.zoom, angle: s.uhpAngle, W: r.width, H: r.height }; });
        const G = CHART.chartGeom('uhp', q.W, q.H, q.angle, q.zoom), b = await bare(P);
        said.push(`${device.id} ${sig} ${b.toFixed(1)}`);
        if (!(Math.abs(G.y0 - q.H) < 1e-6 && b <= 3)) rows.push(`${device.id}, ${sig}: the rim stands ${(q.H - G.y0).toFixed(1)} px above the foot of a picture ${q.H.toFixed(0)} px high, and its lowest ${b.toFixed(1)} px have nothing drawn in them`);
      }
      await xc.close();
    }
    ok(rows.length === 0 && said.length === 12, 'the half-plane\'s rim stands at the very foot of the picture: no strip under it (it was 10 to 14 px), on 3333 where he spoke, with a cusp, with a funnel and with a handle, at the iPad\'s two sizes and on a phone',
      rows.length ? rows.join('; ') : `(px of the picture's foot with nothing drawn: ${said.join('; ')})`);
  }
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 6);
