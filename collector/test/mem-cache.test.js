// The isolate's kept answers (src/mem-cache.js): a count and a byte budget across all of them, so that 64 large
// answers cannot ask for more than the isolate's 128 MB. test/load-guards.test.js runs it through the Worker.
import test from 'node:test';
import assert from 'node:assert/strict';

import { MEM_CACHE_LIMITS, createMemCache, memEntryBytes } from '../src/mem-cache.js';

const headers = [['Content-Type', 'application/json; charset=utf-8'], ['X-Telemetry-Cache', 'miss']];

test('mem cache: 64 answers of 1.9 million characters stay inside the 24 MB budget, the newest kept', () => {
  assert.equal(MEM_CACHE_LIMITS.budgetBytes, 24 * 1024 * 1024);
  assert.equal(MEM_CACHE_LIMITS.maxEntries, 64);
  const c = createMemCache();
  const big = 'x'.repeat(1_900_000); // 3.8 MB as a JavaScript string
  for (let i = 0; i < 64; i++) assert.equal(c.set(`k${i}`, { body: big, headers }), true, `k${i}`);
  assert.ok(c.bytes <= MEM_CACHE_LIMITS.budgetBytes, `${c.bytes} bytes`);
  assert.equal(c.size, Math.floor(MEM_CACHE_LIMITS.budgetBytes / memEntryBytes({ body: big, headers })));
  assert.equal(c.size, 6);
  assert.ok(c.has('k63') && c.has('k58') && !c.has('k57') && !c.has('k0'), [...c.keys()].join(','));
  // before the budget, the same 64 would have held 243 MB
  assert.ok(64 * memEntryBytes({ body: big, headers }) > 128 * 1024 * 1024);
});

test('mem cache: a key kept again is the newest; the count bounds it too; clear empties the bytes', () => {
  const c = createMemCache({ maxEntries: 3, budgetBytes: 1e6, entryMaxChars: 1000 });
  for (const k of ['a', 'b', 'c']) c.set(k, { body: k });
  c.set('a', { body: 'a2' });
  c.set('d', { body: 'd' });
  assert.deepEqual([...c.keys()], ['c', 'a', 'd'], 'b was the oldest');
  assert.equal(c.get('a').body, 'a2');
  assert.equal(c.bytes, ['c', 'a2', 'd'].reduce((n, b) => n + memEntryBytes({ body: b }), 0));
  // values() hands out the kept objects: marking one marks the answer kept (worker.js invalidates in place)
  for (const e of c.values()) e.invalidated = true;
  assert.equal(c.get('d').invalidated, true);
  assert.equal(c.delete('d'), true);
  assert.equal(c.delete('d'), false);
  c.clear();
  assert.equal(c.size, 0);
  assert.equal(c.bytes, 0);
  assert.equal(c.get('a'), undefined);
});

test('mem cache: an answer over the per-entry limit is kept only into room the budget has free, and pushes nothing out', () => {
  const c = createMemCache({ maxEntries: 64, budgetBytes: 1_000_000, entryMaxChars: 100_000 });
  const long = { body: 'y'.repeat(300_000) }; // 600,064 bytes, over the 100,000 characters
  assert.equal(c.set('long', long), true, 'into an empty budget');
  assert.equal(c.set('long2', { body: 'y'.repeat(300_000) }), false, 'not into the 400 KB left');
  assert.ok(c.has('long') && !c.has('long2'));
  // an answer inside the limit lets the oldest go to fit
  assert.equal(c.set('short', { body: 'z'.repeat(99_000) }), true);
  assert.equal(c.set('short2', { body: 'z'.repeat(99_000) }), true);
  assert.equal(c.set('short3', { body: 'z'.repeat(99_000) }), true);
  assert.ok(!c.has('long'), 'the long one, oldest, went for the third');
  assert.ok(c.bytes <= 1_000_000);
  // a long answer that is refused leaves the one kept before under its key
  c.set('k', { body: 'old' });
  assert.equal(c.set('k', { body: 'y'.repeat(600_000) }), false);
  assert.equal(c.get('k').body, 'old');
  // nothing bigger than the whole budget is ever kept
  assert.equal(createMemCache({ budgetBytes: 1000, entryMaxChars: 1e9 }).set('x', { body: 'q'.repeat(600) }), false);
});
