import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseKeep, penThrowFrom, flingVelocity, gestureReleaseVelocity, GEST_R, createTwinTracker, twinWindow, twinReleaseVelocities, TWIN_LIFT, TWIN_SLIDES, TWIN_MIX, stampOf, REST_SLACK, REST_RAMP, SLOW_SLACK, STEP_MAX, PEN_LIFT, PEN_SPAN } from '../src/release.js';

// His note of Sun 6 Dec 2026, 13:03, of a drag let go on 22∞: "When I drag and release, there is a little jerk, so
// it basically stops and then starts going again. So this jerk is kind of noticeable, so I need to get rid of it".
// A picture let go ran on at the hand's mean speed over its last 90 ms whenever the hand had made its last move less
// than 70 ms before. A hand that slows to a stop and lets go, and one that stands a few frames and lets go, were
// both sent on by that. These are the rules of the share of that speed a run keeps now.

/** A hand's trail: places `hz` times a second over `ms` ms, its speed (px a ms) given for the time before the last (ms, <= 0). */
function hand(speedAt, { hz = 60, ms = 120, whole = false, late = () => 0 } = {}) {
  const step = 1000 / hz, n = Math.round(ms / step), out = [];
  let x = 0;
  for (let i = 0; i <= n; i++) {
    const t = (i - n) * step;
    if (i) x += speedAt(t - step / 2) * step;
    out.push({ x: whole ? Math.round(0.6 * x) : 0.6 * x, y: whole ? Math.round(-0.8 * x) : -0.8 * x, s: 5000 + t + (i < n ? late(i) : 0) });
  }
  return out;
}
/** The oldest place within 90 ms of the last, as `fling` takes it. */
const from90 = (tr) => { const e = tr[tr.length - 1]; let f = tr.length - 1; for (let i = tr.length - 2; i >= 0 && e.s - tr[i].s <= 90; i--) f = i; return f === tr.length - 1 ? tr.length - 2 : f; };
const keepOf = (tr, rest = 0) => releaseKeep(tr, from90(tr), 5000 + rest);
const rnd = (seed) => { let r = seed; return () => { r = (r * 16807) % 2147483647; return r / 2147483647 - 0.5; }; };

test('a hand that lets go as it moves at one speed keeps all of it, at 60 and at 120 places a second, in whole pixels too', () => {
  for (const hz of [60, 120]) for (const v of [0.1, 0.5, 2]) for (const whole of [false, true]) {
    const k = keepOf(hand(() => v, { hz, whole }), 0);
    assert.equal(k.keep, 1, `${hz} Hz, ${v} px a ms${whole ? ', whole px' : ''}: ${JSON.stringify(k)}`);
  }
});

test('its last move is up to one step of its samples old when it lets go: nothing is lost for that', () => {
  for (const hz of [60, 120]) {
    const step = 1000 / hz;
    for (const rest of [0, 0.5 * step, step, REST_SLACK * step - 0.01]) assert.equal(keepOf(hand(() => 0.5, { hz }), rest).keep, 1, `${hz} Hz, ${rest.toFixed(1)} ms`);
  }
});

test('a hand that stood before it let go: the share falls evenly with how long, to none', () => {
  for (const hz of [60, 120]) {
    const step = 1000 / hz, full = REST_SLACK * step, tr = hand(() => 0.5, { hz });
    let was = 1;
    for (let rest = full; rest <= full + REST_RAMP + 20; rest += 2.5) {
      const k = keepOf(tr, rest), want = Math.max(0, 1 - (rest - full) / REST_RAMP);
      assert.ok(Math.abs(k.keep - want) < 1e-9, `${hz} Hz, stood ${rest.toFixed(1)} ms: ${k.keep} against ${want}`);
      assert.ok(k.keep <= was + 1e-12, 'never more for standing longer');
      was = k.keep;
    }
    assert.ok(keepOf(tr, full + REST_RAMP).keep < 1e-9, 'none from there on');
    assert.equal(keepOf(tr, full + REST_RAMP + 0.01).keep, 0);
    assert.equal(keepOf(tr, 400).keep, 0);
    // (at 60 places a second: three frames of standing, 50 ms, leave under a tenth; the rule before sent it on whole up to 70 ms)
    if (hz === 60) assert.ok(keepOf(tr, 50).keep < 0.1 && keepOf(tr, 33.4).keep < 0.6 && keepOf(tr, 33.4).keep > 0.5);
  }
});

