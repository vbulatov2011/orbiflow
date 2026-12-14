// plan-fluid-loop.js — the decisions of src/fluid-loop.js by print and level, moved out of it word for word: lane F of
// the levers' wave (docs/reports/skips-ghosts-refactors, request r7; his words, Sun 13 Dec 2026, 12:06: "The 706
// places to decide how to draw frame is too much. It needs to be centralized", and 13:07: "refactor things without
// changing functionality"). Each lever is a run of the loop's old lines with its names bound. The lines as git has
// them at BASE stand in test/legacy/plan-fluid-loop.mjs, and test/plan-fluid-loop.test.js proves each lever is its
// lines on every cell (the steps: the head of tools/lib/plan-proof.mjs). Nothing here was mended: what looks odd is
// said in the lever's `odd`.
//
// How the old lines were bound (the page's step 3):
//   - A call that asks for something that is no plain fact has a name of s in its place, and the loop puts the call's
//     answer there: deps.getPrintKind() is printKind; jetEngineFor(<the piece>) is jetsTuning and fluidTuning() is
//     fluidTuning (the loop makes both records before it asks; making one does nothing but make it); isJetsOn() is
//     jetsOn; deps.getTier(), the page's level, is tier, and deps.getTier itself, which the old lines ask first
//     (whether the loop was given a way to ask the level at all), is hasTier. The loop asks the level before it asks
//     the lever, where the old lines asked it only when what stood before it held: deps.getTier() reads the
//     governor's level, and does nothing else.
//   - JET_TUNE, the Jets' tuning (jets.js, TUNE), is a record of plain numbers: it is in s as it is.
//   - A line that hands its value to an effect (fluidGL.setTuning(…), a field of a record being made) moves as its
//     value, `return <the value>;`, and the loop hands the lever's answer to the effect, which stays where it was.
//   - A line `if (<condition>) <effect>`, or one that opens a block of effects, moves as its condition: the lever says
//     whether the effect runs, `if (<condition>) return true;` (or the block, holding `return true;`) and then
//     `return false;`. The loop keeps the effect where it was and asks the lever in the condition's place.
//   - A rule with memory reads its memory in s and fills `out` with the new; the loop stores it where it stood.
//
// The view a lever is handed. The loop holds one flag of the device, the engine's own (fluidGL.stats().isPhone), and
// no class: its levers are handed deviceView(glInitStats), the view of that flag alone (no touch, no class: the stats
// carry no isTouch). On a phone that is a phone with no touch, so the proof adds DRESSED_ROWS.

export const BASE = 'df5c945';

/**
 * The engine's numbers when the page's viscosity or multiscale changes (applyEngineTuning): the Jets' own, or the
 * Fluid's. The loop hands the answer to fluidGL.setTuning.
 */
export function engineRetuning(dev, s) {
  const { printKind, jetsTuning, fluidTuning } = s;
    return printKind === 'jets' ? jetsTuning : fluidTuning;
}

/**
 * The engine's numbers on a new piece (commitDomain, where the Ripples are not up): the Jets' own, or the Fluid's.
 * The loop hands the answer to fluidGL.setTuning.
 */
export function engineTuning(dev, s) {
  const { printKind, jetsTuning, fluidTuning } = s;
      return printKind === 'jets' ? jetsTuning : fluidTuning;
}

/** Whether the engine lays its own first ink on a new piece (commitDomain: fluidGL.setDomain's `burst`). */
export function pieceBurst(dev, s) {
  const { printKind } = s;
        return printKind === 'fluid';
}

/**
 * Under a slider, whether the Jets' sources get a slack slice of their own between the piece's build and its upload
 * (runSliderSlackSlice: the staged rebuild's `needsJets`), so that the two builds never stack in one slice.
 */
export function jetsSlice(dev, s) {
  const { printKind } = s;
          return printKind === 'jets';
}

/** The specks afloat in the Jets (feedSpecks): on where the Jets run and the print has specks, and none at the lowest level. */
export function specksOn(dev, s) {
  const { jetsOn, JET_TUNE, hasTier, tier } = s;
    const on = jetsOn && JET_TUNE.specks > 0 && !(hasTier && tier >= 2);
  return on;
}

/**
 * No sparks from the jets at the lowest level (feedJets): 1 there, else 0. The loop stores the answer in
 * JET_TUNE.sparkOff, which jets.js reads, where the line stored it.
 */
export function sparkOff(dev, s) {
  const { hasTier, tier } = s;
      return hasTier && tier >= 2 ? 1 : 0;   // (none at the lowest level of quality: there every pass counts)
}

