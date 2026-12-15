// pane-painters.js — the pane's painters, one row each, in one registry: src/disc.js makes it (D.painters) and adds a
// row for every painter it has; D.draw's walk asks a row by its name to draw. The registry chooses nothing: which row
// is tried, in what order, and what stands when none can, is src/plan-pane.js's.
//
// Until the painters' lane P2 (docs/reports/refactor/design/spec-painters.md, section 2) each painter was a body inside
// one of D.draw's four worlds, and the word the telemetry keeps for it (`renderPath`) was written as a string where it
// drew. A row holds both: its body, and its name, path and layer (src/plan-pane.js ROWS).
//
// A ROW is a plain record of eight fields:
//   name      its name in ROWS ('folding', 'strands-gl', 'sphere-gl', '2d', ...)
//   path      the word D.renderPath() answers and the telemetry keeps when it drew: '2d', '2d-blur', 'chain-gl',
//             'domain-gl', 'sphere-gl' or 'reproj'
//   layer     where it draws: 'c2' (the pane's own 2D canvas), 'gl' (chain-gl's canvas), 'under' (a canvas under them)
//   caps()    whether it can draw at all, asked with no effect (a GL painter: whether its engine is ready)
//   draw(o, f)  its body: true where it drew (or, for the last row of a world, did its part), false where it could
//             not; `o` is D.draw's options, `f` the frame's record (src/disc.js)
//   drew      what it drew, as its engine says (chain-gl's blurInfo, the folding pass's answer), or null
//   warm      its warmer, or null
//   release   what lets its engine go, or null
// A row knows its engine, and never another row.

export const ROW_FIELDS = Object.freeze(['name', 'path', 'layer', 'caps', 'draw', 'drew', 'warm', 'release']);
export const PATHS = Object.freeze(['2d', '2d-blur', 'chain-gl', 'domain-gl', 'sphere-gl', 'reproj']);
export const LAYERS = Object.freeze(['c2', 'gl', 'under']);

/** What a row lacks of the shape above: a list of words, empty where it is whole. */
export function checkRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return ['a row is a record'];
  const faults = [];
  for (const k of Object.keys(row)) if (!ROW_FIELDS.includes(k)) faults.push(`${String(row.name)}: no row has a field ${k}`);
  if (typeof row.name !== 'string' || !row.name) faults.push('a row has a name');
  if (!PATHS.includes(row.path)) faults.push(`${String(row.name)}: its path ${String(row.path)} is none of ${PATHS.join(', ')}`);
  if (!LAYERS.includes(row.layer)) faults.push(`${String(row.name)}: its layer ${String(row.layer)} is none of ${LAYERS.join(', ')}`);
  for (const k of ['caps', 'draw']) if (typeof row[k] !== 'function') faults.push(`${String(row.name)}: ${k} is a function`);
  for (const k of ['drew', 'warm', 'release']) if (row[k] !== null && typeof row[k] !== 'function') faults.push(`${String(row.name)}: ${k} is a function or null`);
  return faults;
}

/** A registry of rows: add (refused where a row is not whole, or its name is taken), get (by name), list (in order). */
export function createPainters() {
  const rows = new Map();
  return {
    add(row) {
      const faults = checkRow(row);
      if (faults.length) throw new Error(`pane-painters: ${faults.join('; ')}`);
      if (rows.has(row.name)) throw new Error(`pane-painters: a row ${row.name} is there already`);
      rows.set(row.name, row);
      return row;
    },
    get(name) {
      const row = rows.get(name);
      if (!row) throw new Error(`pane-painters: no row ${String(name)}`);
      return row;
    },
    list() { return [...rows.values()]; },
  };
}
