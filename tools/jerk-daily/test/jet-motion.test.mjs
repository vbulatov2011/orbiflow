// Both dye prints, all possible holds within a burst, and summaries that
// combine changing, still or incomplete bursts. No display clock is implied.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createJetMotion, PICTURE_COUNT, PICTURE_BYTES } from '../../../src/jet-motion.js';
import { pick } from '../../lib/devices.mjs';
import { dayBounds, loadConfig } from '../lib/day.mjs';
import { repeatReading } from '../lib/jet-motion.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';

const { width, height } = pick('pixel-10')[0].viewport;
const kind = 'sampled-scene-repeat';
function sample(...masks) {
  const anom = [], meter = createJetMotion({ emit: name => anom.push(name) });
  // Each set bit holds one pair. The second pixel stays visibly
  // different from the first, even for an entirely static burst.
  for (const [j, mask] of masks.entries()) {
    const bytes = new Uint8Array(PICTURE_COUNT * PICTURE_BYTES);
    let last, value = 80;
    for (let i = 0; i < PICTURE_COUNT; i++) {
      const t = j * 1100 + i * 16;
      meter.frame(t, 'sphere', true, width, height, false);
      last = meter.picture(t, true, width, height);
      if (i && !(mask & (1 << (i - 1)))) value++;
      bytes[i * PICTURE_BYTES + 4] = value;
    }
    last.receive(bytes);
  }
  return { anom, jetMotion: meter.snapshot() };
}

test('a single complete burst agrees with the RGB probe for every sequence', () => {
  assert.equal(PICTURE_COUNT, 9);
  for (let mask = 0; mask < 256; mask++) {
    const { jetMotion, anom } = sample(mask);
    assert.equal(!!repeatReading(jetMotion), anom.includes(kind), mask.toString(2));
  }
});

test('only recover a repeat when change and repeats must coexist within a burst', () => {
  for (const masks of [[15, 1], [85, 21], [85, 0], [255, 85]])
    assert.ok(repeatReading(sample(...masks).jetMotion), masks.toString());
  for (const masks of [[255, 0], [255, 255], [85, 5], [21, 21], [255, 85, 5]])
    assert.equal(repeatReading(sample(...masks).jetMotion), undefined, masks.toString());
  const { jetMotion } = sample(85);
  for (const change of [{ v: 2 }, { pictureHeld: 4.5 }, { pictureFixedHeld: 5 }, { frames: 8 },
    { pictureMs: 0 }, { pictureUnclear: 1, frames: 10 }, { pictureMaxRun: 0 },
    { picturePairs: 7, pictureFixedPairs: 7 }, { wallMs: 3000, pictureMs: 3000, pictureFixedMs: 3000 },
    { pictureHeld: 5, pictureFixedHeld: 5 }]) // five holds with longest run one cannot fit
    assert.equal(repeatReading({ ...jetMotion, ...change }), undefined);
});

test('the daily tracker preserves measured repeats once, with pane and counter boundaries', () => {
  const config = loadConfig(undefined, null), date = '2026-12-14';
  const { jetMotion, anom } = sample(85);
  const e = { id: 1, ts: dayBounds(date, config).fromMs, pageKey: 'orbiflow', host: 'github-pages',
    sig: '×', chart: 'projdisc', print: 'jets', devKey: 'pixel10', visiblePanes: 'pattern',
    focused: true, attended: true, frames: jetMotion.frames, skips: 0, pops: 0, jetMotion, anom: [] };
  const read = change => visualAlerts(date, [{ ...e, ...change }], config);
  const measured = read({ anomaliesOmitted: 1 }), named = read({ anom, visiblePanes: 'both' });
  assert.deepEqual([measured.measuredOnly, measured.flagged, measured.omitted], [1, 0, 1]);
  assert.deepEqual([named.measuredOnly, named.flagged], [0, 1]);
  for (const row of [measured, named, read({ print: 'fluid', skips: 1 }).withCounters]) {
    assert.equal(row.groups.length, 1);
    assert.match(row.groups[0].rows[0].detail, /identical RGB samples in 4 of 8.*display timing unknown/);
  }
  for (const visiblePanes of ['unknown', 'mixed']) {
    const result = read({ visiblePanes });
    assert.equal(result.flagged, 0);
    assert.match(result.groups[0].rows[0].detail, /For inspection only.*Repeated samples/);
  }
  for (const change of [{ visiblePanes: 'surface' }, { visiblePanes: 'covered' }, { frames: 0 },
    { surfaceMixed: true }, { print: 'chain' }]) assert.deepEqual(read(change).groups, []);
});
