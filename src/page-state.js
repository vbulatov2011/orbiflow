// page-state.js — the page's state: one table of its fields (PAGE), and the six records made from it
// (createPageState), which the page hands its parts whole as `page`.
//
// Why (docs/reports/skips-ghosts-refactors, request r2; the spec, docs/reports/refactor/design/spec-state.md, section 1
// and lane F): src/page.js keeps its state in top-level `let`s and hands each to its parts as a getter or a setter, a key
// of a bag for each. Here each piece of that state is one row, in one of six records (view, choice, hand, figure,
// layout, pane, as the trial split them), so that a part can read `page.hand.glide` and write `page.pane.dirty2 = true`
// where it called getGlide() and setDirty2(true). A new piece of state is one row here.
//
// A row: `rec`, its record; `from`, the line of src/page.js at BASE that declares its `let`; `init`, its first value
// (the literal page.js starts it as; undefined where page.js computes it, as it goes on doing where it stands). The rows
// are those `node tools/state-move.mjs table` prints, line for line, in its order.
//
// createPageState(src?): the six records, each sealed (a field cannot be added or taken away), frozen together (a record
// cannot be added, taken away or replaced).
//   * With src, page.js's façade (an object holding a getter and a setter over each of its `let`s), each field is src's
//     own accessor for it: a read or a write through a record is a call of that accessor, so of the `let` behind it. A
//     row src holds no getter and setter for throws, and so does anything src holds that is no row.
//   * Without src, each field starts as its row's init; an array is a copy of its own, made for each state.
//
// The rule of this file: it imports nothing, and runs nothing until it is asked (tools/state-move.mjs and the page tape
// load it to read the table). test/page-state.test.js holds it, and `node tools/state-move.mjs table --check` holds its
// rows to the table of tools/lib/state-move.mjs over src/page.js.

/** The commit every `from` below is a line of (git show <BASE>:src/page.js). */
export const BASE = '25ee6ed';

