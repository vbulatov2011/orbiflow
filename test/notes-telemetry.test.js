// His word of Fri 11 Dec 2026: "the voice notes will now be prefixed with 'requests for Orbiflow', the voice notes
// need to be linked with telemetry." tools/notes-telemetry.mjs does the linking; these are its parts that need no
// network: which clips are notes for the page, when a note was spoken, what to ask the collector for, and what is
// written beside the note. (The clips below are made up, in the shapes the reader of his notes gives.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clusters, devicesNamed, fold, forAnotherProject, formatNote, isForPage, mentionsPage, openingCue, parseNotes, queryUrl, readings, summarize, toRead,
  windowOf, zonedParts, zonedToUtcMs,
} from '../tools/lib/notes-telemetry.mjs';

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
  assert.match(queryUrl(cs[1]), /^https:\/\/fn-telemetry\.[a-z.]+\/api\/episodes\?bucketFrom=\d+&bucketTo=\d+&compact=1&limit=200$/);
});

const at = zonedToUtcMs(2026, 12, 11, 15, 36);
const ep = (id, endSec, extra = {}) => ({
  id, ts: at + endSec * 1e3, episodeStartTs: at + (endSec - 10) * 1e3, durationMs: 10000, deviceLabel: 'iPad · Chrome 159 · GPU',
  buildId: '0fd3d57', host: 'spacesheep', origin: 'https://example.spacesheep.app', sig: '*22∞', print: 'jets', chart: 'plane', zoom: 1.26,
  canvasPx: '1872x1740', skips: 2, pops: 1, frames: 600, ghostMax: 0, fidGrade: 'sharp', primaryAction: 'pan', urlHash: 'k=*22i&print=jets',
  clientIp: '203.0.113.7', clientLocation: 'Somewhere', deviceId: 'dev_secret', sessionId: 'ses_secret', ...extra,
});

test('the episodes of a note are grouped by where he was, and the nearest one is named', () => {
  const win = windowOf({ y: 2026, mo: 12, d: 11, h: 15, mi: 36, s: null });
  const eps = [
    ep(1, -200), ep(2, -60, { ghostMax: 1.9, skips: 11 }), ep(3, 25, { pops: 3 }),
    ep(4, 100, { sig: '238', print: 'commas', chart: 'disc', zoom: 3, fidWorstGrade: 'blurry', primaryAction: 'zoom-pinch' }),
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
  for (const secret of ['203.0.113.7', 'Somewhere', 'dev_secret', 'ses_secret']) assert.ok(!md.includes(secret), secret);
  // the collector says which page an episode came from; with no command to ask git, that is what is written
  assert.match(formatNote(note, summarize([ep(3, 25, { page: 'orbiflow' })], win), { win, width: 0 }), /build `0fd3d57` \(Orbiflow\), on Spacesheep/);
  const said = [];
  formatNote(note, summarize([ep(3, 25, { page: 'cut', buildId: '691cf00' })], win), { win, width: 0, buildNote: (id, page) => { said.push([id, page]); return ''; } });
  assert.deepEqual(said, [['691cf00', 'cut']]);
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
