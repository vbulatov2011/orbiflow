// notes-telemetry.mjs (lib) — his spoken notes for this page, and the telemetry episodes around each one.
//
// His word of Fri 11 Dec 2026: "the voice notes will now be prefixed with 'requests for Orbiflow', the voice notes
// need to be linked with telemetry." A note has a time, and the page had told the collector what it was showing
// at that time: the device, the build, the surface, the print, the chart, the zoom, the skips and pops it counted,
// and the address that reopens the view. This module finds a note's episodes and writes them out beside it.
//
// Pure functions, no network and no file: the command is tools/notes-telemetry.mjs, the tests are
// test/notes-telemetry.test.js. Nothing here prints what the collector knows of a visitor (address, place, ids).

export const DEFAULT_API = 'https://fn-telemetry.mathornament.workers.dev';
export const DEFAULT_TZ = 'America/Los_Angeles';   // his notes are stamped in Pacific time
export const DEFAULT_PAD_SEC = 240;                // four minutes each side of a note
export const LIVE_PAGE = 'https://yaroslavvb.github.io/orbiflow/';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ALT = /\[([^[\]|]*(?:\|[^[\]|]*)+)\]/g;

/**
 * The readings of one clip. The reader of his notes writes [a|b|c] where its recognisers differ, and ∅ where one
 * heard nothing. Reading i takes the i-th alternative everywhere (the last one where there are fewer).
 */
export function readings(text) {
  const s = String(text || '');
  let most = 1;
  for (const m of s.matchAll(ALT)) most = Math.max(most, m[1].split('|').length);
  const out = [];
  for (let i = 0; i < most; i++) {
    const r = s.replace(ALT, (_, body) => {
      const parts = body.split('|');
      const p = parts[Math.min(i, parts.length - 1)];
      return p.trim() === '∅' ? '' : p;
    }).replace(/\s+/g, ' ').trim();
    if (!out.includes(r)) out.push(r);
  }
  return out;
}

// What he calls the page, as speech recognition writes it. "Orbiflow" comes out as OrbiFlow, Orbi flow, Zorbi Flow,
// and also as OrbiFold and Orbifold, which is a word he uses for other things too. Until Fri 11 Dec 2026 the page
// was Fenchel–Nielsen, whose first word comes out a dozen ways (Fenchil, Finchel, Penchell, Provincial, Financial)
// and whose second is steadier (Nielsen, Nilsen, Nilsson, Neilson; Nelson, which is also a man's name).
//
// His word of Sat 12 Dec 2026: "I've been using syntax feedback. 'feedback for fenchel nielsen' or 'feedback for
// orbiflow'. The automatic speech recognition got feedback right, but the other ones didn't quite get it right. The
// feedback is sufficient." Measured that day over his 881 clips of 20 Nov to 12 Dec: "feedback" opens 460 of the 542
// notes the making-of counted for the page, and it opens no clip of another page but those that name another
// project after it ("Feedback for gyroscope"). "Request for gyroscope" is how he asks his assistant for anything, so
// "request" alone is not the page's: it counts beside the page's name. Where the recognisers lost "feedback" too, one
// of them usually heard it ([Feedback|Field|Finn] for …), or the name survives ("Provincial Nielsen. I'm looking …"),
// or it was heard as "in the back for" (Fri 11 Dec 22:59, "In the back for orbital on the FF surface").
const HEAD_WORDS = 16;
const NAME_FIRST_WORDS = 6;
const CUE = /\b(?:requests?|feedback|feed\s+back)\b/i;
const NAME_SURE = /\b(?:z?orb[iy]?[\s-]*flow|orbit[\s-]*flow|or\s+be\s+flow)\b/i;
const NAME_NIELSEN = /\b(?:n[ie]{1,2}l+s+[eo]n|nelson)\b/i;
const NAME_NIELSEN_STRICT = /\bn(?:i|ie|ei)l+s+[eo]n\b/i;   // not Nelson
const NAME_FOLD = /\borb[iy]?[\s-]*fold\b/i;
// The words he may say before "feedback" ("Okay, here's some feedback", "Another feedback", "UI feedback for …").
const FILLER = new Set(('okay ok alright all right oh so um uh yeah yes and also another one more some here\'s here is '
  + 'this is it\'s my your our ui user interface a an the in good right well hey hmm now then actually quick small little '
  + 'big bigger major minor new design visual performance').split(' '));
