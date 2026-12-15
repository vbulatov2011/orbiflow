// Shared by the sender, the Worker and replay. A path is one contact,
// including press and release. Never replay a prefix as a completed turn.
export const MAX_TOUCH_POINTS = 224;
export const validTouchPair = id => Number.isSafeInteger(id) && id > 0 && id <= 1000000;

export function validTouchPath(step) {
  if (step?.op !== 'drag' || step.ptr !== 'touch' || (step.target != null && step.target !== 'pattern')
      || !validTouchPair(step.touchPair) || (step.touchSlot !== 0 && step.touchSlot !== 1)
      || !Number.isInteger(step.t) || step.t < 0 || step.t > 86400000
      || !Number.isInteger(step.dt) || step.dt < 0 || step.dt > 600000) return false;
  const path = step.touchPath;
  if (!Array.isArray(path) || path.length < 2 || path.length > MAX_TOUCH_POINTS) return false;
  let last = 0;
  for (const row of path) {
    if (!Array.isArray(row) || row.length !== 3) return false;
    const [ms, x, y] = row;
    if (!Number.isInteger(ms) || ms < last || ms > step.dt ||
        !Number.isFinite(x) || x < 0 || x > 1 || !Number.isFinite(y) || y < 0 || y > 1) return false;
    last = ms;
  }
  return path[0][0] === 0 && last === step.dt;
}

// Give a complete pair space or leave its two summaries explicitly
// unplayable. A lift can arrive in a different episode from the press.
export function limitTouchPaths(trace) {
  const pairs = new Map();
  for (const step of trace) {
    if (step.op !== 'drag' || !step.touchPair) continue;
    if (!pairs.has(step.touchPair)) pairs.set(step.touchPair, []);
    pairs.get(step.touchPair).push(step);
  }
  let left = MAX_TOUCH_POINTS;
  for (const members of pairs.values()) {
    if (members.length === 2 && members[0].touchSlot !== members[1].touchSlot && members.every(validTouchPath)
        && Math.max(members[0].t, members[1].t) < Math.min(members[0].t + members[0].dt, members[1].t + members[1].dt)) {
      const n = members[0].touchPath.length + members[1].touchPath.length;
      if (n <= left) { left -= n; continue; }
    }
    for (const step of members) delete step.touchPath;
  }
}
