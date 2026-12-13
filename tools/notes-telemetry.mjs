#!/usr/bin/env node
// notes-telemetry.mjs — each spoken note of his for this page, with the telemetry episodes around it.
//
// His word of Fri 11 Dec 2026: "the voice notes will now be prefixed with 'requests for Orbiflow', the voice notes
// need to be linked with telemetry." He opens them with "feedback" (his word of Sat 12 Dec 2026: "The feedback is
// sufficient"); which clips count is isForPage in lib/notes-telemetry.mjs. Give this the reader's output for a day
// and it prints, for every clip that begins as a note for the page, an entry for REQUESTS.md: the time, his words,
// and what the page had told the collector within four minutes of them. For each view: device, build (and how it
// stood against the build that was live when he spoke), surface, print, chart, zoom, skips, pops, ghosts, the
// grade the bar showed, who was at it (the last input before an episode ended, Play watched with none, no input for a
// while, or what its actions say), and under it the meter (skips per 1000 frames and how they were counted, fps, the
// screen's and the drawn rate, the p95 frame interval, the frames counted as ghosted), Play and its rate, the anomaly
// kinds, the tier changes, the presses that did nothing (a no-op press by its control), and the tab's transport counts
// so far (episodes the collector refused, the page dropped, failed, or the sample left out; the time sends were held).
// Under one view, its worst episode (the highest skips per 1000 frames of 300 or more, from the gesture his words name
// when one does, and near his words when one ran then) with the command that replays it, and its slowest where that is
// another; the view is the first his words name, else the first a hand was on, else the first Play was watched in.
// Then, device by device, how many episodes the kept ones say the collector thinned before them (a busy stranger's,
// with no hand on them): a device's count and never a view's, which may reach before these minutes. For
// the nearest episode the same from its own row and its full record (the bar's line, Play's steps, tier events, the
// presses' labels, script errors, the transport), whose device it is when his words name another, and who was at it;
// the address that reopens his view, and the command that replays it. His words come first: the device, then the
// signature, chart or print they name. A hand comes before Play left running. A driven browser's or the lab's episodes
// are counted apart, never as his, two devices of one name are said to be two, and where a device not known to be his
// reported, the views of his own (src/skip-log-format.js OWNER_DEVICE_IDS) are marked his. (--at gives a moment and no
// words, so nothing is preferred by them: give his words with --text, or pipe in his note's own line from the reader.)
//
//   ~/git0/flush-util/recent_checkins --date 2026-12-11 --json --max-bytes 400000 | node tools/notes-telemetry.mjs
//   ~/git0/flush-util/recent_checkins --date 2026-12-11 --compact | node tools/notes-telemetry.mjs --date 2026-12-11
//   node tools/notes-telemetry.mjs --at "2026-12-11 15:36"          one moment, with no note
//   node tools/notes-telemetry.mjs --at "2026-12-11 10:23" --text "skips when I'm scrolling the six three two jets"
//
//   --pad 240     seconds each side of a note            --all        every clip, not only the notes for the page
//   --json        the notes and their episodes as JSON   --api        another collector
//   --tz          the zone of the stamps (America/Los_Angeles)
//   --text WORDS  with --at: his words at that moment, which weigh as a note's do (device, view, gesture)
//   --no-detail   ask for no episode's full record (the nearest's lines then come from the compact row alone)
//   --repo DIR    the clone whose history says how stale a build was (the one this tool is in): its main, and the
//                 build each commit of docs/index.html carries, which was the live one until the next
//
// The notes go nowhere: what is sent to the collector is the stretch of time (a compact list, about two rows read
// for each episode in it) and the id of each note's nearest episode (its full record: its row, its device's, and up to
// 48 of its swipes). Notes close in time are asked for together, because the collector's store limits its reads in a
// day; if it answers 500, stop and try later. The list is read 500 episodes a page from its end, and from 200 s past
// it (an episode that began in the stretch can end after it), each page ending where the last one did (a page past an
// offset would read again every row before it), four pages (about 2000 episodes) of the stretch at most; a full first
// page that holds any of those 200 s is one more, and no later page reads in them, so a crowd there is read only in its
// latest page. Where either held more, the minutes not read are asked for again for each of his own devices alone (one
// small question each), and the entry says what it lacks. A quiet stretch is one request; a busy one costs a page more
// than it did without the 200 s, since a full first page's count takes them in. Exit 0 with entries (or none to make),
// 2 for a wrong call (--text without --at among them), 3 when the collector could not be read. A full record that
// cannot be read is said in its entry and stops nothing.

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  actionsNamed, clusters, DEFAULT_API, DEFAULT_PAD_SEC, DEFAULT_TZ, detailOf, devicesNamed, episodeUrl, formatNote,
  groupJson, isForPage, LONGEST_EPISODE_MS, parseNotes, queryUrl, slimEpisode, staleness, stalePhrase, summarize, toRead,
  viewsNamed, windowOf,
} from './lib/notes-telemetry.mjs';
// (his devices' ids, as the page and the collector know them: the compact rows carry each episode's device id, so the
// entry can say which views are his when a stranger's device of the same name reported too. Never written out)
import { OWNER_DEVICE_IDS } from '../src/skip-log-format.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OWNERS = new Set(OWNER_DEVICE_IDS);

