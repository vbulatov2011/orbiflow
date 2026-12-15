// Exercise the test instrument without launching any browser. The filtered
// ratchet section supplies the independent second half with real page meters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canaryCells } from '../tools/lib/canary-cells.mjs';
import { judge } from '../tools/meter-canaries.mjs';

test('the three reported views and the two Play ×16 controls remain in the sweep', () => {
  const sample = canaryCells(), all = canaryCells({ full: true });
  assert.equal(new Set(all.map(c => c.id)).size, all.length);
  assert.ok(sample.some(c => c.sig === '*2222' && c.chart === 'riemann' && c.print === 'scrolls' && c.motion === 'play'));
  assert.ok(sample.some(c => c.sig === '*237' && c.pane === 'surface' && c.hash.includes('dec=1')));
  assert.ok(sample.some(c => c.sig === 'x' && c.print === 'clocks' && c.motion === 'rest' && c.ambient));
  assert.deepEqual(sample.filter(c => c.motion === 'play16').map(c => c.sig), ['237', '442']);
  for (const print of ['jets', 'waves', 'draw', 'clocks']) {
    for (const motion of ['rest', 'play']) assert.ok(all.some(c => c.print === print && c.motion === motion && c.ambient));
  }
  for (const c of all) {
    const hash = new URLSearchParams(c.hash);
    assert.equal(hash.get('k'), c.sig);
    assert.equal(hash.get('chart'), c.chart);
    assert.equal(hash.get('print'), c.print);
    assert.ok(!hash.has('skiplog'));
    if (c.motion === 'play16') assert.equal(hash.get('rate'), '16');
    if (c.pane === 'surface') assert.equal(hash.get('tab'), 'surface');
  }
});

const clean = { draws: 60, skips: 0, pops: 0, ghosts: 0, shutter: 2, step: 8,
  reported: { frames: 60, skips: 0, pops: 0, ghosts: 0 } };
test('a clean control needs both a working counter and the same local report', () => {
  const opts = { moving: true, shutter: true };
  assert.deepEqual(judge(clean, opts), []);
  for (const k of ['pops', 'skips', 'ghosts']) {
    assert.ok(judge({ ...clean, [k]: 1 }, opts).length, k);
    assert.ok(judge({ ...clean, reported: { ...clean.reported, [k]: 1 } }, opts).length, k);
  }
  assert.ok(judge({ ...clean, reported: null }, opts).length);
  assert.ok(judge({ ...clean, draws: 0 }, opts).length);
  assert.ok(judge({ ...clean, step: 0 }, opts).length);
  assert.ok(judge({ ...clean, shutter: 0 }, { moving: true, shutter: false }).includes('ghost count'));
});

test('an absent stall or missing frames cannot look like a passing screen', () => {
  for (const held of [1, 2]) {
    const opts = { moving: true, held };
    const row = { ...clean, draws: 60 - held, gap: 1 + held, lost: held, skips: held,
      reported: { ...clean.reported, frames: 60 - held, skips: held } };
    assert.deepEqual(judge(row, opts), []);
    for (const k of ['lost', 'gap', 'skips']) assert.ok(judge({ ...row, [k]: 0 }, opts).length);
    assert.ok(judge({ ...row, reported: clean.reported }, opts).length);
  }
});
