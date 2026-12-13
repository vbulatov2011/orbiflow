// "Time + Color": an assignment is the same one whichever way it was put on.
//
// His note of Sat 12 Dec 2026, 21:40, at × under the Jets: "I just selected a, plus one color and ... I did a swipe
// with a pen, and the turbulence just continues. So I did one swipe, and then I'm just seeing one swipe going after
// another ... I didn't introduce any time symmetry, I only introduced the color symmetry." The card gives both of its
// counts to every assignment it puts on: the count on show under Time too (halves, as the card opens), with no offset
// chosen there. An address leaves that half out. What read the count alone for "is there a timing" took the card's
// colouring for one, and the stroke came round every period.
//
// The list: every surface of the sphere, the flat friezes and wallpapers, the rosettes and some hyperbolic ones, with
// the least colouring and the least timing each allows, in the address's form and in the card's.
import test from 'node:test';
import assert from 'node:assert/strict';

import { makeModel } from '../src/model.js';
import { buildFluidDomain, baseFluidDomain, tcPlanOn, tcSigOf, tcSetRetryMs, strokeSplats, strokeEchoes } from '../src/fluid-domain.js';
import { tcSet, tcClear, tcGet, tcText, tcInfo, tcEffective, tcIsPlain } from '../src/tc-store.js';
import { tcGroup, tcGenSets, tcRows } from '../src/tc-kernel.js';
import { offsetsOpen, offsetsWith } from '../src/tc-group.js';
import { strokePeriod } from '../src/stroke-round.js';

tcSetRetryMs(0);

const SIGS = [
  // the sphere
  '332', '432', '532', '*332', '*432', '*532', '3*2', '2*2', '222', '*222', '22', '*22', '3*', '2x', 'x', '*',
  // friezes and wallpapers
  'ii', '*ii', 'i*', 'ix', '22i', '2*i', '*22i',
  'o', 'xx', '**', '*x', '2222', '*2222', '2*22', '22*', '22x', '333', '*333', '3*3', '442', '*442', '4*2', '632', '*632',
  // rosettes
  '3.', '*3.', '5.', '*4.',
  // the hyperbolic plane
  '237', '*237', '*238', '2223', '*2223', '3333',
];
const COLORS = [2, 3, 4, 5, 6, 7, 8], PARTS = [2, 3, 4, 5, 6, 8, 12];

/** The least count of `list` that gives some generator an offset, and offsets in it that fit; null where none does. */
function leastOf(rows, k, list) {
  for (const n of list) {
    for (let i = 0; i < k; i++) {
      const open = offsetsOpen(rows, k, n, i);
      if (open.length > 1) return { n, off: offsetsWith(rows, new Array(k).fill(0), n, i, open.find((x) => x) || 0) };
    }
  }
  return null;
}
const zeros = (k) => new Array(k).fill(0);

/** The surface's own piece, its generators, and what the card offers on it. */
function surface(sig) {
  tcClear();
  const m = makeModel(sig), base = baseFluidDomain(m);
  if (!base || !tcGroup(base)) return null;
  const k = (tcGenSets(base)[0] || []).length, rows = k ? tcRows(base, 0) : [];
  return { m, base, k, color: k ? leastOf(rows, k, COLORS) : null, time: k ? leastOf(rows, k, PARTS) : null };
}

/** What the prints read of a plan, as plain data. */
const said = (tc) => tc && { n: tc.n, m: tc.m, N: tc.N, text: tc.text, vals: tc.vals.map((v) => ({ p: v.p.slice(), t: v.t })), walls: tc.walls.map((w) => w.vi), generic: tc.generic };

function planWith(S, a) {
  tcSet({ set: 0, n: 1, generic: false, col: [], perms: [], m: 1, time: [], ...a, sig: tcSigOf(S.m) });
  const p = tcPlanOn(S.m, S.base);
  assert.ok(p && p.tc, `${S.sig}: the assignment is met (${tcInfo().problem})`);
  return p.tc;
}

