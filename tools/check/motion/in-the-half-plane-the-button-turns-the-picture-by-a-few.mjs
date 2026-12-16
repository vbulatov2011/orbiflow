import { section, ok, waitFrames, open, rest } from '../harness.mjs';
import { CHART } from '../helpers/chart.mjs';
import { HY } from '../helpers/hy.mjs';
import { PLAY } from '../helpers/play.mjs';

// ---- his note of Sun 6 Dec 2026, 18:40, with 238 in the half-plane: "I pressed play and there's two things I don't
// like. First, it turned things ninety degrees before starting to play. And second, as soon as I turned things, it
// stopped. So the play should continue playing even if I interact with it".
// The second was mended at 18:30, ten minutes before he said it (the section before this one: a hand on the pattern
// stops nothing); what is checked of it here is his own case, two fingers that turn the half-plane's picture.
// The first. In the half-plane the slide is the chart's zoom only along a line that stands upright through the
// middle, so before the slide the line is brought there (the lead). The line taken was the shortest closed line
// nearest the middle, wherever it pointed: at 238 the lead turned the picture by 66 degrees, and of the book's 67
// hyperbolic groups, 48 by more than 15. The half-plane now takes the closed line whose lead costs the eye least
// (src/play-line.js), and the lead is told as the screen shows it: a pan and a zoom, and the turn that is left
// (src/play.js, leadUpright).
section('his note of Sun 6 Dec 2026, 18:40: in the half-plane the button turns the picture by a few degrees before the slide, not by sixty; it takes no line the picture cannot follow up a cusp; and two fingers that turn the picture do not stop it', async () => {
  const desk = { viewport: { width: 1100, height: 800 } }, phone = { viewport: { width: 448, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const deg = (a) => (a * 180) / Math.PI;
  /** The line the page would slide along as the picture stands, and the lead it needs (play.js). */
  const asked = async (pg) => {
    const r = await pg.evaluate(() => { const s = window.orbiflow.state(), l = window.orbiflow.goLine(); return { chart: s.chart, A: s.uhpAngle || 0, l }; });
    return { ...r, L: r.l && r.l.F ? PLAY.leadUpright(r.l.F, [Math.sin(r.A), Math.cos(r.A), 0]) : null };
  };
  /** Set the slide going for `until` at `speed`, and watch it frame by frame until it is over: what was last seen of it. */
  const slid = (pg, until, speed, limit = 30000) => pg.evaluate(([until, speed, limit]) => new Promise((res) => {
    const went = window.orbiflow.goOn(true, until, speed), t0 = performance.now();
    let last = null, lead = 0;
    const look = () => {
      const p = window.orbiflow.play();
      if (p) { last = p; if (p.lead) lead++; }
      if (!p || performance.now() - t0 > limit) { if (p) window.orbiflow.goOn(false); res({ went, ended: !p, lead, done: last ? last.done : -1, laps: last ? last.laps : -1, miss: last && last.lap ? last.lap.miss : null, len: last ? last.len : 0 }); return; }
      requestAnimationFrame(look);
    };
    look();
  }), [until, speed, limit]);
  const to = async (pg, sig) => { await pg.evaluate((h) => { location.hash = h; }, 'k=' + encodeURIComponent(sig) + '&print=chain&chart=uhp'); await pg.waitForTimeout(150); await rest(pg); };
  const told = (r) => (r.L ? `${deg(Math.abs(r.L.turn)).toFixed(1)}°, ${Math.abs(r.L.h).toFixed(2)} aside, ${r.l.len.toFixed(2)} long` : 'no line');

  // His original 238 camera starts a little off the line. Give it
  // explicitly now that the catalogue already opens on the line.
  const old238 = 'k=238&print=chain&chart=uhp&v=0_-1.2941086921_0.2661714445_1.2941086921';
  {
    const { ctx, page: U } = await open(desk, old238, true, true);
    await rest(U);
    const q = await asked(U), L = q.L, G = CHART.chartGeom('uhp', 1000, 800, q.A);
    ok(q.chart === 'uhp' && !!L && deg(Math.abs(L.turn)) < 5 && Math.abs(L.h) < 0.2 && L.ms > 0 && L.ms < 420,
      '238 in the half-plane: the line the button takes needs a turn of a few degrees to stand upright through the middle (the shortest closed line nearest the middle, which it took until that evening, needed 66)',
      L ? `(a turn of ${deg(Math.abs(L.turn)).toFixed(1)} degrees, its foot ${Math.abs(L.h).toFixed(3)} from the middle, a lead of ${Math.round(L.ms)} ms; the line is ${q.l.len.toFixed(3)} long)` : '(no line)');
    // (the button; watched from before the press: the picture before, the lead, the first frame of the slide)
    const watch = U.evaluate(() => new Promise((res) => {
      const fn = window.orbiflow, t0 = performance.now(), g0 = fn.gone();
      let lead = 0, t1 = null;
      const look = () => {
        const p = fn.play(), t = performance.now() - t0;
        if (t > 12000) { res({ g0, lead, a: null }); return; }
        if (p && p.lead) { lead++; if (t1 === null) t1 = t; }
        else if (p && p.kind === 'go' && p.done > 0) { res({ g0, lead, a: { gone: fn.gone(), F: p.F, done: p.done, led: p.led, len: p.len, ms: t1 === null ? 0 : t - t1 } }); return; }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }));
    await U.click('#go2');
    const w = await watch, a = w.a, F1 = a ? a.F : null;
    // (the picture's motion over the lead: all it has moved since before the press, less the little the slide has made)
    const D = a ? HY.mul(HY.inv(HY.mul(F1, HY.mul(HY.tx(a.done), HY.inv(F1)))), HY.mul(a.gone, HY.inv(w.g0))) : null, whole = L ? HY.mul(L.F1, HY.inv(L.F0)) : null;
    let off = D && whole ? 0 : NaN, seen = NaN;
    if (D && whole) for (const [x, y] of [[0, 0], [0.3, 0.2], [-0.5, 0.1], [0.2, -0.6]]) { const p = HY.fromDisc(x, y); off = Math.max(off, HY.dist(HY.apply(D, p), HY.apply(whole, p))); }
    // (the turn the screen showed: the upright through the middle, as the lead left it, was a line of the picture
    // before; how far that line leant then, at the place that came to the middle, read off the chart itself)
    if (D) { const Di = HY.inv(D), p0 = CHART.toUhp(G, HY.apply(Di, HY.pointOn(F1, -1e-4))), p1 = CHART.toUhp(G, HY.apply(Di, HY.pointOn(F1, 1e-4))), t = Math.abs(Math.atan2(p1[0] - p0[0], p1[1] - p0[1])); seen = t > Math.PI / 2 ? Math.PI - t : t; }
    ok(!!a && !!L && w.lead >= 4 && !!a.led && Math.abs(Math.abs(a.led.turn) - Math.abs(L.turn)) < 1e-9 && Math.abs(Math.abs(a.led.h) - Math.abs(L.h)) < 1e-9 && off < 1e-6 && deg(seen) < 5 && Math.abs(seen - Math.abs(L.turn)) < 1e-4,
      'the button makes that lead and no other: before the slide the picture moves by the motion that brings that line upright through the middle, and the place that comes to the middle is turned on the screen by those few degrees',
      `(the lead seen on ${w.lead} frames, ${a ? Math.round(a.ms) : '?'} ms; the page says a turn of ${a && a.led ? deg(Math.abs(a.led.turn)).toFixed(2) : '?'} degrees; the picture's motion is ${Number.isFinite(off) ? off.toExponential(1) : '?'} off that lead's; read off the chart, the place that came to the middle turned by ${Number.isFinite(seen) ? deg(seen).toFixed(2) : '?'} degrees)`);
    // (stopped, and set going again from where it stands: the same line, upright already)
    await U.click('#go2'); await rest(U);
    const again = await asked(U), len = a ? a.len : 0, two = await slid(U, 2.2 * len, 3);
    await rest(U);
    ok(!(await U.evaluate(() => !!window.orbiflow.play())) && !!again.L && again.L.ms === 0 && Math.abs(again.l.len - len) < 1e-9 && two.went && two.ended && two.lead === 0 && two.laps >= 2 && two.miss === 0 && Math.abs(two.done - 2.2 * len) < 0.08,
      'stopped and set going again, it goes on along the same line with no second lead; and after each length of that line the picture is the one it was (the page tells it again by the numbers it had, which it does only if they are the picture as it stands)',
      `(asked again: a lead of ${again.L ? Math.round(again.L.ms) : '?'} ms along a line ${again.l ? again.l.len.toFixed(3) : '?'} long, where it was ${len.toFixed(3)}; then ${two.done.toFixed(2)} of ${(2.2 * len).toFixed(2)} slid, told anew ${two.laps} times, a second lead on ${two.lead} frames)`);
    // ("as soon as I turned things, it stopped": on a computer a picture is turned by Shift and a slide of two
    // fingers on the trackpad, about the pointer)
    const mid = await U.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const read = () => U.evaluate(() => { const p = window.orbiflow.play(), b = document.getElementById('go2'); return { kind: p ? p.kind : '', done: p ? p.done : 0, led: p ? p.led : null, pressed: b ? b.getAttribute('aria-pressed') : '', gone: window.orbiflow.gone() }; });
    await U.click('#go2');
    const set = await U.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.lead && p.done > 0.05; }, null, { timeout: 10000 }).then(() => true, () => false);
    const t0 = await read();
    await U.mouse.move(mid[0] + 60, mid[1] - 40);
    await U.keyboard.down('Shift');
    for (let k = 0; k < 6; k++) { await U.mouse.wheel(0, 30); await U.waitForTimeout(40); }
    await U.keyboard.up('Shift');
    const t1 = await read();
    const anew = await U.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.resync && !p.lead && !!p.lap; }, null, { timeout: 10000 }).then(() => true, () => false);
    const t2 = await read();
    await U.waitForTimeout(500);
    const t3 = await read();
    const Tw = HY.mul(t1.gone, HY.inv(t0.gone)), wheeled = Math.atan2(Tw[3], Tw[0]);
    ok(set && t0.kind === 'go' && t1.kind === 'go' && t1.pressed === 'true' && Math.abs(wheeled) > 0.3 && t1.done > t0.done && anew && t2.kind === 'go' && t3.kind === 'go' && t3.done > t2.done && t2.done > t1.done && t3.pressed === 'true' && !!t2.led && deg(Math.abs(t2.led.turn)) < 12 && Math.abs(t2.led.h) < 0.6
      // (and that lead is one made after the hand: there is one, and it is not the lead told before the turn)
      && t2.led.ms > 0 && !!t0.led && (Math.abs(t2.led.turn - t0.led.turn) > 1e-6 || Math.abs(t2.led.h - t0.led.h) > 1e-6),
      'the same on a computer, with the slide going: Shift and two fingers on the trackpad turn the picture and the slide goes on, through the turn and after it; the line it then takes again needs a few degrees only, by a lead made then',
      `(the picture turned by ${deg(Math.abs(wheeled)).toFixed(0)} degrees; the slide had gone ${t0.done.toFixed(3)} before, ${t1.done.toFixed(3)} at the turn's end, ${t2.done.toFixed(3)} once it had taken a line anew, ${t3.done.toFixed(3)} half a second on; the lead after: ${t2.led ? deg(Math.abs(t2.led.turn)).toFixed(1) : '?'} degrees, ${t2.led ? Math.abs(t2.led.h).toFixed(3) : '?'} aside, ${t2.led ? Math.round(t2.led.ms) : '?'} ms; the one told before the turn: ${t0.led ? deg(Math.abs(t0.led.turn)).toFixed(1) : '?'} degrees, ${t0.led ? Math.abs(t0.led.h).toFixed(3) : '?'} aside)`);
    await U.click('#go2'); await rest(U);
    await ctx.close();
  }

  // ---- surfaces with cusps. The half-plane opens with a cusp for its top, and the closed lines that stand upright
  // there are the ones that climb that cusp. The page lets the middle of the picture go 2 deep into a cusp and no
  // further: a slide along a line that climbs higher stops there. The first cut of this rule took the uprightest
  // line whatever it climbed, and its probe found the slide stopping 2.5 along on 23∞, 2∞∞, 25∞ and 26∞.
  {
    const { ctx, page: C } = await open(desk, 'k=23i&print=chain&chart=uhp', true, true);
    const rows = [];
    for (const sig of ['23i', '2ii', '25i', '26i', '24i', 'iii']) {
      await to(C, sig);
      const q = await asked(C), run = q.l && q.l.len > 0 ? await slid(C, 1.05 * q.l.len, 3) : null;
      await rest(C);
      rows.push({ sig, q, run });
    }
    ok(rows.every((r) => r.q.chart === 'uhp' && r.q.L && deg(Math.abs(r.q.L.turn)) < 16 && Math.abs(r.q.L.h) < 0.45 && r.q.l.len <= 12),
      'surfaces with cusps in the half-plane (23∞, 2∞∞, 25∞, 26∞, 24∞, ∞∞∞), where the closed lines that stand upright are the ones that climb the cusp at the top: the line taken still needs a turn of less than 16 degrees',
      `(${rows.map((r) => `${r.sig} ${told(r.q)}`).join('; ')})`);
    ok(rows.every((r) => r.run && r.run.went && r.run.ended && Math.abs(r.run.done - 1.05 * r.q.l.len) < 0.08 && r.run.laps >= 1 && r.run.miss === 0),
      'and the slide follows each of those lines for a whole length and more without stopping: none climbs a cusp further than the middle of the picture may go; at the length\'s end the picture is told anew',
      `(${rows.map((r) => `${r.sig} ${r.run ? r.run.done.toFixed(2) : '?'} of ${r.q.l ? (1.05 * r.q.l.len).toFixed(2) : '?'}, told anew ${r.run ? r.run.laps : '?'}`).join('; ')})`);
    await ctx.close();
  }

  // ---- and a round of the book's other surfaces, as each opens
  {
    const { ctx, page: B } = await open(desk, 'k=237&print=chain&chart=uhp', true, true);
    const rows = [];
    for (const sig of ['237', '245', '2223', '3333', 'o33', 'oo', '22222', '*3*', '4*3', '222i', 'iiii', 'o2']) { await to(B, sig); rows.push({ sig, q: await asked(B) }); }
    ok(rows.every((r) => r.q.chart === 'uhp' && r.q.L && deg(Math.abs(r.q.L.turn)) < 12 && Math.abs(r.q.L.h) < 0.5),
      'twelve more of the book\'s surfaces in the half-plane, as each opens: the lead turns the picture by less than 12 degrees, and its line stands less than half a unit from the middle',
      `(${rows.map((r) => `${r.sig} ${told(r.q)}`).join('; ')})`);
    await ctx.close();
  }

  // ---- the lead on its way. ooooooo is the one surface of the book whose line stands far aside as it opens (1.9
  // from the middle), and there the two ways of telling a lead part. Told as the screen shows it, a pan and a zoom
  // and the turn that is left, the line comes upright steadily: it leans less at each frame. Told as a slide
  // sideways across the plane and a turn at the same time, as it was until that evening, the same lead swings the
  // line 7.8 degrees past upright on its way and brings it back (the two end alike, so nothing else here tells them
  // apart: a wrong version that told it the old way went through this section until this was added).
  {
    const { ctx, page: O } = await open(desk, 'k=ooooooo&print=chain&chart=uhp&v=11_-1.5707963268_1.0896514383_1.5707963268', true, true);
    await rest(O);
    const q = await asked(O), L = q.L, G = CHART.chartGeom('uhp', 1000, 800, q.A);
    const watch = O.evaluate(() => new Promise((res) => {
      const fn = window.orbiflow, t0 = performance.now(), g0 = fn.gone(), mid = [];
      const look = () => {
        const p = fn.play(), t = performance.now() - t0;
        if (t > 15000) { res({ g0, mid, a: null }); return; }
        if (p && p.lead) mid.push(fn.gone());
        else if (p && p.kind === 'go' && p.done > 0) { res({ g0, mid, a: { gone: fn.gone(), F: p.F, done: p.done } }); return; }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }));
    await O.click('#go2');
    const w = await watch, a = w.a;
    await O.evaluate(() => window.orbiflow.goOn(false)); await rest(O);
    let ser = [];
    if (a && L) {
      const F1 = a.F, D = HY.mul(HY.inv(HY.mul(F1, HY.mul(HY.tx(a.done), HY.inv(F1)))), HY.mul(a.gone, HY.inv(w.g0))), Di = HY.inv(D);
      // (how far the line that ends upright through the middle leans on the screen, once the picture has moved by Dj:
      // read off the chart, from two points of the line a hair apart at the place that comes to the middle)
      const leanOf = (Dj) => { const M = HY.mul(Dj, Di), p0 = CHART.toUhp(G, HY.apply(M, HY.pointOn(F1, -1e-4))), p1 = CHART.toUhp(G, HY.apply(M, HY.pointOn(F1, 1e-4))); let t = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]); if (t > Math.PI / 2) t -= Math.PI; if (t <= -Math.PI / 2) t += Math.PI; return t; };
      const leans = [leanOf([1, 0, 0, 0, 1, 0, 0, 0, 1]), ...w.mid.map((g) => leanOf(HY.mul(g, HY.inv(w.g0)))), leanOf(D)], sgn = leans[0] < 0 ? -1 : 1;
      ser = leans.map((t) => sgn * deg(t));
    }
    let least = Infinity, most = -Infinity, back = 0;
    ser.forEach((x, i) => { least = Math.min(least, x); most = Math.max(most, x); if (i) back = Math.max(back, x - ser[i - 1]); });
    ok(q.chart === 'uhp' && !!L && Math.abs(L.h) > 1 && ser.length >= 12 && Math.abs(ser[0] - deg(Math.abs(L.turn))) < 0.05 && most < ser[0] + 0.05 && least > -0.05 && back < 0.05 && Math.abs(ser[ser.length - 1]) < 0.01,
      'ooooooo in the half-plane, whose line stands far from the middle: on its way the lead brings the line upright steadily, leaning less at each frame and never the other way (told as a slide sideways and a turn, the same lead swung the line 8 degrees past upright and back)',
      L && ser.length ? `(the line's foot is ${Math.abs(L.h).toFixed(2)} from the middle; over ${ser.length - 2} frames of the lead the line leans ${ser[0].toFixed(2)} degrees before, ${least.toFixed(2)} at the least, ${most.toFixed(2)} at the most, and at the most ${back.toFixed(3)} more than the frame before; ${Math.abs(ser[ser.length - 1]).toFixed(4)} at the end)` : '(no line, or no lead seen)');
    await ctx.close();
  }

  // ---- a phone: two fingers turn the picture under the slide
  {
    const { ctx, page: P } = await open(phone, old238, true, true);
    await rest(P);
    const mid = await P.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const read = () => P.evaluate(() => { const p = window.orbiflow.play(), b = document.getElementById('go2'); return { kind: p ? p.kind : '', done: p ? p.done : 0, lead: p ? p.lead : false, resync: p ? p.resync : false, led: p ? p.led : null, pressed: b ? b.getAttribute('aria-pressed') : '', gone: window.orbiflow.gone() }; });
    await P.tap('#go2');
    const going = await P.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.lead && p.done > 0.05; }, null, { timeout: 10000 }).then(() => true, () => false);
    const a = await read();
    const cdp = await P.context().newCDPSession(P), R = 70, turn = 0.9;
    const at = (t) => ({ x: Math.round(mid[0] + R * Math.cos(t)), y: Math.round(mid[1] - R * Math.sin(t)) }), both = (t) => [{ ...at(t), id: 1 }, { ...at(t + Math.PI), id: 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [both(0)[0]] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: both(0) }); await waitFrames(P, 2);
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: both((turn * i) / 10) }); await waitFrames(P, 2); }
    await P.waitForTimeout(200);
    const b = await read();                                                // (the fingers are down, and have turned the picture)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [both(turn)[0]] }); await waitFrames(P, 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    // (the fingers have let go; once the picture is at rest under the slide, the slide takes a line anew, from the
    // picture as it stands, and leads it upright)
    const relocked = await P.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.resync && !p.lead && !!p.lap; }, null, { timeout: 10000 }).then(() => true, () => false);
    const c = await read();
    await P.waitForTimeout(600);
    const d = await read();
    const T = HY.mul(b.gone, HY.inv(a.gone)), turned = Math.atan2(T[3], T[0]);
    ok(going && a.kind === 'go' && a.pressed === 'true' && b.kind === 'go' && b.pressed === 'true' && b.done > a.done + 0.02 && Math.abs(turned) > 0.5 && c.kind === 'go' && d.kind === 'go' && d.done > c.done && c.done > b.done && d.pressed === 'true',
      'a phone, 238 in the half-plane, the slide going: two fingers turn the picture and it goes on ("as soon as I turned things, it stopped"): under the fingers the button is still pressed and the slide has gone on, and after they lift it goes on still',
      `(the slide had gone ${a.done.toFixed(3)} when the fingers came down, ${b.done.toFixed(3)} with them down and the picture turned by ${deg(Math.abs(turned)).toFixed(0)} degrees, ${c.done.toFixed(3)} once it had taken a line anew, ${d.done.toFixed(3)} 0.6 s on)`);
    ok(relocked && !!c.led && deg(Math.abs(c.led.turn)) < 12 && Math.abs(c.led.h) < 0.6
      // (a lead made after the fingers: there is one, and it is not the lead the first press made)
      && c.led.ms > 0 && !!a.led && (Math.abs(c.led.turn - a.led.turn) > 1e-6 || Math.abs(c.led.h - a.led.h) > 1e-6),
      'and the line it then takes, from the picture as the fingers left it, again needs a turn of a few degrees only, by a lead made then: the picture is not swung back',
      `(after the fingers: a lead of ${c.led ? deg(Math.abs(c.led.turn)).toFixed(1) : '?'} degrees, its line ${c.led ? Math.abs(c.led.h).toFixed(3) : '?'} from the middle, ${c.led ? Math.round(c.led.ms) : '?'} ms; the first press's: ${a.led ? deg(Math.abs(a.led.turn)).toFixed(1) : '?'} degrees, ${a.led ? Math.abs(a.led.h).toFixed(3) : '?'})`);
    await P.tap('#go2'); await rest(P);
    ok(!(await P.evaluate(() => !!window.orbiflow.play())) && (await P.evaluate(() => document.getElementById('go2').getAttribute('aria-pressed'))) === 'false', 'and its own button stops it');
    await ctx.close();
  }
}, 13);
