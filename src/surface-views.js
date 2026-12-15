// surface-views.js: which other drawings of a surface the page knows (pure: no page, no GL).
//
// The Surface pane draws every surface in one manner: a sphere with handles, cross-caps and mirrors on it. Some
// surfaces have a famous drawing of their own. His ask, Sat 12 Dec 2026, 21:33: "I want to have a button in the surface
// view which ... if it's a famous surface ... tries to give me a choice among other known representations", and Sun
// 13 Dec, 08:44: "additional surface views and then keep filling them out."
//
// To fill out: write the drawing's charts (surface-shapes.js), list it here under the surface it is a drawing of, and
// name it. test/surface-views.test.js counts every drawing's handles, cross-caps and rims on its mesh and holds it to
// the line it is listed on: a drawing cannot be listed under a surface it is not.

import { SHAPES } from './surface-shapes.js';

/**
 * The drawings of each surface, by its handles (o), rims (*) and cross-caps (x), in the order the board shows them.
 * Not here: *, ** and *x. The page's own figure of each already is its familiar drawing (a dome, a cylinder, a Möbius
 * band: round-plate.js, tube.js), and a second one beside it would be the same thing twice. (surface-shapes.js has a
 * disc, an annulus and a Möbius band all the same: the mesh's counting is tried on them.)
 */
const DRAWINGS = {
  'o0*0x1': ['boy', 'roman'],      // x, the projective plane
  'o0*0x2': ['bottle'],            // xx, the Klein bottle
  'o1*0x0': ['torus'],             // o
  'o1*2x0': ['strange'],           // o**: "the following strange surface", The Symmetries of Things, p. 104
  'o0*2x1': ['eight'],             // **x: "this strange-looking surface", p. 106
};

/** What each drawing is called. */
export const DRAWING_NAMES = {
  boy: 'Boy’s surface',
  roman: 'Roman surface',
  bottle: 'Klein bottle',
  torus: 'Torus',
  strange: 'The strange surface',
  eight: 'Figure-eight hole',
};

/**
 * The surface that a signature's features lie on: { handles, cross, rims, bare, key }. sig: what model.js sigOf or
 * signature.js parseSignature gives. A handle beside a cross-cap is two cross-caps more (the classification's own
 * rule), so every surface has one key. bare: nothing lies on it, no cone point, no corner, no open end. null: no
 * surface at all (a bad orbifold).
 */
export function surfaceOf(sig) {
  if (!sig || sig.bad || sig.kind === 'B') return null;
  const mirrors = sig.mirrors || [], rims = mirrors.length;
  let handles = sig.handles || 0, cross = sig.cross || 0;
  if (cross > 0) { cross += 2 * handles; handles = 0; }
  const bare = !(sig.orders && sig.orders.length) && mirrors.every((c) => !c || !c.length) && !sig.funnels && !sig.halfFunnels && !sig.frieze && !sig.rosette;
  return { handles, cross, rims, bare, key: `o${handles}*${rims}x${cross}` };
}

/**
 * The other drawings of the surface of this signature: [{ id, name }], none where the page knows none. A drawing is of
 * the bare surface: where cone points, corners or open ends lie on it, the figure alone can show where (nothing marks
 * them on a drawing yet), and none is offered.
 */
export function drawingsOf(sig) {
  const s = surfaceOf(sig);
  if (!s || !s.bare) return [];
  return (DRAWINGS[s.key] || []).filter((id) => SHAPES[id]).map((id) => ({ id, name: DRAWING_NAMES[id] || id }));
}

/** Every drawing that is listed, with the surface it is listed under: [{ id, key }]. (The test.) */
export const listed = () => Object.entries(DRAWINGS).flatMap(([key, ids]) => ids.map((id) => ({ id, key })));

const count = (n, one, many) => (n === 1 ? `a ${one}` : `${['no', 'one', 'two', 'three', 'four', 'five', 'six'][n] || n} ${many}`);
/** What the page's own figure of this surface is: "Sphere with a handle and two mirrors". */
export function figureName(sig) {
  const s = surfaceOf(sig);
  if (!s) return 'The figure';
  const parts = [];
  if (s.handles) parts.push(count(s.handles, 'handle', 'handles'));
  if (s.cross) parts.push(count(s.cross, 'cross-cap', 'cross-caps'));
  if (s.rims) parts.push(count(s.rims, 'mirror', 'mirrors'));
  if (!parts.length) return 'Sphere';
  return 'Sphere with ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]);
}
