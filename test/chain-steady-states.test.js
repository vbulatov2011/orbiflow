// His two reports of Mon 30 Nov 2026 on oo33 with the chainmail, each with its address (FIRST and SECOND in
// _chain-steady-helpers.js; tools/check.mjs opens the same two in the page): as each slider of either state is swept,
// no rim of the chainmail jumps, and in the picture no piece of it comes or goes near the middle.
// (Seven files until Sun 13 Dec 2026: chain-steady-first, chain-steady-second-1 to -5, one a cut, and
// chain-steady-picture. Each test is here under its own name.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, cutsOf, setTw, setLen } from '../src/model.js';
import { FIRST, SECOND, thetaOf, jumpsAlong, laid } from './_chain-steady-helpers.js';

test('no rim jumps on the two states he reported: his first state', () => {
  const theta = thetaOf(FIRST);
  for (const c of cutsOf(decode(FIRST))) {
    const tw = jumpsAlong(FIRST, theta, (m, v) => setTw(m, c.id, v), -0.5, 0.5, 24);
    assert.deepEqual(tw, [], `his first state: the Twist of cut ${c.id}`);
    const ln = jumpsAlong(FIRST, theta, (m, v) => setLen(m, c.id, v), Math.min(0.6, c.len), Math.max(7, c.len), 24);
    assert.deepEqual(ln, [], `his first state: the Length of cut ${c.id}`);
  }
});

// (his second state: one test a cut, cut k the k-th of cutsOf)
for (const k of [1, 2, 3, 4, 5]) {
  test(`no rim jumps on the two states he reported: his second state (cut ${k})`, () => {
    const theta = thetaOf(SECOND);
    const c = cutsOf(decode(SECOND))[k - 1];
    assert.deepEqual(jumpsAlong(SECOND, theta, (m, v) => setTw(m, c.id, v), -0.5, 0.5, 24), [], `his second state: the Twist of cut ${c.id}`);
    assert.deepEqual(jumpsAlong(SECOND, theta, (m, v) => setLen(m, c.id, v), Math.min(0.6, c.len), Math.max(7, c.len), 24), [], `his second state: the Length of cut ${c.id}`);
  });
}

test('in the picture no piece of the chainmail comes or goes near the middle when a slider moves a little', () => {
  const SEEN = 3.2, NEAR = 0.2, zSeen = Math.cosh(SEEN), zNear = Math.cosh(NEAR), zAll = Math.cosh(SEEN + NEAR + 0.05);
  let tried = 0;
  for (const [name, addr] of [['his first state', FIRST], ['his second state', SECOND]]) {
    const theta = thetaOf(addr), base = decode(addr);
    for (const c of cutsOf(base)) {
      for (const [what, set, vals, step] of [['Twist', setTw, [-0.4, c.tw, 0.3], 0.0004], ['Length', setLen, [Math.max(1, c.len - 1.5), c.len], 0.001]]) {
        for (const v of vals) {
          const a = { kind: base.kind, st: structuredClone(base.st), geo: null };
          const b = { kind: base.kind, st: structuredClone(base.st), geo: null };
          set(a, c.id, v); set(b, c.id, v + step);
          const A = laid(a, theta), B = laid(b, theta);
          for (const key of Object.keys(A)) for (const [X, Y, way] of [[A, B, 'goes'], [B, A, 'comes']]) {
            const near = Y[key].filter((q) => q[2] <= zAll);
            for (let i = 0; i < X[key].length; i += 5) {
              const p = X[key][i];
              if (p[2] > zSeen) continue;
              let best = Infinity;
              for (const q of near) { const d = p[2] * q[2] - p[0] * q[0] - p[1] * q[1]; if (d < best) best = d; }
              tried++;
              assert.ok(best < zNear, `${name}: ${what} of cut ${c.id} at ${v.toFixed(3)}: a piece of the rim of ${key}, ${Math.acosh(p[2]).toFixed(2)} from the middle, ${way} (nothing of it within ${Math.acosh(Math.max(1, best)).toFixed(2)} a step on)`);
            }
          }
        }
      }
    }
  }
  assert.ok(tried > 5000, tried + ' points of rims looked for');
});
