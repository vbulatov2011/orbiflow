import test from 'node:test';
import assert from 'node:assert/strict';
import { EUCLID_FRIEZES, defaultEuclid, sceneEuclid, commasEuclid, panEuclid } from '../src/euclidean.js';
import { euclidChartGeom } from '../src/euclid-chart.js';
import { createEuclidDrawer } from '../src/euclid-draw.js';
import { MOTIFS } from '../src/motifs.js';

// Run the direct projection and the cached path on the same scene. Keep the
// control points too, since an outline can kink without moving its endpoints.
function trace(draw, options, cache) {
  const paths = new Set(), commands = [], xy = [];
  class Path {
    ops = [];
    moveTo(...a) { this.ops.push(['M', ...a]); }
    lineTo(...a) { this.ops.push(['L', ...a]); }
    quadraticCurveTo(...a) { this.ops.push(['Q', ...a]); }
    closePath() { this.ops.push(['Z']); }
    arc(...a) { this.ops.push(['A', ...a]); }
  }
  if (cache) Path.prototype.addPath = function (path, { a, b, c, d, e, f }) {
    paths.add(path);
    for (const [op, ...pts] of path.ops) {
      const out = [op];
      for (let i = 0; i < pts.length; i += 2) {
        const x = pts[i], y = pts[i + 1];
        out.push(a * x + c * y + e, b * x + d * y + f);
      }
      this.ops.push(out);
    }
  };
  function record(path, style) {
    commands.push(style);
    for (const [op, ...pts] of path?.ops || []) { commands.push(op); xy.push(...pts); }
  }
  const ctx = {
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, setLineDash() {},
    fill(path) { record(path, this.fillStyle); },
    stroke(path) { record(path, this.strokeStyle); },
  };
  const previous = globalThis.Path2D;
  try {
    globalThis.Path2D = Path;
    const { commaStats, markStats } = draw(ctx, options);
    return { paths, commands: commands.join('|'), xy, commaStats, markStats };
  } finally {
    if (previous === undefined) delete globalThis.Path2D; else globalThis.Path2D = previous;
  }
}

function compare(draw, st, commas, zoom = 1, w = 448, h = 436, extra = {}) {
  const options = {
    scene: sceneEuclid(st, 12), euclidGeom: euclidChartGeom('ring', w, h, { subtype: 'frieze', zoom }),
    n: commas.polys.length, commas, colors: ['#9090ff', '#ff8040', '#306000'], ...extra,
  };
  const direct = trace(draw, options, false), cached = trace(draw, options, true);
  assert.ok(cached.paths.size > 0, st.key);
  assert.equal(cached.commands, direct.commands);
  assert.equal(cached.xy.length, direct.xy.length);
  let max = 0;
  for (let i = 0; i < direct.xy.length; i++) max = Math.max(max, Math.abs(cached.xy[i] - direct.xy[i]));
  assert.ok(max < 1e-9, st.key + ' maximum error ' + max);
  assert.deepEqual(cached.markStats, direct.markStats);
  const { maxSpanFrac: a = 0, ...other } = cached.commaStats;
  const { maxSpanFrac: b = 0, ...expected } = direct.commaStats;
  assert.ok(Math.abs(a - b) < 1e-12);
  assert.deepEqual(other, expected);
  return cached.paths;
}

test('all seven frieze rings retain outlines, reflected copies and marks through a turn', () => {
  const draw = createEuclidDrawer();
  for (const key of EUCLID_FRIEZES) for (const print of ['commas', ...MOTIFS]) {
    const st = defaultEuclid(key), commas = commasEuclid(st, print);
    const before = compare(draw, st, commas);
    panEuclid(st, [0, 0], [1.731, 0]);
    const after = compare(draw, st, commas);
    assert.ok([...after].every(path => before.has(path)), key + ' ' + print + ' reuses paths');
  }
});

test('ring drags and zoom reuse the unit curve, and geometry and detail changes replace it', () => {
  const draw = createEuclidDrawer(), st = defaultEuclid('*ii');
  const read = () => commasEuclid(st, 'scrolls');
  const initial = compare(draw, st, read());
  panEuclid(st, [0, 0], [-2.045, 0]);
  const moved = compare(draw, st, read(), 2.1, 875, 448, { marksOff: true, selC: new Set([0]) });
  assert.ok([...moved].every(path => initial.has(path)));
  compare(draw, st, read(), 0.35, 260, 212, { COMMA_ROUND_PX: 20 });
  const edited = read();
  edited.frames[0][2] += 0.12;
  compare(draw, st, edited);
  for (let i = 1; i <= 9; i++) {
    panEuclid(st, [0, 0], [0, 0.015]);
    compare(draw, st, read());
  }
  const reset = compare(draw, defaultEuclid('*ii'), read());
  assert.ok([...reset].every(path => !initial.has(path)), 'old vertical offsets are evicted');
});