const CUE_OPENING = /^(?:feed[\s-]*(?:the\s+)?back|feedback|feeding\s+back|in\s+the\s+back(?=[\s,.:;-]+(?:for|to|on)\b))(?![a-z])[\s,.:;!-]*/i;
// What follows the cue, when it names another of his projects: that project's note, not the page's.
const OTHER_PROJECT = /^(?:(?:for|to|on|of|from|a|about)\s+)?(?:the\s+)?(?:gyroscope|gyro|grs|generoscope|spacesheep|space\s*sheep|spaceship|sheep\s*it|esperanto|ai\s*foundry|sym\s*hub)(?![a-z])/i;

/** The words after "feedback" when it opens the reading (after nothing but filler words), or null. */
export function openingCue(reading) {
  const words = String(reading || '').replace(/^(?:\[[^\]|]*\]\s*)+/, '').trim().split(/\s+/);
  for (let i = 0; i <= Math.min(4, words.length - 1); i++) {
    const rest = words.slice(i).join(' ');
    const m = CUE_OPENING.exec(rest);
    if (m) return rest.slice(m[0].length);
    const w = words[i].toLowerCase().replace(/[^a-z']/g, '');
    if (!FILLER.has(w)) return null;
  }
  return null;
}

/**
 * Does a clip open as a note for this page? He opens one with "feedback": "Feedback for Orbiflow" (and on Fri 11 Dec
 * "requests for Orbiflow"), until that day "Feedback for Fenchel–Nielsen", in a dozen ways ("Oh, feedback on
 * Orbiflow", "Another feedback", "UI feedback for …"). So a clip counts when, in any reading:
 *   - "feedback" opens it (after nothing but words like "okay", "another", "here's some"), unless another project of
 *     his is named right after it ("Feedback for gyroscope"; then only if the page is named in it too);
 *   - or its first sixteen words name Orbiflow;
 *   - or its first six name a Nielsen, the second word of the old name, which outlives the garbling of the first;
 *   - or "request" or "feedback" stands in its first sixteen words beside a name that could be the page's (an
 *     orbifold, a Nielsen).
 * A clip that only mentions an orbifold is not one. It errs toward taking a clip: read what it takes before you act on
 * it or copy it anywhere; a note addressed to another project by name is that project's unless it is plainly the
 * page's (the stamps of clips that speak of the page further in are printed by the command, to be read).
 */
export function isForPage(text) {
  return readings(text).some((r) => {
    const s = r.replace(/^(?:\[[^\]|]*\]\s*)+/, '');
    const words = s.split(/\s+/);
    const head = words.slice(0, HEAD_WORDS).join(' ');
    if (NAME_SURE.test(head)) return true;
    const after = openingCue(s);
    if (after !== null) return !OTHER_PROJECT.test(after) || NAME_NIELSEN.test(head) || NAME_FOLD.test(head);
    if (NAME_NIELSEN_STRICT.test(words.slice(0, NAME_FIRST_WORDS).join(' '))) return true;
    return CUE.test(head) && (NAME_NIELSEN.test(head) || NAME_FOLD.test(head));
  });
}

const WORDS_OF_THE_PAGE = /\b(?:z?orb[iy]?[\s-]*(?:flow|fold)s?|fenchel|n[ie]{1,2}l+s+[eo]n|voronoi|jets|poincar[eé]|half[\s-]plane|kagome|geodesics?|ripples|unfold(?:ing)?|zip it up|pairs? of pants|commas visuali[sz]ation|generators?|time (?:plus|\+|and) colou?r|pebbles|clocks|scrolls|chain ?mail|star (?:\d|one|two|three|four|five|six|seven|eight|infinity|x|dot))(?![a-z])/i;

/**
 * Does a clip speak of the page at all, anywhere in it? He does not always open a note with its name. The command
 * names the stamps of such clips that it did not take, and prints none of their words, so that they can be read
 * with the reader and judged.
 */
export function mentionsPage(text) {
  return readings(text).some((r) => WORDS_OF_THE_PAGE.test(r));
}

