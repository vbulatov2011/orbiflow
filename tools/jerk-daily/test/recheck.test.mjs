// lib/recheck.mjs: how commit messages cite his notes, which commit answers which note, and the queue of fixes waiting
// for his look (waiting, re-seen, reopened). Synthetic only: every note, message, commit and episode here is invented.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pacific, zonedMs } from '../lib/day.mjs';
import { spawnFromHistory } from '../lib/builds.mjs';
import {
  citationsOf, isAttended, KEEP_DAYS, linkFixes, noteEpisode, quoteOverlap, REASK_CATEGORIES, recheckQueue, sentencesOf,
  sharedTopic, TOPIC_MIN, topicWords, viewParts,
} from '../lib/recheck.mjs';
import { pageView } from '../lib/pages.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const loaded = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
// Public config only, as the queue reads it: one page (run.mjs passes each page's pageView), the headline page, here in a
// folder of its own (PAGE_DIR) so that the fixes are read from that folder's commits (Orbiflow's page is its whole
// repository: repoDir null, and then every commit counts).
const PAGE_DIR = 'web/page';
const APP = { ...loaded.app.pages.orbiflow, repoDir: PAGE_DIR };
// pageView: the headline page alone, with the apps every page counts (app.countedApps), as run.mjs passes it.
const config = pageView({ ...loaded, repo: '/repo/test', app: { ...loaded.app, pages: { ...loaded.app.pages, orbiflow: APP } } }, 'orbiflow');
const TZ = config.day.tz;
const T = (date, hh, mm, ss = 0) => zonedMs(date, hh, mm, TZ) + ss * 1000;
const THU = '2026-12-10', FRI = '2026-12-11';
const H = (name) => createHash('sha1').update(name).digest('hex');
const short = (name) => H(name).slice(0, 7);

// citations as "date hm how" (with "→rangeTo", "~" for about, "@credit" when present)
const cites = (body, at = T(FRI, 14, 0)) => citationsOf(body, { commitTs: at, config }).map((c) =>
  `${c.date} ${c.hm ?? '-'}${c.rangeTo ? `→${c.rangeTo}` : ''}${c.approx ? '~' : ''} ${c.how}${c.credit ? ` @${c.credit}` : ''}`);

// ------------------------------------------------------------------------------------------------ citations
// orbiflow's commits say what they answer on an `Answers:` line (its AGENTS.md, "A commit says what it ran and what it
// answers"), often with the time before the word for the note; synthetic lines in the shapes those commits use.
test("an Answers: line with the time before the note's word, and a note it leaves unbuilt", () => {
  assert.deepEqual(cites('Fix the scroll\n\nChecks: 12 of 12\nAnswers: 11 Dec 2026 18:29 voice note and the scrolling request in REQUESTS.md.', T(FRI, 20, 0)), ['2026-12-11 18:29 note-clause']);
  assert.deepEqual(cites('Answers: 11 Dec 2026, 18:27 spoken note in REQUESTS.md.', T(FRI, 20, 0)), ['2026-12-11 18:27 note-clause']);
  assert.deepEqual(cites('Answers: the 18:19 spoken note in REQUESTS.md.', T(FRI, 20, 0)), ['2026-12-11 18:19 note-clause']);
  // a clause that says nothing was built for a note leaves that note open, and the other clause still cites its own
  assert.deepEqual(cites('Answers: his note of Fri 11 Dec 2026, 18:08 (REQUESTS.md); and of 18:09, for which nothing was built.', T(FRI, 20, 0)), ['2026-12-11 18:08 note-clause']);
  assert.deepEqual(cites('Built the fix for his note of 12:46; his note of 13:02 is left open.', T(FRI, 20, 0)), ['2026-12-11 12:46 note-clause']);
  // a time that only stands near the word is not one: "at 18:00 the note" is no citation of 18:00 by this rule
  assert.deepEqual(cites('Answers: QUEUE.md item 2.', T(FRI, 20, 0)), []);
});

test('a clause about his notes: dated, several times, a weekday, no date', () => {
  assert.deepEqual(cites('Page: X\n\nHis note of Tue 8 Dec 2026, 13:35 asked for it.'), ['2026-12-08 13:35 note-clause']);
  assert.deepEqual(cites('His notes of Wed 9 Dec 2026, 15:05 and 16:35 asked for it.'), ['2026-12-09 15:05 note-clause', '2026-12-09 16:35 note-clause']);
  assert.deepEqual(cites('His notes of Tue 8 Dec 2026 (14:29, 14:36, 14:53) asked for it.'), ['2026-12-08 14:29 note-clause', '2026-12-08 14:36 note-clause', '2026-12-08 14:53 note-clause']);
  // a weekday alone: the latest such day not after the commit
  assert.deepEqual(cites('His note of Thu 14:49 asked for it.'), ['2026-12-10 14:49 note-clause']);
  // no date: the commit's day, or the day before when that time is still to come
  assert.deepEqual(cites('His note of 17:18 asked for it.', T(FRI, 14, 0)), ['2026-12-10 17:18 note-clause']);
  assert.deepEqual(cites('His note of 17:18 asked for it.', T(FRI, 18, 0)), ['2026-12-11 17:18 note-clause']);
  assert.deepEqual(cites('His voice note of Dec 9, 08:05 asked for it.'), ['2026-12-09 08:05 note-clause']);
});

test('a list after such a clause: each item led by its time, over paragraphs with words between them', () => {
  const body = [
    'Page: the labels',
    'Four of his notes of Wed 9 Dec 2026.',
    '10:31, the laptop: "the brass labels collide"',
    'The labels are set apart now.',
    '16:59 and 17:00: "the lantern menu is clipped" twice.',
    '- 17:25, "the dot jumps"',
    '16:13 Pages served it.',
  ].join('\n\n');
  assert.deepEqual(cites(body), ['2026-12-09 10:31 list', '2026-12-09 16:59 list', '2026-12-09 17:00 list', '2026-12-09 17:25 list']);
  // with no clause about his notes first, a time that leads a sentence cites nothing
  assert.deepEqual(cites('Page: X\n\n10:31, the laptop: it was slow.'), []);
});

test('a time alone in brackets cites a note only in a message that cites notes', () => {
  const body = 'Page: arrows\n\nHis notes of Thu 10 Dec 2026 are answered below.\n\nThe slide of the arrows (16:22) is smooth.\n\n- Catalog (Fri 10:15, 10:18): the boards glide.';
  assert.deepEqual(cites(body), ['2026-12-10 16:22 paren', '2026-12-11 10:15 paren', '2026-12-11 10:18 paren']);
  assert.deepEqual(cites('Page: arrows\n\nThe slide of the arrows (16:22) is smooth.'), []);
});

test('a note id cites wherever it is', () => {
  const [c] = citationsOf('Page: X\n\nn-1211-104433 asked for it.', { commitTs: T(FRI, 14, 0), config });
  assert.equal(c.how, 'id');
  assert.equal(c.id, 'n-1211-104433');
  assert.deepEqual([c.date, c.hm], ['2026-12-11', '10:44']);
});

test('not citations: commit and deploy times, UTC, typed asks, words inside his quotes', () => {
  assert.deepEqual(cites('Page: X\n\nPushed 16:11; byte for byte at 16:13 (96dc265a, 12:44). Deployed at 18:02 UTC.'), []);
  assert.deepEqual(cites('His note of Thu 10 Dec 2026, 09:12 asked for it.\n\nPushed (96dc265a, 12:44) and checked at 21:02 UTC.'), ['2026-12-10 09:12 note-clause']);
  assert.deepEqual(cites('His ask of Thu 10 Dec 2026, 09:00 was typed.'), []);
  const [c, ...rest] = citationsOf('His note of Tue 8 Dec 2026, 13:35: "at 09:15 it froze"', { commitTs: T(FRI, 14, 0), config });
  assert.equal(rest.length, 0);
  assert.equal(c.hm, '13:35');
  assert.equal(c.quote, 'at 09:15 it froze');
});

test('a note the message leaves open is not cited', () => {
  assert.deepEqual(cites('His note of Thu 10 Dec 2026, 16:13 is left to the session that owns the catalog.'), []);
  assert.deepEqual(cites('His note of 07:03 is not built yet.'), []);
  assert.deepEqual(cites('Open, next: his note of 07:03.'), []);
  assert.deepEqual(cites('His note of Thu 10 Dec 2026, 16:13 was recorded as open.'), []);
  // "not tried" still ships a fix, and "while Unfold is open" is the page's own state
  assert.deepEqual(cites('His note of Thu 10 Dec 2026, 16:13: the drag glides, not tried on the iPad.'), ['2026-12-10 16:13 note-clause']);
  assert.deepEqual(cites('His note of Thu 10 Dec 2026, 16:13: the key works while Unfold is open.'), ['2026-12-10 16:13 note-clause']);
});

test('a note left open stays open when the message names its time again (the REQUESTS line)', () => {
  // left to another session in its clause, then listed again in the record line every such commit ends with
  assert.deepEqual(cites('Page: X\n\nHis notes of Thu 10 Dec 2026, 06:55 and 06:58 are left to the session that works on the frames.\n\nREQUESTS: the notes of Thu 10 Dec 2026, 06:55, 06:58 and 07:10 are marked.'),
    ['2026-12-10 07:10 note-clause']);
  // "not built" in a list item after the clause, the time named again later
  assert.deepEqual(cites('Page: X\n\nThree of his notes of Thu 10 Dec 2026.\n\n09:41: "the menu jumps", mended.\n\n09:57: not built, the menu needs a design first.\n\nREQUESTS: the entries of 09:41 and 09:57.'),
    ['2026-12-10 09:41 list']);
  // a note answered in full stays cited, and another day's note of the same minute is another note
  assert.deepEqual(cites('Page: X\n\nHis note of Wed 9 Dec 2026, 09:57 is not built.\n\nHis note of Thu 10 Dec 2026, 09:57 asked for it.'),
    ['2026-12-10 09:57 note-clause']);
  // a note id the message leaves open by its time goes too
  assert.deepEqual(cites('Page: X\n\nn-1210-095700 asked for it.\n\nHis note of Thu 10 Dec 2026, 09:57 is recorded as open.'), []);
});

