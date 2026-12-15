// The account and the canvas are cumulative since reset. Episode skips can
// be smaller. A canvas command is evidence of submission, not presentation.
export function createSkipMeterAudit(state) {
  let canvas, since, writes = 0, maxWaitMs = 0;
  const elapsed = at => Math.round(Math.max(0, at - since) * 10) / 10;
  function cancelPending() {
    since = undefined;
  }
  function resetWindow() {
    cancelPending();
    writes = maxWaitMs = 0;
  }
  function reset() {
    resetWindow();
    canvas = undefined;
  }
  function changed(from, to, at) {
    if (to < from) { reset(); return; } // The clock can reopen without a new generation.
    if (to === from) return;
    if (state() !== 'on' || to === canvas) { since = undefined; return; }
    since ??= at; // Several losses can share one scheduled write.
  }
  function submitted(value, at) {
    canvas = value;
    if (since === undefined) return;
    if (state() === 'on') {
      writes++;
      maxWaitMs = Math.max(maxWaitMs, elapsed(at));
    }
    since = undefined;
  }
  function snapshot(account, at) {
    const mode = state();
    if (mode !== 'on') since = undefined;
    return { mode, account, writes,
      ...(mode === 'on' && canvas !== undefined && { canvas }),
      ...(writes && { maxWaitMs }),
      ...(since !== undefined && canvas !== account && { pendingMs: elapsed(at) }) };
  }
  return { reset, resetWindow, cancelPending, changed, submitted, snapshot };
}