/** Is the clip addressed to another project of his by name ("Request for gyroscope", "Feedback for spacesheep")? */
export function forAnotherProject(text) {
  return readings(text).some((r) => {
    const s = r.replace(/^(?:\[[^\]|]*\]\s*)+/, '');
    const after = openingCue(s);
    if (after !== null) return OTHER_PROJECT.test(after);
    const m = /^(?:[\s,.:;!-]*[a-z']+[\s,.:;!-]+){0,3}?requests?\b[\s,.:;!-]*/i.exec(s);
    return Boolean(m && OTHER_PROJECT.test(s.slice(m[0].length)));
  });
}

export const FOLLOW_SEC = 300;
const atSec = (n) => Date.UTC(n.y, n.mo - 1, n.d, n.h, n.mi, n.s ?? 0) / 1000;

/**
 * The clips that do not open as a note for the page but may belong to one: those that speak of the page further in,
 * and those spoken within five minutes after a note for it (he often goes on in the next clip with no opening: "And
 * two to X and it's quite blurry right now"), unless they are addressed to another project. Of the 542 notes the
 * making-of counted for the page by Fri 11 Dec, the rule above takes 517; 14 of the rest speak of the page, and most
 * of the other 11 follow a note within minutes. Give it the parsed clips in time order; it returns their indices.
 */
export function toRead(parsed, { followSec = FOLLOW_SEC } = {}) {
  const out = [];
  let lastNote = -Infinity;
  parsed.forEach((n, i) => {
    const t = atSec(n);
    if (isForPage(n.text)) { lastNote = t; return; }
    if (forAnotherProject(n.text)) return;
    if (mentionsPage(n.text) || (t - lastNote >= 0 && t - lastNote <= followSec)) out.push(i);
  });
  return out;
}

/**
 * The reader's output as notes. It takes the reader's JSON lines ({ ts: "2026-12-11T15:32:15", text }), its rows
 * for one day ("15:32 text", with `date` given as YYYY-MM-DD) and its rows for several ("Fri 11 Dec 15:32 text").
 * A note: { y, mo, d, h, mi, s (null where the stamp has no seconds), text, clipped }.
 */
export function parseNotes(input, { date = null, year = null, now = Date.now() } = {}) {
  const notes = [];
  let ymd = null;
  if (date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!m) throw new Error(`--date wants YYYY-MM-DD, not ${date}`);
    ymd = [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  const push = (y, mo, d, h, mi, s, text) => {
    const clipped = /…\[\+\d+\]\s*$/.test(text);
    notes.push({ y, mo, d, h, mi, s, text: text.replace(/…\[\+\d+\]\s*$/, '…').trim(), clipped });
  };
  for (const raw of String(input || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('{')) {
      let o = null;
      try { o = JSON.parse(line); } catch { continue; }
      const m = o && typeof o.ts === 'string' && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(o.ts);
      if (!m || typeof o.text !== 'string') continue;
      push(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]), m[6] === undefined ? null : Number(m[6]), o.text);
      continue;
    }
    let m = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2})\s+([A-Z][a-z]{2})\s+(\d{1,2}):(\d{2})\s+(.*)$/.exec(line);
    if (m && MONTHS.includes(m[2])) {
      const mo = MONTHS.indexOf(m[2]) + 1, d = Number(m[1]);
      let y = year || new Date(now).getUTCFullYear();
      // (a row has no year: a day that would lie more than two days ahead belongs to the year before)
      if (!year && Date.UTC(y, mo - 1, d) > now + 2 * 86400e3) y -= 1;
      push(y, mo, d, Number(m[3]), Number(m[4]), null, m[5]);
      continue;
    }
    m = /^(\d{1,2}):(\d{2})\s+(.*)$/.exec(line);
    if (m) {
      if (!ymd) throw new Error('rows of one day ("HH:MM text") need --date YYYY-MM-DD');
      push(ymd[0], ymd[1], ymd[2], Number(m[1]), Number(m[2]), null, m[3]);
    }
  }
  return notes;
}

function partsIn(ms, tz) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { y: Number(p.year), mo: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second), weekday: p.weekday };
}

