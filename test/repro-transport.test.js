// Replay evidence across transport budgets, trace support and older app builds.
// Synthetic records only. The app runner uses an in-memory clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createReproRunner } from '../src/repro.js';
import { formatReproReport, recordingResult, sanitizeEpisodeFixture } from '../tools/repro-episode.mjs';

const trim = { v: 1, reason: 'request', originalBytes: 79000, traceDropped: 1, swipesDropped: 2,
  anomaliesDropped: 3, popsDropped: 4, skipsDropped: 5 };
const ep = { id: 'fixture', durationMs: 100, frames: 6, skips: 4, trace: [{ op: 'idle', t: 0, dt: 100 }] };
const replay = (episode, options = {}) => {
  let now = 0;
  return createReproRunner({
    now: () => now,
    requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); },
  }).run(episode, { mount: false, settleAfterMs: 0, ...options });
};

test('finishing all remaining actions cannot make a trimmed recording complete', async () => {
  const original = await replay(ep);
  assert.equal(original.parity, 'full');
  assert.equal(recordingResult(ep, original), original);
  const metadataOnly = { v: 1, reason: 'outbox', originalBytes: 410000, traceDropped: 0, swipesDropped: 0,
    anomaliesDropped: 0, popsDropped: 0, skipsDropped: 0 };
  for (const recording of [{ ...ep, diagnostics: { transportTrim: trim } }, { ...ep, transportTrim: metadataOnly }]) {
    const result = await replay(recording);
    assert.equal(result.status, 'done');
    assert.deepEqual(result.executedActions, original.executedActions);
    assert.equal(result.parity, 'partial');
    assert.equal(result.partial, true);
    assert.match(result.partialReason, /recording trimmed/);
    assert.equal(recordingResult(recording, result).partialReason, result.partialReason);
  }
});

test('transport trimming preserves caps and unsupported inputs', async () => {
  const recording = { ...ep, diagnostics: { transportTrim: trim } };
  const capped = await replay(recording, { maxDurationMs: 25 });
  assert.match(capped.partialReason, /capped at 25 ms.*recording trimmed/);
  const unsupported = await replay({ ...recording, trace: [{ op: 'unknown-input' }] });
  assert.equal(unsupported.parity, 'unsupported');
  assert.equal(unsupported.missingOp, 'unknown-input');
  const report = formatReproReport(1, 1, recording, unsupported);
  assert.match(report, /UNSUPPORTED/);
  assert.match(report, /PARTIAL REPLAY/);
});

test('CLI text, JSON and saved fixtures retain only validated recording omissions even on old bundles', () => {
  const old = { status: 'done', parity: 'full', partial: false };
  for (const reason of ['request', 'outbox']) {
    const transportTrim = { ...trim, reason, extra: 'discard-me' };
    for (const raw of [{ ...ep, diagnostics: { transportTrim } }, { ...ep, transportTrim }]) {
      const fixture = sanitizeEpisodeFixture(raw);
      const json = JSON.stringify(recordingResult(fixture, old));
      const result = JSON.parse(json);
      assert.equal(result.parity, 'partial');
      assert.equal(result.partial, true);
      assert.deepEqual(result.transportTrim, { ...trim, reason });
      const report = formatReproReport(1, 1, raw, old);
      assert.match(report, /done\/partial/);
      assert.match(report, /79000 bytes.*trace 1, swipes 2, anomalies 3, pops 4, skips 5/);
      assert.ok(report.includes('recording trimmed (' + reason + ')'));
      assert.match(report, /does NOT clear device report/);
      assert.doesNotMatch(JSON.stringify(fixture) + report + json, /discard-me/);
    }
  }
  for (const change of [{ reason: 'discard-me' }, { traceDropped: 'discard-me' }, { skipsDropped: -1 }, { v: 2 }]) {
    const malformed = { ...ep, diagnostics: { transportTrim: { ...trim, ...change } } };
    assert.equal(recordingResult(malformed, old), old);
    assert.doesNotMatch(JSON.stringify(sanitizeEpisodeFixture(malformed)), /discard-me/);
  }
});
