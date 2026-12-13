// His word of Fri 11 Dec 2026: "the voice notes will now be prefixed with 'requests for Orbiflow', the voice notes
// need to be linked with telemetry." tools/notes-telemetry.mjs does the linking; these are its parts that need no
// network: which clips are notes for the page, when a note was spoken, what to ask the collector for, and what is
// written beside the note. (The clips below are made up, in the shapes the reader of his notes gives.) The last tests
// run the command itself against a collector of their own on this machine, and git against a repository of their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  actionsNamed, attended, ATTENDED_MS, barGrade, clusters, detailOf, devicesNamed, episodeUrl, fold, forAnotherProject,
  formatNote, groupJson, inputKnown, isAutomated, isForPage, LONGEST_EPISODE_MS, mentionsPage, openingCue, parseNotes,
  per1000, playRateOf, presence, queryUrl, readings, sinceActivityOf, sinceInputOf, slimEpisode, span, staleness,
  stalePhrase, stampOf, summarize, toRead, txOf, viewsNamed, windowOf, WORST_MIN_FRAMES, worstOf, zonedParts,
  zonedToUtcMs,
} from '../tools/lib/notes-telemetry.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('a clip is read every way its recognisers heard it', () => {
  assert.deepEqual(readings('plain words'), ['plain words']);
  assert.deepEqual(readings('[Feedback|Please|He\'s] back for Orbifold. It is blocky'),
    ['Feedback back for Orbifold. It is blocky', 'Please back for Orbifold. It is blocky', 'He\'s back for Orbifold. It is blocky']);
  assert.deepEqual(readings('the old [Axel|∅|H.] Nielsen page'), ['the old Axel Nielsen page', 'the old Nielsen page', 'the old H. Nielsen page']);
  // (a bracket with no bar is not a choice between recognisers)
  assert.deepEqual(readings('[beeping] hello'), ['[beeping] hello']);
});

test('a note for the page is known by its opening words', () => {
  for (const t of [
    'Requests for Orbiflow. The cut button is hard to hit on my phone.',
    'requests for orbi flow: make the jets slower',
    'Request for OrbiFlow, the commas overlap on star 238',
    'Requests for the Orbiflow. When I press play it stops.',
    'Oh, another request on Orbiflow, the list is too long',
    'For Orbiflow, instead of a drop-down, use chips',
    'Feedback for OrbiFlow: the telemetry links to the old page',
    'Feedback for OrbiFold. I am seeing some ghosting',
    '[Feedback|Please|He\'s] back for Orbifold. I just zoomed in on the commas',
    '[elevenlabs] [beeping] Feedback for Orbifold. I just zoomed in',
    'Requests for Zorbi Flow. Rename it.',
    'Feedback for Fenchel Nielsen. I just opened the O animation.',
    'Feedback for Frenchel Nielsen. The screen is black.',
    'Feedback for [Fenchel|French L|Finch] Nilsen: the pen is too thin',
    'Financial, Nielsen feedback. I think I need the blur',
  ]) assert.ok(isForPage(t), t);
  for (const t of [
    'I was looking at an orbifold today and thought of the weave.',
    'Requests for coffee: two, please.',
    'Feedback for the gyroscope report. It is too long.',
    'I talked to Nelson about the trip, and he liked it.',                      // a name, with no request beside it
    'Remember to send feedback for the meeting.',
    'A long preamble about the day that goes on for well over a dozen words before it says Orbiflow at all.',
    '',
  ]) assert.ok(!isForPage(t), t);
});

test('"feedback" is enough: his openings of 2 to 12 Dec, however the names were heard', () => {
  // His word of Sat 12 Dec 2026: "The automatic speech recognition got feedback right, but the other ones didn't quite
  // get it right. The feedback is sufficient." These are openings of his notes for the page, as the reader gave them.
  for (const t of [
    'Another feedback, right now there is inertia when I use my finger, and the jets stop',
    'Feedback for [Penchell|Pennsylvania Milton:|∅] I\'m looking at the star 642, and there\'s obvious skips',
    'Feedback on star 432. Just zoomed in on iPad and things are looking sluggish',
    'Feedback on the folding. for the [two|2-2|2.2] star, I can see the, oval is not 100% rounded.',
    'Here\'s some feedback for the [fe-|fence,|∅] for the, for the web app [Fe-Fenchel|∅|Fenchel] Nielsen.',
    'In the back for orbital on the FF surface is kind of weird looking',
    '[All|Alright,|∅] feedback for Orbi Flow. I am skipping scrolling [faster|532|530] at full speed',
    'Feedback. Feedback to Orbi Flow. The pebbles pattern for the [two|2-2|2.2] looks kind of weird.',
    '[Michelle|Jon Nilsen,|I\'m Joel] Nielsen. I\'m looking at four star two, and it\'s registering a lot of skips',
    'Provincial Nielsen, I think the color symmetry in Star 238C was implemented incorrectly.',
    'I\'m looking at, I\'m looking at 642, This is feedback for [Fenchill Nielsen,|Fenchil|∅] and I\'m scrolling it',
    'Feedback for gyroscope, but the [Fenchel-Nielsen|Fenchil|Fenshaw] Nielsen is rejecting my freeze groups',
  ]) assert.ok(isForPage(t), t);
  for (const t of [
    'Feedback for gyroscope: remind me to water the plants.',                     // another project, named after the cue
    'Feedback to spacesheep: the share button is hidden on the phone.',
    'Request for gyroscope. Book a table for two on Friday.',                     // "request" is his assistant's cue
    'Request for gyroscope, next, add the dentist to my calendar.',
    'Remember to send feedback for the meeting.',                                 // "feedback", but not opening it
  ]) assert.ok(!isForPage(t), t);
});

test('the opening cue is found after filler words only', () => {
  assert.equal(openingCue('Okay, here\'s some feedback for Orbiflow. The jets'), 'for Orbiflow. The jets');
  assert.equal(openingCue('In the back for orbital on the FF surface'), 'for orbital on the FF surface');
  assert.equal(openingCue('User interface feedback to Fenchil Nielsen.'), 'to Fenchil Nielsen.');
  assert.equal(openingCue('Feedback.'), '');
  assert.equal(openingCue('Remember to send feedback for the meeting.'), null);
  assert.equal(openingCue('I\'ll be back for dinner'), null);
  assert.ok(forAnotherProject('Feedback for the gyroscope report.'));
  assert.ok(forAnotherProject('A request for gyroscope correction.'));
  assert.ok(!forAnotherProject('Feedback for Orbiflow. The jets'));
});

test('a clip that speaks of the page further in, or follows a note, is listed to be read', () => {
  for (const t of [
    'Oh yes, when I press play on the Poincaré disc the circles disappear',
    'The Voronoi on 442 jumps to stripes',
    'I\'m looking at Star X symmetry right now and under zoom it alternates between blurry and sharp',
  ]) { assert.ok(!isForPage(t), t); assert.ok(mentionsPage(t), t); }
  for (const t of ['Requests for coffee: two, please.', 'I should call the dentist tomorrow.']) assert.ok(!mentionsPage(t), t);
  const day = parseNotes([
    '13:24 [Michelle|Jon Nilsen,|I\'m Joel] Nielsen. I\'m looking at four star two',
    '13:27 And two to X and it\'s quite blurry right now. Surely that can be improved',   // follows the note: read it
    '13:29 Request for gyroscope. Book a table for two.',                             // another project: never
    '13:50 I should call the dentist tomorrow.',                                      // too late, and not the page's
    '13:51 The Voronoi on 442 jumps to stripes',                                      // speaks of the page
  ].join('\n'), { date: '2026-12-08' });
  assert.deepEqual(toRead(day), [1, 4]);
});

test('the reader\'s three forms are read as notes', () => {
  const day = parseNotes('# 2 of 40 check-ins\n15:32 Requests for Orbiflow: one\n15:36 something else …[+120]\n', { date: '2026-12-11' });
  assert.deepEqual(day.map((n) => [n.y, n.mo, n.d, n.h, n.mi, n.s, n.clipped]), [[2026, 12, 11, 15, 32, null, false], [2026, 12, 11, 15, 36, null, true]]);
  assert.equal(day[1].text, 'something else …');
  const days = parseNotes('Fri 11 Dec 15:32 Requests for Orbiflow: one\nThu 10 Dec 09:05 two', { now: Date.UTC(2026, 11, 12) });
  assert.deepEqual(days.map((n) => [n.y, n.mo, n.d, n.h, n.mi]), [[2026, 12, 11, 15, 32], [2026, 12, 10, 9, 5]]);
  // (a row without a year, read just after the new year, belongs to the year before)
  assert.equal(parseNotes('Thu 31 Dec 23:50 late', { now: Date.UTC(2027, 0, 1, 8) })[0].y, 2026);
  const jsonl = parseNotes('{"_note": "# 1 of 41"}\n{"ts": "2026-12-11T15:32:15", "stem": "x", "engine": "merged", "text": "Requests for Orbiflow: one"}\n');
  assert.deepEqual([jsonl.length, jsonl[0].h, jsonl[0].mi, jsonl[0].s, jsonl[0].text], [1, 15, 32, 15, 'Requests for Orbiflow: one']);
  assert.throws(() => parseNotes('15:32 a row with no day'), /--date/);
});

test('a stamp in Pacific time is an instant, in winter and in summer', () => {
  assert.equal(new Date(zonedToUtcMs(2026, 12, 11, 15, 36)).toISOString(), '2026-12-11T23:36:00.000Z');
  assert.equal(new Date(zonedToUtcMs(2026, 7, 1, 12, 0)).toISOString(), '2026-07-01T19:00:00.000Z');
  const p = zonedParts(Date.UTC(2026, 11, 11, 23, 36, 30));
  assert.deepEqual([p.y, p.mo, p.d, p.h, p.mi, p.s, p.weekday], [2026, 12, 11, 15, 36, 30, 'Fri']);
});

test('a note asks for four minutes each side, and notes close together ask once', () => {
  const a = windowOf({ y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null });
  assert.equal(a.to - a.from, (240 + 60 + 240) * 1e3);          // a stamp without seconds stands for its minute
  assert.equal(a.mid, a.at + 30e3);
  const b = windowOf({ y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: 20 }, { padSec: 60 });
  assert.deepEqual([b.at - b.from, b.to - b.at], [60e3, 60e3]);
  const ws = [15 * 60 + 32, 15 * 60 + 36, 15 * 60 + 38, 17 * 60].map((m) => windowOf({ y: 2026, mo: 12, d: 11, h: Math.floor(m / 60), mi: m % 60, s: null }));
  const cs = clusters(ws);
  assert.deepEqual(cs.map((c) => c.items), [[0, 1, 2], [3]]);
  assert.equal(cs[0].from, ws[0].from);
  assert.equal(cs[0].to, ws[2].to);
  // (window=all: without it the collector keeps to the last seven days whatever the bounds say; the last test holds
  //  that against the collector's own parser)
  assert.match(queryUrl(cs[1]), /^https:\/\/fn-telemetry\.[a-z.]+\/api\/episodes\?window=all&bucketFrom=\d+&bucketTo=\d+&compact=1&limit=500$/);
  assert.match(queryUrl(cs[1], { limit: 100 }), /&compact=1&limit=100$/);
  // (and one episode's full record, by its id: no window, no list)
  assert.equal(episodeUrl(12445, { api: 'https://c.example' }), 'https://c.example/api/episodes/12445');
});

const at = zonedToUtcMs(2026, 12, 11, 15, 36);
const ep = (id, endSec, extra = {}) => ({
  id, ts: at + endSec * 1e3, episodeStartTs: at + (endSec - 10) * 1e3, durationMs: 10000, deviceLabel: 'iPad · Chrome 159 · GPU',
  buildId: '0fd3d57', host: 'spacesheep', origin: 'https://example.spacesheep.app', sig: '*22∞', print: 'jets', chart: 'plane', zoom: 1.26,
  canvasPx: '1872x1740', skips: 2, pops: 1, frames: 600, ghostMax: 0, fidGrade: 'sharp', primaryAction: 'pan', urlHash: 'k=*22i&print=jets',
  clientIp: '203.0.113.7', clientLocation: 'Somewhere', deviceId: 'dev_secret', sessionId: 'ses_secret', ...extra,
});
// An episode as the collector's compact list gives it today: the meter's own numbers too (fps, Hz, how the skips were
// counted, the p95, the bar's line), Play, the actions, the anomalies, the tier changes.
const rich = (id, endSec, extra = {}) => ep(id, endSec, {
  fps: 59.8, hz: 60, drawHz: 60, pacerDiv: 1, by: 'handover', intervalP95Ms: 17.1, markFace: '60 fps · 60 Hz · 2 skips · 1 pop · sharp',
  playing: false, actions: ['pan'], anomalies: [], tierChanges: 0, tierMin: 1, tierMax: 1, ...extra,
});
const NOTE = { y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null, text: 'Requests for Orbiflow. It is jerky.', clipped: false };
const SECRETS = ['203.0.113.7', 'Somewhere', 'dev_secret', 'ses_secret'];

test('the episodes of a note are grouped by where he was, and the nearest one is named', () => {
  const win = windowOf({ y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null });
  const eps = [
    ep(1, -200), ep(2, -60, { ghostMax: 1.9, skips: 11 }), ep(3, 25, { pops: 3 }),
    // (the grade of a view is the one the bar showed, the effective grade, since Sat 12 Dec 2026: fidGrade here)
    ep(4, 100, { sig: '238', print: 'commas', chart: 'disc', zoom: 3, fidGrade: 'blurry', fidWorstGrade: 'blurry', primaryAction: 'zoom-pinch' }),
    ep(5, 20, { frames: 0, primaryAction: 'noop-click' }),            // nothing was drawn in it
    ep(6, -2000), ep(7, 3000),                                        // outside the window
  ];
  const s = summarize(eps, win);
  assert.equal(s.count, 5);
  assert.deepEqual(s.groups.map((g) => [g.sig, g.print, g.episodes, g.skips, g.pops]), [['*22∞', 'jets', 4, 17, 6], ['238', 'commas', 1, 2, 1]]);
  assert.equal(s.groups[0].ghostMax, 1.9);
  assert.equal(s.groups[1].grade, 'blurry');
  assert.equal(s.nearest.id, 3);                                      // ended 5 s before the middle of the minute, and drew
  assert.equal(summarize([], win).count, 0);
  // a phone left open on another view reports all the while: it does not lead the list, and is not "nearest"
  const idle = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ep(100 + k, 30 - 40 * k + 150, { deviceLabel: 'Pixel', sig: '3333', primaryAction: 'ambient', skips: 90 }));
  const both = summarize([...eps, ...idle, ep(200, 31, { deviceLabel: 'Pixel', sig: '3333', primaryAction: 'ambient' })], win);
  assert.deepEqual(both.groups.map((g) => [g.device.slice(0, 5), g.sig, g.attended]), [['iPad ', '*22∞', true], ['iPad ', '238', true], ['Pixel', '3333', false]]);
  assert.equal(both.nearest.id, 3);
  assert.match(formatNote({ y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null, text: 'x', clipped: false }, both, { win, width: 0 }), /`3333` · jets · plane.*ambient \(nobody at it\)/);
});

test('the device his words name comes first, before the one the telemetry would have put there', () => {
  const win = windowOf({ y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null });
  const note = (text) => ({ y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null, text, clipped: false });
  // the iPad under a hand right at the note; the phone under a hand a minute and a half before
  const eps = [ep(1, 5), ep(2, -100, { deviceLabel: 'Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series', sig: '4*2', print: 'chain', primaryAction: 'drag' })];
  const plain = summarize(eps, win);
  assert.ok(plain.groups[0].device.startsWith('iPad'));
  assert.equal(plain.nearest.id, 1);
  assert.deepEqual(plain.said, []);
  const words = 'Requests for Orbiflow. On my phone the chain mail is jerky';
  const named = devicesNamed(words);
  assert.deepEqual(named.map((d) => d.kind), ['phone']);
  const s = summarize(eps, win, { named });
  assert.ok(s.groups[0].device.startsWith('Pixel 10'));
  assert.equal(s.nearest.id, 2);
  assert.deepEqual(s.said, [{ name: 'the phone', reported: true }]);
  assert.match(formatNote(note(words), s, { win, width: 0 }), /- his words name the phone: its views come first\n- Pixel 10 Pro XL/);
  // a device he names that reported nothing in those minutes: said so, and the others' views stand as they were
  const silent = summarize([ep(1, 5)], win, { named: devicesNamed('on the Pixel 10 it skips') });
  assert.deepEqual(silent.said, [{ name: 'the Pixel 10', reported: false }]);
  assert.equal(silent.nearest.id, 1);
  assert.match(formatNote(note('on the Pixel 10 it skips'), silent, { win, width: 0 }), /his words name the Pixel 10, and it reported nothing in these minutes/);
  // what counts as naming a device, in the recogniser's spellings
  const kinds = (t) => devicesNamed(t).map((d) => d.kind);
  assert.deepEqual(kinds('looking at 23 infinity on my iPad with the pencil'), ['ipad']);
  assert.deepEqual(kinds('[on the|under] Pixel nine, and then the laptop trackpad'), ['pixel-9', 'laptop']);
  assert.deepEqual(kinds('my M5 Chrome still does not turn with two fingers'), ['laptop']);
  assert.deepEqual(kinds('the picture is blurry when I zoom'), []);
  const one = (t) => devicesNamed(t)[0];
  assert.ok(one('on the laptop').is('macOS 26 · Chrome 158 · M5 Max'));
  assert.ok(one('on my i pad').is('iPad · Chrome 159 · GPU'));
  assert.ok(one('on my phone').is('Pixel 9 Pro XL · Chrome 158 · Mali-G715'));
  assert.ok(!one('on the pixel 10').is('Pixel 9 Pro XL · Chrome 158 · Mali-G715'));
  assert.ok(!one('on the laptop').is('iPad · Chrome 159 · GPU'));
});

