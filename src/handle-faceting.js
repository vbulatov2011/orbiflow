// n-1214-130604. A round handle has a circle at every point of its
// centre line. gl3.tube joins just some of those rings by triangles.
// Look for a point of an intended circle sticking out beyond the whole
// projected mesh. This gives a lower bound on the missing silhouette in
// CSS pixels. No image readback and no judgement of other kinds of edges.
const AXES = 8;
const nx = Array.from({ length: AXES }, (_, i) => Math.cos(i * Math.PI / AXES));
const ny = Array.from({ length: AXES }, (_, i) => Math.sin(i * Math.PI / AXES));
const isHandle = t => t?.a?.kind === 'port' && t.b?.kind === 'port' && t.path?.length >= 3 && t.rho > 0;

export function handleSilhouetteError(tubes, verts, count, balls, beads, m, width, height) {
  if (!tubes?.some(isHandle) || !(count > 0 && width > 2 && height > 2) || !m) return null;
  const hw = width / 2, hh = height / 2;
  // The extreme of every projected triangle lies at one of its vertices.
  // Include even unrelated pieces and hidden triangles. They can only
  // make the test more conservative. Skip views crossing the eye plane.
  const high = new Float64Array(AXES).fill(-Infinity), low = new Float64Array(AXES).fill(Infinity);
  for (let i = 0; i < 12 * count; i += 12) {
    const x = verts[i], y = verts[i + 1], z = verts[i + 2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (!(w > 1e-6)) return null;
    const u = hw * (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
    const v = hh * (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    for (let k = 0; k < AXES; k++) {
      const d = nx[k] * u + ny[k] * v;
      if (d > high[k]) high[k] = d;
      if (d < low[k]) low[k] = d;
    }
  }
  let error = 0;
  for (let k = 0; k < AXES; k++) for (let sign = -1; sign <= 1; sign += 2) {
    // The screen line at that extreme is the plane a·p+b=0 in world
    // space. A point past it misses the silhouette by at least (a·p+b)/w.
    const d = sign > 0 ? high[k] : -low[k], u = nx[k] * hw * sign, v = ny[k] * hh * sign;
    const ax = u * m[0] + v * m[1] - d * m[3], ay = u * m[4] + v * m[5] - d * m[7];
    const az = u * m[8] + v * m[9] - d * m[11], b = u * m[12] + v * m[13] - d * m[15];
    const size = Math.hypot(ax, ay, az);
    // Separate draw calls. Use the whole ball even where it has a hole.
    const covers = s => ax * s.c[0] + ay * s.c[1] + az * s.c[2] + b + (s.R ?? s.r) * size >= 0;
    if (balls.some(covers) || beads.some(covers)) continue;
    for (const t of tubes) {
      if (!isHandle(t)) continue;
      const P = t.path, r = t.rho;
      for (let i = 1; i + 1 < P.length; i++) {
        const p = P[i], dc = ax * p[0] + ay * p[1] + az * p[2] + b;
        if (dc + r * size <= 0) continue;
        // At a path sample gl3.tube uses the secant through its neighbours
        // as tangent. Project the plane normal into that ring's plane.
        const prev = P[i - 1], next = P[i + 1];
        const tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
        const f = (ax * tx + ay * ty + az * tz) / (tx * tx + ty * ty + tz * tz);
        const rx = ax - f * tx, ry = ay - f * ty, rz = az - f * tz, len = Math.hypot(rx, ry, rz);
        if (!(len > 0 && dc + r * len > 0)) continue;
        const x = p[0] + rx * r / len, y = p[1] + ry * r / len, z = p[2] + rz * r / len;
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (!(w > 1e-6) || Math.abs(m[2] * x + m[6] * y + m[10] * z + m[14]) >= w
          || Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) >= w
          || Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) >= w) continue;
        error = Math.max(error, (dc + r * len) / w);
      }
    }
  }
  return Math.floor(error * 100) / 100;
}