/** The instant (ms since the epoch) of a wall-clock time in a zone, daylight saving included. */
export function zonedToUtcMs(y, mo, d, h, mi, s = 0, tz = DEFAULT_TZ) {
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  const ahead = (t) => { const p = partsIn(t, tz); return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - t; };
  let t = wall - ahead(wall);
  t = wall - ahead(t);
  return t;
}

/** An instant as the wall clock of a zone shows it. */
export function zonedParts(ms, tz = DEFAULT_TZ) { return partsIn(ms, tz); }

const two = (n) => String(n).padStart(2, '0');
const clock = (ms, tz, secs = true) => { const p = partsIn(ms, tz); return `${two(p.h)}:${two(p.mi)}${secs ? ':' + two(p.s) : ''}`; };

/**
 * The stretch of time to ask the collector for: `padSec` each side of the note. A stamp without seconds stands for
 * its whole minute.
 */
export function windowOf(note, { padSec = DEFAULT_PAD_SEC, tz = DEFAULT_TZ } = {}) {
  const at = zonedToUtcMs(note.y, note.mo, note.d, note.h, note.mi, note.s === null ? 0 : note.s, tz);
  const span = note.s === null ? 60e3 : 0;
  return { at, mid: at + span / 2, from: at - padSec * 1e3, to: at + span + padSec * 1e3 };
}

/** Windows that touch are asked for together: one request for a run of notes, since the store limits its reads. */
export function clusters(windows) {
  const order = windows.map((w, i) => ({ ...w, i })).sort((a, b) => a.from - b.from);
  const out = [];
  for (const w of order) {
    const last = out[out.length - 1];
    if (last && w.from <= last.to) { last.to = Math.max(last.to, w.to); last.items.push(w.i); } else out.push({ from: w.from, to: w.to, items: [w.i] });
  }
  return out;
}

const GRADE = { sharp: 0, soft: 1, blurry: 2 };
// (what a page reports when nobody is at it: left open, asleep, loading, or come back to)
const UNATTENDED = new Set(['ambient', 'idle-sleep', 'load', 'tab-return', 'tab-return-reload', 'noop-click', '']);
const attended = (e) => !UNATTENDED.has(String(e.primaryAction || ''));
const startOf = (e) => (Number(e.episodeStartTs) > 0 ? Number(e.episodeStartTs) : Number(e.ts) - Number(e.durationMs || 0));

/**
 * The devices a note's words name, in any reading the recogniser gave: each { kind, name, is(label) }, where
 * `is` says whether a device label of the collector's is that device. His words come before the telemetry: where
 * the two disagreed on the device, the one he named was active in 4 of 5 notes, and the view guessed from the
 * telemetry missed the surface he named in 9 of 9 (docs/reports/why-you-find-problems-first, section 6).
 */
export function devicesNamed(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  const out = [];
  const add = (kind, name, re) => { if (!out.some((d) => d.kind === kind)) out.push({ kind, name, is: (label) => re.test(String(label || '')) }); };
  if (/ (i ?pad|pencil|tablet) /.test(t)) add('ipad', 'the iPad', /ipad/i);
  if (/ pixel (10|ten) /.test(t)) add('pixel-10', 'the Pixel 10', /pixel 10/i);
  if (/ pixel (9|nine) /.test(t)) add('pixel-9', 'the Pixel 9', /pixel 9/i);
  if (!out.some((d) => d.kind.startsWith('pixel')) && / (pixel|phone|android) /.test(t)) add('phone', 'the phone', /pixel|android|iphone/i);
  if (/ (laptop|macbook|mac|m5|trackpad|mouse|desktop) /.test(t)) add('laptop', 'the laptop', /macos|macbook|\bmac\b|\bm5\b/i);
  return out;
}

/**
 * The episodes of a window, as the note needs them: grouped by device, build, host and view, with what the page
 * counted there; and the one that ended nearest the moment he spoke. `named` (devicesNamed of the note's words)
 * puts the views of a device he named first, and takes the nearest episode from them when there is one.
 */