test('a hand that slows evenly to a stop and lets go keeps next to nothing, though its mean speed is half of what it came in at', () => {
  for (const hz of [60, 120]) for (const whole of [false, true]) {
    const tr = hand((u) => 0.8 * (-u / 120), { hz, whole }), k = keepOf(tr, 0);
    const f = from90(tr), e = tr[tr.length - 1], mean = Math.hypot(e.x - tr[f].x, e.y - tr[f].y) / (e.s - tr[f].s);
    assert.ok(mean > 0.25, `the mean speed is ${mean.toFixed(2)} px a ms: the rule before ran on at that`);
    assert.ok(k.keep < 0.13 && k.keep * mean < 0.04, `${hz} Hz${whole ? ', whole px' : ''}: keeps ${k.keep.toFixed(3)}`);
  }
});

test('a hand that slows down keeps its speed at the end, not its mean; a little slowing is none', () => {
  for (const hz of [60, 120]) {
    // from 0.7 to 0.4 px a ms over the 90 ms: the mean is 0.55, the end 0.4
    const half = keepOf(hand((u) => 0.4 + 0.4 * (-u / 120), { hz }), 0);
    assert.ok(Math.abs(half.slope - 0.4 / 0.55) < 0.03, `the speed at the end as a share of the mean: ${half.slope.toFixed(3)}`);
    assert.ok(Math.abs(half.keep - Math.min(1, half.slope / SLOW_SLACK)) < 1e-12 && half.keep < 0.9 && half.keep > 0.8);
    assert.equal(keepOf(hand((u) => 0.5 * (0.9 + 0.1 * (-u / 120)), { hz }), 0).keep, 1, 'a tenth slower at the end: all of it');
    // (a hand that slowed down and then stood: the one share of the other)
    const both = keepOf(hand((u) => 0.4 + 0.4 * (-u / 120), { hz }), (REST_SLACK * 1000) / hz + REST_RAMP / 2);
    assert.ok(Math.abs(both.keep - 0.5 * half.keep) < 1e-9 && both.keep < 0.46, `slowed to ${half.keep.toFixed(3)} and stood to a half: ${both.keep.toFixed(3)}`);
  }
});

test('a hand that speeds up keeps its mean speed and no more, as before', () => {
  for (const hz of [60, 120]) {
    const k = keepOf(hand((u) => 0.8 - 0.4 * (-u / 120), { hz }), 0);
    assert.ok(k.slope > 1.15, `it was faster at the end: ${k.slope.toFixed(2)}`);
    assert.equal(k.keep, 1);
  }
});

test('a hand that turned back at the end keeps nothing', () => {
  const tr = hand((u) => (u > -40 ? -0.3 : 0.5), { hz: 120 });
  const k = keepOf(tr, 0);
  assert.ok(k.slope < 0 && k.keep === 0, JSON.stringify(k));
});

test('times that are a little off (a sixth of a step either way) cost a steady hand next to nothing', () => {
  for (const hz of [60, 120]) {
    let least = 1;
    for (let i = 1; i <= 400; i++) { const r = rnd(i * 7919); least = Math.min(least, keepOf(hand(() => 0.5, { hz, whole: true, late: () => (r() * 1000) / hz / 3 }), 4).keep); }
    assert.ok(least > 0.93, `${hz} Hz: the least kept of 400 hands is ${least.toFixed(3)}`);
  }
});