function usage(code) {
  console.error('usage: <reader output> | node tools/notes-telemetry.mjs [--date YYYY-MM-DD] [--pad SEC] [--all] [--json] [--api URL] [--tz ZONE] [--no-detail] [--repo DIR]\n'
    + '       node tools/notes-telemetry.mjs --at "YYYY-MM-DD HH:MM[:SS]" [--text "his words"] [--pad SEC] [--json] [--no-detail]');
  process.exit(code);
}

const opt = { date: null, at: null, text: null, pad: DEFAULT_PAD_SEC, all: false, json: false, api: DEFAULT_API, tz: DEFAULT_TZ, detail: true, repo: path.resolve(HERE, '..') };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--date') opt.date = argv[++i];
  else if (a === '--at') opt.at = argv[++i];
  else if (a === '--text') opt.text = String(argv[++i] ?? '');
  else if (a === '--pad') opt.pad = Math.max(1, Math.min(3600, Number(argv[++i]) || DEFAULT_PAD_SEC));
  else if (a === '--all') opt.all = true;
  else if (a === '--json') opt.json = true;
  else if (a === '--api') opt.api = String(argv[++i] || DEFAULT_API).replace(/\/+$/, '');
  else if (a === '--tz') opt.tz = argv[++i] || DEFAULT_TZ;
  else if (a === '--no-detail') opt.detail = false;
  else if (a === '--repo') opt.repo = path.resolve(String(argv[++i] || '.'));
  else if (a === '-h' || a === '--help') usage(0);
  else usage(2);
}
// (his words go with a moment asked for: piped notes carry their own)
if (opt.text !== null && !opt.at) usage(2);

async function stdin() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

// git in the clone, its output, or null where it refused (an unknown commit, a commit that is no ancestor). The clone
// is the one --repo names: git's variables that would put another repository in its place are left out.
const REPO_ENV = Object.fromEntries(Object.entries(process.env)
  .filter(([k]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|NAMESPACE)$/.test(k)));
const git = (args) => {
  try { return execFileSync('git', ['-C', opt.repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: REPO_ENV }); } catch { return null; }
};

/**
 * Whose build is an id, and how stale was it when he spoke? Since Fri 11 Dec 2026 this page reports as `orbiflow`,
 * and the collector says so of each episode (`page`). Orbiflow's builds of its first day reported as 'cut': from
 * GitHub Pages the collector cannot tell those from the Fenchel–Nielsen page's, but git can, since a build's id is a
 * commit of its repository; and git says how that commit stood against the build live at the note's time, the one
 * main's docs/ then held (56 or 57 of 150 of his notes were spoken on a stale build: the audit of Sat 12 Dec 2026,
 * row 38). `buildTs`, which the page sends, says when the build was made.
 */
