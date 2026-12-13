// draw-outline.js — a line of ink that lets the ground through, as its outline.
//
// Why it exists: the painter strokes a line whose width changes along it as paths a width's step apart, and each
// path's round ends lie over the next one's. Ink that hides what is under it shows nothing of that. Ink that lets
// the ground through showed it three ways (Sun 13 Dec 2026, on ∗237 in the half-plane, one line half as strong):
//   - a bead at every step, twice as strong as the line;
//   - a line that got brighter as it got thinner, towards the edge of the picture, where the steps come closest and
//     every stretch is a path of its own: 0.89 where the ink was mixed at 0.50;
//   - and, once the line was laid as four-sided pieces, a row of ticks along it: the gap two pieces leave on the
//     outside of a bend, three tenths of a pixel wide, at every bend.
//
// So the line is laid as pieces of one path, which the canvas fills once however they lie over each other: a
// four-sided piece for each stretch, as wide at each end as the line is there; a three-sided one in the gap on the
// outside of a slight bend; a round at each end of the line, and at a bend too sharp for the three-sided piece.
// Every piece goes round the same way: under the canvas's rule a piece that went round the other way would cut a
// hole in the pieces under it.
//
// The width is the line's own at every point, however thin. A line thinner than a pixel is not made wider and
// fainter, as a stroked one is: its strength would then be another, it would be another path, and where two such
// paths lie over each other the ink is stronger than it was mixed. The fill makes a thin piece as faint as it is
// thin by itself.

const TAU = 2 * Math.PI;

/** A line this wide or wider (px) has round ends, and a round at a sharp bend. */
export const SOLID_PX = 0.75;
/**
 * The gap on the outside of a bend, px across at the line's edge: from SHEER_GAP_PX on it is filled with a
 * three-sided piece, from SHEER_ROUND_PX on with a round.
 */
export const SHEER_GAP_PX = 0.03, SHEER_ROUND_PX = 0.3;

/**
 * The maker of outlines. `begin(path)` names the path the pieces go into (anything with moveTo, lineTo and arc);
 * `to(x, y, w)` is the next point of the line, joined to the one before, the line `w` px wide there; `end()` ends
 * the line at the last point given, and the next `to` begins another.
 */
export function createOutline() {
  let P = null, have = false, px = 0, py = 0, pw = 0, segs = 0, enx = 0, eny = 0, bent = false;
  const round = (x, y, r) => { P.moveTo(x + r, y); P.arc(x, y, r, 0, TAU); };
  return {
    begin(path) { P = path; have = false; segs = 0; bent = false; },
    to(x, y, w) {
      if (have) {
        const h0 = 0.5 * pw, h1 = 0.5 * w, dx = x - px, dy = y - py, L = Math.hypot(dx, dy);
        if (!segs && pw >= SOLID_PX) round(px, py, h0);
        if (L > 1e-3) {
          const nx = -dy / L, ny = dx / L;
          if (bent) {
            const gap = h0 * (Math.abs(nx - enx) + Math.abs(ny - eny));
            if (gap > SHEER_ROUND_PX) round(px, py, h0);
            else if (gap > SHEER_GAP_PX) {
              // (the outside of the bend is the side the line turns away from)
              if (enx * ny - eny * nx > 0) { P.moveTo(px, py); P.lineTo(px - h0 * enx, py - h0 * eny); P.lineTo(px - h0 * nx, py - h0 * ny); }
              else { P.moveTo(px, py); P.lineTo(px + h0 * nx, py + h0 * ny); P.lineTo(px + h0 * enx, py + h0 * eny); }
            }
          }
          P.moveTo(px + nx * h0, py + ny * h0); P.lineTo(px - nx * h0, py - ny * h0); P.lineTo(x - nx * h1, y - ny * h1); P.lineTo(x + nx * h1, y + ny * h1);
          enx = nx; eny = ny; bent = true;
        }
        segs++;
      }
      px = x; py = y; pw = w; have = true;
    },
    end() {
      // (the line's round end; a point that stood alone is that round, whatever its width)
      if (have && (!segs || pw >= SOLID_PX)) round(px, py, 0.5 * pw);
      have = false; segs = 0; bent = false;
    },
  };
}