test('C4: 240 Hz Apple Pencil stepFloor=12 preserves flick inertia across lift latency while default stays strict', () => {
  const tr = hand(() => 0.8, { hz: 240, ms: 90 });
  const restMs = 28;
  const up = 5000 + restMs;
  const f = from90(tr);
  const def = releaseKeep(tr, f, up);
  const pen = releaseKeep(tr, f, up, { stepFloor: 12 });
  assert.ok(def.keep < 0.35, `default 240 Hz slack drops sharply after ${restMs} ms (got ${def.keep})`);
  assert.ok(pen.keep > 0.5, `stepFloor:12 keeps strong flick inertia at ${restMs} ms lift (got ${pen.keep})`);
});

// The rule above came with a second one in the figure's own code: a pencil that releaseKeep leaves all but nothing
// runs on at its speed over its last 35 ms. It had no bound on how long the pencil had stood, so a pencil held still
// for half a second and lifted threw the figure. Found Wed 9 Dec 2026 (the page's check of a pencil that rests before
// it lets go had failed since the rule came); the rule is penThrowFrom now, with the bound.
test('a pencil whose lift is heard of late runs on at its speed over its last 35 ms; one that stood a tenth of a second does not', () => {
  const tr = hand(() => 0.8, { hz: 240, ms: 90 }), f = from90(tr), n = tr.length, step = 1000 / 240;
  for (const late of [0, 28, 60, PEN_LIFT - 1]) {
    const w = penThrowFrom(tr, f, 5000 + late, 0.08);
    assert.ok(w >= 0 && w < n - 1, `heard of ${late} ms late: a throw (from ${w})`);
    const span = tr[n - 1].s - tr[w].s;
    assert.ok(span <= PEN_SPAN + 1e-9 && span > PEN_SPAN - step - 1e-9, `its speed is taken over ${span.toFixed(1)} ms`);
    // (releaseKeep alone had kept little or none of the later ones: that is what the rule is for)
    if (late >= 60) assert.equal(releaseKeep(tr, f, 5000 + late, { stepFloor: 12 }).keep, 0);
  }
  for (const stood of [PEN_LIFT, 150, 450, 5000]) assert.equal(penThrowFrom(tr, f, 5000 + stood, 0.08), -1, `stood ${stood} ms: no throw`);
  // (a time of letting go that is no number: it let go as it made its last move)
  assert.ok(penThrowFrom(tr, f, NaN, 0.08) >= 0);
  assert.equal(PEN_LIFT, 100);
  assert.equal(PEN_SPAN, 35);
});

test('a pencil that had all but stopped at its last places, or had turned back, is no throw of that kind', () => {
  // (slower over its last 35 ms than the least a run is)
  const slow = hand((u) => (u > -40 ? 0.05 : 0.8), { hz: 240, ms: 90 });
  assert.equal(penThrowFrom(slow, from90(slow), 5000 + 28, 0.08), -1);
  assert.ok(penThrowFrom(slow, from90(slow), 5000 + 28, 0.04) >= 0, 'against a lower least it is one');
  // (back over its last 30 ms: against the way of its stroke, though fast enough)
  const back = hand((u) => (u > -30 ? -0.3 : 0.8), { hz: 240, ms: 90 }), nb = back.length;
  const wb = nb - 1 - 8, far = Math.hypot(back[nb - 1].x - back[wb].x, back[nb - 1].y - back[wb].y) / (back[nb - 1].s - back[wb].s);
  assert.ok(far > 0.08, `it went ${far.toFixed(2)} px a ms over its last 35 ms`);
  assert.equal(penThrowFrom(back, from90(back), 5000 + 28, 0.08), -1);
  // (too few places, or none to take a speed over)
  assert.equal(penThrowFrom([], 0, 5), -1);
  assert.equal(penThrowFrom(null, 0, 5), -1);
  assert.equal(penThrowFrom([{ x: 0, y: 0, s: 1 }], 0, 5), -1);
  const two = [{ x: 0, y: 0, s: 1000 }, { x: 30, y: 0, s: 1002 }];
  assert.equal(penThrowFrom(two, 0, 1010, 0.08), -1, 'two places 2 ms apart: no speed to take');
  assert.equal(penThrowFrom(two, 1, 1010, 0.08), -1);
  // (places 40 ms apart, as where frames are long: the one before the last; and places told by `t`)
  const apart = [{ x: 0, y: 0, s: 1000 }, { x: 30, y: 0, s: 1040 }, { x: 60, y: 0, s: 1080 }];
  assert.equal(penThrowFrom(apart, 0, 1090, 0.08), 1);
  assert.equal(penThrowFrom(apart.map((q) => ({ x: q.x, y: q.y, t: q.s })), 0, 1090, 0.08), 1);
  assert.equal(penThrowFrom(apart, 0, 1080 + PEN_LIFT, 0.08), -1);
});