const stale = new Map();
const gitSaid = new Map();  // (what git said once a run: the build each commit of docs/ carries, the commit an id names)
function buildNote(id, page = '', { at = null, buildTs = null } = {}) {
  const sha = String(id || '').split('@')[0];
  const hex = /^[0-9a-f]{7,40}$/.test(sha);
  const key = `${sha}@${Number.isFinite(at) ? Math.floor(at / 60e3) : ''}`;
  if (hex && !stale.has(key)) stale.set(key, staleness(sha, at, git, { cache: gitSaid }));
  const st = hex ? stale.get(key) : null;
  const known = !!(st && st.known);
  const base = page === 'orbiflow' ? 'Orbiflow'
    : !hex ? (page ? 'the Fenchel–Nielsen page' : '')
      : known ? 'Orbiflow: a commit of this repository' : 'the Fenchel–Nielsen page, or a build made elsewhere';
  const more = known || page === 'orbiflow' ? stalePhrase(st, { at, buildTs }) : '';
  if (!base) return more ? ` (${more})` : '';
  return ` (${base}${more ? `; ${more}` : ''})`;
}

async function getJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  let res;
  try { res = await fetch(url, { signal: ctl.signal }); } finally { clearTimeout(timer); }
  if (!res.ok) throw new Error(`the collector answered ${res.status} for ${url}`);
  return res.json();
}

