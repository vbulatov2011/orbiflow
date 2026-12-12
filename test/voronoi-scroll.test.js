import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBlurPlan } from '../src/chain-gl.js';
import { softLayout, TAP_PITCH_PX, SOFT_TAIL_LIGHT } from '../src/chain-gl-geom.js';
import { softEnd } from '../src/exposure.js';

test('resolveBlurPlan covers the whole step on a flat lattice at any speed: no cap leaves a gap between two frames', () => {
  // Until Sat 12 Dec 2026 this test pinned the cap of 6 Dec: a flat pattern with two periods had its exposure held to
  // 0.48 of the shorter period (0.60 in one pass), so that the tent of two frames would not cancel the lattice (his
  // note of that day: a scrolled Voronoi of 442 "jumps to diagonal stripes"). The exposure contract leaves no part of
  // the step out, because the part left out is a gap between two frames' smears and the lattice shows through it as
  // copies. What an eye at rest sees with the cap and without it was measured, and is written by resolveBlurPlan in
  // chain-gl-geom.js. The cases are the old test's, and a lattice gone two periods in a frame.
  const frameT = 1 / 60;
  const open = 2 * frameT;

  // 442 lattice at zoom=1 (~176 px) and zoom=0.5 (~88 px), plus 4*2 (~124.6 px)
  const lat442 = { mode: 2, e1: [176, 0], e2: [0, 176], inv: [1 / 176, 0, 0, 1 / 176] };
  const lat442Zoom05 = { mode: 2, e1: [88, 0], e2: [0, 88], inv: [1 / 88, 0, 0, 1 / 88] };
  const lat4s2 = { mode: 2, e1: [124.6, 0], e2: [0, 124.6], inv: [1 / 124.6, 0, 0, 1 / 124.6] };
  const lat2222 = { mode: 2, e1: [240, 0], e2: [0, 240], inv: [1 / 240, 0, 0, 1 / 240] };

  const cases = [
    ['a moderate scroll of *2222 (43.5 px a frame)', lat2222, 87],
    ['a fast fling of 442 (110 px a frame)', lat442, 220],
    ['442 zoomed to 0.5 (50 px a frame)', lat442Zoom05, 100],
    ['a fast scroll of 4*2 (78 px a frame)', lat4s2, 156],
    ['442 gone two periods in a frame', lat442, 704],
  ];
  for (const [what, lattice, travelPx] of cases) {
    // (a motion that says its step, as the page's all do; and one that does not, counted as a frame's)
    for (const step of [frameT, undefined]) {
      const motion = { kind: 'E', open, frameT, tent: true, lattice, ...(step ? { step } : {}) };
      const said = step ? 'its step said' : 'no step said';
      const p = resolveBlurPlan(motion, travelPx);
      assert.equal(p.passes, 2);
      assert.equal(p.span, frameT, `${what}, ${said}: two passes cover the whole step`);
      assert.equal(p.tentT, p.span, `${what}, ${said}: the fluid's reader gets the same span`);
      assert.equal(p.taps2, p.taps1 + 1);
      // Low-tier 1-pass mode covers it too
      const p1 = resolveBlurPlan({ ...motion, tent: false, passes: 1 }, travelPx);
      assert.equal(p1.passes, 1);
      assert.equal(p1.span, frameT, `${what}, ${said}: one pass covers the whole step`);
    }
  }
  // A hand's frame that came a frame late covers its whole real way on the lattice (page-loop.js opens the shutter to it)
  const late = resolveBlurPlan({ kind: 'E', open, step: 2 * frameT, frameT, tent: true, lattice: lat442 }, 220);
  assert.equal(late.span, 2 * frameT);

  // The fling keeps its taps
  const p442Fling = resolveBlurPlan({ kind: 'E', open, step: frameT, frameT, tent: true, lattice: lat442 }, 220);
  assert.ok(p442Fling.taps1 >= 11 && p442Fling.taps2 >= 12);

  // Hyperbolic / non-lattice motion: the same window
  const pH = resolveBlurPlan({ kind: 'H', open, step: frameT, frameT, tent: true, lattice: null }, 220);
  assert.equal(pH.span, frameT);
});