/** One row a field: { rec, from, init }, frozen, each array frozen with it. */
export const PAGE = frozen({
  m: { rec: 'view', from: 'src/page.js:131', init: null },
  feats: { rec: 'view', from: 'src/page.js:132', init: [] },
  featAt: { rec: 'view', from: 'src/page.js:132', init: undefined },   // computed: new Map()
  chartKind: { rec: 'view', from: 'src/page.js:554', init: undefined },   // computed: chartOf(initHref)
  uhpAngle: { rec: 'view', from: 'src/page.js:554', init: 0 },
  riemannView: { rec: 'view', from: 'src/page.js:570', init: undefined },   // computed: defaultRiemannView('wallpaper')
  lpPanY: { rec: 'view', from: 'src/page.js:570', init: 0 },
  patZoom: { rec: 'view', from: 'src/page.js:175', init: 1 },
  home: { rec: 'view', from: 'src/page.js:164', init: undefined },   // computed: ORIGIN.slice()
  gone: { rec: 'view', from: 'src/page.js:164', init: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
  trip: { rec: 'view', from: 'src/page.js:170', init: 0 },
  moves: { rec: 'view', from: 'src/page.js:170', init: 0 },
  movedAt: { rec: 'view', from: 'src/page.js:171', init: 0 },
  sel: { rec: 'choice', from: 'src/page.js:135', init: [] },
  pv: { rec: 'choice', from: 'src/page.js:135', init: null },
  active: { rec: 'choice', from: 'src/page.js:163', init: null },
  printWant: { rec: 'choice', from: 'src/page.js:231', init: undefined },   // computed: HOME_PRINT
  marksHis: { rec: 'choice', from: 'src/page.js:235', init: null },
  openCut: { rec: 'choice', from: 'src/page.js:835', init: null },
  glide: { rec: 'hand', from: 'src/page.js:163', init: null },
  pendingSlide: { rec: 'hand', from: 'src/page.js:140', init: null },
  slideUntil: { rec: 'hand', from: 'src/page.js:141', init: 0 },
  slideRestTimer: { rec: 'hand', from: 'src/page.js:141', init: 0 },
  probe: { rec: 'hand', from: 'src/page.js:163', init: null },
  probedSlideId: { rec: 'hand', from: 'src/page.js:163', init: null },
  goCaught: { rec: 'hand', from: 'src/page.js:163', init: false },
  twisting: { rec: 'hand', from: 'src/page.js:162', init: null },
  twistOff: { rec: 'hand', from: 'src/page.js:162', init: 0 },
  zKeyHeld: { rec: 'hand', from: 'src/page.js:175', init: false },
  inTick: { rec: 'hand', from: 'src/page.js:314', init: false },
  lastPanAddrAt: { rec: 'hand', from: 'src/page.js:314', init: -Infinity },
  lastWheelAt: { rec: 'hand', from: 'src/page.js:314', init: -Infinity },
  lastInputAt: { rec: 'hand', from: 'src/page.js:314', init: 0 },
  lastGestureTouch: { rec: 'hand', from: 'src/page.js:314', init: false },
  L: { rec: 'figure', from: 'src/page.js:133', init: null },
  now3: { rec: 'figure', from: 'src/page.js:133', init: null },
  phases: { rec: 'figure', from: 'src/page.js:134', init: [] },
  phaseAt: { rec: 'figure', from: 'src/page.js:134', init: 0 },
  layoutStale: { rec: 'figure', from: 'src/page.js:139', init: false },
  eyeAt: { rec: 'figure', from: 'src/page.js:313', init: null },
  eyeSeen: { rec: 'figure', from: 'src/page.js:313', init: null },
  guestEye: { rec: 'figure', from: 'src/page.js:313', init: null },
  guestFrame: { rec: 'figure', from: 'src/page.js:313', init: null },
  guestFigure: { rec: 'figure', from: 'src/page.js:313', init: null },
  guestOpaque3: { rec: 'figure', from: 'src/page.js:313', init: false },
  cuffSet: { rec: 'figure', from: 'src/page.js:801', init: false },
  zipSteps: { rec: 'figure', from: 'src/page.js:876', init: 1 },
  addrQuiet: { rec: 'figure', from: 'src/page.js:715', init: 0 },
  mainTab: { rec: 'layout', from: 'src/page.js:680', init: 'pattern' },
  decomposing: { rec: 'layout', from: 'src/page.js:681', init: undefined },   // computed: !workEl
  toy: { rec: 'layout', from: 'src/page.js:835', init: false },
  toyAsked: { rec: 'layout', from: 'src/page.js:835', init: false },
  addrLast: { rec: 'layout', from: 'src/page.js:1818', init: null },
  dirty2: { rec: 'pane', from: 'src/page.js:139', init: true },
  dirty3: { rec: 'pane', from: 'src/page.js:139', init: true },
  sc: { rec: 'pane', from: 'src/page.js:139', init: null },
  scStale: { rec: 'pane', from: 'src/page.js:139', init: true },
  scOnlyLines: { rec: 'pane', from: 'src/page.js:139', init: false },
  scMoves: { rec: 'pane', from: 'src/page.js:139', init: -1 },
  scKey: { rec: 'pane', from: 'src/page.js:139', init: '' },
  tagsSeeded: { rec: 'pane', from: 'src/page.js:139', init: false },
  collar: { rec: 'pane', from: 'src/page.js:137', init: null },
  collarFor: { rec: 'pane', from: 'src/page.js:137', init: '' },
  collarFast: { rec: 'pane', from: 'src/page.js:141', init: false },
  sharpAnchor: { rec: 'pane', from: 'src/page.js:138', init: null },
  cutInkCached: { rec: 'pane', from: 'src/page.js:142', init: '#0f766e' },
  flagsSnap: { rec: 'pane', from: 'src/page.js:297', init: undefined },   // computed: getFlags()
  knobsSnap: { rec: 'pane', from: 'src/page.js:297', init: undefined },   // computed: getKnobs()
});

/** The records, in the order of their first rows: view, choice, hand, figure, layout, pane. */
const RECORDS = Object.freeze([...new Set(Object.values(PAGE).map((row) => row.rec))]);

/**
 * The page's state: six sealed records frozen together. With src (page.js's façade), each field is src's getter and
 * setter for it, and a row src lacks them for, or a name of src that is no row, throws; without, each field holds its
 * row's init (an array a copy of its own).
 */
export function createPageState(src) {
  if (src !== undefined && (src === null || typeof src !== 'object')) throw new TypeError('createPageState: src is page.js\'s façade, an object of accessors, or nothing');
  const records = {};
  for (const rec of RECORDS) records[rec] = {};
  for (const [name, row] of Object.entries(PAGE)) {
    const record = records[row.rec];
    if (src === undefined) {
      record[name] = Array.isArray(row.init) ? row.init.slice() : row.init;
      continue;
    }
    const d = Object.getOwnPropertyDescriptor(src, name);
    if (!d || typeof d.get !== 'function' || typeof d.set !== 'function') throw new Error(`createPageState: no accessor for ${name}, a row of ${row.rec} (the façade holds a getter and a setter for every row of PAGE)`);
    Object.defineProperty(record, name, { get: d.get, set: d.set, enumerable: true });
  }
  if (src !== undefined) {
    for (const key of Reflect.ownKeys(src)) if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(PAGE, key)) throw new Error(`createPageState: the façade holds ${String(key)}, which is no row of PAGE`);
  }
  for (const rec of RECORDS) Object.seal(records[rec]);
  return Object.freeze(records);
}

/** The table frozen through: each row, and each array a row starts a field as. */
function frozen(table) {
  for (const row of Object.values(table)) {
    if (Array.isArray(row.init)) Object.freeze(row.init);
    Object.freeze(row);
  }
  return Object.freeze(table);
}