test('what is written beside a note: his words, the views, the way back to his view, and nothing of the visitor', () => {
  const note = { y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null, text: 'Requests for Orbiflow. I am seeing some ghosting.', clipped: false };
  const win = windowOf(note);
  const md = formatNote(note, summarize([ep(2, -60, { ghostMax: 1.9, skips: 11 }), ep(3, 25)], win), { win, buildNote: () => ' (this repository)', width: 0 });
  assert.match(md, /^## Fri 11 Dec 2026, 15:36, spoken\n\n> Requests for Orbiflow\. I am seeing some ghosting\.\n/);
  assert.match(md, /\*\*Telemetry\*\*, 15:32 to 15:41 \(2 episodes\):/);
  assert.match(md, /- iPad · Chrome 159 · GPU, build `0fd3d57` \(this repository\), on Spacesheep: `\*22∞` · jets · plane, zoom 1\.26, picture 1872x1740; 2 episodes, 13 skips, 2 pops, ghost 1\.9; pan\n/);
  assert.match(md, /nearest to the note: episode 3 on iPad · Chrome 159 · GPU, ended 15:36:25/);
  assert.match(md, /https:\/\/yaroslavvb\.github\.io\/orbiflow\/#k=\*22i&print=jets /);
  assert.match(md, /`node tools\/repro-episode\.mjs 3`/);
  for (const secret of SECRETS) assert.ok(!md.includes(secret), secret);
  // the collector says which page an episode came from; with no command to ask git, that is what is written
  assert.match(formatNote(note, summarize([ep(3, 25, { page: 'orbiflow' })], win), { win, width: 0 }), /build `0fd3d57` \(Orbiflow\), on Spacesheep/);
  const said = [];
  formatNote(note, summarize([ep(3, 25, { page: 'cut', buildId: '691cf00' })], win), { win, width: 0, buildNote: (id, page) => { said.push([id, page]); return ''; } });
  assert.deepEqual(said, [['691cf00', 'cut']]);
  // (and the note's moment and the build's own stamp go with them, for the words of how stale the build was)
  const asked = [];
  formatNote(note, summarize([ep(3, 25, { buildTs: '2026-12-11T20:00:00.000Z' })], win), { win, width: 0, buildNote: (id, page, o) => { asked.push(o); return ''; } });
  assert.deepEqual(asked, [{ at: win.at, buildTs: '2026-12-11T20:00:00.000Z' }]);
  const none = formatNote(note, summarize([], win), { win, width: 0 });
  assert.match(none, /\*\*Telemetry:\*\* no episode within 4 minutes of the note/);
  assert.match(formatNote({ ...note, clipped: true }, summarize([], win), { win }), /cut this note short/);
  // a moment asked for with no note (--at) is not called spoken, and has no quotation
  assert.match(formatNote({ ...note, text: '' }, summarize([ep(3, 25)], win), { win }), /^## Fri 11 Dec 2026, 15:36\n\n\*\*Telemetry\*\*/);
  // as it goes into REQUESTS.md the entry is folded to the file's width, his words under their mark
  const folded = formatNote({ ...note, text: 'Requests for Orbiflow. ' + 'one two three four five six seven eight nine ten '.repeat(5).trim() }, summarize([ep(3, 25)], win), { win });
  for (const line of folded.split('\n')) assert.ok(line.length <= 116 || !line.trim().includes(' ') || /https?:\/\//.test(line), line);
  assert.match(folded, /\n> [a-z]/);
  assert.match(folded, /\n  [a-z`]/);
});

test('a line is folded at spaces, and a word too long for a line is left whole', () => {
  assert.equal(fold('short', 20), 'short');
  assert.equal(fold('aaa bbb ccc ddd eee', 8, '  '), 'aaa bbb\n  ccc\n  ddd\n  eee');
  assert.equal(fold('x https://example.org/a-very-long-address y', 10, '  '), 'x\n  https://example.org/a-very-long-address\n  y');
  assert.equal(fold('aaa bbb', 0), 'aaa bbb');
});

// ---------- what identifies his complaint (the telemetry audit of Sat 12 Dec 2026)

test('the grade is the one the bar showed, never the worst of the episode', () => {
  assert.equal(barGrade({ markFace: '52 fps · 60 Hz · 17 skips · 0 pops · soft', fidGrade: 'blurry' }), 'soft');   // the bar's own word first
  assert.equal(barGrade({ markFace: '60 fps · 60 Hz · 0 skips · 0 pops · sharp · ghost 0.9 · Q2', fidGrade: 'soft' }), 'sharp');
  assert.equal(barGrade({ fidGrade: 'blurry' }), 'blurry');
  assert.equal(barGrade({ fidGrade: 'sharp', fidWorstGrade: 'blurry' }), 'sharp');
  assert.equal(barGrade({ fidWorstGrade: 'blurry' }), '');
  // (the page's own word for the bar's grade, which the collector's full record keeps, before the bar's line)
  assert.equal(barGrade({ topbarGrade: 'Soft', markFace: '52 fps · 60 Hz · 17 skips · 0 pops · sharp', fidGrade: 'blurry' }), 'soft');
  assert.equal(barGrade({ topbarGrade: 'unknown', fidGrade: 'blurry' }), 'blurry');
  const win = windowOf(NOTE);
  // at 11 of 18 blur complaints the bar had said "sharp": a worst grade of the episode is not what he saw
  const s = summarize([ep(1, 5, { fidGrade: 'sharp', fidWorstGrade: 'blurry' })], win);
  assert.equal(s.groups[0].grade, 'sharp');
  assert.doesNotMatch(formatNote(NOTE, s, { win, width: 0 }), /blurry/);
  assert.match(formatNote(NOTE, summarize([rich(1, 5, { markFace: '41 fps · 60 Hz · 9 skips · 0 pops · soft' })], win), { win, width: 0 }), /2 skips, 1 pop, soft; pan\n/);
});

test('the parts of an episode the block reads: Play\'s rate in the address, skips per 1000, the transport, who sent it', () => {
  assert.equal(playRateOf('k=3333&chart=uhp&rate=4'), 4);
  assert.equal(playRateOf('rate=0.5&k=*22i'), 0.5);
  assert.equal(playRateOf('#k=*22i&rate=-2&dir=90'), -2);
  assert.equal(playRateOf('k=3333&prate=4'), null);
  assert.equal(playRateOf('k=3333'), null);                                    // the page's own pace, ×1
  assert.equal(per1000(17, 842), 20.2);
  assert.equal(per1000(3, 0), null);
  assert.deepEqual(txOf({ tx: { dropped: 2 } }), { dropped: 2 });
  assert.deepEqual(txOf({ tx: '{"failed": 1}' }), { failed: 1 });              // (a record that keeps it as text)
  assert.deepEqual(txOf({ diagnostics: { tx: { circuitOpenMs: 9 } } }), { circuitOpenMs: 9 });
  assert.equal(txOf({}), null);
  for (const e of [{ auto: true }, { auto: 1 }, { auto: 'webdriver' }, { tx: { auto: true } }, { tx: { auto: 'lab' } }]) assert.ok(isAutomated(e), JSON.stringify(e));
  for (const e of [{}, { auto: false }, { auto: 0 }, { auto: 'false' }, { tx: { auto: false } }, { tx: { sinceInputMs: 3 } }]) assert.ok(!isAutomated(e), JSON.stringify(e));
  assert.deepEqual([span(12000), span(420e3), span(3600e3), span(5.2 * 3600e3), span(72 * 3600e3)], ['12 s', '7 min', '1 hour', '5.2 hours', '3 days']);
});

test('a view whose episodes carry the meter gets its numbers, and what happened in it, on the lines under it', () => {
  const win = windowOf(NOTE);
  const eps = [
    rich(1, -100, { frames: 600, skips: 3, fps: 58.4, intervalP95Ms: 17.2, ghostFrames: 4 }),
    rich(2, -30, {
      frames: 900, skips: 21, fps: 49.8, intervalP95Ms: 21.1, playing: true, urlHash: 'k=*22i&print=jets&rate=4', actions: ['play', 'noop-click'],
      anomalies: [{ kind: 'severe-ghosting' }, { kind: 'severe-ghosting' }, { kind: 'noop-click', reason: 'same-view' }], tierChanges: 2, tierMin: 1, tierMax: 3,
    }),
    // (it drew nothing: its fps and p95 are the last view's, carried, and are not read; the audit's row 40)
    rich(3, 20, { frames: 0, skips: 0, fps: 61.2, intervalP95Ms: 40, actions: ['dead-click'], anomalies: [{ kind: 'cold-start-hitch' }], hz: 120, drawHz: 60, pacerDiv: 2, ghostFrames: 2, tx: { dropped: 3, failed: 1, shed: 5, circuitOpenMs: 30000 } }),
  ];
  const md = formatNote(NOTE, summarize(eps, win), { win, width: 0 });
  assert.match(md, /\n- iPad · Chrome 159 · GPU, build `0fd3d57`, on Spacesheep: `\*22∞` · jets · plane, zoom 1\.26, picture 1872x1740; 3 episodes, 24 skips, 3 pops; pan\n/);
  assert.match(md, /\n {2}- the meter: 16 skips per 1000 frames, counted by handover; fps 49\.8 to 58\.4; 60 and 120 Hz, drawn at 60 \(pacerDiv 2\); p95 up to 21\.1 ms; 6 ghosted frames\n/);
  // (a no-op press with no control in its anomaly, as an older page sent it, is said to be on a control not named)
  assert.match(md, /\n {2}- Play on in 1 of 3 episodes, at ×4; anomalies: severe-ghosting 2, cold-start-hitch 1; 2 tier changes \(tiers 1 to 3\); dead presses in episode 3; no-op presses: 1 on a control not named \(episode 2\)\n/);
  // (the stamp's counters are the tab's session so far: said so, on a line of their own)
  assert.match(md, /\n {2}- the transport, this tab so far: 3 dropped, 1 failed, 5 left out by the sample, sends held 30 s\n/);
  // the views a hand was on come first, and only the first three get the lines under them
  const four = ['a', 'b', 'c', 'd'].map((sig, k) => rich(10 + k, -10 * k, { sig }));
  const lines = formatNote(NOTE, summarize(four, win), { win, width: 0 }).split('\n');
  const under = (sig) => lines[lines.findIndex((l) => l.includes(`: \`${sig}\` · jets`)) + 1];
  assert.match(under('a'), /^ {2}- the meter: 3\.3 skips per 1000 frames/);
  assert.match(under('c'), /^ {2}- the meter/);
  assert.doesNotMatch(under('d'), /^ {2}- /);
  assert.doesNotMatch(formatNote(NOTE, summarize([rich(1, -100, { ghostFrames: 0 }), rich(2, -200, { sig: 'b', ghostFrames: 0 })], win), { win, width: 0 }).split('- nearest')[0], /ghosted/);
  // a store that keeps no meter (jerk-daily's) writes no line under a line: no meter, no worst episode, no transport,
  // though its episodes drew enough to have a worst and carry a stamp
  const slim = [ep(1, 5, { frames: 900, skips: 30, tx: { dropped: 4 } }), ep(2, 10)];
  assert.ok(summarize(slim, win).worst, 'it has a worst episode, which is not written');
  assert.doesNotMatch(formatNote(NOTE, summarize(slim, win), { win, width: 0 }), /\n {2}- /);
  // folded to the file's width, a line under a line keeps its place
  for (const line of formatNote(NOTE, summarize(eps, win), { win }).split('\n')) {
    assert.ok(line.length <= 116 || /https?:\/\//.test(line), line);
    if (/^ {2}\S/.test(line)) assert.ok(!line.startsWith('  -') || line.startsWith('  - '), line);
  }
});

test('the nearest episode: what the bar read, the meter, Play, and what its full record adds', () => {
  const win = windowOf(NOTE);
  const near = rich(7, 25, {
    frames: 842, skips: 17, fps: 52.3, intervalP95Ms: 24.2, markFace: '52 fps · 60 Hz · 17 skips · 0 pops · blurry', playing: true,
    urlHash: 'k=3333&rate=4', gpuMetrics: { gpuQueueMsMax: 150.64 }, anomalies: [{ kind: 'center-pixelated' }], tierChanges: 1, actions: ['drag', 'dead-click'],
    ghostFrames: 0,
  });
  const s = summarize([near], win);
  let md = formatNote(NOTE, s, { win, width: 0 });
  // (fps 52.3 against 60 drawn a second is ~147 missed per 1000; the clock rule counted 20: his notes of Fri 18:19 and Sat 08:30)
  assert.match(md, /\n {2}- the bar read "52 fps · 60 Hz · 17 skips · 0 pops · blurry"; 20\.2 skips per 1000 frames, counted by handover; fps 52\.3; 60 Hz; p95 24\.2 ms; no ghosted frame counted; at the bar's rate over its last second of motion, 52\.3 fps of 60, about 147 frames are missed per 1000 drawn, where the meter counted 20\.2 over the episode; the meter's p95 interval over its last 300 frames, 24\.2 ms, passes 1\.25 frames \(20\.83 ms\)\n/);
  assert.match(formatNote(NOTE, summarize([{ ...near, ghostFrames: 3 }], win), { win, width: 0 }), /; p95 24\.2 ms; 3 ghosted frames; at the bar's rate/);
  assert.doesNotMatch(formatNote(NOTE, summarize([{ ...near, ghostFrames: undefined }], win), { win, width: 0 }), /ghosted/);   // (a record that does not say)
  assert.match(md, /\n {2}- Play on at ×4; anomalies: center-pixelated 1; 1 tier change; GPU queue up to 150\.64 ms\n/);
  assert.match(md, /\n {2}- a dead press, its label in the full record\n/);
  // a rate that agrees with its count raises nothing; Play off is said, and the rate its address held
  const steady = formatNote(NOTE, summarize([rich(8, 25, { fps: 59.1, skips: 2, frames: 600, urlHash: 'k=3333&rate=2' })], win), { win, width: 0 });
  assert.doesNotMatch(steady, /frames are missed/);
  // the bar's fps is its last second of motion; where the meter's p95 over its last 300 frames is within 1.25 frames at
  // the drawn rate, the episode drew on time, and the two are not set side by side. A frame's time alone is passed by a
  // healthy page's jitter: the M5 at 60 Hz with no skip read 17.6 ms on Fri 11 Dec, and the iPad's calm nearest 19.74
  for (const p95 of [16.5, 1000 / 60, 17.6, 19.74, 1250 / 60]) {
    assert.doesNotMatch(formatNote(NOTE, summarize([{ ...near, intervalP95Ms: p95 }], win), { win, width: 0 }), /frames are missed/, String(p95));
  }
  // (drawn at 120, a frame is 8.33 ms and 1.25 frames 10.42)
  assert.match(formatNote(NOTE, summarize([{ ...near, fps: 100, hz: 120, drawHz: 120, intervalP95Ms: 11.3 }], win), { win, width: 0 }),
    /at the bar's rate over its last second of motion, 100 fps of 120, about 200 frames are missed per 1000 drawn, where the meter counted 20\.2 over the episode; the meter's p95 interval over its last 300 frames, 11\.3 ms, passes 1\.25 frames \(10\.42 ms\)/);
  assert.doesNotMatch(formatNote(NOTE, summarize([{ ...near, fps: 100, hz: 120, drawHz: 120, intervalP95Ms: 9.4 }], win), { win, width: 0 }), /frames are missed/);
  assert.match(steady, /\n {2}- Play off \(its rate ×2\)\n/);
  // its full record: the presses' labels, Play's steps and speed, tier events, the largest stage, long tasks, the
  // catalog's glide, script errors, and the transport where only the record keeps it
  const full = {
    ...near, clientIp: '203.0.113.7', clientLocation: 'Somewhere', device: { ip: '203.0.113.7', location: 'Somewhere', deviceId: 'dev_secret' },
    diagnostics: { jsErrors: 2, jsErrorMsgs: ['TypeError: x is undefined @page.js:1', 'second'], play: { kind: 'go', v: 0.35 }, longTasks: 1, maxLongTaskMs: 81, tx: { v: 1, sent: 40, refused: 2, dropped: 3, failed: 0, shed: 0, circuitOpenMs: 120000, lastStatus: 200, sample: 1, sinceInputMs: 2100, sinceActivityMs: 800, visible: true, focused: false, online: true, auto: false, secret: 'dev_secret' } },
    trace: [{ op: 'play', to: 'on', t: 1200 }, { op: 'play-rate', from: 1, to: 4, t: 3300 }, { op: 'dead-click', label: 'Unfold', t: 5100 }, { op: 'noop-click', label: 'Play', t: 7000 }, { op: 'catalog', actualMs: 400, frames: 22, half1MaxDtMs: 20, half2MaxDtMs: 48 }],
    tierEvents: [{ fromTier: 2, toTier: 1, reason: 'zoom', tRelMs: 3200 }], topStages: [{ name: 'jets.render', ms: 19.2 }, { name: 'other', ms: 2 }],
  };
  const detail = detailOf(full);
  for (const secret of SECRETS) assert.ok(!JSON.stringify(detail).includes(secret), secret);
  assert.deepEqual(detail.presses, [{ kind: 'dead', label: 'Unfold', t: 5100 }, { kind: 'no-op', label: 'Play', t: 7000 }]);
  // (the stamp's keys of the shared contract, part A, refused and sinceActivityMs among them, and nothing else)
  assert.deepEqual(detail.tx, { sent: 40, refused: 2, failed: 0, dropped: 3, shed: 0, circuitOpenMs: 120000, lastStatus: 200, sample: 1, sinceInputMs: 2100, sinceActivityMs: 800, visible: true, focused: false, online: true, auto: false });
  assert.deepEqual([detail.sinceInputMs, detail.sinceActivityMs, detail.inputKnown], [2100, 800, true]);
  // (a page that saw no input this session sends null, which is kept as null)
  assert.deepEqual(detailOf({ tx: { sinceInputMs: null, sinceActivityMs: 5 } }).tx, { sinceInputMs: null, sinceActivityMs: 5 });
  assert.equal(detailOf({ ...full, topbarGrade: 'soft' }).topbarGrade, 'soft');
  assert.equal(detailOf({ ...full, topbarGrade: '<b>' }).topbarGrade, '');
  assert.match(formatNote(NOTE, { ...summarize([{ ...near, markFace: undefined }], win), detail: detailOf({ ...full, topbarGrade: 'soft' }) }, { win, width: 0 }), /\n {2}- the bar's grade: soft; 20\.2 skips per 1000 frames/);
  md = formatNote(NOTE, { ...s, detail }, { win, width: 0 });
  assert.match(md, /\n {2}- Play on at ×4, speed 0\.35; Play's steps: on at 1\.2 s, rate 1 to 4 at 3\.3 s; anomalies: center-pixelated 1; tier 2 to 1 \(zoom, 3\.2 s in\); GPU queue up to 150\.64 ms; the largest stage jets\.render 19\.2 ms; 1 long task, up to 81 ms; the catalog's glide 400 ms in 22 frames, its worst gap 48 ms\n/);
  assert.match(md, /\n {2}- presses that did nothing: dead "Unfold" \(5\.1 s in\), no-op "Play" \(7 s in\); 2 script errors, the first: "TypeError: x is undefined @page\.js:1"\n/);
  assert.match(md, /\n {2}- the transport, this tab so far: 2 refused, 3 dropped, sends held 2 min\n/);   // (a count of 0 is not said)
  // (the record's sample and last answer join the line where they say the collector was shedding the tab)
  const shedding = detailOf({ ...full, diagnostics: { ...full.diagnostics, tx: { ...full.diagnostics.tx, sample: 0.25, lastStatus: 202 } } });
  assert.match(formatNote(NOTE, { ...s, detail: shedding }, { win, width: 0 }), /\n {2}- the transport, this tab so far: 2 refused, 3 dropped, sends held 2 min; its sample 0\.25, its last answer 202\n/);
  // (a last answer of 0 is a network error only where a send failed: the transport starts at 0 and goes back to 0 on a
  //  new endpoint, so a tab that dropped what it held offline had no answer yet; the reviewer's case of Sat 12 Dec)
  const withTx = (o) => detailOf({ ...full, diagnostics: { ...full.diagnostics, tx: { ...full.diagnostics.tx, refused: 0, circuitOpenMs: 0, ...o } } });
  assert.match(formatNote(NOTE, { ...s, detail: withTx({ dropped: 3, failed: 0, lastStatus: 0 }) }, { win, width: 0 }), /\n {2}- the transport, this tab so far: 3 dropped; no answer yet\n/);
  assert.match(formatNote(NOTE, { ...s, detail: withTx({ dropped: 0, failed: 2, lastStatus: 0 }) }, { win, width: 0 }), /\n {2}- the transport, this tab so far: 2 failed; its last answer a network error\n/);
  assert.doesNotMatch(formatNote(NOTE, { ...s, detail: withTx({ dropped: 3, failed: 0, lastStatus: 0 }) }, { win, width: 0 }), /network error/);
  for (const secret of SECRETS) assert.ok(!md.includes(secret), secret);
  // a record that could not be read is said, and the rest stands
  assert.match(formatNote(NOTE, { ...s, detailError: 'the collector answered 500' }, { win, width: 0 }), /\n {2}- \(its full record could not be read: the collector answered 500\)\n/);
  assert.equal(detailOf(null), null);
});

test('who was at the page: the stamp\'s last input says a hand was, or was not; Play is watched, and no hand; with no stamp, the action', () => {
  // (the page's tx.sinceInputMs is the time since its last pointer, touch, wheel or key input, from listeners the
  //  transport keeps on the window, and null where there was none this session; sinceActivityMs is the time since it
  //  last logged anything, a skip as much as a hand, and decides nothing)
  const tx = (o) => ({ sinceActivityMs: 900, visible: true, ...o });
  // under five minutes since an input, with the tab not hidden: a hand, whatever the action
  assert.deepEqual(presence({ primaryAction: 'ambient', tx: tx({ sinceInputMs: 40000 }) }), { attended: true, hand: true, by: 'input', sinceInputMs: 40000 });
  assert.equal(attended({ primaryAction: 'load', tx: tx({ sinceInputMs: ATTENDED_MS - 1 }) }), true);
  // five minutes or more, or none this session: no hand, said so; Play is watched, and stays his, but with no hand on it
  assert.deepEqual(presence({ primaryAction: 'drag', tx: tx({ sinceInputMs: ATTENDED_MS }) }), { attended: false, hand: false, by: 'no-input', sinceInputMs: ATTENDED_MS });
  assert.deepEqual(presence({ primaryAction: 'ambient', tx: tx({ sinceInputMs: null }) }), { attended: false, hand: false, by: 'no-input', sinceInputMs: null });
  assert.deepEqual(presence({ primaryAction: 'play', tx: tx({ sinceInputMs: 12 * 60e3 }) }), { attended: true, hand: false, by: 'play', sinceInputMs: 12 * 60e3 });
  assert.deepEqual(presence({ primaryAction: 'play', tx: tx({ sinceInputMs: null }) }), { attended: true, hand: false, by: 'play', sinceInputMs: null });
  // an input that recent in an episode sent with its tab hidden: the one a switch to another tab or app hands over
  // (reason hidden), hidden though the hand left a moment before. A hand, whatever the action, as the collector keeps
  // it (its THIN_RULES go by the clock alone); until round 3 of the audit an 'ambient' here was called nobody's
  assert.deepEqual(presence({ primaryAction: 'drag', tx: tx({ sinceInputMs: 9000, visible: false }) }), { attended: true, hand: true, by: 'hidden', sinceInputMs: 9000 });
  assert.deepEqual(presence({ primaryAction: 'ambient', tx: tx({ sinceInputMs: 9000, visible: false }) }), { attended: true, hand: true, by: 'hidden', sinceInputMs: 9000 });
  assert.deepEqual(presence({ primaryAction: 'ambient', tx: tx({ sinceInputMs: ATTENDED_MS, visible: false }) }), { attended: false, hand: false, by: 'no-input', sinceInputMs: ATTENDED_MS });
  // (a navigation or a reload hands its episode over on pagehide, before the page is hidden, so in Chrome it says
  //  visible: the same hand, read 'input'; a close, untried, can hide the page first and read 'hidden'. The input clock
  //  decides either way; 'hidden' is only the wording)
  assert.deepEqual(presence({ primaryAction: 'ambient', tx: tx({ sinceInputMs: 2534, visible: true }) }), { attended: true, hand: true, by: 'input', sinceInputMs: 2534 });
  // with no stamp, or one that does not say, the old rule by the action; and a hand only where the episode shows an
  // action besides Play and 'view', which the page names with no hand on it (a tab left on Play reports 'play' all the
  // while: src/skip-log.js activeActionsList, src/skip-log-format.js resolvePrimaryAction)
  assert.deepEqual(presence({ primaryAction: 'ambient' }), { attended: false, hand: false, by: 'action', sinceInputMs: null });
  assert.deepEqual(presence({ primaryAction: 'play', actions: ['play', 'tab-return'] }), { attended: true, hand: false, by: 'action', sinceInputMs: null });
  assert.deepEqual(presence({ primaryAction: 'view', actions: [] }), { attended: true, hand: false, by: 'action', sinceInputMs: null });
  assert.deepEqual(presence({ primaryAction: 'play', actions: ['play', 'drag'] }), { attended: true, hand: true, by: 'action', sinceInputMs: null });
  // (a tap on the picture to play from it, or Space: the page records 'play-gen' only at a press, where jerk-daily's
  //  NOT_HAND calls it Play running; the last tests hold the two lists together)
  assert.deepEqual(presence({ primaryAction: 'play-gen', actions: ['play-gen'] }), { attended: true, hand: true, by: 'action', sinceInputMs: null });
  assert.equal(attended({ primaryAction: 'play' }), true);
  assert.equal(presence({ primaryAction: 'noop-click' }).hand, true);         // (a press that changed nothing was a hand's press)
  assert.equal(attended({ primaryAction: 'drag', tx: { visible: true, dropped: 2 } }), true);
  // the collector writes sinceInputMs on every compact row whose stamp it kept, null where the page saw no input (the
  // last tests feed it the page's stamp): a stamp without the key says nothing of input, and the action decides
  for (const t of [{ sinceInputMs: null }, { sinceInputMs: null, sinceActivityMs: 5 }, { sinceInputMs: 0 }, { sinceInputMs: 12, refused: 0 }]) assert.ok(inputKnown({ tx: t }), JSON.stringify(t));
  for (const t of [undefined, {}, { visible: true }, { sinceActivityMs: 5 }, { refused: 0, visible: true }, { dropped: 1, sinceActivityMs: null }, { sinceInputMs: 'soon' }]) assert.ok(!inputKnown({ tx: t }), JSON.stringify(t));
  assert.equal(sinceInputOf({ tx: '{"sinceInputMs": 12000}' }), 12000);
  assert.equal(sinceInputOf({ diagnostics: { tx: { sinceInputMs: 5 } } }), 5);
  for (const v of [null, '', true, -1, 'soon']) assert.equal(sinceInputOf({ tx: { sinceInputMs: v } }), null, String(v));
  assert.equal(sinceActivityOf({ tx: { sinceActivityMs: 700 } }), 700);
  assert.equal(sinceActivityOf({ tx: { sinceInputMs: 700 } }), null);

  const win = windowOf(NOTE);
  const eps = [
    rich(1, -100, { primaryAction: 'ambient', actions: [], tx: tx({ sinceInputMs: 40000 }) }),            // a hand, though 'ambient'
    rich(2, 28, { sig: '238', primaryAction: 'drag', tx: tx({ sinceInputMs: 420000 }) }),                  // no input for 7 min
    rich(3, -200, { sig: '632', primaryAction: 'drag', tx: tx({ sinceInputMs: 2000 }) }),                  // a hand by its drag
    rich(4, -150, { sig: '3333', primaryAction: 'play', playing: true, tx: tx({ sinceInputMs: 12 * 60e3 }) }),
    rich(5, -120, { sig: '442', primaryAction: 'ambient', actions: [], tx: tx({ sinceInputMs: null, sinceActivityMs: 3000 }) }),
  ];
  const s = summarize(eps, win);
  // (the views a hand was on first; then Play watched with no hand, though it ended nearer the note; then the drag with
  //  no input for 7 min and the page with none, nearest first)
  assert.deepEqual(s.groups.map((g) => [g.sig, g.hand, g.attended]), [['*22∞', true, true], ['632', true, true], ['3333', false, true], ['238', false, false], ['442', false, false]]);
  assert.equal(s.nearest.id, 1);
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /`\*22∞` · jets · plane.*; ambient \(last input 40 s before an episode ended\)\n/);
  assert.match(md, /`238` · jets · plane.*; drag \(no input for 7 min\)\n/);
  assert.match(md, /`632` · jets · plane.*; drag\n/);                       // (a hand by its drag needs no word of its input)
  assert.match(md, /`3333` · jets · plane.*; play \(Play, no input for 12 min\)\n/);
  assert.match(md, /`442` · jets · plane.*; ambient \(no input this session\)\n/);
  // the nearest's line: a hand by its last input; no input, said so; Play watched; a page left open and still busy
  const near = (e) => formatNote(NOTE, summarize([e], win), { win, width: 0 });
  assert.match(near(eps[0]), /\n {2}- a hand on it \(ambient\): last input 40 s before the episode ended \(tx\.sinceInputMs\)\n/);
  assert.match(near(eps[2]), /\n {2}- a hand on it: last input 2 s before the episode ended \(tx\.sinceInputMs\)\n/);
  assert.match(near({ ...eps[2], tx: tx({ sinceInputMs: 3 }) }), /a hand on it: last input under a second before the episode ended/);
  assert.match(near(eps[1]), /\n {2}- nobody at it: no input for 7 min before the episode ended \(tx\.sinceInputMs\), which may not be what he spoke of; the page had logged something under a second before it ended \(tx\.sinceActivityMs\)\n/);
  assert.match(near(eps[3]), /\n {2}- Play, no input for 12 min before the episode ended \(tx\.sinceInputMs\): he may have been watching it\n/);
  assert.match(near(eps[4]), /\n {2}- nobody at it \(ambient\): a page left open, with no input this session \(tx\.sinceInputMs null\), which may not be what he spoke of; the page had logged something 3 s before it ended \(tx\.sinceActivityMs\)\n/);
  assert.match(near({ ...eps[2], tx: tx({ sinceInputMs: 9000, visible: false }) }), /\n {2}- a hand on it: last input 9 s before the episode ended \(tx\.sinceInputMs\); its tab was hidden when the episode was sent \(tx\.visible false\), as at a switch to another tab or app, or perhaps a close\n/);
  assert.match(near({ ...eps[0], tx: tx({ sinceInputMs: 9000, visible: false }) }), /\n {2}- a hand on it \(ambient\): last input 9 s before the episode ended \(tx\.sinceInputMs\); its tab was hidden when the episode was sent \(tx\.visible false\), as at a switch to another tab or app, or perhaps a close\n/);
  // (and in the view's words: a hand's by its input though its action said nobody's, as with the tab not hidden)
  assert.match(formatNote(NOTE, summarize([{ ...eps[0], tx: tx({ sinceInputMs: 9000, visible: false }) }], win), { win, width: 0 }), /`\*22∞` · jets · plane.*; ambient \(last input 9 s before an episode ended\)\n/);
  // "last input" only where the stamp gives one: with no stamp a hand by its action gets no line, and nothing says input
  const old = formatNote(NOTE, summarize([rich(6, 5, { primaryAction: 'drag' }), rich(7, -60, { sig: '238', primaryAction: 'ambient' })], win), { win, width: 0 });
  assert.doesNotMatch(old, /input/);
  assert.match(old, /`238` · jets · plane.*; ambient \(nobody at it\)\n/);
  // without the time: a page left open is said to be one, and so is a tab that was hidden
  assert.match(near(rich(3, 5, { primaryAction: 'ambient', ui: { hidden: true } })), /\n {2}- nobody at it \(ambient; its tab was hidden\): a page left open, which may not be what he spoke of\n/);
  // the stamp of the full record serves where the compact row has none
  assert.match(formatNote(NOTE, { ...summarize([rich(8, 5, { primaryAction: 'ambient' })], win), detail: detailOf({ tx: tx({ sinceInputMs: 20000 }) }) }, { win, width: 0 }),
    /\n {2}- a hand on it \(ambient\): last input 20 s before the episode ended \(tx\.sinceInputMs\)\n/);
  // as JSON: how each was judged
  const slim = slimEpisode(eps[4]);
  assert.deepEqual([slim.attended, slim.hand, slim.attendedBy, slim.inputKnown, slim.sinceInputMs, slim.sinceActivityMs], [false, false, 'no-input', true, null, 3000]);
  assert.deepEqual([slimEpisode(eps[3]).attended, slimEpisode(eps[3]).hand], [true, false]);
  const play = groupJson(s.groups[2]);
  assert.deepEqual([play.sig, play.hand, play.attendedBy, play.since], ['3333', false, { play: 1 }, { play: { n: 1, min: 12 * 60e3 } }]);
});

test('a page loading, or a tab he came back to, is said to be that, never a page left open', () => {
  const win = windowOf(NOTE);
  const near = (e) => formatNote(NOTE, summarize([e], win), { win, width: 0 });
  assert.match(near(rich(1, 5, { primaryAction: 'load', actions: ['load'] })), /\n {2}- the page was loading \(load\), which may not be what he spoke of\n/);
  assert.match(near(rich(1, 5, { primaryAction: 'tab-return', actions: ['tab-return'] })), /\n {2}- he had come back to the tab \(tab-return\), which may not be what he spoke of\n/);
  assert.match(near(rich(1, 5, { primaryAction: 'tab-return-reload', ui: { focused: false } })), /\n {2}- he had come back to the tab \(tab-return-reload; its window was not in front\), which may not be what he spoke of\n/);
  // with the stamp: what happened, and how long without an input
  assert.match(near(rich(1, 5, { primaryAction: 'load', tx: { sinceInputMs: null, sinceActivityMs: 40 } })), /\n {2}- the page was loading \(load\), with no input this session \(tx\.sinceInputMs null\), which may not be what he spoke of; the page had logged something under a second before it ended \(tx\.sinceActivityMs\)\n/);
  assert.match(near(rich(1, 5, { primaryAction: 'tab-return', tx: { sinceInputMs: 9 * 60e3, sinceActivityMs: 9 * 60e3 } })), /\n {2}- he had come back to the tab \(tab-return\), with no input for 9 min before the episode ended \(tx\.sinceInputMs\), which may not be what he spoke of\n/);
  // and under a hand a moment before, a hand
  assert.match(near(rich(1, 5, { primaryAction: 'tab-return', tx: { sinceInputMs: 4000, sinceActivityMs: 10 } })), /\n {2}- a hand on it \(tab-return\): last input 4 s before the episode ended/);
  // the views say it too
  const views = formatNote(NOTE, summarize([rich(1, 5, { primaryAction: 'load' }), rich(2, -60, { sig: '238', primaryAction: 'tab-return' }),
    rich(3, -100, { sig: '632', primaryAction: 'load' }), rich(4, -110, { sig: '632', primaryAction: 'tab-return' })], win), { win, width: 0 });
  assert.match(views, /`\*22∞` · jets · plane.*; load \(the page was loading\)\n/);
  assert.match(views, /`238` · jets · plane.*; tab-return \(he had come back to the tab\)\n/);
  assert.match(views, /`632` · jets · plane.*; load, tab-return \(the page was loading, or he had come back to the tab\)\n/);
  for (const md of [views, near(rich(1, 5, { primaryAction: 'load' })), near(rich(1, 5, { primaryAction: 'tab-return' }))]) assert.doesNotMatch(md, /left open|nobody at it/);
  // a page woken from its sleep ('idle-wake': src/idle-sleep.js wakes it on a focus, or an input after five unfocused
  // minutes) is a moment he came back too, and no sign of a hand by itself, as in jerk-daily's NOT_HAND
  assert.deepEqual(presence({ primaryAction: 'idle-wake', actions: ['idle-wake'] }), { attended: false, hand: false, by: 'action', sinceInputMs: null });
  assert.equal(presence({ primaryAction: 'drag', actions: ['drag', 'idle-wake'] }).hand, true);
  assert.match(near(rich(1, 5, { primaryAction: 'idle-wake', actions: ['idle-wake'] })), /\n {2}- he had come back to the page, which woke from its sleep \(idle-wake\), which may not be what he spoke of\n/);
  assert.match(near(rich(1, 5, { primaryAction: 'idle-wake', tx: { sinceInputMs: 2000, sinceActivityMs: 10 } })), /\n {2}- a hand on it \(idle-wake\): last input 2 s before the episode ended/);
  const woke = formatNote(NOTE, summarize([rich(1, 5, { primaryAction: 'idle-wake' }), rich(2, -60, { sig: '238', primaryAction: 'tab-return' }),
    rich(3, -70, { sig: '238', primaryAction: 'idle-wake' }), rich(4, -100, { sig: '632', primaryAction: 'load' }), rich(5, -110, { sig: '632', primaryAction: 'idle-wake' })], win), { win, width: 0 });
  assert.match(woke, /`\*22∞` · jets · plane.*; idle-wake \(he had come back to the page, which woke from its sleep\)\n/);
  assert.match(woke, /`238` · jets · plane.*; tab-return, idle-wake \(he had come back to the page\)\n/);
  assert.match(woke, /`632` · jets · plane.*; load, idle-wake \(the page was loading, or he had come back to it\)\n/);
  assert.doesNotMatch(woke, /left open|nobody at it/);
});

test('a no-op press is named by its control from the compact row, in the views and the nearest, with no record read', () => {
  const win = windowOf(NOTE);
  const press = (id, endSec, controls, extra = {}) => rich(id, endSec, {
    primaryAction: 'noop-click', actions: controls.map(() => 'noop-click'), anomalies: controls.map((c) => ({ kind: 'noop-click', severity: 'low', ...(c ? { control: c } : {}) })), ...extra,
  });
  const s = summarize([press(1, 5, ['unfold-key']), press(2, -50, ['play-key', 'play-key']), press(3, -80, [''])], win);
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /\n {2}- no-op presses: play-key 2, unfold-key, 1 on a control not named \(episodes 1, 2, 3\)\n/);
  assert.deepEqual([s.groups[0].noopControls, s.groups[0].noopUnnamed], [{ 'unfold-key': 1, 'play-key': 2 }, 1]);
  assert.match(md, /\n {2}- a no-op press on unfold-key\n/);
  assert.doesNotMatch(md, /no-op press, its label in the full record/);
  // two presses in the nearest; one whose control is not said; a press the actions name with no anomaly beside it
  const near = (e) => formatNote(NOTE, summarize([e], win), { win, width: 0 });
  assert.match(near(press(4, 5, ['play-key', 'play-key'])), /\n {2}- 2 no-op presses: play-key 2\n/);
  assert.match(near(press(4, 5, [''])), /\n {2}- a no-op press, its label in the full record\n/);
  assert.match(near(rich(4, 5, { actions: ['drag', 'noop-click'] })), /\n {2}- a no-op press, its label in the full record\n/);
  assert.match(near(rich(4, 5, { actions: ['dead-click'], anomalies: [{ kind: 'noop-click', control: 'zip-key' }] })), /\n {2}- a dead press, its label in the full record; a no-op press on zip-key\n/);
  // its full record's labels, where it was read, stand in place of the compact words
  const withRecord = { ...summarize([press(4, 5, ['unfold-key'])], win), detail: detailOf({ trace: [{ op: 'noop-click', label: 'Unfold', control: 'unfold-key', t: 1500 }] }) };
  assert.match(formatNote(NOTE, withRecord, { win, width: 0 }), /\n {2}- presses that did nothing: no-op "Unfold" \(1\.5 s in\)\n/);
  assert.deepEqual(slimEpisode(press(5, 5, ['unfold-key', ''])).noopPresses, { named: { 'unfold-key': 1 }, unnamed: 1 });
});

test('a tab left open that keeps skipping is not taken for a hand: its activity is not an input', () => {
  // The reviewer's case of Sat 12 Dec 2026, in the stamp's second form: a tab left open on a view that skips logs a
  // skip every few seconds, so its time since the last activity stays short, while it saw no input this session.
  // Taken for a hand it joined his views and won the nearest by time, as a Pixel 9 tab left open did at Fri 16:40 and
  // 17:57. (The collector's compact row, as it writes it: sinceInputMs null, the page having seen no input.)
  const win = windowOf(NOTE);
  const pixel = 'Pixel 9 Pro XL · Chrome 158 · Mali-G715';
  const eps = [
    rich(1, 30 - 180, { primaryAction: 'drag', actions: ['drag'], tx: { sinceInputMs: 2000, sinceActivityMs: 2000, visible: true } }),   // his iPad, 3 min before
    rich(2, 30, { deviceLabel: pixel, sig: '632', primaryAction: 'ambient', actions: [], skips: 30, frames: 1200, tx: { sinceInputMs: null, sinceActivityMs: 3000, visible: true, refused: 0 } }),
  ];
  const s = summarize(eps, win);
  assert.equal(s.nearest.id, 1);
  assert.deepEqual(s.groups.map((g) => [g.device.slice(0, 5), g.attended]), [['iPad ', true], ['Pixel', false]]);
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /`632` · jets · plane.*; ambient \(no input this session\)\n/);
  assert.match(md, /\n {2}- his words name no device, and 2 devices reported in these minutes: this is the episode of iPad · Chrome 159 · GPU\n/);
  // and when his words name the phone, its episode is the nearest, said plainly to be a page nobody's hand was on
  const named = summarize(eps, win, { named: devicesNamed('on my phone the jets skip') });
  assert.equal(named.nearest.id, 2);
  assert.match(formatNote(NOTE, named, { win, width: 0 }), /\n {2}- nobody at it \(ambient\): a page left open, with no input this session \(tx\.sinceInputMs null\), which may not be what he spoke of; the page had logged something 3 s before it ended \(tx\.sinceActivityMs\)\n/);
});

test('a driven browser\'s or the lab\'s episodes are counted apart, never as his', () => {
  const win = windowOf(NOTE);
  const mac = 'macOS · Chrome 159 · M5 Max';
  const eps = [rich(1, 5), rich(2, 10, { deviceLabel: mac, tx: { auto: true }, primaryAction: 'load' }), rich(3, 12, { deviceLabel: mac, auto: 1 }), rich(4, 2, { deviceLabel: mac, tx: { auto: 'webdriver' } })];
  const s = summarize(eps, win);
  assert.equal(s.count, 4);
  assert.deepEqual(s.automated, { count: 3, devices: { [mac]: 3 } });
  assert.deepEqual(s.groups.map((g) => g.device), ['iPad · Chrome 159 · GPU']);
  assert.equal(s.nearest.id, 1);                                              // (episode 4 ended nearer, and is not his)
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /\*\*Telemetry\*\*, 15:32 to 15:41 \(4 episodes; 3 automated, left out of his views\):/);
  assert.match(md, /\n- 3 automated episodes left out of his views \(a driven browser's or the lab's, by tx\.auto or the collector's flag\): macOS · Chrome 159 · M5 Max \(3\)\n/);
  // his words name the laptop, and only its automated runs reported: said, and the nearest is said to be another's
  const laptop = summarize(eps, win, { named: devicesNamed('Requests for Orbiflow. On the laptop it jerks') });
  assert.deepEqual(laptop.said, [{ name: 'the laptop', reported: false, automatedOnly: true }]);
  const lmd = formatNote(NOTE, laptop, { win, width: 0 });
  assert.match(lmd, /\n- his words name the laptop, and only automated episodes came from it in these minutes: the views below are other devices'\n/);
  assert.match(lmd, /\n {2}- another device's episode: his words name the laptop, and only automated episodes came from it in these minutes\n/);
  // all of a window automated: nothing of his, and the count still says what came
  const onlyAuto = summarize(eps.slice(1), win);
  assert.deepEqual([onlyAuto.count, onlyAuto.groups.length, onlyAuto.nearest], [3, 0, null]);
});

test('the nearest episode is said plainly to be another device\'s, or a page nobody was at', () => {
  const win = windowOf(NOTE);
  const pixel = 'Pixel 9 Pro XL · Chrome 158 · Mali-G715';
  // he names the iPad, and only the phone reported
  const silent = summarize([rich(1, 5, { deviceLabel: pixel })], win, { named: devicesNamed('on my iPad it skips') });
  assert.equal(silent.nearestNamed, false);
  assert.match(formatNote(NOTE, silent, { win, width: 0 }), /\n {2}- another device's episode: his words name the iPad, and it reported nothing in these minutes\n/);
  // he names the iPad, which sent only a page come back to; the phone drew under a hand nearer the note: his words first
  const idle = summarize([rich(1, 5, { deviceLabel: pixel, primaryAction: 'drag' }), rich(2, -150, { frames: 0, primaryAction: 'tab-return' })], win, { named: devicesNamed('on my iPad it skips') });
  assert.equal(idle.nearest.id, 2);
  assert.equal(idle.nearestNamed, true);
  const imd = formatNote(NOTE, idle, { win, width: 0 });
  assert.doesNotMatch(imd, /another device's/);
  assert.match(imd, /\n {2}- he had come back to the tab \(tab-return\), which may not be what he spoke of\n/);
  // his words name no device and two reported: said; a moment asked for with no words (--at) says nothing of it
  const two = summarize([rich(1, 5, { deviceLabel: pixel }), rich(2, -100)], win);
  assert.match(formatNote(NOTE, two, { win, width: 0 }), /\n {2}- his words name no device, and 2 devices reported in these minutes: this is the episode of Pixel 9 Pro XL · Chrome 158 · Mali-G715\n/);
  assert.doesNotMatch(formatNote({ ...NOTE, text: '' }, two, { win, width: 0 }), /his words name no device/);
});

// His note of Fri 11 Dec 2026, 16:40 (REQUESTS.md): a Pixel 9 tab left on Play (`play=1`) sent 105 episodes in those
// nine minutes, every one 'play' (one 'tab-return'), and led the list and won the nearest, while he spoke of his iPad's
// `3333` · uhp, where his drags were. Play is in an episode's actions whenever the view plays, pressed or left running
// (src/skip-log.js activeActionsList), so it is no sign of a hand.
const STRIP = "Feedback for OrbiFlow. I'm looking at 3333, the upper half plane. right now there is a black strip at the bottom. I think the position can be changed so that I don't have this strip";
const PIXEL9 = 'Pixel 9 Pro XL · Chrome 158 · Mali-G715';
function fri1640({ phoneTx, ipadTx } = {}) {
  const note = { y: 2026, mo: 12, d: 11, h: 16, mi: 40, s: null, text: STRIP, clipped: false };
  const win = windowOf(note);
  const t0 = zonedToUtcMs(2026, 12, 11, 16, 40);
  const at = (id, endSec, extra) => rich(id, 0, { ts: t0 + endSec * 1e3, episodeStartTs: t0 + (endSec - 5) * 1e3, durationMs: 5000, sig: '3333', print: 'jets', ...extra });
  const phone = (id, endSec, extra = {}) => at(id, endSec, {
    deviceLabel: PIXEL9, deviceId: 'dev_phone', host: 'spacesheep', buildId: '7b25d33', chart: 'disc', primaryAction: 'play', actions: ['play'],
    playing: true, frames: 330, skips: 12, urlHash: 'k=3333&print=jets&play=1', ...(phoneTx ? { tx: phoneTx } : {}), ...extra,
  });
  const ipad = (id, endSec, extra = {}) => at(id, endSec, {
    deviceId: 'dev_ipad', host: 'github-pages', buildId: 'bd53fdb', chart: 'uhp', primaryAction: 'drag', actions: ['drag'], frames: 800, skips: 20,
    urlHash: 'k=3333&chart=uhp&print=jets', ...(ipadTx ? { tx: ipadTx } : {}), ...extra,
  });
  const eps = [];
  // (the phone every 25 s across the window, one of them 10 s from the middle of the note's minute; the iPad's four
  //  drags 1 to 2.5 min before it, the last turning the surface too)
  for (let k = 0; k < 20; k++) eps.push(phone(20000 + k, 240 - 25 * k, k === 9 ? { primaryAction: 'tab-return', actions: ['play', 'tab-return'] } : {}));
  for (const [k, dt] of [[1, -150], [2, -120], [3, -90], [4, -60]]) eps.push(ipad(10000 + k, dt, k === 4 ? { actions: ['drag', 'surface-turn'], skips: 48 } : {}));
  return { note, win, eps };
}

test('Play left running is no hand: the view his hand was on leads, and gives the nearest and the worst (Fri 11 Dec 16:40)', () => {
  const { note, win, eps } = fri1640();
  const words = (text) => ({ named: devicesNamed(text), actions: actionsNamed(text), views: viewsNamed(text) });
  // with no words at all (--at): a hand before Play watched, though Play ran nearer the note and sent five times as many
  const plain = summarize(eps, win);
  assert.deepEqual(plain.groups.map((g) => [g.device.slice(0, 5), g.chart, g.hand, g.attended]), [['iPad ', 'uhp', true, true], ['Pixel', 'disc', false, true]]);
  assert.deepEqual([plain.nearest.id, plain.worst.view, plain.worst.id], [10004, 0, 10004]);
  // with his words: `3333` and the half-plane are said, which put the iPad's view first by them as well
  const s = summarize(eps, win, words(STRIP));
  assert.deepEqual(s.groups.map((g) => [g.device.slice(0, 5), g.viewScore]), [['iPad ', 6], ['Pixel', 4]]);
  assert.deepEqual([s.nearest.id, s.worst.view, s.worst.id], [10004, 0, 10004]);
  assert.deepEqual(s.viewsSaid, { sigs: ['3333'], prints: [], charts: [{ ids: ['uhp'], shown: ['uhp'] }] });
  const md = formatNote(note, s, { win, width: 0 });
  assert.match(md, /\n- his words name `3333` and the chart uhp: the views that show them come first\n- iPad · Chrome 159 · GPU, /);
  assert.match(md, /\n- nearest to the note: episode 10004 on iPad · Chrome 159 · GPU, ended 16:39:00/);
  const lines = md.split('\n');
  assert.ok(lines.findIndex((l) => l.includes('its worst episode')) < lines.findIndex((l) => l.startsWith(`- ${PIXEL9}`)), 'the worst is under the iPad');
  // (with no stamp, its actions say it: Play, which the page names alike whether pressed or left running, and nothing else)
  assert.match(md, new RegExp(`\\n- ${PIXEL9}, build \`7b25d33\`, on Spacesheep: \`3333\` · jets · disc.*; 20 episodes, 240 skips, 20 pops; play, tab-return \\(Play, no other sign of a hand\\)\\n`));
  assert.deepEqual([groupJson(plain.groups[1]).handBy, groupJson(plain.groups[0]).handBy], [{}, { action: 4 }]);
  // Play is a hand's where his words name it: then the phone leads by its nearness, and its worst is Play's
  const play = summarize(eps, win, words('Feedback for Orbiflow. When I press play on 3333 it skips'));
  assert.deepEqual(play.groups.map((g) => [g.device.slice(0, 5), g.hand]), [['Pixel', true], ['iPad ', true]]);
  assert.deepEqual([play.nearest.id, play.worst.view, play.worst.matched], [20008, 0, true]);
  // with the stamp: the phone opened with play=1 saw no input this session, or none for 25 minutes; Play watched, no hand
  const nullTx = { sinceInputMs: null, sinceActivityMs: 1500, visible: true, refused: 0, dropped: 0, failed: 0, shed: 0, circuitOpenMs: 0 };
  for (const phoneTx of [nullTx, { ...nullTx, sinceInputMs: 25 * 60e3 }]) {
    const stamped = fri1640({ phoneTx, ipadTx: { ...nullTx, sinceInputMs: 300 } });
    const t = summarize(stamped.eps, stamped.win, words(STRIP));
    assert.deepEqual(presence(stamped.eps[0]), { attended: true, hand: false, by: 'play', sinceInputMs: phoneTx.sinceInputMs });
    assert.deepEqual([t.groups[0].device.slice(0, 5), t.nearest.id, t.worst.view, t.worst.id], ['iPad ', 10004, 0, 10004]);
    assert.match(formatNote(stamped.note, t, { win: stamped.win, width: 0 }), phoneTx.sinceInputMs === null ? /; play, tab-return \(Play, no input this session\)\n/ : /; play, tab-return \(Play, no input for 25 min\)\n/);
    assert.equal(groupJson(t.groups[1]).hand, false);
  }
});

test('the device his words name gives the worst episode, though no hand was on it', () => {
  // The reviewer's case of Sat 12 Dec 2026: his words name the iPad, which he watched without a touch (the jets move by
  // themselves), while the phone was dragged; the worst line had gone under the phone's view.
  const words = 'Feedback for Orbiflow. On my iPad the jets on 632 keep skipping';
  const note = { y: 2026, mo: 12, d: 13, h: 10, mi: 0, s: null, text: words, clipped: false };
  const win = windowOf(note);
  const tx = (sinceInputMs) => ({ sinceInputMs, sinceActivityMs: 900, visible: true, refused: 0, dropped: 0, failed: 0, shed: 0, circuitOpenMs: 0 });
  const e = (id, dt, o) => ({ ...rich(id, 0), ts: win.mid + dt * 1e3, episodeStartTs: win.mid + (dt - 8) * 1e3, durationMs: 8000, ...o });
  const ipad = (id, dt, skips) => e(id, dt, { sig: '632', primaryAction: 'ambient', actions: [], frames: 900, skips, tx: tx(null) });
  const phone = (id, dt) => e(id, dt, { deviceLabel: 'Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series', sig: '4*2', print: 'chain', primaryAction: 'drag', actions: ['drag'], frames: 700, skips: 7, tx: tx(400) });
  const eps = [ipad(1, -100, 40), ipad(2, -40, 55), ipad(3, 10, 30), phone(11, -200), phone(12, -150)];
  const s = summarize(eps, win, { named: devicesNamed(words), actions: actionsNamed(words), views: viewsNamed(words) });
  assert.deepEqual(s.groups.map((g) => [g.device.slice(0, 5), g.named, g.viewScore, g.hand]), [['iPad ', true, 5, false], ['Pixel', false, 0, true]]);
  assert.deepEqual([s.nearest.id, s.worst.view, s.worst.id], [3, 0, 2]);
  const md = formatNote(note, s, { win, width: 0 });
  assert.match(md, /\n- his words name the iPad: its views come first\n- his words name `632` and the print jets: the views that show them come first, after the device he named\n/);
  const lines = md.split('\n');
  const view = lines.findIndex((l) => l.startsWith('- iPad'));
  const worst = lines.findIndex((l) => l.includes('its worst episode'));
  assert.ok(worst > view && !lines.slice(view + 1, worst).some((l) => l.startsWith('- ')), md);
  assert.match(lines[worst], /its worst episode: 2, ambient, 61\.1 skips per 1000 frames/);
  // a print he names that no view of these minutes shows is said to be missing
  const scrolls = summarize(eps, win, { views: viewsNamed('Feedback for Orbiflow. The Scrolls skip on 632') });
  assert.match(formatNote(note, scrolls, { win, width: 0 }), /\n- his words name `632`: the views that show it come first; they also name the print scrolls, which no view of these minutes shows\n/);
  assert.match(formatNote(note, summarize(eps, win, { views: viewsNamed('the clocks skip') }), { win, width: 0 }), /\n- his words name the print clocks, which no view of these minutes shows\n/);
});

test('two devices of one name are two: their views and the nearest say which, and their ids are never written', () => {
  // The collector names a device by its kind ("iPad · Chrome 159 · GPU"), which a stranger's iPad shares with his: the
  // views and the nearest go by the device's id, which is never written out, and say which of the devices of that name
  // each is, numbered by where its first view stands.
  const win = windowOf(NOTE);
  const one = ['dev', 'one'].join('_'), other = ['dev', 'two'].join('_');
  const eps = [rich(1, 5, { deviceId: one }), rich(2, -60, { deviceId: one, sig: '238' }), rich(3, -30, { deviceId: other, primaryAction: 'drag' })];
  const s = summarize(eps, win);
  assert.equal(s.devices, 2);
  assert.deepEqual(s.groups.map((g) => [g.sig, g.deviceOrdinal, g.devicesOfLabel, g.episodes]), [['*22∞', 1, 2, 1], ['*22∞', 2, 2, 1], ['238', 1, 2, 1]]);
  assert.deepEqual(s.nearestDevice, { ordinal: 1, of: 2, his: false });
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /\n- iPad · Chrome 159 · GPU \(1 of 2 devices of that name\), build `0fd3d57`, on Spacesheep: `\*22∞`/);
  assert.match(md, /\n- iPad · Chrome 159 · GPU \(2 of 2 devices of that name\), build `0fd3d57`, on Spacesheep: `\*22∞`.*; drag\n/);
  assert.match(md, /\n- nearest to the note: episode 1 on iPad · Chrome 159 · GPU \(1 of 2 devices of that name\), ended 15:36:05/);
  assert.match(md, /\n {2}- his words name no device, and 2 devices reported in these minutes: this is the episode of iPad · Chrome 159 · GPU \(1 of 2 devices of that name\)\n/);
  const json = JSON.stringify([s.groups.map(groupJson), slimEpisode(s.nearest), s.worst, s.nearestDevice]);
  for (const secret of [one, other, ...SECRETS]) { assert.ok(!md.includes(secret), secret); assert.ok(!json.includes(secret), secret); }
  // the ids of his devices (the page's OWNER_DEVICE_IDS, which the command passes) mark his where another reported too;
  // they rank nothing, and are never written
  const his = summarize(eps, win, { owners: [one] });
  assert.deepEqual([his.marksHis, his.groups.map((g) => g.his), his.nearestDevice], [true, [true, false, true], { ordinal: 1, of: 2, his: true }]);
  assert.deepEqual(his.groups.map((g) => g.sig), s.groups.map((g) => g.sig));
  const hmd = formatNote(NOTE, his, { win, width: 0 });
  assert.match(hmd, /\n- iPad · Chrome 159 · GPU \(his; 1 of 2 devices of that name\), build/);
  assert.match(hmd, /\n- iPad · Chrome 159 · GPU \(2 of 2 devices of that name\), build/);
  assert.match(hmd, /\n- nearest to the note: episode 1 on iPad · Chrome 159 · GPU \(his; 1 of 2 devices of that name\), ended/);
  for (const secret of [one, other]) assert.ok(!hmd.includes(secret), secret);
  // (every device his, or none: nothing to tell apart, nothing said)
  assert.equal(summarize(eps, win, { owners: new Set([one, other]) }).marksHis, false);
  assert.doesNotMatch(formatNote(NOTE, summarize(eps, win, { owners: [] }), { win, width: 0 }), /\(his/);
  // one device, one name: no word of it; and rows with no id (jerk-daily's store) are one device to a name
  assert.doesNotMatch(formatNote(NOTE, summarize([rich(1, 5), rich(2, -60, { sig: '238' })], win), { win, width: 0 }), /devices of that name/);
  const noIds = summarize([rich(1, 5, { deviceId: undefined }), rich(2, -60, { deviceId: undefined, sig: '238' })], win);
  assert.deepEqual([noIds.devices, noIds.groups.map((g) => g.devicesOfLabel)], [1, [1, 1]]);
});

// A small repository whose commits are made at given times: [{ name, file, at (ms), branch?, from?, stamp? }]. A commit
// with `stamp` writes its file as tools/build.mjs writes docs/index.html, carrying the build of the commit it names
// (`window.__ORBIFLOW_BUILD__`); its subject names no build, as some real ones do not. Its git, as the command runs
// it: the output, or null where git refused.
// git's own variables are left out of what the fixture's git is given: with GIT_DIR set (in a hook, or by a run that
// set it to read old commits from a copy), `git -C <repo> init` and the commits below go to that repository instead.
// On Sun 13 Dec 2026 a run with GIT_DIR set to the audit's worktree wrote this file's fixtures into ~/git/orbiflow:
// core.bare set for every worktree, fixture commits on main and on the worktree's branch, its index replaced.
const withoutGit = (e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith('GIT_')));
function makeRepo(dir, commits) {
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo, { recursive: true });
  const env = { ...withoutGit(process.env), GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.invalid' };
  const run = (args, extra = {}) => { const r = spawnSync('git', ['-C', repo, '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', env: { ...env, ...extra } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  run(['init', '-q', '-b', 'main']);
  const shas = {};
  for (const c of commits) {
    if (Object.keys(shas).length) run(['checkout', '-q', ...(c.branch ? ['-B', c.branch, shas[c.from]] : ['main'])]);
    const f = path.join(repo, c.file);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (c.stamp) {
      const id = JSON.stringify(shas[c.stamp].slice(0, 7));
      fs.writeFileSync(f, `<!doctype html><title>${c.name}</title><script>if(typeof window!=="undefined"){window.__ORBIFLOW_BUILD__=${id};}else{globalThis.__ORBIFLOW_BUILD__=${id};}</script>\n`);
    } else fs.appendFileSync(f, `${c.name}\n`);
    run(['add', '-A']);
    const date = new Date(c.at).toISOString();
    run(['commit', '-q', '--no-verify', '-m', c.name], { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
    shas[c.name] = run(['rev-parse', 'HEAD']);
  }
  run(['checkout', '-q', 'main']);
  const git = (args) => { const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: withoutGit(process.env) }); return r.status === 0 ? r.stdout : null; };
  return { repo, shas, git };
}

// (only a ref there tells of a leak: git guesses that a repository whose path ends in "/.git" is not bare, so an init
//  through this GIT_DIR would write the core.bare=false that `git init` wrote already, and its config says nothing)
test('the fixture\'s git is its own: with GIT_DIR naming another repository, nothing is written there', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-telemetry-gitdir-'));
  const before = process.env.GIT_DIR;
  try {
    const clean = withoutGit(process.env);
    const other = path.join(dir, 'other');
    assert.equal(spawnSync('git', ['init', '-q', other], { env: clean }).status, 0);
    process.env.GIT_DIR = path.join(other, '.git');
    try {
      const { git } = makeRepo(dir, [
        { name: 'one', file: 'src/a.js', at: Date.UTC(2026, 11, 13, 9) },
        { name: 'stamp one', file: 'docs/index.html', at: Date.UTC(2026, 11, 13, 9, 5), stamp: 'one' },
      ]);
      assert.equal(git(['log', '--format=%s']), 'stamp one\none\n', 'the fixture holds its commits');
    } finally {
      if (before === undefined) delete process.env.GIT_DIR; else process.env.GIT_DIR = before;
    }
    const refs = spawnSync('git', ['-C', other, 'for-each-ref'], { encoding: 'utf8', env: clean }).stdout;
    assert.equal(refs, '', 'no commit went to the repository GIT_DIR named');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('how stale a build was when he spoke: against the build that was live then, from the history of the repository', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-telemetry-stale-'));
  try {
    const T0 = Date.UTC(2026, 11, 12, 10, 0, 0), H = 3600e3;
    // Three builds go live: A, then B (built at fix 2), then C (built at fix 3); each stamp is a commit of docs/ made
    // after the build's own commit, as tools/build.mjs and the release make it. Fix 4 is never built.
    const { shas, git } = makeRepo(dir, [
      { name: 'build A', file: 'src/a.js', at: T0 },
      { name: 'stamp A', file: 'docs/index.html', at: T0 + 0.05 * H, stamp: 'build A' },
      { name: 'fix 1', file: 'src/b.js', at: T0 + H },
      { name: 'fix 2', file: 'src/c.js', at: T0 + 1.5 * H },
      { name: 'stamp B', file: 'docs/index.html', at: T0 + 2 * H, stamp: 'fix 2' },
      { name: 'a note', file: 'REQUESTS.md', at: T0 + 2.5 * H },
      { name: 'fix 3', file: 'src/d.js', at: T0 + 3 * H },
      { name: 'stamp C', file: 'docs/index.html', at: T0 + 3.1 * H, stamp: 'fix 3' },
      { name: 'fix 4', file: 'src/e.js', at: T0 + 3.5 * H },
      { name: 'a build from a branch', file: 'src/z.js', at: T0 + H, branch: 'side', from: 'build A' },
    ]);
    const id = (name) => shas[name].slice(0, 7);
    const said = new Map();                                                    // (one run's cache, as the command keeps it)
    const phrase = (name, hours, more = {}) => stalePhrase(staleness(id(name), T0 + hours * H, git, { cache: said }), { at: T0 + hours * H, ...more });
    // the live build, just stamped; and the same build while main's fixes 1 and 2 had landed and were not yet built,
    // which is no staleness (the reviewer's case: 18d7f19 at 17:20 on Sat 12 Dec 2026, live since 13:05, read "stale")
    assert.equal(phrase('build A', 0.5), 'the live build at the note\'s time');
    const waiting = staleness(id('build A'), T0 + 1.7 * H, git);
    assert.deepEqual([waiting.relation, waiting.live, waiting.liveMs, waiting.unbuiltSrc, waiting.head], ['live', id('build A'), T0 + 0.05 * H, 2, id('fix 2')]);
    assert.equal(stalePhrase(waiting), `the live build at the note's time; main then had 2 commits in src/ not yet built (main at ${id('fix 2')})`);
    // once B is live, A is stale: one build and two commits in src/ behind it, replaced when B's stamp landed
    const one = staleness(id('build A'), T0 + 2.6 * H, git);
    assert.deepEqual(one, {
      known: true, onMain: true, head: id('a note'), live: id('fix 2'), liveMs: T0 + 2 * H, relation: 'older', deployed: true,
      buildsBehind: 1, buildsApprox: false, srcBehind: 2, replacedMs: T0 + 2 * H, unbuiltSrc: 0,
    });
    assert.equal(stalePhrase(one, { at: T0 + 2.6 * H }), `stale: the live build when he spoke was ${id('fix 2')}, 1 build and 2 commits in src/ newer; this one had been replaced 36 min before the note`);
    // two builds behind once C is live, still replaced when B landed; main's fix 4, not yet built, said apart
    assert.equal(phrase('build A', 3.6), `stale: the live build when he spoke was ${id('fix 3')}, 2 builds and 3 commits in src/ newer; this one had been replaced 1.6 hours before the note; main then had 1 commit in src/ not yet built (main at ${id('fix 4')})`);
    // a commit of main that was never built and served: older than the live build, and never live itself
    assert.equal(phrase('fix 1', 2.6), `stale: never a live build; the live build when he spoke was ${id('fix 2')}, 1 build and 1 commit in src/ newer`);
    assert.equal(phrase('fix 2', 2.6), 'the live build at the note\'s time');
    // newer than the live build: a preview, or a build whose stamp landed after the note; and a branch's build
    assert.equal(phrase('fix 4', 3.6), `newer than the live build when he spoke (${id('fix 3')}): not yet in main's docs/, so a preview or a build stamped after the note`);
    assert.equal(phrase('a build from a branch', 3.6), `not on main at the note's time (the live build was ${id('fix 3')})`);
    // its own stamp still tells its age
    assert.equal(stalePhrase(one, { at: T0 + 2.6 * H, buildTs: new Date(T0 + 0.5 * H).toISOString() }), `${stalePhrase(one, { at: T0 + 2.6 * H })}; built 2.1 hours before the note`);
    // the full id, or one with a page's suffix, is the same commit
    assert.equal(staleness(`${shas['build A']}@x`, T0 + 2.6 * H, git).buildsBehind, 1);
    // before the first stamp nothing was live: nothing is said; nor before main began
    const early = staleness(id('build A'), T0 + 0.01 * H, git);
    assert.deepEqual([early.onMain, early.live, early.relation, stalePhrase(early)], [true, null, null, '']);
    assert.equal(stalePhrase(staleness(id('build A'), T0 - H, git)), '');
    // an id this repository does not have, or that is no commit name
    assert.deepEqual(staleness('deadbee', T0, git), { known: false });
    assert.equal(stalePhrase({ known: false }), '');
    assert.equal(staleness('b0rbi01', T0, git), null);
    assert.equal(staleness('dev', T0, git), null);
    assert.equal(stalePhrase(null, { at: T0 + 26 * H, buildTs: new Date(T0).toISOString() }), 'built 26 hours before the note');
    assert.equal(stalePhrase(null, { at: T0, buildTs: 'not a time' }), '');
    // the build a commit of docs/ carries is read from the file, once a run with a cache
    assert.equal(stampOf(shas['stamp B'], git), id('fix 2'));
    assert.equal(stampOf(shas['fix 1'], git), id('build A'));                // (the file as it stood at that commit)
    assert.equal(stampOf(shas['build A'], git), null);                        // (no docs/ yet)
    const cache = new Map();
    let greps = 0;
    const counted = (args) => { if (args[0] === 'grep') greps += 1; return git(args); };
    staleness(id('build A'), T0 + 3.6 * H, counted, { cache });
    const first = greps;
    staleness(id('fix 1'), T0 + 3.6 * H, counted, { cache });
    assert.ok(first >= 3, String(first));
    assert.equal(greps, first);                                               // (every commit of docs/ it needed was read already)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the words for each way a build can stand against the live one', () => {
  const base = { known: true, onMain: true, head: '1234567', live: 'abcdef0', liveMs: null, deployed: true, buildsApprox: false, replacedMs: null, unbuiltSrc: 0 };
  assert.equal(stalePhrase({ ...base, relation: 'older', buildsBehind: 1, srcBehind: 0 }), 'stale: the live build when he spoke was abcdef0, 1 build newer, with no commit in src/ between them');
  assert.equal(stalePhrase({ ...base, relation: 'older', buildsBehind: 75, buildsApprox: true, srcBehind: 400, unbuiltSrc: 3 }), 'stale: the live build when he spoke was abcdef0, about 75 builds and 400 commits in src/ newer; main then had 3 commits in src/ not yet built (main at 1234567)');
  assert.equal(stalePhrase({ ...base, relation: 'apart' }), 'neither the live build when he spoke (abcdef0) nor one before it: a branch\'s build');
  assert.equal(stalePhrase({ ...base, relation: 'unknown' }), 'the live build when he spoke was abcdef0, a commit this clone does not have');
  assert.equal(stalePhrase({ ...base, onMain: false, live: null }), 'not on main at the note\'s time (main was at 1234567)');
  // the word "stale" is kept for a build older than the live one
  for (const relation of ['live', 'newer', 'apart', 'unknown']) assert.doesNotMatch(stalePhrase({ ...base, relation, unbuiltSrc: 5 }), /stale/, relation);
});

test('views and the nearest as JSON: no infinity, and nothing of the visitor', () => {
  const win = windowOf(NOTE);
  const s = summarize([rich(1, 5, { frames: 0, tierMin: undefined, tierMax: undefined })], win);
  const g = groupJson(s.groups[0]);
  for (const [k, v] of Object.entries(g)) assert.ok(v !== Infinity && v !== -Infinity, k);
  assert.equal(g.fpsMin, null);
  const slim = slimEpisode(rich(2, 5, { anomalies: [{ kind: 'severe-ghosting' }, { kind: 'severe-ghosting' }], urlHash: 'k=1&rate=4', playing: true }));
  assert.deepEqual([slim.per1000, slim.playRate, slim.anomalies, slim.grade, slim.attended, slim.automated], [3.3, 4, { 'severe-ghosting': 2 }, 'sharp', true, false]);
  assert.deepEqual([slim.ghostFrames, slim.buildTs], [null, null]);
  const tagged = slimEpisode(rich(2, 5, { ghostFrames: 7, buildTs: '2026-12-12T15:00:00.000Z' }));
  assert.deepEqual([tagged.ghostFrames, tagged.buildTs], [7, '2026-12-12T15:00:00.000Z']);
  for (const secret of SECRETS) assert.ok(!JSON.stringify([g, slim]).includes(secret), secret);
});

test('the transport\'s counts under a view: this tab so far, from the compact row; said above 0 only, and null where not sent', () => {
  const win = windowOf(NOTE);
  // (the compact row's stamp as the collector gives it: the input times, visibility, and the five counters; each counts
  //  the tab's session so far, so the view takes the most any episode carried)
  const tx = (o) => ({ sinceInputMs: 800, sinceActivityMs: 500, visible: true, refused: 0, dropped: 0, failed: 0, shed: 0, circuitOpenMs: 0, ...o });
  const eps = [rich(1, -100, { tx: tx({ refused: 1 }) }), rich(2, -40, { tx: tx({ refused: 3, failed: 2, circuitOpenMs: 95000 }) })];
  const s = summarize(eps, win);
  assert.deepEqual(s.groups[0].tx, { refused: 3, dropped: 0, failed: 2, shed: 0, circuitOpenMs: 95000 });
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /\n {2}- the transport, this tab so far: 3 refused, 2 failed, sends held 2 min\n/);
  // (and the nearest's own counts, from its row, the same way)
  assert.match(md.split('- nearest')[1], /\n {2}- the transport, this tab so far: 3 refused, 2 failed, sends held 2 min\n/);
  // every counter 0: no line, though the counters are known (0 in the JSON)
  const calm = summarize([rich(3, 5, { tx: tx() })], win);
  assert.doesNotMatch(formatNote(NOTE, calm, { win, width: 0 }), /the transport/);
  assert.deepEqual(groupJson(calm.groups[0]).tx, { refused: 0, dropped: 0, failed: 0, shed: 0, circuitOpenMs: 0 });
  // a counter the row does not carry is null, not 0; a row with no counter at all gives a view tx of null
  const part = summarize([rich(4, 5, { tx: { sinceInputMs: 800, refused: 2 } })], win);
  assert.deepEqual(groupJson(part.groups[0]).tx, { refused: 2, dropped: null, failed: null, shed: null, circuitOpenMs: null });
  assert.equal(groupJson(summarize([rich(5, 5, { tx: { sinceInputMs: 800, visible: true } })], win).groups[0]).tx, null);
  assert.equal(groupJson(summarize([rich(6, 5)], win).groups[0]).tx, null);
  assert.deepEqual(slimEpisode(rich(7, 5, { tx: { refused: 2, dropped: 'x' } })).tx, { refused: 2, dropped: null, failed: null, shed: null, circuitOpenMs: null });
  assert.equal(slimEpisode(rich(7, 5)).tx, null);
});

test('the gestures his words name, and the worst episode of a view, taken from them first', () => {
  const kinds = (t) => actionsNamed(t).map((a) => `${a.kind}:${a.word}`);
  assert.deepEqual(kinds("I'm seeing a lot of skips when I'm scrolling, through the six three two jets"), ['scroll:scrolling']);
  assert.deepEqual(kinds('when I swipe and then pinch to zoom'), ['scroll:swipe', 'zoom:pinch']);
  assert.deepEqual(kinds('[When I press play|When I press pay] it stops'), ['play:play']);
  assert.deepEqual(kinds('the display is blurry, and I replayed it'), []);       // (no gesture inside another word)
  assert.deepEqual(kinds('the jets are flickering'), []);                        // (a fault he sees, not a gesture)
  assert.deepEqual(kinds('when I flick it, it stops dead'), ['scroll:flick']);
  // (on the surface view a finger's drag is a surface-drag, and turning the eye a surface-turn: a scroll too)
  assert.deepEqual(actionsNamed('dragging the disc').map((a) => a.actions), [['drag', 'coast', 'wheel', 'surface-drag', 'surface-turn']]);
  assert.deepEqual(actionsNamed('zooming in').map((a) => a.actions), [['zoom-pinch', 'zoom']]);
  // turning the globe, and a slider's scrub, have words of their own
  assert.deepEqual(kinds('when I spin the globe it skips'), ['turn:spin']);
  assert.deepEqual(kinds('rotating the sphere is jerky'), ['turn:rotating']);
  assert.deepEqual(actionsNamed('rotating the sphere').map((a) => a.actions), [['surface-turn', 'surface-drag', 'turn']]);
  assert.deepEqual(kinds('the slider is jerky when I scrub it'), ['slide:slider']);
  assert.deepEqual(kinds('when I turn on the marks'), []);                       // ("turn" alone he says of Play and the marks)
  // Scrolls, the print, is no gesture: his note of Fri 11 Dec 18:29 (REQUESTS.md) spoke of the print and its animations,
  // and read as "scroll" it sent the worst episode to drags he had not spoken of
  assert.deepEqual(kinds("Okay, feedback to OrbiFlow. Yeah, the scrolls animation is really nice, but it should, uh, it should be less clunky. I'm seeing a lot of skips during animations."), []);
  for (const t of ['Feedback for Orbiflow, the Scrolls skip', 'under scrolls it skips', 'in the scrolls view it jerks', 'scrolls pattern is blurry', 'with scrolls on 4*2 it is slow']) assert.deepEqual(kinds(t), [], t);
  // and the verb is still his hand's
  assert.deepEqual(kinds("Feedback to Orbiflow. I'm scrolling on 33333 and it's actually quite slow right now. It's jerky."), ['scroll:scrolling']);
  assert.deepEqual(kinds('it scrolls slowly on the iPad'), ['scroll:scrolls']);
  assert.deepEqual(kinds('Scrolls fine, but the zoom skips'), ['scroll:scrolls', 'zoom:zoom']);   // (the first word of a note is no name)
  const e = (id, frames, skips, primaryAction = 'drag', extra = {}) => ({ id, ts: id, frames, skips, primaryAction, ...extra });
  // the highest skips per 1000 among those that drew 300 frames or more; a short one's rate does not count
  assert.equal(WORST_MIN_FRAMES, 300);
  assert.deepEqual(worstOf([e(1, 1000, 10), e(2, 299, 50), e(3, 600, 9)]), { e: e(3, 600, 9), rate: 15, matched: null, near: null });
  assert.equal(worstOf([e(1, 299, 50)]), null);
  assert.equal(worstOf([]), null);
  // the gesture he named first: a pinch with more skips is passed over for the worst scroll; a coast or a wheel, or a
  // drag among the episode's actions, is a scroll too
  const scroll = actionsNamed('when I scroll');
  const eps = [e(1, 500, 40, 'zoom-pinch'), e(2, 1200, 30, 'coast'), e(3, 900, 9, 'catalog', { actions: ['catalog', 'drag'] }), e(4, 800, 4, 'wheel')];
  assert.deepEqual([worstOf(eps, scroll).e.id, worstOf(eps, scroll).matched], [2, true]);
  assert.deepEqual([worstOf(eps).e.id, worstOf(eps).matched], [1, null]);
  // none of the view's episodes is the gesture he named: the worst of all, said to be no such episode
  assert.deepEqual([worstOf([e(1, 500, 40, 'zoom-pinch')], scroll).e.id, worstOf([e(1, 500, 40, 'zoom-pinch')], scroll).matched], [1, false]);
  // Play is named by its action or by Play running in the episode; ties go to more frames, then to the later
  assert.equal(worstOf([e(1, 600, 6, 'ambient', { playing: true }), e(2, 600, 12, 'drag')], actionsNamed('when I press play')).e.id, 1);
  assert.equal(worstOf([e(1, 600, 6), e(2, 1200, 12), e(3, 1200, 12)]).e.id, 3);
  // a globe turned by his finger (surface-turn, surface-drag) is what "scroll" and "spin" name; a slider's scrub, "slider"
  const globe = [e(1, 900, 45, 'surface-turn', { actions: ['surface-turn', 'surface-drag'] }), e(2, 600, 30, 'play', { playing: true })];
  assert.deepEqual([worstOf(globe, actionsNamed('when I scroll the globe on 432 it skips')).e.id, worstOf(globe, actionsNamed('when I spin it')).matched], [1, true]);
  assert.deepEqual([worstOf([e(1, 900, 9, 'slide'), e(2, 900, 30, 'drag')], actionsNamed('the slider skips')).e.id], [1]);
  // the Scrolls note: the print's own animations are its worst, not the one drag in the view
  const scrolls = [e(1, 900, 60, 'play', { playing: true }), e(2, 700, 35, 'zip'), e(3, 600, 6, 'drag'), e(4, 800, 30, 'unfold')];
  assert.deepEqual([worstOf(scrolls, actionsNamed('the scrolls animation is really nice, but I see skips')).e.id], [1]);
  // near the note first: from three minutes before it to a minute after, the episodes that overlap it are taken before
  // a worse one of ten minutes before; with none there, the worst of all, said not to be near
  const T = 1e9, near = { from: T - 180e3, to: T + 60e3 };
  const at = (id, endSec, frames, skips, extra = {}) => ({ id, ts: T + endSec * 1e3, episodeStartTs: T + (endSec - 20) * 1e3, frames, skips, primaryAction: 'drag', ...extra });
  const runs = [at(1, -600, 900, 90), at(2, -100, 900, 30), at(3, 75, 900, 40), at(4, 300, 900, 50)];
  assert.deepEqual([worstOf(runs, [], { near }).e.id, worstOf(runs, [], { near }).near], [3, true]);   // (3 began 55 s after: it overlaps)
  assert.deepEqual([worstOf([runs[0], runs[3]], [], { near }).e.id, worstOf([runs[0], runs[3]], [], { near }).near], [1, false]);
  assert.equal(worstOf(runs).e.id, 1);                                          // (with no span given, time does not count)
  // the gesture he named comes before the time: a near pinch is passed over for the drag of ten minutes before
  const pinchNear = [at(1, -600, 900, 9), at(2, 0, 900, 90, { primaryAction: 'zoom-pinch' })];
  assert.deepEqual([worstOf(pinchNear, actionsNamed('when I drag'), { near }).e.id, worstOf(pinchNear, actionsNamed('when I drag'), { near }).near], [1, false]);
});

test('the view his words name: its signature, chart and print, as he says them', () => {
  const v = (text, view) => viewsNamed(text).said(view);
  // the trial note of Fri 11 Dec 10:23: the signature in words, the print by its name
  const trial = viewsNamed("I'm seeing a lot of skips when I'm scrolling, through the six three two jets");
  assert.deepEqual([trial.prints, trial.charts], [['jets'], []]);
  assert.deepEqual(trial.said({ sig: '632', print: 'jets', chart: 'plane' }), { sig: true, print: true, chart: false });
  assert.equal(trial.score({ sig: '632', print: 'jets', chart: 'plane' }), 5);
  // a signature is a run of symbols: neither a part of the run nor a longer one
  for (const sig of ['63', '32', '6322', '*632']) assert.equal(trial.said({ sig }).sig, false, sig);
  // the note of Fri 16:40: digits and the half-plane, which put the iPad's `3333` · uhp before the Pixel's `3333` · disc
  const strip = viewsNamed("Feedback for OrbiFlow. I'm looking at 3333, the upper half plane. right now there is a black strip at the bottom.");
  assert.deepEqual(strip.charts, ['uhp']);
  assert.ok(strip.score({ sig: '3333', print: 'jets', chart: 'uhp' }) > strip.score({ sig: '3333', print: 'jets', chart: 'disc' }));
  assert.equal(strip.said({ sig: '333' }).sig, false);
  assert.equal(v('three three three three on the iPad', { sig: '3333' }).sig, true);
  assert.equal(v('three three three three on the iPad', { sig: '333' }).sig, false);
  // a mirror is "star", a cusp "infinity", a cross-cap "cross"; symbols as typed are read too
  assert.equal(v('star six four two in the Poincaré disc', { sig: '*642', chart: 'disc' }).sig, true);
  assert.deepEqual(v('star six four two in the Poincaré disc', { sig: '*642', chart: 'disc' }), { sig: true, print: false, chart: true });
  assert.equal(v('on two two infinity it skips', { sig: '22∞' }).sig, true);
  assert.equal(v('the scrolls on 4*2 are blurry', { sig: '4*2', print: 'scrolls' }).sig, true);
  assert.equal(v('the scrolls on 4*2 are blurry', { sig: '4*2', print: 'scrolls' }).print, true);
  assert.equal(v('on star two two infinity', { sig: '22∞' }).sig, false);      // (that is *22∞)
  // a symbol's word only as a word: "eight" in "height" is none, so 632 is said after it
  assert.equal(v('the height 632 view skips', { sig: '632' }).sig, true);
  assert.equal(v('eight 632 skips', { sig: '632' }).sig, false);
  // a signature with a symbol not read here (a handle) is never said
  assert.equal(v('o o skips', { sig: 'oo' }).sig, false);
  // the prints by the menu's names and the recogniser's spellings; a word that is also a verb only as the print
  assert.deepEqual(viewsNamed('the commas overlap').printGroups, [['drops', 'commas']]);
  assert.equal(v('the commas overlap', { print: 'drops' }).print, true);
  assert.deepEqual(viewsNamed('the chain mail jumps on the Voronoi').prints, ['chain']);
  assert.deepEqual(viewsNamed('the ripples are slow').prints, ['waves', 'ripples']);
  assert.deepEqual(viewsNamed('the page drops frames and rings a bell').prints, []);
  assert.deepEqual(viewsNamed('it scrolls slowly').prints, []);
  assert.deepEqual(viewsNamed('the Scrolls look great').prints, ['scrolls']);
  // the charts: the half-plane, Klein, the globe by "sphere", the disc by Poincaré as heard ("point array")
  assert.deepEqual(viewsNamed('on the sphere it skips').charts, ['globe']);
  assert.deepEqual(viewsNamed('in the point array view').charts, ['disc']);
  assert.deepEqual(viewsNamed('in the Poincaré view it skips').charts, ['disc']);
  assert.deepEqual(viewsNamed('Klein is blurry').charts, ['klein']);
  assert.deepEqual(viewsNamed('[the upper half plane|the upper half blade] is cut').charts, ['uhp']);
  assert.deepEqual([viewsNamed('').prints, viewsNamed('').charts, viewsNamed('').score({ sig: '632', print: 'jets', chart: 'disc' })], [[], [], 0]);
});

test('the worst episode of the first view a hand was on is named under it, with its replay: the nearest can be a calm one', () => {
  // His note of Fri 11 Dec 2026, 10:23, on the iPad: "I'm seeing a lot of skips when I'm scrolling, through the six three
  // two jets". The nearest episode was a pinch with 2 skips in 501 frames, while the view had counted 136.
  const note = { ...NOTE, text: "Requests for Orbiflow. I'm seeing a lot of skips when I'm scrolling, through the six three two jets" };
  const win = windowOf(note);
  const eps = [
    rich(10378, 25, { sig: '632', primaryAction: 'zoom-pinch', actions: ['zoom-pinch'], skips: 2, frames: 501 }),
    rich(10372, -150, { sig: '632', primaryAction: 'drag', actions: ['drag'], skips: 31, frames: 1410, fps: 42.7, intervalP95Ms: 30.56 }),
    rich(10374, -90, { sig: '632', primaryAction: 'zoom-pinch', actions: ['zoom-pinch'], skips: 40, frames: 640 }),
    rich(10370, -200, { sig: '632', primaryAction: 'coast', actions: ['coast'], skips: 50, frames: 250 }),     // (too short to be named)
    // a phone left open nearer the note, skipping more: not a view his hand was on
    rich(20001, 20, { deviceLabel: 'Pixel 9 Pro XL · Chrome 158 · Mali-G715', sig: '3333', primaryAction: 'ambient', actions: [], skips: 90, frames: 1200 }),
  ];
  const s = summarize(eps, win, { named: devicesNamed(note.text), actions: actionsNamed(note.text) });
  assert.equal(s.nearest.id, 10378);
  assert.deepEqual([s.worst.view, s.worst.id, s.worst.per1000, s.worst.matched, s.worst.fps, s.worst.intervalP95Ms], [0, 10372, 22, true, 42.7, 30.56]);
  const md = formatNote(note, s, { win, width: 0 });
  const lines = md.split('\n');
  const view = lines.findIndex((l) => l.startsWith('- iPad'));
  const worst = lines.findIndex((l) => l.includes('its worst episode'));
  assert.ok(worst > view && !lines.slice(view + 1, worst).some((l) => l.startsWith('- ')), 'under the view his hand was on');
  // (when it ran, from its start to its end; it was the view's slowest too, so no slowest is added)
  assert.equal(lines[worst], '  - its worst episode of what his words name ("scrolling": drag, coast, wheel, surface-drag, surface-turn): 10372, drag, 22 skips per 1000 frames (31 skips in 1410), fps 42.7, p95 30.56 ms, 15:33:20 to 15:33:30. Replay: `node tools/repro-episode.mjs 10372`.');
  assert.deepEqual([s.worst.near, s.worst.afterNote, s.worst.slowest], [true, false, null]);
  assert.match(md, /- nearest to the note: episode 10378 on iPad/);       // (the nearest stays as it is)
  // with no words (--at), the worst of all its episodes: the pinch; and the view's slowest, the drag at 42.7 fps, beside it
  const plain = summarize(eps, win);
  assert.deepEqual([plain.worst.id, plain.worst.matched, plain.worst.slowest.id], [10374, null, 10372]);
  assert.match(formatNote({ ...note, text: '' }, plain, { win, width: 0 }), /\n {2}- its worst episode: 10374, zoom-pinch, 62\.5 skips per 1000 frames \(40 skips in 640\), fps 59\.8, p95 17\.1 ms, 15:34:20 to 15:34:30\. Replay: `node tools\/repro-episode\.mjs 10374`\. Its slowest: 10372, drag, fps 42\.7, p95 30\.56 ms, 22 skips per 1000 frames, 15:33:20 to 15:33:30 \(`node tools\/repro-episode\.mjs 10372`\)\.\n/);
  // his words name a gesture none of its long episodes shows: the worst of all, and said so
  const zoomOnly = summarize(eps.filter((x) => x.primaryAction !== 'drag' && x.primaryAction !== 'coast'), win, { actions: actionsNamed('when I scroll') });
  assert.match(formatNote(note, zoomOnly, { win, width: 0 }), /its worst episode: 10374, zoom-pinch, .*\(none of its episodes of 300 frames or more shows drag, coast, wheel, surface-drag, surface-turn, which his words name\)\. Replay/);
  // no episode of the view drew 300 frames: no worst, no line
  const short = summarize([rich(1, 5, { frames: 200, skips: 9 })], win);
  assert.equal(short.worst, null);
  assert.doesNotMatch(formatNote(NOTE, short, { win, width: 0 }), /worst/);
  // his words name the phone, whose view leads though nobody's hand was on it: its worst is named under it, his words
  // first (the reviewer's case of Sat 12 Dec 2026: the line had gone under another device's view)
  const phone = summarize(eps, win, { named: devicesNamed('on my phone the jets skip when I scroll'), actions: actionsNamed('when I scroll') });
  assert.equal(phone.groups[0].device.slice(0, 5), 'Pixel');
  assert.deepEqual([phone.worst.view, phone.worst.id, phone.worst.matched], [0, 20001, false]);
  // and the view his words name that drew no long episode: no worst, rather than another device's in its place
  const phoneShort = summarize(eps.map((x) => (x.id === 20001 ? { ...x, frames: 200 } : x)), win, { named: devicesNamed('on my phone the jets skip when I scroll'), actions: actionsNamed('when I scroll') });
  assert.equal(phoneShort.worst, null);
  // when it ran against the note: begun after it, or outside the three minutes before it to the minute after
  const when = (endSec) => formatNote({ ...note, text: '' }, summarize([rich(1, endSec, { frames: 900, skips: 9, episodeStartTs: at + (endSec - 20) * 1e3 })], win), { win, width: 0 });
  assert.match(when(80), /15:37:00 to 15:37:20, begun after the note\. Replay/);
  assert.match(when(150), /15:38:10 to 15:38:30, begun more than a minute after the note\. Replay/);
  assert.match(when(-200), /15:32:20 to 15:32:40, ended more than 3 min before the note\. Replay/);
  assert.match(when(-170), /15:32:50 to 15:33:10\. Replay/);
  // as JSON, with the words it was taken by
  assert.deepEqual(s.worst.wanted, [{ kind: 'scroll', word: 'scrolling', actions: ['drag', 'coast', 'wheel', 'surface-drag', 'surface-turn'] }]);
  assert.ok(!('runs' in groupJson(s.groups[0])), 'the view\'s episodes are not repeated in its JSON');
});

// ---------- the command, against a collector of the test's own

const API_EPISODES = /^\/api\/episodes\?/;
const API_ONE = /^\/api\/episodes\/(\d+)$/;

// (the list as the collector answers it: `ts >= bucketFrom` and `ts < bucketTo`, newest first, a page of `limit` (500
//  at most) from `offset`, and `total` the count of the stretch: stats-episodes.js parseQueryFilters, worker.js)
function stubCollector(state) {
  const server = http.createServer((req, res) => {
    state.seen.push(req.url);
    const u = new URL(req.url, 'http://stub');
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (u.pathname === '/api/episodes') {
      const q = (k, d) => (u.searchParams.has(k) ? Number(u.searchParams.get(k)) : d);
      const from = q('bucketFrom', -Infinity), to = q('bucketTo', Infinity), limit = Math.min(500, q('limit', 100)), offset = q('offset', 0);
      const device = u.searchParams.get('device');
      const range = state.eps.filter((e) => e.ts >= from && e.ts < to && (!device || e.deviceId === device)).sort((a, b) => (b.ts - a.ts) || (b.id - a.id));
      return send(200, { total: state.noTotal ? undefined : range.length, limit, offset, episodes: range.slice(offset, offset + limit) });
    }
    const m = API_ONE.exec(u.pathname);
    if (m && state.fullStatus !== 200) return send(state.fullStatus, { ok: false });
    if (m) return send(200, state.full(Number(m[1])));
    return send(404, { ok: false });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function runCommand(args, input = '') {
  return new Promise((resolve) => {
    const child = execFile(process.execPath, [path.join(root, 'tools', 'notes-telemetry.mjs'), ...args], { encoding: 'utf8', timeout: 60000 },
      (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr }));
    child.stdin.end(input);
  });
}

test('the command: one compact list for the window, one full record for the nearest, the build\'s staleness, nothing of the visitor', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-telemetry-cli-'));
  const noteAt = zonedToUtcMs(2026, 12, 12, 8, 30);
  const H = 3600e3;
  const { repo, shas } = makeRepo(dir, [
    { name: 'the build', file: 'src/a.js', at: noteAt - 6 * H },
    { name: 'stamp the build', file: 'docs/index.html', at: noteAt - 5.9 * H, stamp: 'the build' },
    { name: 'a fix', file: 'src/b.js', at: noteAt - 2 * H },
    { name: 'stamp the fix', file: 'docs/index.html', at: noteAt - 1.5 * H, stamp: 'a fix' },
    { name: 'a note', file: 'REQUESTS.md', at: noteAt - H },
    { name: 'after he spoke', file: 'src/c.js', at: noteAt + H },
    { name: 'stamp after he spoke', file: 'docs/index.html', at: noteAt + 1.1 * H, stamp: 'after he spoke' },
  ]);
  const build = shas['the build'].slice(0, 7);
  const secretEp = (id, endSec, extra) => ({ ...rich(id, 0, extra), ts: noteAt + endSec * 1e3, episodeStartTs: noteAt + (endSec - 12) * 1e3, buildId: build, page: 'orbiflow', host: 'github-pages', buildTs: new Date(noteAt - 5.5 * H).toISOString() });
  const state = {
    seen: [], fullStatus: 200,
    eps: [
      secretEp(13068, 5, { frames: 842, skips: 17, fps: 52.3, intervalP95Ms: 19.64, markFace: '52 fps · 60 Hz · 17 skips · 0 pops · sharp', primaryAction: 'drag', actions: ['drag', 'dead-click', 'noop-click'], anomalies: [{ kind: 'noop-click', control: 'unfold-key', severity: 'low' }] }),
      // (the view's worst episode, not the nearest: named with its replay, and its record never asked for; the collector
      //  had thinned two of its device's episodes before it kept this one, and the row says so)
      secretEp(13066, -100, { frames: 700, skips: 30, fps: 58.4, primaryAction: 'drag', actions: ['drag'], thinnedBefore: 2 }),
      secretEp(13070, 50, { deviceLabel: 'macOS · Chrome 159 · M5 Max', tx: { auto: true }, primaryAction: 'load' }),
    ],
    full: (id) => ({ id, clientIp: '203.0.113.7', clientLocation: 'Somewhere', deviceId: 'dev_secret', sessionId: 'ses_secret', device: { ip: '203.0.113.7', location: 'Somewhere' }, diagnostics: { jsErrors: 1, jsErrorMsgs: ['RangeError: too deep @page.js:9'] }, trace: [{ op: 'dead-click', label: 'Unfold', t: 4100 }] }),
  };
  const server = await stubCollector(state);
  const api = `http://127.0.0.1:${server.address().port}`;
  try {
    const r = await runCommand(['--at', '2026-12-12 08:30', '--api', api, '--repo', repo]);
    assert.equal(r.code, 0, r.stderr);
    // what it asked: the nine minutes once, compact, whatever their age; and the nearest episode's record once
    assert.equal(state.seen.filter((u) => API_EPISODES.test(u)).length, 1, state.seen.join('\n'));
    assert.match(state.seen.find((u) => API_EPISODES.test(u)), /window=all&bucketFrom=\d+&bucketTo=\d+&compact=1&limit=500$/);
    assert.deepEqual(state.seen.filter((u) => API_ONE.test(u)), ['/api/episodes/13068']);
    const flat = r.stdout.replace(/\n {2,4}(?![- ])/g, ' ');
    // (what the collector thinned is said from the rows it kept, of the device and never of a view: no question of its
    //  own, the two above are all)
    assert.match(flat, /\(3 episodes; 1 automated, left out of his views; they say the collector thinned 2 others before them\):/);
    assert.match(flat, /`\*22∞` · jets · plane.*; 2 episodes, 47 skips, /);
    assert.match(flat, /\n- thinned by the collector: 2 episodes of iPad · Chrome 159 · GPU, as its 2 here say\. /);
    // (the fix went live at 07:00, an hour and a half before the note: the build he ran was one build behind it; the
    //  build stamped after he spoke is not counted)
    assert.match(flat, new RegExp(`build \`${build}\` \\(Orbiflow; stale: the live build when he spoke was ${shas['a fix'].slice(0, 7)}, 1 build and 1 commit in src/ newer; this one had been replaced 1\\.5 hours before the note; built 5\\.5 hours before the note\\), on GitHub Pages`));
    assert.match(flat, /\n {2}- the meter: 30\.5 skips per 1000 frames, counted by handover; fps 52\.3 to 58\.4; 60 Hz; p95 up to 19\.64 ms\n/);
    assert.match(flat, /\n {2}- its worst episode: 13066, drag, 42\.9 skips per 1000 frames \(30 skips in 700\), fps 58\.4, p95 17\.1 ms, 08:28:08 to 08:28:20\. Replay: `node tools\/repro-episode\.mjs 13066`\. Its slowest: 13068, drag, fps 52\.3, p95 19\.64 ms, 20\.2 skips per 1000 frames, 08:29:53 to 08:30:05 \(`node tools\/repro-episode\.mjs 13068`\)\.\n/);
    assert.doesNotMatch(flat, /the collector held/);                          // (the list was read whole)
    assert.match(flat, /\n- nearest to the note: episode 13068 on iPad · Chrome 159 · GPU, ended 08:30:05/);
    assert.match(flat, /\n {2}- presses that did nothing: dead "Unfold" \(4\.1 s in\); 1 script error, the first: "RangeError: too deep @page\.js:9"\n/);
    assert.match(flat, /\n- 1 automated episode left out of his views .*macOS · Chrome 159 · M5 Max \(1\)\n/);
    for (const secret of SECRETS) assert.ok(!r.stdout.includes(secret), secret);

    // as JSON: the same, and still nothing of the visitor
    state.seen.length = 0;
    const j = await runCommand(['--at', '2026-12-12 08:30', '--api', api, '--repo', repo, '--json']);
    assert.equal(j.code, 0, j.stderr);
    const [entry] = JSON.parse(j.stdout);
    assert.deepEqual([entry.nearest.id, entry.nearest.fps, entry.nearest.per1000, entry.automated.count, entry.detail.presses[0].label], [13068, 52.3, 20.2, 1, 'Unfold']);
    assert.deepEqual([entry.worst.id, entry.worst.per1000, entry.worst.matched, entry.worst.view], [13066, 42.9, null, 0]);
    assert.deepEqual([entry.thinned, entry.thinnedDevices, 'thinned' in entry.groups[0], entry.nearest.thinnedBefore],
      [2, [{ device: 'iPad · Chrome 159 · GPU', ordinal: 1, of: 1, his: false, automated: false, thinned: 2, episodes: 2 }], false, 0]);
    assert.equal(entry.groups[0].tx, null);                                    // (no stamp in these rows: null, not 0)
    assert.match(entry.groups[0].build, /^Orbiflow; stale: the live build when he spoke was [0-9a-f]{7}, 1 build/);
    for (const secret of SECRETS) assert.ok(!j.stdout.includes(secret), secret);

    // --no-detail asks for no record; a record refused is said in the entry, and the run still succeeds
    state.seen.length = 0;
    const brief = await runCommand(['--at', '2026-12-12 08:30', '--api', api, '--repo', repo, '--no-detail']);
    assert.equal(brief.code, 0, brief.stderr);
    assert.equal(state.seen.filter((u) => API_ONE.test(u)).length, 0);
    assert.match(brief.stdout, /a dead press, its label in the full record; a no-op press on unfold-key/);
    assert.match(brief.stdout.replace(/\n {2,4}(?![- ])/g, ' '), /no-op presses: unfold-key \(episode 13068\)/);
    state.fullStatus = 500;
    const refused = await runCommand(['--at', '2026-12-12 08:30', '--api', api, '--repo', repo]);
    assert.equal(refused.code, 0, refused.stderr);
    assert.match(refused.stdout, /\(its full record could not be read: the collector answered 500\)/);
    state.fullStatus = 200;

    // two notes a minute apart, with one episode nearest to both: one list, one record
    state.seen.length = 0;
    const two = '{"ts": "2026-12-12T08:30:10", "text": "Requests for Orbiflow. On my iPad it skips when I scroll"}\n{"ts": "2026-12-12T08:31:00", "text": "Requests for Orbiflow. Still skipping on my iPad"}\n';
    const both = await runCommand(['--api', api, '--repo', repo], two);
    assert.equal(both.code, 0, both.stderr);
    assert.match(both.stderr, /2 clips, 2 open as a note for this page/);
    assert.equal(state.seen.filter((u) => API_EPISODES.test(u)).length, 1, state.seen.join('\n'));
    assert.deepEqual(state.seen.filter((u) => API_ONE.test(u)), ['/api/episodes/13068']);
    assert.equal((both.stdout.match(/presses that did nothing: dead "Unfold"/g) || []).length, 2);
    assert.equal((both.stdout.match(/his words name the iPad: its views come first/g) || []).length, 2);
    // (the note that names a gesture takes the view's worst from it; the other, from all of the view's episodes)
    const bothFlat = both.stdout.replace(/\n {2,4}(?![- ])/g, ' ');
    assert.match(bothFlat, /\n {2}- its worst episode of what his words name \("scroll": drag, coast, wheel, surface-drag, surface-turn\): 13066, drag, 42\.9 skips per 1000 frames/);
    assert.match(bothFlat, /\n {2}- its worst episode: 13066, drag, 42\.9 skips per 1000 frames/);

    // his words with a moment (--text): they weigh as a piped note's do, and are quoted; without --at, a wrong call
    state.seen.length = 0;
    const said = await runCommand(['--at', '2026-12-12 08:30', '--text', 'On my iPad it skips when I scroll', '--api', api, '--repo', repo, '--no-detail']);
    assert.equal(said.code, 0, said.stderr);
    assert.match(said.stdout, /^## Sat 12 Dec 2026, 08:30, spoken\n\n> On my iPad it skips when I scroll\n/);
    assert.match(said.stdout, /\n- his words name the iPad: its views come first\n/);
    assert.match(said.stdout.replace(/\n {2,4}(?![- ])/g, ' '), /\n {2}- its worst episode of what his words name \("scroll": /);
    assert.equal((await runCommand(['--text', 'it skips', '--api', api])).code, 2);
    assert.equal(state.seen.length, 1, 'a wrong call asks nothing');
  } finally {
    server.closeAllConnections?.();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the command reads a crowded stretch a page at a time from its end, never past an offset, and says what it could not read', async () => {
  // A few dozen visitors at once: 2,600 episodes in the nine minutes of a note. The list is read 500 a page from its end,
  // each page ending where the last one ended (an offset made the store read again every row before it), four pages at
  // most; what was not read is the earliest minutes, which are asked for again for each of his own devices alone, and
  // the entry says from when it has every device's and what it lacks.
  const { OWNER_DEVICE_IDS } = await import('../src/skip-log-format.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-telemetry-pages-'));
  const noteAt = zonedToUtcMs(2026, 12, 12, 9, 0);
  const from = noteAt - 240e3;
  const crowd = [];
  for (let k = 0; k < 2600; k++) {
    const ts = from + 1000 + k * 200;
    crowd.push({ ...rich(30000 + k, 0), ts, episodeStartTs: ts - 5000, deviceLabel: `Phone ${k % 40} · Chrome 158`, deviceId: `visitor_${k % 40}` });
  }
  // (his laptop in the first two minutes, which the four pages do not reach)
  const laptop = OWNER_DEVICE_IDS[1];
  const hisEps = [0, 1, 2, 3, 4, 5].map((j) => ({ ...rich(39000 + j, 0), ts: from + 5000 + j * 20e3, episodeStartTs: from + j * 20e3, deviceLabel: 'MacBook Pro · Chrome 159 · M5 Max', deviceId: laptop }));
  const state = { seen: [], fullStatus: 200, eps: [...crowd, ...hisEps], full: (id) => ({ id }) };
  const server = await stubCollector(state);
  const api = `http://127.0.0.1:${server.address().port}`;
  const lists = () => state.seen.filter((u) => API_EPISODES.test(u)).map((u) => new URL(u, 'http://stub').searchParams);
  const args = ['--at', '2026-12-12 09:00', '--api', api, '--repo', dir, '--no-detail'];
  try {
    const r = await runCommand(args);
    assert.equal(r.code, 0, r.stderr);
    const flat = r.stdout.replace(/\n {2,4}(?![- ])/g, ' ');
    const asked = lists();
    const pages = asked.filter((q) => !q.has('device')), byDevice = asked.filter((q) => q.has('device'));
    assert.deepEqual([pages.length, byDevice.length], [4, OWNER_DEVICE_IDS.length], state.seen.join('\n'));
    assert.ok(asked.every((q) => !q.has('offset') && q.get('limit') === '500' && q.get('window') === 'all'));
    // (each page ends a millisecond after the oldest episode of the one before, which is asked for again and kept once)
    const oldestOf = (q) => Math.min(...state.eps.filter((e) => e.ts >= Number(q.get('bucketFrom')) && e.ts < Number(q.get('bucketTo'))).sort((a, b) => b.ts - a.ts).slice(0, 500).map((e) => e.ts));
    for (let i = 1; i < pages.length; i++) assert.equal(Number(pages[i].get('bucketTo')), oldestOf(pages[i - 1]) + 1);
    const earliest = crowd[2600 - 500 - 3 * 499].ts;                         // (500 + 3 x 499 read, the newest first)
    // (then the minutes before that, once for each of his devices)
    assert.deepEqual(byDevice.map((q) => q.get('device')).sort(), [...OWNER_DEVICE_IDS].sort());
    assert.ok(byDevice.every((q) => Number(q.get('bucketFrom')) === from && Number(q.get('bucketTo')) === earliest + 1));
    const p = zonedParts(earliest);
    const hms = [p.h, p.mi, p.s].map((n) => String(n).padStart(2, '0')).join(':');
    assert.match(flat, new RegExp(`\\n- the collector held 2606 episodes from 08:56 to 09:05 and 1997 were read, the latest: before ${hms} only his own devices' are below \\(6 episodes, asked for by device; a browser of his that the page does not know as his is not among them\\) \\(ask again with a smaller --pad\\)\\n`));
    assert.match(r.stdout, /\(2003 episodes\):/);
    // (the record the entry keeps is the command's first page)
    assert.match(flat, /\n- the record: `http:\/\/127\.0\.0\.1:\d+\/api\/episodes\?window=all&bucketFrom=\d+&bucketTo=\d+&compact=1&limit=500`\n/);
    for (const id of ['visitor_0', 'visitor_39', laptop]) assert.ok(!r.stdout.includes(id), 'no device id');
    // as JSON: the stretch, what it held, what was read, from when, and his episodes of the minutes before
    const json = (await runCommand([...args, '--json'])).stdout;
    const [entry] = JSON.parse(json);
    assert.deepEqual(entry.list, { from, to: noteAt + 300e3, total: 2606, read: 1997, cut: true, earliest, his: 6,
      after: { to: noteAt + 300e3 + LONGEST_EPISODE_MS, total: 0, read: 0, cut: false, earliest: null, his: null } });
    assert.deepEqual([entry.listCut, entry.afterCut], [true, false]);
    assert.deepEqual(entry.groups.filter((g) => g.his).map((g) => [g.device, g.episodes]), [['MacBook Pro · Chrome 159 · M5 Max', 6]]);
    assert.ok(!json.includes(laptop), 'no device id');
    // a collector that gives no count: more than was read, said so
    state.noTotal = true;
    assert.match((await runCommand(args)).stdout.replace(/\n {2,4}(?![- ])/g, ' '), /\n- the collector held more than the 1997 episodes read from 08:56 to 09:05, the latest: before \d\d:\d\d:\d\d only his own devices' are below \(6 episodes/);
    state.noTotal = false;
    // a stretch that two pages hold: read whole, nothing said
    state.eps = crowd.slice(0, 700);
    state.seen.length = 0;
    const whole = await runCommand(args);
    assert.equal(whole.code, 0, whole.stderr);
    assert.equal(lists().length, 2);
    assert.match(whole.stdout, /\(700 episodes\):/);
    assert.doesNotMatch(whole.stdout, /the collector held/);
    // his iPad, by the page's own list of his devices, and a stranger's iPad of the same name: his is marked, by the
    // command with no word from the caller, and no id is written
    const mine = OWNER_DEVICE_IDS[0];
    state.eps = [{ ...rich(40001, 0), ts: noteAt + 5e3, episodeStartTs: noteAt - 5e3, deviceId: mine, primaryAction: 'drag' },
      { ...rich(40002, 0), ts: noteAt - 30e3, episodeStartTs: noteAt - 40e3, deviceId: 'visitor_x', primaryAction: 'drag', sig: '238' }];
    const two = await runCommand(args);
    assert.equal(two.code, 0, two.stderr);
    const twoFlat = two.stdout.replace(/\n {2,4}(?![- ])/g, ' ');
    assert.match(twoFlat, /\n- iPad · Chrome 159 · GPU \(his; 1 of 2 devices of that name\), build `0fd3d57`/);
    assert.match(twoFlat, /\n- iPad · Chrome 159 · GPU \(2 of 2 devices of that name\), build `0fd3d57`.*`238`/);
    assert.match(twoFlat, /\n- nearest to the note: episode 40001 on iPad · Chrome 159 · GPU \(his; 1 of 2 devices of that name\)/);
    const twoJson = (await runCommand([...args, '--json'])).stdout;
    assert.deepEqual(JSON.parse(twoJson)[0].groups.map((g) => g.his), [true, false]);
    for (const out of [two.stdout, twoJson]) { assert.ok(!out.includes(mine), 'his device id is never written'); assert.ok(!out.includes('visitor_x')); }
  } finally {
    server.closeAllConnections?.();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the command asks for the 200 s after the window too: an episode begun in it and ended after it is in the block, from the one request', async () => {
  // Round 3's check of the audit: an episode begun 6.6 s before a window's end and ended 5.5 s after it was in no
  // entry. The collector bounds an episode by its end (`ts < bucketTo`), while an entry takes the episodes that
  // overlap its minutes (summarize), so the stretch asked for runs LONGEST_EPISODE_MS past the window, in the same one
  // request.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-telemetry-tail-'));
  const noteAt = zonedToUtcMs(2026, 12, 12, 10, 0);
  const end = noteAt + 300e3;                                  // (the window's end: the note's minute and four minutes more)
  const across = (id, fromSec, toSec, extra) => ({ ...rich(id, 0, extra), ts: end + toSec * 1e3, episodeStartTs: end + fromSec * 1e3, durationMs: (toSec - fromSec) * 1e3 });
  const state = {
    seen: [], fullStatus: 200, full: (id) => ({ id }),
    eps: [
      across(52001, -60, -40, { sig: '442', primaryAction: 'drag', actions: ['drag'] }),                     // in the window
      across(52002, -6.6, 5.5, { sig: '632', primaryAction: 'ambient', actions: [] }),                       // round 3's case
      across(52003, -10, 170, { sig: '3333', primaryAction: 'play', actions: ['play'], playing: true }),     // three smooth minutes
      across(52004, 20, 40, { sig: '238', primaryAction: 'drag', actions: ['drag'] }),                       // begun after it
      // (one that ran longer than any episode the page closes on its timer, and ended past the 200 s: never asked for)
      across(52005, -30, 230, { sig: '24∞', primaryAction: 'ambient', actions: [] }),
    ],
  };
  const server = await stubCollector(state);
  const api = `http://127.0.0.1:${server.address().port}`;
  try {
    const args = ['--at', '2026-12-12 10:00', '--api', api, '--repo', dir, '--no-detail'];
    const r = await runCommand(args);
    assert.equal(r.code, 0, r.stderr);
    const lists = state.seen.filter((u) => API_EPISODES.test(u));
    assert.equal(lists.length, 1, state.seen.join('\n'));
    const q = new URL(lists[0], 'http://stub').searchParams;
    assert.deepEqual([Number(q.get('bucketFrom')), Number(q.get('bucketTo'))], [noteAt - 240e3, end + LONGEST_EPISODE_MS]);
    const flat = r.stdout.replace(/\n {2,4}(?![- ])/g, ' ');
    assert.match(flat, /\(3 episodes\):/);
    for (const sig of ['632', '3333', '442']) assert.match(flat, new RegExp(`\\n- iPad · Chrome 159 · GPU.*\`${sig}\``), sig);
    for (const sig of ['238', '24∞']) assert.doesNotMatch(flat, new RegExp(`\`${sig}\``), sig);
    // (the record the entry keeps is the request made, the minutes after the window with it)
    assert.ok(flat.includes(`\n- the record: \`${api}${lists[0]}\`\n`), flat);
    assert.doesNotMatch(flat, /the collector held/);
    // as JSON: the stretch is the window's, and what it held is counted by the episodes' ends (one ended in it); the
    // three that ended in the minutes after it are counted apart, all of them read
    const [entry] = JSON.parse((await runCommand([...args, '--json'])).stdout);
    assert.deepEqual([entry.episodes, entry.list], [3, { from: noteAt - 240e3, to: end, total: 1, read: 1, cut: false, earliest: end - 40e3, his: null,
      after: { to: end + LONGEST_EPISODE_MS, total: 3, read: 3, cut: false, earliest: end + 5.5e3, his: null } }]);
    assert.equal(entry.afterCut, false);
    assert.equal(entry.query, `${api}${lists[0]}`);
  } finally {
    server.closeAllConnections?.();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the command reads a crowd in the minutes after the window on its first page alone, so the window keeps its four, and says what of those minutes it read', async () => {
  // The minutes after the window (LONGEST_EPISODE_MS) are read first, from the end. When the first page is full and
  // holds any of them it does not count against the four, and no later page asks for them again: the next ends where
  // it ended, or at the window's end where all of it lay in those minutes. So a crowd there takes none of the window's
  // own pages (the review of the audit's fourth round: every page after the first went on through them, and at 10
  // episodes a second 496 of the window were read), and those minutes are read only in part: the entry says so, and
  // his own devices' episodes in the rest are asked for by device. What the stretch held and what of it was read are
  // counted by the episodes' ends, those minutes apart.
  const { OWNER_DEVICE_IDS } = await import('../src/skip-log-format.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-telemetry-tailpages-'));
  const noteAt = zonedToUtcMs(2026, 12, 12, 9, 0);
  const from = noteAt - 240e3, end = noteAt + 300e3;
  const crowd = [];
  for (let k = 0; k < 2600; k++) {
    const ts = from + 1000 + k * 200;
    crowd.push({ ...rich(60000 + k, 0), ts, episodeStartTs: ts - 5000, deviceLabel: `Phone ${k % 40} · Chrome 158`, deviceId: `visitor_${k % 40}` });
  }
  const laptop = OWNER_DEVICE_IDS[1];
  const LAPTOP = 'MacBook Pro · Chrome 159 · M5 Max';
  const hisEps = [0, 1, 2, 3, 4, 5].map((j) => ({ ...rich(69000 + j, 0), ts: from + 5100 + j * 20e3, episodeStartTs: from + 100 + j * 20e3, deviceLabel: LAPTOP, deviceId: laptop }));
  // (n episodes that ended in the 200 s after the window, all but the three that ended first begun after it)
  const after = (n) => Array.from({ length: n }, (_, i) => {
    const ts = end + 6000 + i * Math.floor(190e3 / n);
    return { ...rich(70000 + i, 0), ts, episodeStartTs: i < 3 ? end - 5000 : ts - 5000, deviceLabel: `Phone ${i % 40} · Chrome 158`, deviceId: `visitor_${i % 40}` };
  });
  // (his laptop's drag, begun 20 s before the window's end and ended 10 s after it: among the earliest of those minutes)
  const hisAfter = { ...rich(69100, 0), ts: end + 10e3, episodeStartTs: end - 20e3, deviceLabel: LAPTOP, deviceId: laptop };
  const state = { seen: [], fullStatus: 200, eps: [], full: (id) => ({ id }) };
  const server = await stubCollector(state);
  const api = `http://127.0.0.1:${server.address().port}`;
  const args = ['--at', '2026-12-12 09:00', '--api', api, '--repo', dir, '--no-detail'];
  const run = async (eps) => {
    state.eps = eps;
    state.seen.length = 0;
    const [entry] = JSON.parse((await runCommand([...args, '--json'])).stdout);
    const asked = state.seen.filter((u) => API_EPISODES.test(u)).map((u) => new URL(u, 'http://stub').searchParams);
    return { entry, pages: asked.filter((q) => !q.has('device')), byDevice: asked.filter((q) => q.has('device')) };
  };
  const oldestOf = (q) => Math.min(...state.eps.filter((e) => e.ts >= Number(q.get('bucketFrom')) && e.ts < Number(q.get('bucketTo'))).sort((x, y) => y.ts - x.ts).slice(0, 500).map((e) => e.ts));
  const md = async () => (await runCommand(args)).stdout.replace(/\n {2,4}(?![- ])/g, ' ');
  const hms = (ms) => { const p = zonedParts(ms); return [p.h, p.mi, p.s].map((n) => String(n).padStart(2, '0')).join(':'); };
  try {
    // 300 after the window: the first page holds them and the window's newest 200, and four more pages follow, each
    // ending where the last ended (its oldest asked for again): 200 + 4 x 499 of the window's read, more than the 1997
    // four pages read of it with nothing after it (the test before last). Those minutes were read whole.
    const a = await run([...crowd, ...hisEps, ...after(300)]);
    assert.equal(a.pages.length, 5, state.seen.join('\n'));
    assert.equal(Number(a.pages[0].get('bucketTo')), end + LONGEST_EPISODE_MS);
    for (let i = 1; i < a.pages.length; i++) assert.equal(Number(a.pages[i].get('bucketTo')), oldestOf(a.pages[i - 1]) + 1);
    assert.deepEqual([a.entry.list.total, a.entry.list.read, a.entry.list.cut, a.entry.list.to], [2606, 2196, true, end]);
    assert.deepEqual([a.entry.list.after, a.entry.afterCut], [{ to: end + LONGEST_EPISODE_MS, total: 300, read: 300, cut: false, earliest: end + 6000, his: null }, false]);
    // (the minutes before what was read, once for each of his devices: all six of his episodes are in the entry)
    assert.equal(a.byDevice.length, OWNER_DEVICE_IDS.length);
    assert.ok(a.byDevice.every((q) => Number(q.get('bucketFrom')) === from && Number(q.get('bucketTo')) === a.entry.list.earliest + 1 && a.entry.list.earliest < end));
    assert.deepEqual(a.entry.groups.filter((g) => g.his).map((g) => [g.device, g.episodes]), [[LAPTOP, 6]]);
    // (the entry's episodes: those read that ended in the window, his found by device, and the three after it that
    //  began in it; the rest of those minutes are not the window's)
    assert.equal(a.entry.episodes, a.entry.list.read + a.entry.list.his + 3);
    const aMd = await md();
    assert.match(aMd, /\n- the collector held 2606 episodes from 08:56 to 09:05 and 2196 were read, the latest: before \d\d:\d\d:\d\d only his own devices' are below/);
    assert.doesNotMatch(aMd, /that ended in the 200 s after/);

    // 700 after the window, his laptop's drag among their earliest: the first page is the latest 500 of them, the next
    // ends at the window's end and gives its count, and three more follow, each ending where the last ended: 500 + 3 x
    // 499 of the window's read, as many as with nothing after it. Of those minutes the latest 500 were read; his devices
    // are asked for in the rest (and in the window's minutes before what was read), so his drag is in the entry, and the
    // strangers' three begun in the window are not, which the entry says.
    const b = await run([...crowd, ...hisEps, ...after(700), hisAfter]);
    assert.equal(b.pages.length, 5, state.seen.join('\n'));
    const bFrom = oldestOf(b.pages[0]);
    assert.ok(bFrom >= end, 'the first page lay wholly in those minutes');
    assert.equal(Number(b.pages[1].get('bucketTo')), end, 'the next ends at the window\'s end');
    for (let i = 2; i < b.pages.length; i++) assert.equal(Number(b.pages[i].get('bucketTo')), oldestOf(b.pages[i - 1]) + 1);
    assert.deepEqual([b.entry.list.total, b.entry.list.read, b.entry.list.cut], [2606, 1997, true]);
    assert.deepEqual([b.entry.list.after, b.entry.afterCut], [{ to: end + LONGEST_EPISODE_MS, total: 701, read: 500, cut: true, earliest: bFrom, his: 1 }, true]);
    assert.equal(b.byDevice.length, OWNER_DEVICE_IDS.length);
    assert.ok(b.byDevice.every((q) => Number(q.get('bucketFrom')) === from && Number(q.get('bucketTo')) === bFrom + 1));
    assert.deepEqual(b.entry.groups.filter((g) => g.his).map((g) => [g.device, g.episodes]), [[LAPTOP, 7]]);
    assert.equal(b.entry.episodes, b.entry.list.read + b.entry.list.his + 1);
    assert.match(await md(), new RegExp(`\\n- the collector held 701 episodes that ended in the 200 s after 09:05, where one begun in these minutes can end, and the latest 500 were read: of those that ended before ${hms(bFrom)} only his own devices' are below \\(1 episode, asked for by device; a browser of his that the page does not know as his is not among them\\)\\n`));

    // the window's minutes on one page, beside the same crowd after them: the window read whole and nothing said of it;
    // his devices asked for from the window's end alone
    const d = await run([...crowd.slice(0, 300), ...hisEps, ...after(700), hisAfter]);
    assert.equal(d.pages.length, 2, state.seen.join('\n'));
    assert.equal(Number(d.pages[1].get('bucketTo')), end);
    const dFrom = oldestOf(d.pages[0]);
    assert.deepEqual(d.entry.list, { from, to: end, total: 306, read: 306, cut: false, earliest: from + 1000, his: null,
      after: { to: end + LONGEST_EPISODE_MS, total: 701, read: 500, cut: true, earliest: dFrom, his: 1 } });
    assert.deepEqual([d.entry.listCut, d.entry.afterCut, d.entry.episodes], [false, true, 307]);
    assert.ok(d.byDevice.length === OWNER_DEVICE_IDS.length && d.byDevice.every((q) => Number(q.get('bucketFrom')) === end && Number(q.get('bucketTo')) === dFrom + 1));

    // none after the window: four pages, as before the minutes after it were asked for
    const c = await run([...crowd, ...hisEps]);
    assert.deepEqual([c.pages.length, c.entry.list.total, c.entry.list.read, c.entry.list.cut], [4, 2606, 1997, true]);
    assert.deepEqual(c.entry.list.after, { to: end + LONGEST_EPISODE_MS, total: 0, read: 0, cut: false, earliest: null, his: null });
  } finally {
    server.closeAllConnections?.();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('LONGEST_EPISODE_MS: the page closes an episode that keeps drawing within it, the minute timer started by the view at the load whatever else the page does (a drag, a skip, Play), or by the first frame after it stopped; one drawn a few frames at a time can run on', async () => {
  // The constant's reason, against the page's own logger (src/skip-log.js, its default timings) on timers of the test's
  // own: the minute timer closes an episode that keeps drawing within 180 s (the constant keeps 20 s more, for its
  // fires coming late), whatever started it: an act, a skip, Play, or since Sun 13 Dec 2026 the view itself, the load's
  // too (the review of the audit's fourth round found a page loaded on a print that moves by itself and left alone
  // drawing one episode until the tab hid), and the first frame drawn after it stopped (the review of the sixth found
  // drawing begun again on a still page, with no act, no view and no return to the tab, drawing one episode until the
  // tab hid). Drawing that comes a few frames at a time can still run on: the timer closes an episode only at 60 frames
  // the meter counts, and the idle flush, which the end of each streak puts 8 s off, only at 10 or an act.
  const { createSkipLogger } = await import('../src/skip-log.js');
  const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
  // (the episodes that drew, as the logger sent them, each with `drewFor`, the time from its first frame to its end.
  //  Each frame is told to the logger as page-fidelity.js recordFrame tells it of each frame (noteFrameCounted): at 60
  //  a second while drawing, one at a time in a trickle, the timers that come due between them in their turn. Each
  //  counts in `frames`, where the page's meter counts none of a streak's first (src/vsync.js frame): a frame of the
  //  trickles here stands for a streak of two there (test/skip-log.test.js holds the two to the same episodes for one
  //  trickle, a frame every 5 s begun again on a still page, through the page's own meter), and one drawn alone there
  //  counts nothing)
  const run = (script, { playing = false } = {}) => {
    let clock = Date.UTC(2026, 11, 13, 9), seq = 0, since = null, drawn = 0, frames = 0, skips = 0, logger = null;
    const timers = new Map(), store = new Map(), sent = [], drawnAt = [];
    const tell = () => { frames += 1; drawnAt.push(clock); logger.noteFrameCounted(); };
    const advance = (ms) => {
      const until = clock + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= until && (!next || t.at < next[1].at)) next = [id, t];
        const frameAt = since === null ? Infinity : since + Math.ceil((drawn + 1) * 50 / 3);
        if (frameAt <= until && (!next || frameAt <= next[1].at)) { clock = frameAt; drawn += 1; tell(); continue; }
        if (!next) break;
        timers.delete(next[0]);
        clock = next[1].at;
        next[1].fn();
      }
      clock = until;
    };
    const draw = (on) => {
      if (on && since === null) { since = clock; drawn = 0; }
      if (!on) since = null;
    };
    globalThis.setTimeout = (fn, ms) => { seq += 1; timers.set(seq, { at: clock + Math.max(0, Number(ms) || 0), fn }); return { id: seq, unref() {}, ref() {} }; };
    globalThis.clearTimeout = (h) => { if (h !== null && h !== undefined) timers.delete(typeof h === 'object' ? h.id : h); };
    try {
      logger = createSkipLogger({
        storage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
        now: () => clock, perfNow: () => clock, search: '?skiplog=http://collector.test/log', hash: '',
        getSync: () => ({ frames, skips, fps: 60, clockHz: 60, by: 'handover', handoverMs: { usual: 0.2, worst: 0.4 }, slowFrames: [], events: [] }),
        getView: () => ({ sig: '532', kind: 'H', print: 'jets', chart: 'disc', zoom: 1, tier: 0, playing, url: '#k=532' }),
        send: (_, body) => { const b = JSON.parse(body); sent.push(...(Array.isArray(b.episodes) ? b.episodes : [b])); },
      });
      script({ logger, draw, advance, skip: () => { skips += 1; logger.onSkipsChanged(); }, tick: tell });
      logger.close();
    } finally {
      globalThis.setTimeout = realSet;
      globalThis.clearTimeout = realClear;
    }
    let before = 0;
    return sent.flatMap((e) => { const from = drawnAt[before]; before += e.frames; return e.frames > 0 ? [{ ...e, drewFor: e.ts - from }] : []; });
  };
  const lengths = (eps) => eps.map((e) => e.durationMs);
  const secs = (ds) => ds.map((d) => Math.round(d / 1e3)).join(', ');
  const TEN_MIN = 600e3;
  // a drag 5 s in, a skip 5 s in, Play at load: in each the view at load has armed the timer (it arms at every view
  // since Sun 13 Dec 2026), and the drag's and the skip's armPeriodic find it pending; then ten minutes of a moving
  // print, no hand, no skip
  const drag = lengths(run(({ logger, draw, advance }) => { logger.onViewChange('init'); draw(true); advance(5e3); logger.recordEvent('drag'); advance(TEN_MIN - 5e3); logger.flush('hidden'); }));
  const skip = lengths(run(({ logger, draw, advance, skip: once }) => { logger.onViewChange('init'); draw(true); advance(5e3); once(); advance(TEN_MIN - 5e3); logger.flush('hidden'); }));
  const play = lengths(run(({ logger, draw, advance }) => { logger.onViewChange('init'); draw(true); advance(TEN_MIN); logger.flush('hidden'); }, { playing: true }));
  for (const [what, ds] of [['a drag', drag], ['a skip', skip], ['Play at load', play]]) {
    assert.ok(ds.length > 3 && Math.max(...ds) <= LONGEST_EPISODE_MS - 20e3, `after ${what}: ${secs(ds)} s`);
  }
  assert.equal(Math.max(...drag), 180e3, `the timer's longest, the constant less its 20 s: ${secs(drag)} s`);
  // none of those: loaded on a moving print and left alone, the view starting the timer as above (with the frames told,
  // the first frame would start it without the view, so no case here pins the view's start: test/skip-log.test.js does,
  // with no frame told; a return to the tab starts it too, which test/skip-log.test.js drives through the page's own
  // visibility handler, absent from this harness)
  const alone = lengths(run(({ logger, draw, advance }) => { logger.onViewChange('init'); draw(true); advance(TEN_MIN); logger.flush('hidden'); }));
  assert.ok(alone.length > 3 && Math.max(...alone) <= LONGEST_EPISODE_MS - 20e3, `left alone: ${secs(alone)} s`);
  // and none of those but the frames: loaded on a still picture, the view's timer stopped at its first minute, then
  // drawing begun again with no act, no view and no return, its first frame starting the timer. The first episode's
  // length counts the stillness since the visit; what each episode drew, from its first frame to its end, stays within
  // the timer's 180 s
  const resumed = run(({ logger, draw, advance }) => { logger.onViewChange('init'); advance(70e3); draw(true); advance(TEN_MIN); logger.flush('hidden'); });
  const drewFor = resumed.map((e) => e.drewFor);
  assert.ok(resumed.length > 3 && Math.max(...drewFor) <= LONGEST_EPISODE_MS - 20e3,
    `begun again on a still page: ${secs(drewFor)} s from the first frame, ${secs(lengths(resumed))} s long`);
  // what still runs past it: a frame at a time after a drag (a streak of two in the page, as above), each frame's
  // streak ending as the page ends it (src/page-meter.js endStreak calls onMotionEnd, which puts the idle flush 8 s
  // off). A frame every 5 s keeps putting the idle flush off, and the timer waits for 60 frames: five minutes and more.
  // A frame every 25 s lets the idle flush look after each, and it sends at 10 frames: more than 200 s. A frame every
  // 12 s: 10 frames within 200 s. (A trickle begun on a still page, a frame every 5 s, its first frame starting the
  // timer: test/skip-log.test.js)
  const trickle = (gapMs, n) => lengths(run(({ logger, advance, tick }) => {
    logger.onViewChange('init'); advance(5e3); logger.recordEvent('drag'); advance(20e3);
    for (let s = 0; s < n; s++) { advance(gapMs); tick(); logger.onMotionEnd(); }
    logger.flush('hidden');
  }));
  const every5 = trickle(5e3, 80), every25 = trickle(25e3, 24), every12 = trickle(12e3, 40);
  for (const [what, ds] of [['a frame every 5 s', every5], ['a frame every 25 s', every25]]) {
    assert.ok(Math.max(...ds) > LONGEST_EPISODE_MS,
      `${what}: ${secs(ds)} s (if this fails, the page bounds such an episode now: say so at LONGEST_EPISODE_MS)`);
  }
  assert.ok(every12.length > 2 && Math.max(...every12) <= LONGEST_EPISODE_MS, `a frame every 12 s, the idle flush sending at 10: ${secs(every12)} s`);
});

// A compact row's tags_json as D1 gives it: the paths of the collector's own json_extract (read from its select, in
// its order), each one's value in the episode's diagnostics, null where it is missing. And `says`, the column beside
// it, `tx_says_input`: the select's own json_type at the stamp's key (its path read from the select too), 1 where the
// stamp has the key sinceInputMs (so that a null there is "no input this session", and a stamp without the key one
// that does not say).
function compactTags(select) {
  const sql = select.slice(0, select.indexOf('AS tags_json'));
  const paths = [...sql.slice(sql.lastIndexOf('json_extract(')).matchAll(/'\$\.([^']+)'/g)].map((m) => m[1].split('.'));
  const key = /json_type\(diagnostics_json, '\$\.([^']+)'\) IS NOT NULL ELSE 0 END AS tx_says_input/.exec(select);
  assert.ok(key, 'the compact list says whether the stamp has the key sinceInputMs, by its place (tx_says_input)');
  const at = key[1].split('.');
  return {
    paths,
    of: (diag) => JSON.stringify(paths.map((p) => p.reduce((o, k) => (o == null ? undefined : o[k]), diag) ?? null)),
    says: (diag) => {
      const parent = at.slice(0, -1).reduce((o, k) => (o == null ? undefined : o[k]), diag);
      return parent !== null && typeof parent === 'object' && Object.hasOwn(parent, at.at(-1)) ? 1 : 0;
    },
  };
}

test('the collector\'s own rows: its compact stamp reads as the page sent it, and its list keeps to the bounds asked, however old', async () => {
  // The rows go through the collector's own code (collector/src: the stamp's sanitizer at ingest, the compact list's
  // reading of it), the paths of its json_extract given as D1 gives them: a JSON array, null for a path that is missing
  // or null. The paths are read from its own select, so the row follows the list when the collector adds to it (it
  // added thinnedBefore on Sat 12 Dec 2026). Its compact row writes sinceInputMs always where a stamp was kept, null
  // where the page saw no input.
  const { COMPACT_EPISODE_SELECT, parseQueryFilters, rowToEpisode } = await import('../collector/src/stats-episodes.js');
  const { sanitizeTransportStamp } = await import('../collector/src/stats-ingest.js');
  const { paths, of: tagsOf, says } = compactTags(COMPACT_EPISODE_SELECT);
  assert.ok(paths.some((p) => p.join('.') === 'tx.sinceInputMs'), 'the compact list reads the stamp\'s sinceInputMs');
  const stamp = (o) => ({ v: 1, sent: 4, refused: 0, failed: 0, dropped: 0, shed: 0, circuitOpenMs: 0, lastStatus: 200, sample: 1, sinceActivityMs: 1500, visible: true, focused: true, online: true, auto: false, ...o });
  const { note, win } = fri1640();
  const t0 = win.at;
  const diagOf = (tx) => (tx ? { tx: sanitizeTransportStamp(tx) } : null);
  const row = (id, endSec, tx, more = {}) => rowToEpisode({
    id, ts: t0 + endSec * 1e3, duration_ms: 5000, episode_start_ts: t0 + (endSec - 5) * 1e3, device_id: 'dev_ipad', device_name: 'iPad · Chrome 159 · GPU',
    build_id: 'bd53fdb', host: 'github-pages', app: 'orbiflow', sig: '3333', print: 'jets', chart: 'uhp', frames: 800, skips: 20, pops: 0, fps: 58, hz: 120,
    draw_hz: 60, pacer_div: 2, by_method: 'handover', interval_p95_ms: 19, primary_action: 'drag', actions_json: '["drag"]', anomalies_json: '[]',
    url_hash: 'k=3333&chart=uhp&print=jets', tags_json: tx ? tagsOf(diagOf(tx)) : null, tx_says_input: says(diagOf(tx)), ...more,
  }, null, { compact: true });
  const phone = (id, endSec, tx) => row(id, endSec, tx, {
    device_id: 'dev_phone', device_name: PIXEL9, host: 'spacesheep', build_id: '7b25d33', chart: 'disc', primary_action: 'play', actions_json: '["play"]',
    playing: 1, frames: 330, skips: 12, url_hash: 'k=3333&print=jets&play=1',
  });
  // the phone opened with play=1, no input this session: the row says so, null kept
  const p0 = phone(1, 40, stamp({ sinceInputMs: null }));
  assert.equal(p0.tx.sinceInputMs, null);
  assert.deepEqual([inputKnown(p0), presence(p0)], [true, { attended: true, hand: false, by: 'play', sinceInputMs: null }]);
  const i0 = row(2, -60, stamp({ sinceInputMs: 300 }));
  assert.deepEqual(presence(i0), { attended: true, hand: true, by: 'input', sinceInputMs: 300 });
  // a row whose episode carried no stamp (every one before the stamp's second form): the action decides, and 'play' is no hand
  const p1 = phone(3, 15, null);
  assert.deepEqual([p1.tx, presence(p1)], [undefined, { attended: true, hand: false, by: 'action', sinceInputMs: null }]);
  // a hidden tab's input, and the transport's counters, as the row gives them
  const hidden = row(4, -90, stamp({ sinceInputMs: 9000, visible: false, dropped: 2, circuitOpenMs: 30000 }));
  assert.deepEqual([presence(hidden).by, groupJson(summarize([hidden], win).groups[0]).tx], ['hidden', { refused: 0, dropped: 2, failed: 0, shed: 0, circuitOpenMs: 30000 }]);
  // the note of Fri 16:40, read from such rows: the iPad's view leads and gives the nearest and the worst
  const eps = [p0, p1, phone(5, 100, stamp({ sinceInputMs: null })), i0, row(6, -120, stamp({ sinceInputMs: 900 }), { skips: 40 })];
  const s = summarize(eps, win, { named: devicesNamed(STRIP), actions: actionsNamed(STRIP), views: viewsNamed(STRIP) });
  assert.deepEqual([s.groups[0].device.slice(0, 5), s.nearest.id, s.worst.view, s.worst.id, s.devices], ['iPad ', 2, 0, 6, 2]);
  const md = formatNote(note, s, { win, width: 0 });
  assert.match(md, /; play \(Play, no input this session\)\n/);
  for (const secret of ['dev_ipad', 'dev_phone']) assert.ok(!md.includes(secret), secret);

  // The list's bounds, read by the collector's own parser: with window=all the nine minutes asked for and the 200 s
  // after them (the collector bounds an episode's end, and one begun in the minutes can end after them: the command
  // test below), a month later as on the day; without it the default week takes the later start, and the stretch is
  // empty (a note more than seven days old read "no episode within 4 minutes of the note" until Sat 12 Dec 2026)
  const old = windowOf({ y: 2026, mo: 11, d: 20, h: 9, mi: 0, s: null });
  const later = old.at + 30 * 86400e3;
  const f = parseQueryFilters(new URL(queryUrl(old, { limit: 500 })).searchParams, { now: later });
  assert.deepEqual([f.window, f.rangeFrom, f.rangeTo, f.limit, f.offset, f.compact], ['all', old.from, old.to + LONGEST_EPISODE_MS, 500, 0, true]);
  assert.equal(LONGEST_EPISODE_MS, 200e3);
  // (a bound that is already an episode's end, as the command's later pages and its questions by device give it)
  assert.equal(parseQueryFilters(new URL(queryUrl(old, { tailMs: 0 })).searchParams, { now: later }).rangeTo, old.to);
  const week = new URL(queryUrl(old));
  week.searchParams.delete('window');
  const g = parseQueryFilters(week.searchParams, { now: later });
  assert.ok(g.rangeFrom >= g.rangeTo, `${g.rangeFrom} < ${g.rangeTo}`);
});

test('the collector never thins an episode the reader calls attended, and the reader calls Play and a hide flush attended wherever the collector keeps them', async () => {
  // The shared contract's F: the collector keeps every attended episode and thins the rest of a busy device
  // (collector/src/ingest-guard.js, isUnattendedEpisode, on the sanitized stamp). The reader's presence() decides
  // which views a hand or an eye was on; were the collector to thin one of those, the reader would lose the view he
  // spoke of. The other way, the reader must not call nobody's what the collector keeps as watched: Play, and the
  // episode a switch to another tab or app hands over (reason hidden), stamped hidden with an input a moment before
  // (round 3 of the audit found the reader calling such a flush nobody's by its 'ambient'; a navigation or a reload
  // hands its episode over on pagehide, still visible in Chrome, and the reader reads it 'input'). With a stamp that
  // has its clock, as the page always sends it, the two say the same, episode for episode; with none, or one without
  // the clock, the reader's rule by the action leaves out more than the collector thins ('load', a tab come back to, a
  // page asleep or woken), never less. Swept: the primary actions of src/skip-log-format.js and the page's own acts
  // that decide something here, the stamp missing, without its clock, with no input, input on both sides of five
  // minutes, a tab visible and hidden, each read back from the full record and from the compact row (with
  // tx_says_input, the column beside the row's tags).
  const { isUnattendedEpisode } = await import('../collector/src/ingest-guard.js');
  const { sanitizeTransportStamp } = await import('../collector/src/stats-ingest.js');
  const { COMPACT_EPISODE_SELECT, rowToEpisode } = await import('../collector/src/stats-episodes.js');
  const { of: tagsOf, says } = compactTags(COMPACT_EPISODE_SELECT);
  const actions = ['drag', 'coast', 'wheel', 'zoom-pinch', 'surface-drag', 'surface-turn', 'slide', 'noop-click', 'dead-click', 'play', 'play-gen', 'play-control',
    'view', 'ambient', 'load', 'tab-return', 'tab-return-reload', 'idle-sleep', 'idle-wake', ''];
  const clocks = [undefined, {}, { sinceInputMs: null }, { sinceInputMs: 0 }, { sinceInputMs: ATTENDED_MS - 1 }, { sinceInputMs: ATTENDED_MS }, { sinceInputMs: 3600e3 }];
  let attendedSeen = 0, thinnable = 0, hideFlushes = 0, plays = 0;
  const leftOut = new Set();
  for (const primaryAction of actions) for (const clock of clocks) for (const visible of [true, false]) {
    const tx = clock === undefined ? null : sanitizeTransportStamp({ v: 1, sent: 1, sinceActivityMs: 100, visible, ...clock });
    const full = { primaryAction, actions: primaryAction ? [primaryAction] : [], ...(tx ? { tx } : {}) };
    const compact = rowToEpisode({
      id: 1, ts: 1, duration_ms: 1000, device_id: 'dev_x', device_name: 'iPad · Chrome 159 · GPU', primary_action: primaryAction,
      actions_json: JSON.stringify(full.actions), anomalies_json: '[]', tags_json: tx ? tagsOf({ tx }) : null, tx_says_input: says(tx ? { tx } : null),
    }, null, { compact: true });
    const thinned = isUnattendedEpisode({ tx, primaryAction });
    if (thinned) thinnable++;
    const what = JSON.stringify({ primaryAction, tx });
    assert.deepEqual(presence(compact), presence(full), `the compact row reads as the full record: ${what}`);
    const pr = presence(full);
    if (pr.attended) {
      attendedSeen++;
      assert.equal(thinned, false, `${what} is attended to the reader (${pr.by}), and the collector thinned it`);
    }
    // (with the clock, the same verdict both ways; Play and the hide flush attended wherever they are kept)
    const clocked = !!tx && Object.prototype.hasOwnProperty.call(tx, 'sinceInputMs');
    if (clocked) assert.equal(pr.attended, !thinned, `${what}: the reader says ${pr.by}, the collector ${thinned ? 'thins' : 'keeps'} it`);
    if (primaryAction === 'play') { plays++; assert.equal(pr.attended, true, `Play: ${what}`); }
    if (clocked && visible === false && tx.sinceInputMs !== null && tx.sinceInputMs < ATTENDED_MS) {
      hideFlushes++;
      assert.deepEqual([pr.attended, pr.hand, pr.by], [true, true, 'hidden'], `a hide flush: ${what}`);
    }
    if (!pr.attended && !thinned) leftOut.add(`${primaryAction || '∅'}${clocked ? '' : tx ? ' (a stamp without its clock)' : ' (no stamp)'}`);
  }
  // (both sides of the line were met; the hide flushes and Play were among them; what the reader leaves out that the
  //  collector keeps is the rule by the action, where no clock says, and nothing else)
  assert.ok(attendedSeen > 120 && thinnable > 100 && hideFlushes === 2 * actions.length && plays === 2 * clocks.length,
    `${attendedSeen} attended, ${thinnable} thinnable, ${hideFlushes} hide flushes, ${plays} Play`);
  for (const k of leftOut) assert.match(k, /^(?:load|tab-return|tab-return-reload|idle-sleep|idle-wake|∅) \((?:no stamp|a stamp without its clock)\)$/, k);
});

test('what the collector thinned is said of the device, from the rows it kept, with no read of its own', async () => {
  // The collector keeps one in four of a busy device's unattended episodes (collector/src/ingest-guard.js, THIN_RULES)
  // and writes on the next one it keeps how many it thinned since the last (`thinnedBefore`, in the compact row and the
  // full record). The count is the device's: the entry says it device by device, on a line of its own, and never on a
  // view's line (the next test is the case that broke that). Here a stranger's phone left open on `3333`, past its
  // sixty episodes an hour in the collector's count, sends nine unattended episodes in the minutes of a note, one a
  // request, through the collector's own thinning, while his iPad, under his hand, is kept whole. The rows are made as
  // the collector makes them: the stamp sanitized, the count written into the diagnostics (withThinnedBefore), then
  // read back by the compact list's own select and as the full record.
  const { createIngestLimiter, isUnattendedEpisode, THIN_RULES } = await import('../collector/src/ingest-guard.js');
  const { sanitizeTransportStamp, withThinnedBefore } = await import('../collector/src/stats-ingest.js');
  const { COMPACT_EPISODE_SELECT, rowToEpisode } = await import('../collector/src/stats-episodes.js');
  const { paths, of: tagsOf, says } = compactTags(COMPACT_EPISODE_SELECT);
  assert.ok(paths.some((p) => p.join('.') === 'thinnedBefore'), 'the compact list reads thinnedBefore');
  const win = windowOf(NOTE);
  const phoneId = ['dev', 'left', 'open'].join('_'), ipadId = ['dev', 'his', 'ipad'].join('_');
  const limiter = createIngestLimiter();
  const t0 = win.from + 10e3;
  limiter.noteEpisodes({ now: t0, deviceId: phoneId, address: '', episodes: THIN_RULES.busyDeviceEpisodesPerHour + 1 });
  const kept = [];
  for (let k = 0; k < 9; k++) {
    const now = t0 + k * 25e3;
    const tx = sanitizeTransportStamp({ v: 1, sent: 70 + k, sinceInputMs: null, sinceActivityMs: 900, visible: true, refused: 0, dropped: 0, failed: 0, shed: 0, circuitOpenMs: 0 });
    const t = limiter.thinUnattended({ now, deviceId: phoneId, address: '', unattended: [isUnattendedEpisode({ tx, primaryAction: 'ambient' })] });
    if (!t.keep[0]) continue;
    limiter.noteEpisodes({ now, deviceId: phoneId, address: '', episodes: 1 });
    kept.push({ id: 500 + k, ts: now, diagnostics_json: withThinnedBefore(JSON.stringify({ tx }), t.before[0]) });
  }
  assert.deepEqual(kept.map((r) => [r.id, JSON.parse(r.diagnostics_json).thinnedBefore ?? 0]), [[500, 0], [504, 3], [508, 3]], 'the first, fifth and ninth kept');
  const phoneRow = (r) => ({
    id: r.id, ts: r.ts, duration_ms: 20000, episode_start_ts: r.ts - 20000, device_id: phoneId, device_name: PIXEL9, host: 'spacesheep', app: 'orbiflow',
    build_id: '7b25d33', sig: '3333', print: 'jets', chart: 'disc', frames: 1200, skips: 30, pops: 0, fps: 59, hz: 120, draw_hz: 60, by_method: 'handover',
    primary_action: 'ambient', actions_json: '[]', anomalies_json: '[]', url_hash: 'k=3333&print=jets', diagnostics_json: r.diagnostics_json,
  });
  const compactOf = (row) => {
    const diag = JSON.parse(row.diagnostics_json);
    return rowToEpisode({ ...row, diagnostics_json: undefined, tags_json: tagsOf(diag), tx_says_input: says(diag) }, null, { compact: true });
  };
  const ipad = (id, endSec) => rich(id, endSec, { deviceId: ipadId, primaryAction: 'drag', actions: ['drag'], tx: { sinceInputMs: 800, sinceActivityMs: 300, visible: true } });
  for (const form of ['compact', 'full']) {
    const phone = kept.map((r) => (form === 'compact' ? compactOf(phoneRow(r)) : rowToEpisode(phoneRow(r), null, { compact: false })));
    assert.deepEqual(phone.map((e) => [e.thinnedBefore ?? 0, presence(e).by]), [[0, 'no-input'], [3, 'no-input'], [3, 'no-input']], form);
    const s = summarize([...phone, ipad(1, 5), ipad(2, -60)], win);
    const g = s.groups.find((x) => x.device === PIXEL9);
    assert.deepEqual([s.thinned, g.episodes, s.groups[0].device], [6, 3, 'iPad · Chrome 159 · GPU'], form);
    assert.ok(s.groups.every((x) => !('thinned' in x) && !('thinned' in groupJson(x))), `no view has a count of its own (${form})`);
    assert.deepEqual(s.thinnedDevices, [{ device: PIXEL9, ordinal: 1, of: 1, his: false, automated: false, thinned: 6, episodes: 3 }], form);
    assert.deepEqual(phone.map((e) => slimEpisode(e).thinnedBefore), [0, 3, 3], form);
    const md = formatNote(NOTE, s, { win, width: 0 });
    assert.match(md, /\(5 episodes; they say the collector thinned 6 others before them\):/, form);
    assert.match(md, new RegExp(`\\n- ${PIXEL9}, build \`7b25d33\` \\(Orbiflow\\), on Spacesheep: \`3333\` · jets · disc.*; 3 episodes, 90 skips, 0 pops; ambient \\(no input this session\\)\\n`), form);
    assert.match(md, new RegExp(`\\n- thinned by the collector: 6 episodes of ${PIXEL9}, as its 3 here say\\. A kept episode says how many of its device's the collector left out since it kept the one before \\(thinnedBefore\\): from a busy device not known as his \\(over 60 kept from it in the hour\\) it keeps one in four of those with no input for five minutes and no Play\\. So the count is the device's, not a view's: it may hold episodes from before these minutes or from another tab of the device, and those left out after the device's last episode here are counted on a later one\\n`), form);
    assert.equal(md.split('\n').filter((l) => /thinned/.test(l)).length, 2, `the header and the device's line, and no view's line (${form})`);
    for (const secret of [phoneId, ipadId]) assert.ok(!md.includes(secret) && !JSON.stringify([s.groups.map(groupJson), s.thinnedDevices]).includes(secret), secret);
  }
  // one is said in the singular; a row that says none, or nothing a count can be, adds no word
  const one = formatNote(NOTE, summarize([rich(9, 5, { thinnedBefore: 1 })], win), { win, width: 0 });
  assert.match(one, /\(1 episode; it says the collector thinned 1 other before it\):/);
  assert.match(one, /; 1 episode, 2 skips, /);
  assert.match(one, /\n- thinned by the collector: 1 episode of iPad · Chrome 159 · GPU, as its 1 episode here says\. .* So the count is the device's, not a view's: /);
  for (const v of [0, -2, null, 'x', true, undefined]) {
    const s = summarize([rich(9, 5, { thinnedBefore: v })], win);
    assert.deepEqual([s.thinned, s.thinnedDevices, slimEpisode(rich(9, 5, { thinnedBefore: v })).thinnedBefore], [0, [], 0], String(v));
    assert.doesNotMatch(formatNote(NOTE, s, { win, width: 0 }), /thinned/, String(v));
  }
});

test('a thinned count carried across a gap onto another view is said of its device, never of that view (the review\'s case L)', async () => {
  // The collector keeps a device's thinned count with no limit in time and hands it to the device's next kept episode,
  // whatever that one shows (collector/src/ingest-guard.js thinUnattended). Round 3's review: a stranger's phone, left
  // open on `3333`, was thinned three times fifty minutes before a note; then it sent nothing until one drag on `632`
  // at the note, which carried the three; and the reader wrote "(3 more were thinned by the collector)" on the view of
  // `632`, where nothing was thinned, and said in its header that three more had been thinned in those minutes. Here
  // the same, through the collector's own thinning and its two forms of a row; then a device with two tabs, whose
  // counts mix, and the line for several devices.
  const { createIngestLimiter, isUnattendedEpisode, THIN_RULES } = await import('../collector/src/ingest-guard.js');
  const { sanitizeTransportStamp, withThinnedBefore } = await import('../collector/src/stats-ingest.js');
  const { COMPACT_EPISODE_SELECT, rowToEpisode } = await import('../collector/src/stats-episodes.js');
  const { of: tagsOf, says } = compactTags(COMPACT_EPISODE_SELECT);
  const win = windowOf(NOTE);
  const phoneId = ['dev', 'case', 'late'].join('_');
  const limiter = createIngestLimiter();
  const long = win.at - 50 * 60e3;
  limiter.noteEpisodes({ now: long - 60e3, deviceId: phoneId, address: '', episodes: THIN_RULES.busyDeviceEpisodesPerHour + 1 });
  const stampOf = (sinceInputMs) => sanitizeTransportStamp({ v: 1, sent: 9, sinceInputMs, sinceActivityMs: 700, visible: true, refused: 0, dropped: 0, failed: 0, shed: 0, circuitOpenMs: 0 });
  const kept = [];
  const send = (now, primaryAction, sig, sinceInputMs) => {
    const tx = stampOf(sinceInputMs);
    const t = limiter.thinUnattended({ now, deviceId: phoneId, address: '', unattended: [isUnattendedEpisode({ tx, primaryAction })] });
    if (!t.keep[0]) return;
    limiter.noteEpisodes({ now, deviceId: phoneId, address: '', episodes: 1 });
    kept.push({ id: 700 + kept.length, ts: now, sig, primaryAction, diagnostics_json: withThinnedBefore(JSON.stringify({ tx }), t.before[0]) });
  };
  for (let k = 0; k < 4; k++) send(long + k * 20e3, 'ambient', '3333', null);    // the first kept, three thinned
  send(win.at - 20e3, 'drag', '632', 400);                                       // a hand at the note: kept, carrying three
  assert.deepEqual(kept.map((r) => [r.sig, r.ts < win.from, JSON.parse(r.diagnostics_json).thinnedBefore ?? 0]), [['3333', true, 0], ['632', false, 3]]);
  const rowOf = (r) => ({
    id: r.id, ts: r.ts, duration_ms: 15000, episode_start_ts: r.ts - 15000, device_id: phoneId, device_name: PIXEL9, host: 'github-pages', app: 'orbiflow',
    build_id: '49599bd', sig: r.sig, print: 'jets', chart: 'plane', frames: 900, skips: 6, pops: 0, fps: 59.5, hz: 60, draw_hz: 60, by_method: 'handover',
    primary_action: r.primaryAction, actions_json: JSON.stringify(r.primaryAction === 'ambient' ? [] : [r.primaryAction]), anomalies_json: '[]',
    url_hash: `k=${r.sig}&print=jets`, diagnostics_json: r.diagnostics_json,
  });
  for (const form of ['compact', 'full']) {
    const rows = kept.map((r) => {
      const row = rowOf(r);
      if (form === 'full') return rowToEpisode(row, null, { compact: false });
      const diag = JSON.parse(row.diagnostics_json);
      return rowToEpisode({ ...row, diagnostics_json: undefined, tags_json: tagsOf(diag), tx_says_input: says(diag) }, null, { compact: true });
    });
    const s = summarize(rows, win, { named: devicesNamed('my phone'), actions: actionsNamed('the jets skip when I drag') });
    const md = formatNote(NOTE, s, { win, width: 0 });
    // (the case itself first: the view of the drag says nothing of the three, and the header says what the kept episode
    //  says, not that three were thinned in these minutes)
    const view = md.split('\n').find((l) => l.includes('`632`'));
    assert.doesNotMatch(view, /thinned/, `the view of the drag says nothing of the three (${form})`);
    assert.match(view, /; 1 episode, 6 skips, 0 pops; drag$/, form);
    assert.doesNotMatch(md, /more (?:was|were) thinned/, form);
    assert.match(md, /\(1 episode; it says the collector thinned 3 others before it\):/, form);
    assert.match(md, new RegExp(`\\n- thinned by the collector: 3 episodes of ${PIXEL9}, as its 1 episode here says\\. .*it may hold episodes from before these minutes or from another tab of the device`), form);
    assert.deepEqual([s.count, s.groups.map((g) => g.sig), s.thinned, s.thinnedDevices.map((d) => [d.device, d.thinned, d.episodes])],
      [1, ['632'], 3, [[PIXEL9, 3, 1]]], form);
    assert.ok(!md.includes(phoneId) && !JSON.stringify(s.thinnedDevices).includes(phoneId), form);
  }

  // One device, two tabs (Orbiflow and the frozen page keep one device id on yaroslavvb.github.io): each tab's kept
  // episodes carry the other's thinned ones too, so the device's line sums them and neither view's line has a count.
  // And a second device, with fewer: the most first, its number among the devices of its name kept.
  const tab = (id, endSec, sig, thinnedBefore, extra = {}) => rich(id, endSec, { deviceLabel: PIXEL9, deviceId: phoneId, sig, primaryAction: 'ambient', actions: [], thinnedBefore, ...extra });
  const other = ['dev', 'case', 'other'].join('_');
  // (the second device's view ends furthest from the note, so it is the second of the two in the list's order)
  const twoTabs = [tab(1, -200, '3333', 3), tab(2, -140, '632', 3), tab(3, -80, '3333', 2), tab(4, -20, '632', 1),
    rich(5, -230, { deviceId: other, deviceLabel: PIXEL9, sig: '442', primaryAction: 'ambient', actions: [], thinnedBefore: 2 })];
  const s2 = summarize(twoTabs, win);
  assert.deepEqual(s2.thinnedDevices.map((d) => [d.device, d.ordinal, d.of, d.thinned, d.episodes]), [[PIXEL9, 1, 2, 9, 4], [PIXEL9, 2, 2, 2, 1]]);
  const md2 = formatNote(NOTE, s2, { win, width: 0 });
  assert.match(md2, /\(5 episodes; they say the collector thinned 11 others before them\):/);
  assert.match(md2, new RegExp(`\\n- thinned by the collector: 9 episodes of ${PIXEL9} \\(1 of 2 devices of that name\\), as its 4 here say; 2 of ${PIXEL9} \\(2 of 2 devices of that name\\), as its 1 episode here says\\. .* So each count is its device's, not a view's: `));
  assert.equal(md2.split('\n').filter((l) => /thinned/.test(l)).length, 2, 'no view\'s line has a count');
  // (a device whose every episode here is automated is said to be; past four devices, the rest are summed)
  const crowd = [1, 2, 3, 4, 5, 6].map((k) => rich(10 + k, -30 * k, { deviceId: ['dev', 'crowd', String(k)].join('_'), deviceLabel: `Phone ${k} · Chrome 158`, thinnedBefore: k, ...(k === 6 ? { auto: true } : {}) }));
  const s3 = summarize(crowd, win);
  assert.deepEqual(s3.thinnedDevices.map((d) => [d.device, d.thinned, d.automated]), [6, 5, 4, 3, 2, 1].map((k) => [`Phone ${k} · Chrome 158`, k, k === 6]));
  assert.match(formatNote(NOTE, s3, { win, width: 0 }), /\n- thinned by the collector: 6 episodes of Phone 6 · Chrome 158 \(automated\), as its 1 episode here says; 5 of Phone 5 · Chrome 158, as its 1 episode here says; 4 of Phone 4 · Chrome 158, .*; 3 of Phone 3 · Chrome 158, .*; 3 of 2 more devices\. /);
});

test('no sign of a hand by its action alone: the reader\'s list is jerk-daily\'s NOT_HAND, but for a press of Play from the picture', async () => {
  // tools/jerk-daily/lib/interaction.mjs NOT_HAND is the list the daily report and the collector's own readers share.
  // The reader keeps its own, since its module imports nothing (importing NOT_HAND would not change what a jerk-daily
  // device run loads: that has interaction.mjs already, and the reader not at all). It must agree with NOT_HAND act by
  // act, but where the page says otherwise: 'play-gen' is recorded only at a press, a tap on the picture to play from it
  // (src/play-controller.js playAt, from src/page.js onTap) or Space (pausePattern, from src/page-ui-input.js), and an
  // episode's actions start empty (src/skip-log.js resetEpisodeWindow), so it is a hand's to the reader. Since Sat 12 Dec
  // 2026 the page adds 'play-control' to such a press too, which both lists call a hand.
  const { NOT_HAND, hasHand } = await import('../tools/jerk-daily/lib/interaction.mjs');
  const DELIBERATE = new Set(['play-gen']);
  // (the page's acts that are a hand's, and one it may add later, which both lists count as a hand until listed)
  const handActs = ['drag', 'coast', 'wheel', 'zoom-pinch', 'zoom', 'surface-drag', 'surface-turn', 'turn', 'slide', 'paint', 'pan', 'noop-click',
    'dead-click', 'play-control', 'catalog', 'zip', 'unfold', 'an-act-the-page-adds-later'];
  const differ = [];
  for (const act of [...NOT_HAND, ...handActs]) {
    const acts = act ? [act] : [];
    if (presence({ primaryAction: act, actions: acts }).hand !== hasHand({ act, acts })) differ.push(act);
  }
  assert.ok(differ.every((a) => DELIBERATE.has(a)), `the reader and NOT_HAND differ on: ${differ.join(', ')}`);
  // (where they differ, the reader calls it a hand: it never says no hand where jerk-daily says one)
  for (const a of differ) assert.equal(presence({ primaryAction: a, actions: [a] }).hand, true, a);
  for (const a of NOT_HAND) if (!DELIBERATE.has(a)) assert.equal(presence({ primaryAction: a, actions: a ? [a] : [] }).hand, false, a);
  // a press of Play since Sat 12 Dec 2026: a hand to both; Play left running: to neither
  for (const acts of [['play-gen', 'play-control'], ['play', 'play-control']]) {
    assert.deepEqual([presence({ primaryAction: acts[0], actions: acts }).hand, hasHand({ act: acts[0], acts })], [true, true], acts.join());
  }
  assert.deepEqual([presence({ primaryAction: 'play', actions: ['play'] }).hand, hasHand({ act: 'play', acts: ['play'] })], [false, false]);
});

test('the episode a tab hands over as he leaves it is a hand\'s: the view he left to speak of leads, and gives the nearest', () => {
  // He leaves the page to speak (the recorder is another app): a switch to another app hands over its last episode as
  // the page is hidden (reason hidden), so it is stamped hidden, with his last touch a moment before, and its action
  // is often 'ambient' (the print moving on after his hand). The collector keeps it (THIN_RULES go by the clock
  // alone). Until round 3 of the audit the reader called it nobody's, and a tab left on Play elsewhere led the list
  // before it. Had he gone to another page in the tab, or reloaded it, the page would have handed it over on pagehide,
  // before the page is hidden, so still visible in Chrome: the same hand, by its input clock, with nothing said of a
  // hidden tab. (A close was not tried: Chrome can take a closing tab off the screen before it unloads it, and then the
  // episode reads hidden, as here.)
  const win = windowOf(NOTE);
  const tx = (o) => ({ sinceActivityMs: 400, visible: true, refused: 0, dropped: 0, failed: 0, shed: 0, circuitOpenMs: 0, ...o });
  const flush = rich(1, -20, { sig: '632', primaryAction: 'ambient', actions: [], tx: tx({ sinceInputMs: 2000, visible: false }) });
  const play = [0, 1, 2].map((k) => rich(10 + k, 25 - 30 * k, { deviceLabel: PIXEL9, sig: '3333', primaryAction: 'play', actions: ['play'], playing: true, tx: tx({ sinceInputMs: null }) }));
  const s = summarize([flush, ...play], win);
  assert.deepEqual(s.groups.map((g) => [g.device.slice(0, 5), g.sig, g.hand, g.attended]), [['iPad ', '632', true, true], ['Pixel', '3333', false, true]]);
  assert.equal(s.nearest.id, 1);
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /`632` · jets · plane.*; ambient \(last input 2 s before an episode ended\)\n/);
  assert.match(md, /\n {2}- a hand on it \(ambient\): last input 2 s before the episode ended \(tx\.sinceInputMs\); its tab was hidden when the episode was sent \(tx\.visible false\), as at a switch to another tab or app, or perhaps a close\n/);
  assert.deepEqual([slimEpisode(flush).attended, slimEpisode(flush).hand, slimEpisode(flush).attendedBy], [true, true, 'hidden']);
  // (handed over on pagehide: visible, read 'input', the same order)
  const navigated = { ...flush, tx: tx({ sinceInputMs: 2000, visible: true }) };
  const c = summarize([navigated, ...play], win);
  assert.deepEqual([c.groups.map((g) => [g.sig, g.hand, g.attended]), c.nearest.id, slimEpisode(navigated).attendedBy], [[['632', true, true], ['3333', false, true]], 1, 'input']);
  const cmd = formatNote(NOTE, c, { win, width: 0 });
  assert.match(cmd, /\n {2}- a hand on it \(ambient\): last input 2 s before the episode ended \(tx\.sinceInputMs\)\n/);
  assert.doesNotMatch(cmd, /hidden/);
});

test('a device the collector knows by no name is written as one with no name, never by its id; a name is cut short and kept out of Markdown', async () => {
  // The block goes into REQUESTS.md, which is public. The collector names a device by his alias for it, by the name its
  // page sent (anyone's page sends any name it is given: ?device= in its address), or by one made from the browser's
  // user agent; with none, as from a script that sends no user agent, it falls back to the device's id
  // (collector/src/stats-episodes.js rowToEpisode), and until round 3's review the reader wrote that id out.
  const { rowToEpisode } = await import('../collector/src/stats-episodes.js');
  const win = windowOf(NOTE);
  const ids = [1, 2].map((k) => ['dev', 'noname', String(k).repeat(8)].join('_'));
  const scriptRow = (id, k, endSec) => rowToEpisode({
    id: 800 + k, ts: at + endSec * 1e3, duration_ms: 10000, episode_start_ts: at + (endSec - 10) * 1e3, device_id: id, device_name: '',
    build_id: '0fd3d57', host: 'github-pages', app: 'orbiflow', sig: '632', print: 'jets', chart: 'plane', frames: 600, skips: 3, pops: 0,
    primary_action: 'drag', actions_json: '["drag"]', anomalies_json: '[]', url_hash: 'k=632', diagnostics_json: '{"thinnedBefore":2}',
  }, null, { compact: false });
  const rows = [scriptRow(ids[0], 1, -60), scriptRow(ids[1], 2, 20)];
  assert.deepEqual(rows.map((e) => e.deviceLabel), ids, 'the collector names such a device by its id');
  const s = summarize([...rows, { ...rows[0], id: 803, ts: at + 5e3, auto: true }], win);
  assert.deepEqual(s.groups.map((g) => [g.device, g.deviceOrdinal, g.devicesOfLabel]), [['a device with no name', 1, 2], ['a device with no name', 2, 2]]);
  const md = formatNote(NOTE, s, { win, width: 0 });
  assert.match(md, /\n- a device with no name \(1 of 2 such devices\), build `0fd3d57` \(Orbiflow\), on GitHub Pages: `632`/);
  assert.match(md, /\n- a device with no name \(2 of 2 such devices\), build `0fd3d57`/);
  assert.match(md, /\n- nearest to the note: episode 802 on a device with no name \(1 of 2 such devices\), ended /);
  assert.match(md, /\n- thinned by the collector: 4 episodes of a device with no name \(2 of 2 such devices\), as its 2 here say; 2 of a device with no name \(1 of 2 such devices\), as its 1 episode here says\. /);
  assert.match(md, /\n- 1 automated episode left out of his views .*: a device with no name \(1\)\n/);
  const json = JSON.stringify([s.groups.map(groupJson), s.thinnedDevices, s.automated, s.said]);
  for (const id of ids) assert.ok(!md.includes(id) && !json.includes(id), 'no device id is written out');

  // a label of an id's shape where the row has no id, the collector's last word for a device it knows nothing of, and
  // none at all: no name either
  for (const deviceLabel of [ids[0], 'Unknown device', '?', '', undefined]) {
    const one = summarize([rich(1, 5, { deviceLabel, deviceId: undefined })], win);
    assert.equal(one.groups[0].device, 'a device with no name', String(deviceLabel));
  }
  // a name a page sent: on one line, without the marks that make Markdown or a link, and cut at 60 characters
  const sent = 'My `phone` **[click](http://example.test)** <b>|\\ the\nname at www.example.test goes on ' + 'and on '.repeat(12);
  const cut = summarize([rich(1, 5, { deviceLabel: sent })], win).groups[0].device;
  assert.ok(cut.length <= 60 && cut.endsWith('…') && !/[`*[\]<>|\\\n]|:\/\/|www\./.test(cut), cut);
  assert.equal(cut, 'My phone click(example.test) b the name at example.test goe…');
  // the names the collector makes, and his own, are left as they are; a name cleaned is still the device his words name
  assert.equal(summarize([rich(1, 5, { deviceLabel: 'iPad · Chrome 159 · GPU' })], win).groups[0].device, 'iPad · Chrome 159 · GPU');
  const marked = summarize([rich(1, 5, { deviceLabel: 'my *iPad* · Safari' })], win, { named: devicesNamed('on my iPad the jets skip') });
  assert.deepEqual([marked.groups[0].device, marked.said, marked.nearestNamed], ['my iPad · Safari', [{ name: 'the iPad', reported: true }], true]);
});

test('a stamp made by hand that carries little but its clock reads the same from the compact row and the full record', async () => {
  // The page always sends its stamp whole (v: 1 and the counters), and those read the same both ways (the sweep
  // above). A post made by hand can send { sinceInputMs: null } alone, or beside keys the compact list does not select
  // (`sent`). Until Sun 13 Dec 2026 the collector's compact row then left the stamp out
  // (collector/src/stats-episodes.js episodeTags: its hasStamp looked at the stamp's selected columns and not at
  // tx_says_input), while its full record kept it and its thinning read it, so the reader called such a drag attended
  // from the list and nobody's from the record, which the collector thinned (round 3's review). hasStamp takes
  // tx_says_input now: the two read the same.
  const { sanitizeTransportStamp } = await import('../collector/src/stats-ingest.js');
  const { COMPACT_EPISODE_SELECT, rowToEpisode } = await import('../collector/src/stats-episodes.js');
  const { isUnattendedEpisode } = await import('../collector/src/ingest-guard.js');
  const { of: tagsOf, says } = compactTags(COMPACT_EPISODE_SELECT);
  for (const raw of [{ sinceInputMs: null }, { sinceInputMs: null, sent: 3 }, { sinceInputMs: 9000 }, { sinceInputMs: 9000, sent: 3 }, { sinceInputMs: ATTENDED_MS, sent: 1 }]) {
    for (const primaryAction of ['drag', 'ambient', 'play']) {
      const tx = sanitizeTransportStamp(raw);
      const diag = { tx };
      const row = { id: 1, ts: 1, duration_ms: 1000, device_id: 'x', device_name: 'iPad · Chrome 159 · GPU', primary_action: primaryAction, actions_json: JSON.stringify([primaryAction]), anomalies_json: '[]' };
      const compact = rowToEpisode({ ...row, tags_json: tagsOf(diag), tx_says_input: says(diag) }, null, { compact: true });
      const full = rowToEpisode({ ...row, diagnostics_json: JSON.stringify(diag) }, null, { compact: false });
      const what = `${JSON.stringify(raw)} ${primaryAction}`;
      // (the full record reads as the collector's thinning does: attended exactly where it is kept)
      assert.equal(presence(full).attended, !isUnattendedEpisode({ tx, primaryAction }), what);
      assert.deepEqual(presence(compact), presence(full), `${what}: the compact row reads ${presence(compact).by}, the full record ${presence(full).by}`);
      assert.deepEqual([inputKnown(compact), compact.tx.sinceInputMs], [true, tx.sinceInputMs], what);
    }
  }
});