export function summarize(episodes, win, { named = [] } = {}) {
  const inWin = (episodes || []).filter((e) => Number(e.ts) >= win.from && startOf(e) <= win.to);
  const groups = new Map();
  for (const e of inWin) {
    const key = [e.deviceLabel || e.deviceName || '?', e.buildId || 'untagged', e.host || '?', e.origin || '', e.page || '', e.sig || '?', e.print || '?', e.chart || '?'].join('\u0001');
    let g = groups.get(key);
    if (!g) {
      g = { device: e.deviceLabel || e.deviceName || '?', buildId: e.buildId || 'untagged', host: e.host || '?', origin: e.origin || '', page: e.page || '', sig: e.sig || '?', print: e.print || '?', chart: e.chart || '?', episodes: 0, skips: 0, pops: 0, frames: 0, ghostMax: 0, grade: 'sharp', actions: [], zoomMin: Infinity, zoomMax: -Infinity, canvas: [], first: Infinity, last: -Infinity, attended: false, gap: Infinity };
      groups.set(key, g);
    }
    g.episodes += 1;
    g.skips += Number(e.skips) || 0;
    g.pops += Number(e.pops) || 0;
    g.frames += Number(e.frames) || 0;
    g.ghostMax = Math.max(g.ghostMax, Number(e.ghostMax) || 0);
    const gr = e.fidWorstGrade || e.fidGrade || 'sharp';
    if ((GRADE[gr] || 0) > (GRADE[g.grade] || 0)) g.grade = gr;
    if (e.primaryAction && !g.actions.includes(e.primaryAction)) g.actions.push(e.primaryAction);
    if (Number.isFinite(Number(e.zoom))) { g.zoomMin = Math.min(g.zoomMin, Number(e.zoom)); g.zoomMax = Math.max(g.zoomMax, Number(e.zoom)); }
    if (e.canvasPx && !g.canvas.includes(e.canvasPx)) g.canvas.push(e.canvasPx);
    g.first = Math.min(g.first, startOf(e));
    g.last = Math.max(g.last, Number(e.ts));
    if (attended(e)) g.attended = true;
    g.gap = Math.min(g.gap, Math.abs(Number(e.ts) - win.mid));
  }
  const isNamed = (label) => named.some((d) => d.is(label));
  for (const g of groups.values()) g.named = isNamed(g.device);
  // (the views a hand was on come first, the one nearest the note at their head; a page left open on another
  //  device reports all the while, and would otherwise lead the list by its count)
  const list = [...groups.values()].sort((a, b) => (b.named - a.named) || (b.attended - a.attended) || (a.gap - b.gap) || (b.episodes - a.episodes));
  // (the nearest: an episode that was drawing under a hand, ended closest to the middle of the note's stamp)
  const drawing = inWin.filter((e) => Number(e.frames) > 0);
  const handsOn = drawing.filter(attended);
  const ofNamed = (list2) => { const some = list2.filter((e) => isNamed(e.deviceLabel || e.deviceName)); return some.length ? some : list2; };
  const pool = ofNamed(handsOn.length ? handsOn : drawing.length ? drawing : inWin);
  let nearest = null;
  for (const e of pool) if (!nearest || Math.abs(Number(e.ts) - win.mid) < Math.abs(Number(nearest.ts) - win.mid)) nearest = e;
  // (what his words named, and whether each such device reported in the window at all)
  const said = named.map((d) => ({ name: d.name, reported: list.some((g) => d.is(g.device)) }));
  return { count: inWin.length, groups: list, nearest, said };
}

const HOSTS = { spacesheep: 'on Spacesheep', 'github-pages': 'on GitHub Pages', localhost: 'on a local server' };
const num = (x) => (Math.round(x * 100) / 100).toString();
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A line folded at spaces to `width` columns, its later lines led by `lead` (a word longer than that stays whole). */
export function fold(line, width = 116, lead = '  ') {
  if (!width || line.length <= width) return line;
  const out = [];
  let cur = '';
  for (const word of line.split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && (out.length ? lead.length : 0) + next.length > width) { out.push((out.length ? lead : '') + cur); cur = word; } else cur = next;
  }
  out.push((out.length ? lead : '') + cur);
  return out.join('\n');
}

/** The request that answers for a window, for the reader of the entry to repeat. */
export function queryUrl(win, { api = DEFAULT_API } = {}) {
  return `${api}/api/episodes?bucketFrom=${Math.round(win.from)}&bucketTo=${Math.round(win.to)}&compact=1&limit=200`;
}