test('the hand of the browser checks (ten moves 10 ms apart, let go 10 ms after the last) keeps all', () => {
  for (const every of [10, 10.6, 12, 15]) {
    const tr = []; for (let i = 0; i <= 10; i++) tr.push({ x: 6 * i, y: -i, s: 5000 + every * (i - 10) });
    assert.equal(keepOf(tr, every).keep, 1, `${every} ms apart`);
  }
});

test('too few places for a parabola: the rule of standing alone; no place to take a speed over: all', () => {
  const two = [{ x: 0, y: 0, s: 1000 }, { x: 30, y: 0, s: 1040 }];
  assert.deepEqual(releaseKeep(two, 0, 1040), { keep: 1, rest: 0, step: STEP_MAX, slope: 1 });
  assert.equal(releaseKeep(two, 0, 1040 + REST_SLACK * STEP_MAX + REST_RAMP).keep, 0);
  assert.ok(Math.abs(releaseKeep(two, 0, 1040 + REST_SLACK * STEP_MAX + REST_RAMP / 2).keep - 0.5) < 1e-12);
  assert.equal(releaseKeep([{ x: 0, y: 0, s: 1 }], 0, 5).keep, 1);
  assert.equal(releaseKeep([], 0, 5).keep, 1);
  assert.equal(releaseKeep(two, 1, 1040).keep, 1);
  // (a time of letting go that is no number: it let go as it made its last move)
  assert.equal(releaseKeep(hand(() => 0.5), 0, NaN).keep, 1);
  // (places told by `t` where they have no `s`)
  const byT = hand(() => 0.5).map((q) => ({ x: q.x, y: q.y, t: q.s }));
  assert.equal(releaseKeep(byT, from90(hand(() => 0.5)), 5000 + 400).keep, 0);
});

