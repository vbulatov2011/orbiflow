// Native screenshot or scene pixels. Follow each RGB channel separately so that,
// for example, a blue ridge needn't cross a luminance threshold.
import { BAND_STEP as STEP, BAND_GROUPS, BAND_LINES } from '../tools/jerk-daily/lib/bands.mjs';
const SWING = 8;

// Re-arm at a swing of 8/255. A plateau counts once and tiny reversals
// in a smooth ramp do not split a ridge.
function turns(s) {
  const points = [];
  let high = 0, low = 0, going = 0;
  for (let i = 1; i < s.length; i++) {
    if (s[i] > s[high]) high = i;
    if (s[i] < s[low]) low = i;
    if (going >= 0 && s[high] - s[i] >= SWING) {
      points.push(high); going = -1; low = i;
    } else if (going <= 0 && s[i] - s[low] >= SWING) {
      points.push(low); going = 1; high = i;
    }
  }
  if (going) points.push(going > 0 ? high : low);
  return points;
}

// Walk back from a much stronger edge, looking for three broad peaks
// with valleys between, or their photographic negative.
function ridges(s, p, i, direction) {
  const edge = p[i], far = p[i + direction];
  const end = edge + direction * Math.min(24, Math.abs(far - edge));
  const contrast = Math.abs(s[edge] - s[end]);
  if (contrast < 60) return null;
  const sign = Math.sign(s[edge] - s[end]), peaks = [], swings = [];
  for (let j = 2; j <= 6; j += 2) {
    const k = i - direction * j, at = p[k], before = p[k - 1], after = p[k + 1];
    const pitch = Math.abs(at - (peaks.at(-1) ?? edge));
    if (pitch < 12 || pitch > (j === 2 ? 100 : 72)) return null;
    const swing = Math.min(sign * (s[at] - s[before]), sign * (s[at] - s[after]));
    if (swing < SWING || swing > contrast / 2) return null;
    // A one- or two-pixel filament and its immediate neighbours can't
    // supply five consecutive pixels above half prominence.
    let left = at, right = at;
    while (left > before && sign * (s[at] - s[left - 1]) < swing / 2) left--;
    while (right < after && sign * (s[at] - s[right + 1]) < swing / 2) right++;
    if (right - left + 1 < 5) return null;
    peaks.push(at); swings.push(Math.round(swing));
  }
  return { edge, direction, sign, contrast: Math.round(contrast), peaks, swings };
}

function parallel(a, b) {
  const delta = a.edge - b.edge;
  return a.direction === b.direction && a.sign === b.sign && Math.abs(delta) <= 2 * STEP
    && a.peaks.every((p, i) => Math.abs(p - b.peaks[i] - delta) <= STEP);
}

// Only compare neighbours within one orientation and one contiguous strip.
function scan(counts, rgba, vertical, offset, length, span, stride, lineStride) {
  const s = new Float32Array(length);
  const matched = new Set();
  for (let c = 0; c < 3; c++) {
    let previous = [];
    for (let line = 0; line < span; line += STEP) {
      if (!c) counts.profiles++;
      const base = offset + c + (line / STEP) * lineStride, current = [];
      s[0] = rgba[base]; s[length - 1] = rgba[base + stride * (length - 1)];
      for (let k = 1, q = base + stride; k < length - 1; k++, q += stride) {
        s[k] = (rgba[q - stride] + rgba[q] + rgba[q + stride]) / 3;
      }
      const p = turns(s);
      // Seven prior extrema for the three ridges, one beyond the main edge.
      for (const d of [-1, 1]) for (let i = d > 0 ? 7 : 1; i < p.length - (d > 0 ? 1 : 7); i++) {
        const sample = ridges(s, p, i, d);
        if (!sample) continue;
        sample.start = line;
        for (const prev of previous) if (parallel(sample, prev)) sample.start = Math.min(sample.start, prev.start);
        current.push(sample);
        matched.add(line);
        if (line - sample.start > counts.longestSpanPx) {
          counts.longestSpanPx = line - sample.start;
          counts.longest = { axis: vertical ? 'column' : 'row', channel: 'RGB'[c], ...sample, line };
        }
      }
      previous = current;
    }
  }
  counts.matched += matched.size;
}

/** Profiles run down columns and across rows spaced STEP pixels apart.
 * Count each profile once even if more than one channel has a match. */
export function measureJetBands({ width, height, rgba }) {
  const counts = { width, height, profileStepPx: STEP, profiles: 0, matched: 0, longestSpanPx: 0, longest: null };
  for (const vertical of [true, false]) {
    const length = vertical ? height : width, span = vertical ? width : height;
    const stride = vertical ? 4 * width : 4;
    scan(counts, rgba, vertical, 0, length, span, stride, 4 * STEP * (vertical ? 1 : width));
  }
  return counts;
}

export const BAND_MAX = 1024;
const PROFILE_COUNT = BAND_LINES * BAND_GROUPS;
export const bandBytes = length => length * PROFILE_COUNT * 4;

// Keep only counts. The detailed coordinates and pixel values from the
// offline screenshot analysis never enter an episode.
export function measureBandSample(rgba) {
  const length = rgba.length / bandBytes(1);
  if (!Number.isInteger(length) || length < 320 || length > BAND_MAX) return null;
  const counts = { profiles: 0, matched: 0, longestSpanPx: 0 };
  for (let g = 0; g < BAND_GROUPS; g++) {
    scan(counts, rgba, g >= BAND_GROUPS / 2, g * length * BAND_LINES * 4, length, STEP * BAND_LINES, 4, length * 4);
  }
  const { profiles, matched, longestSpanPx } = counts;
  return { profiles, matched, longestSpanPx };
}

// Two horizontal and two vertical strips. The existing tile phase
// advances by nine on complete bursts. Shift the starts in both axes
// and sample adjacent native texels even at the edges of the texture.
export const SCENE_BANDS_GLSL = `
ivec2 bandTexel(int k, int phase) {
  ivec2 size = textureSize(uCurr, 0);
  int len = min(${BAND_MAX}, min(size.x, size.y));
  int groupId = k / (len * ${BAND_LINES});
  bool vertical = groupId >= ${BAND_GROUPS / 2};
  if (vertical) size = size.yx;
  vec2 shift = fract(float(phase) * vec2(0.75487766, 0.56984029)
    + float(groupId) * vec2(0.5, 0.38196601));
  ivec2 room = max(size - ivec2(len, ${1 + STEP * (BAND_LINES - 1)}), ivec2(0));
  ivec2 pos = ivec2(shift * vec2(room + 1))
    + ivec2(k % len, ((k / len) % ${BAND_LINES}) * ${STEP});
  return vertical ? pos.yx : pos;
}
`;