/**
 * The most taps of the shutter: the loop's own governor of them (fluidShutter), a rule with memory. Two late frames in
 * a row after a shuttered one take two taps off, down to `least`, and double the wait; `wait` such frames on time give
 * one back, up to `top`. Its memory is two records of the loop's: SHUT_MOST (late, fine, wait, and top and least,
 * which nothing changes) and fluidShutLog.most. The lever reads them in s and works the old lines on a copy of them in
 * `out`; both old names are bound to `out`, whose fields they share none of. The loop stores late, fine, wait and
 * most back where the lines stored them.
 */
export function shutterMostNext(dev, s, out) {
  const { was, p } = s;
  const SHUT_MOST = out, fluidShutLog = out;
  out.top = s.SHUT_MOST.top; out.least = s.SHUT_MOST.least; out.late = s.SHUT_MOST.late; out.fine = s.SHUT_MOST.fine; out.wait = s.SHUT_MOST.wait;
  out.most = s.fluidShutLog.most;
    if (was && was.shut && p && !p.fresh && p.div > 0) {
      if (p.gap > p.div) {
        SHUT_MOST.fine = 0;
        if (++SHUT_MOST.late >= 2) {
          SHUT_MOST.late = 0;
          if (fluidShutLog.most > SHUT_MOST.least) {
            fluidShutLog.most = Math.max(SHUT_MOST.least, fluidShutLog.most - 2);
            SHUT_MOST.wait = Math.min(14400, 2 * SHUT_MOST.wait);
          }
        }
      } else if (++SHUT_MOST.fine >= SHUT_MOST.wait) {
        SHUT_MOST.fine = 0;
        SHUT_MOST.late = 0;
        if (fluidShutLog.most < SHUT_MOST.top) fluidShutLog.most++;
      }
    }
  return out;
}

/**
 * Whether this frame's picture moved too little to be blurred (fluidShutter): under 1.0 px of travel with the fast
 * shutter, 0.75 without it. The loop then holds the last blur for a beat or two, or shows the frame sharp.
 */
export function belowBlur(dev, s) {
  const { px, fastShut } = s;
    if (!(px >= (fastShut ? 1.0 : 0.75))) {
      return true;
    }
  return false;
}

/**
 * How many taps this frame's blur has (fluidShutter): by how far the picture moved (px), under the most the shutter's
 * own governor allows (fluidShutLog.most: shutterMostNext) and the knob fluid.shutterTaps (knobCap, the level's), and
 * under the fast shutter with a cap by device: 6 on a phone, 8 on a tablet. The phone is the view's flag (the loop's
 * isPhoneGl); the tablet is the loop's own reading of the browser (src/fluid-loop.js:319, which stays: it reads the
 * browser), handed in s as isTabletGl.
 */
export function shutterTaps(dev, s) {
  const isPhoneGl = dev.isPhone;
  const { knobCap, fluidShutLog, isTabletGl, fastShut, px } = s;
    const cap = Number.isFinite(knobCap) ? Math.min(fluidShutLog.most, knobCap) : fluidShutLog.most;
    const fastCap = isPhoneGl ? Math.min(cap, 6) : (isTabletGl ? Math.min(cap, 8) : cap);
    const taps = fastShut
      ? Math.max(2, Math.min(fastCap, Math.ceil(px / 2.2)))
      : Math.max(2, Math.min(cap, Math.max(3, Math.ceil(px / 3))));
  return taps;
}

