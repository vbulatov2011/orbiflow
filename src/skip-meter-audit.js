// The account and the canvas are cumulative since reset. Episode skips can
// be smaller. A canvas command is evidence of submission, not presentation.
export function createSkipMeterAudit(state) {
  let canvas, since, writes = 0, maxWaitMs = 0;
  let pendingFromEarlier = false, carriedWaitMs;
  const elapsed = at => Math.round(Math.max(0, at - since) * 10) / 10;
  function cancelPending() {
    since = undefined;
    pendingFromEarlier = false;
  }
  function resetWindow({ keepPending = false } = {}) {
    // Only a continuous visible view can finish the previous window's
    // wait. A new view, a new clock or time in the background ends it.
    if (keepPending && since !== undefined && state() === 'on') pendingFromEarlier = true;
    else cancelPending();
    carriedWaitMs = undefined;
    writes = maxWaitMs = 0;
  }
  function reset() {
    resetWindow();
    canvas = undefined;
  }
  function changed(from, to, at) {
    if (to < from) { reset(); return; } // The clock can reopen without a new generation.
    if (to === from) return;
    if (state() !== 'on' || to === canvas) { cancelPending(); return; }
    since ??= at; // Several losses can share one scheduled write.
  }
  function submitted(value, at) {
    canvas = value;
    if (since === undefined) return false;
    const visible = state() === 'on';
    const carried = visible && pendingFromEarlier;
    // At most one pending write can enter a reporting window. Never
    // charge that latency to the receiving gesture's own updates.
    if (carried) carriedWaitMs = elapsed(at);
    else if (visible) {
      writes++;
      maxWaitMs = Math.max(maxWaitMs, elapsed(at));
    }
    cancelPending();
    return carried;
  }
  function snapshot(account, at) {
    const mode = state();
    if (mode !== 'on') cancelPending();
    return { mode, account, writes,
      ...(mode === 'on' && canvas !== undefined && { canvas }),
      ...(writes && { maxWaitMs }),
      ...(carriedWaitMs !== undefined && { carriedWaitMs }),
      ...(since !== undefined && canvas !== account && { pendingMs: elapsed(at),
        ...(pendingFromEarlier && { pendingFromEarlier: true }) }) };
  }
  return { reset, resetWindow, cancelPending, changed, submitted, snapshot };
}