test('a half that changes nothing is off: the assignment the card puts on is the one its address says', () => {
  let colored = 0, timed = 0;
  for (const sig of SIGS) {
    const S = surface(sig);
    assert.ok(S, `${sig}: a piece and its group`);
    S.sig = sig;
    if (S.color) {
      colored++;
      const col = S.color.off, n = S.color.n;
      const address = planWith(S, { n, col }), text = tcText();
      assert.equal(address.m, 1, `${sig} ${text}: no timing`);
      // (the card shows halves under Time until another count is chosen there, and any count may have been)
      for (const m of PARTS) {
        const card = planWith(S, { n, col, m, time: zeros(S.k) });
        assert.equal(tcText(), text, `${sig}: one address for both`);
        assert.deepEqual(said(card), said(address), `${sig} ${text}: put on by the card, with the period ÷ ${m} on show and no offset in time`);
        assert.equal(strokePeriod(card), 0, `${sig} ${text}: a stroke does not come round`);
      }
    }
    if (S.time) {
      timed++;
      const time = S.time.off, m = S.time.n;
      const address = planWith(S, { m, time }), text = tcText();
      assert.equal(address.n, 1, `${sig} ${text}: no colouring`);
      assert.equal(strokePeriod(address), address.period, `${sig} ${text}: a stroke comes round by the film's period`);
      for (const n of COLORS) {
        const card = planWith(S, { n, col: zeros(S.k), m, time });
        assert.deepEqual(said(card), said(address), `${sig} ${text}: put on by the card, with ${n} colours on show and no offset of them`);
      }
      // ("Any permutation" ticked, and nothing permuted)
      const free = planWith(S, { n: 3, generic: true, col: zeros(S.k), perms: Array.from({ length: S.k }, () => [0, 1, 2]), m, time });
      assert.deepEqual(said(free), said(address), `${sig} ${text}: with the box of "Any permutation" ticked`);
    }
  }
  assert.ok(colored >= 25 && timed >= 25, `surfaces with a colouring, and with a timing (${colored}, ${timed})`);
  tcClear();
});

test('the pencil under colours alone: each copy of a stroke is laid once and at once, whatever the card shows under Time', () => {
  // (a stroke near the middle of the picture on one surface of each geometry: his own, ×, first)
  for (const [sig, n, col] of [['x', 2, [1]], ['*632', 2, [0, 1, 0]], ['*532', 2, [1, 1, 1]], ['*2223', 2, [1, 1, 1, 1]]]) {
    const m = makeModel(sig);
    tcClear();
    tcSet({ sig: tcSigOf(m), set: 0, n, generic: false, col, perms: [], m: 2, time: zeros(col.length) });
    const d = buildFluidDomain(m);
    assert.ok(d && d.tc && d.tc.N === 2, `${sig}: the fluid's piece (${tcInfo().problem})`);
    const up = (x, y) => (d.kind === 'S' ? [x, y, Math.sqrt(1 - x * x - y * y)] : d.kind === 'H' ? [x, y, Math.hypot(1, x, y)] : [x, y, 1]);
    const sp = strokeSplats(m, d, { p: up(0.05, 0.02) }, { p: up(0.16, 0.09) }, [0.9, 0.5, 0.1], { targetPx: 0, zoom: 1 });
    const plan = strokeEchoes(d, sp);
    assert.ok(plan.length >= sp.length, `${sig}: a copy of every splat`);
    assert.ok(plan.every((e) => e.wait === 0), `${sig}: laid at once`);
    assert.equal(strokePeriod(d.tc), 0, `${sig}: and not again`);
  }
  tcClear();
});

test('the store keeps what the card shows; only what the pictures are given leaves the idle half out', () => {
  tcClear();
  tcSet({ sig: 'S|x', set: 0, n: 3, generic: false, col: [0, 0], perms: [], m: 4, time: [1, 3] });
  const eff = tcEffective();
  assert.equal(tcGet().n, 3, 'the count the card shows under Color stays');
  assert.deepEqual([eff.n, eff.m, eff.generic], [1, 4, false]);
  assert.deepEqual(eff.time, [1, 3]);
  assert.equal(tcText(eff), tcText(), 'the same text');
  tcSet({ n: 3, generic: true, perms: [[1, 2, 0], [0, 1, 2]], m: 5, time: [0, 5] });
  const two = tcEffective();
  assert.deepEqual([two.n, two.m, two.generic], [3, 1, true], 'a whole period is no offset');
  assert.deepEqual(two.perms, [[1, 2, 0], [0, 1, 2]]);
  tcSet({ n: 3, generic: false, col: [3, 0], m: 5, time: [0, 5] });
  assert.ok(tcIsPlain(tcEffective()) && tcIsPlain(), 'nothing at all');
  assert.equal(tcEffective({ ...tcGet(), m: 1, time: [] }).m, 1);
  // (an assignment whose two halves both do something is handed on as it is)
  const both = tcSet({ n: 2, generic: false, col: [1, 0], perms: [], m: 2, time: [1, 1] });
  assert.equal(tcEffective(), both);
  tcClear();
});