// The speed a run sets out with was worked out twice, by the 3D views (turn.js) and by the Pattern
// (pattern-gestures.js), the same rule but for the Pattern's whip and its frieze: one function since Mon 14 Dec 2026,
// each caller passing its own options.
test('flingVelocity, the speed a hand lets go with: the window, a whip\'s tail, lockY, the least and the most, a pencil heard of late', () => {
  // (a steady stroke, 20 px right and 10 down every 16 ms: the mean over the window, all of it kept)
  const steady = Array.from({ length: 6 }, (_, i) => ({ x: 100 + 20 * i, y: 50 + 10 * i, s: 1000 + 16 * i }));
  const v = flingVelocity(steady, 1080);
  assert.deepEqual(v, { vx: 1.25, vy: 0.625, speed: Math.hypot(1.25, 0.625), first: steady[0], end: steady[5], dt: 80, keep: 1 });
  assert.ok(v.first === steady[0] && v.end === steady[5], 'the places themselves, for the caller');
  assert.deepEqual(flingVelocity(steady, 1080, { tailPeak: true }), v, 'no whip at its end: the tail changes nothing');
  const flat = flingVelocity(steady, 1080, { lockY: true });
  assert.ok(flat.vx === 1.25 && flat.vy === 0 && flat.speed === 1.25, 'lockY: nothing down the screen');
  assert.equal(flingVelocity(steady, 1080, { min: 1.4 }), null, 'slower than the least');
  const most = flingVelocity(steady, 1080, { max: 1 });
  assert.ok(most.speed === 1 && Math.abs(Math.hypot(most.vx, most.vy) - 1) < 1e-12 && Math.abs(most.vx / most.vy - 2) < 1e-12, 'the most, the same way');
  // (an accelerating whip, 4 px a frame and then 96: the window's mean, or with tailPeak its last 35 ms; the places
  // and the time it names are the window's all the same)
  const whip = [200, 204, 208, 212, 216, 312, 408].map((x, i) => ({ x, y: 300 + (i > 4 ? 3 * (i - 4) : 0), s: 1000 + 16 * i }));
  const slow = flingVelocity(whip, 1096), fast = flingVelocity(whip, 1096, { tailPeak: true });
  assert.ok(slow.vx === 204 / 80 && slow.vy === 6 / 80, `the window's mean (${slow.vx}, ${slow.vy})`);
  assert.ok(fast.vx === 6 && fast.vy === 6 / 32 && fast.first === whip[1] && fast.dt === 80, `the tail's speed (${fast.vx}, ${fast.vy})`);
  const fastFlat = flingVelocity(whip, 1096, { tailPeak: true, lockY: true });
  assert.ok(fastFlat.vx === 6 && fastFlat.vy === 0, 'lockY in the tail too');
  // (a tail as fast that goes across the way of the window is no whip)
  const turned = [[200, 300], [248, 300], [296, 300], [344, 300], [392, 300], [392, 396], [392, 492]].map(([x, y], i) => ({ x, y, s: 1000 + 16 * i }));
  assert.equal(flingVelocity(turned, 1096).keep, 1);
  assert.deepEqual(flingVelocity(turned, 1096, { tailPeak: true }), flingVelocity(turned, 1096));
  // (a pencil heard of 60 ms late: a finger's rule keeps nothing of it; a pencil's runs on at its last 35 ms)
  const tr = hand(() => 0.8, { hz: 240, ms: 90 });
  assert.equal(flingVelocity(tr, 5060, { min: 0.08 }), null);
  const pen = flingVelocity(tr, 5060, { isPen: true, min: 0.08 });
  assert.ok(pen.keep === 1 && pen.first === tr[penThrowFrom(tr, from90(tr), 5060, 0.08)] && Math.abs(pen.speed - 0.8) < 1e-9, `the pencil's throw (${pen.speed})`);
  // (too few places, or too close in time)
  assert.equal(flingVelocity(null), null);
  assert.equal(flingVelocity([{ x: 0, y: 0, s: 1 }]), null);
  assert.equal(flingVelocity([{ x: 0, y: 0, s: 1000 }, { x: 30, y: 0, s: 1003 }]), null);
});

test('an event\'s own time is taken where it tells one', () => {
  assert.equal(stampOf({ timeStamp: 1234.5 }), 1234.5);
  const now = stampOf({ timeStamp: 0 });
  assert.ok(Number.isFinite(now) && now >= 0);
  assert.ok(Number.isFinite(stampOf(null)));
});

