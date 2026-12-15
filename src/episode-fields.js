// GPU workload fields from src/skip-log.js at 59d80f4f, lines 189–190,
// 848–858, 909–910, 926–933 and 964–965. The order of reads matters
// for live painter getters. Keep the field's reset and update rules together.
function peak(card, key, previous) {
  const n = Number(card[key]);
  return Number.isFinite(n) && n > previous ? n : previous;
}

function positiveSize(card, key, previous) {
  return Number.isFinite(Number(card[key])) && Number(card[key]) > 0
    ? Math.round(Number(card[key])) : previous;
}

// A child or a pass can turn off mid-episode. Its zero is a real reading.
function nonnegative(card, key, previous) {
  return Number.isFinite(Number(card[key])) && Number(card[key]) >= 0
    ? Math.round(Number(card[key])) : previous;
}

export const FIELDS = Object.freeze({
  fboPasses: peak,
  drawCalls: peak,
  simRes: positiveSize,
  dyeRes: positiveSize,
  childActive: (card, key, previous) => Boolean(card[key]) || previous,
  childRes: nonnegative,
  cuspCount: nonnegative,
  bloomLevels: nonnegative,
  shutTaps: (card, key, previous) => Math.max(previous, nonnegative(card, key, previous)),
  renderW: positiveSize,
  renderH: positiveSize,
});
const keys = Object.keys(FIELDS);

export function resetCard(values = {}) {
  for (const key of keys) values[key] = key === 'childActive' ? false : 0;
  return values;
}

export function sampleCard(values, card) {
  for (const key of keys) values[key] = FIELDS[key](card, key, values[key]);
}