test('credit to another commit, a range, a time repeated, and a date that belongs to another clause', () => {
  assert.deepEqual(cites('His note of Thu 10 Dec 2026, 14:49 was mended on main, df6d3b60.'), ['2026-12-10 14:49 note-clause @df6d3b60']);
  assert.deepEqual(cites('REQUESTS: the entry of 6 Dec 22:46 to 23:25 is done.'), ['2026-12-06 22:46→23:25 note-clause']);
  assert.deepEqual(cites('His note of Tue 8 Dec 2026, 21:30 asked for it.\n\nREQUESTS: his note of 21:30 is marked done.'), ['2026-12-08 21:30 note-clause']);
  assert.deepEqual(cites('The checks of Sat 5 Dec 17:19 still pass.\n\nREQUESTS: his note of 21:30.'), ['2026-12-10 21:30 note-clause']);
});

test('his words and a date but no time; about a time', () => {
  const [q] = citationsOf('His note of Thu 10 Dec 2026: "Try to make the copper needle glow at dusk"', { commitTs: T(FRI, 14, 0), config });
  assert.deepEqual([q.date, q.hm, q.how, q.quote], ['2026-12-10', null, 'quote', 'Try to make the copper needle glow at dusk']);
  assert.deepEqual(cites('His note of about 08:50 asked for it.'), ['2026-12-11 08:50~ note-clause']);
});

test('sentencesOf keeps quotes whole and splits after a quote followed by a time', () => {
  assert.deepEqual(sentencesOf('His note: "It stops. Then it jumps." Fixed. Next one.'), ['His note: "It stops. Then it jumps." Fixed.', 'Next one.']);
  assert.deepEqual(sentencesOf('- 10:31, "a" 10:45, "b"\n- 11:00, "c"'), ['- 10:31, "a"', '10:45, "b"', '- 11:00, "c"']);
});

// ------------------------------------------------------------------------------------------------ links
let nseq = 0;
const note = (date, hh, mm, ss = 0, o = {}) => {
  const ts = T(date, hh, mm, ss);
  return { id: o.id ?? `n-test-${++nseq}`, ts, pt: pacific(ts, config), text: o.text ?? 'an invented note', category: 'ui', ...o };
};
const commit = (name, ts, body) => ({ sha: H(name), ts, subject: body.split('\n')[0], body });
const linked = (links, n) => (links.get(n.id) ?? []).map((l) => l.sha);

test('linkFixes: the exact minute first, else a minute either side; never a note after its commit', () => {
  const a = note(FRI, 10, 20, 10), b = note(FRI, 10, 21, 40), late = note(FRI, 14, 5);
  const c1 = commit('c1', T(FRI, 12, 0), 'Page: X\n\nHis note of Fri 11 Dec 2026, 10:20 asked for it.');
  const c2 = commit('c2', T(FRI, 12, 30), 'Page: Y\n\nHis note of Fri 11 Dec 2026, 10:22 asked for it.');
  const c3 = commit('c3', T(FRI, 14, 0), 'Page: Z\n\nHis note of Fri 11 Dec 2026, 14:05 asked for it.');
  const links = linkFixes({ notes: [a, b, late], commits: [c1, c2, c3], config });
  assert.deepEqual(linked(links, a), [H('c1')]);
  assert.deepEqual(linked(links, b), [H('c2')]);
  assert.deepEqual(linked(links, late), []);
});

test('linkFixes: his quoted words choose between notes of one minute', () => {
  const a = note(FRI, 9, 0, 5, { text: 'the lantern banner hides the compass rose' });
  const b = note(FRI, 9, 0, 40, { text: 'the copper needle drifts left whenever I spin the dial' });
  const c = commit('q', T(FRI, 11, 0), 'Page: X\n\nHis note of Fri 11 Dec 2026, 09:00: "the copper needle drifts left when I spin"');
  const links = linkFixes({ notes: [a, b], commits: [c], config });
  assert.deepEqual(linked(links, a), []);
  assert.deepEqual(linked(links, b), [H('q')]);
  assert.ok(quoteOverlap('the copper needle drifts left when I spin', b.text) >= 0.75);
  assert.equal(quoteOverlap('too short', b.text), 0);
});

test('linkFixes: a time before 03:00 is also read on the next date (his day runs 03:00 to 03:00)', () => {
  const n = note(FRI, 1, 30);
  const c = commit('night', T(FRI, 10, 0), 'Page: X\n\nHis note of Thu 10 Dec 2026, 01:30 asked for it.');
  assert.deepEqual(linked(linkFixes({ notes: [n], commits: [c], config }), n), [H('night')]);
});

test('linkFixes: credit goes to the commit the message names, and only when that commit is in the window', () => {
  const n = note(FRI, 11, 0);
  const fix = commit('fix', T(FRI, 12, 0), 'Page: the fix');
  const later = commit('later', T(FRI, 13, 0), `Page: notes\n\nHis note of Fri 11 Dec 2026, 11:00 was mended on main, ${H('fix').slice(0, 8)}.`);
  assert.deepEqual(linked(linkFixes({ notes: [n], commits: [fix, later], config }), n), [H('fix')]);
  assert.deepEqual(linked(linkFixes({ notes: [n], commits: [later], config }), n), []);
});

test('linkFixes: a range cites its two ends only; "about" cites the one note near it, or none', () => {
  const ends = [note(THU, 22, 46), note(THU, 23, 0), note(THU, 23, 25)];
  const r = commit('range', T(FRI, 10, 0), 'Page: X\n\nREQUESTS: the entry of Thu 10 Dec 2026, 22:46 to 23:25 is done.');
  const lr = linkFixes({ notes: ends, commits: [r], config });
  assert.deepEqual(ends.map((n) => linked(lr, n).length), [1, 0, 1]);

  const one = note(FRI, 8, 53);
  const about = commit('about', T(FRI, 10, 0), 'Page: X\n\nHis note of about 08:50 asked for it.');
  assert.deepEqual(linked(linkFixes({ notes: [one], commits: [about], config }), one), [H('about')]);
  const two = [note(FRI, 8, 47), note(FRI, 8, 53)];
  const l2 = linkFixes({ notes: two, commits: [about], config });
  assert.deepEqual(two.map((n) => linked(l2, n).length), [0, 0]);
});

test('linkFixes: by id, by his words on the date, earliest commit first', () => {
  const byId = note(FRI, 10, 44, 33, { id: 'n-1211-104433' });
  const words = note(THU, 16, 0, 0, { text: 'Try to make the copper needle glow at dusk please' });
  const other = note(THU, 16, 30, 0, { text: 'the Clocks fill too slowly' });
  const c1 = commit('id1', T(FRI, 12, 0), 'Page: X\n\nn-1211-104433 asked for it.');
  const c0 = commit('id0', T(FRI, 11, 0), 'Page: W\n\nHis note n-1211-104433 again.');
  const cq = commit('words', T(FRI, 9, 0), 'Page: Y\n\nHis note of Thu 10 Dec 2026: "Try to make the copper needle glow at dusk"');
  const links = linkFixes({ notes: [byId, words, other], commits: [c1, c0, cq], config });
  assert.deepEqual(linked(links, byId), [H('id0'), H('id1')]);
  assert.equal(links.get(byId.id)[0].how, 'id');
  assert.deepEqual(linked(links, words), [H('words')]);
  assert.equal(links.get(words.id)[0].how, 'quote');
  assert.deepEqual(linked(links, other), []);
});

// ------------------------------------------------------------------------------------------------ views, attended
test('viewParts, noteEpisode and isAttended', () => {
  for (const chart of ['disc', 'uhp', 'klein', 'globe', 'stereo', 'peirce', 'projdisc', 'lambert',
    'plane', 'proj', 'riemann', 'ring', 'logpolar']) {
    assert.equal(viewParts('× · jets · ' + chart).chart, chart);
  }
  assert.deepEqual(viewParts('3333 · jets · disc'), { sig: '3333', print: 'jets', chart: 'disc' });
  assert.deepEqual(viewParts('22∞ · draw · ring'), { sig: '22∞', print: 'draw', chart: 'ring' });
  assert.deepEqual(viewParts('∗632 · kagome'), { sig: '∗632', print: 'kagome', chart: null });
  assert.deepEqual(viewParts('o2'), { sig: 'o2', print: null, chart: null });
  assert.deepEqual(viewParts(null), { sig: null, print: null, chart: null });

  const eps = new Map([
    ['e1', { id: 'e1', ts: 100, view: '2222 · jets', build: 'b1' }],
    ['e2', { id: 'e2', ts: 90, view: '3333 · jets', build: 'b2' }],
    ['e3', { id: 'e3', ts: 99, view: '3333 · jets', build: 'b1' }],
  ]);
  assert.equal(noteEpisode({ ts: 100, view: '3333 · jets', build: 'b1', episodes: ['e1', 'e2', 'e3'] }, eps).id, 'e3');
  assert.equal(noteEpisode({ ts: 100, view: '3333 · jets', episodes: ['e1', 'e2'] }, eps).id, 'e2');
  assert.equal(noteEpisode({ ts: 100, view: 'x', episodes: ['nope'] }, eps), null);

  assert.equal(isAttended({ attended: false, act: 'drag' }), false);
  assert.equal(isAttended({ attended: true, act: 'ambient' }), true);
  assert.equal(isAttended({ act: 'drag', focused: true }), true);
  assert.equal(isAttended({ act: 'ambient', acts: ['ambient', 'wheel'], focused: null }), true);
  assert.equal(isAttended({ act: 'play', acts: [] }), false);
  assert.equal(isAttended({ act: 'drag', focused: false }), false);
  assert.equal(isAttended({ act: 'drag', focused: false, framed: true }), true);
  assert.equal(isAttended({ act: 'drag', sleep: true }), false);
});