// A stretch's list, newest first, 500 episodes a page (the most the collector gives at once: each full page also costs
// it a count of the rows still asked for, so fewer pages read fewer rows), each page ending where the last one ended
// (bucketTo, which the collector reads as `ts <` it), never past an offset, which made the store read again every row
// before it: ten pages of 200 read about 11,000 rows to give 2,000, and a count of the whole stretch each. The
// episodes that ended in the last millisecond of a page are asked for again and kept once.
//
// The first page also takes the minutes after the stretch (LONGEST_EPISODE_MS, queryUrl), where an episode begun in
// the stretch can end: when it is not full, that is the one request, and its rows are the stretch's and those minutes'
// episodes. When it is full and holds any of those minutes it does not count against MAX_PAGES, and no later page asks
// for them again: the next one ends where it ended, or at the stretch's end where all of it lay in those minutes. So a
// crowd there takes none of the stretch's own pages (until the fourth round's review, every page after the first went
// on through them: 10 episodes a second read 2,000 of them and 496 of the stretch); those minutes are then read only
// in part, their latest page, and `after` says so. The cost: a full first page counts its whole bound, the stretch and
// those minutes, beside its 500 rows, so a busy stretch costs about a page more than before they were asked for,
// whatever the crowd (the review's few dozen, 36 tabs at one episode in 12 s each: 5 list requests and 7,706 rows
// returned and counted where 4 took 4,986, then a small question for each of his devices, since 100 of those minutes'
// 600 were not read; 10 episodes a second: 28,506 where 20,606, the stretch read as far as before).
//
// Up to MAX_PAGES pages of the stretch (about 2,000 episodes); where the last was full, `cut` says the stretch held
// more (unless the collector's count, which is exact for a bounded stretch, kept-count.js countRows, says every one was
// read) and `earliest` when the episodes read begin: being read from the end, it is the minutes before his words that
// are lost, so the entry says so. What the stretch held and what of it was read are counted by the episodes' ends,
// those minutes after it apart: from the first page's count less those minutes' episodes when it read them all, else
// from the count of the first page that ends at the stretch's end. The minutes not read, before what was read and in
// those after the stretch, are then asked for once more for each of his own devices (`device=`, one small question
// each, which the store answers from its index on device and time with his rows alone), so a crowd hides none of his
// episodes but a new browser's.
const PAGE = 500;
const MAX_PAGES = 4;
async function episodesOf(win) {
  const all = [], seen = new Set();
  const keep = (eps) => {
    const fresh = [];
    for (const e of eps) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      all.push(e);
      fresh.push(e);
    }
    return fresh;
  };
  // (a count the collector gave, NaN where it gave none)
  const countOf = (body) => (body.total !== null && body.total !== undefined && Number(body.total) >= 0 ? Number(body.total) : NaN);
  const isAfter = (e) => Number(e.ts) >= win.to;
  let to = win.to + LONGEST_EPISODE_MS, pages = 0, full = false;
  // firstCount: the first page's count, the minutes after the stretch with it. stretchCount: where the first page lay
  // wholly in those minutes, the count of the next, which ends at the stretch's end. afterFrom: then, the first page's
  // oldest end, from which those minutes were read
  let firstCount = NaN, stretchCount = NaN, afterFrom = null;
  for (let page = 1; ; page++) {
    const body = await getJson(queryUrl({ from: win.from, to }, { api: opt.api, limit: PAGE, tailMs: 0 }));
    const eps = Array.isArray(body.episodes) ? body.episodes : [];
    if (page === 1) firstCount = countOf(body);
    else if (afterFrom !== null && page === 2) stretchCount = countOf(body);
    let oldest = Infinity, pastEnd = false;
    for (const e of eps) {
      const ts = Number(e.ts);
      if (!Number.isFinite(ts)) continue;
      oldest = Math.min(oldest, ts);
      if (ts >= win.to) pastEnd = true;
    }
    const fresh = keep(eps);
    if (eps.length < PAGE) break;
    if (page > 1 || !pastEnd) pages += 1;
    if (!fresh.length || !Number.isFinite(oldest) || pages >= MAX_PAGES) { full = true; break; }
    // (never inside the minutes after the stretch past the first page: where it lay wholly in them, the next page ends
    //  at the stretch's end)
    if (page === 1 && oldest >= win.to) afterFrom = oldest;
    to = Math.min(oldest + 1, win.to);
  }
  // (by their ends: those of the minutes after the stretch apart, which the first page's count holds too)
  const afterRead = all.filter(isAfter).length;
  const read = all.length - afterRead;
  const endsOf = (eps) => eps.map((e) => Number(e.ts)).filter(Number.isFinite);
  const earliestOf = (ts) => (ts.length ? Math.min(...ts) : null);
  const earliest = earliestOf(endsOf(all.filter((e) => !isAfter(e))));
  let held = afterFrom === null ? firstCount - afterRead : stretchCount;
  held = Number.isFinite(held) ? Math.max(held, read) : NaN;
  let afterHeld = afterFrom === null ? afterRead : firstCount - stretchCount;
  afterHeld = Number.isFinite(afterHeld) ? Math.max(afterHeld, afterRead) : NaN;
  const cut = full && !(read >= held);
  const afterCut = afterFrom !== null && !(afterRead >= afterHeld);
  const after = { to: win.to + LONGEST_EPISODE_MS, total: Number.isFinite(afterHeld) ? afterHeld : null, read: afterRead, cut: afterCut,
    earliest: earliestOf(endsOf(all.filter(isAfter))), his: null };
  // His own devices, in the minutes not read: before what was read of the stretch, and in those after it up to where
  // they were read (from the stretch's end where it was read whole)
  let his = null;
  const lost = cut && earliest !== null && earliest > win.from;
  if (lost || afterCut) {
    const from = lost ? win.from : win.to, upTo = afterCut ? afterFrom + 1 : earliest + 1;
    if (lost) his = 0;
    if (afterCut) after.his = 0;
    for (const id of OWNERS) {
      const body = await getJson(`${queryUrl({ from, to: upTo }, { api: opt.api, limit: PAGE, tailMs: 0 })}&device=${encodeURIComponent(id)}`);
      for (const e of keep(Array.isArray(body.episodes) ? body.episodes : [])) {
        if (!isAfter(e)) { if (lost) his += 1; } else if (afterCut) after.his += 1;
      }
    }
  }
  return { episodes: all, read: { from: win.from, to: win.to, total: Number.isFinite(held) ? held : null, read, cut, earliest, his, after } };
}

let notes;
try {
  if (opt.at) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(opt.at.trim());
    if (!m) usage(2);
    notes = [{ y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: m[6] === undefined ? null : +m[6], text: (opt.text || '').trim(), clipped: false }];
  } else {
    const parsed = parseNotes(await stdin(), { date: opt.date });
    notes = opt.all ? parsed : parsed.filter((n) => isForPage(n.text));
    if (!parsed.length) console.error('notes-telemetry: no clip on the input (pipe the reader\'s output in, or use --at)');
    else if (!opt.all) {
      // (he does not always open a note with the page's name: say when the others were spoken, and none of their words)
      const two = (x) => String(x).padStart(2, '0');
      const others = toRead(parsed).map((i) => parsed[i]).map((n) => `${n.y}-${two(n.mo)}-${two(n.d)} ${two(n.h)}:${two(n.mi)}`);
      console.error(`notes-telemetry: ${parsed.length} clips, ${notes.length} open as a note for this page`
        + (others.length ? `; ${others.length} more speak of it further in, or follow such a note within five minutes, and were not taken: ${others.join(', ')} (read each with the reader, then --at "<its stamp>")` : ''));
    }
  }
} catch (e) {
  console.error('notes-telemetry: ' + e.message);
  process.exit(2);
}
if (!notes.length) process.exit(0);

