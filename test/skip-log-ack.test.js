// The browser can accept a beacon, reject it, or close with a fetch still
// in flight. Exercise each boundary, including a second tab and reboot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTelemetryTransport } from '../src/skip-log-capture.js';
import { SKIP_LOG_OUTBOX_KEY } from '../src/skip-log-format.js';

const url = 'https://test.invalid/ingest';
const ep = id => ({ episodeId: id, sealId: id, deviceId: 'test', ts: 1201, skips: 0, pops: 1,
  anomalies: [{ kind: 'content-vanished' }] });
const ok = { ok: true, status: 200 };
const settle = () => new Promise(resolve => setImmediate(resolve));
function fixture() {
  const values = new Map();
  const storage = {
    getItem: k => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: k => values.delete(k),
  };
  const calls = [], beacons = [];
  function open(options = {}) {
    return createTelemetryTransport({
      storage, defaultEndpoint: url, searchStr: '?skiplog=on', batchDelayMs: 0,
      sendBeaconFn(dest) { beacons.push(dest); return true; },
      fetchFn(dest, { body }) {
        return new Promise(resolve => calls.push({ dest, body, resolve }));
      },
      ...options,
    });
  }
  return { open, values, calls, beacons, saved: () => JSON.parse(values.get(SKIP_LOG_OUTBOX_KEY) || '[]') };
}

test('accepted beacon survives hidden → pagehide, then retries as the same sealed body once', async () => {
  for (const reboot of [false, true]) {
    const { open, calls, beacons, saved } = fixture();
    const t = open();
    const report = ep('blink');
    const sealed = JSON.stringify(report);
    t.sendToCollector(report, 'hidden');
    report.anomalies[0].kind = 'changed-after-sealing';
    t.flushSendQueue({ preferBeacon: true });
    t.persistOutbox();
    assert.deepEqual(saved(), [sealed]);
    assert.deepEqual(beacons, [url]);
    assert.equal(calls.length, 0);
    if (reboot) t.close();
    const next = reboot ? open() : t;
    next.retryNow();
    next.retryNow();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].body, sealed);
    assert.deepEqual(saved(), [sealed]);
    calls[0].resolve(ok);
    await settle();
    assert.deepEqual(saved(), []);
    assert.equal(next.retryNow(), false);
    next.close();
    t.persistOutbox();
    open().close();
    assert.equal(calls.length, 1);
    assert.equal(beacons.length, 1);
  }
});

test('pagehide protects both unacknowledged foreground fetch and rejected beacon fallback', async () => {
  for (const reason of ['manual', 'hidden']) {
    const { open, calls, saved } = fixture();
    const t = open({ sendBeaconFn: () => false });
    t.sendToCollector(ep(reason), reason);
    t.flushSendQueue({ preferBeacon: true });
    t.persistOutbox();
    t.close();
    assert.deepEqual(saved(), [calls[0].body]);
    const next = open();
    next.retryNow();
    assert.equal(calls.length, 2);
    assert.equal(calls[1].body, calls[0].body);
    calls[1].resolve(ok);
    await settle();
    assert.deepEqual(saved(), []);
    // A late rejection in the old page can't resurrect the acknowledged seal.
    calls[0].resolve({ ok: false, status: 503 });
    await settle();
    t.close();
    next.close();
    assert.deepEqual(saved(), []);
  }
});

test('independent tabs merge unsent reports and acknowledge only their own batch', async () => {
  const { open, saved, calls } = fixture();
  const a = open(), b = open();
  a.sendToCollector(ep('a'), 'hidden');
  b.sendToCollector(ep('b'), 'hidden');
  const stale = open();
  assert.deepEqual(saved(), [JSON.stringify(ep('a')), JSON.stringify(ep('b'))]);
  a.retryNow();
  calls[0].resolve(ok);
  await settle();
  assert.deepEqual(saved(), [JSON.stringify(ep('b'))]);
  stale.retryNow();
  assert.equal(calls[1].body, JSON.stringify(ep('b')));
  calls[1].resolve(ok);
  await settle();
  b.retryNow();
  for (const t of [a, b, stale]) { t.persistOutbox(); t.close(); }
  assert.equal(calls.length, 2);
  assert.deepEqual(saved(), []);
});