test('topicWords and sharedTopic: his distinctive words, not the page\'s name, a view, a device, a number or common speech', () => {
  const a = topicWords('Feedback for Penchil Nielsen. I think the lantern tiles flicker beside the compass on my iPad, four star two');
  assert.deepEqual([...a].sort(), ['beside', 'compass', 'flicker', 'lantern', 'tile']);
  assert.deepEqual(sharedTopic(a, 'the lantern tiles still flicker after the update'), ['lantern', 'tile', 'flicker']);
  assert.deepEqual(sharedTopic(a, 'a violet halo circles the cursor'), []);
  assert.ok(TOPIC_MIN >= 2);
  assert.ok(REASK_CATEGORIES.has('feature') && !REASK_CATEGORIES.has('other'));
});

// ------------------------------------------------------------------------------------------------ the queue
// main: base0 - f1 - f2 - f3 - x4 - f5 - f6 - f4 (the head). b5 is f5 built on its session's branch before the rebase
// (same author time and subject, parent f3). x4 touches no page file.
const PAGE = [`${PAGE_DIR}/src/page.js`];
const S = (ms) => Math.floor(ms / 1000);
const hist = () => {
  const c = (name, ms, parents, body, o = {}) => ({ sha: H(name), ct: S(ms), parents: parents.map(H), subject: body.split('\n')[0], body, paths: PAGE, ...o });
  const b5body = 'Page: the scrolls print turns\n\nHis note of 16:30: "the scrolls do not turn"';
  return [
    c('base0', T(THU, 8, 0), [], 'Page: the start'),
    c('f1', T(THU, 11, 0), ['base0'], 'Page: the arrows glide under a drag\n\nHis note of Thu 10 Dec 2026, 10:20: "the arrows stutter when I drag them". They glide now.'),
    c('f2', T(THU, 12, 0), ['f1'], [
      'Page: the chain\'s labels and the Pixel\'s colours', 'Three of his notes of Thu 10 Dec 2026.',
      '10:45, the iPad: "the brass labels collide"', '10:50, a borrowed laptop: "the lantern menu is clipped"', '11:05, the Pixel: "the copper hues are muddy"',
    ].join('\n\n')),
    c('f3', T(THU, 13, 0), ['f2'], 'Page: the menu\'s last row\n\nThe note n-1210-105500 asked for the last row.'),
    c('x4', T(THU, 16, 40), ['f3'], 'Notes: another session', { paths: ['docs/notes.md'] }),
    c('b5', T(THU, 16, 50), ['f3'], b5body),
    c('f5', T(THU, 17, 0), ['x4'], b5body, { at: S(T(THU, 16, 50)) }),
    c('f6', T(THU, 17, 40), ['f5'], 'Page: the Kagome\'s colours\n\nHis note of Thu 10 Dec 2026, 17:20 (the Kagome\'s colours).'),
    c('f4', T(FRI, 19, 30), ['f6'], 'Page: the Jets at one scale\n\nHis note of Thu 15:00 asked for one scale.'),
  ];
};
let eseq = 0;
const ep = (devKey, ts, build, view, o = {}) => {
  const [sig, print] = view.split(' · ');
  return {
    id: o.id ?? `ep-${++eseq}`, ts, devKey, app: 'cut', host: 'yaroslavvb.github.io', build, sig, print: print ?? '', view,
    act: 'drag', acts: [], focused: true, hidden: false, sleep: false, framed: false, sess: `s-${devKey}`,
    url: `k=${encodeURIComponent(sig.replace(/∗/g, '*'))}${print ? `&print=${print}` : ''}`, frames: 600, skips: 0, ...o,
  };
};
const world = () => {
  const own = {
    A: ep('m5', T(THU, 10, 19), short('base0'), '3333 · jets', { id: 'epA', url: 'k=3333&print=jets&z=1.5' }),
    B: ep('ipad', T(THU, 10, 44), short('base0'), '2223 · chain', { id: 'epB', url: 'k=2223&print=chain&z=2' }),
    C: ep('pixel10', T(THU, 11, 4), short('base0'), '237 · jets', { id: 'epC' }),
    D: ep('pixel10', T(THU, 13, 59), short('f2'), '237 · jets', { id: 'epD' }),
    E: ep('m5', T(THU, 14, 59), short('f2'), '3333 · jets', { id: 'epE' }),
    J: ep('pixel10', T(THU, 16, 29), short('f3'), 'o2 · scrolls', { id: 'epJ' }),
    K: ep('m5', T(THU, 17, 19), short('f5'), '∗632 · kagome', { id: 'epK', url: 'k=*632&print=kagome' }),
  };
  const later = [
    ep('pixel10', T(THU, 11, 30), short('f1'), '2223 · jets'),                          // f1 live, first on the Pixel 10
    ep('m5', T(THU, 12, 0), short('f1'), '3333 · jets'),                                // A re-seen
    ep('ipad', T(THU, 13, 0), short('f2'), '2223 · chain', { act: 'ambient' }),         // B: seen, but nobody at it
    ep('pixel10', T(THU, 13, 30), short('f2'), '237 · jets'),                           // C seen, then reopened by D
    ep('pixel10', T(THU, 17, 10), short('b5'), 'o2 · scrolls'),                         // J re-seen on the build before its rebase
    ep('m5', T(THU, 18, 3) - 30000, short('f6'), '2222 · jets', { sess: 's-k' }),               // a hand action in session s-k ...
    ep('m5', T(THU, 18, 3), short('f6'), '*632 · kagome', { act: 'ambient', sess: 's-k' }), // ... keeps K's view attended
    ep('m5', T(THU, 18, 30), 'fb5c68f', '3333 · jets'),                                  // a build git does not know
    ep('m5', T(FRI, 19, 45), short('f4'), '3333 · jets', { host: 'local' }),             // a lab copy: never makes a fix live
  ];
  const n = (key, hh, mm, ss, o) => note(THU, hh, mm, ss, { id: `n-1210-${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}${String(ss).padStart(2, '0')}`, text: `invented note ${key}`, ...o });
  const notes = {
    A: n('A', 10, 20, 30, { devKey: 'm5', view: '3333 · jets', category: 'jerk', build: short('base0'), episodes: ['epA'], text: 'the arrows stutter when I drag them across the disc' }),
    B: n('B', 10, 45, 0, { devKey: 'ipad', view: '2223 · chain', category: 'visual', build: short('base0'), episodes: ['epB'] }),
    F: n('F', 10, 50, 0, { devKey: 'other', view: '3333 · jets', category: 'ui', episodes: [] }),
    G: n('G', 10, 55, 0, { devKey: 'm5', view: null, category: 'feature', episodes: [] }),
    C: n('C', 11, 5, 0, { devKey: 'pixel10', view: '237 · jets', category: 'visual', build: short('base0'), episodes: ['epC'], text: 'the colours of the jets look washed out on the phone' }),
    // the same device, view and category as A, after A's fix reached him, about another matter: not a reopen
    M: n('M', 12, 30, 0, { devKey: 'm5', view: '3333 · jets', category: 'jerk', build: short('f1'), episodes: [], text: 'the pinch zoom pops on the globe' }),
    D: n('D', 14, 0, 0, { devKey: 'pixel10', view: '237 · jets', category: 'visual', build: short('f2'), episodes: ['epD'], text: 'the jets colours are washed out again' }),
    E: n('E', 15, 0, 0, { devKey: 'm5', view: '3333 · jets', category: 'feature', build: short('f2'), episodes: ['epE'] }),
    I: n('I', 16, 0, 0, { devKey: 'm5', view: '3333 · jets', category: 'ui', episodes: [] }),
    J: n('J', 16, 30, 0, { devKey: 'pixel10', view: 'o2 · scrolls', category: 'ui', build: short('f3'), episodes: ['epJ'] }),
    K: n('K', 17, 20, 0, { devKey: 'm5', view: '∗632 · kagome', category: 'visual', build: short('f5'), episodes: ['epK'] }),
    old: note('2026-11-20', 12, 0, 0, { id: 'n-1120-120000', devKey: 'm5', view: '3333 · jets', category: 'ui' }),
  };
  return { notes, episodes: [...Object.values(own), ...later] };
};
const NOW = T(FRI, 20, 0);
const run = async ({ episodes, notes, now = NOW, fetch = true, calls = [] } = {}) => {
  const w = world();
  const spawnImpl = spawnFromHistory({ commits: hist(), main: H('f4'), calls });
  const items = await recheckQueue({ config, notes: notes ?? Object.values(w.notes), episodes: episodes ?? w.episodes, spawnImpl, now, fetch });
  return { items, w, calls };
};

