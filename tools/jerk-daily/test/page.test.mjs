// lib/page.mjs: the morning page, rendered from the synthetic sample (fixtures/summary-sample.json and
// fixtures/history-sample.json) and from edge cases; read back as text, since no browser runs here. The copy button's
// script runs in a stub DOM (node:vm) to check the clipboard path and the select-the-text fallback.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { coverageSection, renderPage, headline, trendDirection } from '../lib/page.mjs';
import { aggregate, slim } from '../lib/telemetry.mjs';
import { joinNotes, ruleCaughtJerk } from '../lib/notes.mjs';
import { score, play4xPanel, labTotals, leakCheck, nightRuns } from '../lib/score.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Public config only, never ~/.config; with the stage-two targets (coverage lens 5.4), as test/score.test.mjs.
const V2_TARGETS = {
  m5: { greenPer1k: 0, redPer1k: 2, why: 'the top machine: any skip at all is a problem (his words, 11 Dec 2026)' },
  mini: { greenPer1k: 1, redPer1k: 5, why: 'a desktop M4: next to the M5' },
  ipad: { greenPer1k: 2, redPer1k: 5, why: 'from real use: its best builds ran at 1.4 to 1.8 per 1000 (coverage lens 5.4, 11 Dec 2026)' },
  pixel10: { greenPer1k: 10, redPer1k: 15, why: 'from real use: its best build ran at 9.2 per 1000; 5 once 10 is met (coverage lens 5.4, 11 Dec 2026)' },
  pixel9: { greenPer1k: 5, redPer1k: 8, why: 'from real use: its best builds ran at 4.8 to 5.7 per 1000 (coverage lens 5.4, 11 Dec 2026)' },
};
const base = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
const config = { ...base, devices: base.devices.map((d) => ({ ...d, target: V2_TARGETS[d.key] ?? d.target })) };
// Orbiflow's own address: every link the page writes for an Orbiflow episode (his 15:32 note, 11 Dec 2026)
const PAGE_URL = base.app.pages.orbiflow.pageUrl;
const sample = JSON.parse(readFileSync(join(ROOT, 'fixtures/summary-sample.json'), 'utf8'));
const sampleHistory = JSON.parse(readFileSync(join(ROOT, 'fixtures/history-sample.json'), 'utf8'));
const clone = (x) => JSON.parse(JSON.stringify(x));
const html = renderPage({ summary: sample, history: sampleHistory, config });
const NOW = Date.parse('2026-12-11T13:58:00.000Z');

test('producer filtering preserves all seven skips including unknown in daily evidence', () => {
  for (const breakdown of [{ cpuJs: 2, gpuBackpressure: 1, unknown: 4 },
    { cpuJs: 2, gpuBackpressure: 1, shaderCompile: 2, fboAlloc: 1, unknown: 1 }]) {
    const episode = { app: 'orbiflow', host: 'github-pages', deviceLabel: 'macOS 26 · Chrome 158 · M5 Max',
      ts: NOW - 60000, sig: '3333', print: 'jets', chart: 'disc', primaryAction: 'drag',
      frames: 1000, skips: 7, diagnostics: { skipBreakdown: breakdown }, causes: breakdown };
    const rows = ['agent', 'lab', 'human'].map((producer, id) => slim({ ...episode, producer, id: id + 1 }, config));
    const agg = aggregate(rows, config);
    const summary = score({ date: '2026-12-10', agg, notes: [], labs: [], history: null, config, now: NOW });
    const d = summary.devices.m5;
    assert.equal(d.skips, 7);
    assert.deepEqual(d.live.culprits, breakdown);
    assert.deepEqual(d.live.causes, breakdown);
    const page = text(renderPage({ summary, config }));
    for (const [key, n] of Object.entries(breakdown)) {
      assert.ok(page.includes(key === 'unknown' ? 'unknown ' + n : '(' + key + ') ' + n), key);
    }
    const leak = leakCheck({ episodes: rows, firstStart: NOW - 90000 });
    assert.deepEqual(leak.leaks.map(e => e.id), [1, 2]);
  }
});

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const unesc = (s) => String(s).replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[e]));
const count = (s, re) => (s.match(re) ?? []).length;
const sectionOf = (h, id) => {
  const m = h.match(new RegExp(`<section data-ss-id="${id}"[\\s\\S]*?</section>`));
  assert.ok(m, `section ${id} is there`);
  return m[0];
};
const css = (h) => h.match(/<style>([\s\S]*?)<\/style>/)[1];

test('the fix queue links each original reading and labels diagnostic exits separately', () => {
  const s = structuredClone(sample);
  const [a, b] = s.notes.items;
  a.episodeId = 42;
  b.episodeId = 84;
  s.fixQueue = [{ ...s.fixQueue[0], noteIds: [a.id, b.id] }];
  s.reportCoverage = { date: s.date, rows: [], queueOnly: [
    { id: a.id, episodeId: 42, episodeTs: 1797000000000, checks: [{ label: 'mouse drag timing' }] },
    { id: b.id, reason: 'Review <exit> only', exit: { id: 84, ts: 1797000000010, excluded: 1 },
      checks: [{ label: 'visible skip counter' }] },
  ] };
  const body = () => sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'fixes');
  const before = body();
  assert.match(before, /Original measurements[\s\S]*episode=42[\s\S]*No reading for mouse drag timing/);
  assert.match(before, /Exit only[\s\S]*episode=84[\s\S]*Review &lt;exit&gt; only[\s\S]*1 skip excluded at exit/);
  assert.doesNotMatch(before, /<exit>/);
  s.reportCoverage.date = '2000-01-01';
  assert.doesNotMatch(body(), /Original measurements/);
});

test('coverage links the original notes and accepted visits even with no meter groups', () => {
  const s = structuredClone(sample);
  const [a, b] = s.notes.items;
  Object.assign(a, { text: 'private note text', category: 'visual', inferred: true, build: 'abc1234' });
  Object.assign(b, { category: 'jerk' });
  s.verdicts = { from: s.date, to: s.date, days: 1, count: 0, rows: [] };
  s.reportCoverage = { date: s.date, total: 2, represented: 0, unscored: 2, rows: [
    { id: a.id, reported: true, episodeId: 120, episodeTs: 1797000000000, cpuPeak: 'serious',
      checks: [{ label: 'Play timing', detail: '1 at or after <start>' }, { label: 'visible skip counter' }] },
    { id: b.id, reported: false, checks: [] },
  ] };
  const page = renderPage({ summary: s, history: sampleHistory, config });
  const v = sectionOf(page, 'verdicts');
  assert.match(v, /0 of 2 visual or motion reports/);
  assert.match(v, /1 reported miss without a matching meter verdict/);
  assert.match(v, /Missing visible skip counter/);
  assert.match(v, /1 at or after &lt;start&gt;/);
  assert.match(v, /inferred.*episode=120.*CPU pressure serious/);
  assert.match(v, /1 other report outside the meter table[\s\S]*No matching episode/);
  assert.doesNotMatch(v, /private note text/);
  for (const x of [a, b]) {
    assert.ok(v.includes('href="#report-' + x.id + '"'));
    assert.ok(sectionOf(page, 'noticed').includes('id="report-' + x.id + '"'));
  }
});
test('report coverage separates meter decisions from complete, partial and absent original readings', () => {
  const s = structuredClone(sample);
  const [a,b,c] = s.notes.items;
  s.verdicts = { rows: [
    { date: s.date, id: a.id, meter: 'skips', outcome: 'unknown' },
    { date: s.date, id: a.id, meter: 'pops', outcome: 'hit' },
    { date: s.date, id: b.id, meter: 'blur', outcome: 'miss', basis: 'explicit' },
    { date: '2026-01-05', id: b.id, meter: 'skips', outcome: 'unknown' },
  ] };
  const missing = { label: 'paired browser timestamps' }, saved = { label: 'measured', detail: 'two samples' };
  s.reportCoverage = { date: s.date, total: 3, represented: 2, unscored: 1,
    rows: [{ id: c.id, checks: [saved, missing] }],
    queueOnly: [{ id: b.id, covered: true, checks: [saved] }],
    meterRows: [{ id: a.id, covered: true, checks: [missing], reason: 'Only a nearby visit' }] };
  const v = coverageSection(s, config);
  assert.match(v, /1 report had readings for every listed check, 1 had some and 1 had none/);
  assert.match(v, /1 report with an unknown meter result/);
  assert.match(v, /Only a nearby visit/);
  assert.match(v, /blur · miss \(reported\)/);
  assert.equal(v.split('skips · unknown').length, 2);
  for (const x of [a,b,c]) assert.equal(v.split('href="#report-' + x.id + '"').length, 2);
  delete s.reportCoverage.meterRows;
  assert.doesNotMatch(coverageSection(s, config), /Original readings|with an unknown meter result/);
});

