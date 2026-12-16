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
      offsetPx: 31, [edge + 'Px']: 31, [opposite + 'Px']: -31, extra: 'discard',
      viewportW: 1841, viewportH: 1474, paneW: 1479, paneH: 890 };
    const clips = viewportClips({ popEvents: [event], anomalies: [event] });
    assert.equal(clips.length, 1);
    for (const key of ['viewportW', 'viewportH', 'paneW', 'paneH']) {
      assert.equal(clips[0][key], event[key]);
      assert.equal(viewportClips({ popEvents: [event], anomalies: [{ ...event, [key]: event[key] + 1 }] }).length, 2);
    }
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
    text: 'On the Pattern view the bottom part is cut off.' }, visit({ vp: '1841x1474' }),
    [visit({ frames: 0, vp: '1841x1474', ...fields })], null);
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

// n-1214-100751. A resize can separate the first viewport in the visit
// from the viewport at a warning. Neither is the backing pixel size.
test('clipping follow-ups compare CSS sizes at the warning and keep unrelated readings separate', () => {
  for (const pane of ['pattern', 'surface']) {
    const n = { category: 'visual', symptoms: ['clipped'], text: 'On the ' + pane + ' view the bottom part is cut off.' };
    const vp = '1841x1474', size = { viewportW: 1841, viewportH: 1474 };
    const clip = { kind: 'viewport-clip', pane, edge: 'bottom', bottomPx: 26 };
    const original = visit({ vp });
    const probe = (fields, first = original) => returnMeasurement(n, first, [visit({ id: 8, vp, ...fields })], null);
    const fit = { diagnostics: { [pane + 'ViewportFits']: 2 } };
    const resized = { ...clip, viewportW: 800, viewportH: 600 };
    const alert = event => ({ frames: 0, anomalies: [event] });
    for (const fields of [{ vp: '' }, { vp: '0x0' }, { vp: 'bad' }, { vp: '1841x1473' }, { vp: '1840x1474' },
      { vp: '1474x1841' }, { framed: true }, { host: 'spacesheep' }]) {
      const m = probe({ ...fit, ...fields });
      assert.equal(m.episodeId, null);
      assert.equal(m.also[0].episodeId, 8);
    }
    assert.equal(probe(fit, visit({})).episodeId, null);
    assert.equal(probe(fit, null).episodeId, null);
    assert.equal(probe({ ...fit, dpr: 3, vp: '1841×1474' }).episodeId, 8);
    const different = probe(alert(resized));
    assert.equal(different.episodeId, null);
    assert.match(different.also[0].detail, /clipping reported.*800×600.*1841×1474/);
    const first = visit({ vp: '800x600', ...alert({ ...clip, ...size }) });
    assert.equal(probe(fit, first).episodeId, 8);
    const matched = probe({ vp: '800x600', ...alert({ ...clip, ...size }) }, first);
    assert.equal(matched.episodeId, 8);
    assert.match(matched.detail, /1841×1474 CSS px/);
    const conflict = { vp, anomalies: [resized, { ...clip, ...size }] };
    assert.equal(probe(fit, visit(conflict)).episodeId, null);
    assert.equal(probe(conflict).episodeId, 8);
    assert.equal(probe(conflict).also[0].episodeId, 8);
    for (const bad of [{ viewportW: 1841 }, { ...size, viewportH: -1 }, { ...size, viewportW: '1841' }]) {
      const saved = slim(visit({ vp, ...alert({ ...clip, ...bad }) }), config);
      const m = returnMeasurement(n, original, [{ ...saved, attended: true }], null);
      assert.equal(m.episodeId, null);
      assert.equal(m.also[0].episodeId, 7);
    }
    const legacy = visit(alert(clip));
    const m = returnMeasurement(n, legacy, [legacy], null);
    assert.equal(m.episodeId, 7);
    assert.match(m.detail, /size unknown/);
  }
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
