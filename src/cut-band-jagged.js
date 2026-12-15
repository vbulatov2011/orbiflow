// n-1214-131537. At the foot of a highlighted neck two different meshes
// overlap. If the neck is in front at both ends of a sector but behind
// halfway along, yellow reaches into the neck in a tooth. Measure how far
// it reaches across the projected edge. Only sampled on a settled frame.
const planeCache = new WeakMap();

// The stage's convex icosphere in ball-local coordinates, n·x <= 1.
function ballPlanes(mesh) {
  if (planeCache.has(mesh)) return planeCache.get(mesh);
  const { pos: p, idx } = mesh, planes = new Float64Array(idx.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const u = p[b] - p[a], v = p[b + 1] - p[a + 1], w = p[b + 2] - p[a + 2];
    const x = p[c] - p[a], y = p[c + 1] - p[a + 1], z = p[c + 2] - p[a + 2];
    const nx = v * z - w * y, ny = w * x - u * z, nz = u * y - v * x;
    const d = nx * p[a] + ny * p[a + 1] + nz * p[a + 2];
    planes[i] = nx / d; planes[i + 1] = ny / d; planes[i + 2] = nz / d;
  }
  planeCache.set(mesh, planes);
  return planes;
}

function measure(band, vertices, mesh, eye, project, width, height, dpr, covered) {
  const { base, sectors, c, R, dir, cos } = band;
  const ex = (eye[0] - c[0]) / R, ey = (eye[1] - c[1]) / R, ez = (eye[2] - c[2]) / R;
  // Only front planes near the join can cut these short rays. The largest
  // face of the settled mesh spans <0.09 radians, the overlap 0.008.
  const all = ballPlanes(mesh), near = [];
  for (let i = 0; i < all.length; i += 3) {
    const x = all[i], y = all[i + 1], z = all[i + 2];
    if (Math.abs(x * dir[0] + y * dir[1] + z * dir[2] - cos) > 0.11) continue;
    const d = x * ex + y * ey + z * ez - 1;
    if (d > 0) near.push(x, y, z, d);
  }
  if (!near.length) return null;
  const point = (j, u, v) => {
    // Barycentric sample of the two triangles actually sent by revolve.
    const a = 12 * (base + j), b = 12 * (base + (j + 1) % sectors), stride = 12 * sectors;
    const f = Math.max(0, u + v - 1), p = [];
    for (let k = 0; k < 3; k++) p[k] = (1 - u - v + f) * vertices[a + k] + (u - f) * vertices[b + k]
      + (v - f) * vertices[a + k + stride] + f * vertices[b + k + stride];
    const x = (p[0] - c[0]) / R, y = (p[1] - c[1]) / R, z = (p[2] - c[2]) / R;
    const length = Math.hypot(ex - x, ey - y, ez - z);
    if (x * ex + y * ey + z * ez - 1 < 0.15 * length) return null;
    const q = project(p);
    if (!q || !(q.x > 0 && q.y > 0 && q.x < width && q.y < height)) return null;
    // Along the ray from p toward the eye the ball ends at the first
    // front plane. Negative depth means the neck covers it.
    let t = Infinity;
    for (let i = 0; i < near.length; i += 4) {
      const h = 1 - (near[i] * x + near[i + 1] * y + near[i + 2] * z);
      const den = near[i + 3] + h;
      if (den > 0) t = Math.min(t, h / den);
    }
    const depth = t * length;
    if (!Number.isFinite(depth) || Math.abs(depth) > 0.012 || Math.abs(depth) < 0.00002) return null;
    // FS_BALL discards the hole. Test the actual hit, not the patch
    // point: the displacement matters in a view along the tangent.
    const X = x + t * (ex - x), Y = y + t * (ey - y), Z = z + t * (ez - z);
    if (X * dir[0] + Y * dir[1] + Z * dir[2] >= cos * Math.hypot(X, Y, Z)) return null;
    return covered(p, band) ? null : { x: q.x, y: q.y, behind: depth > 0 };
  };

  let visible = 0, teeth = 0, peak = 0;
  for (let j = 0; j < sectors; j++) {
    const left = point(j, 0.06, 0), right = point(j, 0.94, 0);
    if (!left || !right || left.behind !== right.behind) continue;
    const dx = right.x - left.x, dy = right.y - left.y, span = Math.hypot(dx, dy);
    if (span * dpr < 4) continue;
    // A recessed skirt cannot make the old tooth at this seam. Count
    // coverage only if the whole sampled span clears the depth test.
    if (left.behind) {
      if (point(j, 0.5, 0)?.behind) visible++;
      continue;
    }
    visible++;
    for (const v of [0.85, 0.65, 0.45, 0.25]) {
      const mid = point(j, 0.5, v);
      if (!mid?.behind) continue;
      const px = Math.abs(dx * (mid.y - left.y) - dy * (mid.x - left.x)) / span;
      peak = Math.max(peak, px);
      if (px * dpr >= 0.5) teeth++;
      break;
    }
  }
  return visible < 3 ? null : { peak, teeth };
}

export function cutBandStats(bands, vertices, mesh, eye, project, width, height, dpr, covered) {
  let checked = 0, jagged = 0, handleEnds = 0, jaggedEnds = 0, maxPx = 0;
  for (const band of bands) {
    const hit = measure(band, vertices, mesh, eye, project, width, height, dpr, covered);
    if (!hit) continue;
    checked++;
    if (band.port) handleEnds++;
    if (hit.teeth >= 3) {
      jagged++;
      if (band.port) jaggedEnds++;
    }
    maxPx = Math.max(maxPx, hit.peak);
  }
  return checked ? { checked, jagged, handleEnds, jaggedEnds, maxPx: Math.round(100 * maxPx) / 100 } : null;
}
