// layers.js — a print laid in layers (klein-prints.js): what every painter of strands asks of a collar.
//
// A collar is a list with one entry for each feature (prints.js). A print of flat tones needs more than that: a cell
// in three tones, a pair of pants' two hexagons in two, lines over all of it. So a collar may say `layers: true` and
// `own: n`, and carry more entries after the n features' own. An entry there is a list of strands like any other, with:
//   of    the feature whose copies it is laid at, and whose rims and choosing it shares (a feature's own entry: itself)
//   tile  2 y + par: it is laid at every tile of that kind in the scene (tree.js), not at a feature. With `Ci`, the
//         way from a tile's own middle to the frame its strands are in, and `at`, the middle there
//   ink   the colour in place of the feature's: '#rrggbb', or the theme's 'ink', 'ground' or 'edge'
//   mix   [towards, t]: that colour mixed towards 'ground', 'edge', 'ink', 'light' (the lighter of the ground and the
//         ink, whichever the theme) or 'dark' (the theme's edge, dark in both)
// The painters draw the entries from the last to the first, so what lies under is listed after what lies over it:
// the fills after the features' own entries, which keep the lines.
//
// One strand may be several shapes filled as one (`parts`: a list of closed strands), so that the pieces of a tile
// are one mesh and one draw.

import { mul, apply } from './hyp.js';

const HEX = /^#[0-9a-f]{6}$/i;
const chan = (hex, s) => (parseInt(hex.slice(1), 16) >> s) & 255;

/** Two colours mixed, t of b in a, as '#rrggbb'. What is no such colour is given back as it is. */
export function mixInk(a, b, t) {
  if (!HEX.test(a) || !HEX.test(b)) return a;
  const ch = (s) => Math.round(chan(a, s) * (1 - t) + chan(b, s) * t).toString(16).padStart(2, '0');
  return '#' + ch(16) + ch(8) + ch(0);
}

const luma = (hex) => (HEX.test(hex) ? 0.2126 * chan(hex, 16) + 0.7152 * chan(hex, 8) + 0.0722 * chan(hex, 0) : 0);

/** The theme's colours as the entries name them: { ground, edge, ink }, each '#rrggbb' (what is not, by the theme). */
export function palOf(ground, edge, ink, dark) {
  const ok = (c, d) => (typeof c === 'string' && HEX.test(c) ? c : d);
  return { ground: ok(ground, dark ? '#172220' : '#f3faf8'), edge: ok(edge, dark ? '#0c1211' : '#1d1d24'), ink: ok(ink, dark ? '#e8e8ee' : '#22222a') };
}

/** One of the theme's colours by its name: pal is palOf's. */
function anchorOf(pal, name) {
  if (name === 'light') return luma(pal.ink) > luma(pal.ground) ? pal.ink : pal.ground;
  if (name === 'dark') return pal.edge;
  return pal[name] || name;
}

/** The colour an entry is drawn in: the feature's own (`own`), unless the entry says another (`ink`, `mix`). */
export function inkOf(got, own, pal) {
  if (!got || (got.ink === undefined && got.mix === undefined)) return own;
  let c = got.ink === undefined ? own : anchorOf(pal, got.ink);
  if (got.mix) c = mixInk(c, anchorOf(pal, got.mix[0]), got.mix[1]);
  return c;
}

/** How many entries of a collar a painter walks: the features' own (n of them), and the layers after them. */
export const layersTop = (collar, n) => (collar && collar.layers ? Math.max(n, collar.length) : n);
/** How many entries of a collar are features' own: all of them, unless it is laid in layers. */
export const ownLength = (collar) => (collar ? (collar.layers && collar.own !== undefined ? collar.own : collar.length) : 0);
/** How many of the entries a painter walks are features' own. */
export const ownTop = (collar, n) => (collar && collar.layers && collar.own !== undefined ? Math.min(n, collar.own) : n);
/** The feature an entry belongs to; -1 for an entry laid tile by tile. */
export const featureOf = (got, f) => (got.tile !== undefined ? -1 : got.of === undefined ? f : got.of);

const NONE = [];
const KEPT = new WeakMap();

/**
 * The copies of an entry laid tile by tile: [{ T, p }] for the tiles of its kind among `tiles`, a scene's walk
 * (pattern.js: scene().tiles). T takes the entry's strands to the picture, p is the tile's middle there. Kept for as
 * long as the walk is: the tiles themselves are written over by the next walk, so the page asks once as soon as a
 * scene is made (primeTiles).
 */
export function tileCopies(tiles, got) {
  if (!tiles || !tiles.length || got.tile === undefined) return NONE;
  let by = KEPT.get(tiles);
  if (!by) KEPT.set(tiles, by = new Map());
  let list = by.get(got.tile);
  if (list) return list;
  list = [];
  const y = got.tile >> 1, par = got.tile & 1, Ci = got.Ci, at = got.at;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (t.y !== y || t.par !== par) continue;
    const T = t.M ? t.M.slice() : mul(t.Mc, Ci);
    list.push({ T, p: apply(T, at) });
  }
  by.set(got.tile, list);
  return list;
}

/** Make the copies of every entry of `collar` that is laid tile by tile, now, while `tiles` is the walk just made. */
export function primeTiles(tiles, collar) {
  if (!tiles || !collar || !collar.tiled) return;
  for (let f = 0; f < collar.length; f++) if (collar[f] && collar[f].tile !== undefined) tileCopies(tiles, collar[f]);
}

/** The shapes of a filled strand: itself, or its `parts`. */
export const partsOf = (poly) => (poly && poly.parts ? poly.parts : [poly]);

/**
 * The features' own entries and their layers as one collar. own: [entry | null] by feature; under: [layer] in the
 * order they are to be painted in (the first lies lowest). Each layer has `of` or `tile` already.
 */
export function layered(own, under) {
  const out = own.slice();
  for (let i = under.length - 1; i >= 0; i--) out.push(under[i]);
  out.layers = true;
  out.own = own.length;
  if (under.some((x) => x && x.tile !== undefined)) out.tiled = true;
  return out;
}