/**
 * A note and its episodes as Markdown, in the shape of an entry of REQUESTS.md: the day and the time he spoke, his
 * words as the reader gave them, then what the page had told the collector. `buildNote(buildId, page)` may say
 * whose build an id is: the collector names the page of an episode (`page`: 'orbiflow', or 'cut' for the
 * Fenchel–Nielsen page), and for Orbiflow's builds of its first day, which still reported as 'cut', the command
 * asks git.
 */
export function formatNote(note, summary, { tz = DEFAULT_TZ, padSec = DEFAULT_PAD_SEC, api = DEFAULT_API, win = null, buildNote = null, width = 116 } = {}) {
  const w = win || windowOf(note, { padSec, tz });
  const p = partsIn(w.at, tz);
  const day = `${p.weekday} ${p.d} ${MONTHS[p.mo - 1]} ${p.y}`;
  const lines = [];
  lines.push(`## ${day}, ${two(note.h)}:${two(note.mi)}${note.text ? ', spoken' : ''}`);
  lines.push('');
  if (note.text) {
    lines.push(fold('> ' + note.text, width, '> '));
    if (note.clipped) lines.push('>\n> (the reader cut this note short: read it whole before you act on it)');
    lines.push('');
  }
  const mins = Math.round(padSec / 60 * 10) / 10;
  if (!summary || !summary.count) {
    lines.push(fold(`**Telemetry:** no episode within ${mins} minutes of the note. The page was not open on a device that reports, or he spoke away from it. (\`${queryUrl(w, { api })}\`)`, width, ''));
    return lines.join('\n') + '\n';
  }
  lines.push(`**Telemetry**, ${clock(w.from, tz, false)} to ${clock(w.to, tz, false)} (${summary.count} episode${summary.count === 1 ? '' : 's'}):`);
  lines.push('');
  for (const d of summary.said || []) {
    lines.push(fold(d.reported ? `- his words name ${d.name}: its views come first` : `- his words name ${d.name}, and it reported nothing in these minutes: the views below are other devices'`, width));
  }
  for (const g of summary.groups.slice(0, 6)) {
    const where = HOSTS[g.host] || g.host;
    const whose = buildNote ? buildNote(g.buildId, g.page) : (g.page === 'orbiflow' ? ' (Orbiflow)' : '');
    const zoom = Number.isFinite(g.zoomMin) ? (g.zoomMin === g.zoomMax ? `, zoom ${num(g.zoomMin)}` : `, zoom ${num(g.zoomMin)} to ${num(g.zoomMax)}`) : '';
    const ghost = g.ghostMax >= 0.4 ? `, ghost ${num(g.ghostMax)}` : '';
    const grade = g.grade !== 'sharp' ? `, ${g.grade}` : '';
    const acts = g.actions.length ? `; ${g.actions.slice(0, 5).join(', ')}${g.attended ? '' : ' (nobody at it)'}` : '';
    const pic = g.canvas.length ? `, picture ${g.canvas.slice(0, 2).join(' and ')}` : '';
    lines.push(fold(`- ${g.device}, build \`${g.buildId}\`${whose}, ${where}: \`${g.sig}\` · ${g.print} · ${g.chart}${zoom}${pic}; ${many(g.episodes, 'episode')}, ${many(g.skips, 'skip')}, ${many(g.pops, 'pop')}${ghost}${grade}${acts}`, width));
  }
  if (summary.groups.length > 6) lines.push(`- and ${many(summary.groups.length - 6, 'more view')}`);
  const n = summary.nearest;
  if (n) {
    lines.push(fold(`- nearest to the note: episode ${n.id} on ${n.deviceLabel || n.deviceName || '?'}, ended ${clock(Number(n.ts), tz)}, \`${n.sig}\` · ${n.print} · ${n.chart}, ${many(Number(n.skips) || 0, 'skip')} and ${many(Number(n.pops) || 0, 'pop')} in ${many(Number(n.frames) || 0, 'frame')}. His view: ${LIVE_PAGE}#${n.urlHash || ''} . Replay: \`node tools/repro-episode.mjs ${n.id}\``, width));
  }
  lines.push(fold(`- the record: \`${queryUrl(w, { api })}\``, width));
  return lines.join('\n') + '\n';
}