test('gestureReleaseVelocity (n-1214-141808): matches iPad twist/pinch thresholds, TWIN_MIX, rest decay, deceleration, and caps', () => {
  const mk = (rate, n = 6, step = 16, t0 = 1000) =>
    Array.from({ length: n }, (_, i) => ({ x: rate * i * step * GEST_R, y: 0, t: t0 + i * step, s: t0 + i * step }));

  // Pure twist CW and CCW
  for (const sign of [1, -1]) {
    const rot = mk(sign * 0.004);
    const gv = gestureReleaseVelocity(rot, [], 1080 + 16);
    assert.ok(gv && Math.abs(gv.w - sign * 0.004) < 1e-9 && gv.z === 0 && gv.r === GEST_R, `pure twist ${sign}`);
  }
  // Pure pinch in and out
  for (const sign of [1, -1]) {
    const zm = mk(sign * 0.002);
    const gv = gestureReleaseVelocity([], zm, 1080 + 16);
    assert.ok(gv && gv.w === 0 && Math.abs(gv.z - sign * 0.002) < 1e-9, `pure pinch ${sign}`);
  }
  // Simultaneous twist + pinch above TWIN_MIX (0.5): both coast together
  const both = gestureReleaseVelocity(mk(0.003), mk(0.002), 1080 + 16);
  assert.ok(both && Math.abs(both.w - 0.003) < 1e-9 && Math.abs(both.z - 0.002) < 1e-9, 'both axes run together');
  // Minor axis below TWIN_MIX (0.5) is suppressed, matching iPad twinSpin/twinZoom
  const mostlySpin = gestureReleaseVelocity(mk(0.006), mk(0.002), 1080 + 16);
  assert.ok(mostlySpin && Math.abs(mostlySpin.w - 0.006) < 1e-9 && mostlySpin.z === 0, 'minor pinch suppressed');
  const mostlyZoom = gestureReleaseVelocity(mk(0.0015), mk(0.004), 1080 + 16);
  assert.ok(mostlyZoom && mostlyZoom.w === 0 && Math.abs(mostlyZoom.z - Math.LN2 / 250) < 1e-9, 'minor spin suppressed + zoom capped');
  // Independent-axis rest: stopped twisting 80 ms ago while continuing to pinch -> only zoom coasts
  const oldRot = mk(0.004, 6, 16, 920);
  const liveZm = mk(0.002, 6, 16, 1000);
  const split = gestureReleaseVelocity(oldRot, liveZm, 1080 + 16);
  assert.ok(split && split.w === 0 && Math.abs(split.z - 0.002) < 1e-9, 'stale rotation does not coast or block zoom');
  // Rest before lift (70 ms pause) -> null
  assert.equal(gestureReleaseVelocity(mk(0.005), [], 1080 + 70), null, 'rested twist stops cleanly');
  // Decelerating to stop -> null
  const decel = [0, 14, 24, 30, 33, 33.4, 33.5].map((deg, i) => ({ x: (deg * Math.PI / 180) * GEST_R, y: 0, t: 1000 + i * 16, s: 1000 + i * 16 }));
  assert.equal(gestureReleaseVelocity(decel, [], 1096 + 16), null, 'decelerated twist stops cleanly');
  // Below minimum speed -> null
  assert.equal(gestureReleaseVelocity(mk(0.0008), [], 1080 + 16), null, 'slow twist below RUN_MIN');
  // Caps: at most 1 full turn spin and 2x zoom coast
  const fastSpin = gestureReleaseVelocity(mk(0.05), [], 1080 + 16);
  assert.ok(fastSpin && Math.abs(fastSpin.w - (2 * Math.PI) / 500) < 1e-12, 'spin capped at 2pi/500');
  // allowSpin: false suppresses spin while allowing zoom
  const noSpin = gestureReleaseVelocity(mk(0.004), mk(0.002), 1080 + 16, { allowSpin: false });
  assert.ok(noSpin && noSpin.w === 0 && Math.abs(noSpin.z - 0.002) < 1e-9, 'allowSpin:false leaves zoom');
  // Too few samples or dt < 8 ms -> null
  assert.equal(gestureReleaseVelocity([{ x: 10, y: 0, t: 1000, s: 1000 }], [], 1016), null);
  assert.equal(gestureReleaseVelocity([{ x: 0, y: 0, t: 1000, s: 1000 }, { x: 40, y: 0, t: 1004, s: 1004 }], [], 1008), null);
});

