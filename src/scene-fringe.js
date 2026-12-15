// A steep edge lit from 2x2 fragment derivatives can turn into a chain of
// bright pairs aligned to the GPU's even texel grid. Compare the two pixel
// phases along a short strip. Smooth ramps and broad ridges don't qualify.
// No extra readback. Each existing RGB sample has one spare alpha byte.
import { FRINGE_CONTRAST } from '../tools/jerk-daily/lib/fringe.mjs';

export const SCENE_FRINGE_GLSL = `
float fringeTile(int k, int phase) {
  ivec2 size = textureSize(uCurr, 0);
  // One tile per cell of the grid, shifted each frame. Stay inside
  // the rendered texture, starting on even scene texels in both axes.
  vec2 shift = fract(float(phase) * vec2(0.75487766, 0.56984029));
  vec2 cell = (vec2(k % 16, k / 16) + shift) / 16.0;
  ivec2 first = ivec2(cell * vec2(size - 16)) / 2 * 2;
  ivec2 across = (phase & 1) == 0 ? ivec2(1, 0) : ivec2(0, 1);
  int aligned = 0, other = 0;
  float peak = 0.0;
  for (int y = 0; y < 16; y++) {
    ivec2 p = first + across.yx * y;
    float a = 0.0, b = 0.0, c = 0.0;
    vec2 best = vec2(0.0);
    for (int x = 0; x < 16; x++) {
      vec3 rgb = texelFetch(uCurr, p + across * x, 0).rgb;
      float d = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
      // b and c are the bright pair, a and d are the flanks.
      if (x >= 3) {
        float rise = min(b, c) - max(a, d) - abs(b - c);
        if ((x & 1) == 0) best.x = max(best.x, rise);
        else best.y = max(best.y, rise);
      }
      a = b; b = c; c = d;
    }
    peak = max(peak, best.x);
    if (best.x >= ${FRINGE_CONTRAST}.0 / 255.0) aligned++;
    if (best.y >= ${FRINGE_CONTRAST}.0 / 255.0) other++;
  }
  return aligned >= 3 && aligned >= 2 * other + 2 ? peak : 0.0;
}`;