test('recheckQueue: waiting, reopened and re-seen, in that order, each with its fix, its live time and its link', async () => {
  const calls = [];
  const { items, w } = await run({ calls });
  const N = w.notes;
  assert.deepEqual(items.map((i) => [i.noteId, i.status]), [
    [N.B.id, 'waiting'], [N.E.id, 'waiting'], [N.C.id, 'reopened'], [N.K.id, 're-seen'], [N.J.id, 're-seen'], [N.A.id, 're-seen'],
  ]);
  const by = Object.fromEntries(items.map((i) => [i.noteId, i]));
  const pageUrl = APP.pageUrl;

  const a = by[N.A.id];
  assert.equal(a.noteTs, N.A.ts);
  assert.equal(a.notePt, '2026-12-10 10:20');
  assert.equal(a.text, 'the arrows stutter when I drag them across the disc');
  assert.equal(a.category, 'jerk');
  assert.equal(a.devKey, 'm5');
  assert.deepEqual([a.view, a.sig, a.print], ['3333 · jets', '3333', 'jets']);
  assert.equal(a.fixCommit, H('f1').slice(0, 8));
  assert.equal(a.fixSha, H('f1'));
  assert.equal(a.fixTs, T(THU, 11, 0));
  assert.equal(a.fixSubject, 'Page: the arrows glide under a drag');
  assert.deepEqual(a.fixCommits, [{ commit: H('f1').slice(0, 8), ts: T(THU, 11, 0), subject: 'Page: the arrows glide under a drag', how: 'note-clause' }]);
  assert.deepEqual([a.liveTs, a.liveDev], [T(THU, 11, 30), 'pixel10']);
  assert.deepEqual([a.reSeenTs, a.reSeenBuild, a.reopenedBy], [T(THU, 12, 0), short('f1'), null]);
  assert.match(a.reSeenEpisodeId, /^ep-/);
  assert.equal(a.reSeenAction, 'drag');
  assert.equal(a.link, `${pageUrl}#k=3333&print=jets&z=1.5`);
  assert.match(a.why, /^opened again on the M5 at 12-10 12:00 in 3333 · jets/);

  const b = by[N.B.id];
  assert.equal(b.status, 'waiting');
  assert.deepEqual([b.liveTs, b.liveDev, b.reSeenTs], [T(THU, 13, 0), 'ipad', null]);
  assert.equal(b.reSeenEpisodeId, undefined);
  assert.equal(b.link, `${pageUrl}#k=2223&print=chain&z=2`);
  assert.equal(b.why, 'live since 12-10 13:00 (first on the iPad); no attended episode in 2223 · chain on the iPad on a build that holds it');

  const e = by[N.E.id];
  assert.deepEqual([e.status, e.liveTs, e.liveDev], ['waiting', null, null]);
  assert.equal(e.fixCommit, H('f4').slice(0, 8));
  assert.match(e.why, /No recorded visit/);

  const c = by[N.C.id];
  assert.equal(c.status, 'reopened');
  assert.deepEqual(c.reopenedBy, { noteId: N.D.id, ts: N.D.ts, pt: '2026-12-10 14:00', words: ['colour', 'wash'] });
  assert.equal(c.reSeenTs, T(THU, 13, 30), 'seen before he complained again');
  assert.match(c.why, /asks again about 237 · jets \(colour, wash\), after the fix reached him$/);

  const j = by[N.J.id];
  assert.equal(j.fixSha, H('f5'));
  assert.deepEqual([j.liveTs, j.liveDev, j.reSeenTs, j.reSeenBuild], [T(THU, 17, 10), 'pixel10', T(THU, 17, 10), short('b5')]);

  const k = by[N.K.id];
  assert.equal(k.sig, '∗632');
  assert.equal(k.reSeenTs, T(THU, 18, 3), 'attended by the hand action 30 seconds before, in its page session');
  assert.equal(k.link, `${pageUrl}#k=*632&print=kagome`);

  // the notes that could not be placed, and the counts
  const st = items.stats;
  assert.deepEqual({ ...st, warnings: undefined, unplaceable: undefined }, {
    notes: 11, withFix: 8, items: 6, waiting: 2, 'not-live': 1, unseeable: 0, 're-seen': 3, reopened: 1, commits: 7, citing: 6,
    warnings: undefined, unplaceable: undefined,
  });
  assert.deepEqual(st.unplaceable, { notes: 2, noDevice: 1, noView: 1, ids: [N.F.id, N.G.id] });
  assert.deepEqual(st.warnings, []);
  assert.ok(!Object.keys(items).includes('stats'));
  assert.ok(items.every((i) => i.seeable === true), 'every view here is one an episode names');

  // git: one fetch, the commits, one cat-file for every build, one walk, main's head
  assert.deepEqual(calls.map((x) => x[0]), ['fetch', 'log', 'cat-file', 'log', 'rev-parse']);
  const logArgs = calls[1];
  assert.ok(logArgs.includes('origin/main') && logArgs.at(-1) === PAGE_DIR, logArgs.join(' '));
  assert.ok(logArgs.includes(`--since=@${S(NOW - KEEP_DAYS * 86_400_000)}`));
});

test('recheckQueue: the caller\'s own attended marks are used as they are', async () => {
  const { w } = await run();
  const { items } = await run({ episodes: w.episodes.map((e) => ({ ...e, attended: false })) });
  const status = Object.fromEntries(items.map((i) => [i.noteId, i.status]));
  assert.deepEqual(status, { [w.notes.A.id]: 'waiting', [w.notes.B.id]: 'waiting', [w.notes.E.id]: 'waiting', [w.notes.C.id]: 'reopened', [w.notes.J.id]: 'waiting', [w.notes.K.id]: 'waiting' });
  assert.equal(items.stats.waiting, 5);
  // and the caller's episodes are not changed when they had none
  const plain = world().episodes;
  await run({ episodes: plain });
  assert.ok(plain.every((e) => !('attended' in e)));
});

test('recheckQueue: a visit and a matching gesture can be different episodes', async () => {
  const w = world(), note = { ...w.notes.A, category: 'visual', text: 'Scrolling quickly, I see drift.',
    episodeId: 'epA', hints: { act: 'scroll' } };
  const origin = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Safari', act: 'wheel', attended: true };
  const idle = { ...origin, id: 10, build: short('f1'), ts: T(THU, 12, 0), act: 'ambient' };
  const next = { ...idle, id: 11, ts: T(THU, 12, 1), act: 'drag', acts: ['drag', 'wheel'] };
  const check = async (...rows) => (await run({ notes: [note], episodes: [origin, idle, ...rows] })).items[0];
  for (const alt of [{ acts: ['drag'] }, { attended: false }, { browser: 'Chrome' }, { build: origin.build },
    { sig: '2223' }, { devKey: 'ipad' }, { producer: 'agent' }, { producer: 'lab' }]) {
    const r = await check({ ...next, ...alt });
    assert.equal(r.status, 're-seen');
    assert.equal(r.followUp.episodeId, null);
    assert.match(r.why, /No matching wheel/);
  }
  const result = await check(next);
  assert.equal(result.reSeenEpisodeId, 10);
  assert.deepEqual(result.followUp, { action: 'wheel', episodeId: 11, build: next.build });
  assert.match(result.why, /wheel in episode 11/);
});

test('recheckQueue: a previous Riemann hole needs the same pole, print and viewport', async () => {
  const w = world(), view = '** · jets · riemann', url = 'k=**&chart=riemann&print=jets&ball=1_0_0_0&z=2';
  const note = { ...w.notes.A, view, episodeId: 'epA', category: 'visual', symptoms: ['artifacts'],
    text: 'Riemann sphere still has a black hole for Jets view.' };
  const origin = ep('m5', T(THU, 10, 19), short('base0'), view, {
    id: 'epA', chart: 'riemann', url, visiblePanes: 'pattern', vp: '1200x860', browser: 'Chrome', attended: true,
  });
  const next = { ...origin, id: 30, ts: T(THU, 12, 0), build: short('f1') };
  const check = async patch => (await run({ notes: [note], episodes: [origin, { ...next, ...patch }] })).items[0];
  for (const patch of [{ visiblePanes: 'surface' }, { hidden: true }, { url: url.replace('1_0', '0_1') },
    { print: 'clocks' }, { vp: '860x1200' }, { browser: 'Safari' }])
    assert.equal((await check(patch)).status, 'waiting');
  const old = await check({});
  assert.equal(old.status, 're-seen');
  assert.equal(old.measurement.episodeId, null);
  const match = await check({ frames: 0, riemannPole: { v: 1, probes: 4, holes: 2, radius: 8, inner: 1, outer: 75 } });
  assert.equal(match.measurement.episodeId, 30);
  assert.equal(match.measurement.label, 'Riemann pole coverage');
});

test('recheckQueue: a legacy seam report needs a matching Unfold, including the print and slider', async () => {
  const w = world(), view = '∞∞∞ · jets · disc', url = 'k=iii&print=jets&eye=0_1_0&tab=surface&unf=1';
  const note = { ...w.notes.A, view, episodeId: 'epA', category: 'visual', symptoms: ['artifacts'],
    hints: { act: 'unfold' }, text: 'I just unfolded it and the seams are missing.' };
  const origin = ep('m5', T(THU, 10, 19), short('base0'), view, {
    id: 'epA', chart: 'disc', url, mode: 'unfold', act: 'surface-turn', vp: '1200x860', browser: 'Chrome', attended: true,
  });
  const next = { ...origin, id: 30, ts: T(THU, 12, 0), build: short('f1') };
  const check = async patch => (await run({ notes: [note], episodes: [origin, { ...next, ...patch }] })).items[0];
  for (const patch of [{ mode: 'zip' }, { mode: 'surface' }, { url: url.replace('unf=1', 'unf=.003') },
    { url: url.replace('0_1', '1_1') }, { print: 'pebbles' }, { vp: '860x1200' }, { hidden: true }])
    assert.equal((await check(patch)).status, 'waiting');
  const old = await check({});
  assert.equal(old.status, 're-seen');
  assert.equal(old.measurement.episodeId, null);
  const match = await check({ frames: 0,
    unfoldSeams: { v: 1, phase: 3, at: 1000, checks: 1, expected: 8, missing: 0, faint: 0, sampled: 0, weak: 0 } });
  assert.equal(match.measurement.episodeId, 30);
  assert.equal(match.measurement.also[0].episodeId, null);
});

test('recheckQueue: a conformal ring return needs the selected camera and cover even for a legacy report', async () => {
  const w = world(), view = '∞* · jets · ring', url = 'k=i*&chart=ring&print=jets&tc=c3.0.1_t5.0.1&v=1_0_0&z=1';
  const note = { ...w.notes.A, view, episodeId: 'epA', category: 'visual', symptoms: ['broken'],
    text: 'The conformal ring does not match up. The visualization is broken.' };
  const origin = ep('m5', T(THU, 10, 19), short('base0'), view, {
    id: 'epA', chart: 'ring', url, zoom: 1, vp: '1200x860', browser: 'Chrome', visiblePanes: 'pattern', attended: true,
  });
  const next = { ...origin, id: 30, ts: T(THU, 12, 0), build: short('f1') };
  const check = async (patch, report = note) =>
    (await run({ notes: [report], episodes: [origin, { ...next, ...patch }] })).items[0];
  for (const patch of [{ url: url.replace('t5', 't4') }, { url: url.replace('v=1', 'v=2') }, { vp: '860x1200' },
    { chart: 'plane' }, { url: '' }, { visiblePanes: 'surface' }]) assert.equal((await check(patch)).status, 'waiting');
  assert.equal((await check({}, { ...note, episodeId: null })).status, 'waiting');
  const match = await check({});
  assert.equal(match.status, 're-seen');
  assert.equal(match.measurement.episodeId, null);
  assert.equal(match.measurement.also[0].episodeId, null);
});

