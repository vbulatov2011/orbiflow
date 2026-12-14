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
//   - A line that hands its value to an effect (fluidGL.setTuning(…)) moves as its value, `return <the value>;`, and
//     the loop hands the lever's answer to the effect, which stays where it was.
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
});
