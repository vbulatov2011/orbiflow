// plan-pane.js — the plan of the pane's picture: which of its painters draws a frame, in what order they are tried,
// what stands when none of them can, and what #c2 keeps over the one that drew. src/disc.js (D.draw) carries it out;
// the painters are rows of one registry (src/pane-painters.js), and this module names them (ROWS).
//
// Until the painters' lane P2 (docs/reports/refactor/design/spec-painters.md, section 2) these were conditions inside
// D.draw's four worlds, between the painters' bodies. His words of Sun 13 Dec 2026: "The 706 places to decide how to
// draw frame is too much. It needs to be centralized". Each condition is here as it stood at BASE, word for word; the
// move changed no frame (test/plan-pane.test.js sets each against the old lines, cut from git at BASE).
//
// This file imports nothing but the plan of the Pattern pane, and touches no canvas, no GL, no DOM and no clock.

/** The commit whose lines of src/disc.js the plan is cut from: the painters' lane P2 branched from it. */
export const BASE = '8ac5eda9';

const done = Object.freeze;

/**
 * The pane's painters, by name: `path` is the word D.renderPath() answers and the telemetry keeps when the row drew,
 * `layer` where it draws ('c2', the pane's own 2D canvas; 'gl', chain-gl's canvas).
 *   bad         a bad orbifold's diagram                       sphere-2d   the sphere's charts, painted in 2D
 *   2d          the plane's picture on #c2                     flat-2d     a flat surface in a chart other than the plane
 *   pool        the 2D shutter's picture, shown as it is when the shutter could not take it
 *   sphere-gl   the sphere in GL (chain-gl's renderSphere)     folding     the folding pass (domain-gl.js)
 *   strands-gl  chain-gl's strands, weaves and commas          mesh        a print's own mesh through chain-gl's shutter
 *   2d-blur     a picture painted in 2D, through chain-gl's shutter
 *   reproject   the last picture moved (chain-gl's reproject)
 */
export const ROWS = done({
  bad: done({ name: 'bad', path: '2d', layer: 'c2' }),
  'sphere-2d': done({ name: 'sphere-2d', path: '2d', layer: 'c2' }),
  '2d': done({ name: '2d', path: '2d', layer: 'c2' }),
  'flat-2d': done({ name: 'flat-2d', path: '2d', layer: 'c2' }),
  pool: done({ name: 'pool', path: '2d', layer: 'c2' }),
  'sphere-gl': done({ name: 'sphere-gl', path: 'sphere-gl', layer: 'gl' }),
  folding: done({ name: 'folding', path: 'domain-gl', layer: 'gl' }),
  'strands-gl': done({ name: 'strands-gl', path: 'chain-gl', layer: 'gl' }),
  mesh: done({ name: 'mesh', path: '2d-blur', layer: 'gl' }),
  '2d-blur': done({ name: '2d-blur', path: '2d-blur', layer: 'gl' }),
  reproject: done({ name: 'reproject', path: 'reproj', layer: 'gl' }),
});