test('recheckQueue: a spinning Draw ring needs another recording of Play on that ring', async () => {
  const w = world(), view = '22∞ · draw · ring';
  const note = { ...w.notes.A, view, episodeId: 'epA', hints: { act: 'play' },
    text: 'On 22∞ the ring is spinning under the Draw layer and skips.' };
  const origin = ep('m5', T(THU, 10, 19), short('base0'), view,
    { id: 'epA', chart: 'ring', act: 'play', playing: true, attended: true });
  const next = { ...origin, id: 30, ts: T(THU, 12, 0), build: short('f1') };
  const others = [{ ...next, id: 31, chart: 'plane' }, { ...next, id: 32, print: 'rings' },
    { ...next, id: 33, act: 'turn', playing: false }, { ...next, id: 34, act: 'drag', acts: ['play'] },
    { ...next, id: 35, act: 'play-rate' }];
  const check = async (...rows) => (await run({ notes: [note], episodes: [origin, ...others, ...rows] })).items[0];
  assert.equal((await check()).followUp.episodeId, null);
  assert.equal((await run({ notes: [note], episodes: others })).items[0].followUp.episodeId, null);
  assert.deepEqual((await check(next)).followUp, { action: 'play', episodeId: 30, build: next.build });
});

test('recheckQueue: the same iPad model must return, including for a repeat complaint', async () => {
  const w = world(), note = { ...w.notes.B, episodeId: 'epB', text: 'The brass labels collide.' };
  const origin = { ...w.episodes.find(e => e.id === 'epB'), browser: 'Chrome', attended: true };
  const later = { ...origin, id: 20, ts: T(THU, 13, 0), build: short('f2') };
  const repeat = { ...note, id: 'again', ts: T(THU, 13, 2), episodeId: 20, build: later.build };
  for (const devModel of ['M4', 'M1']) {
    const first = { ...origin, devModel };
    const check = async (...rows) => (await run({ notes: [note, repeat], episodes: [first, ...rows] })).items[0];
    const wrong = { ...later, devModel: devModel === 'M4' ? 'M1' : 'M4' };
    for (const other of [wrong, later, { ...later, devModel: 'Split View' }]) {
      const r = await check(other);
      assert.equal(r.status, 'waiting', r.why);
      assert.equal(r.devModel, devModel);
      assert.equal(r.liveTs, later.ts);
    }
    const right = { ...later, devModel };
    assert.equal((await check(right)).status, 'reopened');
    const seen = await check(wrong, { ...right, id: 21, ts: later.ts + 1000 });
    assert.equal(seen.status, 're-seen');
    assert.equal(seen.reSeenEpisodeId, 21);
    assert.ok(seen.why.includes('the ' + devModel + ' iPad at'));
    // A stored model on the note wins even when the recording disagrees.
    const named = await run({ notes: [{ ...note, devModel: wrong.devModel }], episodes: [first, right] });
    assert.equal(named.items[0].status, 'waiting');
    assert.equal(named.items[0].devModel, wrong.devModel);
  }
  const legacy = await run({ notes: [note], episodes: [origin, { ...later, devModel: 'M1' }] });
  assert.equal(legacy.items[0].status, 're-seen');
  assert.equal(legacy.items[0].devModel, undefined);
});

test('recheckQueue: a nearby original outside the named view cannot be verified by returning there', async () => {
  const w = world(), origin = w.episodes.find(e => e.id === 'epA');
  const later = { ...origin, id: 23, ts: T(THU, 12, 0), build: short('f1') };
  const check = async namedViewParts => (await run({ notes: [{ ...w.notes.A, episodeId: 'epA', namedViewParts }],
    episodes: [origin, later] })).items;
  for (const parts of [{ sig: '642' }, { chart: 'stereo' }, { print: 'scrolls' }]) {
    const items = await check(parts);
    assert.equal(items.length, 0);
    assert.equal(items.stats.unplaceable.noView, 1);
  }
  assert.equal((await check({ sig: '3333', print: 'jets' }))[0].status, 're-seen');
});

test('a confirmed fullscreen Pattern is the same drawing for figure and rim checks', async () => {
  const w = world();
  for (const [symptom, text] of [
    ['disc-rim-gap', 'On Scrolls a strip opens around the edge of the disc while rotating.'],
    ['figure-loss', 'The Scrolls appear and disappear while rotating.'],
  ]) {
    const n = { ...w.notes.A, episodeId: 'epA', category: 'visual', symptoms: [symptom], hints: { act: 'rotate' },
      text, view: '3333 · scrolls' };
    const e = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Chrome', chart: 'disc', attended: true, frames: 60,
      print: 'scrolls', mode: 'pattern', act: 'turn', url: 'k=3333&print=scrolls' };
    const full = { mode: 'full', fullPattern: true };
    const later = { ...e, id: 24, ts: T(THU, 12, 19), build: short('f1'), anom: ['disc-rim-gap'],
      rimGap: { source: 'scrolls', gapPx: 3 }, figureChecks: 4 };
    const check = async (original, seen) => (await run({ notes: [n], episodes: [original, seen] })).items[0];
    for (const [first, next] of [[e, { ...later, ...full }], [{ ...e, ...full }, later]]) {
      const item = await check(first, next);
      assert.equal(item.measurement.episodeId, 24);
      if (symptom === 'disc-rim-gap') assert.match(item.measurement.detail, /moving gap 3 CSS px/);
    }
    for (const patch of [{ fullPattern: false }, { mode: 'surface' }, { surfaceMixed: true },
      { print: 'clocks' }, { chart: 'klein' }, { browser: 'Safari' }])
      assert.equal((await check(e, { ...later, ...full, ...patch })).status, 'waiting');
  }
});

test('a settled cut check must see the named handle in the selected cut, even after the last draw', async () => {
  const w = world();
  const n = { ...w.notes.A, episodeId: 'epA', category: 'visual', symptoms: ['cut-band'], hints: { act: 'cut' },
    text: 'Two highlighted bands on the handle are jagged on the inside edge.' };
  const original = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Chrome', chart: 'disc', attended: true,
    mode: 'surface', act: 'cut', decomposing: true, url: 's=aA' };
  const cutBands = { checked: 2, jagged: 0, handleEnds: 2, jaggedEnds: 0, maxPx: 0 };
  const row = { ...original, id: 24, ts: T(THU, 12, 19), build: short('f1'), act: 'ambient', acts: [], frames: 0, cutBands };
  const check = async (...extras) => (await run({ notes: [n], episodes: [original, ...extras] })).items[0];
  for (const bad of [{ cutBands: null }, { cutBands: { ...cutBands, handleEnds: 0 } },
    { cutBands: { ...cutBands, selection: 'bB' } }, { cutBands: { ...cutBands, selection: null } },
    { acts: ['cut-select'] },
    { url: 's=d' }, { hidden: true }, { surfaceMixed: true }, { focused: false }, { decomposing: false }]) {
    const r = await check({ ...row, ...bad });
    assert.equal(r.measurement?.episodeId ?? null, null);
  }
  const movedOn = await check({ ...row, url: 's=bB', acts: ['cut-select'], cutBands: { ...cutBands, selection: 'aA' } });
  assert.match(movedOn.measurement.detail, /sampled s=aA/);
  const quiet = await check(row);
  assert.equal(quiet.followUp.episodeId, null);
  assert.equal(quiet.measurement.episodeId, 24);
  for (const mode of ['pattern', 'full']) {
    const split = await check({ ...row, mode, vp: '1440x900', surfaceView: 'figure' });
    assert.equal(split.measurement.episodeId, 24);
  }
  assert.match(quiet.measurement.detail, /handle ends 0\/2/);
  const warning = await check(row, { ...row, id: 25, ts: row.ts + 1500,
    cutBands: { ...cutBands, jagged: 1, jaggedEnds: 1, maxPx: 0.37 } });
  assert.equal(warning.measurement.episodeId, 25);
  assert.match(warning.measurement.detail, /handle ends 1\/2.*0.37 CSS px/);
});

