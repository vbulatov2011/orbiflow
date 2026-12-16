// Measure repeated contours in a Jets screenshot. A long band can belong
// to the flow itself. Compare like views before and after a change. This
// is a description of pixels, never a diagnosis or a pass/fail threshold.
// node tools/lib/jet-bands.mjs before.png after.png
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from './png.mjs';

// Native screenshot pixels. Follow each RGB channel separately so that,
// for example, a blue ridge needn't cross a luminance threshold.
const STEP = 8, SWING = 8;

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

/** Profiles run down columns and across rows spaced STEP pixels apart.
 * Count each profile once even if more than one channel has a match. */
export function measureJetBands({ width, height, rgba }) {
  const counts = { width, height, profileStepPx: STEP, profiles: 0, matched: 0, longestSpanPx: 0, longest: null };
  for (const vertical of [true, false]) {
    const length = vertical ? height : width, span = vertical ? width : height;
    const stride = vertical ? 4 * width : 4, s = new Float32Array(length);
    const matched = new Set();
    for (let c = 0; c < 3; c++) {
      let previous = [];
      for (let line = 0; line < span; line += STEP) {
        if (!c) counts.profiles++;
        const base = c + 4 * line * (vertical ? 1 : width), current = [];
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
  return counts;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const path of process.argv.slice(2)) console.log(JSON.stringify(measureJetBands(decodePng(readFileSync(path)))));
}