test('collector overrides, off and stale responses do not move seals between destinations', async () => {
  const { open, saved, calls } = fixture();
  const alt = 'https://other.invalid/ingest';
  const first = open();
  first.sendToCollector(ep('default'), 'hidden');
  const other = open({ searchStr: '?skiplog=' + alt });
  assert.equal(other.retryNow(), false);
  other.sendToCollector(ep('override'), 'hidden');
  other.close();
  const disabled = open({ searchStr: '?skiplog=off' });
  assert.equal(disabled.getEndpoint(), '');
  disabled.persistOutbox();
  disabled.close();
  assert.deepEqual(saved(), [JSON.stringify(ep('default'))]);
  first.retryNow();
  first.setEndpoint(alt);
  calls[0].resolve({ ok: false, status: 503 });
  await settle();
  first.retryNow();
  assert.equal(calls[1].dest, alt);
  assert.equal(calls[1].body, JSON.stringify(ep('override')));
  calls[1].resolve(ok);
  await settle();
  first.setEndpoint('on');
  first.retryNow();
  assert.equal(calls[2].dest, url);
  assert.equal(calls[2].body, JSON.stringify(ep('default')));
  calls[2].resolve(ok);
  await settle();
  first.close();
  assert.deepEqual(saved(), []);
});

test('URLs containing authorization or query data do not become durable destinations', () => {
  for (const dest of ['https://name:secret@other.invalid/log', 'https://other.invalid/log?token=secret']) {
    const { open, values } = fixture();
    const t = open({ searchStr: '?skiplog=' + encodeURIComponent(dest) });
    t.sendToCollector(ep('sensitive'), 'hidden');
    t.close();
    assert.doesNotMatch(JSON.stringify([...values]), /secret|sensitive/);
  }
});

test('a successful Retry-After leaves a queued second seal retryable on resume', async () => {
  let now = 1000;
  const { open, saved, calls } = fixture();
  const t = open({ now: () => now });
  t.sendToCollector(ep('one'));
  t.sendToCollector(ep('two'));
  calls[0].resolve({ ...ok, headers: { 'Retry-After': '60' } });
  await settle();
  assert.deepEqual(saved(), [JSON.stringify(ep('two'))]);
  assert.equal(t.retryNow(), false);
  now += 60000;
  assert.ok(t.retryNow());
  assert.equal(calls[1].body, JSON.stringify(ep('two')));
  calls[1].resolve(ok);
  await settle();
  t.close();
  assert.deepEqual(saved(), []);
});

test('a tab restored before Retry-After expires sends the hidden report without another interaction', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const { open, saved, calls, beacons } = fixture();
  const wire = open({ now: () => Date.now() });
  wire.sendToCollector(ep('one'));
  calls[0].resolve({ ...ok, headers: { 'Retry-After': '30' } });
  await settle();
  wire.sendToCollector(ep('hidden'), 'hidden');
  assert.equal(beacons.length, 0);
  assert.equal(wire.retryNow(), false);
  assert.equal(wire.retryNow({ resetBackoff: true }), false, 'online cannot shorten a server pause');
  assert.deepEqual(saved(), [JSON.stringify(ep('hidden'))]);
  t.mock.timers.tick(29999);
  assert.equal(calls.length, 1);
  t.mock.timers.tick(1);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body, JSON.stringify(ep('hidden')));
  calls[1].resolve(ok);
  await settle();
  assert.deepEqual(saved(), []);
  wire.close();
});

test('a collector refusing a batch keeps it through a network change until Retry-After', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const { open, saved, calls } = fixture();
  const wire = open({ now: () => Date.now() });
  wire.sendToCollector(ep('deferred'));
  calls[0].resolve({ ok: false, status: 503, headers: { 'Retry-After': '45' } });
  await settle();
  t.mock.timers.tick(15000);
  assert.equal(wire.retryNow({ resetBackoff: true }), false);
  t.mock.timers.tick(29999);
  assert.equal(calls.length, 1);
  t.mock.timers.tick(1);
  assert.equal(calls[1].body, calls[0].body);
  calls[1].resolve(ok);
  await settle();
  assert.deepEqual(saved(), []);
  wire.close();
});

test('an unmarked legacy outbox belongs to the default collector before any query override', async () => {
  const { open, values, saved, calls } = fixture();
  const sealed = JSON.stringify(ep('old-default'));
  values.set(SKIP_LOG_OUTBOX_KEY, JSON.stringify([sealed]));
  const alternate = open({ searchStr: '?skiplog=https://other.invalid/ingest' });
  assert.equal(alternate.retryNow(), false);
  alternate.persistOutbox();
  alternate.close();
  assert.deepEqual(saved(), [sealed]);
  assert.equal(calls.length, 0);
  const original = open();
  original.retryNow();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].dest, url);
  assert.equal(calls[0].body, sealed);
  calls[0].resolve(ok);
  await settle();
  original.close();
  assert.deepEqual(saved(), []);
});
