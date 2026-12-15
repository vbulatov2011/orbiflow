import test from 'node:test';
import assert from 'node:assert/strict';
import { detectEdgeColorBand, detectEdgeStripPair, leadingEdgeOfMotion } from '../src/edge-color-band.js';

function makeFrame(w, h, bg = [19, 19, 23]) {
  const buf = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = bg[0];
    buf[i * 4 + 1] = bg[1];
    buf[i * 4 + 2] = bg[2];
    buf[i * 4 + 3] = 255;
  }
  return buf;
}

function paintRect(buf, w, h, x0, y0, x1, y1, rgb) {
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
      const o = (y * w + x) * 4;
      buf[o] = rgb[0]; buf[o + 1] = rgb[1]; buf[o + 2] = rgb[2]; buf[o + 3] = 255;
    }
  }
}

test('detectEdgeColorBand catches swapped-colour bands along every edge (dark and light) with zero false positives', () => {
  const BLUE = [40, 175, 250];
  const ORANGE = [245, 145, 45];

  // 1. Clean striped pattern across all 4 edges: zero swapped columns
  {
    const w = 160, h = 160, buf = makeFrame(w, h, [19, 19, 23]);
    for (let x = 10; x < 150; x += 28) {
      paintRect(buf, w, h, x, 0, x + 14, h, ((x / 28) | 0) % 2 ? ORANGE : BLUE);
    }
    const r = detectEdgeColorBand(buf, w, h, { dpr: 1, bandCssPx: 8, flipY: false });
    assert.equal(r.detected, false, `clean pattern should not fire (excess=${r.excessCssPx})`);
    assert.equal(r.excessCssPx, 0);
  }

  // 2. Bottom edge swapped band (simulating 442 Scrolls Play dir=270): detected cleanly on bottom only
  {
    const w = 160, h = 160, buf = makeFrame(w, h, [19, 19, 23]);
    for (let k = 0; k < 5; k++) {
      const x = 10 + k * 28;
      const col = k % 2 ? ORANGE : BLUE;
      const swap = k % 2 ? BLUE : ORANGE;
      paintRect(buf, w, h, x, 0, x + 14, h, col);
      paintRect(buf, w, h, x, h - 7, x + 14, h, swap);
    }
    const r = detectEdgeColorBand(buf, w, h, { dpr: 1, bandCssPx: 8, flipY: false });
    assert.equal(r.detected, true, 'bottom colour-swap band detected');
    assert.equal(r.worstEdge, 'bottom');
    assert.ok(r.excessCssPx >= 60, `expected >= 60 CSS px flipped, got ${r.excessCssPx}`);
    assert.equal(r.edges.top.flipCssPx, 0);
    assert.equal(r.edges.bottom.midFlipCssPx, 0);
  }

  // 3. Top, left, and right edge bands + light theme ground
  for (const edge of ['top', 'left', 'right']) {
    const w = 160, h = 160, buf = makeFrame(w, h, [246, 246, 248]);
    for (let k = 0; k < 5; k++) {
      const pos = 10 + k * 28;
      const col = k % 2 ? ORANGE : BLUE;
      const swap = k % 2 ? BLUE : ORANGE;
      if (edge === 'top') {
        paintRect(buf, w, h, pos, 0, pos + 14, h, col);
        paintRect(buf, w, h, pos, 0, pos + 14, 7, swap);
      } else if (edge === 'left') {
        paintRect(buf, w, h, 0, pos, w, pos + 14, col);
        paintRect(buf, w, h, 0, pos, 7, pos + 14, swap);
      } else {
        paintRect(buf, w, h, 0, pos, w, pos + 14, col);
        paintRect(buf, w, h, w - 7, pos, w, pos + 14, swap);
      }
    }
    const r = detectEdgeColorBand(buf, w, h, { dpr: 1, bandCssPx: 8, flipY: false });
    assert.equal(r.detected, true, `${edge} band on light theme detected`);
    assert.equal(r.worstEdge, edge);
  }

  // 4. Separate scrolls separated by dark ground gap near the edge must NOT fire (bridge check)
  {
    const w = 160, h = 160, buf = makeFrame(w, h, [19, 19, 23]);
    for (let k = 0; k < 5; k++) {
      const x = 10 + k * 28;
      paintRect(buf, w, h, x, 0, x + 14, h - 10, BLUE);
      paintRect(buf, w, h, x, h - 6, x + 14, h, ORANGE); // 4 px ground gap between them
    }
    const r = detectEdgeColorBand(buf, w, h, { dpr: 1, bandCssPx: 8, flipY: false });
    assert.equal(r.detected, false, 'strokes separated by ground gap must not false-fire');
    assert.equal(r.edges.bottom.flipCssPx, 0);
  }

  // 5. WebGL bottom-up strip pair (`flipY: true`) matches top-down detection
  {
    const w = 160, sh = 24;
    const edgeStrip = makeFrame(w, sh, [19, 19, 23]);
    const midStrip = makeFrame(w, sh, [19, 19, 23]);
    for (let k = 0; k < 5; k++) {
      const x = 10 + k * 28;
      paintRect(midStrip, w, sh, x, 0, x + 14, sh, BLUE);
      paintRect(edgeStrip, w, sh, x, 0, x + 14, sh, BLUE);
      paintRect(edgeStrip, w, sh, x, 0, x + 14, 7, ORANGE); // WebGL y=0 is bottom edge
    }
    const res = detectEdgeStripPair(edgeStrip, midStrip, w, sh, { edge: 'bottom', dpr: 1, bandCssPx: 8, flipY: true });
    assert.equal(res.detected, true);
    assert.equal(res.edge, 'bottom');
    assert.ok(res.excessCssPx >= 60);
  }

  // 6. Periodic blue/orange neighbour smear (fast motion where adjacent cells touch throughout the pattern)
  //    must NOT false-fire even when the edge sits right on a blue->orange boundary out of phase with h/2!
  {
    const w = 160, h = 240, buf = makeFrame(w, h, [19, 19, 23]);
    // Period 48px vertically: alternating 24px blue and 24px orange bands continuously touching,
    // shifted so the top edge (y=0..8) is orange sitting directly on blue (y=8..32), while y=h/2 is deep inside blue!
    for (let y = 0; y < h; y++) {
      const ph = (y + 16) % 48;
      const col = ph < 24 ? ORANGE : BLUE;
      paintRect(buf, w, h, 10, y, 150, y + 1, col);
    }
    const full = detectEdgeColorBand(buf, w, h, { dpr: 1, bandCssPx: 8, flipY: false });
    assert.equal(full.detected, false, `periodic neighbour smear must not false-fire (excess=${full.excessCssPx}, edge=${full.worstEdge})`);
    assert.equal(full.excessCssPx, 0);

    // Strip pair with multi-phase interior control block (midH = 128) also suppresses the phase mismatch
    const edgeH = 24, midH = 128;
    const edgeBuf = buf.subarray(0, w * edgeH * 4);
    const midTop = (h - midH) >> 1;
    const midBuf = buf.subarray(midTop * w * 4, (midTop + midH) * w * 4);
    const stripRes = detectEdgeStripPair(edgeBuf, midBuf, w, edgeH, {
      edge: 'top', dpr: 1, bandCssPx: 8, flipY: false, midW: w, midH,
    });
    assert.equal(stripRes.detected, false, `multi-phase strip pair must suppress periodic neighbour smear (excess=${stripRes.excessCssPx})`);
    assert.equal(stripRes.excessCssPx, 0);
  }
});

test('leadingEdgeOfMotion maps SE(2) Y-up velocity to the edge where shutter taps cross outside the frame', () => {
  assert.equal(leadingEdgeOfMotion(0, -120), 'bottom'); // Play dir=270 (-y) -> bottom edge
  assert.equal(leadingEdgeOfMotion(0, 120), 'top');     // Play dir=90 (+y) -> top edge
  assert.equal(leadingEdgeOfMotion(120, 0), 'right');   // Play dir=0 (+x) -> right edge
  assert.equal(leadingEdgeOfMotion(-120, 0), 'left');   // Play dir=180 (-x) -> left edge
});