const wins = notes.map((n) => windowOf(n, { padSec: opt.pad, tz: opt.tz }));
const out = [];
try {
  for (const c of clusters(wins)) {
    const { episodes: eps, read } = await episodesOf(c);
    for (const i of c.items) {
      const words = notes[i].text;
      const summary = summarize(eps, wins[i], { named: devicesNamed(words), actions: actionsNamed(words), views: words ? viewsNamed(words) : null, owners: OWNERS });
      // (the stretch held more than was read, and this note's minutes begin before what was)
      if (read.cut && read.earliest !== null && read.earliest > wins[i].from) summary.listCut = read;
      // (the minutes after the stretch were read in part, and an episode begun in this note's minutes can end in them)
      if (read.after.cut && wins[i].to + LONGEST_EPISODE_MS > read.to) summary.afterCut = read;
      out[i] = { note: notes[i], win: wins[i], summary, read };
    }
  }
} catch (e) {
  const refused = /answered \d/.test(e.message);
  console.error('notes-telemetry: ' + (refused ? e.message : `the collector could not be reached (${e.message})`)
    + (refused ? '\n(the store limits its reads in a day: do not loop on this; try again later, or with a smaller --pad)' : ''));
  process.exit(3);
}

// The nearest episode's full record, once for each episode however many notes it is nearest to: the labels of the
// presses, the tier events, Play's steps, the script errors are in no compact row. A refusal is written into the
// entries it leaves short, and after one the rest are not asked for (the store's limit is the day's, not the call's).
if (opt.detail) {
  const records = new Map();
  let refusedWith = '';
  for (const o of out) {
    const id = o.summary.nearest && o.summary.nearest.id;
    if (id === undefined || id === null) continue;
    if (!records.has(id)) {
      if (refusedWith) records.set(id, { error: refusedWith });
      else {
        try { records.set(id, { detail: detailOf(await getJson(episodeUrl(id, { api: opt.api }))) }); } catch (e) {
          const status = /answered (\d+)/.exec(e.message);
          const why = status ? `the collector answered ${status[1]}` : `the collector could not be reached (${e.message})`;
          records.set(id, { error: why });
          if (!status || Number(status[1]) === 429 || Number(status[1]) >= 500) refusedWith = `${why}; not asked again in this run`;
        }
      }
    }
    const r = records.get(id);
    if (r.detail) o.summary.detail = r.detail; else o.summary.detailError = r.error;
  }
}

if (opt.json) {
  console.log(JSON.stringify(out.map((o) => ({
    at: new Date(o.win.at).toISOString(), text: o.note.text, clipped: o.note.clipped, episodes: o.summary.count,
    thinned: o.summary.thinned || 0, thinnedDevices: o.summary.thinnedDevices || [],
    automated: o.summary.automated, said: o.summary.said, viewsSaid: o.summary.viewsSaid || null,
    groups: o.summary.groups.map((g) => ({ ...groupJson(g), build: buildNote(g.buildId, g.page, { at: o.win.at, buildTs: g.buildTs }).replace(/^ \(|\)$/g, '') })),
    nearest: slimEpisode(o.summary.nearest), nearestNamed: o.summary.nearestNamed, nearestDevice: o.summary.nearestDevice || null,
    worst: o.summary.worst || null, list: o.read, listCut: !!o.summary.listCut, afterCut: !!o.summary.afterCut,
    detail: o.summary.detail || null, detailError: o.summary.detailError || null, query: queryUrl(o.win, { api: opt.api }),
  })), null, 1));
} else {
  console.log(out.map((o) => formatNote(o.note, o.summary, { tz: opt.tz, padSec: opt.pad, api: opt.api, win: o.win, buildNote })).join('\n'));
}
