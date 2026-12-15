// Shared by the collector, note reader and daily archive. No I/O or Node dependencies.
const dragTime = ms => Number.isFinite(ms) && ms >= 0 && ms <= 600000;
const dispatchTime = (ms, dispatch) => dragTime(dispatch) && dispatch <= ms;

// actualMs ends at submission. Old builds substituted the dispatch time
// for a missing input timestamp and reported a zero dispatch delay.
export function dragSubmission(ms, dispatchMs) {
  if (!dragTime(ms)) return 'submission timing unknown';
  if (!dispatchTime(ms, dispatchMs)) return `${ms} ms to submission (timing origin unknown)`;
  if (dispatchMs === 0) return `${ms} ms to submission (0 ms recorded to dispatch, timing origin unknown on older builds)`;
  return `${ms} ms from the first move to submission (${dispatchMs} ms to dispatch, ` +
    `${Number((ms - dispatchMs).toFixed(2))} ms after dispatch)`;
}

// Discard coordinates and pointer ids. A click also has a drag trace, so
// require displacement or a measured camera response before counting it.
export function dragEvidence(r) {
  const inputs = new Set();
  // The dispatch delay must come from the same row as the longest
  // submission measurement. Independent maxima cannot be subtracted.
  const dragSubmitMs = {}, dragResponseOnlyMs = {};
  const dragDispatchMs = {}, dragResponseOnlyDispatchMs = {};
  const pointers = ['mouse', 'pen', 'touch'];
  const add = p => { if (pointers.includes(p)) inputs.add(p); };
  const record = (moving, p, ms, dispatch) => {
    if (!pointers.includes(p) || !dragTime(ms)) return;
    const times = moving ? dragSubmitMs : dragResponseOnlyMs;
    const delays = moving ? dragDispatchMs : dragResponseOnlyDispatchMs;
    if (times[p] > ms || (times[p] === ms && delays[p] != null)) return;
    times[p] = ms;
    if (dispatchTime(ms, dispatch)) delays[p] = dispatch;
    else delete delays[p];
  };
  if (Array.isArray(r.trace)) {
    for (const step of r.trace) {
      if (step?.cancelled) continue;
      if (step?.op === 'pointer-motion' && step.kind === 'drag' && Number.isInteger(step.events) && step.events >= 0) {
        // The camera can respond after a seal or on a stationary second
        // contact. No move here means no evidence of a new drag.
        if (step.events > 0) add(step.ptr);
        if (step.target === 'pattern')
          record(step.events > 0, step.ptr, step.actualMs, step.ms);
        continue;
      }
      if (step?.op !== 'drag') continue;
      if ((Number.isFinite(step.actualMs) && step.actualMs >= 0) ||
          ([step.x0, step.y0, step.x1, step.y1].every(Number.isFinite) &&
            (step.x0 !== step.x1 || step.y0 !== step.y1))) {
        add(step.ptr);
        if (!step.target || step.target === 'pattern') record(true, step.ptr, step.actualMs, step.ms);
      }
    }
  } else {
    if (Array.isArray(r.dragInputs)) r.dragInputs.forEach(add);
    for (const p of inputs) record(true, p, r.dragSubmitMs?.[p], r.dragDispatchMs?.[p]);
    for (const p of pointers) record(false, p, r.dragResponseOnlyMs?.[p], r.dragResponseOnlyDispatchMs?.[p]);
  }
  return { ...(inputs.size && { dragInputs: [...inputs] }), ...(Object.keys(dragSubmitMs).length && { dragSubmitMs }),
    ...(Object.keys(dragDispatchMs).length && { dragDispatchMs }),
    ...(Object.keys(dragResponseOnlyMs).length && { dragResponseOnlyMs }),
    ...(Object.keys(dragResponseOnlyDispatchMs).length && { dragResponseOnlyDispatchMs }) };
}
