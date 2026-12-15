// frame-state.js — the frame's state: what the page's loop (src/page-loop.js) knows of the frame it is drawing, in one
// record made once with the loop (createFrameState), and the table of where each field came from (FRAME_STATE).
//
// Why (docs/reports/skips-ghosts-refactors, request r2, "one frame state: what the hand is doing, worked out once a
// frame"; the spec, docs/reports/refactor/design/spec-state.md, section 1 and lane G): "is the picture moving?" had at
// least eight answers in the loop, each worked out anew where it was needed. Their record is here, so that a tool can
// list it and a reader can find every form of the question in one table. The record's fields were the loop's own
// `fstate` literal, moved whole: the same names, in the same order, with the same first values (the meters read these
// names: src/page-fidelity.js, src/page-ui-input.js, src/page.js, through pageLoop.fstate).
//
// The rule of this file: it imports nothing, and names no window, document, clock or GL (the purity of
// tools/lib/plan-proof.mjs, rulesOf). It decides nothing about drawing, so it is no plan-*.js file.
//
// test/frame-state.test.js holds it: the record against the old literal (test/legacy/frame-state.mjs, cut from git at
// BASE), and FRAME_STATE against the lines it names.

/** The commit every `from` and `home` below is a line of (git show <BASE>:<file>). */
export const BASE = '0a3b838';

/**
 * The frame's state, as a table.
 *   fields     each field of the record, and the line of the loop's old `fstate` literal at BASE it was (`from`)
 *   stages     (empty: the stages that work out the frame's answers come one at a time)
 *   elsewhere  every other form of "is the picture moving?", each in its home (spec-state, section 5): `form` is the
 *              name it goes by there (a constant, a function, or the call it guards), `home` the lines at BASE
 */
export const FRAME_STATE = Object.freeze({
  fields: Object.freeze({
    hadSlide: Object.freeze({ from: 'src/page-loop.js:324' }),
    hadPhase: Object.freeze({ from: 'src/page-loop.js:325' }),
    fluidRunning: Object.freeze({ from: 'src/page-loop.js:326' }),
    fluidShutNow: Object.freeze({ from: 'src/page-loop.js:327' }),
    generatorDraw: Object.freeze({ from: 'src/page-loop.js:328' }),
    animating: Object.freeze({ from: 'src/page-loop.js:329' }),
    preScene: Object.freeze({ from: 'src/page-loop.js:330' }),
    moved0: Object.freeze({ from: 'src/page-loop.js:331' }),
    didMove: Object.freeze({ from: 'src/page-loop.js:332' }),
    zoomChanged: Object.freeze({ from: 'src/page-loop.js:333' }),
    zoomLogDelta: Object.freeze({ from: 'src/page-loop.js:334' }),
    motion: Object.freeze({ from: 'src/page-loop.js:335' }),
    keepMoving: Object.freeze({ from: 'src/page-loop.js:336' }),
    restSnap: Object.freeze({ from: 'src/page-loop.js:337' }),
    drewNonFluid2: Object.freeze({ from: 'src/page-loop.js:338' }),
    drewPattern2: Object.freeze({ from: 'src/page-loop.js:339' }),
    drewSurface3: Object.freeze({ from: 'src/page-loop.js:340' }),
    notifiedSurface3: Object.freeze({ from: 'src/page-loop.js:341' }),
    consumedInputSeq: Object.freeze({ from: 'src/page-loop.js:342' }),
    hasConsumedInputSeq: Object.freeze({ from: 'src/page-loop.js:343' }),
    fastCollar: Object.freeze({ from: 'src/page-loop.js:344' }),
    inLodStill: Object.freeze({ from: 'src/page-loop.js:345' }),
  }),
  stages: Object.freeze({}),
  elsewhere: Object.freeze([
    // the loop's own, until their stages come here: the gate's (beforeFrame), and the frame's end's (afterFrame)
    Object.freeze({ form: 'patAnim', home: 'src/page-loop.js:1230' }),
    Object.freeze({ form: 'isAutonomous', home: 'src/page-loop.js:1239' }),
    Object.freeze({ form: 'activeDraw', home: 'src/page-loop.js:1293' }),
    Object.freeze({ form: 'keepGoing', home: 'src/page-loop.js:1336' }),
    // draw2's four, each a stage of the pattern's plan: the sphere's rest; the moving overlay and the rest of a phase;
    // the fluid's rest, which may leave draw2 out of a frame. draw2 runs outside a frame too (an answer of it in this
    // record would be another moment's)
    Object.freeze({ form: 'restS', home: 'src/plan-pattern.js:156' }),
    Object.freeze({ form: 'movingOverlay', home: 'src/plan-pattern.js:173' }),
    Object.freeze({ form: 'rest', home: 'src/plan-pattern.js:174' }),
    Object.freeze({ form: 'restNow', home: 'src/plan-pattern.js:548' }),
    // the meters': still and idle, moving, a DRS snap during motion, a LOD or quality switch during motion, sliding
    Object.freeze({ form: 'isFidelitySteadyIdleNow', home: 'src/page-fidelity.js:174-180' }),
    Object.freeze({ form: 'isMovingNow', home: 'src/page-fidelity.js:215-218' }),
    Object.freeze({ form: 'duringMotion', home: 'src/page-fidelity.js:625' }),
    Object.freeze({ form: 'duringMotion', home: 'src/page-fidelity.js:632' }),
    Object.freeze({ form: 'slidingNow', home: 'src/page-fidelity.js:673' }),
    // asked outside a frame, where the frame's record holds another moment's answer: the governor's rest timer; the
    // warming's timers (asked from src/page-loop.js:816 and :1093); Play's warming; the Clocks' and Draw's pane; the
    // idle warming of src/page-ui-input.js
    Object.freeze({ form: 'noteRest', home: 'src/page-loop.js:416-417' }),
    Object.freeze({ form: 'planWarmDue', home: 'src/plan-pattern.js:529-531' }),
    Object.freeze({ form: 'schedulePlayWarm', home: 'src/page.js:1449,1452' }),
    Object.freeze({ form: 'paneAnimating', home: 'src/page.js:2054,2086' }),
    Object.freeze({ form: 'isWarmBusy', home: 'src/page-ui-input.js:698-710' }),
    // the fluid's hand (fluid.step), whose answers have one reader, the fluid's step; test/pebbles-3star3.test.js pins
    // both lines word for word in page-loop.js
    Object.freeze({ form: 'movingTouchNow', home: 'src/page-loop.js:1501' }),
    Object.freeze({ form: 'swipingNow', home: 'src/page-loop.js:1502' }),
  ]),
});

/**
 * The frame's state, made once with the loop: the loop's old `fstate` literal, its fields as they were at BASE (the
 * meters read them by these names; the record is one object for the loop's life, handed out as pageLoop.fstate).
 */
export function createFrameState() {
  return {
    hadSlide: false,
    hadPhase: false,
    fluidRunning: false,
    fluidShutNow: false,
    generatorDraw: null,
    animating: false,
    preScene: null,
    moved0: 0,
    didMove: false,
    zoomChanged: false,
    zoomLogDelta: 0,
    motion: null,
    keepMoving: false,
    restSnap: false,
    drewNonFluid2: false,
    drewPattern2: false,
    drewSurface3: false,
    notifiedSurface3: false,
    consumedInputSeq: 0,
    hasConsumedInputSeq: false,
    fastCollar: false,
    inLodStill: false,
  };
}