test('createTwinTracker, twinWindow, and twinReleaseVelocities unify two-finger touch inertia across Pattern and Surface (n-1214-091547)', () => {
  assert.equal(TWIN_LIFT, 70);
  assert.equal(TWIN_SLIDES, 1.5);
  assert.equal(TWIN_MIX, 0.5);

  // Paired alternating deliveries stamp whole frames without half-step speed inflation
  const tr = createTwinTracker();
  const r = 70, wTrue = 0.004; // CW+ rad/ms
  tr.mark(200 - r, 200, 200 + r, 200, 1000);
  for (let i = 1; i <= 6; i++) {
    const t = 1000 + i * 16, a = wTrue * i * 16;
    const ax = 200 - r * Math.cos(a), ay = 200 - r * Math.sin(a);
    const bx = 200 + r * Math.cos(a), by = 200 + r * Math.sin(a);
    // Finger 1 arrives 2 ms before finger 2
    const prevA = wTrue * (i - 1) * 16;
    tr.mark(ax, ay, 200 + r * Math.cos(prevA), 200 + r * Math.sin(prevA), t - 2, 1);
    tr.mark(ax, ay, bx, by, t, 2);
  }
  tr.finish();
  const wv = twinWindow(tr.trail, { now: 1096 });
  assert.ok(wv && Math.abs(wv.da / wv.dt - wTrue) < 1e-6, `whole-frame spin velocity exact (${wv?.da / wv?.dt} vs ${wTrue})`);
  const rv = twinReleaseVelocities(tr.trail, { now: 1096 });
  assert.ok(rv && Math.abs(rv.w - wTrue) < 1e-6 && rv.z === 0 && Math.abs(rv.r - r) < 1e-9, 'pure two-finger spin');

  // Rest > 70 ms -> null
  assert.equal(twinReleaseVelocities(tr.trail, { now: 1096 + 80 }), null, 'rested pair stops cleanly');

  // Simultaneous twist + pinch -> both coast; allowSpin/allowZoom gates respected
  const both = createTwinTracker();
  for (let i = 0; i <= 6; i++) {
    const t = 2000 + i * 16, a = -0.003 * i * 16, rad = 60 * Math.exp(0.002 * i * 16);
    both.mark(200 - rad * Math.cos(a), 200 - rad * Math.sin(a), 200 + rad * Math.cos(a), 200 + rad * Math.sin(a), t);
  }
  const brv = twinReleaseVelocities(both.trail, { now: 2096 });
  assert.ok(brv && Math.abs(brv.w - (-0.003)) < 1e-6 && Math.abs(brv.z - 0.002) < 1e-6, 'simultaneous twist + pinch');
  const gated = twinReleaseVelocities(both.trail, { now: 2096, allowSpin: false, allowZoom: true });
  assert.ok(gated && gated.w === 0 && Math.abs(gated.z - 0.002) < 1e-6, 'allowSpin:false leaves zoom only');

  // Parallel slide (slid > 1.5 * max(arc, parted)) -> null for spin/pinch
  const slide = createTwinTracker();
  for (let i = 0; i <= 6; i++) slide.mark(150 + i * 20, 200, 250 + i * 20, 200, 3000 + i * 16);
  assert.equal(twinReleaseVelocities(slide.trail, { now: 3096 }), null, 'parallel slide launches no roll/zoom');

  // Hard spin & pinch capped to SPIN_MAX (2pi/500) and ZOOM_RUN_MAX (ln(2)/250)
  const hard = createTwinTracker();
  for (let i = 0; i <= 5; i++) {
    const t = 4000 + i * 16, a = 0.02 * i * 16, rad = 40 * Math.exp(0.014 * i * 16);
    hard.mark(200 - rad * Math.cos(a), 200 - rad * Math.sin(a), 200 + rad * Math.cos(a), 200 + rad * Math.sin(a), t);
  }
  const hrv = twinReleaseVelocities(hard.trail, { now: 4080 });
  assert.ok(hrv && Math.abs(hrv.w - (2 * Math.PI) / 500) < 1e-12 && Math.abs(hrv.z - Math.LN2 / 250) < 1e-12, `capped at 1 turn / 2x (got ${JSON.stringify(hrv)})`);
});
