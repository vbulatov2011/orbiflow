// ziprail.js — where the thumb of Zip it up's rail stands, and which step, how far through it, that is.
//
// Until Sat 12 Dec 2026 the rail had a place for each whole step and none between, so a patch with one pair to zip
// (the orbifold ×) had two: his note of that day, 21:35, "the animation is there, but the scroll bar doesn't work ...
// it only lets me select the first or the last one ... I can't scroll using my pencil". Now the hand stops a step
// anywhere on its way. Round each whole step the thumb holds it over a few px, so that the tidy picture, its words
// and its address are easy to land on; between two of them the way is even.

/** Half of the stretch that holds a whole step, in px of the rail, and the most of a step it may take on either side. */
export const HOLD_PX = 5, HOLD_MOST = 0.2;
/** That half, in steps, on a rail whose steps are `stepPx` long (a rail that is not laid out yet: a tenth of a step). */
export const holdOf = (stepPx) => (stepPx > 0 ? Math.min(HOLD_MOST, HOLD_PX / stepPx) : HOLD_MOST / 2);

const within = (x, n) => Math.max(0, Math.min(n, Number(x) || 0));

/** The thumb at p (0 .. n, in steps) -> how far the zipping is (0 .. n). */
export function zipAt(p, n, hold) {
  const q = within(p, n), k = Math.floor(q), f = q - k;
  return f <= hold ? k : f >= 1 - hold ? k + 1 : k + (f - hold) / (1 - 2 * hold);
}
/** And back: where the thumb stands for it. */
export function thumbOf(x, n, hold) {
  const q = within(x, n), k = Math.floor(q), f = q - k;
  return f > 0 ? k + hold + f * (1 - 2 * hold) : k;
}

// A step's motion is a row of phases, [{ seconds, rest }]. A phase counts on the rail for as long as it plays; a rest
// (the moment the finished picture is left to be looked at) shows nothing new, and counts for nothing.
const lengthOf = (ph) => (ph.rest ? 0 : Math.max(0, ph.seconds));
const totalOf = (row) => row.reduce((s, ph) => s + lengthOf(ph), 0);

/** `part` (0 .. 1) of the way through a step -> { i, u }: its phase i, u of the way through that one. null: no motion. */
export function phaseAt(row, part) {
  const total = totalOf(row);
  if (!(total > 0)) return null;
  let left = within(part, 1) * total, at = null;
  for (let i = 0; i < row.length; i++) {
    const len = lengthOf(row[i]);
    if (!len) continue;
    at = { i, u: Math.min(1, left / len) };
    if (left < len) return at;
    left -= len;
  }
  return { i: at.i, u: 1 };
}
/** And back: how far through the step its phase i is at u. */
export function partAt(row, i, u) {
  const total = totalOf(row);
  if (!(total > 0)) return 0;
  let done = 0;
  for (let j = 0; j < i; j++) done += lengthOf(row[j]);
  return Math.min(1, (done + lengthOf(row[i]) * within(u, 1)) / total);
}