test('recheckQueue: a return to 642 on iPad Chrome needs the reported mouse drag to check timing', async () => {
  const w = world(), note = { ...w.notes.B, episodeId: 'epB', category: 'jerk', hints: { act: 'pointer' },
    view: '642 · jets', text: 'On my iPad in Chrome moving 642 with my mouse is obviously slow.' };
  // The named mouse predates the trace identifying the input on the original drag.
  const original = ep('ipad', T(THU, 10, 44), note.build, note.view,
    { id: 'epB', attended: true, browser: 'Chrome', devModel: 'M4' });
  const later = { ...original, id: 21, ts: T(THU, 13, 0), build: short('f2') };
  const check = async (...rows) => (await run({ notes: [note], episodes: [original, ...rows] })).items[0];
  const mouse = { ...later, id: 22, ts: later.ts + 1000, dragInputs: ['mouse'] };
  for (const alt of [{}, { dragInputs: ['touch'] }, { dragInputs: ['pen'] }, { act: 'wheel' },
    { act: 'turn' }, { frames: 0, dragInputs: ['mouse'] }]) {
    const r = await check({ ...later, ...alt }, { ...mouse, devModel: 'M1' });
    assert.equal(r.status, 're-seen');
    assert.equal(r.followUp.action, 'mouse drag');
    assert.equal(r.followUp.episodeId, null);
  }
  const r = await check(later, mouse);
  assert.equal(r.reSeenEpisodeId, 21);
  assert.equal(r.followUp.episodeId, 22);
  const compare = async (devModel, next = {}) => {
    const rows = [original, { ...mouse, dragSubmitMs: { mouse: 28 } }].map(e => ({ ...e, devModel, chart: 'disc' }));
    Object.assign(rows[1], next);
    return (await run({ notes: [{ ...note, symptoms: ['slow'] }], episodes: rows })).items[0];
  };
  assert.equal((await compare('M4')).measurement.episodeId, 22);
  const response = { dragInputs: undefined, dragSubmitMs: undefined, dragResponseOnlyMs: { mouse: 90, touch: 105 },
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } };
  const only = await compare('M4', response);
  assert.equal(only.followUp.episodeId, null);
  assert.equal(only.measurement.episodeId, null);
  assert.deepEqual(only.measurement.responseOnly, { episodeId: 22, build: short('f2'), load: 'pressure', input: 'mouse', ms: 90 });
  assert.deepEqual(only.returnLoads, [{ episodeId: 22, ...response.loadContext }]);
  const both = await compare('M4', { dragResponseOnlyMs: { mouse: 0 } });
  assert.equal(both.measurement.episodeId, 22);
  assert.match(both.measurement.detail, /28 ms/);
  assert.equal(both.measurement.responseOnly.ms, 0);
  const early = await compare('M4', { ...response, frames: 0 });
  assert.equal(early.followUp.episodeId, null);
  assert.equal(early.measurement.episodeId, null);
  assert.deepEqual(early.measurement.responseOnly, only.measurement.responseOnly);
  for (const bad of [{ frames: -1 }, { hidden: true }, { focused: false }, { surfaceMixed: true },
    { dragResponseOnlyMs: { pen: 40 } }, { browser: 'Safari' }, { devModel: 'M1' }, { producer: 'lab' }]) {
    assert.equal((await compare('M4', { ...response, ...bad })).measurement?.responseOnly, undefined);
  }
  assert.equal((await compare(null, response)).measurement.responseOnly, undefined);
  assert.equal((await compare('M4', { devModel: 'M1' })).status, 'waiting');
  assert.equal((await compare(null)).measurement.episodeId, null);
});

test('recheckQueue: preserve a recorded turn and a known drag input without guessing on old recordings', async () => {
  const w = world(), origin = { ...w.episodes.find(e => e.id === 'epA'), attended: true };
  const later = { ...origin, id: 30, ts: T(THU, 12, 0), build: short('f1') };
  const check = async (act, source, candidate) => {
    const note = { ...w.notes.A, episodeId: 'epA', hints: { act }, text: 'The picture stutters.' };
    const episodes = [{ ...origin, ...source }, { ...later, ...candidate }];
    return (await run({ notes: [note], episodes })).items[0].followUp;
  };
  for (const alt of [{ act: 'drag' }, { act: 'return' }, { act: 'drag', acts: ['turn'] }]) {
    assert.equal((await check('rotate', { act: 'turn' }, alt)).episodeId, null);
  }
  assert.equal((await check('rotate', { act: 'turn' }, { act: 'turn' })).episodeId, 30);
  assert.equal((await check('rotate', {}, {})).episodeId, 30);
  assert.equal((await check('drag', { dragInputs: ['pen'] }, { dragInputs: ['touch'] })).episodeId, null);
  assert.equal((await check('drag', {}, {})).episodeId, 30);
  assert.equal((await check('drag', {}, { dragResponseOnlyMs: { touch: 90 } })).episodeId, null);
});

test('recheckQueue: first visit, gesture and usable meter readings are three distinct observations', async () => {
  const w = world();
  const dye = JSON.parse(readFileSync(join(ROOT, 'fixtures/jet-motion.json'), 'utf8'));
  const cases = [
    ['Play jump', 'visual', ['jumps'], 'play', { act: 'play' }, { playHold: { durationMs: 115, heldFrames: 7 } }, /115 ms/],
    ['Play bar', 'jerk', ['skips', 'missed-by-meter'], 'play', { act: 'play', skips: 0 },
      { skipMeter: { mode: 'on', account: 3, pendingMs: 120, writes: 0 } }, /pending 120 ms/],
    ['counter', 'jerk', ['skips', 'missed-by-meter'], null, { skipMeter: { mode: 'off', account: 2 } },
      { skipMeter: { mode: 'on', account: 2, canvas: 0, writes: 0 } }, /canvas 0/],
    ['fixed dye', 'jerk', ['simulation-speed'], 'scroll', { act: 'wheel', zoom: 1, chart: 'projdisc', jetsLook: 'glow',
      jetMotion: { ...dye, pairs: 0, travelPx: 0, observedMs: 0, patches: 0 } },
      { act: 'ambient', jetMotion: dye }, /12\.5 CSS px\/s/],
    ['mouse', 'jerk', ['slow'], 'pointer', { dragInputs: ['mouse'], dragSubmitMs: { touch: 3 } },
      { dragSubmitMs: { mouse: 17 } }, /17 ms/],
    ['holds', 'jerk', ['jerk'], null, { presentation: { pending: 1, pairs: 0 } },
      { presentation: { pairs: 2, held: 1, lost: 0 } }, /1 held/],
    ['Scrolls', 'visual', ['figure-loss'], 'scroll', { act: 'wheel', print: 'scrolls', copyChecks: 3, unalignedChecks: 3 },
      { figureChecks: 4, layoutChecks: 1 }, /4 figure checks/],
    ['the bottom is cut off in the half-plane', 'visual', ['clipped'], null, { surfaceViewportFits: 3, vp: '1841x1474' },
      { patternViewportFits: 2 }, /successful CSS fit checks at sampled instants · 2/],
    ['alias', 'visual', ['surface-alias'], 'rotate', { act: 'turn', mode: 'surface', surfaceView: 'figure',
      surfaceAliasQueued: 3, surfaceAliasChecks: 0, surfaceAliasRisks: 0 },
      { surfaceAliasChecks: 2, surfaceAliasRisks: 1 }, /2\/3 crops read/],
  ];
  for (const [text, category, symptoms, act, base, measured, detail] of cases) {
    const n = { ...w.notes.A, episodeId: 'epA', category, symptoms, hints: { act }, text };
    const original = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Chrome', chart: 'disc', attended: true, ...base };
    const load = cpuPeak => ({ v: 1, cpuStatus: 'observed', cpuPeak });
    const row = (id, fields) => ({ ...original, id, ts: T(THU, 12, id), build: short('f1'), loadContext: load('nominal'), ...fields });
    const first = row(1, {});
    const check = async (...extras) => (await run({ notes: [n], episodes: [original, first, ...extras] })).items[0];
    const wrong = [{ hidden: true }, { focused: false }, { frames: 0 }, { attended: false }, { browser: 'Safari' },
      { devKey: 'ipad' }, { chart: 'lambert' }, { surfaceMixed: true }, { build: original.build }, { producer: 'lab' }];
    if (act && text !== 'fixed dye') wrong.push({ act: 'idle' });
    if (text === 'fixed dye') {
      wrong.push({ zoom: 2 }, { jetsZoomChanged: true }, { jetsLook: 'fill' }, { url: 'visc=1' });
      for (const tuning of [{ act: 'visc' }, { acts: ['wheel', 'visc'] }]) {
        const mixed = row(2, { ...measured, ...tuning }), stable = row(3, measured);
        assert.equal((await check(mixed)).measurement.episodeId, null);
        assert.equal((await check(mixed, stable)).measurement.episodeId, stable.id);
        const result = await run({ notes: [n], episodes: [{ ...original, ...tuning }, first, stable] });
        assert.equal(result.items[0].measurement.episodeId, null);
      }
    }
    const missing = await check(...wrong.map((f, i) => row(i + 2, { ...measured, ...f })));
    assert.equal(missing.measurement?.episodeId, null, text);
    const high = row(20, { ...measured, loadContext: load('critical') });
    assert.equal((await check(high)).measurement?.load, 'pressure', text);
    const result = await check(high, row(21, measured));
    assert.equal(result.reSeenEpisodeId, 1, text);
    if (act) assert.equal(result.followUp.episodeId, 1, text);
    assert.equal(result.measurement.episodeId, 21, text);
    assert.equal(result.measurement.load, 'lower', text);
    assert.match(result.measurement.detail, detail, text);
    const signals = {
      alias: { surfaceAliasChecks: 2, surfaceAliasRisks: 0 },
      holds: { presentation: { pairs: 3, held: 0, lost: 0 } },
      'Play jump': { playBoundary: { before: 1, atMs: 10 }, skips: 1 },
    };
    if (signals[text]) {
      const compared = await check(high, row(21, signals[text]));
      assert.equal(compared.measurement.episodeId, 20);
      assert.equal(compared.measurement.comparison.episodeId, 21);
      assert.equal(compared.measurement.load, 'pressure');
      assert.deepEqual(compared.returnLoads.map(c => [c.episodeId, c.cpuPeak]),
        [[1, 'nominal'], [20, 'critical'], [21, 'nominal']]);
    }
    if (text === 'Scrolls') {
      const pop = await check(row(21, measured), row(22, { popKinds: { 'scrolls-copies': 3 } }));
      assert.match(pop.measurement.detail, /scrolls-copies ×3/);
      assert.equal(pop.measurement.episodeId, 22);
    }
    if (symptoms.includes('clipped')) {
      const clip = pane => row(22, { anom: ['viewport-clip'], viewportClips: [{ pane, edge: 'bottom', bottomPx: 7 }] });
      assert.equal((await check(clip('surface'))).measurement.episodeId, null);
      assert.equal((await check(row(21, measured), clip('pattern'))).measurement.episodeId, 22);
    }
  }
});