export const LEVERS = Object.freeze({
  engineRetuning: {
    from: 'src/fluid-loop.js:392',
    dev: 'none',
    when: 'event',
    reads: ['printKind', 'jetsTuning', 'fluidTuning'],
    // (the two records stand in by a name each: the lever hands one on and looks into neither)
    edges: { printKind: ['jets', 'fluid', 'waves'], jetsTuning: ['the Jets\' numbers'], fluidTuning: ['the Fluid\'s numbers'] },
    odd: '',
  },
  engineTuning: {
    from: 'src/fluid-loop.js:495',
    dev: 'none',
    when: 'view',
    reads: ['printKind', 'jetsTuning', 'fluidTuning'],
    edges: { printKind: ['jets', 'fluid', 'waves'], jetsTuning: ['the Jets\' numbers'], fluidTuning: ['the Fluid\'s numbers'] },
    odd: 'the same choice as engineRetuning (392), written again here; and again, each in an arm the print has chosen already, at 437, 545, 1600 and 1606',
  },
  pieceBurst: {
    from: 'src/fluid-loop.js:499',
    dev: 'none',
    when: 'view',
    reads: ['printKind'],
    edges: { printKind: ['fluid', 'jets', 'waves'] },
    odd: '',
  },
  jetsSlice: {
    from: 'src/fluid-loop.js:599',
    dev: 'none',
    when: 'event',
    reads: ['printKind'],
    edges: { printKind: ['jets', 'fluid', 'waves'] },
    odd: '',
  },
  specksOn: {
    from: 'src/fluid-loop.js:740',
    dev: 'none',
    when: 'frame',
    reads: ['jetsOn', 'JET_TUNE', 'JET_TUNE.specks', 'hasTier', 'tier'],
    edges: { jetsOn: [false, true], JET_TUNE: [{ specks: -1 }, { specks: 0 }, { specks: 1 }, { specks: 5 }], hasTier: [false, true], tier: [0, 1, 2, 3] },
    odd: '',
  },
  sparkOff: {
    from: 'src/fluid-loop.js:830',
    dev: 'none',
    when: 'frame',
    reads: ['hasTier', 'tier'],
    edges: { hasTier: [false, true], tier: [0, 1, 2, 3] },
    odd: 'the lowest level is asked by the same test three times in the loop, each in its own words: here, for the specks (740, specksOn), and for the pencil\'s sparks (1265, brushSparksOff); and this answer reaches the jets by a field of a module record (jets.js TUNE) written every step',
  },
  shutterMostNext: {
    from: 'src/fluid-loop.js:895-910',
    dev: 'none',
    when: 'frame',
    reads: ['was', 'was.shut', 'p', 'p.fresh', 'p.div', 'p.gap', 'SHUT_MOST', 'SHUT_MOST.top', 'SHUT_MOST.least', 'SHUT_MOST.late', 'SHUT_MOST.fine', 'SHUT_MOST.wait', 'fluidShutLog', 'fluidShutLog.most'],
    edges: {
      was: [null, { shut: false }, { shut: true }],
      // (a pace: fresh or not, its division around 0, and a gap below, at and above it)
      p: [null, ...[false, true].flatMap((fresh) => [-1, 0, 1, 2].flatMap((div) => [div - 1, div, div + 1].map((gap) => ({ fresh, div, gap }))))],
      // (late around the 2 it counts to; the wait as it starts and around the half of 14400 it doubles up to; fine
      // from nothing to the wait)
      SHUT_MOST: [0, 1, 2].flatMap((late) => [240, 7199, 7200, 7201].flatMap((wait) => [0, wait - 2, wait - 1, wait].map((fine) => ({ top: 8, least: 3, late, fine, wait })))),
      fluidShutLog: [2, 3, 4, 5, 6, 7, 8, 9].map((most) => ({ shut: 0, apart: 0, most })),
    },
    odd: 'the wait only grows: each step down doubles it, up to 14400 frames, and nothing in the loop makes it shorter again, nor sets the most back (resetFluidState keeps SHUT_MOST and fluidShutLog.most across loads and prints); a governor of the quality outside the governor, which it never tells (only fluidShutter().most shows it)',
  },
  belowBlur: {
    from: 'src/fluid-loop.js:976',
    dev: 'none',
    when: 'frame',
    reads: ['px', 'fastShut'],
    edges: { px: [0, 0.74, 0.75, 0.76, 0.9, 1.0, 1.1, 5, NaN], fastShut: [false, true] },
    odd: '',
  },
  shutterTaps: {
    from: 'src/fluid-loop.js:992-996',
    dev: 'dev',
    when: 'frame',
    reads: ['knobCap', 'fluidShutLog', 'fluidShutLog.most', 'isTabletGl', 'fastShut', 'px'],
    edges: {
      // (the knob's values and none; and 9, beside the 8 the tablet's cap compares with, which neither the knob nor the
      // most reaches: the odd below)
      knobCap: [undefined, NaN, 0, 2, 4, 6, 8, 9],
      fluidShutLog: [3, 4, 5, 6, 7, 8, 9].map((most) => ({ shut: 0, apart: 0, most })),
      isTabletGl: [false, true],
      fastShut: [false, true],
      px: [0, 1, 2.2, 4.4, 4.5, 6, 6.5, 6.6, 6.7, 9, 9.5, 12, 13.2, 15, 17.6, 18, 21, 24, 30],
    },
    odd: 'the tablet\'s cap changes nothing: Math.min(cap, 8) where cap is never over 8 (the most is at most SHUT_MOST.top, 8, and the knob\'s largest value is 8), and isTabletGl has no other reader; the device caps hold under the fast shutter only, the other arm takes cap alone',
  },
});
