import assert from 'node:assert/strict';
import test from 'node:test';
import { createDiscRimTracker, rimRegion, rimRects } from '../src/disc-rim-gap.js';

// Two packed arcs, first row three CSS pixels outside the disc. Include
// the normal circular outline and return to visible content after the band.
function strips(bg, start = 4, other = start, alpha = 255) {
  const bytes = new Uint8Array(4096);
  for (let y = 0; y < 32; y++) {
    const row = y % 16;
    const on = row === 3 || row >= (y < 16 ? start : other);
    const c = on ? (bg > 127 ? 100 : 150) : bg;
    for (let x = 0; x < 32; x++) bytes.set([c, c, c, on ? 255 : alpha], (y * 32 + x) * 4);
  }
  return bytes;
}

test('measure only a change on both arcs, relative to visible ink at rest', () => {
  for (const source of ['clocks','scrolls']) for (const bg of [19,246]) for (const radius of [165,420,700]) {
    const region = rimRegion([.30,.47,1],radius,2,source);
    const tracker = createDiscRimTracker();
    const still = strips(bg), opening = strips(bg,7);
    assert.equal(tracker.measure(opening, region, 10), null);
    tracker.reference(still,region,20);
    for (const negative of [still, strips(bg,5), strips(bg,7,4), strips(bg,4,7),
      strips(bg,16), strips(bg,7,7,0), null, new Uint8Array(2300)]) {
      assert.equal(tracker.measure(negative,region,50), null);
    }
    const hit = tracker.measure(opening,region,100);
    assert.ok(hit.gapPx > hit.restGapPx + 1.9);
    assert.equal(hit.samples,32);
    assert.ok(hit.arcFraction >= 0.65);
    tracker.reference(opening,region,200);
    assert.equal(tracker.measure(opening,region,250), null);
    tracker.reference(strips(bg,16),region,300);
    assert.equal(tracker.measure(opening,region,350), null);
  }
});

test('expired, out-of-order, changed and hidden views cannot use the previous reference', () => {
  const t = createDiscRimTracker(), r = rimRegion([.35,.47,1],400,2,'clocks');
  t.reference(strips(19),r,100);
  t.reference(strips(19,15),r,10);
  assert.equal(t.ready(r,101),true);
  for (const change of [{generation:3},{radius:402},{rx:.4},{ry:.3},{cx:.42},{source:'scrolls'}])
    assert.equal(t.ready({...r,...change},110),false);
  for (const at of [50,30101,NaN]) assert.equal(t.ready(r,at),false);
  for (const mask of [null, [0,0,0], [.5,.4,1], [.3,.47,.5], [NaN,.3,1]]) assert.equal(rimRegion(mask,400,1),null);
  assert.equal(rimRegion([.3,.47,1],60,1),null);
});

test('both crops stay within the backing surface at fractional pixel ratios', () => {
  for (const scale of [.5,1,1.5,2,2.25]) for (const cx of [.5, 508/1376]) {
    const radius = 420.18;
    const r = rimRegion([radius/1376,radius/894,1,cx],radius,0,'clocks');
    const w = Math.round(1376*scale), h = Math.round(894*scale);
    const a = rimRects(r,w,h);
    assert.ok(Math.abs(a.x + a.w/2 - cx*w) <= .5);
    assert.ok(a.y > 0 && 2*(a.y + a.h) < h);
    assert.ok(Math.abs(a.w - scale*32) <= 1 && Math.abs(a.h - scale*16) <= 1);
  }
});