test('a Play complaint can have separate counter, camera and browser readings under different loads', async () => {
  const w = world(), n = { ...w.notes.A, episodeId: 'epA', hints: { act: 'play' }, meterMissedClaim: true,
    text: 'It jerks during Play and the skips are not updating.', symptoms: ['overlay', 'jerk', 'skips', 'missed-by-meter'] };
  const origin = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Safari', chart: 'disc', attended: true, act: 'play' };
  const row = (id, cpuPeak, data) => ({ ...origin, id, ts: T(THU, 12, id), build: short('f1'),
    loadContext: cpuPeak && { v: 1, cpuStatus: 'observed', cpuPeak }, ...data });
  const readings = async (note, ...later) => {
    const [r] = (await run({ notes: [note], episodes: [origin, ...later] })).items;
    const m = r.measurement;
    return m ? [m, ...(m.also || [])] : [];
  };
  const counter = row(1, 'fair', { skipMeter: { mode: 'on', account: 7, canvas: 7, writes: 0 } });
  const hold = row(2, 'critical', { playHold: { durationMs: 123, heldFrames: 7 },
    skips: 2, playBoundary: { before: 1, atMs: 30 } });
  const frames = row(3, null, { skips: 0, presentation: { pairs: 20, held: 2, lost: 1, pending: 3, gaps: 1, missing: 2 } });
  const compare = row(4, 'nominal', { skips: 0, playBoundary: { before: 0, atMs: 12 } });
  const delayed = row(5, 'critical', { skipMeter: { mode: 'on', account: 9, canvas: 8, pendingMs: 76, writes: 0 } });
  const result = await readings(n, counter, hold, frames, compare, delayed);
  assert.deepEqual(result.map(m => [m.label, m.episodeId, m.load, m.comparison?.episodeId]), [
    ['visible skip counter', 5, 'pressure', 1], ['Play timing', 2, 'pressure', 4], ['paired browser timestamps', 3, 'unknown', undefined],
  ]);
  assert.match(result[1].detail, /123 ms.*1 skip.*before/);
  assert.match(result[2].detail, /2 held.*2 missing.*3 pending/);
  const drag = { ...hold, act: 'drag', playing: true, acts: ['play', 'drag'] };
  const partial = await readings(n, frames, drag, { ...hold, id: 9, act: 'play-rate', playing: true });
  assert.deepEqual(partial.map(m => m.episodeId), [null, null, 3], 'browser timing cannot fill either other reading');
  const receipt = row(6, 'nominal', { act: 'ambient', frames: 0,
    skipMeter: { mode: 'on', writes: 0, account: 9, canvas: 9, carriedWaitMs: 154 } });
  const after = await readings(n, delayed, receipt);
  assert.deepEqual(after.map(m => m.episodeId), [5, 6, null, null]);
  assert.equal(after[0].comparison, undefined, 'the later submission is not a quieter Play trial');
  assert.equal(after[0].load, 'pressure');
  assert.equal(after[1].load, 'lower');
  assert.match(after[1].detail, /154 ms total.*receiving window.*Gesture and display time unknown/);
  const carried = { ...receipt, act: 'play', frames: 30 };
  const earlier = row(7, 'nominal', {
    skipMeter: { mode: 'on', account: 9, canvas: 8, writes: 0, pendingFromEarlier: true, pendingMs: 900 },
  });
  const separate = await readings(n, delayed, earlier, carried);
  assert.deepEqual(separate.map(m => m.episodeId), [5, 6, 7, null, null]);
  assert.equal(separate[0].comparison, undefined);
  assert.equal(separate[0].longestWait, undefined);
  assert.match(separate[2].detail, /at least 900 ms.*receiving window.*Gesture unknown/);
  const ownWrites = await readings(n, { ...carried, skipMeter: { ...carried.skipMeter, writes: 1, maxWaitMs: 23 } });
  assert.match(ownWrites[0].detail, /23 ms/);
  assert.doesNotMatch(ownWrites[0].detail, /154 ms/);
  assert.match(ownWrites[1].detail, /154 ms total/);
  const noPlay = await readings(n, receipt);
  assert.deepEqual(noPlay.map(m => m.episodeId), [null, 6, null, null]);
  for (const other of [{ browser: 'Chrome' }, { hidden: true }, { focused: false }, { producer: 'lab' }])
    assert.equal((await readings(n, delayed, { ...receipt, ...other })).length, 3);
  for (const symptoms of [['skips'], ['jitter', 'skips'], ['jerk'], ['jumps']]) {
    const r = await readings({ ...n, symptoms, category: symptoms.includes('jumps') ? 'visual' : 'jerk' }, frames, counter, hold);
    assert.deepEqual(r.map(m => m.episodeId), [1, 2, 3]);
  }
  for (const symptoms of [['figure-loss', 'jumps'], ['pops', 'jumps']]) {
    const r = await readings({ ...n, symptoms, category: 'visual' }, frames, counter, hold);
    assert.ok(!r.some(m => m.label === 'Play timing' || m.label === 'visible skip counter'));
  }
  const dye = await readings({ ...n, symptoms: ['simulation-speed', 'slow', 'skips'] }, frames, counter, hold);
  assert.deepEqual(dye.map(m => m.label), ['fixed-camera Jets motion']);
});

test('a later Time + Color switch has its own layout reading, including with zero frames', async () => {
  const w = world(), n = { ...w.notes.A, episodeId: 'epA', category: 'visual', hints: { act: 'tc-tab' },
    text: 'The Time and Color tabs jump up and down.', symptoms: ['jumps', 'tc-tab-jump'], caught: 'no' };
  const origin = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Chrome', chart: 'disc', attended: true, act: 'play' };
  const draw = { ...origin, id: 2, ts: T(THU, 12, 1), build: short('f1'), frames: 90, anom: ['visual-stall'] };
  const still = { ...draw, id: 3, ts: T(THU, 12, 2), act: 'tc-tab', anom: [], frames: 0 };
  const check = async extra => (await run({ notes: [n], episodes: [origin, draw, { ...still, ...extra }] })).items[0];
  const missing = await check({});
  assert.equal(missing.followUp.episodeId, 3);
  assert.equal(missing.measurement.episodeId, null);
  for (const jumps of [0, 1]) {
    const tcTabs = { checked: 2, jumps, maxPx: 22 * jumps };
    const hit = await check({ tcTabs });
    assert.equal(hit.measurement.episodeId, 3);
    assert.ok(hit.measurement.detail.includes(jumps + ' of 2 switches'));
    assert.equal(hit.measurement.also, undefined);
    assert.equal((await check({ tcTabs, hidden: true })).measurement.episodeId, null);
  }
  assert.equal(n.caught, 'no');
});

test('a settled clip confirms only the reported pane and edge, never the accompanying motion', async () => {
  const w = world(), n = { ...w.notes.A, episodeId: 'epA', hints: { act: 'scroll' },
    text: 'Scrolling is slow and the bottom of the pattern is cut off.', symptoms: ['slow', 'clipped'] };
  const origin = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Chrome', chart: 'disc', attended: true, act: 'wheel', vp: '1841x1474' };
  const alert = { ...origin, id: 2, ts: T(THU, 12, 2), build: short('f1'), frames: 0, act: 'ambient',
    anom: ['viewport-clip'], presentation: { pairs: 2, held: 2, lost: 0 }, patternViewportFits: 2 };
  const clip = { pane: 'pattern', edge: 'bottom', bottomPx: 21 };
  const check = async (viewportClips, extra) => (await run({ notes: [n],
    episodes: [origin, { ...alert, viewportClips, ...extra }] })).items[0];
  const hit = await check([clip]);
  assert.equal(hit.measurement.episodeId, 2);
  assert.equal(hit.measurement.also[0].episodeId, null);
  assert.equal(hit.followUp.episodeId, null);
  for (const other of [[], [{ pane: 'pattern' }], [{ ...clip, pane: 'surface' }], [{ ...clip, bottomPx: -21 }], [{ pane: 'pattern', edge: 'top' }]]) {
    assert.equal((await check(other)).measurement.episodeId, null);
  }
  assert.equal((await check([clip], { hidden: true })).measurement.episodeId, null);
  assert.equal((await check([clip], { frames: 120 })).measurement.also[0].episodeId, null);
});

test('a different layout can establish a visit and gesture without answering the original clipping report', async () => {
  const w = world(), n = { ...w.notes.A, episodeId: 'epA', category: 'visual', hints: { act: 'scroll' },
    text: 'While scrolling in the half-plane the bottom of the pattern is cut off.', symptoms: ['clipped'] };
  const original = { ...w.episodes.find(e => e.id === 'epA'), browser: 'Chrome', chart: 'uhp',
    attended: true, act: 'wheel', vp: '1841x1474', framed: false };
  const visit = (id, fields) => ({ ...original, id, ts: T(THU, 12, id), build: short('f1'), patternViewportFits: 3,
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'nominal' }, ...fields });
  const check = async (...rows) => (await run({ notes: [n], episodes: [original, ...rows] })).items[0];
  const resized = visit(1, { vp: '800x600' });
  const hit = await check(resized);
  assert.equal(hit.reSeenEpisodeId, 1);
  assert.equal(hit.followUp.episodeId, 1);
  assert.equal(hit.measurement.episodeId, null);
  assert.equal(hit.measurement.also[0].episodeId, 1);
  assert.match(hit.measurement.also[0].detail, /800×600.*1841×1474/);
  const measured = visit(2, { vp: '1841×1474', loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } });
  const result = await check(resized, measured);
  assert.equal(result.measurement.episodeId, 2);
  assert.equal(result.measurement.load, 'pressure');
  assert.equal(result.measurement.also[0].episodeId, 1);
  assert.match(result.measurement.detail, /1841×1474 CSS px/);
});