test('resolveBlurPlan adaptive tent scales taps above 12 so fast 24-48 px/f scrolls keep tapGap <= 1.5 px while respecting low-tier kTaps', () => {
  const frameT = 1 / 60;
  const open = 2 * frameT;
  const latO = { mode: 2, e1: [221, 0], e2: [0, 221], inv: [1 / 221, 0, 0, 1 / 221] };

  for (const stepPx of [24, 36, 40]) {
    const plan = resolveBlurPlan(
      { kind: 'E', open, step: frameT, frameT, tent: true, taps: 12, lattice: latO },
      2 * stepPx,
      { kTaps: 12, kPasses: 2, adaptive: true, allowTent: true },
    );
    assert.equal(plan.passes, 2);
    // (was `plan.tent === true`, the tent over two frames: the two passes now cover the one step, their moments even)
    assert.equal(plan.span, frameT);
    assert.ok(plan.taps1 > 12, `step=${stepPx}: expected taps1 > 12, got ${plan.taps1}`);
    assert.equal(plan.taps2, plan.taps1 + 1);
    assert.ok(stepPx / plan.taps1 <= 1.5, `step=${stepPx}: Pass-1 tapGap=${(stepPx / plan.taps1).toFixed(2)} must be <= 1.5 px`);
    assert.ok(stepPx / plan.taps2 <= 1.5, `step=${stepPx}: Pass-2 tapGap=${(stepPx / plan.taps2).toFixed(2)} must be <= 1.5 px`);
  }

  // Tier 1/2 low-budget knob (kTaps < 12) stays bounded by kTaps
  const lowTier = resolveBlurPlan(
    { kind: 'E', open, step: frameT, frameT, tent: true, taps: 12, lattice: latO },
    80,
    { kTaps: 8, kPasses: 2, adaptive: true, allowTent: true },
  );
  assert.ok(lowTier.taps1 <= 8 && lowTier.taps2 <= 9, `low-tier kTaps=8 must stay bounded (got ${lowTier.taps1}/${lowTier.taps2})`);
});

// The moments of a plan, in parts of the first pass's step: the first pass lays one at the start of each of taps1
// parts, the second lays taps2 across 1 + soft parts (chain-gl.js, runPlannedBlur).
function planMoments(p) {
  const out = [];
  for (let i = 0; i < p.taps1; i++) for (let j = 0; j < p.taps2; j++) out.push(i + (j + 0.5) * (1 + (p.soft || 0)) / p.taps2);
  return out.sort((a, b) => a - b);
}
function widestGapOfMost(moments, tail) {
  const N = moments.length, out = Math.ceil(tail * N);
  let widest = 0;
  for (let k = out + 1; k <= N - 1 - out; k++) widest = Math.max(widest, moments[k] - moments[k - 1]);
  return widest;
}
const gcdOf = (a, b) => { while (b) { [a, b] = [b, a % b]; } return a; };

