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

const NONE = done([]);
const SPHERE_GL = done(['sphere-gl']);

/**
 * Which world draws a frame, and, for the bad orbifold and the sphere, the rows its walk asks in turn (`tries`: the
 * first that draws ends it) and the row that draws when none of them could (`last`); `under` is the row of a print
 * that paints under the pane, none yet. The two planes' rows are planned once D.draw has shown their scene: here they
 * have their world alone (tries and last null).
 * Facts (v): kind ('H', 'E', 'S', 'B'); euclidChart (D's); isFluid (a fluid's canvas is under the pane);
 * sphereCanonScene (the sphere's scene for chain-gl is in hand); chainReady (chain-gl is there and ready);
 * rendersSphere (chain-gl draws spheres).
 */
export function planPane(v) {
  // ---- Thurston bad orbifolds ('B'): lifted-cover holonomy obstruction diagram (src/disc.js:565 at BASE)
  if (v.kind === 'B') return done({ world: 'bad', tries: NONE, last: 'bad', under: null });
  // ---- Spherical orbifolds ('S'): 3D globe (orthographic), Stereographic, or Peirce Quincuncial (:568): drawn by
  // chain-gl where it can, and no fluid's canvas is under the pane (:639); else painted in 2D
  if (v.kind === 'S') return done({ world: 'sphere', tries: !v.isFluid && v.sphereCanonScene && v.chainReady && v.rendersSphere ? SPHERE_GL : NONE, last: 'sphere-2d', under: null });
  // ---- a flat surface in a chart other than the plane (:604); else the hyperbolic plane, or the flat one
  if (v.kind === 'E' && v.euclidChart !== 'plane') return done({ world: 'projected', tries: null, last: null, under: null });
  return done({ world: 'plane', tries: null, last: null, under: null });
}

/**
 * What #c2 keeps over the picture a GL row drew: 'rim', its rim alone (kept from the frame before where its key is the
 * same), or 'full', the marks, names and the rest laid over the picture.
 * The sphere (d): skipMarksDraw (the marks are off, or in chain-gl's shutter with the picture), hasNamesS (a name is
 * shown) (src/disc.js:664 at BASE).
 */
export function planOverlay(world, d) {
  if (world === 'sphere') return d.skipMarksDraw && !d.hasNamesS ? 'rim' : 'full';
  throw new Error(`plan-pane: no overlay is planned for the world ${world}`);
}
