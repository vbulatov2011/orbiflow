import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';

section('his note of Sat 12 Dec 2026, 19:50, in Unfold on the laptop ("the slider should support the two-fingered left and right ... I shouldn\'t need to click the button"): two fingers on a trackpad slide every slider of the page, with no press first', async () => {
  const err0 = errors.length, desk = contextOf(pickDevices('laptop')[0]);
  const middle = (pg, sel) => pg.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, sel);
  const wheel = async (pg, dx, dy, n) => { for (let i = 0; i < n; i++) { await pg.mouse.wheel(dx, dy); await pg.waitForTimeout(12); } await waitFrames(pg, 2); };
  const trackOf = (pg, sel) => pg.evaluate((sel) => { const e = document.querySelector(sel), t = parseFloat(getComputedStyle(e).getPropertyValue('--thumb')) || 0; return e.getBoundingClientRect().width - t; }, sel);
  const val = (pg, id) => pg.evaluate((id) => { const e = document.getElementById(id); return { v: Number(e.value), lo: Number(e.min), hi: Number(e.max), step: Number(e.step) || 0 }; }, id);
  const bad = [], said = [];
  // [what, the address, what opens it, the slider, where the fingers are, the box that is its way]
  const list = [
    ['Unfold (his view)', 'k=*532&print=clocks&marks=0&tab=surface&unf=0.5', null, 'unf-range', '#unf-scrub', '#unf-scrub'],
    ['Unfold, over a key of its strip', 'k=442&tab=surface&unf=0.5', null, 'unf-range', '#unf-next', '#unf-scrub'],
    ['Unfold, a hyperbolic surface', 'k=*2223&tab=surface&unf=0.5', null, 'unf-range', '#unf-scrub', '#unf-scrub'],
    ['Zip it up', 'k=x&tab=surface&zip=0.5', null, 'zip-range', '#zip-scrub', '#zip-scrub'],
    ['the viscosity', 'k=3333&print=jets', '#print-pick', 'visc-range', '#visc-range', '#visc-range'],
    ['Play\'s pace', 'k=442&print=chain', 'pace', 'path-rate', '#path-rate', '#path-rate'],
  ];
  for (const [what, hash, opens, id, over, way] of list) {
    const { ctx, page: P } = await openBare(desk, hash);
    await rest(P);
    if (opens === 'pace') await P.click('#go2', { button: 'right' }); else if (opens) await P.click(opens);
    if (id === 'unf-range') await P.waitForFunction(() => { const u = window.orbiflow.unfold.state(); return u.open && u.drawn && !u.playing; }, null, { timeout: 60000 }).catch(() => null);
    if (id === 'zip-range') await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }, null, { timeout: 60000 }).catch(() => null);
    await waitFrames(P, 4);
    const at = await middle(P, over), px = await trackOf(P, way), a = await val(P, id);
    await P.evaluate(() => { window.__way = 0; window.addEventListener('wheel', (e) => { window.__way -= e.deltaX; }, { capture: true }); });
    const went = () => P.evaluate(() => { const w = window.__way; window.__way = 0; return w; });
    await P.mouse.move(at.x, at.y); await waitFrames(P, 2);
    // (with macOS's own way of scrolling, fingers going right send a negative deltaX, and the knob goes right with them.
    //  How far they went is what the events say: headless Chrome halves it where a css pixel is two of the screen's)
    await wheel(P, -8, 0, 6); await P.waitForTimeout(260);
    const b = await val(P, id), r = await went();
    await wheel(P, 8, 0, 12); await P.waitForTimeout(260);
    const c = await val(P, id), l = await went();
    await wheel(P, 0, 20, 6); await P.waitForTimeout(260);
    const d = await val(P, id), all = a.hi - a.lo, should = (from, way) => Math.max(a.lo, Math.min(a.hi, from + (way * all) / px));
    const near = (v, w) => Math.abs(v - w) <= a.step / 2 + 0.004 * all;
    const line = `${what}: ${a.v.toFixed(2)}, ${b.v.toFixed(2)}, ${c.v.toFixed(2)}`;
    said.push(line);
    if (!(r > 20 && l < -40 && near(b.v, should(a.v, r)) && b.v > a.v && near(c.v, should(b.v, l)) && c.v < a.v && Math.abs(d.v - c.v) < 1e-9)) bad.push(`${line}, for ${should(a.v, r).toFixed(3)} and ${should(b.v, l).toFixed(3)} (${r} px right and ${-l} px left on a way of ${Math.round(px)}); up and down ${d.v.toFixed(2)}`);
    await ctx.close();
  }
  ok(bad.length === 0 && said.length === list.length, 'two fingers going right over Unfold\'s rail (and over the keys beside it), Zip it up\'s, the viscosity and Play\'s pace take the knob as far as they go, going left back, and up and down not at all; the cut cards\' Length and Twist had it', bad.length ? bad.join('; ') : `(${said.join('; ')})`);

  // ---- they take over what plays, as a hand on the rail does: an unfolding on its way stops under them
  {
    const { ctx, page: P } = await openBare(desk, 'k=*532&print=clocks&marks=0&tab=surface');
    await rest(P);
    await P.click('#unf-open');
    await P.waitForFunction(() => { const u = window.orbiflow.unfold.state(); return u.open && u.playing && Number(document.getElementById('unf-range').value) > 0.05; }, null, { timeout: 60000 }).catch(() => null);
    const at = await middle(P, '#unf-scrub'); await P.mouse.move(at.x, at.y);
    const a = await P.evaluate(() => window.orbiflow.unfold.state().playing);
    await wheel(P, -3, 0, 5); await P.waitForTimeout(260);
    const b = await val(P, 'unf-range'); await P.waitForTimeout(700);
    const c = await val(P, 'unf-range'), s = await P.evaluate(() => window.orbiflow.unfold.state().playing);
    ok(a && !s && Math.abs(c.v - b.v) < 1e-9, 'an unfolding that plays is taken over where it is by two fingers on its strip, and stays there', `(playing ${a}, then ${s}; at ${b.v.toFixed(3)}, 0.7 s on ${c.v.toFixed(3)})`);
    await ctx.close();
  }
  ok(errors.length === err0, 'no error on the page through it', errors.slice(err0, err0 + 3).join(' | '));
}, 8);