test('resolveBlurPlan gives a fast frame its soft end: none up to 24 px a frame, half a step at 48, a whole step from 72, and never more than its taps can carry', () => {
  // src/exposure.js has the rule; chain-gl-geom.js ("the soft end of a fast frame's exposure") how two passes make
  // it. `prevStepPx` is the way of the frame before: the pane's own shutter keeps it, and a caller that gives none
  // (the fluid's flat shutter) gets the plan it always got.
  const frameT = 1 / 60;
  const motion = { kind: 'H', open: 2 * frameT, step: frameT, frameT, tent: true, taps: 12, lattice: null };
  const plan = (stepPx, { touch = false, prev = stepPx, m = motion, opts = {} } = {}) => resolveBlurPlan(
    m, stepPx * (m.open / Math.min(m.step, m.open)),
    { kTaps: 12, kPasses: 2, adaptive: true, allowTent: true, isTouch: touch, ...(prev === null ? {} : { prevStepPx: prev }), ...opts },
  );

  for (const touch of [false, true]) {
    const who = touch ? 'touch' : 'mouse';
    // eps 0: up to 24 px a frame the plan is the box's, to the last field, whatever went before
    for (const px of [3, 9, 13, 15, 20, 21, 24]) {
      assert.deepEqual(plan(px, { touch }), plan(px, { touch, prev: null }), `${who}, ${px} px a frame`);
      assert.equal(plan(px, { touch }).soft, 0);
    }
    // ... and at any speed: the first moving frame after rest, a shutter of one frame, and a caller that keeps no frame before
    for (const px of [30, 51, 100, 400]) {
      const box = plan(px, { touch, prev: null });
      assert.equal(box.soft, 0);
      assert.equal(box.steps, 1);
      assert.equal(box.taps2, box.taps1 + 1);
      assert.equal(box.effective, box.taps1 * box.taps2);
      assert.equal(box.stepPx, px, 'the plan says the way of its step, for the frame after');
      assert.deepEqual(plan(px, { touch, prev: 0 }), box, `${who}, ${px} px: after rest`);
      assert.deepEqual(plan(px, { touch, m: { ...motion, open: frameT } }).soft, 0, `${who}, ${px} px: shutter 1`);
    }
  }

  // eps 0.5 and eps 1, pinned: taps of the first pass, the parts the second goes further back, its taps, what the meter is told
  const at = (px, o) => { const p = plan(px, o); return [p.taps1, p.soft, p.taps2, p.steps, p.effective]; };
  assert.deepEqual(at(48, { touch: true }), [24, 12, 23, 1.5, 138]);
  assert.deepEqual(at(48), [36, 18, 34, 1.5, 306]);
  assert.deepEqual(at(51, { touch: true }), [24, 14, 23, 1 + 14 / 24, 92]);
  assert.deepEqual(at(72, { touch: true }), [24, 24, 21, 2, 100]);
  assert.deepEqual(at(100, { touch: true }), [24, 24, 21, 2, 100]);
  assert.deepEqual(at(100), [43, 43, 37, 2, 227]);
  // no further back than the picture came, and no longer than the shutter's frames less one
  assert.equal(plan(100, { touch: true, prev: 25 }).soft, 6);
  assert.equal(plan(100, { touch: true, prev: 300 }).soft, 24);
  assert.equal(plan(100, { touch: true, m: { ...motion, open: 1.25 * frameT } }).soft, 6);
  // a frame that came a frame late: its step is two frames long and so is its shutter, and the step before was half of it
  const late = plan(120, { touch: true, prev: 60, m: { ...motion, step: 2 * frameT } });
  assert.equal(late.span, 2 * frameT);
  assert.equal(late.soft, 12);
  // ... and its open time is as long as its step whatever the setting (loop.js), so a motion that says its shutter
  // is taken at its word: one frame is the plain box on a late frame too, a frame and a half allows half a step
  const lateAt = (shutter) => plan(120, { touch: true, prev: 120, m: { ...motion, step: 2 * frameT, shutter } });
  assert.equal(lateAt(1).soft, 0, 'shutter 1, a late frame: the box');
  assert.equal(lateAt(1).taps2, lateAt(1).taps1 + 1);
  assert.equal(lateAt(1.5).soft, 12);
  assert.equal(lateAt(2).soft, 24);
  assert.equal(plan(100, { touch: true, m: { ...motion, shutter: 1 } }).soft, 0, 'the motion\'s own word goes before its open time');
  assert.equal(plan(100, { touch: true, m: { ...motion, shutter: 0 } }).soft, 0);

  // the class: every speed, both kinds of screen
  for (const touch of [false, true]) {
    for (let px = 25; px <= 600; px += touch ? 1 : 3) {
      const p = plan(px, { touch }), label = `${touch ? 'touch' : 'mouse'}, ${px} px a frame`;
      const asked = softEnd(px, 2, px);
      assert.ok(p.soft >= 0 && p.soft <= Math.round(asked * p.taps1), `${label}: never longer than the rule (${p.soft} parts of ${p.taps1}, asked ${asked})`);
      assert.equal(p.steps, 1 + p.soft / p.taps1);
      assert.equal(p.taps1, plan(px, { touch, prev: null }).taps1, `${label}: the first pass is the box's`);
      assert.ok(p.taps2 <= p.taps1 + 1, `${label}: the second pass takes no more taps than the box's`);
      if (!p.soft) { assert.equal(p.taps2, p.taps1 + 1); assert.equal(p.effective, p.taps1 * p.taps2); continue; }
      assert.equal(gcdOf(p.taps2, 1 + p.soft), 1, `${label}: ${p.taps2} taps across ${1 + p.soft} parts share no factor`);
      // what the meter is told is true of the moments, and within a line's width: copies are what the exposure takes away
      const moments = planMoments(p), pitchPx = px / p.taps1;
      assert.equal(new Set(moments.map((x) => Math.round(x * p.taps2 * 2))).size, p.taps1 * p.taps2, `${label}: every moment has a place of its own`);
      const most = widestGapOfMost(moments, SOFT_TAIL_LIGHT) * pitchPx, told = px / p.effective;
      assert.ok(most <= told + 1e-9 && px / (p.effective + 1) < most + 1e-9, `${label}: the gap told (${told}) is the widest among 95 % of the light (${most})`);
      assert.ok(most <= TAP_PITCH_PX + 1e-9, `${label}: 95 % of the light stands within ${TAP_PITCH_PX} px of its neighbours (${most})`);
      // as long as the rule says wherever the taps carry it: all of it up to 136 px a frame on touch, 306 elsewhere
      if (px <= (touch ? 136 : 306)) assert.equal(p.soft, Math.round(asked * p.taps1), `${label}: the whole soft end`);
    }
  }
  // beyond that the taps carry less: a touch screen's 24 most of a step at 140 px a frame and next to none at 500,
  // the others' 43 nearly all of it at 400
  assert.equal(plan(140, { touch: true }).soft, 20);
  assert.equal(plan(500, { touch: true }).soft, 1);
  assert.equal(plan(400).soft, 41);

  // one pass, the Clocks' two small passes and every smaller budget of taps keep the box at every speed: they cannot
  // carry a ramp (the governor's lower tiers, a motion that asks for fewer than eight taps, a caller that does not adapt)
  for (const opts of [{ kPasses: 1, kTaps: 8 }, { kPasses: 1 }, { kTaps: 8 }, { kTaps: 6 }, { adaptive: false }, {}]) {
    for (const m of [motion, { ...motion, keepTent: true }, { ...motion, taps: 6 }, { ...motion, passes: 1, taps: 8 }]) {
      if (!Object.keys(opts).length && m.taps === 12) continue; // (the full budget itself, above)
      for (let px = 25; px <= 600; px += 5) {
        for (const touch of [false, true]) {
          const p = plan(px, { m, opts, touch });
          assert.deepEqual(p, plan(px, { m, opts, touch, prev: null }), `${JSON.stringify(opts)}, taps ${m.taps}, ${px} px a frame: the box`);
          assert.ok(!p.soft);
        }
      }
    }
  }
});

