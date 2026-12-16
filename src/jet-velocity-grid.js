import { DEVICE_PREDICATES } from './device-profile.js';
import { fullGrids } from './plan-fluid.js';

// A narrow cone or mirror wedge can squeeze its nozzle below a velocity cell,
// even when the dye grid looks fine. At the folded nozzle the Poincaré metric
// is q.z + 1. Aim for four samples across its diameter along the coarser axis.
// Compute once at domain commit, including copies made for colour and time.
export function jetVelocityGrid(domain, set) {
  if (domain?.kind !== 'H' || !set?.jets || domain.hasFunnel || domain.cusps?.length
      || !domain.walls?.length || domain.walls.length >= 12) return null;
  const half = domain.domHalf ? Math.max(...domain.domHalf) : domain.rBox;
  // On compact pieces the same grid spans less than a unit of the
  // Poincaré disc. Keep its lower cost, especially during fast pans.
  if (!(half >= 0.5)) return null;
  let required = 0, radius = Infinity;
  for (const jet of set.jets) {
    if (jet.kind !== 'cone' && jet.kind !== 'corner') continue;
    if (!(jet.radius > 0 && jet.radius < 0.75 * jet.base)) continue;
    const n = 4 * half * (jet.q?.[2] + 1) / jet.radius;
    if (!Number.isFinite(n) || n <= 160) continue;
    required = Math.max(required, n);
    radius = Math.min(radius, jet.radius);
  }
  return required ? { res: required > 224 ? 256 : 224, radius } : null;
}

export function jetVelocityRes(dev, s, grid, base) {
  if (!grid || !DEVICE_PREDICATES.desktopHighNoTouch(dev) || !fullGrids(dev, s)
      || s.displayFilter === 'bilinear' || s.stepRate === 2) return base;
  return Math.max(base, grid.res);
}

// At the centre of a zoom window a cell is 4 * halfR / res hyperbolic units.
// At closer zooms the ordinary projection already resolves the nozzle.
export function needsFineProjection(radius, halfR, res) {
  return radius > 0 && radius * res < 6 * halfR;
}