// What he can read: the page without its style, its scripts and its embedded data.
const readable = (h) => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<script\b[\s\S]*?<\/script>/g, '');
const text = (h) => unesc(readable(h).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const tileOf = (h, key) => {
  const m = h.match(new RegExp(`<article class="tile v-(\\w+)" data-ss-id="tile-${key}"[\\s\\S]*?</article>`));
  assert.ok(m, `tile ${key} is there`);
  return { verdict: m[1], html: m[0], text: text(m[0]) };
};
const SHAPE = { green: /class="f-good"/, amber: /class="f-warn"/, red: /class="f-bad"/, gray: /class="s-none"/ };
const has = (t, wants, what) => { for (const w of wants) assert.ok(t.includes(w), `${what}: ${w}\n--- in: ${t.slice(0, 2000)}`); };

// ---------- the whole page ----------

test('one self-contained file: doctype, viewport, light and dark, nothing loaded from anywhere', () => {
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /<meta name="color-scheme" content="light dark">/);
  assert.match(css(html), /@media \(prefers-color-scheme:dark\)\{:root\{/);
  for (const bad of [/<script[^>]*\bsrc=/i, /<link\b/i, /@import/i, /url\(/i, /<img\b/i, /<iframe\b/i, /@font-face/i, /<object\b/i, /<embed\b/i]) {
    assert.doesNotMatch(html, bad, `no ${bad}`);
  }
  assert.doesNotMatch(css(html), /https?:/);
  assert.equal(count(html, /<script\b/g), 2); // the day's data (JSON, not run) and the copy button's script
  assert.equal(count(html, /<\/script>/g), 2);
  const run = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(run, /https?:|fetch\(|XMLHttpRequest|import\(/);
});

test('the sections in order, each with data-ss-id; radii of 8 px or less; no stripe on one side; fits 390 px', () => {
  const sections = [...html.matchAll(/<section\b([^>]*)>/g)].map((m) => m[1]);
  assert.equal(sections.length, 12);
  for (const attrs of sections) assert.match(attrs, /data-ss-id="[\w-]+"/);
  // last night's Play at 4x comes right after the devices (his 16:12 note of Fri 11 Dec 2026)
  assert.deepEqual(sections.map((a) => a.match(/data-ss-id="([\w-]+)"/)[1]),
    ['devices', 'play4x', 'recheck', 'noticed', 'fixes', 'builds', 'main', 'cells', 'views', 'lab', 'trend', 'unseen']);
  assert.deepEqual([...html.matchAll(/<h2 id="h-[\w-]+">([^<]+)<\/h2>/g)].map((m) => unesc(m[1])),
    ['Devices', 'Play at 4x', 'Waiting for your look', 'What you noticed', 'Fix queue', 'Builds and copies', "Main's health", 'Cells', 'Views × devices', 'Lab', 'Trend', 'What it could not see today']);
  const ids = [...html.matchAll(/data-ss-id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'every data-ss-id is unique');
  for (const id of ['top', 'about', 'recheck-counts', 'copies', 'stale-use', 'stale-notes', 'play4x-machines', 'sweep-fails', 'requests']) assert.ok(ids.includes(id), id);
  const style = css(html);
  const radii = [...style.matchAll(/border-radius:\s*([^;}]+)/g)].map((m) => m[1].trim());
  assert.ok(radii.length > 0);
  for (const r of radii) assert.ok(/^\d+(\.\d+)?px$/.test(r) && parseFloat(r) <= 8, `radius ${r}`);
  for (const rx of html.matchAll(/\brx="([\d.]+)"/g)) assert.ok(Number(rx[1]) <= 8);
  assert.doesNotMatch(style, /border-(left|right|inline-start|inline-end)\b|inset/);
  for (const m of style.matchAll(/(?:^|[{;\s])(min-width|width)\s*:\s*(\d+(?:\.\d+)?)px/g)) {
    assert.ok(Number(m[2]) <= 390, `${m[1]}: ${m[2]}px fits a 390 px screen`);
  }
  assert.match(style, /\.scroll\{overflow-x:auto/); // wide tables scroll inside the page, the page itself does not
  // every table sits in a scroller
  assert.equal(count(html, /<table\b/g), count(html, /<div class="scroll"[^>]*><table\b/g));
});

test("where the store stops: in the header and at the top of the notes, and a note after it reads not judged yet (review F2)", () => {
  const sum = clone(sample);
  sum.telemetry = { syncedAt: null, newestTs: null, complete: false, through: '2026-12-10 17:48', store: null };
  const n = sum.notes.items.find((x) => x.caught === 'no-telemetry');
  Object.assign(n, { afterReach: true, why: "after the store's reach (17:48): not judged yet" });
  const h = renderPage({ summary: sum, history: sampleHistory, config });
  const line = 'The store stops at 17:48: what came later is not judged yet.';
  assert.ok(text(h.match(/<header[\s\S]*?<\/header>/)[0]).includes(line), 'the header says where the store stops');
  assert.ok(text(sectionOf(h, 'noticed')).includes(line), 'and the notes block');
  assert.ok(text(sectionOf(h, 'noticed')).includes("after the store's reach, not judged yet"));
  assert.ok(text(sectionOf(h, 'noticed')).includes("Not judged yet: after the store's reach (17:48): not judged yet"));
  assert.ok(text(sectionOf(h, 'unseen')).includes("came after the store's reach"));
  // a store that holds the whole day says nothing of it
  assert.ok(!text(html).includes('The store stops at'));
  const whole = clone(sample);
  whole.telemetry = { complete: true, through: '2026-12-11 03:00' };
  assert.ok(!text(renderPage({ summary: whole, history: sampleHistory, config })).includes('The store stops at'));
});

test('headline: the M5 against its target, the other devices you used, the fixes waiting, main\'s failing checks', () => {
  const h = headline(sample);
  assert.equal(h, 'M5 2.6 (target 0) · iPad 5.5 · Pixel 10 42.8 · Pixel 9 5.3 · 5 fixes wait for your look · main 84 failing');
  assert.doesNotMatch(h, /\n/);
  assert.ok(html.includes(`<p class="headline">${esc(h)}</p>`));
  assert.ok(html.includes('<title>Orbiflow: the state of jerk, daily · Thu 10 Dec 2026</title>'));
  assert.ok(html.includes('<h1>Orbiflow: the state of jerk, daily <span class="sub">· Thu 10 Dec 2026</span></h1>'));
  // one fix, no main count, the M5 scored by the lab, a device scored by the lab is left out after the first
  const s = clone(sample);
  s.recheck = s.recheck.filter((r) => r.status !== 'waiting' || r.noteId === 'n-1207-171903');
  s.main = { ...s.main, failing: null, measured: false };
  s.devices.m5 = { ...s.devices.m5, per1k: 0.5, source: 'lab' };
  s.devices.pixel9 = { ...s.devices.pixel9, source: 'lab' };
  assert.equal(headline(s), 'M5 0.5 in the lab (target 0) · iPad 5.5 · Pixel 10 42.8 · 1 fix waits for your look');
});

// ---------- the tiles ----------

test('the old page: a smaller row of its own under the tile, never in its number; both pages\' copies linked at the foot', () => {
  const OLD = base.app.pages.old;
  const ipad = tileOf(html, 'ipad');
  // the iPad used it today: its attended rate by copy
  has(ipad.text, [`${OLD.short}: Pages 5.5 · spacesheep 8.6 per 1000 while you used it (2,700 frames)`], 'the iPad tile');
  assert.ok(ipad.text.includes(String(sample.devices.ipad.per1k)), 'the tile\'s own number is Orbiflow\'s');
  // the laptop used it earlier in the week only
  has(tileOf(html, 'm5').text, [`${OLD.short}: not opened today; last Tue 8 Dec 21:05`], 'the M5 tile');
  // a device that never opened it in the week has no row
  for (const k of ['mini', 'pixel10', 'pixel9']) assert.ok(!tileOf(html, k).html.includes('class="pagerow"'), k);
  // seen today but never while he used it
  const s = clone(sample);
  s.devices.pixel9.pageRows = [{ key: 'old', name: OLD.name, short: OLD.short, episodes: 3, frames: 1800, skips: 0,
    attended: { episodes: 0, frames: 0, skips: 0, per1k: null }, recentTs: null }];
  has(tileOf(renderPage({ summary: s, history: sampleHistory, config }), 'pixel9').text, [`${OLD.short}: 1,800 frames seen, none while you used it`], 'the Pixel 9 tile');
  // the foot names both pages, each with its two copies
  const foot = html.match(/<p>Made from the telemetry of[\s\S]*?<\/p>/)[0];
  for (const url of [PAGE_URL, base.app.pages.orbiflow.spaceUrl, OLD.pageUrl, OLD.spaceUrl]) assert.ok(foot.includes(`href="${esc(url)}"`), url);
  assert.ok(foot.indexOf(PAGE_URL) < foot.indexOf(OLD.pageUrl), 'Orbiflow first');
  // with the split at "one" the host line names no page
  const one = { ...config, app: { ...config.app, split: 'one' } };
  const p10 = clone(sample);
  p10.pages = { ...p10.pages, split: 'one' };
  p10.devices.pixel10.byHost = { pages: { episodes: 10, frames: 6000, skips: 100, per1k: 16.67 }, spacesheep: { episodes: 30, frames: 18000, skips: 1181, per1k: 65.61 } };
  const t1 = tileOf(renderPage({ summary: p10, history: sampleHistory, config: one }), 'pixel10').text;
  assert.ok(t1.includes('Pages 16.7 · spacesheep 65.6 per 1000') && !t1.includes(`${base.app.pages.orbiflow.short} · Pages`), t1.slice(0, 400));
  p10.pages.split = 'page';
  assert.ok(tileOf(renderPage({ summary: p10, history: sampleHistory, config }), 'pixel10').text.includes(`${base.app.pages.orbiflow.short} · Pages 16.7`));
});

test('a tile shows its two hosts side by side when both drew 600 attended frames, with the study under it; the score stays over both', () => {
  const s = clone(sample);
  s.devices.pixel10.byHost = {
    pages: { episodes: 10, frames: 6000, skips: 100, per1k: 16.67, ms: null },
    spacesheep: { episodes: 30, frames: 18000, skips: 1181, per1k: 65.61, ms: null },
    other: { episodes: 0, frames: 0, skips: 0, per1k: null, ms: null },
  };
  s.devices.ipad.byHost = {
    pages: { episodes: 50, frames: 99000, skips: 500, per1k: 5.05, ms: null },
    spacesheep: { episodes: 1, frames: 400, skips: 9, per1k: 22.5, ms: null },
  };
  // the study's address is private (config.private.hostSplit.study): a synthetic one here
  const study = { url: 'https://spacesheep.dev/@example/host-study', label: 'Why spacesheep skips more (study in progress)' };
  const withStudy = { ...config, private: { ...config.private, hostSplit: { study } } };
  assert.equal(config.hostSplit.study, undefined, 'the public config names no study');
  const h = renderPage({ summary: s, history: sampleHistory, config: withStudy });
  const p10 = tileOf(h, 'pixel10');
  has(p10.text, ['Pages 16.7 · spacesheep 65.6 per 1000', 'Why spacesheep skips more (study in progress)'], 'the Pixel 10 tile');
  assert.ok(p10.html.includes(`href="${esc(study.url)}"`));
  assert.ok(!tileOf(renderPage({ summary: s, history: sampleHistory, config }), 'pixel10').html.includes('host-study'), 'no private study, no link');
  // spacesheep lower than Pages: the split, but no study of why spacesheep skips more
  const lower = clone(s);
  lower.devices.pixel10.byHost.spacesheep = { ...lower.devices.pixel10.byHost.spacesheep, skips: 18, per1k: 1 };
  const pl = tileOf(renderPage({ summary: lower, history: sampleHistory, config: withStudy }), 'pixel10');
  assert.ok(pl.text.includes('Pages 16.7 · spacesheep 1.0 per 1000') && !pl.html.includes('host-study'), 'no study link when spacesheep skipped less');
  assert.ok(p10.text.includes('42.8'), 'the big number is still the rate over both hosts');
  const ipad = tileOf(h, 'ipad');
  assert.ok(!ipad.html.includes('class="hosts"'), 'spacesheep drew under 600 attended frames on the iPad: no split');
  assert.ok(!tileOf(html, 'pixel10').text.includes('Pages '), 'no byHost, no split');
  assert.ok(!p10.text.includes('same build'), 'no build per host given: no build note');

  // the two hosts ran different builds: said, since the split then mixes the host with the build
  s.devices.pixel10.byHost.pages.topBuild = { build: 'fb5c68f0', share: 1 };
  s.devices.pixel10.byHost.spacesheep.topBuild = { build: '01fd7cd0', share: 1 };
  s.devices.pixel10.byHost.sameBuild = [];
  const diff = tileOf(renderPage({ summary: s, history: sampleHistory, config }), 'pixel10');
  assert.ok(diff.text.includes('not the same build: mostly fb5c68f on Pages, 01fd7cd on spacesheep'), diff.text);
  // a build both hosts ran: the hosts compared alone
  s.devices.pixel10.byHost.sameBuild = [{ build: '0ac309d0', pages: { frames: 39644, skips: 674, per1k: 17.0 }, spacesheep: { frames: 17978, skips: 1178, per1k: 65.53 } }];
  const same = tileOf(renderPage({ summary: s, history: sampleHistory, config }), 'pixel10');
  assert.ok(same.text.includes('the same build, 0ac309d: Pages 17.0 · spacesheep 65.5'), same.text);
  assert.ok(!same.text.includes('not the same build'));
  // a build of another page's repository (config.app.pages) is named by it
  s.devices.pixel10.byHost.sameBuild = [];
  s.builds.resolved = { ...s.builds.resolved, '01fd7cd0': { id: '01fd7cd0', known: true, onMain: true, commitsBehind: 0, hoursBehind: 0, repoName: 'Orbiflow' } };
  const orb = tileOf(renderPage({ summary: s, history: sampleHistory, config }), 'pixel10');
  assert.ok(orb.text.includes('not the same build: mostly fb5c68f on Pages, Orbiflow 01fd7cd on spacesheep'), orb.text);
});

test('with the in-use table: a stale build is behind the newest build live when he used it, said so in the tile, the table and the rule; another repository\'s build is tagged', () => {
  const s = clone(sample);
  s.builds.staleRef = 'newest';
  const rows = s.devices.m5.buildsBySkips;
  rows[0] = { ...rows[0], stale: true, ref: 'newest', newest: 'abc1234', commitsBehind: 6, pageCommitsBehind: 4, hoursBehind: 3.5, offMain: false, onMain: true };
  rows[1] = { ...rows[1], repoName: 'Orbiflow', stale: false, offMain: false, onMain: true };
  const h = renderPage({ summary: s, history: sampleHistory, config });
  const m5 = tileOf(h, 'm5');
  assert.ok(m5.text.includes('3.5 h behind the newest then'), m5.text);
  assert.ok(m5.html.includes('4 page commits / 3.5 h behind the newest build then, when you last ran it'), 'the tag says it in full on hover');
  assert.ok(/<span class="tag" title="a build of the Orbiflow repository, judged against its own main">Orbiflow<\/span>/.test(m5.html));
  const b = text(sectionOf(h, 'builds'));
  has(b, ['A build is stale when it is more than 2 hours behind the newest build live when you used it.', 'On builds more than 2 h behind the newest then'], 'builds');
  assert.ok(text(sectionOf(h, 'noticed')).includes('how far it was behind the newest build live when you used it'));
});

test('a missing visit cannot establish whether a fix is deployed', () => {
  const s = clone(sample);
  s.recheck = [...s.recheck, { ...s.recheck.find((r) => r.status === 'waiting'), noteId: 'n-not-live', liveTs: null,
    why: 'the fix is not live yet: no episode on any device ran a build that holds it' }];
  assert.match(headline(s), /· 5 fixes wait for your look ·/);
  const sec = sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'recheck');
  has(text(sec), ['5 waiting', '1 without a recorded visit', 'notes from the last 14 days', 'The gesture and result can still be unknown'], 'the chips');
  assert.doesNotMatch(text(sec), /not live yet/);
});

test('the live tile gives graded episodes as the denominator and distinguishes unreported sharpness', () => {
  const s = clone(sample);
  const tile = () => tileOf(renderPage({ summary: s, history: sampleHistory, config }), 'm5').text;
  s.devices.m5.live.attendedQuality = { gradedEpisodes: 4, softEpisodes: 2, blurryEpisodes: 1 };
  assert.ok(tile().includes('1 blurry · 2 soft out of 4 graded episodes during use'));
  s.devices.m5.live.attendedQuality = { gradedEpisodes: 0, softEpisodes: 0, blurryEpisodes: 0 };
  assert.ok(tile().includes('No sharpness grades during use'));
});

test('five tiles: the verdict as colour, shape and word; the attended rate against the target; basis; left running; builds', () => {
  const tiles = [...html.matchAll(/<article class="tile v-(\w+)" data-ss-id="tile-(\w+)"/g)].map((m) => [m[2], m[1]]);
  assert.deepEqual(tiles, [['m5', 'red'], ['mini', 'gray'], ['ipad', 'red'], ['pixel10', 'red'], ['pixel9', 'amber']]);
  const word = { amber: 'amber', green: 'green', red: 'red', gray: 'no data' };
  for (const [key, v] of tiles) {
    const t = tileOf(html, key);
    assert.match(t.html, new RegExp(`<div class="verdict"><svg[\\s\\S]*?</svg><b>${word[v]}</b></div>`), `${key} says ${word[v]}`);
    assert.match(t.html.match(/<div class="verdict">[\s\S]*?<\/div>/)[0], SHAPE[v], `${key} has the ${v} shape`);
    assert.match(t.text, /skips per 1000 frames/);
    assert.ok(t.text.includes(sample.devices[key].why), `${key} says why`);
  }
  has(tileOf(html, 'm5').text, ['2.6 skips per 1000 frames while you used it', 'target 0 · red above 2', 'counted at hand-over',
    'left running: 1.1 per 1000 over 14.2 h, not in the score', '↑ worse than the 7-day median of 2.0', '160,000 frames while you used it in 210 episodes',
    'another window of the page drew during 18 % of these frames: 4.9 per 1000 then, 2.1 alone', 'lab: 0.6 skips per 1000 frames in 6 scenarios',
    'last seen Fri 11 Dec 00:37', 'Builds, most skips first', 'fb3a91d not on main 316 skips · 7.9 per 1000', '7c41e2a 72 skips · 0.8 per 1000',
    '7b9d0f3 9.2 h behind main 28 skips · 0.9 per 1000',
    "fb3a91d, not on main, holds 76 % of the skips; on main's builds: 0.8 per 1000 over 120,000 frames."], 'M5 tile');
  has(tileOf(html, 'mini').text, ['– skips per 1000 frames', 'target 1 · red above 5', 'no rate today', 'no frames seen today',
    'lab: 7.4 ms a frame (median of 6 traces); against the night before: 2 slower, 1 faster, 2 the same', 'no telemetry in the days on record'], 'mini tile');
  has(tileOf(html, 'ipad').text, ['5.5 skips per 1000 frames while you used it', 'target 2 · red above 5', 'left running: 3.0 per 1000 over 1.5 h, not in the score',
    'lab: not run at night: no lock check that fails closed exists yet, and a run would have to open a browser on it',
    'What you could set: Auto-Lock: Never, the iPad unlocked on its charger in a stand, Remote Automation on, and your OK for a run to open a browser on it',
    'last seen 22:16', '7b9d0f3 9.2 h behind main 240 skips · 6.0 per 1000'], 'iPad tile');
  const p10 = tileOf(html, 'pixel10');
  has(p10.text, ['42.8 skips per 1000 frames while you used it', 'counted as shown on screen', '9a0b1c2 not on main 550 skips · 45.8 per 1000'], 'Pixel 10 tile');
  assert.doesNotMatch(p10.html, /class="offmain"/); // its build off main holds 40 % of the skips, not most
  has(tileOf(html, 'pixel9').text, ['5.3 skips per 1000 frames while you used it', 'target 5 · red above 8', '→ steady: 7-day median 5.1',
    'e5d2c07 rebased onto main as a3c9e1f 3.1 h behind main 800 skips · 5.3 per 1000', 'lab: not reached (screen off since 05:10)'], 'Pixel 9 tile');
  // "not on main" and "behind main" carry a shape as well as their colour
  assert.match(tileOf(html, 'm5').html, /<span class="tag" title="[^"]*"><svg[^>]*>[\s\S]*?class="f-bad"[\s\S]*?<\/svg>not on main<\/span>/);
  assert.match(tileOf(html, 'm5').html, /<span class="tag"><svg[\s\S]*?class="f-warn"[\s\S]*?<\/svg>9\.2 h behind main<\/span>/);
});

test('a green tile, and a tile from stage one\'s telemetry (every episode, no attended split)', () => {
  const s = clone(sample);
  s.devices.m5 = { ...s.devices.m5, per1k: 0, skips: 0, verdict: 'green', why: 'Green: no skips in 160,000 frames while you used it, on the target of 0.', offMain: null,
    buildsBySkips: s.devices.m5.buildsBySkips.map((b) => ({ ...b, skips: 0, per1k: 0 })) };
  const h = renderPage({ summary: s, history: sampleHistory, config });
  const t = tileOf(h, 'm5');
  assert.equal(t.verdict, 'green');
  assert.match(t.html.match(/<div class="verdict">[\s\S]*?<\/div>/)[0], SHAPE.green);
  assert.match(t.text, /green 0 skips per 1000 frames while you used it/);
  assert.match(headline(s), /^M5 0 \(target 0\) · /);
  const v1 = score({ date: '2026-12-10', agg: { date: '2026-12-10', episodes: 9, builds: {}, devices: { m5: { label: 'x', episodes: 9, frames: 90000, skips: 45, per1k: 0.5, worstViews: [] } }, views: [], excluded: {} },
    notes: [], labs: [], history: null, config, now: NOW });
  const t1 = tileOf(renderPage({ summary: v1, history: null, config }), 'm5');
  assert.equal(t1.verdict, 'amber');
  has(t1.text, ['0.5 skips per 1000 frames', '90,000 frames seen in 9 episodes'], 'stage-one tile');
  assert.doesNotMatch(t1.text, /while you used it|left running|counted (at|as)/);
});

test('trendDirection: up is worse, a small move is steady, no rate is none', () => {
  assert.equal(trendDirection(sample.devices.m5), 'worse');
  assert.equal(trendDirection(sample.devices.pixel9), 'steady');
  assert.equal(trendDirection(sample.devices.mini), null);
  assert.equal(trendDirection({ per1k: 1, trend: { median7: 3, delta: -2 } }), 'better');
  assert.equal(trendDirection({ per1k: 0.05, trend: { median7: 0, delta: 0.05 } }), 'steady');
  assert.equal(trendDirection({ per1k: 1, trend: { median7: null, delta: null } }), null);
});

// ---------- waiting for your look ----------

test('a response with no pointer movement is visible separately even without a matching gesture', () => {
  const responseOnly = { input: 'mouse', episodeId: 91, build: '321abcd', load: 'pressure', ms: 90 };
  for (const episodeId of [null, 84]) {
    const r = { ...sample.recheck.find(r => r.status === 're-seen'), measurement: {
      label: 'mouse drag timing', episodeId, responseOnly, build: '123abcd', load: 'lower', detail: 'submission 25 ms' } };
    const html = renderPage({ summary: { ...sample, recheck: [r] }, history: sampleHistory, config });
    const body = sectionOf(html, 'recheck');
    assert.match(body, episodeId ? /submission 25 ms/ : /No matching return measurement for mouse drag timing yet/);
    assert.match(body, /episode 91 on 321abcd .*high CPU pressure.*mouse response.*90 ms to submission .*timing origin unknown.*no new movement/i);
    assert.doesNotMatch(body, /drag timing in episode 91/);
  }
});

test('a return shows the model and pressure of the gesture chosen for comparison', () => {
  const r = { ...sample.recheck.find(r => r.status === 're-seen'), devKey: 'ipad', devModel: 'M1', reSeenLoad: 'lower',
    followUp: { episodeId: 84, load: 'pressure' }, measurement: {
      label: 'mouse drag timing', episodeId: 85, build: '123abcd', load: 'lower', detail: 'first changed picture 25 ms' } };
  const html = renderPage({ summary: { ...sample, recheck: [r] }, history: sampleHistory, config });
  const body = sectionOf(html, 'recheck');
  assert.match(body, /M1 iPad Pro/);
  assert.match(body, /Episode 84 had high CPU pressure. Repeat at lower pressure/);
  assert.match(body, /mouse drag timing in episode 85 on 123abcd .*nominal or fair CPU pressure.*first changed picture 25 ms.*Visual result unverified/);
});

test('blocked, stale, lower and unsupported readings stay with their own return episodes', () => {
  const r = { ...sample.recheck.find(r => r.status === 're-seen'), reSeenEpisodeId: 81, reSeenLoad: 'unknown',
    followUp: { episodeId: 82, load: 'lower' }, measurement: {
      label: 'mouse drag timing', episodeId: 83, build: '123abcd', load: 'unknown', detail: 'camera hold',
      comparison: { episodeId: 82, build: '123abcd', load: 'lower', detail: 'two skips' },
      responseOnly: { episodeId: 84, build: '123abcd', load: 'unknown', ms: 90, input: 'mouse' } },
    returnLoads: [
      { episodeId: 81, v: 1, cpuStatus: 'blocked', lagSamples: 5, lagLate: 2, lagMaxMs: 150 },
      { episodeId: 82, v: 1, cpuStatus: 'observed', cpuPeak: 'fair' },
      { episodeId: 83, v: 1, cpuStatus: 'stale', longTaskSupported: true, longTaskTotalMs: 107 },
      { episodeId: 84, v: 1, cpuStatus: 'unsupported', lagSamples: 3 },
    ] };
  const body = sectionOf(renderPage({ summary: { ...sample, recheck: [r] }, history: sampleHistory, config }), 'recheck');
  assert.match(body, /81[^.]*blocked[^.]*2\/5 timers late[^.]*150 ms.*Episode 82 had fair CPU pressure/);
  assert.match(body, /83 on 123abcd \(CPU pressure unknown.*stale.*107 ms in long tasks.*camera hold/);
  assert.match(body, /Compare episode 82 on 123abcd \(fair CPU pressure.*two skips/);
  assert.match(body, /episode 84 on 123abcd \(CPU pressure unknown.*unsupported.*90 ms/);
  assert.doesNotMatch(body, /0\/3 timers late|high CPU pressure/);
});

test('each return reading gets a separate line and only one visual caveat', () => {
  const r = { ...sample.recheck.find(r => r.status === 're-seen'), measurement: {
    label: 'visible skip counter', episodeId: null, also: [
      { label: 'Play timing', episodeId: 30, load: 'pressure', build: 'deca123', detail: 'camera hold 87 ms' },
      { label: 'browser frame timing', episodeId: 31, load: 'lower', build: 'deca124', detail: '1 held <sample>' },
    ] } };
  const body = sectionOf(renderPage({ summary: { ...sample, recheck: [r] }, history: sampleHistory, config }), 'recheck');
  assert.match(body, /visible skip counter yet\.<br>Return measurement for Play timing.*high CPU pressure.*87 ms\.<br>Return measurement for browser frame timing.*nominal or fair.*1 held &lt;sample&gt;/);
  assert.equal(body.match(/Visual result unverified/g)?.length, 1);
});

test('waiting for your look: chips with the counts; each fix with his note\'s time and words, device, view, fix commit and a link to the view', () => {
  const s = sectionOf(html, 'recheck');
  assert.deepEqual([...s.matchAll(/<span class="chip st-(\w+)"><svg[\s\S]*?<\/svg>(\d+ [^<]+)<\/span>/g)].map((m) => [m[1], m[2]]),
    [['amber', '5 waiting'], ['red', '1 reopened'], ['gray', '1 revisited']]);
  const items = [...s.matchAll(/<li class="recheck" data-ss-id="recheck-([\w-]+)">([\s\S]*?)<\/li>/g)];
  // the order: what was reopened, then the live fixes still waiting, newest note first; the re-seen ones folded at the end
  const byNew = (a, b) => b.noteTs - a.noteTs;
  const want = [...sample.recheck.filter((r) => r.status === 'reopened').sort(byNew),
    ...sample.recheck.filter((r) => r.status === 'waiting').sort(byNew),
    ...sample.recheck.filter((r) => r.status === 're-seen').sort(byNew)];
  assert.deepEqual(items.map((m) => m[1]), want.map((r) => r.noteId));
  assert.deepEqual(items.map((m) => m[2].match(/<span class="chip st-\w+"><svg[\s\S]*?<\/svg>([^<]+)<\/span>/)[1]),
    ['reopened', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting', 'revisited']);
  assert.match(s, /<details class="more"><summary>1 view revisited<\/summary><ol class="notes"><li class="recheck" data-ss-id="recheck-/);
  const itemOf = (r) => items.find((m) => m[1] === r.noteId)[2];
  for (const r of sample.recheck) {
    const li = itemOf(r);
    assert.ok(li.includes(`<blockquote>${esc(r.text)}</blockquote>`), `${r.noteId}: his words`);
    assert.ok(li.includes(`<code>${r.fixCommit}</code>`), `${r.noteId}: the fix`);
    assert.ok(li.includes(`href="${esc(r.link)}"`), `${r.noteId}: opens the view`);
  }
  has(text(itemOf(sample.recheck[0])), ['waiting Mon 7 Dec 17:19 M5 · 2223 · chain', 'first linked change e19a7c33 “Unfold starts from the tile as drawn”, Tue 8 Dec 09:45',
    'live since 11:10 (first on the M5 laptop)', 'open this view (on the M5, to re-check it there)'], 'a waiting item');
  has(text(itemOf(sample.recheck[2])), ['iPad · 3∗3 · jets', 'no attended episode in 3∗3 · jets on the M4 iPad Pro'], 'the star as he writes it');
  has(text(itemOf(sample.recheck[5])), ['reopened Tue 8 Dec 10:15 iPad · 238 · pebbles', 'his note of 14:05 on the M4 iPad Pro complains about 238 · pebbles again'], 'reopened');
  // past RECHECK_OPEN (8) live fixes waiting, the older ones fold
  const many = clone(sample);
  const w = sample.recheck.find((r) => r.status === 'waiting');
  many.recheck = Array.from({ length: 11 }, (_, k) => ({ ...w, noteId: `n-many-${k}`, noteTs: w.noteTs + k * 60000 }));
  const ms = sectionOf(renderPage({ summary: many, history: sampleHistory, config }), 'recheck');
  const open = ms.split('<details')[0];
  assert.equal([...open.matchAll(/data-ss-id="recheck-n-many-/g)].length, 8);
  assert.ok(open.includes('data-ss-id="recheck-n-many-10"') && !open.includes('data-ss-id="recheck-n-many-2"'), 'the newest open');
  assert.match(ms, /<summary>3 older fixes waiting<\/summary>/);
  // not made today, or failed, is said; an empty queue is said as such
  const none = clone(sample);
  none.recheck = null;
  assert.ok(text(sectionOf(renderPage({ summary: none, history: sampleHistory, config }), 'recheck')).includes('The re-check queue was not made today.'));
  none.run = { failures: [{ step: 'recheck', error: 'git log timed out' }] };
  assert.ok(text(sectionOf(renderPage({ summary: none, history: sampleHistory, config }), 'recheck')).includes('The re-check queue could not be made today: git log timed out.'));
  const empty = clone(sample);
  empty.recheck = [];
  assert.ok(text(sectionOf(renderPage({ summary: empty, history: sampleHistory, config }), 'recheck')).includes('Nothing waits for your look'));
});

// ---------- what you noticed ----------

test('long lists fold: notes no instrument measures under their count, cells past the 12th in a table of their own', () => {
  const s = clone(sample);
  const base = s.notes.items[0];
  s.notes.items = [
    { ...base, id: 'n-ui-1', category: 'ui', caught: 'no' },
    { ...base, id: 'n-jerk-1', category: 'jerk', caught: 'yes' },
    { ...base, id: 'n-math-1', category: 'math', caught: 'no' },
    { ...base, id: 'n-visual-1', category: 'visual', caught: 'no' },
  ];
  const h = renderPage({ summary: s, history: sampleHistory, config });
  const [open, folded = ''] = sectionOf(h, 'noticed').split('<details class="more">');
  assert.deepEqual([...open.matchAll(/data-ss-id="note-([\w-]+)"/g)].map((m) => m[1]), ['n-jerk-1', 'n-visual-1'], 'jerk and visual open, in order');
  assert.deepEqual([...folded.matchAll(/data-ss-id="note-([\w-]+)"/g)].map((m) => m[1]), ['n-ui-1', 'n-math-1']);
  assert.ok(text(folded).trim().startsWith('2 notes no instrument measures (interface, mathematics, features)'), text(folded).slice(0, 80));
  // every note of one kind: nothing to fold
  s.notes.items = s.notes.items.filter((n) => n.category === 'ui' || n.category === 'math');
  assert.ok(!sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'noticed').includes('<details class="more">'));

  const c = clone(sample);
  c.cells = Array.from({ length: 15 }, (_, k) => ({ ...sample.cells[0], cell: `cell-${k + 1}` }));
  const cs = sectionOf(renderPage({ summary: c, history: sampleHistory, config }), 'cells');
  const [top, rest = ''] = cs.split('<details class="more">');
  assert.equal([...top.matchAll(/<tbody>[\s\S]*?<\/tbody>/g)][0][0].split('<tr>').length - 1, 12);
  assert.match(rest, /^<summary>3 more cells, ranked lower<\/summary>/);
  assert.ok(text(rest).includes('cell-13') && !text(top).includes('cell-13'));
  assert.match(rest, /<tr><td>13<\/td>/, 'the folded rows keep their rank');
});

test('Jets picture evidence reaches jerk, choppiness and simulation notes without changing their verdicts', () => {
  const { motion, picture, delta } = JSON.parse(readFileSync(join(ROOT, 'fixtures/jet-picture.json'), 'utf8'));
  const ts = Date.parse('2026-12-10T20:00:00Z');
  const episode = slim({ id: 11, ts, app: 'orbiflow', host: 'github-pages', deviceLabel: 'macOS 26 · Chrome 158 · M5 Max',
    sig: '3333', print: 'jets', chart: 'disc', primaryAction: 'drag', frames: motion.frames, skips: 0, jetMotion: motion }, config);
  const agg = aggregate([episode], config);
  for (const symptom of ['The Jets look jerky.', 'The Jets look choppy.', 'The fluid moves too slowly.']) {
    const input = [{ id: 'n-test', ts, text: 'Feedback for Orbiflow. ' + symptom }];
    const joined = patch => joinNotes(input, [{ ...episode, jetMotion: { ...motion, ...patch } }], config,
      { caughtJerk: ruleCaughtJerk, baselines: {}, block: false });
    const notes = joined({ ...picture, ...delta });
    assert.equal(notes[0].episodeId, 11);
    assert.equal(notes[0].caught, 'no');
    assert.equal(notes[0].why, joined({})[0].why);
    const summary = score({ date: '2026-12-10', agg, notes, labs: [], history: null, config, now: NOW });
    const card = text(sectionOf(renderPage({ summary, config }), 'noticed'));
    for (const evidence of [card, summary.fixQueue[0].prompt]) {
      has(evidence, ['solver 0.75 simulated s/s', 'sampled scene before bloom 48 changes/s (6/30 held over 500 of 4000 ms)',
        'longest hold 3 intervals, 2 unclear', 'fixed-camera subset 50 changes/s (4/20 held over 320 ms)',
        'fixed-camera change 0.25 median, 2 peak RGB levels per draw (2 qualifying runs)',
        'Display FPS and freezes require separate evidence.'], symptom);
      assert.doesNotMatch(evidence, /sampled-scene-pulse/);
    }
  }
});

test('scene alerts and nearby dye stay with their own episode in the daily page and prompt', () => {
  const { motion } = JSON.parse(readFileSync(join(ROOT, 'fixtures/jet-picture.json'), 'utf8'));
  const ts = Date.parse('2026-12-10T20:00:00Z');
  const row = { ts, app: 'orbiflow', host: 'github-pages', deviceLabel: 'macOS 26 · Chrome 158 · M5 Max',
    buildId: 'test123', sessionId: 'tab', sig: '3333', print: 'jets', chart: 'disc', zoom: 1, frames: motion.frames, skips: 0 };
  const input = [{ id: 'n-test', ts, text: 'Feedback for Orbiflow. The Jets move too slowly. Scrolling is fast.' }];
  for (const flag of ['sampled-scene-repeat', 'sampled-scene-pulse']) {
    const episodes = [
      slim({ ...row, id: 11, ts: ts - 8000, primaryAction: 'wheel', anomalies: [{ kind: flag }] }, config),
      slim({ ...row, id: 12, primaryAction: 'ambient', jetMotion: motion }, config),
    ];
    const agg = aggregate(episodes, config);
    const notes = joinNotes(input, episodes, config, { baselines: {}, block: false });
    const summary = score({ date: '2026-12-10', agg, notes, labs: [], history: null, config, now: NOW });
    for (const evidence of [text(sectionOf(renderPage({ summary, config }), 'noticed')), summary.fixQueue[0].prompt]) {
      has(evidence, [`Episode 11 recorded ${flag}`, 'Nearby episode 12 in the same tab',
        'fixed-camera dye 12.5 CSS px/s (3 pairs over 300 ms, 12 patches)'], flag);
      assert.doesNotMatch(evidence, /solver 0\.75 simulated/);
    }
    assert.match(summary.fixQueue[0].prompt, /repro-episode.mjs 11/);
  }
});

test('pop sources are linked at their own times and pressure stays beside the source', () => {
  const s = clone(sample);
  const n = s.notes.items.find(n => n.caught === 'yes');
  const earlier = { id: 12, ts: n.ts - 27000, build: 'ab123de', detail: 'scrolls-copies ×1 <sample>',
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } };
  const later = { id: 14, ts: n.ts + 27000, build: 'ab123de', detail: 'local-figure-pop ×1' };
  Object.assign(n, { episodeId: 13, episodeTs: n.ts, build: earlier.build, episodes: [12, 13, 14],
    popEvidence: [{ label: 'local figure pop', replay: 'No retained local figure pop · Other pops · chroma-pop ×1',
      others: [earlier, later] }] });
  const html = renderPage({ summary: s, history: sampleHistory, config });
  const card = sectionOf(html, 'noticed').split('data-ss-id="note-' + n.id + '"')[1].split('</li>')[0];
  for (const e of [earlier, later]) assert.ok(card.includes('?episode=' + e.id + '&amp;around=' + e.ts + '&amp;padSec=30&amp;buildId=' + e.build));
  assert.match(text(card), /Episode 13.*Replay · No retained local figure pop.*chroma-pop ×1.*2 other episodes.*Episode 12.*peak critical.*Episode 14/);
  assert.ok(card.includes('&lt;sample&gt;'));
  assert.doesNotMatch(card.split('<details')[0], /critical/);
});

test('recordings open by ID at their own time and possible leads remain distinct on both lists', () => {
  const s = clone(sample);
  const possible = s.notes.items.find(n => n.caught === 'no-telemetry');
  const matched = s.notes.items.find(n => n.caught === 'yes');
  Object.assign(matched, { episodeId: 25, episodeTs: matched.ts - 10000, build: 'abcdef1', episodes: [24, 25] });
  matched.otherJerk = { id: 24, ts: matched.ts - 141000, build: matched.build, motion: 'switch',
    why: '12 skips in 284 frames <tag>', loadContext: { v: 1, cpuStatus: 'unsupported' } };
  const near = possible.nearbyEpisode = { id: 28, ts: possible.ts + 1000, sig: '2223', print: 'jets',
    chart: 'disc', act: 'drag', build: '1234abc', browser: 'Chrome', reason: 'more repeated digits in the episode' };
  const render = () => renderPage({ summary: s, history: sampleHistory, config });
  const body = render();
  const href = (id, t, b) => `href="${config.telemetry.base}/?episode=${id}&amp;around=${t}&amp;padSec=30&amp;buildId=${b}"`;
  const notes = sectionOf(body, 'noticed');
  assert.ok(notes.includes(href(25, matched.episodeTs, matched.build)));
  assert.ok(notes.includes(href(24, matched.otherJerk.ts, matched.build)));
  assert.match(notes, /Other activity.*Episode 24.*switch.*12 skips in 284 frames &lt;tag&gt;.*unknown \(unsupported\).*Excluded from this verdict/);
  assert.match(notes, /2 episodes in the time window/);
  for (const section of [notes, sectionOf(body, 'unseen')]) {
    assert.ok(section.includes(href(28, near.ts, near.build)));
    assert.match(text(section), /Nearby only · Episode 28 · 1 s after · 2223 · jets · disc.*more repeated digits in the episode.*Excluded from the meter verdict/);
  }
  possible.afterReach = true;
  matched.episodeId = '25&device=private';
  const hidden = render();
  assert.doesNotMatch(hidden, /href="[^"]*(?:episode=28&amp;|episode=25|device=private)/);
});

test('what you noticed: each note with its time, his words, device, view, build and its lag behind main, caught or missed with why', () => {
  const s = sectionOf(html, 'noticed');
  const notes = [...s.matchAll(/<li class="note" data-ss-id="note-([\w-]+)">([\s\S]*?)<\/li>/g)];
  // the notes in order, then the requests for a test, listed apart (DESIGN-v3 §7)
  const ordered = [...sample.notes.items.filter((n) => !n.request), ...sample.notes.items.filter((n) => n.request)];
  assert.deepEqual(notes.map((m) => m[1]), ordered.map((n) => n.id));
  assert.deepEqual(notes.map((m) => m[2].match(/<span class="time">([^<]*)<\/span>/)[1]), ['09:12', '11:47', '14:05', '16:30', '19:22', '21:40', '23:05', '20:12']);
  for (const [i, n] of ordered.entries()) {
    const li = notes[i][2];
    assert.ok(li.includes(`<blockquote>${esc(n.text)}</blockquote>`), `note ${n.id}: his words`);
    assert.ok(li.includes(esc(n.why)), `note ${n.id}: why`);
  }
  assert.deepEqual([...s.matchAll(/<span class="chip st-\w+"><svg[\s\S]*?<\/svg>([^<]+)<\/span>/g)].map((m) => m[1]),
    ['caught', 'missed', 'partly caught', 'missed', 'no match', 'caught', 'caught', 'a request for a test']);
  const req = s.match(/<h3>Requests for a test<\/h3><ol class="notes" data-ss-id="requests">([\s\S]*?)<\/ol>/);
  assert.ok(req, 'the requests have a list of their own, under the notes');
  assert.deepEqual([...req[1].matchAll(/data-ss-id="note-([\w-]+)"/g)].map((m) => m[1]), ['n-1210-201244']);
  has(text(req[1]), ['20:12 a request for a test', 'feature request · device unknown', 'Why it is neither caught nor missed: he asks for a test to be built'], 'the request');
  // each note links its entry in REQUESTS.md (orbiflow's AGENTS.md), or says it has none yet
  const entry = sample.requests.find((e) => e.hm === '11:47');
  const n1147 = notes.find((m) => m[1] === 'n-1210-114731')[2];
  assert.ok(n1147.includes(`<a href="${esc(`https://github.com/yaroslavvb/orbiflow/blob/main/REQUESTS.md#${entry.slug}`)}" target="_blank" rel="noopener">its entry in REQUESTS.md</a>`), n1147);
  assert.ok(text(notes.find((m) => m[1] === 'n-1210-091204')[2]).includes('not in REQUESTS.md yet'));
  assert.equal(count(s, /you said the meter missed it<\/span>/g), 1);
  const t = text(s);
  has(t, ['jerk · M5 Max laptop · 4∗2 · jets · plane · build 7b9d0f3, 15 commits / 9.2 h behind main (stale) · 3 episodes',
    'jerk · Pixel 10 Pro XL · ∗238c · jets · uhp · build 7c41e2a, 4 commits / 1.6 h behind main · 3 episodes',
    'visual · M5 Max laptop · 3333 · jets · disc · build fb3a91d, not on main · 3 episodes',
    'jerk · Pixel 9 Pro XL · view unknown · build unknown',
    'jerk · Pixel 9 Pro XL · 4∗2 · jets · plane · build e5d2c07, rebased onto main as a3c9e1f, 6 commits / 3.1 h behind main (stale) · 2 episodes',
    '7 notes about the page: 3 caught, 1 partly caught, 2 missed by the instruments and 1 without a matching episode; in 1 note you said the meter missed it. 1 request for a test to be built is listed apart, under the notes'], 'notes');
});

// ---------- fix queue ----------

test('fix queue: ranked items with their evidence, a Copy button for each prompt, the prompt whole', () => {
  const s = sectionOf(html, 'fixes');
  const items = [...s.matchAll(/<li class="fix" data-ss-id="fix-(\d+)">([\s\S]*?)<\/details>\n<\/li>/g)];
  assert.deepEqual(items.map((m) => Number(m[1])), [1, 2, 3, 4, 5, 6]);
  for (const [i, f] of sample.fixQueue.entries()) {
    const li = items[i][2];
    assert.ok(li.includes(`<b>${esc(f.title)}</b>`));
    assert.match(li, new RegExp(`<button type="button" class="copy" data-copy="prompt-${f.rank}">Copy prompt</button>`));
    const pre = li.match(new RegExp(`<pre class="prompt" id="prompt-${f.rank}">([\\s\\S]*?)</pre>`))[1];
    assert.equal(unesc(pre), f.prompt, `fix ${f.rank}: the prompt, whole`);
    const ev = li.match(/<ul class="evidence">([\s\S]*?)<\/ul>/)[1];
    assert.deepEqual([...ev.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => unesc(m[1])), f.evidence);
    assert.ok(li.includes(`href="${esc(f.address)}"`), `fix ${f.rank} opens its view`);
  }
  has(text(items[0][2]), ['detector: make the instrument see it', 'answers your note at 11:47'], 'fix 1');
  assert.ok(text(items[1][2]).includes('answers your note at 16:30'));
  assert.ok(text(items[2][2]).includes('answers your note at 14:05 and your earlier note of Tue 8 Dec 10:15'));
  assert.ok(text(items[4][2]).includes('answers your note at 09:12'));
  assert.ok(text(items[5][2]).includes('answers your note at 23:05'));
  assert.doesNotMatch(items[1][2], /detector: make the instrument see it/);
});

// The copy script, run against a stub DOM.
function copyHarness({ clipboard = 'ok', execOk = true } = {}) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const calls = { written: null, selected: null, exec: 0 };
  const status = { textContent: '' };
  const details = { open: false };
  const pre = { textContent: sample.fixQueue[0].prompt, closest: (sel) => (sel === 'details' ? details : null) };
  const button = { getAttribute: (a) => (a === 'data-copy' ? 'prompt-1' : null), parentNode: { querySelector: (q) => (q === '.copy-status' ? status : null) } };
  let onClick = null;
  const sandbox = {
    document: {
      addEventListener: (type, fn) => { if (type === 'click') onClick = fn; },
      getElementById: (id) => (id === 'prompt-1' ? pre : null),
      createRange: () => ({ selectNodeContents(n) { this.node = n; } }),
      execCommand: (cmd) => { if (cmd === 'copy') calls.exec++; return execOk; },
    },
    window: { getSelection: () => ({ removeAllRanges() {}, addRange(r) { calls.selected = r.node; } }) },
    navigator: clipboard === 'none' ? {} : {
      clipboard: { writeText: (t) => { calls.written = t; return clipboard === 'ok' ? Promise.resolve() : Promise.reject(new Error('denied')); } },
    },
    setTimeout: () => 0, clearTimeout: () => {},
  };
  vm.runInNewContext(script, sandbox);
  const click = async () => {
    onClick({ target: { closest: (sel) => (sel === 'button[data-copy]' ? button : null) } });
    await new Promise((r) => setImmediate(r));
  };
  return { click, calls, status, details, pre };
}

test('the Copy button: the clipboard when it can, else it selects the prompt and copies or says how', async () => {
  const ok = copyHarness();
  await ok.click();
  assert.equal(ok.calls.written, sample.fixQueue[0].prompt);
  assert.equal(ok.status.textContent, 'Copied.');
  assert.equal(ok.calls.exec, 0);
  for (const clipboard of ['none', 'denied']) {
    const fb = copyHarness({ clipboard });
    await fb.click();
    assert.equal(fb.details.open, true, `${clipboard}: the prompt is opened`);
    assert.equal(fb.calls.selected, fb.pre, `${clipboard}: and selected`);
    assert.equal(fb.calls.exec, 1);
    assert.equal(fb.status.textContent, 'Copied.');
  }
  const sel = copyHarness({ clipboard: 'none', execOk: false });
  await sel.click();
  assert.equal(sel.calls.selected, sel.pre);
  assert.equal(sel.status.textContent, 'Selected: copy it with ⌘C, Ctrl+C or the menu.');
});

// ---------- builds and copies, main's health, cells ----------

test("builds and copies: main's head, each live copy against it, the share of his use on old builds, notes spoken on old builds", () => {
  const s = sectionOf(html, 'builds');
  const t = text(s);
  has(t, ["Main's head is c81f0a2 , committed Fri 11 Dec 01:20 (“The cusp keeps its tile under a twist”). A build is stale when it is more than 2 hours behind main."], 'head');
  const copies = [...s.match(/<ul class="copies"[\s\S]*?<\/ul>/)[0].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(copies.length, 2);
  assert.match(copies[0], SHAPE.amber);
  assert.ok(text(copies[0]).includes('Orbiflow · GitHub Pages (github.io) serves 7c41e2a (built 23:41): 4 commits / 1.6 h behind main (3 of them on the page).'));
  assert.ok(copies[0].includes(`href="${esc(PAGE_URL)}"`));
  assert.match(copies[1], SHAPE.red); // more than 2 hours behind
  assert.ok(text(copies[1]).includes('spacesheep (spacesheep.dev, framed) serves 7b9d0f3 (built 15:58): 15 commits / 9.2 h behind main (11 of them on the page).'));
  const table = s.match(/<div class="scroll" data-ss-id="stale-use">([\s\S]*?)<\/div>/)[1];
  const rows = table.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].split('</tr>').filter((r) => r.includes('<tr>'));
  assert.deepEqual(rows.map((r) => text(r).trim()), ['M5 160,000 19 % 25 %', 'mini no use today', 'iPad 120,000 33 % 0 %', 'Pixel 10 32,000 0 % 38 %', 'Pixel 9 210,000 100 % 0 %']);
  assert.deepEqual([...rows[4].matchAll(/<td class="c-(\w+)">/g)].map((m) => m[1]), ['red', 'green']);
  assert.deepEqual([...rows[0].matchAll(/<td class="c-(\w+)">/g)].map((m) => m[1]), ['amber', 'amber']);
  for (const m of table.matchAll(/<td class="c-(green|amber|red)">([\s\S]*?)<\/td>/g)) assert.match(m[2], /<svg class="ic"[\s\S]*%/); // a shape and a number
  const notes = [...s.match(/<ul class="plain" data-ss-id="stale-notes">([\s\S]*?)<\/ul>/)[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]).trim());
  assert.deepEqual(notes.map((n) => n.slice(0, 5)), ['09:12', '16:30', '23:05']);
  assert.ok(notes[1].endsWith('M5 · 3333 · jets · disc · build fb3a91d , not on main'), notes[1]);
  assert.ok(!notes[1].includes('“'), 'his words are under What you noticed, not here again');
  // nothing resolved: said, never guessed
  const u = clone(sample);
  u.builds.resolved = null;
  u.live = null;
  u.main.head = null;
  const tu = text(sectionOf(renderPage({ summary: u, history: sampleHistory, config }), 'builds'));
  has(tu, ["Main's head is not known today.", 'The live copies were not read today.', 'Which builds are on main is not known today, so these shares are not either.', 'Not known today.'], 'not resolved');
});

test("main's health: failing checks on main from the mini, the change from the night before, the new failures by name", () => {
  const s = sectionOf(html, 'main');
  const t = text(s);
  has(t, ['84 of 1,460 checks fail on main (build c81f0a2, on the M4 mini, ran Fri 11 Dec 03:20): 32 more than the night before (52).',
    'New since the night before (34)', 'and 22 more', 'Passing again (2)', 'All 84 failing checks'], "main's health");
  assert.match(s.match(/<p class="mainline">[\s\S]*?<\/p>/)[0], SHAPE.red);
  for (const n of sample.main.newFailures) assert.ok(s.includes(`<code>${esc(n)}</code>`), n);
  const fewer = clone(sample);
  fewer.main = { ...fewer.main, failing: 40, change: -12, newFailures: [], fixed: [] };
  const tf = text(sectionOf(renderPage({ summary: fewer, history: sampleHistory, config }), 'main'));
  has(tf, ['40 of 1,460 checks fail on main', '12 fewer than the night before (52).', 'No check fails that passed the night before.'], 'fewer');
  const gone = clone(sample);
  gone.main = { head: null, failing: null, measured: false, why: 'the mini could not be reached (ssh timed out)' };
  assert.ok(text(sectionOf(renderPage({ summary: gone, history: sampleHistory, config }), 'main')).includes('Not measured today: the mini could not be reached (ssh timed out).'));
  // the lede says what is measured: the ratchet's whole run against test/check-baseline.json
  has(t, ["the ratchet's whole run (tools/ratchet.mjs --jobs 4) on origin/main's head", 'test/check-baseline.json does not name'], 'the lede');
  assert.ok(!t.includes('tools/check.mjs'), 'no longer check.mjs alone');
  // the ratchet's verdict: new failures by name, the baseline's count, what passes now
  const rat = clone(sample);
  rat.main = { ...rat.main, ratchet: { ran: true, complete: true, whole: true, sectionsRan: 151, sectionsListed: 151, freshCount: 1,
    fresh: [{ section: 'open funnels', what: 'the funnel opens on a tap' }], known: 83, mendedCount: 2, goneCount: 0, flakyOnce: 1,
    baseline: { count: 85, at: null, build: 'b201417' }, partialFresh: null, why: null } };
  const rs = sectionOf(renderPage({ summary: rat, history: sampleHistory, config }), 'main');
  has(text(rs), ['1 new failure against test/check-baseline.json (85 named there, recorded at build b201417).', 'open funnels › the funnel opens on a tap',
    '2 checks the baseline names pass now (the baseline can drop them); 1 failure passed when run again alone (not counted).'], 'the ratchet');
  assert.match(headline(rat), /main 84 failing, 1 new/);
  const none = clone(rat);
  none.main.ratchet = { ...none.main.ratchet, freshCount: 0, fresh: [], whole: false, sectionsRan: 40, mendedCount: 0, flakyOnce: 0 };
  has(text(sectionOf(renderPage({ summary: none, history: sampleHistory, config }), 'main')),
    ['No new failure against test/check-baseline.json (85 named there, recorded at build b201417); not a whole run: 40 of 151 sections ran, so what is mended or gone is not said.'], 'not whole');
  const cut = clone(rat);
  cut.main.ratchet = { ran: true, freshCount: null, partialFresh: 3, why: 'the whole run of the checks ran past its 25 min and was stopped: nothing is judged' };
  has(text(sectionOf(renderPage({ summary: cut, history: sampleHistory, config }), 'main')),
    ['The ratchet judged nothing: the whole run of the checks ran past its 25 min and was stopped: nothing is judged (it had found 3 new failures so far).'], 'cut');
});

test('a lab run he asked for (--now) is marked on demand, on the tile and in its block, never as the night\'s', () => {
  const s = clone(sample);
  const key = Object.keys(s.devices).find((k) => s.devices[k].lab?.reached && labTotals(s.devices[k].lab));
  assert.ok(key, 'the sample has a device lab that reached and counted frames');
  s.devices[key].lab = { ...s.devices[key].lab, onDemand: true };
  const h = renderPage({ summary: s, history: sampleHistory, config });
  assert.match(text(sectionOf(h, 'lab')), /on demand, not the night's/);
  assert.match(text(h), /lab \(on demand\): /);
  assert.ok(!text(renderPage({ summary: sample, history: sampleHistory, config })).includes('on demand, not the night'), 'a night\'s run says nothing of it');
});

test('cells: the ranked cells by the five devices, attended skips per 1000 in each, his real address and the plain one as links', () => {
  const s = sectionOf(html, 'cells');
  const table = s.match(/<table class="grid cells">[\s\S]*?<\/table>/)[0];
  assert.deepEqual([...table.match(/<thead>([\s\S]*?)<\/thead>/)[1].matchAll(/<span class="colname">([^<]+)<\/span>/g)].map((m) => m[1]), ['M5', 'mini', 'iPad', 'Pixel 10', 'Pixel 9']);
  const rows = table.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].split('</tr>').filter((r) => r.includes('<tr>'));
  assert.equal(rows.length, 6);
  for (const [i, c] of sample.cells.entries()) {
    const r = rows[i];
    assert.ok(r.includes(`<span class="vname">${esc(c.cell)}</span>`), c.cell);
    assert.ok(r.includes(`href="${esc(`${PAGE_URL}#${c.realUrl}`)}"`), `${c.cell}: his view`);
    assert.ok(r.includes(`href="${esc(`${PAGE_URL}#${c.canonical}`)}"`), `${c.cell}: the plain view`);
    assert.equal(count(r, /<td\b/g), 8); // rank, five devices, notes, clean nights
  }
  assert.ok(text(rows[0]).includes('signature 3333'));
  const cellsOf = (r) => r.match(/<td\b[\s\S]*?<\/td>/g).slice(1, 6);
  assert.match(cellsOf(rows[0])[0], /^<td class="c-red">[\s\S]*5\.0/); // 5.0 on the M5: over its red line of 2
  assert.match(cellsOf(rows[0])[4], /^<td class="c-green">[\s\S]*4\.7/); // 4.7 on the Pixel 9: within its target of 5
  assert.match(cellsOf(rows[1])[3], /^<td class="c-red">[\s\S]*50\.0/);
  assert.equal(cellsOf(rows[2]).filter((c) => c.startsWith('<td class="c-none">no data')).length, 4);
  const none = clone(sample);
  none.cells = null;
  assert.ok(text(sectionOf(renderPage({ summary: none, history: sampleHistory, config }), 'cells')).includes('The cells were not picked today.'));
});

// ---------- views × devices ----------

test('views × devices: the views he used most by the five devices, each number marked against the device\'s own target', () => {
  const s = sectionOf(html, 'views');
  const table = s.match(/<table class="grid">[\s\S]*?<\/table>/)[0];
  const head = table.match(/<thead>([\s\S]*?)<\/thead>/)[1];
  assert.deepEqual([...head.matchAll(/<span class="colname">([^<]+)<\/span>/g)].map((m) => m[1]), ['M5', 'mini', 'iPad', 'Pixel 10', 'Pixel 9']);
  assert.deepEqual([...head.matchAll(/<span class="coltarget">((?:at|as|mixed)[^<]*)<\/span>/g)].map((m) => m[1]), ['at hand-over', 'at hand-over', 'as shown', 'as shown']);
  const rows = table.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].split('</tr>').filter((r) => r.includes('<tr>'));
  assert.equal(rows.length, 8);
  assert.deepEqual(rows.map((r) => unesc(r.match(/<span class="vname">([^<]+)<\/span>/)[1])), sample.views.map((v) => v.view.replace(/\*/g, '∗')));
  for (const r of rows) assert.equal(count(r, /<td\b/g), 5);
  assert.equal(count(table, /<td class="c-none">no data<\/td>/g), 25);
  for (const m of table.matchAll(/<td class="c-(green|amber|red)">([\s\S]*?)<\/td>/g)) {
    assert.match(m[2], /<svg class="ic"/);
    assert.match(text(m[2]), /\d/);
  }
  const cellOf = (view, col) => rows[sample.views.findIndex((v) => v.view === view)].match(/<td\b[\s\S]*?<\/td>/g)[col];
  assert.match(cellOf('4*2 · jets · plane', 0), /^<td class="c-amber">/); // 2.0 on the M5: at its red line, not over
  assert.match(cellOf('4*2 · jets · plane', 0), /<span class="up" title="worse than its 7-day median">↑<\/span>/); // and worse
  assert.match(cellOf('4*2 · jets · plane', 2), /^<td class="c-green">/); // 1.3 on the iPad: within its target of 2
  assert.match(cellOf('4*2 · jets · plane', 3), /^<td class="c-red">[\s\S]*50\.0/);
  assert.match(cellOf('4*2 · jets · plane', 4), /^<td class="c-amber">[\s\S]*5\.4/); // 5.4 on the Pixel 9: above 5, under 8
  assert.match(cellOf('3*3 · jets · plane', 0), /^<td class="c-green">[\s\S]*>0</); // no skips on the M5
  assert.match(cellOf('532 · chain · globe', 0), /^<td class="c-few">[\s\S]*few frames/); // 420 frames: too few to judge
  const links = [...table.matchAll(/<a href="([^"]+)"/g)].map((m) => unesc(m[1]));
  assert.equal(links.length, 15);
  for (const v of sample.views) {
    for (const [k, c] of Object.entries(v.perDevice)) assert.ok(links.includes(`${PAGE_URL}#${c.url}`), `${k} · ${v.view} links its view`);
  }
});

// ---------- lab, trend, what it could not see ----------

test('lab: the mini\'s cost per trace beside the night before; the laptop per cell; the Pixel 9 gray with the gate\'s reason; the iPad and Pixel 10 on demand', () => {
  const s = sectionOf(html, 'lab');
  assert.deepEqual([...s.matchAll(/<div class="labblock[^"]*" data-ss-id="lab-(\w+)"/g)].map((m) => m[1]), config.devices.map((d) => d.key));
  const block = (key) => s.match(new RegExp(`<div class="labblock[^"]*" data-ss-id="lab-${key}">[\\s\\S]*?</div>(?=\\n<div class="labblock|\\n</section>)`))[0];
  const m5 = block('m5');
  assert.equal(count(m5, /<tr><th scope="row">/g), 6);
  has(text(m5), ['at night when every gate lets it, cell by cell', 'build c81f0a2', 'ran Fri 11 Dec 04:30', 'load 1.2 → 2.0', '0.6 skips per 1000 frames (12 skips in 21,600 frames)', 'the rim jets cost the most'], 'M5 lab');
  const mini = block('mini');
  assert.equal(count(mini, /<tr><th scope="row">/g), 6);
  has(text(mini), ['every night at 00:20, headless: cost per frame, ghosts and pops', '7.4 ms a frame, median of 6 traces', 'Wed 9 Dec', 'the second buffer doubles the cost of a drag'], 'mini lab');
  const change = [...mini.matchAll(/<tr><th scope="row">([^<]+)<\/th>(?:<td[^>]*>[\s\S]*?<\/td>){4}(<td[^>]*>[\s\S]*?<\/td>)/g)].map((m) => [m[1], m[2].match(/class="c-(\w+)"/)?.[1] ?? null, text(m[2]).trim()]);
  assert.deepEqual(change, [
    ['disc-3333-jets-ambient', 'amber', '+1.1 ms slower'],
    ['uhp-23i-chain-fling', null, 'same'],
    ['plane-42-jets-drag', 'red', '+2.4 ms slower'], // a quarter slower or more
    ['surf-3333-orbit', 'green', '−0.8 ms faster'],
    ['twist-3333-chain', null, 'same'],
    ['cut-join-3333', 'none', '–'], // a new trace: nothing to compare with
  ]);
  assert.doesNotMatch(mini, /skips per 1000/); // a headless night gives no skip rate
  // the iPad is never run at night; the Pixel 10 on demand only (DESIGN-v3 §4), each with what he could set
  has(text(block('ipad')), ['never at night', 'not run at night: no lock check that fails closed exists yet, and a run would have to open a browser on it.',
    'What you could set: Auto-Lock: Never'], 'the iPad');
  has(text(block('pixel10')), ['on demand only, unless you set labs.pixel10', 'on demand only; nights if you set labs.pixel10.',
    'What you could set: for nights: labs.pixel10: "night" in ~/.config/jerk-daily.json'], 'the Pixel 10');
  assert.ok(text(block('pixel9')).includes('What you could set: keep it on the charger, unlocked, with Chrome in front'));
  assert.match(block('pixel9'), /<p class="gray"><svg[\s\S]*?class="s-none"[\s\S]*?<\/svg> not reached: screen off since 05:10: the lab never wakes a phone<\/p>/);
  // what the gate saw, when the lab gives it
  const g = clone(sample);
  g.devices.pixel9.lab = { ...g.devices.pixel9.lab, gate: { pass: false, why: 'screen off', facts: { screen: 'off', idleMin: 41 } } };
  assert.ok(text(sectionOf(renderPage({ summary: g, history: sampleHistory, config }), 'lab')).includes('What the gate saw: screen: off; idleMin: 41'));
});

test('trend: a sparkline a device over 14 days, with its target line, today marked, and a table that says how each day counted', () => {
  const s = sectionOf(html, 'trend');
  const sparks = [...s.matchAll(/<svg class="spark"[\s\S]*?<\/svg>/g)].map((m) => m[0]);
  assert.equal(sparks.length, 5);
  for (const [i, dev] of config.devices.entries()) {
    const sp = sparks[i];
    assert.equal(count(sp, /<line class="target"/g), 1);
    assert.ok(sp.includes(`>target ${dev.target.greenPer1k}</text>`));
    assert.equal(count(sp, /<rect class="hit"/g), 14);
    assert.match(sp, /role="img" aria-label="[^"]+"/);
  }
  assert.match(sparks[0], /<circle class="now f-bad"/); // the M5 is red today
  assert.doesNotMatch(sparks[1], /class="now/); // the mini has no rate
  assert.match(sparks[4], /<circle class="now f-warn"/); // the Pixel 9 is amber
  assert.ok(sparks[0].includes('<title>Thu 10 Dec: 2.6 skips per 1000 frames over 160,000 frames while you used it (red)</title>'));
  assert.ok(sparks[0].includes('<title>Fri 27 Nov: 1.9 skips per 1000 frames over 180,400 frames, every episode (amber)</title>'));
  assert.ok(sparks[1].includes('<title>Sat 28 Nov: 1.8 skips per 1000 frames over 1,088 frames in the lab (amber)</title>'));
  assert.ok(sparks[1].includes('<title>Thu 10 Dec: no data</title>'));
  const table = s.match(/<table class="days">[\s\S]*?<\/table>/)[0];
  const body = table.match(/<tbody>[\s\S]*<\/tbody>/)[0];
  assert.equal(count(body, /<tr>/g), 14);
  assert.equal(count(body, /every episode<\/span>/g), 9 * 4); // 9 days before the split, the four devices with telemetry
});

test('a new interaction window keeps older rates labeled in the table and out of the chart', () => {
  const h = renderPage({ summary: { ...sample, attendedWindowMs: 60000 }, history: sampleHistory, config });
  const trend = sectionOf(h, 'trend');
  assert.match(trend, /300 s window/);
  assert.doesNotMatch(trend, /<title>Wed 9 Dec: [0-9.]+ skips per 1000 frames over [0-9,]+ frames while you used it/);
});

test('what it could not see today: devices not scored from his use, notes without telemetry, labs not reached, what was set aside', () => {
  const t = text(sectionOf(html, 'unseen'));
  has(t, [
    'Devices not scored from your use', 'M4 mini : Orbiflow sent no telemetry from it today and the lab measures its cost per frame, not skips (7.4 ms a frame, median of 6 traces)',
    'Notes without a matching episode', '19:22 “Tried the zoom pinch on the Pixel 9 just now',
    'Lab targets not reached', 'M4 iPad Pro : not run at night: no lock check that fails closed exists yet', 'Pixel 10 Pro XL : on demand only; nights if you set labs.pixel10',
    'Pixel 9 Pro XL : screen off since 05:10: the lab never wakes a phone',
    'Set aside, not counted', '142 skips in 37 episodes (M5 88, iPad 31, Pixel 10 23): the last second before the page was hidden',
    '18 skips in 21 episodes, 6,300 frames (M5 18): the page had put itself to sleep',
  ], 'unseen');
  assert.doesNotMatch(t, /Not computed today/);
  const u = clone(sample);
  u.recheck = null;
  u.cells = null;
  assert.ok(text(sectionOf(renderPage({ summary: u, history: sampleHistory, config }), 'unseen')).includes('Not computed today the re-check queue and the cells: the section that shows each says so.'));
});

// ---------- words, escaping, data ----------

test('plain words: no field names, no undefined, no NaN in what he reads', () => {
  // The prompts are written for an agent session, which needs the telemetry's field names; the rest is for him.
  const t = text(html.replace(/<pre class="prompt"[\s\S]*?<\/pre>/g, ''));
  for (const bad of [/per1k/i, /greenPer1k|redPer1k|devKey|median7|noteIds|worstViews|buildsBySkips|hoursBehind|onMain|rebasedAs/, /\bundefined\b/, /\bNaN\b/, /\[object Object\]/, /\bnull\b/]) {
    assert.doesNotMatch(t, bad, `no ${bad}`);
  }
  for (const m of readable(html).matchAll(/(?:title|aria-label)="([^"]*)"/g)) assert.doesNotMatch(m[1], /per1k|undefined|NaN/);
  assert.ok(t.includes('skips per 1000 frames'));
  assert.ok(t.includes('How to read it.'));
  for (const w of ['counted at hand-over', 'not in the score', 'stale when it is more than 2 hours behind main']) assert.ok(t.includes(w), w);
});

test('escapes what it shows, and the inline data cannot end its script early', () => {
  const s = clone(sample);
  s.notes.items[1].text = '<script>alert(1)</script> & "quotes" </script><script>alert(2)</script>';
  s.fixQueue[0].title = '<img src=x onerror=alert(3)>';
  s.fixQueue[0].prompt = 'line one\n</pre><b>not bold</b> & <script>alert(4)</script>';
  s.views[0].view = '4*2 · <i>jets</i> · plane';
  s.recheck[0].text = '<b>bold</b> words';
  s.main.newFailures[0] = '<i>check</i>';
  s.cells[0].cell = '<u>cell</u>';
  const h = renderPage({ summary: s, history: sampleHistory, config });
  assert.doesNotMatch(readable(h), /<script>alert|<img|<i>jets|<b>not bold|<b>bold<\/b> words|<i>check|<u>cell/);
  assert.ok(h.includes(esc(s.notes.items[1].text)));
  assert.ok(h.includes(esc(s.fixQueue[0].title)));
  assert.equal(unesc(h.match(/<pre class="prompt" id="prompt-1">([\s\S]*?)<\/pre>/)[1]), s.fixQueue[0].prompt);
  assert.equal(count(h, /<\/script>/g), 2);
  const data = JSON.parse(h.match(/<script type="application\/json" id="jerk-data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.summary.notes.items[1].text, s.notes.items[1].text);
});

test('the inline data is the summary and its last 14 days', () => {
  const data = JSON.parse(html.match(/<script type="application\/json" id="jerk-data">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(data.summary, sample);
  assert.equal(data.history.days.length, 14);
  assert.equal(data.history.days.at(-1).date, sample.date);
});

test('an empty day and a day with no data at all render, saying so', () => {
  const empty = renderPage({ summary: { date: '2026-12-10', generatedAt: '2026-12-11T13:58:00.000Z', devices: {}, views: [], notes: { count: 0, items: [] }, regressions: [], fixQueue: [], excluded: {} }, history: null, config });
  for (const want of ['No notes about the page today.', 'No views with data today.', 'Nothing to fix today.', 'The re-check queue was not made today.',
    'The cells were not picked today.', "Not measured today: the mini's lab did not run."]) assert.ok(text(empty).includes(want), want);
  assert.equal(headline({ date: '2026-12-10', devices: {}, notes: { count: 0 }, fixQueue: [] }), 'no devices scored');

  const gray = score({ date: '2026-12-10', agg: null, notes: [], labs: [], history: null, config, now: NOW });
  const h = renderPage({ summary: gray, history: { days: [] }, config });
  assert.deepEqual([...h.matchAll(/<article class="tile v-(\w+)"/g)].map((m) => m[1]), ['gray', 'gray', 'gray', 'gray', 'gray']);
  assert.equal(headline(gray), 'M5 no data (target 0)');
  const t = text(sectionOf(h, 'unseen'));
  assert.ok(t.includes('Devices not scored from your use'));
  assert.ok(t.includes("Not computed today the re-check queue, the live copies, which builds are on main, the cells and main's head"));
  assert.equal(count(t, /the lab did not run for it/g), 6); // the M5, the mini and the Pixel 9: once as a device, once as a lab target
  assert.equal(count(t, /on demand only/g), 2); // the Pixel 10, the same
  assert.equal(count(t, /no lock check that fails closed exists yet/g), 2); // the iPad, never at night: as a device and as a lab target
  assert.equal(count(sectionOf(h, 'trend'), /<svg class="spark"/g), 5);
  assert.doesNotMatch(text(h), /\bundefined\b|\bNaN\b/);
});

test('a step that failed shows: at the top, in the headline, where its data would be, and under what it could not see', () => {
  const s = score({ date: '2026-12-10', agg: null, notes: [], labs: [], history: null, config, now: NOW });
  s.run = { steps: { telemetry: { status: 'failed' }, notes: { status: 'failed' }, score: { status: 'ok' } },
    failures: [{ step: 'telemetry', error: 'telemetry export answered 503' }, { step: 'notes', error: 'notes not read: exit 3' },
      { step: 'publish', error: 'sheep publish exit 1' }] };
  const h = renderPage({ summary: s, history: { days: [] }, config });
  const top = text(h.match(/<header[\s\S]*?<\/header>/)[0]);
  assert.ok(top.includes('Not every step finished: telemetry failed (telemetry export answered 503); notes failed (notes not read: exit 3). What those steps make is missing below.'), top);
  assert.doesNotMatch(top, /publish/, 'only the steps that make the data');
  assert.ok(text(sectionOf(h, 'noticed')).includes('The notes could not be read today: notes not read: exit 3.'));
  assert.ok(text(sectionOf(h, 'views')).includes('The telemetry could not be read today: telemetry export answered 503.'));
  assert.match(text(sectionOf(h, 'unseen')), /Steps that failed telemetry\s*: telemetry export answered 503 notes\s*: notes not read: exit 3 /);
  assert.equal(headline(s), 'M5 no data (target 0) · the telemetry and notes steps failed');
  // the stage-two steps show where their data would be
  const c = clone(sample);
  c.recheck = null;
  c.cells = null;
  c.run = { failures: [{ step: 'cells', error: 'no store' }, { step: 'lab', error: 'mini: ssh timed out' }] };
  const hc = renderPage({ summary: c, history: sampleHistory, config });
  assert.ok(text(sectionOf(hc, 'cells')).includes('The cells could not be picked today: no store.'));
  assert.ok(text(sectionOf(hc, 'lab')).includes('The lab step failed today: mini: ssh timed out.'));
  assert.match(headline(c), / · the cells and lab steps failed$/);
  // a run whose steps all went well says nothing of the kind
  const fine = clone(sample);
  fine.run = { steps: { telemetry: { status: 'ok' } }, failures: [] };
  const hf = renderPage({ summary: fine, history: sampleHistory, config });
  assert.doesNotMatch(hf, /Not every step finished|Steps that failed|could not be read today/);
  assert.equal(headline(fine), headline(sample));
});

test('sheep\'s refusal words are elided from everything his words reach on the page, and only there', () => {
  const s = clone(sample);
  s.notes.items[0].text = 'Zooming the weave, a recording-like smear; the Recorder icon, hi-q tapes, a clip.m4a, a transcript.';
  s.recheck[0].text = 'the recording stutters';
  s.fixQueue[0].prompt = `${s.fixQueue[0].prompt}\nThe note says: recordings of the screen.`;
  s.fixQueue[0].evidence = [...s.fixQueue[0].evidence, 'the note at 09:12: "recording"'];
  s.devices.m5.live.seenAs = { 'macOS 26 · Chrome 158 · M5 Max': 3, 'a tape-deck label': 1 };
  const before = JSON.stringify(s);
  const h = renderPage({ summary: s, history: sampleHistory, config });
  assert.equal(JSON.stringify(s), before, 'the summary itself is not changed');
  assert.deepEqual(h.match(/recording|transcri|diariz|\.m4a|hi-q|screenpipe|\btapes?\b(?!-out)|-flush\b|speaker_gate|recorder/gi), null);
  assert.ok(h.includes(esc('Zooming the weave, a […] smear; the […] icon, […] […], a […], a […].')));
  assert.ok(h.includes(esc('the […] stutters')));
  const data = JSON.parse(h.match(/<script type="application\/json" id="jerk-data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.summary.notes.items[0].text, 'Zooming the weave, a […] smear; the […] icon, […] […], a […], a […].');
  assert.ok(Object.keys(data.summary.devices.m5.live.seenAs).includes('a […] label'));
  // a private term (sheep's NDA mark lives in ~/.config/jerk-daily.json, never here) is elided the same way
  const priv = clone(sample);
  priv.notes.items[0].text = 'Seen on the zorbatron box at /srv.zorb/ today.';
  const hp = renderPage({ summary: priv, history: sampleHistory, config: { ...config, private: { refuse: ['zorbatron', '\\/srv\\.zorb\\/'] } } });
  assert.doesNotMatch(hp, /zorbatron|srv\.zorb/);
  assert.ok(hp.includes(esc('Seen on the […] box at […] today.')));
  assert.ok(renderPage({ summary: priv, history: sampleHistory, config }).includes('zorbatron'), 'without the private list it stays');
  const keep = clone(sample);
  keep.notes.items[0].text = 'Duct tape-out, flushed frames, recorded skips, a tapestry.';
  assert.ok(renderPage({ summary: keep, history: sampleHistory, config }).includes(esc(keep.notes.items[0].text)));
});

// ---------- ghosts, Play at 4x, the leak line, the devices' states (DESIGN-v3 §4, §5, §7) ----------

test('ghosts beside skips: each tile\'s ghost line against its own ghost target, gray saying why when none was counted', () => {
  const m5 = tileOf(html, 'm5');
  const g = m5.html.match(/<div class="ghosts"[\s\S]*?<\/div>\n<div class="gnote">[\s\S]*?<\/div>/);
  assert.ok(g, 'the M5 tile has its ghost line');
  assert.match(g[0], SHAPE.amber); // 0.8 against the M5's ghost target of 0, under its red line of 2: a shape, not colour alone
  has(text(g[0]), ['ghosts 0.8 per 1000 frames', 'ghost target 0 · red above 2 · Orbiflow, your use, 7 days: 310 in 388,000 frames, worst grade moderate'], 'M5 ghosts');
  assert.ok(m5.text.indexOf('per 1000 frames while you used it') < m5.text.indexOf('ghosts 0.8'), 'the ghosts come under the skips');
  has(tileOf(html, 'ipad').text, ['ghosts 41.3 per 1000 frames', 'ghost target 5 · red above 20 · Orbiflow, your use, 7 days: 10,370 in 251,000 frames, worst grade severe'], 'iPad ghosts');
  assert.match(tileOf(html, 'ipad').html.match(/<div class="ghosts"[\s\S]*?<\/div>/)[0], SHAPE.red);
  assert.match(tileOf(html, 'pixel10').html.match(/<div class="ghosts"[\s\S]*?<\/div>/)[0], SHAPE.green); // 3.1 within 5
  const p9 = tileOf(html, 'pixel9');
  has(p9.text, ['ghosts: not counted', "ghost target 5 · red above 20 · Orbiflow, your use, 7 days: 52,000 frames, none with the meter's ghost count"], 'Pixel 9 ghosts');
  assert.match(p9.html.match(/<div class="ghosts"[\s\S]*?<\/div>/)[0], SHAPE.gray);
  assert.ok(!tileOf(html, 'mini').html.includes('class="ghosts"'), 'no ghost line where nothing was read');
  // a device with no ghost count today, and one not used for 7 days
  const s = clone(sample);
  s.devices.m5.ghosts = { per1k: null, read: 900, ghostFrames: 0, frames: 900, grade: null, gradedShare: 0, target: { greenPer1k: 0, redPer1k: 2 }, verdict: 'gray' };
  s.devices.ipad.ghosts = { per1k: null, read: 0, ghostFrames: 0, frames: 0, grade: null, gradedShare: 0, target: { greenPer1k: 5, redPer1k: 20 }, verdict: 'gray' };
  const h = renderPage({ summary: s, history: sampleHistory, config });
  has(tileOf(h, 'm5').text, ['ghosts: too few frames to judge', 'Orbiflow, your use, 7 days: 900 frames with a ghost count'], 'few');
  has(tileOf(h, 'ipad').text, ['ghosts: not used in 7 days'], 'unused');
});

test('ghosts in the grid: under each view\'s skips, marked against the device\'s ghost target named under the device', () => {
  const table = sectionOf(html, 'views').match(/<table class="grid">[\s\S]*?<\/table>/)[0];
  const head = table.match(/<thead>([\s\S]*?)<\/thead>/)[1];
  assert.deepEqual([...head.matchAll(/<span class="coltarget">(ghost target [^<]*)<\/span>/g)].map((m) => m[1]),
    ['ghost target 0', 'ghost target 5', 'ghost target 5', 'ghost target 5', 'ghost target 5']);
  const ghosts = [...table.matchAll(/<span class="gcell" title="([^"]*)">([\s\S]*?)<\/span>/g)];
  assert.deepEqual(ghosts.map((m) => text(m[2]).trim()), ['0.3 ghosts', '49.3 ghosts', '2.7 ghosts', '33.9 ghosts']);
  assert.match(ghosts[0][2], SHAPE.amber); // 0.3 on the M5: above its 0, under its 2
  assert.match(ghosts[1][2], SHAPE.red); // 49.3 on the iPad: over its 20
  assert.equal(unesc(ghosts[0][1]), 'M5 · 4∗2 · jets · plane: 0.3 ghosts per 1000 frames while you used it in the last 7 days (12 in 40,000 frames, worst grade mild), against a ghost target of 0');
  assert.match(text(sectionOf(html, 'views')), /Under a number, the ghosts: the page meter's ghost frames per 1000 frames in that view on that device while you used it over the last 7 days/);
  // a view used on a device in the last 7 days but not today: its ghosts under "no data"
  const s = clone(sample);
  s.views[0].perDevice.mini = { frames: 0, skips: 0, per1k: null, url: 'k=4*2', ghost: { per1k: 7.5, read: 4000, ghostFrames: 30, grade: 'mild', target: { greenPer1k: 5, redPer1k: 20 }, verdict: 'amber' } };
  const t2 = sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'views');
  assert.match(t2, /<td class="c-none">no data<span class="gcell"[^>]*><svg[\s\S]*?<\/svg>7\.5 ghosts<\/span><\/td>/);
  // a day with no ghost count at all: no ghost target in the heads, no ghost line
  const bare = clone(sample);
  for (const v of bare.views) for (const c of Object.values(v.perDevice)) delete c.ghost;
  const t3 = sectionOf(renderPage({ summary: bare, history: sampleHistory, config }), 'views');
  assert.ok(!t3.includes('ghost target') && !t3.includes('gcell') && !text(t3).includes('the ghosts'));
});

test('Play at 4x: the night\'s machines, each cell\'s ghost frames against that machine\'s target, pops, skips, the shutter and the cost', () => {
  const s = sectionOf(html, 'play4x');
  assert.match(s, /<h2 id="h-play4x">Play at 4x<\/h2>/);
  const t = text(s);
  has(t, ['The night to Fri 11 Dec: Play at four times the speed in each cell, on the latest Orbiflow served locally with its telemetry off',
    'skips (not from the mini, whose display is not a real 60 Hz screen)', 'Each view opens on the live page at ×4.'], 'lede');
  const machines = s.match(/<ul class="p4cols" data-ss-id="play4x-machines">([\s\S]*?)<\/ul>/)[1].split('</li>').filter((x) => x.includes('<li>'));
  assert.equal(machines.length, 4);
  for (const m of machines) assert.match(m, /<svg class="ic"/);
  assert.deepEqual(machines.map((m) => text(m).trim()), [
    'M5 Max laptop : ran Fri 11 Dec 01:20 · build c81f0a2 · 3 cells',
    'Pixel 9 Pro XL : screen off since 05:10: the lab never wakes a phone What you could set: keep it on the charger, unlocked, with Chrome in front and Wireless debugging on, and keep the laptop awake; leave a tab other than Orbiflow in front, with nothing playing',
    'Pixel 10 Pro XL : on demand only; nights if you set labs.pixel10 What you could set: for nights: labs.pixel10: "night" in ~/.config/jerk-daily.json, Stay awake, unlocked on the charger with a tab other than Orbiflow in front, and its attended first run; on demand: node tools/jerk-daily/run.mjs --now --device pixel10',
    'M4 mini : ran Fri 11 Dec 00:40 · build c81f0a2 · 6 cells · headless, so no skips']);
  assert.match(machines[0], SHAPE.red); // the M5's worst cell: 54 ghost frames in 1,200
  assert.match(machines[1], SHAPE.gray);
  const table = s.match(/<table class="grid p4">[\s\S]*?<\/table>/)[0];
  const head = table.match(/<thead>([\s\S]*?)<\/thead>/)[1];
  assert.deepEqual([...head.matchAll(/<span class="colname">([^<]+)<\/span>/g)].map((m) => m[1]), ['M5', 'Pixel 9', 'Pixel 10', 'mini']);
  assert.deepEqual([...head.matchAll(/<span class="coltarget">([^<]+)<\/span>/g)].map((m) => m[1]),
    ['reached', 'ghost target 0', 'not reached', 'ghost target 5', 'not reached', 'ghost target 5', 'headless', 'ghost target 5']);
  const rows = table.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].split('</tr>').filter((r) => r.includes('<tr>'));
  assert.deepEqual(rows.map((r) => unesc(r.match(/<span class="vname">([^<]+)<\/span>/)[1])),
    ['∗238c · jets · uhp', '4∗2 · jets · plane', '3333 · jets · disc', '2223 · clocks · disc', '2223 · ripples · globe', '632 · ripples · plane']);
  assert.deepEqual(rows.map((r) => unesc(r.match(/<span class="vframes">([^<]+)<\/span>/)[1])),
    ['named in your note at 11:47 (Pixel 10)', 'one you used most (#1)', 'one you used most (#2)', "the night's rotation", "the night's rotation", "the night's rotation"]);
  for (const r of rows) assert.equal(count(r, /<td\b/g), 4);
  // each row opens its view playing at the pace the night ran it: a rotation case's address gets rate=4&play=1
  const links = rows.map((r) => unesc(r.match(/<a href="([^"]+)" target="_blank" rel="noopener">open it at ×4<\/a>/)[1]));
  assert.deepEqual(links, [`${PAGE_URL}#k=*238c&print=jets&chart=uhp&rate=4&play=1`,
    `${PAGE_URL}#k=4*2&print=jets&v=-12.5_-30.25_0&eye=0.41_-0.12_1_1.08&rate=4&play=1`,
    `${PAGE_URL}#k=3333&print=jets&v=0_0.84_0.21_-1.12&eye=-0.62_0.05_1_0.44&rate=4&play=1`,
    `${PAGE_URL}#k=2223&print=clocks&chart=disc&rate=4&play=1`, `${PAGE_URL}#k=2223&print=ripples&chart=globe&rate=4&play=1`,
    `${PAGE_URL}#k=632&print=ripples&chart=plane&rate=4&play=1`]);
  const cell = (i, col) => rows[i].match(/<td\b[\s\S]*?<\/td>/g)[col];
  assert.match(cell(0, 0), /^<td class="c-red" title="/); // 45 per 1000 on the M5: over its red line of 2
  assert.equal(text(cell(0, 0)).replace(/\s*&nbsp;/g, ' ').trim(), '54 / 1,200 3 pops · 2 skips shutter 100 % · 7.9 ms');
  assert.equal(text(cell(0, 3)).replace(/\s*&nbsp;/g, ' ').trim(), '61 / 1,200 4 pops shutter 100 % · 9.6 ms'); // the mini counts no skips
  assert.match(cell(1, 0), /^<td class="c-green"/); // none on the M5
  assert.match(cell(2, 3), /^<td class="c-amber"/); // 7.5 per 1000 on the mini: above 5, under 20
  assert.match(cell(0, 1), /^<td class="c-none">–<\/td>$/); // the Pixel 9 was not reached: a dash, never 0
  assert.match(cell(3, 0), /^<td class="c-none">not in its run<\/td>$/); // the M5 ran, but not this cell
  assert.equal(text(cell(4, 3)).trim(), "not offered the print's menu entry is hidden on a sphere");
  for (const m of table.matchAll(/<td class="c-(green|amber|red)"[^>]*>([\s\S]*?)<\/td>/g)) assert.match(m[2], /<svg class="ic"/);
  assert.match(unesc(cell(0, 0).match(/title="([^"]*)"/)[1]), /^M5 · ∗238c · jets · uhp at ×4: 54 ghost frames in 1,200 frames \(45\.0 per 1000, ghost target 0, red above 2\); 3 pops, 2 skips; the shutter on 100 % of moving frames; 7\.9 ms a frame, median$/);
  // the clocks-sweep's last line and its FAIL lines; the night's record
  has(t, ['clocks-sweep on the mini: 25 of 27 cases as they should be ; 2 FAIL lines:',
    "main's device code has changed since the approved 1a2b3c4: the night ran 1a2b3c4 (2 files). What runs on your devices waits for your word on main's (node tools/jerk-daily/run.mjs --approve-lab prints it)."], 'sweep and record');
  assert.deepEqual([...s.match(/<ul class="fails" data-ss-id="sweep-fails">([\s\S]*?)<\/ul>/)[1].matchAll(/<li><code>([^<]+)<\/code><\/li>/g)].map((m) => unesc(m[1])),
    ['FAIL 2223 clocks disc ×4: every moving frame a ghost (shutter off)', 'FAIL 433 clocks uhp ×5.28: 3 pops at the turn']);
  assert.match(s.match(/<p class="sweep">[\s\S]*?<\/p>/)[0], SHAPE.red);
});

test('Play at 4x from a night\'s own record: its pace in the link, a sweep that did not run, the self-test, the night ended by you', () => {
  const s = clone(sample);
  s.play4x.rows[0].rate = 5.28;
  s.play4x.rows[0].hash = 'k=*238c&print=jets&chart=uhp&rate=5.28&play=1';
  s.play4x.sweep = { line: null, fails: [], ran: false, why: 'clocks-sweep ran past its 12 min and was stopped after 20 cases' };
  s.play4x.selftest = { ok: false, at: '2026-12-11T09:15:00Z', fail: 2 };
  s.play4x.ended = { by: 'you', at: '2026-12-11T10:05:00Z', why: 'you opened the laptop' };
  s.play4x.approval = { ok: true, short: '1a2b3c4', why: null, moved: null };
  const sec = sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'play4x');
  assert.ok(unesc(sec).includes(`<a href="${PAGE_URL}#k=*238c&print=jets&chart=uhp&rate=5.28&play=1" target="_blank" rel="noopener">open it at ×5.28</a>`));
  assert.match(unesc(sec), /title="M5 · ∗238c · jets · uhp at ×5\.28: 54 ghost frames/);
  const t = text(sec);
  has(t, ['clocks-sweep on the mini: clocks-sweep ran past its 12 min and was stopped after 20 cases.',
    "The lab's own tests failed at Fri 11 Dec 01:15 (2 failing tests)", 'The night ended at Fri 11 Dec 02:05: you opened the laptop.'], 'record');
  assert.ok(!t.includes("main's device code has changed"), 'no moved line when main has not moved');
  assert.ok(!sec.includes('sweep-fails'));
  // no rows measured; no panel at all
  const none = clone(sample);
  none.play4x.rows = [];
  assert.ok(text(sectionOf(renderPage({ summary: none, history: sampleHistory, config }), 'play4x')).includes('No Play cell was measured last night.'));
  const gone = clone(sample);
  gone.play4x = null;
  gone.leak = null;
  has(text(sectionOf(renderPage({ summary: gone, history: sampleHistory, config }), 'play4x')),
    ["No night's lab was read today, so there is no Play at 4x to show.", 'The leak check was not made today.'], 'no panel');
});

test('the leak line: lab copies sent nothing, or the leaking ids in red; nothing to check when no lab copy ran', () => {
  const ok = sectionOf(html, 'play4x').match(/<p class="leak ok">[\s\S]*?<\/p>/);
  assert.ok(ok, 'the sample leaked nothing');
  assert.match(ok[0], SHAPE.green);
  assert.equal(text(ok[0]).trim(), "Lab copies sent nothing tonight : 0 episodes from lab copies among the 37 episodes the store holds since the night's first lab start at Fri 11 Dec 00:40. 1 episode from your own tabs on the M5 inside its run, from GitHub Pages or spacesheep (listed, not a leak): 48977.");
  const s = clone(sample);
  s.leak = { ...s.leak, ok: false, leaks: [{ id: 2, ts: s.leak.firstStart + 60000, devKey: 'm5', host: 'local' }, { id: 9, ts: s.leak.firstStart + 120000, devKey: null, host: null }] };
  const bad = sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'play4x').match(/<p class="leak bad">[\s\S]*?<\/p>/);
  assert.ok(bad);
  assert.match(bad[0], SHAPE.red);
  assert.match(text(bad[0]), /^ ?2 episodes from lab copies reached the collector: 2, 9 , among the 37 episodes the store holds since the night's first lab start at Fri 11 Dec 00:40: their hosts are neither GitHub Pages nor spacesheep \(local, none given\)\./);
  // how far it read, when the run says (run.mjs leakOf: to 06:00, or the store's reach)
  const thr = clone(sample);
  thr.leak = { ...thr.leak, through: thr.leak.firstStart + 5 * 3600_000 };
  assert.match(text(sectionOf(renderPage({ summary: thr, history: sampleHistory, config }), 'play4x')), /since the night's first lab start at Fri 11 Dec 00:40, read to Fri 11 Dec 05:40\./);
  s.leak = { firstStart: null, checked: 0, leaks: [], listed: [], ok: null };
  assert.ok(text(sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'play4x')).includes('No lab copy ran last night: nothing could leak.'));
  assert.match(css(html), /\.leak\.bad\{[^}]*border-radius:[0-8]px/);
});

test('a device the lab could not pass says what it needs, in your words, with what you could set: in its tile, the lab and the Play at 4x', () => {
  // lib/night.mjs's own refusal words (a refusal there is words only: no code); lab/parse.mjs's for the gates
  const NO_APPROVAL = 'no approved lab commit (labApproved in ~/.config/jerk-daily.json): no device runs until you approve one (node tools/jerk-daily/run.mjs --approve-lab prints what you would approve)';
  const refused = (target, why) => ({ target, machine: null, ranAt: '2026-12-11T09:16:00Z', build: null, reached: false, why, scenarios: [], refused: true });
  const cases = [
    ['m5', NO_APPROVAL, 'needs your word: approve the lab',
      "your word on the lab's commit: node tools/jerk-daily/run.mjs --approve-lab prints what you would approve, and writes it with --yes"],
    ['pixel9', 'not yet tried with you there: its first run is on demand, with you there (run.mjs --now --device pixel9 --attended)', 'needs one attended first run',
      'be there once while node tools/jerk-daily/run.mjs --now --device pixel9 --attended runs at smoke size, leaving the device untouched for its idle time (10 minutes)'],
    ['pixel9', "not attached to the laptop's adb", 'not attached', "keep Wireless debugging on, attached to the laptop's adb"],
    ['m5', 'the lid is shut', 'lid shut', "leave the laptop's lid open on the charger"],
    ['pixel10', 'no serial in the private file', 'not attached', 'its serial in ~/.config/jerk-daily.json (devices.pixel10.adbSerial), with Wireless debugging on and paired with the laptop'],
  ];
  for (const [k, why, words, set] of cases) {
    const s = clone(sample);
    s.devices[k].lab = refused(k, why);
    s.play4x = play4xPanel({ key: '2026-12-11', devices: {} }, config, { [k]: s.devices[k].lab });
    const h = renderPage({ summary: s, history: sampleHistory, config });
    const tile = tileOf(h, k).text;
    has(tile, [`lab: ${words}`, `What you could set: ${set}`], `${k} tile (${words})`);
    const block = text(h.match(new RegExp(`<div class="labblock off" data-ss-id="lab-${k}">[\\s\\S]*?</div>`))[0]);
    has(block, [words === why ? `not reached: ${why}` : `not reached: ${words} (the gate: ${why})`, `What you could set: ${set}`], `${k} lab (${words})`);
    const col = text(sectionOf(h, 'play4x').match(/<ul class="p4cols"[\s\S]*?<\/ul>/)[0]);
    has(col, [words === why ? `: ${why}` : `: ${words} (the gate: ${why})`, `What you could set: ${set}`], `${k} Play at 4x (${words})`);
    assert.ok(!/needs (?:his|him) /.test(text(h)), 'the page speaks to you');
  }
});

// ---------- the leak check at 06:05 (until Sun 13 Dec 2026 leak.test.mjs) ----------
// (its ROOT was this file's; its tests keep the public config as it is, without the stage-two targets above, in a
// block of their own)
// The leak check at 06:05 (DESIGN-v3 §5): every episode the store holds since the night's first lab start. A lab copy is
// served on 127.0.0.1 with the page's telemetry off, so anything it sent could only arrive with host `local`: that is a
// leak. An episode from the device the lab ran on, inside its run's window plus a minute, from GitHub Pages or
// spacesheep, is listed (his own tab flushing as the lab's came to the front) but is no leak. Synthetic episodes only.
{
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
}

test('tiles and views surface slowness metrics, zero-skip slow badges, and M4/M1 / Chrome/Safari model breakdown', () => {
  const s = clone(sample);
  s.devices.ipad.slowness = {
    slowFrames: 180, slowFramesPer1k: 36.2, verySlowFrames: 5, zeroSkipSlowEpisodes: 4,
    worstIntervalMs: 58.6, maxWorkMs: 43.1, maxStallMs: null, stallCount: 0,
    maxShownLatencyMs: null, maxGpuQueueMs: 32, min1sFps: 44.5, webkitBegunLate: 7, onsetSkips: 2, lostRefreshes: 3,
  };
  s.devices.ipad.byModel = {
    M4: { episodes: 20, frames: 8000, skips: 120, per1k: 15 },
    M1: { episodes: 5, frames: 2000, skips: 4, per1k: 2 },
  };
  s.views[0].perDevice.ipad = {
    episodes: 2, frames: 1200, skips: 0, per1k: 0, pops: 0, popsPer1k: 0, url: 'k=*432&print=clocks', basis: 'handover',
    slowness: { slowFrames: 50, slowFramesPer1k: 41.7, zeroSkipSlowEpisodes: 1, worstIntervalMs: 50.4, webkitBegunLate: 2 },
  };
  const h = renderPage({ summary: s, history: sampleHistory, config });
  const ip = tileOf(h, 'ipad');
  has(ip.text, ['M4 15.0 · M1 2.0 per 1000', 'slowness: 36.2 slow/1k · 4 zero-skip slow eps · min 44.5 fps · gap 58.6 ms · work 43.1 ms'], 'iPad tile');
  const viewsSec = sectionOf(h, 'views');
  assert.match(viewsSec, /<span class="scell"[^>]*>slow<\/span>/, 'zero-skip slow view gets slow badge');
  assert.match(viewsSec, /WebKit late 2/);
});

test('Clocks retains measured failures on interrupted nights and never awards a pass for missing evidence', () => {
  const show = sweep => {
    const s = clone(sample);
    s.play4x.sweep = sweep;
    return sectionOf(renderPage({ summary: s, history: sampleHistory, config }), 'play4x');
  };
  const color = sec => sec.match(/<p class="sweep[^"]*">[\s\S]*?<\/p>/)[0];
  const fail = 'FAIL ii-ring-play: fast drag · 10 ghosts counted | Play ×4 · 150/150 shutter frames · 0 ghosts | <b>slow drag</b>';
  const partial = show({ ran: true, line: null, fails: [fail], failed: 3, timedOut: true, why: 'ended early' });
  assert.match(color(partial), SHAPE.red);
  assert.match(text(partial), /ended early.*Failure details missing for 2 cases/);
  assert.match(partial, /<details><summary><code>ii-ring-play<\/code> · fast drag · 10 ghosts counted<\/summary>/);
  assert.match(text(partial), /Play ×4 · 150\/150 shutter frames · 0 ghosts/);
  assert.doesNotMatch(partial, /<b>slow drag<\/b>/);
  for (const line of ['22 of 27 cases as they should be; 5 FAILED', '22 of 27 cases as they should be']) {
    const missing = show({ ran: true, line, fails: [] });
    assert.match(color(missing), SHAPE.red);
    assert.match(text(missing), /Failure details missing for 5 cases/);
  }
  const line = '2 of 2 cases as they should be';
  assert.match(color(show({ ran: true, line })), SHAPE.green);
  assert.match(color(show({ ran: true, line, timedOut: true })), SHAPE.gray);
  assert.match(color(show({ ran: true, line: '0 of 0 cases as they should be' })), SHAPE.gray);
  assert.match(text(show({ ran: true, line: null, fails: ['FAIL ii-ring: at rest 8 scrolls…'] })), /Failure reason missing/);
});