test('softLayout picks the second pass of a soft end whose moments stand most evenly, and says how far apart most of them stand', () => {
  // A count that shares a factor with the parts it lies across stacks its moments; the count next to the first
  // pass's own lays them in bunches a part apart (what two whole passes of 24 and 25 taps did).
  for (const [n1, cap] of [[24, 25], [43, 44], [18, 44], [36, 44]]) {
    for (let m = 1; m <= n1; m++) {
      const lay = softLayout(n1, m, cap), label = `n1 ${n1}, m ${m}`;
      assert.ok(lay.taps2 <= Math.min(cap, n1 + 1) && lay.taps2 >= Math.min(cap, n1 + 1) / 2, `${label}: ${lay.taps2} taps`);
      assert.equal(gcdOf(lay.taps2, 1 + m), 1, label);
      const moments = planMoments({ taps1: n1, taps2: lay.taps2, soft: m });
      assert.ok(Math.abs(lay.gap - widestGapOfMost(moments, SOFT_TAIL_LIGHT)) < 1e-9, `${label}: the gap it says is the moments' own`);
      // no other count allowed stands more evenly: the mean of the squared gaps, over the length
      const rough = (mom) => { let sq = 0; for (let k = 1; k < mom.length; k++) sq += (mom[k] - mom[k - 1]) ** 2; return sq / (mom[mom.length - 1] - mom[0]); };
      const mine = rough(moments);
      for (let n2 = Math.ceil(Math.min(cap, n1 + 1) / 2); n2 <= Math.min(cap, n1 + 1); n2++) {
        if (gcdOf(n2, 1 + m) !== 1) continue;
        assert.ok(mine <= rough(planMoments({ taps1: n1, taps2: n2, soft: m })) + 1e-12, `${label}: ${lay.taps2} taps stand at least as evenly as ${n2}`);
      }
    }
  }
  // the whole step on a touch screen's taps: 21 across 25 parts, most moments within 5/21 of a part of their neighbours
  assert.deepEqual(softLayout(24, 24, 25), { taps2: 21, gap: 5 / 21 });
  assert.equal(softLayout(24, 24, 25), softLayout(24, 24, 25), 'worked out once');
});
