// The leak check at 06:05 (DESIGN-v3 §5): every episode the store holds since the night's first lab start. A lab copy is
// served on 127.0.0.1 with the page's telemetry off, so anything it sent could only arrive with host `local`: that is a
// leak. An episode from the device the lab ran on, inside its run's window plus a minute, from GitHub Pages or
// spacesheep, is listed (his own tab flushing as the lab's came to the front) but is no leak. Synthetic episodes only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leakCheck, nightRuns, score } from '../lib/score.mjs';
import { renderPage } from '../lib/page.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8')); // public config only
const AT = (hhmm) => Date.parse(`2026-12-11T${hhmm}:00-08:00`);
const ep = (id, ts, devKey, host) => ({ id, ts, devKey, host });
const runs = [{ devKey: 'm5', start: AT('01:15'), end: AT('01:27') }, { devKey: 'pixel9', start: AT('01:45'), end: AT('01:52') }];

test('a local episode after the first lab start is a leak; one from the device inside its run window is listed, not a leak; one before the night is ignored', () => {
  const r = leakCheck({
    runs,
    episodes: [
      ep(1, AT('00:50'), 'm5', 'local'), // before the night's first lab start: not looked at
      ep(2, AT('01:20'), 'm5', 'local'), // a lab copy that sent: a leak
      ep(3, AT('01:21'), 'm5', 'github-pages'), // his own tab on the laptop, inside its run: listed
      ep(4, AT('01:27') + 50_000, 'm5', 'spacesheep'), // inside the run's window plus a minute: listed
      ep(5, AT('01:30'), 'm5', 'spacesheep'), // after it: neither
      ep(6, AT('01:21'), 'ipad', 'github-pages'), // another device: neither
      ep(7, AT('02:10'), 'pixel10', ''), // no host given: not trusted
    ],
  });
  assert.equal(r.firstStart, AT('01:15'));
  assert.equal(r.checked, 6);
  assert.deepEqual(r.leaks.map((x) => x.id), [2, 7]);
  assert.deepEqual(r.listed.map((x) => x.id), [3, 4]);
  assert.equal(r.ok, false);
  assert.deepEqual(r.leaks[0], { id: 2, ts: AT('01:20'), devKey: 'm5', host: 'local' });
});

test('nothing but live hosts: lab copies sent nothing; no lab run at all: nothing to check', () => {
  const quiet = leakCheck({ runs, episodes: [ep(1, AT('03:00'), 'pixel9', 'github-pages'), ep(2, AT('03:05'), 'm5', 'spacesheep')] });
  assert.equal(quiet.ok, true);
  assert.deepEqual(quiet.leaks, []);
  const none = leakCheck({ runs: [], episodes: [ep(1, AT('03:00'), 'm5', 'local')] });
  assert.deepEqual(none, { firstStart: null, checked: 0, leaks: [], listed: [], ok: null });
  // the night's first start can be given as it is (a refused device has no run, but the night began)
  assert.equal(leakCheck({ firstStart: AT('01:15'), episodes: [ep(1, AT('01:16'), 'm5', 'local')] }).ok, false);
});

test("nightRuns reads each lab's window from the night's files", () => {
  const night = { labs: {
    m5: { target: 'm5', reached: true, startedAt: '2026-12-11T09:15:00.000Z', endedAt: '2026-12-11T09:27:00.000Z' },
    pixel9: { target: 'pixel9', reached: true, ranAt: '2026-12-11T09:45:00.000Z', durationMs: 420_000 },
    pixel10: { target: 'pixel10', reached: false, why: 'on demand only' },
  } };
  assert.deepEqual(nightRuns(night, config), [
    { devKey: 'm5', start: Date.parse('2026-12-11T09:15:00.000Z'), end: Date.parse('2026-12-11T09:27:00.000Z') },
    { devKey: 'pixel9', start: Date.parse('2026-12-11T09:45:00.000Z'), end: Date.parse('2026-12-11T09:52:00.000Z') },
  ]);
});

test('the page says lab copies sent nothing, or lists the leaking ids in red', () => {
  const page = (leak) => renderPage({ summary: score({ date: '2026-12-10', agg: { date: '2026-12-10', devices: {}, views: [] }, notes: [], labs: [], history: { days: [] }, config, now: AT('06:05'), leak }), history: null, config });
  const ok = page(leakCheck({ runs, episodes: [ep(3, AT('01:21'), 'm5', 'github-pages')] }));
  const lab = ok.match(/<section data-ss-id="play4x"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(lab, /<b>Lab copies sent nothing tonight<\/b>: 0 episodes from lab copies among the /);
  assert.match(lab, /1 episode from your own tabs on the M5 inside its run, from GitHub Pages or spacesheep \(listed, not a leak\): 3\./);
  const bad = page(leakCheck({ runs, episodes: [ep(2, AT('01:20'), 'm5', 'local'), ep(9, AT('01:40'), 'pixel9', 'local')] }));
  const lab2 = bad.match(/<section data-ss-id="play4x"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(lab2, /<p class="leak bad">[\s\S]*?2 episodes from lab copies reached the collector: 2, 9/);
  assert.match(lab2, /class="f-bad"/, 'red, with its shape');
});
