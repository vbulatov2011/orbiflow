// Sweep Pattern and Surface, all four edges, both event lists, positive,
// negative and unknown offsets, and the two prints with figure comparisons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { figureSample, matchingClips } from '../lib/notes.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { slim } from '../lib/telemetry.mjs';
import { viewportClips } from '../lib/viewport-clips.mjs';

const config = loadConfig(undefined, null);
const base = { id: 7, ts: Date.parse('2026-12-14T18:07:51Z'), frames: 60, primaryAction: 'drag',
  app: 'orbiflow', host: 'github-pages', sig: 'i*i', print: 'jets', chart: 'uhp', focused: true };
const visit = fields => ({ ...slim({ ...base, ...fields }, config), attended: true });
const read = (row, pane, edge) => matchingClips(row, { pane, edges: [edge], overflow: true });

test('both retained streams and already merged compact records agree on pane, edge and sign', () => {
  for (const pane of ['pattern', 'surface']) for (const edge of ['top', 'bottom', 'left', 'right']) {
    const other = pane === 'pattern' ? 'surface' : 'pattern';
    const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }[edge];
    const event = { kind: 'viewport-clip', tRelMs: 12, pane, edge, direction: 'overflow', source: 'canvas',
      offsetPx: 31, [edge + 'Px']: 31, [opposite + 'Px']: -31, extra: 'discard' };
    const clips = viewportClips({ popEvents: [event], anomalies: [event] });
    assert.equal(clips.length, 1);
    assert.equal(viewportClips({ popEvents: [event], anomalies: [event, event] }).length, 2);
    assert.equal(viewportClips({ popEvents: [event], anomalies: [{ ...event, [opposite + 'Px']: 2 }] }).length, 2);
    assert.doesNotMatch(JSON.stringify(clips), /discard|tRelMs/);
    for (const fields of [
      { popEvents: [event] }, { anomalies: [event] }, { popEvents: [event], anomalies: [event] },
      { viewportClips: clips, anomalies: [], popCauses: { 'viewport-clip': 1 } },
      { viewportClips: clips, anomalies: [event], popCauses: { 'viewport-clip': 1 } },
    ]) {
      const row = visit({ ...fields, frames: 0, pops: 1 });
      assert.deepEqual(row.viewportClips, clips);
      assert.deepEqual(slim(row, config).viewportClips, clips);
      assert.equal(read(row, pane, edge), 1);
      assert.equal(read(row, pane, opposite), 0);
      assert.equal(read(row, other, edge), 0);
    }
  }
});

test('a kind alone cannot identify a specific edge, and a second signed edge can report overflow', () => {
  const kind = 'viewport-clip';
  const probe = fields => returnMeasurement({ category: 'visual', symptoms: ['clipped'],
    text: 'On the Pattern view the bottom part is cut off.' }, null, [visit({ frames: 0, ...fields })], null);
  for (const fields of [{ popCauses: { [kind]: 1 } }, { anomalies: [{ kind }] },
    { popEvents: [{ kind, edge: 'bottom' }] }, { popEvents: [{ kind, pane: 'pattern' }] }]) {
    assert.equal(read(visit(fields), 'pattern', 'bottom'), 0);
    assert.equal(matchingClips(visit(fields), { edges: [] }), 1);
    assert.equal(probe(fields).episodeId, null);
  }
  const event = { kind, pane: 'pattern', edge: 'right', offsetPx: 40, rightPx: 40, bottomPx: 12 };
  assert.equal(probe({ popEvents: [event] }).episodeId, 7);
  assert.equal(probe({ popEvents: [{ ...event, bottomPx: -12 }] }).episodeId, null);
});

test('fullscreen figure readings require a confirmed Pattern pane, including across tab boundaries', () => {
  for (const print of ['clocks', 'scrolls']) {
    const pattern = 'k=oooo&print=' + print, surface = pattern + '&tab=surface';
    const full = { print, sig: 'oooo', chart: 'disc', mode: 'full', urlHash: pattern,
      ui: { mainTab: 'pattern' }, layoutChecks: 3, figureChecks: 34 };
    const reading = fields => visit({ ...full, ...fields });
    const measurement = row => returnMeasurement({ category: 'visual', symptoms: ['figure-loss'] }, null, [row], null);
    for (const row of [reading({}), reading({ reason: 'tab', startUrlHash: pattern, urlHash: surface,
      ui: { mainTab: 'surface' } })]) {
      assert.equal(figureSample(row).compared, true);
      assert.equal(measurement(row).episodeId, 7);
      assert.equal(figureSample({ ...slim(row, config), attended: true }).compared, true);
    }
    const pop = reading({ pops: 1, popCauses: { [print + '-copies']: 1 } });
    assert.equal(figureSample(pop).alerts, 1);
    for (const patch of [{ ui: {} }, { ui: { mainTab: 'surface' } }, { mode: 'pan' }, { mode: 'surface' },
      { surfaceMixed: true }, { surfaceView: 'figure' }, { reason: 'tab', startUrlHash: surface },
      { reason: 'tab' }, { decomposing: true }, { focused: false }, { hidden: true }, { frames: 0 }]) {
      const row = reading(patch);
      assert.equal(figureSample(row), null);
      assert.equal(measurement(row).episodeId, null);
    }
  }
});