test('recheckQueue: keep a high-pressure visit visible and prefer measured lower pressure for the gesture', async () => {
  const w = world(), note = { ...w.notes.A, episodeId: 'epA', hints: { act: 'drag' } };
  const observed = cpuPeak => ({ v: 1, cpuStatus: 'observed', cpuPeak });
  const original = { ...w.episodes.find(e => e.id === 'epA'), attended: true, loadContext: observed('nominal') };
  const later = (id, loadContext) => ({ ...original, id, ts: T(THU, 12, id), build: short('f1'), loadContext });
  const check = async (...rows) => (await run({ notes: [note], episodes: [original, ...rows] })).items[0];
  const busy = later(1, observed('critical')), stale = later(2, { ...observed('nominal'), cpuStatus: 'stale' });
  const only = await check(busy, stale, later(3, undefined), { ...later(4, observed('fair')), act: 'play' });
  assert.equal(only.status, 're-seen');
  assert.equal(only.reSeenLoad, 'pressure');
  assert.equal(only.followUp.episodeId, 1);
  assert.equal(only.followUp.load, 'pressure');
  assert.equal((await check(stale)).followUp.load, 'unknown');
  const r = await check(busy, stale, later(3, observed('fair')), later(4, observed('nominal')));
  assert.equal(r.reSeenEpisodeId, 1);
  assert.equal(r.followUp.episodeId, 3);
  assert.equal(r.followUp.load, 'lower');
  assert.equal(r.reSeenLoad, 'pressure');
  const first = { v: 1, cpuStatus: 'blocked', lagSamples: 4, lagLate: 1, lagMaxMs: 128 };
  const blocked = await check(later(1, { ...first, cpuPeak: 'nominal', privateValue: 'never copy' }),
    stale, later(3, observed('fair')), later(4, observed('critical')));
  assert.equal(blocked.reSeenLoad, 'unknown');
  assert.equal(blocked.followUp.episodeId, 3);
  assert.deepEqual(blocked.returnLoads, [{ episodeId: 1, ...first }, { episodeId: 3, ...observed('fair') }]);
});

test('recheckQueue: the same print on a different pane cannot verify the reported view', async () => {
  const w = world(), note = { ...w.notes.A, episodeId: 'epA' };
  for (const mode of ['pattern', 'surface', 'unfold', 'zip', 'draw', 'pan', 'full']) {
    const base = { ...w.episodes.find(e => e.id === 'epA'), mode };
    const later = { ...base, id: 'later', build: short('f1'), ts: T(THU, 12, 0) };
    const check = async m => (await run({ notes: [note], episodes: [base, { ...later, mode: m }] })).items[0].status;
    assert.equal(await check(mode === 'surface' ? 'pattern' : 'surface'), 'waiting', mode);
    assert.equal(await check(null), 'waiting', mode);
    assert.equal(await check(mode), 're-seen', mode);
  }
});

test('recheckQueue: returning to the same Surface drawing counts at another angle, another drawing does not', async () => {
  const w = world(), note = { ...w.notes.A, episodeId: 'epA' };
  const origin = { ...w.episodes.find(e => e.id === 'epA'), sig: '×', mode: 'surface',
    url: 'k=x&print=jets&tab=surface&sv=roman&eye=0_0_1' };
  const later = { ...origin, id: 'later', build: short('f1'), ts: T(THU, 12, 0) };
  const check = async alt => (await run({ notes: [note], episodes: [origin, { ...later, ...alt }] })).items[0];
  for (const alt of [{ surfaceView: 'boy' }, { url: 'k=x&tab=surface' }, { decomposing: true },
    { mode: 'pattern' }, { surfaceMixed: true }]) assert.equal((await check(alt)).status, 'waiting');
  const returned = await check({ url: 'k=x&tab=surface&sv=roman&eye=1_0_1' });
  assert.equal(returned.status, 're-seen');
  assert.equal(returned.surfaceView, 'roman');
  assert.match(returned.link, /sv=roman/);
});

test('recheckQueue: a dirty build, other browser, different chart and public visitor cannot verify a reported fix', async () => {
  const w = world(), note = w.notes.A;
  const origin = w.episodes.find(e => e.id === 'epA');
  const base = { ...origin, chart: 'uhp', browser: 'Safari', url: 'k=3333&print=jets&chart=uhp' };
  const later = { ...base, id: 'later', build: short('f1'), ts: T(THU, 12, 0) };
  const check = async (...rows) => (await run({ notes: [note], episodes: [base, ...rows] })).items[0];
  for (const alt of [{ build: short('f1') + '@dirty' }, { devKey: 'other' }]) {
    const got = await check({ ...later, ...alt });
    assert.equal(got.status, 'waiting');
    assert.equal(got.liveTs, null);
  }
  for (const alt of [{ browser: 'Chrome' }, { chart: 'disc' }]) {
    const got = await check({ ...later, ...alt });
    assert.equal(got.status, 'waiting');
    assert.equal(got.liveTs, later.ts);
  }
  assert.equal((await check(later)).status, 're-seen');
});

test('recheckQueue: notes older than 14 days are left out, and with none left git is not asked', async () => {
  const calls = [];
  const { items } = await run({ now: T('2026-12-26', 12, 0), calls });
  assert.deepEqual([...items], []);
  assert.equal(items.stats.notes, 0);
  assert.deepEqual(calls, []);
});

test('recheckQueue: no fix cites any note; fetch: false asks no fetch', async () => {
  const calls = [];
  const lone = [note(FRI, 9, 9, 9, { devKey: 'm5', view: '3333 · jets' })];
  const { items } = await run({ notes: lone, fetch: false, calls });
  assert.deepEqual([...items], []);
  assert.equal(items.stats.withFix, 0);
  assert.deepEqual(calls.map((x) => x[0]), ['log']);
});

test('recheckQueue: the link never carries the page\'s persisting settings', async () => {
  const w = world();
  const episodes = w.episodes.map((e) => (e.id === 'epB' ? { ...e, url: '#k=2223&device=ipad&print=chain&skiplog=off&z=2' } : e));
  const { items } = await run({ episodes, notes: [w.notes.B] });
  assert.equal(items[0].link, `${APP.pageUrl}#k=2223&print=chain&z=2`);
});

test('recheckQueue: a view known only from the note\'s words gives an address made from it', async () => {
  const { w } = await run();
  const notes = [{ ...w.notes.B, episodes: [] }];
  const { items } = await run({ notes });
  assert.equal(items.length, 1);
  assert.equal(items[0].link, `${APP.pageUrl}#k=2223&print=chain`);
});

test('recheckQueue: a live fix in a view no episode names cannot be re-seen, and says why', async () => {
  const w = world();
  // B's note, spoken in a view the telemetry never names (an older name of it), with no episode of its own
  const notes = [{ ...w.notes.B, view: '2223• · chain', episodes: [] }];
  const { items } = await run({ notes });
  assert.equal(items.length, 1);
  const [b] = items;
  assert.deepEqual([b.status, b.seeable, b.liveTs], ['waiting', false, T(THU, 13, 0)]);
  assert.match(b.why, /cannot be re-seen: no episode of the last 14 days, on any device, names the view 2223•/);
  assert.equal(items.stats.unseeable, 1);
  // the same note in a view the telemetry names can be
  const { items: named } = await run({ notes: [{ ...w.notes.B, episodes: [] }] });
  assert.deepEqual([named[0].status, named[0].seeable], ['waiting', true]);
  assert.equal(named.stats.unseeable, 0);
});

test('a fast return cannot hide a longer wait on a matching visit or borrow its CPU pressure', async () => {
  const { returnReading } = await import('../lib/score.mjs');
  const w = world();
  const counter = maxWaitMs => ({ skipMeter: { mode: 'on', account: 5, canvas: 5, writes: 1, maxWaitMs } });
  const pending = pendingMs => ({ skipMeter: { mode: 'on', account: 5, canvas: 1, writes: 0, pendingMs } });
  const receipt = carriedWaitMs => ({ act: 'ambient', frames: 0, skipMeter: { mode: 'off', account: 5, writes: 0, carriedWaitMs } });
  const hold = durationMs => ({ playHold: { durationMs, heldFrames: 6 } });
  const mouse = ms => ({ dragInputs: ['mouse'], dragSubmitMs: { mouse: ms } });
  const intervals = intMax => ({ intMax, verySlowF: 0, frames: 90, drawHz: 60 });
  for (const [label, fields] of [
    ['visible skip counter', counter], ['visible skip counter', pending],
    ['counter submission across recordings', receipt], ['Play timing', hold],
    ['mouse drag timing', mouse], ['page draw intervals', intervals],
  ]) {
    const act = fields === mouse ? 'drag' : 'play';
    const n = { ...w.notes.A, episodeId: 'epA', hints: { act }, category: 'jerk',
      symptoms: ['jerk', 'slow', 'skips', 'missed-by-meter'], meterMissedClaim: true,
      text: fields === mouse ? 'My mouse drag is slow' : 'Play jerks and the counter lags' };
    const original = { ...w.episodes.find(e => e.id === 'epA'), act, browser: 'Chrome', chart: 'disc', attended: true };
    const row = (id, ms, cpuPeak, more) => ({ ...original, id, ts: T(THU, 12, id), build: short('f1'),
      loadContext: cpuPeak ? { v: 1, cpuStatus: 'observed', cpuPeak } : { v: 1, cpuStatus: 'unsupported' },
      ...fields(ms), ...more });
    const select = async (...rows) => {
      const [r] = (await run({ notes: [n], episodes: [original, ...rows] })).items;
      const m = [r.measurement, ...(r.measurement?.also || [])].find(m => m?.label === label);
      assert.ok(m, label);
      return { m, r };
    };
    const quick = row(1, 10, 'nominal');
    const { m, r } = await select(quick, row(2, 312, 'critical'), row(3, 110, null),
      row(4, 901, 'fair', { hidden: true }), row(5, 902, 'fair', { browser: 'Safari' }),
      row(6, 905, 'fair', { producer: 'lab' }), row(7, 900, 'fair', { chart: 'stereo' }));
    const shown = [m, m.comparison, m.longestWait].filter(Boolean);
    const peak = shown.find(x => x.episodeId === 2);
    assert.equal(peak?.load, 'pressure', label);
    assert.match(peak.detail, /312 ms/);
    assert.ok(r.returnLoads.some(c => c.episodeId === 2 && c.cpuPeak === 'critical'), label);
    assert.match(returnReading(r), /episode 2 on .*critical CPU pressure.*312 ms/i);
    assert.doesNotMatch(returnReading(r), /90[0-9] ms/);
    const later = await select(quick, row(2, 450, null));
    assert.match(returnReading(later.r), /episode 2 on .*CPU pressure unknown.*450 ms/i);
    const same = await select(quick, row(2, 10, 'critical'));
    assert.equal(same.m.longestWait, undefined);
    const alone = await select(row(2, 312, 'critical'));
    assert.equal(alone.m.longestWait, undefined);
  }
});
