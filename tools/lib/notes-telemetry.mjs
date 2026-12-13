// notes-telemetry.mjs (lib) — his spoken notes for this page, and the telemetry episodes around each one.
//
// His word of Fri 11 Dec 2026: "the voice notes will now be prefixed with 'requests for Orbiflow', the voice notes
// need to be linked with telemetry." A note has a time, and the page had told the collector what it was showing
// at that time: the device, the build, the surface, the print, the chart, the zoom, the skips and pops it counted,
// and the address that reopens the view. This module finds a note's episodes and writes them out beside it.
//
// The telemetry audit of Sat 12 Dec 2026 found the block left out most of what identifies a complaint: the frame
// rate he reads off the bar (five notes said "45 fps" while the block said only "41 skips"), the grade the bar showed
// (the block printed the episode's worst), Play and its rate, how the skips were counted, the anomalies, the tier
// changes, the presses that did nothing and the script errors; it counted a driven browser's runs and a page left
// open as his use, said whose build an id was but not how stale, and named another device's episode "nearest"
// without saying so. Each of those is printed now, from the compact list the window already asks for, and for the
// nearest episode from its one full record. Its second round, the same evening, read the transport's stamp as the
// page now makes it (a true time since the last input, the counts of what the collector refused), named the button of
// a press that did nothing from the compact row, and named the worst episode of the first view his hand was on, with
// its replay, since the nearest episode can be a calm one (Fri 11 Dec 10:23: a pinch with 2 skips, while the view he
// spoke of had 136). Its review found Play left running still ranked as a hand (Fri 11 Dec 16:40: a Pixel 9 tab on Play
// led the list and won the nearest while he spoke of the iPad's half-plane), "the scrolls animation" read as the scroll
// gesture, and a stranger's iPad merged into his by its name. So a hand is told from Play running (presence's `hand`),
// the views of a print, chart or signature his words name come first (viewsNamed), and episodes are grouped by device.
// (Checking it found that a note more than a week old had no episode at all: the collector keeps to its last seven
// days unless the question asks for all of them, queryUrl.) Its third round set the reader beside the collector's
// thinning (collector/src/ingest-guard.js, THIN_RULES), which keeps every episode but, from a busy device not known as
// his (over 60 kept from it in the hour), three in four of those with no input for five minutes and no Play (where the
// stamp has no clock of input, of those whose action is 'ambient'): the episode a tab hands over as it goes, stamped
// hidden at a switch to another tab or app (and perhaps at a close, which can hide the page first) and still visible
// in Chrome at a navigation or a reload (pagehide), is a hand's when an input came under five minutes before, as the
// collector keeps it (presence); a page woken from its sleep (`idle-wake`) is no sign of a hand, as jerk-daily's list
// has it (NOT_A_HAND); and the entry says, device by device, how many episodes the collector thinned before the ones
// it kept (thinnedOf). The count is the device's and never a view's: the collector hands it to the device's next kept
// episode whatever that one shows, so it can hold episodes from before the note's minutes or from another tab of the
// device, and those thinned after the device's last kept episode are counted on a later one. (The round's review found
// three thinned fifty minutes before a note, on another print, written on the view of a drag made at the note.) Its
// names are cleaned too: a device the collector knows by no name is written as one with no name, never by its id
// (labelOf). Its fourth round asks for the minutes after the window as well (LONGEST_EPISODE_MS, queryUrl): the
// collector bounds an episode by its end, so an episode that began in the window and ended after it was not asked for,
// though summarize counts it as the window's; where a crowd ended more of them there than a page holds, the entry
// says what of those minutes was read (afterCut).
//
// Pure functions, no network and no file: the command is tools/notes-telemetry.mjs, the tests are
// test/notes-telemetry.test.js. Nothing here prints what the collector knows of a visitor (address, place, ids).

export const DEFAULT_API = 'https://fn-telemetry.mathornament.workers.dev';
export const DEFAULT_TZ = 'America/Los_Angeles';   // his notes are stamped in Pacific time
export const DEFAULT_PAD_SEC = 240;                // four minutes each side of a note
export const LIVE_PAGE = 'https://yaroslavvb.github.io/orbiflow/';
// (five minutes without an input before an episode's end means no hand was on the page, and less means one was:
//  the audit's rule for tx.sinceInputMs, the time since the page's last pointer, touch, wheel or key; see presence)
export const ATTENDED_MS = 5 * 60e3;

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
// (what a page reports when no hand is on it: left open, asleep, loading, or come back to: a tab returned to, or the
//  page woken from its sleep, 'idle-wake', which src/page-fidelity.js records when src/idle-sleep.js wakes it on a
//  focus or an input after five unfocused minutes. Loading and coming back are moments someone is there, but not doing
//  what a note speaks of, so they sort after the views a hand was on; their words say what happened, never "a page left
//  open" (whatWasIt). A press that changed nothing, 'noop-click', is not one of them: the page records it from a click
//  handler (src/page-ui-input.js dispatchUiNoop, src/tc-ui.js, src/unfoldview.js), so a hand made it; it was on this
//  list until Sat 12 Dec 2026)
const UNATTENDED = new Set(['ambient', 'idle-sleep', 'idle-wake', 'load', 'tab-return', 'tab-return-reload', '']);
// (actions that by themselves are no sign of a hand: those above; 'play', which the page names for every episode Play
//  ran in, pressed or left running (src/skip-log.js activeActionsList adds it while the view plays, and
//  src/skip-log-format.js resolvePrimaryAction returns it), so a tab left on Play reports 'play' all the while, as the
//  Pixel 9 did 105 times at Fri 11 Dec 16:40; and 'view', resolvePrimaryAction's name for an episode that drew with no
//  action recorded at all. This is jerk-daily's NOT_HAND (tools/jerk-daily/lib/interaction.mjs, which the collector's
//  own readers share) but for one act, 'play-gen': the page records it only at a press, a tap on the picture to play
//  from it (src/play-controller.js playAt, from src/page.js onTap) or Space (pausePattern), and an episode's actions
//  start empty (src/skip-log.js resetEpisodeWindow), so it is a hand's here. Since Sat 12 Dec 2026 such a press adds
//  'play-control' too, which both lists call a hand. Not imported, so that this module stays free of imports;
//  test/notes-telemetry.test.js holds the two lists together)
const NOT_A_HAND = new Set([...UNATTENDED, 'play', 'view']);
const showsHand = (e) => [e && e.primaryAction, ...(e && Array.isArray(e.actions) ? e.actions : [])]
  .some((a) => a !== undefined && a !== null && a !== '' && !NOT_A_HAND.has(String(a)));
const startOf = (e) => (Number(e.episodeStartTs) > 0 ? Number(e.episodeStartTs) : Number(e.ts) - Number(e.durationMs || 0));
// A device's name, as it is written out. The collector names a device by his alias for it, by the name its page sent
// (anyone's page sends any name it is given, ?device= in its address, and the collector keeps up to 120 characters of
// it), or by one it makes from the browser's user agent ("iPad · Chrome 159 · GPU"). With none of these, as from a
// script that sends no user agent, it falls back to the device's id (collector/src/stats-episodes.js rowToEpisode),
// and the block goes into REQUESTS.md, which is public: such a device is written as NO_NAME, and told from another by
// its number (deviceWords). Any name is cut to NAME_MAX characters, on one line, without the marks that would make
// Markdown of it there (backticks, brackets, asterisks, pipes, backslashes) or a link (a scheme's "://", "www.").
const NO_NAME = 'a device with no name';
const NAME_MAX = 60;
const ID_SHAPE = /^dev_[0-9a-z_-]{6,}$/i;   // (the page's ids, src/skip-log.js, the collector's fallback ones, and the like)
const labelOf = (e) => {
  const id = e && typeof e.deviceId === 'string' ? e.deviceId.trim() : '';
  const name = String((e && (e.deviceLabel || e.deviceName)) || '').replace(/[`*[\]<>|\\]+/g, '')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/|\bwww\./gi, '').replace(/\s+/g, ' ').trim();
  if (!name || name === '?' || /^unknown device$/i.test(name) || (id && name === id) || ID_SHAPE.test(name)) return NO_NAME;
  return name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1).trimEnd()}…` : name;
};
// (a device as the collector tells devices apart: its label, and its id where the row has one. The label alone is the
//  collector's auto name, "iPad · Chrome 159 · GPU", which a stranger's iPad shares with his; the id is never written out)
const deviceKeyOf = (e) => `${labelOf(e)}\u0001${(e && typeof e.deviceId === 'string' && e.deviceId) || ''}`;
const drew = (e) => Number(e.frames) > 0;
const truthy = (v) => v === true || v === 1 || (typeof v === 'string' && v.trim() !== '' && !/^(?:0|false|no|off)$/i.test(v.trim()));
const objectOf = (v) => {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  if (typeof v === 'string' && v.trim().startsWith('{')) { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : null; } catch { return null; } }
  return null;
};

/**
 * The transport's stamp an episode carries (`tx`, src/skip-log-capture.js transportStamp, from Sat 12 Dec 2026): what
 * the tab had so far sent and the collector stored, what the collector refused on purpose, what failed, what the page
 * dropped, what the sample left out, how long sends were held, the last answer's status, the sample's rate, the time
 * since the last input and since the page last logged anything, whether the tab was visible and focused, whether the
 * browser was online, and whether a driven browser sent it. As an object; null where the episode has none. The
 * collector's compact list carries `sinceInputMs`, `sinceActivityMs`, `visible` and the five counters (refused,
 * dropped, failed, shed, circuitOpenMs), its full record the whole stamp; a record that keeps it inside the diagnostics
 * is read there too.
 */
export function txOf(e) {
  if (!e) return null;
  return objectOf(e.tx) || objectOf(e.diagnostics && e.diagnostics.tx) || null;
}

// (a time of the stamp in ms, or null where it holds none or nothing that is one)
const stampMs = (e, key) => {
  const tx = txOf(e);
  const v = tx ? tx[key] : undefined;
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * Did a driven browser or the lab make this episode? The page says so (`tx.auto`: navigator.webdriver, a headless
 * Chrome, or `auto=1` or `lab=1` in the address), or the collector does (`auto`: that stamp, or a driver's name in the
 * browser's user agent). Such episodes are not his use: the block counts them apart.
 */
export function isAutomated(e) {
  if (!e) return false;
  const tx = txOf(e);
  return truthy(e.auto) || !!(tx && truthy(tx.auto));
}

/**
 * The stamp's `tx.sinceInputMs`: the ms from the last pointer, touch, wheel or key input the page saw this session to
 * the episode's end, from listeners the transport itself keeps on the window (pointerdown, a pointermove with a button
 * or a finger down, wheel, keydown, touchstart). Null where the episode has no such time: no stamp, or no input this
 * session (inputKnown tells the two apart). The stamp is made when the episode is handed to the transport, at its end,
 * so a send held back later does not lengthen it. (In the stamp's first form, never deployed, this field held the time
 * since the page's last activity of any kind, a skip as much as a hand; that is `sinceActivityMs` now.)
 */
export function sinceInputOf(e) { return stampMs(e, 'sinceInputMs'); }

/**
 * The stamp's `tx.sinceActivityMs`: the ms from the last thing the page logged (a skip, a pop, a ghosted frame, a tier
 * change, an input) to the episode's end; null where it has none. A tab left open on a view that skips keeps it short,
 * so it is never a sign of a hand: it only says the page was still busy.
 */
export function sinceActivityOf(e) { return stampMs(e, 'sinceActivityMs'); }

/**
 * Does the episode's stamp say when its tab last had an input, or that it had none this session (`sinceInputMs` null)?
 * False with no stamp, or with one that does not say: such an episode is judged by its action alone (presence). The
 * collector writes `sinceInputMs` on every row whose stamp it kept, null where the page saw no input (its
 * sanitizeTransportStamp keeps a null, and the compact list's episodeTags writes the key whenever a stamp is there), so
 * a stamp without the key is read as one that does not say, never as no input.
 */
export function inputKnown(e) {
  const tx = txOf(e);
  if (!tx || !Object.prototype.hasOwnProperty.call(tx, 'sinceInputMs')) return false;
  return tx.sinceInputMs === null || sinceInputOf(e) !== null;
}

/**
 * Was someone at the page, was a hand on it, and how is that known? { attended, hand, by, sinceInputMs }. `attended`
 * says someone may have been watching (Play is watched); `hand`, that a hand was on it: the views, the nearest episode
 * and the worst episode go to a hand first, since Play left running reports all the while (a Pixel 9 tab on Play led the
 * list and won the nearest at Fri 11 Dec 16:40, while he spoke of the iPad's half-plane). `by` is
 * - 'input': the stamp's last input came under five minutes before the episode ended, with its tab not hidden: a hand
 *   was there, whatever the action (a page that reports 'ambient' a moment after a touch is still under a hand);
 * - 'hidden': an input came that recently, and the episode was sent with its tab hidden (tx.visible false). A switch
 *   to another tab or app hands the episode over so (reason 'hidden'), though the hand left the page a moment before;
 *   a navigation or a reload hands it over on pagehide, which comes before the page is hidden, so in Chrome that one
 *   says visible and reads 'input' (round 3's check: reason pagehide, visible true, an input 2.5 s before). A close
 *   was not tried: Chrome can take a closing tab off the screen before it unloads it, and then it reads 'hidden' too.
 *   The input clock decides either way, and 'hidden' is only the wording: a hand was on it, as with 'input', whatever
 *   the action. It can be the view he spoke of, left to speak, and the collector keeps it by the same clock
 *   (THIN_RULES, where tx.visible decides nothing). Until round 3 of the audit its action decided, and the collector
 *   kept such episodes while the reader called them nobody's. (Whose hand, presence cannot say: a stranger's is a hand
 *   too. His devices are told by their ids, `owners`);
 * - 'play': Play, with no input for five minutes or more, or none this session: he watches Play, so it stays among his
 *   views, said to be without a hand;
 * - 'no-input': no input for five minutes or more, or none this session, and no Play: nobody's hand was on it;
 * - 'action': no stamp, or one that does not say (every episode before the page sent the stamp's second form). An
 *   episode names its main action; a page left open reports 'ambient' (the audit: 40% of a sample were), and loading,
 *   coming back to the tab or to a page woken from its sleep, and sleeping are no one at it either. Any other action
 *   counts as someone there, and as a hand only where the episode shows an action besides Play and 'view' (showsHand),
 *   which the page names with no hand. (The collector thins such an episode only where its action is 'ambient':
 *   isUnattendedEpisode. So this rule leaves out more than the collector thins, never less.)
 * `sinceInputMs` is the stamp's time, null where it has none. (The stamp's time since the page last logged anything,
 * sinceActivityOf, decides nothing: a tab left open on a view that skips logs a skip every few seconds, and taken for a
 * hand such a tab joined his views and won the nearest by time, as a Pixel 9 tab left open did at Fri 16:40 and 17:57.)
 */
export function presence(e) {
  const action = String((e && e.primaryAction) || '');
  const byAction = !UNATTENDED.has(action);
  if (!inputKnown(e)) return { attended: byAction, hand: byAction && showsHand(e), by: 'action', sinceInputMs: null };
  const since = sinceInputOf(e);
  if (since !== null && since < ATTENDED_MS) return { attended: true, hand: true, by: txOf(e).visible === false ? 'hidden' : 'input', sinceInputMs: since };
  if (action === 'play') return { attended: true, hand: false, by: 'play', sinceInputMs: since };
  return { attended: false, hand: false, by: 'no-input', sinceInputMs: since };
}

/** Was someone at the page (presence, above)? */
export function attended(e) { return presence(e).attended; }

/**
 * The grade the bar showed when the episode was sent: `topbarGrade` where the record carries it (the page's own word
 * for it since Sat 12 Dec 2026; the collector keeps it in the full record), else the word in `markFace` (the bar's
 * own line, "52 fps · 60 Hz · 17 skips · 0 pops · sharp"), else `fidGrade`, the effective grade. Never
 * `fidWorstGrade`: the worst of the episode is not what he saw, and at 11 of 18 blur complaints the bar had said
 * "sharp" (the audit, row 11).
 */
export function barGrade(e) {
  const top = String((e && e.topbarGrade) || '').trim().toLowerCase();
  if (GRADE[top] !== undefined) return top;
  for (const part of String((e && e.markFace) || '').split('·')) {
    const w = part.trim().toLowerCase();
    if (GRADE[w] !== undefined) return w;
  }
  const g = String((e && e.fidGrade) || '').toLowerCase();
  return GRADE[g] !== undefined ? g : '';
}

/** Play's pace in an address: `rate=4` is four times the page's own; none is the page's own (null). */
export function playRateOf(hash) {
  const m = /(?:^|[#&?])rate=(-?\d+(?:\.\d+)?)(?=&|$)/.exec(String(hash || ''));
  return m ? Number(m[1]) : null;
}

/** Skips per 1000 frames, to a tenth; null where nothing was drawn. */
export function per1000(skips, frames) {
  const f = Number(frames) || 0;
  return f > 0 ? Math.round(10000 * (Number(skips) || 0) / f) / 10 : null;
}

/**
 * Does an episode carry the meter's own numbers (fps, Hz, how the skips were counted, the p95, the bar's line)? The
 * collector's rows do, always. jerk-daily's store keeps skips, pops and frames only, and the block it makes from them
 * (tools/jerk-daily/lib/notes.mjs telemetryBlock, whose test reads each view line whole) keeps its shape: the lines
 * written under a line need the meter. Those are, under each of the first three views whose episodes carry it, the
 * meter, what happened (Play, anomalies, tiers, presses) and the transport's counts; under the view of the worst
 * episode, that episode and its slowest; and under the nearest episode, the bar and the meter (with the frames its rate
 * says were missed), Play and what happened, the presses and script errors, and the transport's counts. The lines that
 * need no meter are written for any episode: the device and the view his words name, the views (with who was at each,
 * which of several devices of one name, and which are his), the automated count, a list cut short, and under the
 * nearest whose device it is, who was at it, whether its full record calls it automated, and a record not read.
 */
const hasMeter = (e) => ['fps', 'hz', 'by', 'markFace', 'intervalP95Ms'].some((k) => e[k] !== undefined && e[k] !== null);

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

// (what he calls a gesture, and the actions the page records for it: a finger's drag (on the surface view, a
//  surface-drag, or a surface-turn of the eye), the coast after a flick and a wheel's scroll for "scrolling"; turning
//  the surface for "spinning" or "rotating"; a touch pinch, and a trackpad's or a ctrl-wheel's, for "zoom"; a slider's
//  scrub for "slider"; Play for "play". "Flicker" is a fault he sees, not a gesture; "turn" alone is left out, since he
//  says it of Play and the marks ("turn on")
const GESTURES = [
  { kind: 'scroll', re: /\b(?:scroll\w*|swip\w*|drag\w*|fling\w*|flick(?!er)\w*|pan|pans|panned|panning)\b/, actions: ['drag', 'coast', 'wheel', 'surface-drag', 'surface-turn'] },
  { kind: 'turn', re: /\b(?:spin|spins|spinning|rotat\w*|turning)\b/, actions: ['surface-turn', 'surface-drag', 'turn'] },
  { kind: 'zoom', re: /\b(?:zoom\w*|pinch\w*)\b/, actions: ['zoom-pinch', 'zoom'] },
  { kind: 'slide', re: /\b(?:slider\w*|sliding|scrub\w*|twist\w*)\b/, actions: ['slide'] },
  { kind: 'play', re: /\b(?:play|plays|played|playing)\b/, actions: ['play'] },
];

// Scrolls is a print (src/page.template.html, data-print="scrolls"), and "scrolls" a verb: his note of Fri 11 Dec 18:29,
// "the scrolls animation is really nice, but it should be less clunky. I'm seeing a lot of skips during animations",
// named the print, and read as the gesture it sent the worst episode to the drags he had not spoken of. The print is
// "the scrolls" (or under, in, on, of, with them), "scrolls" before a word that names a print or what it does, and
// "Scrolls" capitalised inside a sentence; any other "scrolls" is his hand's.
const SCROLLS_PRINT = /\b(?:the|under|in|on|of|with) scrolls\b|\bscrolls (?:view|pattern|print|visuali[sz]ation|animation|motif|look|looks|is|are)\b/gi;
const SCROLLS_NAMED = /(?<![.!?]\s*)(?<=\S\s+)Scrolls\b/g;
const scrollsAsPrint = (r) => String(r || '').replace(SCROLLS_NAMED, '⟨print⟩').replace(SCROLLS_PRINT, ' ⟨print⟩ ');

/**
 * The gestures a note's words name, in any reading the recogniser gave: each { kind, word, actions }, where `word` is
 * the word he used and `actions` the page's names for what his hand did. The worst episode of a view is taken from
 * these first (worstOf): the nearest episode can be a pinch while he spoke of scrolling. Scrolls, the print, is no
 * gesture (scrollsAsPrint).
 */
export function actionsNamed(text) {
  const out = [];
  for (const r of readings(text)) {
    const t = scrollsAsPrint(r).toLowerCase();
    for (const g of GESTURES) {
      const m = g.re.exec(t);
      if (m && !out.some((o) => o.kind === g.kind)) out.push({ kind: g.kind, word: m[0], actions: g.actions });
    }
  }
  return out;
}

// The prints by what he calls them: the print menu's names (src/page.template.html, where Voronoi is `chain`, Commas is
// `drops` and Ripples is `waves`), the page's ids (src/page.js PRINTS), and the recogniser's spellings that jerk-daily's
// reader of his notes has met (tools/jerk-daily/lib/notes.mjs PRINT_RULES, which these follow; it is not imported,
// since it loads this module). A word that is also a verb or a common noun (scrolls, drops, rings, fluid) names the
// print only as a print. Each rule gives the print ids the telemetry may carry for it.
const PRINT_WORDS = [
  [['jets'], /\bjets?\b|\bjet's\b|\bjuts\b/],
  [['chain'], /\bvoronoi\b|\bchain ?mail\b|\bchain\b/],
  [['scrolls'], /⟨print⟩/],
  [['drops', 'commas'], /\bcommas?\b/],
  [['drops'], /\b(?:the|under|in|on|of|with) drops\b|\bdrops (?:view|pattern|print|visuali[sz]ation|animation|motif)\b/],
  [['weave'], /\bweaves?\b/],
  [['kagome'], /\bkagome\b/],
  [['pebbles'], /\bpebbles?\b/],
  [['waves', 'ripples'], /\bripples\b/],
  [['rings'], /\b(?:the|under|in|on|of|with) rings\b|\brings (?:view|pattern|print)\b/],
  [['clocks'], /\bclocks?\b/],
  [['geodesics'], /\bgeodesics?\b/],
  [['pinwheels'], /\bpinwheels?\b/],
  [['fluid'], /\bfluid (?:view|print|visuali[sz]ation)\b/],
];
// The charts by what he calls them (src/chart.js and src/euclid-chart.js CHARTS, and the telemetry's `globe`), after
// jerk-daily's CHART_RULES: "the upper half plane" is `uhp`, "Poincaré" (heard "point array") the disc, a sphere the globe.
const CHART_WORDS = [
  [['klein'], /\bklein\b|\bclient (?:disc|disk|view|visuali[sz]\w*|model)\b/],
  [['uhp'], /\bhalf[- ]?plane\b|\bhalf blade\b|\buhp\b/],
  [['stereo'], /\bstereographic\b/],
  [['peirce'], /\bpeirce\b|\bpierce\b|\bquincuncial\b/],
  [['riemann'], /\briemann\b/],
  [['ring'], /\bconformal ring\b|\bring view\b/],
  [['logpolar'], /\blog[- ]?polar\b/],
  [['proj'], /\bprojective\b/],
  [['globe'], /\bglobes?\b|\bspheres?\b/],
  // (no \b after "é", which is no word character to a regular expression: "Poincaré disc" would not end a word there)
  [['disc'], /\bpoincar[eé](?![a-z])|\bpoint(?:-| )?(?:disc|disk|array|curry)\b|\bdis[ck]\b/],
  [['plane'], /\bflat (?:plane|space|strip|view)\b|\beuclidean plane\b/],
];

// A signature as he says it: its digits as digits or words ("six three two", "632"), a mirror as "star", a cusp as
// "infinity", a cross-cap as "cross", a puncture as "dot"; with spaces, commas or dashes between, or none between digits.
// A run of symbols is one signature: `333` is not said inside "three three three three". Null for a signature with a
// symbol this does not read (a handle, a funnel, a colour mark), which is then never matched.
const SIG_WORD = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine' };
const SIG_SYMBOL = '(?:[2-9*∗∞×•]|two|three|four|five|six|seven|eight|nine|star|infinity|infinite|cross|dot)';
function sigPattern(sig) {
  const parts = [];
  for (const ch of String(sig || '').replace(/∗/g, '*')) {
    if (SIG_WORD[ch]) parts.push(`(?:${ch}|${SIG_WORD[ch]})`);
    else if (ch === '*') parts.push('(?:\\*|∗|star)');
    else if (ch === '∞') parts.push('(?:∞|infinity|infinite)');
    else if (ch === '×') parts.push('(?:×|cross)');
    else if (ch === '•') parts.push('(?:•|dot)');
    else return null;
  }
  if (parts.length < 2) return null;
  // (not after or before another symbol, which would make it part of a longer signature; a symbol's word counts only
  //  as a word of its own: "eight" in "height" is none)
  return new RegExp(`(?<!(?<![\\p{L}])${SIG_SYMBOL}[\\s,-]*)(?<![\\p{L}\\p{N}])${parts.join('[\\s,-]*')}`
    + `(?![\\s,-]*${SIG_SYMBOL}(?![\\p{L}]))(?![\\p{L}\\p{N}])`, 'iu');
}

/**
 * The view a note's words name, in any reading the recogniser gave: the prints and charts they name, as the
 * telemetry's ids (`prints`, `charts`; `printGroups` and `chartGroups` give the ids each word stands for, "commas" being
 * `drops` or `commas`), and `said(view)`, which also tells whether they say the view's signature ({ sig, print, chart },
 * each a boolean): a signature is looked for among the views of the window, which are few. `score(view)` weighs what
 * was said: a signature 4, a chart 2, a print 1, so "3333, the upper half plane" puts the iPad's `3333` · uhp before the
 * Pixel's `3333` · disc. His words first: the view guessed from the telemetry missed the surface he named in 9 of 9
 * sampled notes (docs/reports/why-you-find-problems-first, section 6).
 */
export function viewsNamed(text) {
  const rs = readings(text).map((r) => scrollsAsPrint(r.replace(/[’‘]/g, '\'')));
  const low = rs.map((r) => r.toLowerCase());
  const groupsOf = (rules) => rules.filter(([, re]) => low.some((r) => re.test(r))).map(([ids]) => ids);
  const printGroups = groupsOf(PRINT_WORDS), chartGroups = groupsOf(CHART_WORDS);
  const prints = new Set(printGroups.flat()), charts = new Set(chartGroups.flat());
  const sigs = new Map();
  const sigSaid = (sig) => {
    const key = String(sig || '');
    if (!sigs.has(key)) { const re = sigPattern(key); sigs.set(key, !!re && rs.some((r) => re.test(r))); }
    return sigs.get(key);
  };
  const said = (v) => ({ sig: !!v && sigSaid(v.sig), print: !!v && prints.has(String(v.print || '')), chart: !!v && charts.has(String(v.chart || '')) });
  const score = (v) => { const s = said(v); return (s.sig ? 4 : 0) + (s.chart ? 2 : 0) + (s.print ? 1 : 0); };
  return { prints: [...prints], charts: [...charts], printGroups, chartGroups, said, score };
}

// (does an episode show one of these actions: as its main one, among the others it names, or Play running in it)
const doesAny = (e, actions) => actions.includes(String(e.primaryAction || ''))
  || (Array.isArray(e.actions) && e.actions.some((a) => actions.includes(String(a))))
  || (actions.includes('play') && truthy(e.playing));

// (the frames an episode must have drawn before its skip rate is worth naming as a view's worst: 300 are five seconds
//  at 60 Hz; a short one's rate swings on a skip or two)
export const WORST_MIN_FRAMES = 300;

/**
 * The worst episode of a list (one view's): the highest skips per 1000 frames among those that drew WORST_MIN_FRAMES
 * or more, taken from the episodes that show an action his words name (`wanted`, actionsNamed) when any does, and of
 * those, from the ones that ran in `near` ({ from, to }: three minutes before the note to one after it) when any did,
 * since his words speak of what he had just seen. Ties go to the one with more frames, then to the later. Returns
 * { e, rate, matched, near } where `matched` says whether the episode shows an action he named (null when he named
 * none) and `near` whether it ran in `near` (null with none given), or null where no episode drew enough.
 */
export function worstOf(episodes, wanted = [], { near = null } = {}) {
  const long = (episodes || []).filter((e) => Number(e.frames) >= WORST_MIN_FRAMES);
  if (!long.length) return null;
  const actions = wanted.flatMap((w) => w.actions);
  const isNear = (e) => !near || (startOf(e) <= near.to && Number(e.ts) >= near.from);
  const theirs = actions.length ? long.filter((e) => doesAny(e, actions)) : [];
  const pool = [theirs.filter(isNear), theirs, long.filter(isNear), long].find((p) => p.length);
  let best = null;
  for (const e of pool) {
    const rate = per1000(e.skips, e.frames);
    if (!best || rate > best.rate || (rate === best.rate && (Number(e.frames) > Number(best.e.frames)
      || (Number(e.frames) === Number(best.e.frames) && Number(e.ts) > Number(best.e.ts))))) best = { e, rate };
  }
  return { ...best, matched: actions.length ? theirs.length > 0 : null, near: near ? isNear(best.e) : null };
}

// (the transport's counters that say the record has a gap: episodes the collector refused on purpose, sends that
//  failed, episodes the page dropped or the sample left out, and the time sends were held; src/skip-log-capture.js
//  transportStamp. Each counts the tab's session so far, so a view takes the most any of its episodes carried)
const TX_HEALTH = ['refused', 'dropped', 'failed', 'shed', 'circuitOpenMs'];

// (the counters an episode's stamp carries, each null where it carries none: a count the collector did not pass on is
//  not a count of 0)
function txCounts(e) {
  const tx = txOf(e);
  if (!tx) return null;
  const out = {};
  let any = false;
  for (const k of TX_HEALTH) {
    const v = tx[k];
    const n = v === null || v === undefined || v === '' || typeof v === 'boolean' ? NaN : Number(v);
    out[k] = Number.isFinite(n) && n >= 0 ? n : null;
    if (out[k] !== null) any = true;
  }
  return any ? out : null;
}

// (the no-op presses an episode's compact row names, by the control each was on: the page puts the control in the
//  anomaly and the collector keeps it, so no full record is needed for it. A press the actions name with no anomaly
//  beside it, as an older page sent, is one whose control is not known)
function noopPresses(e) {
  const named = {};
  let unnamed = 0;
  for (const a of Array.isArray(e.anomalies) ? e.anomalies : []) {
    if (!a || a.kind !== 'noop-click') continue;
    const c = short(a.control || '', 40);
    if (c) named[c] = (named[c] || 0) + 1; else unnamed += 1;
  }
  const acts = Array.isArray(e.actions) ? e.actions : [];
  if (!Object.keys(named).length && !unnamed && (acts.includes('noop-click') || e.primaryAction === 'noop-click')) unnamed = 1;
  return { named, unnamed };
}

function newGroup(e) {
  return {
    device: labelOf(e), buildId: e.buildId || 'untagged', host: e.host || '?', origin: e.origin || '', page: e.page || '',
    sig: e.sig || '?', print: e.print || '?', chart: e.chart || '?', episodes: 0, skips: 0, pops: 0, frames: 0, ghostMax: 0,
    grade: 'sharp', actions: [], zoomMin: Infinity, zoomMax: -Infinity, canvas: [], first: Infinity, last: -Infinity,
    attended: false, hand: false, attendedBy: {}, handBy: {}, inputKnown: 0, sinceInputMin: null, since: {}, gap: Infinity, buildTs: null,
    // (where several devices of the window share its device's label: which of them it is, by the order of their views;
    //  and whether its device is one of his, by its id)
    deviceOrdinal: 0, devicesOfLabel: 1, named: false, viewScore: 0, his: false,
    // (the meter's numbers, where the episodes carry them)
    meter: false, fpsMin: Infinity, fpsMax: -Infinity, hz: [], drawHz: [], pacerDiv: 1, p95Max: 0, by: [], ghostFrames: null,
    playOn: 0, rates: [], anomalies: {}, tierChanges: 0, tierMin: Infinity, tierMax: -Infinity, dead: [], noop: [],
    noopControls: {}, noopUnnamed: 0, tx: null,
    // (its episodes that drew enough to be its worst, for worstOf; not written out)
    runs: [],
  };
}

// (the frames the page counted as ghosted, where the episode says: the collector's compact list has them since
//  Sat 12 Dec 2026)
const ghostFramesOf = (e) => {
  const v = e ? e.ghostFrames : undefined;
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

// (how many of its device's episodes the collector thinned since it kept the one before this one: `thinnedBefore`, on
//  the compact row and the full record since Sat 12 Dec 2026, written only where some were. THIN_RULES keeps one in
//  four of a busy device's unattended episodes, never of a device the collector knows as his. The count is kept for
//  the device at one address in one of the collector's isolates, and handed to that device's next kept episode, with
//  no limit in time and whatever that episode shows: so it belongs to the device, never to the view of the episode
//  that carries it. The thinned ones can be from long before (fifty minutes, in the round's review), from another
//  view, or from another tab of the device (the frozen Fenchel–Nielsen page keeps the same device id on
//  yaroslavvb.github.io), and those thinned after the device's last kept episode of a window are carried by a later
//  one, outside it; a count an isolate lost is carried by none. So the sum over a window is no bound either way on
//  what was thinned in those minutes. It is at most three for each kept episode, but more after a write that failed
//  (the collector then hands the count on again). 0 where the row says none)
const thinnedOf = (e) => {
  const v = e ? e.thinnedBefore : undefined;
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return 0;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

function addTo(g, e, win, handAt = (x) => presence(x).hand) {
  g.episodes += 1;
  if (handAt(e)) g.hand = true;
  g.skips += Number(e.skips) || 0;
  g.pops += Number(e.pops) || 0;
  g.frames += Number(e.frames) || 0;
  g.ghostMax = Math.max(g.ghostMax, Number(e.ghostMax) || 0);
  const gr = barGrade(e) || 'sharp';
  if ((GRADE[gr] || 0) > (GRADE[g.grade] || 0)) g.grade = gr;
  if (e.primaryAction && !g.actions.includes(e.primaryAction)) g.actions.push(e.primaryAction);
  if (Number.isFinite(Number(e.zoom))) { g.zoomMin = Math.min(g.zoomMin, Number(e.zoom)); g.zoomMax = Math.max(g.zoomMax, Number(e.zoom)); }
  if (e.canvasPx && !g.canvas.includes(e.canvasPx)) g.canvas.push(e.canvasPx);
  g.first = Math.min(g.first, startOf(e));
  g.last = Math.max(g.last, Number(e.ts));
  const pr = presence(e);
  if (pr.attended) { g.attended = true; g.attendedBy[pr.by] = (g.attendedBy[pr.by] || 0) + 1; }
  // (the episodes a hand was on by their own record, each way it was known: what the view's words go by, where `hand`
  //  also counts Play when his words name it)
  if (pr.hand) g.handBy[pr.by] = (g.handBy[pr.by] || 0) + 1;
  if (inputKnown(e)) {
    g.inputKnown += 1;
    if (pr.sinceInputMs !== null) g.sinceInputMin = g.sinceInputMin === null ? pr.sinceInputMs : Math.min(g.sinceInputMin, pr.sinceInputMs);
    // (the least time since an input among the episodes judged each way, for the view's words (viewWho): 'promoted' is
    //  a hand's by its input, its tab hidden or not, where its action alone would have said nobody's; min stays null
    //  where every one of them had no input this session)
    const k = (pr.by === 'input' || pr.by === 'hidden') && UNATTENDED.has(String(e.primaryAction || '')) ? 'promoted' : pr.by;
    const s = g.since[k] || (g.since[k] = { n: 0, min: null });
    s.n += 1;
    if (pr.sinceInputMs !== null) s.min = s.min === null ? pr.sinceInputMs : Math.min(s.min, pr.sinceInputMs);
  }
  if (Number(e.frames) >= WORST_MIN_FRAMES) g.runs.push(e);
  g.gap = Math.min(g.gap, Math.abs(Number(e.ts) - win.mid));
  if (!g.buildTs && e.buildTs) g.buildTs = e.buildTs;
  if (hasMeter(e)) g.meter = true;
  // (fps and the percentiles of an episode that drew nothing are the last view's, carried: the audit, row 40)
  const fps = Number(e.fps);
  if (drew(e) && fps > 0) { g.fpsMin = Math.min(g.fpsMin, fps); g.fpsMax = Math.max(g.fpsMax, fps); }
  if (drew(e) && Number(e.intervalP95Ms) > g.p95Max) g.p95Max = Number(e.intervalP95Ms);
  for (const k of ['hz', 'drawHz']) { const n = Math.round(Number(e[k])); if (n > 0 && !g[k].includes(n)) g[k].push(n); }
  if (Number(e.pacerDiv) > g.pacerDiv) g.pacerDiv = Math.round(Number(e.pacerDiv));
  if (e.by && !g.by.includes(String(e.by))) g.by.push(String(e.by));
  const gf = ghostFramesOf(e);
  if (gf !== null) g.ghostFrames = (g.ghostFrames || 0) + gf;
  if (truthy(e.playing)) { g.playOn += 1; const r = playRateOf(e.urlHash) ?? 1; if (!g.rates.includes(r)) g.rates.push(r); }
  const anomalies = Array.isArray(e.anomalies) ? e.anomalies : [];
  // (a no-op press is an anomaly to the page; here it stands with the presses, under its episode's id)
  for (const a of anomalies) { const k = a && a.kind ? String(a.kind) : ''; if (k && k !== 'noop-click') g.anomalies[k] = (g.anomalies[k] || 0) + 1; }
  g.tierChanges += Number(e.tierChanges) || 0;
  for (const t of [e.tierMin, e.tierMax]) if (t !== undefined && t !== null && t !== '' && Number.isFinite(Number(t))) { g.tierMin = Math.min(g.tierMin, Number(t)); g.tierMax = Math.max(g.tierMax, Number(t)); }
  const acts = Array.isArray(e.actions) ? e.actions : [];
  if (acts.includes('dead-click') || e.primaryAction === 'dead-click') g.dead.push(e.id);
  const presses = noopPresses(e);
  if (presses.unnamed || Object.keys(presses.named).length) {
    g.noop.push(e.id);
    for (const [c, k] of Object.entries(presses.named)) g.noopControls[c] = (g.noopControls[c] || 0) + k;
    g.noopUnnamed += presses.unnamed;
  }
  const counts = txCounts(e);
  if (counts) {
    g.tx = g.tx || Object.fromEntries(TX_HEALTH.map((k) => [k, null]));
    for (const k of TX_HEALTH) if (counts[k] !== null) g.tx[k] = Math.max(g.tx[k] ?? 0, counts[k]);
  }
}

// (the views written out, of which the worst episode's is one: formatNote prints six)
const VIEWS_SHOWN = 6;
// (an episode near the note, for its view's worst: from three minutes before his words to one minute after them)
const NEAR_BEFORE_MS = 3 * 60e3;
const NEAR_AFTER_MS = 60e3;

// (an episode of a list in a few words, for the worst and the slowest of a view: nothing of the visitor)
const runOf = (e) => ({
  id: e.id, ts: Number(e.ts), start: startOf(e), per1000: per1000(e.skips, e.frames), skips: Number(e.skips) || 0,
  frames: Number(e.frames) || 0, primaryAction: e.primaryAction || '', fps: drew(e) && Number(e.fps) > 0 ? Number(e.fps) : null,
  intervalP95Ms: Number(e.intervalP95Ms) > 0 ? Number(e.intervalP95Ms) : null,
});

/**
 * The episodes of a window, as the note needs them: grouped by device, build, host and view, with what the page
 * counted there; and the one that ended nearest the moment he spoke. His words come first: `named` (devicesNamed of
 * them) puts the views of a device he named first and takes the nearest episode from them when there is one, and
 * `views` (viewsNamed of them) puts next the views whose signature, chart or print they say, and takes the nearest from
 * those of the view they say most of. Then a hand before Play watched and Play watched before nobody (presence), so a tab
 * left on Play does not lead the list by its count, and then the nearer. Play is a hand's where his words name Play
 * (`actions` names the gestures, actionsNamed of his words). Devices are told apart by their ids, which are never
 * written out: views of two devices that share a label are said to be so, and `owners` (the ids of his devices, the
 * page's OWNER_DEVICE_IDS, which the command passes) marks which are his where a device not known to be his reported
 * too; it ranks nothing, since a new browser of his is on no list. A driven browser's or the lab's episodes
 * (isAutomated) are in no view of his: they are counted apart, by device. `worst` is a view's worst episode (worstOf),
 * with its slowest where that is another: the view is the first his words name, else the first a hand was on (one
 * whose episodes show the gesture his words name first), else the first Play was watched in. It costs no read, since
 * the compact list has it. `thinned` is how many episodes the kept ones of the window say the collector thinned before
 * them (thinnedOf), and `thinnedDevices` the same by device, the devices with any, the most first: { device, ordinal,
 * of, his, automated, thinned, episodes }, `episodes` being the device's in the window. The count is a device's and
 * never a view's, and no bound on what was thinned in the window (thinnedOf); no read either.
 */
export function summarize(episodes, win, { named = [], actions = [], views = null, owners = null } = {}) {
  const inWin = (episodes || []).filter((e) => Number(e.ts) >= win.from && startOf(e) <= win.to);
  const auto = inWin.filter(isAutomated);
  const human = inWin.filter((e) => !isAutomated(e));
  // (a press of Play is a hand's: where his words name Play, an episode it ran in counts as one)
  const playNamed = actions.some((a) => a.kind === 'play');
  const handAt = (e) => { const pr = presence(e); return pr.hand || (playNamed && pr.attended && doesAny(e, ['play'])); };
  const scoreOf = (v) => (views ? views.score(v) : 0);
  const ownerIds = owners instanceof Set ? owners : Array.isArray(owners) ? new Set(owners) : null;
  const isHis = (e) => !!ownerIds && typeof e.deviceId === 'string' && ownerIds.has(e.deviceId);
  const groups = new Map();
  const keyOfGroup = new Map();
  for (const e of human) {
    const k = deviceKeyOf(e);
    const key = [k, e.buildId || 'untagged', e.host || '?', e.origin || '', e.page || '', e.sig || '?', e.print || '?', e.chart || '?'].join('\u0001');
    let g = groups.get(key);
    if (!g) { g = newGroup(e); g.his = isHis(e); groups.set(key, g); keyOfGroup.set(g, k); }
    addTo(g, e, win, handAt);
  }
  const isNamed = (label) => named.some((d) => d.is(label));
  for (const g of groups.values()) { g.named = isNamed(g.device); g.viewScore = scoreOf(g); }
  const list = [...groups.values()].sort((a, b) => (b.named - a.named) || (b.viewScore - a.viewScore) || (b.hand - a.hand)
    || (b.attended - a.attended) || (a.gap - b.gap) || (b.episodes - a.episodes));
  // (several devices under one label: each is numbered by where its first view stands)
  const ordinal = new Map(), ofLabel = new Map();
  for (const g of list) {
    const k = keyOfGroup.get(g);
    if (!ordinal.has(k)) { const n = (ofLabel.get(g.device) || 0) + 1; ofLabel.set(g.device, n); ordinal.set(k, n); }
  }
  for (const g of list) { g.devicesOfLabel = ofLabel.get(g.device); g.deviceOrdinal = ordinal.get(keyOfGroup.get(g)); }
  // What the collector thinned, by device: a kept episode's count is of its device's episodes, whatever view the kept
  // one shows (thinnedOf), so it is said of the device. A device of these minutes whose every episode is automated has
  // no view and no number among the views: it is said to be automated.
  const byKey = new Map();
  for (const e of inWin) {
    const k = deviceKeyOf(e);
    const d = byKey.get(k) || { device: labelOf(e), thinned: 0, episodes: 0, automated: true, his: isHis(e), key: k };
    byKey.set(k, d);
    d.thinned += thinnedOf(e);
    d.episodes += 1;
    if (!isAutomated(e)) d.automated = false;
  }
  // (a tie goes to the device whose first view stands first; an automated one, with none, last)
  const firstView = new Map();
  list.forEach((g, i) => { const k = keyOfGroup.get(g); if (!firstView.has(k)) firstView.set(k, i); });
  const rankOf = (d) => firstView.get(d.key) ?? Infinity;
  const thinnedDevices = [...byKey.values()].filter((d) => d.thinned > 0)
    .sort((a, b) => (b.thinned - a.thinned) || (rankOf(a) - rankOf(b)))
    .map((d) => ({ device: d.device, ordinal: d.automated ? 1 : ordinal.get(d.key) || 1, of: d.automated ? 1 : ofLabel.get(d.device) || 1,
      his: d.his, automated: d.automated, thinned: d.thinned, episodes: d.episodes }));
  // The nearest: from a device his words name, if one reported, before any other (his words first), and within that
  // from the view his words say most of; within each, an episode that drew under a hand, then one that drew with
  // someone watching, then one that drew, then any; and of those the one that ended closest to the middle of the
  // note's stamp.
  const tiers = [];
  for (const base of named.length ? [human.filter((e) => isNamed(labelOf(e))), human] : [human]) {
    const top = base.reduce((m, e) => Math.max(m, scoreOf(e)), 0);
    for (const sub of top > 0 ? [base.filter((e) => scoreOf(e) === top), base] : [base]) {
      const drawing = sub.filter(drew);
      tiers.push(drawing.filter(handAt), drawing.filter(attended), drawing, sub);
    }
  }
  const pool = tiers.find((t) => t.length) || [];
  let nearest = null;
  for (const e of pool) if (!nearest || Math.abs(Number(e.ts) - win.mid) < Math.abs(Number(nearest.ts) - win.mid)) nearest = e;
  // (what his words named, and whether each such device reported in the window at all)
  const said = named.map((d) => {
    const reported = human.some((e) => d.is(labelOf(e)));
    return { name: d.name, reported, ...(!reported && auto.some((e) => d.is(labelOf(e))) ? { automatedOnly: true } : {}) };
  });
  const byDevice = {};
  for (const e of auto) byDevice[labelOf(e)] = (byDevice[labelOf(e)] || 0) + 1;
  // (what of a view his words say, and whether a view of these minutes shows it)
  const viewsSaid = views ? {
    sigs: [...new Set(list.filter((g) => views.said(g).sig).map((g) => g.sig))],
    prints: views.printGroups.map((ids) => ({ ids, shown: ids.filter((id) => list.some((g) => g.print === id)) })),
    charts: views.chartGroups.map((ids) => ({ ids, shown: ids.filter((id) => list.some((g) => g.chart === id)) })),
  } : null;
  // The worst episode, and the view it is taken from. The nearest episode is the one that ended closest to his words,
  // and at Fri 11 Dec 10:23 that was a pinch with 2 skips in the view where 136 had been counted. Where the first view
  // is one his words name (its device, or what they say of it), the view is taken from those named as much, a hand's
  // first, then one watched, then any; else from the views shown, a hand's that shows the gesture his words name, then
  // any hand's, then one where Play was watched. Never a view nobody was at that his words did not name; and where the
  // views his words name drew no long episode, no other device's view is put in their place: none is named.
  const noteEnd = win.at + 2 * (win.mid - win.at);
  const near = { from: win.at - NEAR_BEFORE_MS, to: noteEnd + NEAR_AFTER_MS };
  const wantedActions = actions.flatMap((a) => a.actions);
  const shows = (g) => wantedActions.length > 0 && g.runs.some((e) => doesAny(e, wantedActions));
  const shown = list.slice(0, VIEWS_SHOWN);
  const lead = shown[0];
  const namedPool = lead && (lead.named || lead.viewScore > 0) ? shown.filter((g) => g.named === lead.named && g.viewScore === lead.viewScore) : null;
  const from = namedPool || shown;
  let chosen = null;
  for (const tier of [from.filter((g) => g.hand && shows(g)), from.filter((g) => g.hand), from.filter((g) => g.attended), namedPool || []]) {
    for (const g of tier) { const w = worstOf(g.runs, actions, { near }); if (w) { chosen = { g, w }; break; } }
    if (chosen) break;
  }
  let worst = null;
  if (chosen) {
    const { g, w } = chosen;
    // (the view's slowest long episode by the bar's rate, where it is another and slower by more than a frame a second:
    //  the view's line gives its lowest fps, which the worst by skips need not have)
    const slow = g.runs.filter((e) => drew(e) && Number(e.fps) > 0).reduce((a, e) => (!a || Number(e.fps) < Number(a.fps) ? e : a), null);
    const wf = drew(w.e) && Number(w.e.fps) > 0 ? Number(w.e.fps) : null;
    worst = {
      view: list.indexOf(g), ...runOf(w.e), per1000: w.rate, matched: w.matched, near: w.near,
      afterNote: startOf(w.e) >= noteEnd, noteEnd,
      wanted: actions.map((a) => ({ kind: a.kind, word: a.word, actions: a.actions })),
      slowest: slow && slow !== w.e && (wf === null || Number(slow.fps) < wf - 1) ? runOf(slow) : null,
    };
  }
  return {
    count: inWin.length, groups: list, nearest, said, worst, viewsSaid,
    // (the episodes the window's kept ones, automated ones too, say the collector thinned before them: thinnedOf)
    thinned: inWin.reduce((n, e) => n + thinnedOf(e), 0), thinnedDevices,
    automated: { count: auto.length, devices: byDevice },
    devices: new Set(human.map(deviceKeyOf)).size,
    // (his devices are marked where a device not known to be his reported in these minutes too)
    marksHis: !!ownerIds && list.some((g) => g.his) && list.some((g) => !g.his),
    nearestNamed: !!(nearest && isNamed(labelOf(nearest))),
    nearestDevice: nearest ? { ordinal: ordinal.get(deviceKeyOf(nearest)) || 1, of: ofLabel.get(labelOf(nearest)) || 1, his: isHis(nearest) } : null,
  };
}

const short = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

/**
 * What the nearest episode's full record adds to its compact row: the presses that did nothing with their labels
 * (from its trace), its tier events, Play's steps and speed, its script errors, the largest stage, long tasks, the
 * catalog's glide, and the transport's counters where the collector keeps them only there. None of the visitor.
 */
export function detailOf(full) {
  if (!full || typeof full !== 'object') return null;
  const diag = objectOf(full.diagnostics) || {};
  const trace = Array.isArray(full.trace) ? full.trace.filter((s) => s && typeof s === 'object') : [];
  const presses = trace.filter((s) => s.op === 'dead-click' || s.op === 'noop-click')
    .map((s) => ({ kind: s.op === 'dead-click' ? 'dead' : 'no-op', label: short(s.label || s.control || s.id || '', 40), t: Number(s.t) || 0 }));
  const tiers = (Array.isArray(full.tierEvents) ? full.tierEvents : []).filter((t) => t && typeof t === 'object')
    .map((t) => ({ from: t.fromTier ?? null, to: t.toTier ?? null, reason: short(t.reason || t.mode || '', 24), t: Number(t.tRelMs) || 0 }));
  const play = objectOf(diag.play);
  const playSteps = trace.filter((s) => (s.op === 'play' && s.to) || s.op === 'play-rate')
    .map((s) => (s.op === 'play' ? { to: String(s.to), t: Number(s.t) || 0 } : { rate: [s.from ?? 1, s.to ?? 1], t: Number(s.t) || 0 }));
  const top = Array.isArray(full.topStages) && full.topStages[0] && full.topStages[0].name ? full.topStages[0] : null;
  const glide = trace.find((s) => s.op === 'catalog' && (s.half2MaxDtMs !== undefined || s.actualMs !== undefined)) || null;
  const msgs = Array.isArray(diag.jsErrorMsgs) ? diag.jsErrorMsgs : [];
  const tx = txOf(full);
  const barWord = String(full.topbarGrade || diag.topbarGrade || '').trim().toLowerCase();
  return {
    presses, tiers, playSteps, topbarGrade: GRADE[barWord] !== undefined ? barWord : '',
    play: play ? { kind: play.kind || '', v: Number.isFinite(Number(play.v)) ? Number(play.v) : null } : null,
    stage: top ? { name: short(top.name, 40), ms: Number(top.ms) || 0 } : null,
    errors: Math.max(Number(diag.jsErrors) || 0, msgs.length), firstError: msgs.length ? short(msgs[0], 100) : '',
    longTasks: Number(diag.longTasks) || 0, maxLongTaskMs: Number(diag.maxLongTaskMs) || 0,
    glide: glide ? { ms: Number(glide.actualMs) || 0, frames: Number(glide.frames) || 0, worstGapMs: Math.max(Number(glide.half1MaxDtMs) || 0, Number(glide.half2MaxDtMs) || 0) } : null,
    tx: tx ? txFields(tx) : null, automated: isAutomated(full), sinceInputMs: sinceInputOf(full),
    sinceActivityMs: sinceActivityOf(full), inputKnown: inputKnown(full),
  };
}

// (the transport's stamp by name, as src/skip-log-capture.js makes it and the collector keeps it (the shared
//  contract's part A), and nothing else a record might carry beside it)
const TX_KEYS = ['sent', 'refused', 'failed', 'dropped', 'shed', 'circuitOpenMs', 'lastStatus', 'sample', 'sinceInputMs', 'sinceActivityMs', 'visible', 'focused', 'online', 'auto'];
function txFields(tx) {
  const out = {};
  for (const k of TX_KEYS) {
    const v = tx[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string' && v && v.length <= 24) out[k] = v;
    else if (v === null && k === 'sinceInputMs') out[k] = null;   // (no input this session, as the page said it)
  }
  return out;
}

// (a moment inside an episode, from its start: to a tenth of a second)
const secs = (ms) => (Number(ms) < 59950 ? `${Math.round((Number(ms) || 0) / 100) / 10} s` : span(ms));

// (how long before an episode's end the last input came: a drag's is often a few ms, which "0 s" would misstate)
const ago = (ms) => (Number(ms) < 1000 ? 'under a second' : span(ms));

/** A stretch of time in the unit a reader takes in at a glance: seconds, minutes, hours, days. */
export function span(ms) {
  const s = Math.max(0, Number(ms) || 0) / 1000;
  if (s < 59.5) return `${Math.round(s)} s`;
  if (s < 3570) return `${Math.round(s / 60)} min`;
  const h = Math.round(s / 360) / 10;
  if (h < 48) return `${h} hour${h === 1 ? '' : 's'}`;
  const d = Math.round(s / 8640) / 10;
  return `${d} day${d === 1 ? '' : 's'}`;
}

// The build a commit of docs/ carries: tools/build.mjs writes `window.__ORBIFLOW_BUILD__="<sha>"` into docs/index.html,
// and that file is what GitHub Pages and the Spacesheep mirror serve. (The commit's subject usually names the build
// too, but not always: "Integrate the Commas mesh fix before rebuilding Orbiflow" brought in cfb7762's.)
export const DOCS_PATH = 'docs/index.html';
const BUILD_STAMP = /__ORBIFLOW_BUILD__="([0-9a-f]{7,40})"/;
// (the commits of docs/ read after an episode's build, at most: its own stamp and the next are the first two; past
//  these, every commit of docs/ counts as one more build, as each of the 28 stamped on main by Sat 12 Dec 2026 was)
const MAX_DOCS_SCAN = 12;
const FULL_SHA = /^[0-9a-f]{40}$/;

// (a run's cache, a Map, keeps what git said once: the build each commit of docs/ carries, and the commit an id names)
const remember = (cache, key, make) => {
  if (cache && cache.has(key)) return cache.get(key);
  const v = make();
  if (cache) cache.set(key, v);
  return v;
};

/**
 * The build id a commit's docs/index.html carries, or null where it carries none. `git grep` reads it out of the file
 * (3.8 MB) inside git, about a tenth of a second a commit; `cache` (a Map) keeps it for a run.
 */
export function stampOf(commit, git, { docsPath = DOCS_PATH, cache = null } = {}) {
  return remember(cache, `stamp ${commit} ${docsPath}`, () => {
    const m = BUILD_STAMP.exec(String(git(['grep', '-h', '-o', '-m', '1', '-E', BUILD_STAMP.source, commit, '--', docsPath]) || ''));
    return m ? m[1] : null;
  });
}

/**
 * How the build an episode ran stood against the build that was live when he spoke, from the history of the repository
 * the tool runs in. `git(args)` runs git there and gives its output, or null where git refused.
 *
 * A build's id is the commit it was built from (tools/build.mjs stamps `git rev-parse --short=7 HEAD`). The live build
 * at a moment is the one carried by main's last commit of docs/index.html before it (stampOf): a stamp goes live a few
 * minutes after its commit, once pushed and deployed. Commits that main had and the live build had not were not yet
 * served, so they make no build stale: they are counted apart, as commits in src/ not yet built. (Counted against main
 * itself, as until Sat 12 Dec 2026, the live build read "stale" whenever commits in src/ had landed and were not yet
 * stamped, which happens at every checkpoint: 18d7f19 at 17:20 that day, live since 13:05, read "11 commits, 4 hours
 * behind main".)
 *
 * Returns null for an id that is no commit name, { known: false } for one this repository does not have, else
 * { known, onMain, head, live, liveMs, relation, deployed, buildsBehind, buildsApprox, srcBehind, replacedMs,
 * unbuiltSrc }, null for what could not be told. `head` is main at the note's time, `live` the live build's id and
 * `liveMs` when its stamp was committed. `relation`: 'live' (the build was the live one); 'older' (an ancestor of the
 * live build's commit); 'newer' (a descendant of it: a preview, or a build stamped after the note); 'apart' (neither:
 * a branch's build); 'unknown' (the live build is a commit this clone lacks). For an older build: `buildsBehind`, the
 * builds newer than it that went live before the note (`buildsApprox` past MAX_DOCS_SCAN commits of docs/);
 * `srcBehind`, the commits in src/ between it and the live build; `deployed`, whether it was ever live itself; and
 * `replacedMs`, when the first build newer than it went live. `unbuiltSrc`: the commits in src/ that main had then
 * and the live build had not.
 */
export function staleness(buildId, atMs, git, { mainRef = null, srcPath = 'src', docsPath = DOCS_PATH, cache = null } = {}) {
  const sha = String(buildId || '').split('@')[0].trim();
  if (!/^[0-9a-f]{7,40}$/.test(sha) || typeof git !== 'function') return null;
  const firstLine = (args) => String(git(args) || '').trim().split('\n')[0];
  const full = (c) => remember(cache, `commit ${c}`, () => {
    const v = firstLine(['rev-parse', '--verify', '--quiet', `${c}^{commit}`]);
    return FULL_SHA.test(v) ? v : null;
  });
  const build = full(sha);
  if (!build) return { known: false };
  const out = {
    known: true, onMain: null, head: null, live: null, liveMs: null, relation: null, deployed: null,
    buildsBehind: null, buildsApprox: false, srcBehind: null, replacedMs: null, unbuiltSrc: null,
  };
  const ref = mainRef || remember(cache, 'main ref', () => ['origin/main', 'main'].find((r) => full(r)) || null);
  if (!ref || !Number.isFinite(Number(atMs))) return out;
  const before = `--before=${Math.floor(Number(atMs) / 1000)}`;
  const isAncestor = (a, b) => git(['merge-base', '--is-ancestor', a, b]) !== null;
  const count = (args) => { const v = git(args); const n = v === null ? NaN : Number(String(v).trim()); return Number.isFinite(n) ? n : null; };
  const head = firstLine(['rev-list', '-1', '--first-parent', before, ref]);
  if (!FULL_SHA.test(head)) return out;
  out.head = head.slice(0, 7);
  out.onMain = isAncestor(build, head);
  const [docsAt, docsSec] = firstLine(['log', '-1', '--first-parent', before, '--format=%H %ct', ref, '--', docsPath]).split(' ');
  if (!FULL_SHA.test(docsAt || '')) return out;
  out.live = stampOf(docsAt, git, { docsPath, cache });
  out.liveMs = Number(docsSec) > 0 ? Number(docsSec) * 1000 : null;
  if (!out.live) return out;
  const live = full(out.live);
  if (!live) { out.relation = 'unknown'; return out; }
  out.unbuiltSrc = count(['rev-list', '--count', `${live}..${head}`, '--', srcPath]);
  if (live === build) { out.relation = 'live'; out.deployed = true; return out; }
  if (!isAncestor(build, live)) { out.relation = isAncestor(live, build) ? 'newer' : 'apart'; return out; }
  out.relation = 'older';
  out.srcBehind = count(['rev-list', '--count', `${build}..${live}`, '--', srcPath]);
  // The commits of docs/ made after the build, oldest first: whether it went live itself, how many builds newer than
  // it went live, and when the first of those replaced it. A stamped build is newer only if its commit descends from
  // this one (one list for all of them: `--ancestry-path`); a stamp of an older build, or of a branch's, is not
  // counted, since a build's stamp can land after commits made since that build.
  const rows = String(git(['log', '--first-parent', '--reverse', '--format=%H %ct', `${build}..${docsAt}`, '--', docsPath]) || '')
    .trim().split('\n').filter(Boolean).map((l) => { const [c, s] = l.split(' '); return { c, ms: Number(s) * 1000 }; });
  const after = String(git(['rev-list', '--ancestry-path', `${build}..${docsAt}`]) || '').split('\n').filter((l) => FULL_SHA.test(l));
  const newer = new Set();
  let own = false;
  for (const r of rows.slice(0, MAX_DOCS_SCAN)) {
    const id = stampOf(r.c, git, { docsPath, cache });
    if (!id) continue;
    if (build.startsWith(id)) { own = true; continue; }
    const f = after.find((c) => c.startsWith(id));
    if (!f || newer.has(f)) continue;
    newer.add(f);
    if (own && out.replacedMs === null) out.replacedMs = r.ms;
  }
  out.deployed = own;
  out.buildsBehind = newer.size + Math.max(0, rows.length - MAX_DOCS_SCAN);
  out.buildsApprox = rows.length > MAX_DOCS_SCAN;
  return out;
}

const msOfStamp = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) && v > 1e12 ? v : null;
  const t = Date.parse(String(v || ''));
  return Number.isFinite(t) ? t : null;
};

/**
 * Words for how a build stood against the live one when he spoke (staleness, above), and for its age by its own stamp
 * (`buildTs`, which the page sends: tools/build.mjs writes the time of the build); '' where neither tells anything.
 * "Stale" is said only of a build older than the live one: a note spoken on it may ask for what had shipped (AGENTS.md,
 * "Link every note with its telemetry"). What main had and no build yet served is said apart.
 */
export function stalePhrase(st, { at = null, buildTs = null } = {}) {
  const out = [];
  if (st && st.known) {
    const unbuilt = Number(st.unbuiltSrc) > 0 && st.head ? `main then had ${many(st.unbuiltSrc, 'commit')} in src/ not yet built (main at ${st.head})` : '';
    if (st.onMain === false && st.head) out.push(`not on main at the note's time (${st.live ? `the live build was ${st.live}` : `main was at ${st.head}`})`);
    else if (st.relation === 'live') out.push('the live build at the note\'s time', unbuilt);
    else if (st.relation === 'older') {
      const builds = Number(st.buildsBehind) > 0 ? `${st.buildsApprox ? 'about ' : ''}${many(st.buildsBehind, 'build')}` : '';
      const src = Number(st.srcBehind) > 0 ? `${many(st.srcBehind, 'commit')} in src/` : '';
      const gap = (builds || src ? `, ${[builds, src].filter(Boolean).join(' and ')} newer` : '')
        + (st.srcBehind === 0 ? ', with no commit in src/ between them' : '');
      const replaced = st.replacedMs && Number.isFinite(at) && at >= st.replacedMs ? `; this one had been replaced ${span(at - st.replacedMs)} before the note` : '';
      out.push(`stale: ${st.deployed === false ? 'never a live build; ' : ''}the live build when he spoke was ${st.live}${gap}${replaced}`, unbuilt);
    } else if (st.relation === 'newer') out.push(`newer than the live build when he spoke (${st.live}): not yet in main's docs/, so a preview or a build stamped after the note`);
    else if (st.relation === 'apart') out.push(`neither the live build when he spoke (${st.live}) nor one before it: a branch's build`);
    else if (st.relation === 'unknown') out.push(`the live build when he spoke was ${st.live}, a commit this clone does not have`);
  }
  const bt = msOfStamp(buildTs);
  if (bt && Number.isFinite(at) && at >= bt) out.push(`built ${span(at - bt)} before the note`);
  return out.filter(Boolean).join('; ');
}

const HOSTS = { spacesheep: 'on Spacesheep', 'github-pages': 'on GitHub Pages', localhost: 'on a local server' };
const num = (x) => (Math.round(x * 100) / 100).toString();
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const fin = (x) => (Number.isFinite(x) ? x : null);
// (one value, two, or the range of more)
const spread = (vals) => { const v = [...vals].sort((a, b) => a - b); return v.length <= 2 ? v.join(' and ') : `${v[0]} to ${v[v.length - 1]}`; };
const ids = (list) => { const u = [...new Set(list)]; return `${u.length === 1 ? 'episode' : 'episodes'} ${u.slice(0, 3).join(', ')}${u.length > 3 ? ` and ${u.length - 3} more` : ''}`; };

/**
 * A view as JSON: no infinity where nothing was measured, and the transport's counters null where no episode carried
 * them (`tx` null where none carried any). Its episodes are not repeated: the worst of them is the summary's `worst`.
 */
export function groupJson(g) {
  const { runs: _runs, ...out } = g;
  for (const k of ['zoomMin', 'zoomMax', 'fpsMin', 'fpsMax', 'tierMin', 'tierMax', 'first', 'last', 'gap']) out[k] = fin(g[k]);
  out.tx = g.tx ? Object.fromEntries(TX_HEALTH.map((k) => [k, g.tx[k] ?? null])) : null;
  return out;
}

/** An episode as the JSON of the command gives it: its view, its counts, the meter's numbers; nothing of the visitor. */
export function slimEpisode(e) {
  if (!e) return null;
  const pr = presence(e);
  const kinds = {};
  for (const a of Array.isArray(e.anomalies) ? e.anomalies : []) if (a && a.kind) kinds[a.kind] = (kinds[a.kind] || 0) + 1;
  return {
    id: e.id, ts: e.ts, page: e.page, sig: e.sig, print: e.print, chart: e.chart, zoom: e.zoom, skips: e.skips, pops: e.pops,
    frames: e.frames, per1000: per1000(e.skips, e.frames), buildId: e.buildId, urlHash: e.urlHash, fps: e.fps, hz: e.hz,
    drawHz: e.drawHz, pacerDiv: e.pacerDiv, intervalP95Ms: e.intervalP95Ms, markFace: e.markFace, grade: barGrade(e) || null,
    playing: e.playing, playRate: playRateOf(e.urlHash), by: e.by, tierChanges: e.tierChanges, anomalies: kinds,
    ghostFrames: ghostFramesOf(e), buildTs: e.buildTs || null, thinnedBefore: thinnedOf(e),
    attended: pr.attended, hand: pr.hand, attendedBy: pr.by, automated: isAutomated(e), sinceInputMs: pr.sinceInputMs,
    inputKnown: inputKnown(e), sinceActivityMs: sinceActivityOf(e), tx: txCounts(e), noopPresses: noopPresses(e),
  };
}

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

// How long before its end an episode can have begun to draw. The collector bounds an episode by its end
// (stats-episodes.js parseQueryFilters: `ts >= bucketFrom`, `ts < bucketTo`), while a note's episodes are those that
// overlap its minutes (summarize), so one begun inside them and ended after them was never asked for (round 3's check
// of the audit: an episode begun 6.6 s before a window's end and ended 5.5 s after it). The page closes a drawing
// episode on a minute's timer (src/skip-log.js armPeriodic, maxEpisodeMs 60 s), which starts at every view, the load's
// too, afresh at every return to the tab (a browser may hold a hidden tab's timers, and run the one armed before the
// hide only after the return, before a frame), at an act (a gesture, a press, one that did nothing too, a slider), a
// skip, a pop, a tier or quality change, an anomaly or ghosting, and at a frame drawn while none is pending, the tab
// shown (noteFrameCounted: page-fidelity.js recordFrame tells the logger of every frame it tells the meter of, a
// streak's first too, whatever loop drew it, the main loop or Unfold's and Zip it up's, which turn, spin and step on
// loops of their own). It arms itself again at each minute while the meter has counted frames since the last episode
// sent or Play runs, and stops at the first minute that finds neither, the next frame drawn starting it again. It
// closes the episode at the next minute when it saw a skip, a pop, a tier change, an anomaly, a swipe or ghosting;
// after a minute of 60 frames or more twice in a row, then after max(3 x smoothPeriodicMs, 180 s), any other close
// starting that count again. So an episode that keeps drawing is closed within 180 s; 20 s more for the timer's fires
// coming late on a busy page. Until Sun 13 Dec 2026 a view, the load's too, started the timer only under Play, a return
// to the tab only within 30 s (by its tab-return act), and a frame never, so a page loaded on a print that moves by
// itself (the jets), left alone on a smooth device, drew one episode until its tab hid or went (the review of the
// audit's fourth round: 598 s, the time the tab stayed), as did a tab come back after more than 30 s hidden, and
// drawing begun again on a still page whose timer had stopped, with no act, no view and no return (the review of the
// sixth: 668 s, 600 of them drawn; of the seventh, the same with Zip it up turned by hand, whose frames reach the meter
// on a loop of its own). What still runs past it, and the reader misses: drawing that comes in short streaks, a few
// frames at a time, which the timer closes only at 60 frames and the idle flush only at 10, with no act or skip among
// them (the idle flush comes 8 s after a streak of frames ends, 5 s on Spacesheep: src/page-meter.js endStreak calls
// onMotionEnd, and each streak puts it off again). Those are frames the meter counts, and it counts none of a streak's
// first (src/vsync.js frame counts a frame only when it follows another of its streak): a streak of two counts one, and
// each frame below stands for such a streak; frames drawn one at a time count nothing, so they close nothing and send
// nothing, like a still picture, and no episode counts them. Frames from about 3 s apart up to that delay keep putting
// it off, and the timer, which counts them only at its minutes, has not seen 60 at its last minute within 200 s of the
// episode's start (180 s in where it began the episode itself; 140 to 200 s in otherwise, so that frames from about
// 2.4 s apart can run past too): a frame every 3.1 s makes 60 by 186 s and still runs 240 s, every 5 s 347 s. Where the
// first frame of such a trickle started the timer, on a still page whose timer had stopped, its minutes count from that
// frame: a frame every 5 s ends each episode 300 s after its first frame. Frames more than about 20 s apart come to 10
// so late that the idle flush, that delay after the tenth, ends the episode past 200 s (every 20.5 s: the tenth at
// 197 s, 205 s; every 25 s: the tenth at 242 s, 250 s), but past 200 s after its first frame only from about 21.3 s
// apart, nine gaps and that delay (21.7 s on Spacesheep): every 20.5 s ends 192.5 s after its first frame, which came
// 12.5 s after the idle flush that began the episode, and every 25 s 233 s; and fewer than 10 with no act go out only
// with whatever ends the episode next. An episode begun on a still picture counts the stillness in its length (a still
// page's episode stays open from its last send), so it can overlap minutes in which it drew nothing; the timer runs
// from what sets it drawing, an act, the return to the tab or the first frame itself, so what it drew stays within the
// bound, but for the trickles above. The test of this constant drives the page's own logger through the view's start at
// the load, the first frame's start on a still page and the trickles (an act or a skip there finds the view's timer
// pending, so it starts nothing); test/skip-log.test.js drives the return, the view's start with no frame told, a
// trickle begun on a still page, and drawing begun again there that the meter is told of through page-fidelity.js
// recordFrame alone (Zip it up's, Unfold's, the pattern's): at 60 a second, a streak of two every 5 s, whose episodes
// end as its trickle's do, and a frame alone every 5 s, which sends nothing.
export const LONGEST_EPISODE_MS = 200e3;

/**
 * The request that answers for a window, for the reader of the entry to repeat: the first page the command read;
 * `limit` episodes a page (the collector gives 500 at most). `window=all`: the collector's list otherwise keeps to the
 * last seven days whatever the bounds ask (stats-episodes.js parseQueryFilters takes the later start), so a note more
 * than a week old read "no episode within 4 minutes" until Sat 12 Dec 2026. The bounds keep the read to the window
 * either way, and to the `tailMs` after it (LONGEST_EPISODE_MS): the collector bounds an episode by its end, so one
 * that began in the window and ended after it is asked for too, and summarize keeps it by its overlap and leaves out
 * the rest of those minutes. `tailMs: 0` where the bound is already an episode's end: the command's later pages, and
 * its questions by device.
 */
export function queryUrl(win, { api = DEFAULT_API, limit = 500, tailMs = LONGEST_EPISODE_MS } = {}) {
  return `${api}/api/episodes?window=all&bucketFrom=${Math.round(win.from)}&bucketTo=${Math.round(win.to + tailMs)}&compact=1&limit=${limit}`;
}

/** The request for one episode's full record: one row of the store, and its device's. */
export function episodeUrl(id, { api = DEFAULT_API } = {}) {
  return `${api}/api/episodes/${encodeURIComponent(String(id))}`;
}

// The meter, as words: the skip rate and how it was counted, fps, the screen's and the drawn rate, the p95, and the
// frames counted as ghosted (with `sayNone`, for the nearest episode, even when none were: a note of ghosting over
// an episode that counted none is the meter's to answer first, principle 10).
function meterWords({ skips, frames, by, fpsMin, fpsMax, hz, drawHz, pacerDiv, p95, one, ghostFrames = null, sayNone = false }) {
  const out = [];
  const rate = per1000(skips, frames);
  out.push(rate === null ? 'no frames drawn' : `${num(rate)} skips per 1000 frames${by.length ? `, counted by ${by.join(' and ')}` : ''}`);
  if (Number.isFinite(fpsMin)) out.push(fpsMin === fpsMax ? `fps ${num(fpsMin)}` : `fps ${num(fpsMin)} to ${num(fpsMax)}`);
  if (hz.length) {
    const differs = drawHz.length && (drawHz.length !== hz.length || drawHz.some((d) => !hz.includes(d)));
    out.push(`${spread(hz)} Hz${differs ? `, drawn at ${spread(drawHz)}` : ''}${pacerDiv > 1 ? ` (pacerDiv ${pacerDiv})` : ''}`);
  }
  if (p95 > 0) out.push(`p95 ${one ? '' : 'up to '}${num(p95)} ms`);
  if (ghostFrames > 0) out.push(many(ghostFrames, 'ghosted frame'));
  else if (ghostFrames === 0 && sayNone) out.push('no ghosted frame counted');
  return out;
}

const kindsWords = (counts) => {
  const k = Object.entries(counts).sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]));
  return k.length ? `anomalies: ${k.slice(0, 6).map(([kind, n]) => `${kind} ${n}`).join(', ')}${k.length > 6 ? `, and ${k.length - 6} more kinds` : ''}` : '';
};
// (the transport's counts as the stamp gives them: the tab's session so far, as of the episode that carried them, not
//  what happened near the note; written only where one is above 0)
const TX_WORDS = { refused: 'refused', dropped: 'dropped', failed: 'failed', shed: 'left out by the sample' };
const txWords = (tx) => {
  if (!tx) return '';
  const p = [];
  for (const [k, word] of Object.entries(TX_WORDS)) if (Number(tx[k]) > 0) p.push(`${num(Number(tx[k]))} ${word}`);
  if (Number(tx.circuitOpenMs) > 0) p.push(`sends held ${span(Number(tx.circuitOpenMs))}`);
  return p.length ? `the transport, this tab so far: ${p.join(', ')}` : '';
};
const rateWord = (r) => `×${num(r)}`;

// (no-op presses by the control each was on, the most pressed first, and those whose control is not known)
const noopWords = (named, unnamed) => {
  const k = Object.entries(named).sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]));
  const parts = k.slice(0, 4).map(([c, n]) => (n > 1 ? `${c} ${n}` : c));
  if (k.length > 4) parts.push(`${k.length - 4} more`);
  if (unnamed) parts.push(`${unnamed} on a control not named`);
  return parts.join(', ');
};

// The lines under a view: its meter, then what happened in it, then the transport's counts. Only for views whose
// episodes carry the meter.
function viewLines(g) {
  const lines = [];
  lines.push(`the meter: ${meterWords({ skips: g.skips, frames: g.frames, by: g.by, fpsMin: g.fpsMin, fpsMax: g.fpsMax, hz: g.hz, drawHz: g.drawHz, pacerDiv: g.pacerDiv, p95: g.p95Max, one: g.episodes === 1, ghostFrames: g.ghostFrames }).join('; ')}`);
  const ev = [];
  if (g.playOn) ev.push(`Play on in ${g.playOn} of ${many(g.episodes, 'episode')}, at ${[...g.rates].sort((a, b) => a - b).map(rateWord).join(' and ')}`);
  const kinds = kindsWords(g.anomalies);
  if (kinds) ev.push(kinds);
  if (g.tierChanges > 0) ev.push(`${many(g.tierChanges, 'tier change')}${g.tierMin < g.tierMax ? ` (tiers ${g.tierMin} to ${g.tierMax})` : ''}`);
  if (g.dead.length) ev.push(`dead presses in ${ids(g.dead)}`);
  if (g.noop.length) ev.push(`no-op presses: ${noopWords(g.noopControls, g.noopUnnamed)} (${ids(g.noop)})`);
  if (ev.length) lines.push(ev.join('; '));
  const tx = txWords(g.tx);
  if (tx) lines.push(tx);
  return lines;
}

// The words for a view's worst episode (summary.worst), with its replay: when it ran against the note (begun after the
// note's stamp, or outside the three minutes before it to one after; the stamp may be when he began to speak or when
// he stopped, so "the note" and not "his words"), and the view's slowest long episode where that is another.
function worstLine(w, tz) {
  const named = (w.wanted || []).filter((a) => a.actions && a.actions.length);
  const acts = [...new Set(named.flatMap((a) => a.actions))];
  const said = named.map((a) => `"${a.word}"`).join(' and ');
  const head = w.matched ? `its worst episode of what his words name (${said}: ${acts.join(', ')})` : 'its worst episode';
  const meter = (r) => [r.fps !== null ? `fps ${num(r.fps)}` : '', r.intervalP95Ms !== null ? `p95 ${num(r.intervalP95Ms)} ms` : ''].filter(Boolean).join(', ');
  const ran = (r) => `${clock(r.start, tz)} to ${clock(r.ts, tz)}`;
  const m = meter(w);
  const none = w.matched === false ? ` (none of its episodes of ${WORST_MIN_FRAMES} frames or more shows ${acts.join(', ')}, which his words name)` : '';
  const when = w.near === false ? (w.afterNote ? ', begun more than a minute after the note' : ', ended more than 3 min before the note')
    : w.afterNote ? ', begun after the note' : '';
  const slow = w.slowest ? ` Its slowest: ${w.slowest.id}, ${w.slowest.primaryAction || 'no action'}, ${meter(w.slowest)}, `
    + `${num(w.slowest.per1000)} skips per 1000 frames, ${ran(w.slowest)} (\`node tools/repro-episode.mjs ${w.slowest.id}\`).` : '';
  return `${head}: ${w.id}, ${w.primaryAction || 'no action'}, ${num(w.per1000)} skips per 1000 frames (${many(w.skips, 'skip')} in ${w.frames})`
    + `${m ? `, ${m}` : ''}, ${ran(w)}${when}${none}. Replay: \`node tools/repro-episode.mjs ${w.id}\`.${slow}`;
}

// What a moment with no hand on it was, by the episode's action: a page left open, or asleep; but a page that was
// loading, or a tab he had come back to, is said to be that, never "a page left open" (item 3 of the audit's second
// round). `tab` adds what the row's ui says of the tab.
function whatWasIt(action, tab = '') {
  const t = tab ? `; ${tab}` : '';
  if (action === 'load') return `the page was loading (load${t})`;
  if (action === 'tab-return' || action === 'tab-return-reload') return `he had come back to the tab (${action}${t})`;
  if (action === 'idle-wake') return `he had come back to the page, which woke from its sleep (idle-wake${t})`;
  return `nobody at it (${action || 'no action'}${t}): a page left open`;
}

// The view's words for who was at it, after its actions (presence of its episodes): where an input made it a hand's
// though its actions would not have, the last input before an episode ended; Play watched with no input, or with no
// stamp and no action besides that only a hand makes; where no hand was, how long with no input, or by its actions what
// it was. '' for a view a hand was on by its actions (a drag needs no word of its input: the nearest episode's line
// gives that).
function viewWho(g) {
  const s = g.since || {};
  const hand = g.handBy || {};
  if (g.attended) {
    if (s.promoted) return `last input ${ago(s.promoted.min)} before an episode ended`;
    if (hand.input || hand.hidden || hand.action) return '';
    if (s.play) return s.play.min !== null ? `Play, no input for ${span(s.play.min)}` : 'Play, no input this session';
    // (Play left running and Play pressed are one action to the page: src/skip-log.js activeActionsList)
    if (g.actions.includes('play')) return 'Play, no other sign of a hand';
    return '';
  }
  if (s['no-input']) return s['no-input'].min !== null ? `no input for ${span(s['no-input'].min)}` : 'no input this session';
  const acts = g.actions.filter(Boolean);
  // (come back to: the tab, or the page woken from its sleep, or both)
  const back = (a) => a === 'tab-return' || a === 'tab-return-reload' || a === 'idle-wake';
  const woke = acts.includes('idle-wake');
  const to = !woke ? 'the tab' : acts.every((a) => a === 'idle-wake') ? 'the page, which woke from its sleep' : 'the page';
  if (acts.length && acts.every((a) => a === 'load')) return 'the page was loading';
  if (acts.length && acts.every(back)) return `he had come back to ${to}`;
  if (acts.length && acts.every((a) => a === 'load' || back(a))) return `the page was loading, or he had come back to ${woke ? 'it' : 'the tab'}`;
  return 'nobody at it';
}

// The nearest episode's line for who was at it (presence): a hand by its last input, Play watched with none, no input
// for a while or this session, or with no stamp what its action says. '' for an episode a hand was on by its action
// alone, as before the stamp. The stamp is the compact row's, or the full record's where the row has none.
function presenceLine(n, detail, tab) {
  const e = txOf(n) || !(detail && detail.tx) ? n : { ...n, tx: detail.tx };
  const pr = presence(e);
  const action = String(n.primaryAction || '');
  const since = pr.sinceInputMs;
  const last = since !== null ? `last input ${ago(since)} before the episode ended (tx.sinceInputMs)` : '';
  const none = since !== null ? `no input for ${span(since)} before the episode ended (tx.sinceInputMs)` : 'no input this session (tx.sinceInputMs null)';
  const doubt = 'which may not be what he spoke of';
  // (a page with no hand that was still busy: its skips keep the activity clock short, which says why it reported)
  const act = sinceActivityOf(e);
  const busy = act !== null && (since === null || act < since) ? `; the page had logged something ${ago(act)} before it ended (tx.sinceActivityMs)` : '';
  // (a tab hidden as the episode was sent: a switch to another tab or app hands it over so, and it can be his view
  //  left to speak; perhaps a close, which can hide the page first (untried); a navigation or a reload hands it over on
  //  pagehide, still visible in Chrome, which reads 'input')
  const hid = pr.by === 'hidden' ? '; its tab was hidden when the episode was sent (tx.visible false), as at a switch to another tab or app, or perhaps a close' : '';
  if (pr.by === 'input' || pr.by === 'hidden') return `a hand on it${UNATTENDED.has(action) ? ` (${action || 'no action'})` : ''}: ${last}${hid}`;
  if (pr.by === 'play') return `Play, ${none}: he may have been watching it`;
  if (pr.by === 'no-input') return `${UNATTENDED.has(action) ? `${whatWasIt(action, tab)}, with ` : 'nobody at it: '}${none}, ${doubt}${busy}`;
  return pr.attended ? '' : `${whatWasIt(action, tab)}, ${doubt}`;
}

// (a device's label, whether it is his where that is worth saying, and which of the window's devices of that name it is
//  where there are several: a stranger's iPad has the label of his, and devices with no name are told apart so too)
const deviceWords = (label, ordinal = 1, of = 1, his = false) => {
  const which = of > 1 ? `${ordinal} of ${of} ${label === NO_NAME ? 'such devices' : 'devices of that name'}` : '';
  const marks = [his ? 'his' : '', which].filter(Boolean);
  return `${label}${marks.length ? ` (${marks.join('; ')})` : ''}`;
};

// (the devices whose thinned counts are written out by name; the rest are summed)
const THINNED_SHOWN = 4;

// The line for what the collector thinned (summary.thinnedDevices): each device's count, as its kept episodes of these
// minutes say it, and what such a count is (thinnedOf): the device's, from no fixed stretch of time. '' where none.
function thinnedLine(summary) {
  const devs = summary.thinnedDevices || [];
  if (!devs.length) return '';
  const parts = devs.slice(0, THINNED_SHOWN).map((d, i) => `${i ? `${d.thinned}` : many(d.thinned, 'episode')} of `
    + `${deviceWords(d.device, d.ordinal, d.of, !!(summary.marksHis && d.his))}${d.automated ? ' (automated)' : ''}, `
    + `as ${d.episodes === 1 ? 'its 1 episode here says' : `its ${d.episodes} here say`}`);
  const rest = devs.slice(THINNED_SHOWN);
  if (rest.length) parts.push(`${rest.reduce((n, d) => n + d.thinned, 0)} of ${many(rest.length, 'more device')}`);
  return `thinned by the collector: ${parts.join('; ')}. A kept episode says how many of its device's the collector left `
    + 'out since it kept the one before (thinnedBefore): from a busy device not known as his (over 60 kept from it in the '
    + 'hour) it keeps one in four of those with no input for five minutes and no Play. So '
    + `${devs.length === 1 ? 'the count is the device\'s' : 'each count is its device\'s'}, not a view's: it may hold `
    + 'episodes from before these minutes or from another tab of the device, and those left out after the device\'s last '
    + 'episode here are counted on a later one';
}

// The lines under the nearest episode: whose it is and who was at it, what the bar read, what happened in it.
function nearestLines(n, summary, { detail = null, detailError = '', words = true } = {}) {
  const lines = [];
  const nd = summary.nearestDevice || {};
  const dev = deviceWords(labelOf(n), nd.ordinal, nd.of, !!(summary.marksHis && nd.his));
  const said = summary.said || [];
  // (said plainly, because at Fri 16:40 and 17:57 the nearest was a Pixel 9 tab left open while he spoke of another
  //  device, and the block showed it only by the device's name)
  if (said.length && !summary.nearestNamed) {
    const names = said.map((d) => d.name).join(' or ');
    const why = said.every((d) => d.automatedOnly) ? `only automated episodes came from ${said.length > 1 ? 'them' : 'it'} in these minutes`
      : said.length > 1 ? 'they reported nothing in these minutes' : 'it reported nothing in these minutes';
    lines.push(`another device's episode: his words name ${names}, and ${why}`);
  } else if (words && !said.length && summary.devices > 1) {
    lines.push(`his words name no device, and ${summary.devices} devices reported in these minutes: this is the episode of ${dev}`);
  }
  const ui = objectOf(n.ui) || {};
  const tab = [ui.hidden ? 'its tab was hidden' : '', ui.focused === false ? 'its window was not in front' : ''].filter(Boolean).join(', ');
  const who = presenceLine(n, detail, tab);
  if (who) lines.push(who);
  if (detail && detail.automated && !isAutomated(n)) lines.push('its full record marks it automated (tx.auto): a driven browser\'s, not his');
  if (hasMeter(n)) {
    const m = [];
    if (n.markFace) m.push(`the bar read "${short(n.markFace, 120)}"`);
    else if (detail && detail.topbarGrade) m.push(`the bar's grade: ${detail.topbarGrade}`);
    const fps = Number(n.fps);
    m.push(...meterWords({
      skips: n.skips, frames: n.frames, by: n.by ? [String(n.by)] : [], fpsMin: drew(n) && fps > 0 ? fps : NaN, fpsMax: fps,
      hz: Number(n.hz) > 0 ? [Math.round(Number(n.hz))] : [], drawHz: Number(n.drawHz) > 0 ? [Math.round(Number(n.drawHz))] : [],
      pacerDiv: Math.round(Number(n.pacerDiv)) || 1, p95: drew(n) ? Number(n.intervalP95Ms) || 0 : 0, one: true,
      ghostFrames: ghostFramesOf(n), sayNone: true,
    }));
    // (a steady rate under the target that the skip count does not see: five notes of his, the audit's row 3. The fps
    //  is the bar's rate over its last second of motion (src/latency.js recentFps, its last 60 intervals) and the skips
    //  are the whole episode's, so the two are set side by side only where the meter's p95 interval, over its last 300
    //  frames (src/latency.js, capacity 300: about five seconds), passes 1.25 frames at the drawn rate. A frame's time
    //  alone is passed by the jitter of a healthy page: the M5 at 60 Hz with no skip read a p95 of 17.6 ms on Fri 11 Dec)
    const target = Number(n.drawHz) > 0 ? Number(n.drawHz) : 60;
    const counted = per1000(n.skips, n.frames);
    const p95 = Number(n.intervalP95Ms);
    const late = 1.25 * 1000 / target;
    if (drew(n) && fps > 0 && fps < 0.9 * target && counted !== null && p95 > late) {
      const implied = 1000 * (target - fps) / fps;
      if (implied >= 2 * Math.max(counted, 1)) {
        m.push(`at the bar's rate over its last second of motion, ${num(fps)} fps of ${num(target)}, about ${Math.round(implied)} frames are missed per 1000 drawn, where the meter counted ${num(counted)} over the episode; the meter's p95 interval over its last 300 frames, ${num(p95)} ms, passes 1.25 frames (${num(late)} ms)`);
      }
    }
    lines.push(m.join('; '));
    const ev = [];
    const rate = playRateOf(n.urlHash);
    const v = detail && detail.play && detail.play.v !== null ? `, speed ${num(detail.play.v)}` : '';
    ev.push(truthy(n.playing) ? `Play on at ${rateWord(rate ?? 1)}${v}` : `Play off${rate !== null ? ` (its rate ${rateWord(rate)})` : ''}`);
    const steps = (detail && detail.playSteps) || [];
    if (steps.length) ev.push(`Play's steps: ${steps.slice(0, 3).map((s) => (s.rate ? `rate ${s.rate[0]} to ${s.rate[1]}` : String(s.to)) + ` at ${secs(s.t)}`).join(', ')}${steps.length > 3 ? ', …' : ''}`);
    const counts = {};
    for (const a of Array.isArray(n.anomalies) ? n.anomalies : []) if (a && a.kind && a.kind !== 'noop-click') counts[a.kind] = (counts[a.kind] || 0) + 1;
    const kinds = kindsWords(counts);
    if (kinds) ev.push(kinds);
    const tiers = (detail && detail.tiers) || [];
    if (tiers.length) ev.push(`${tiers.length === 1 ? 'tier' : 'tiers'} ${tiers.slice(0, 3).map((t) => `${t.from ?? '?'} to ${t.to ?? '?'} (${t.reason ? `${t.reason}, ` : ''}${secs(t.t)} in)`).join(', ')}${tiers.length > 3 ? `, and ${tiers.length - 3} more` : ''}`);
    else if (Number(n.tierChanges) > 0) ev.push(many(Number(n.tierChanges), 'tier change'));
    const gq = n.gpuMetrics && Number(n.gpuMetrics.gpuQueueMsMax);
    if (gq > 0) ev.push(`GPU queue up to ${num(gq)} ms`);
    if (detail && detail.stage && detail.stage.ms > 0) ev.push(`the largest stage ${detail.stage.name} ${num(detail.stage.ms)} ms`);
    if (detail && detail.longTasks > 0) ev.push(`${many(detail.longTasks, 'long task')}${detail.maxLongTaskMs > 0 ? `, up to ${num(detail.maxLongTaskMs)} ms` : ''}`);
    if (detail && detail.glide) ev.push(`the catalog's glide ${num(detail.glide.ms)} ms in ${many(detail.glide.frames, 'frame')}, its worst gap ${num(detail.glide.worstGapMs)} ms`);
    lines.push(ev.join('; '));
    const said2 = [];
    const presses = (detail && detail.presses) || [];
    if (presses.length) said2.push(`presses that did nothing: ${presses.slice(0, 4).map((p) => `${p.kind} "${p.label || '?'}" (${secs(p.t)} in)`).join(', ')}${presses.length > 4 ? `, and ${presses.length - 4} more` : ''}`);
    else {
      // (no full record in hand: the compact row still says that a press did nothing, and for a no-op press the
      //  control it was on, which the page puts in its anomaly and the collector keeps)
      const acts = Array.isArray(n.actions) ? n.actions : [];
      if (acts.includes('dead-click') || n.primaryAction === 'dead-click') said2.push('a dead press, its label in the full record');
      const np = noopPresses(n);
      const total = Object.values(np.named).reduce((a, b) => a + b, 0) + np.unnamed;
      if (total > 1) said2.push(`${total} no-op presses: ${noopWords(np.named, np.unnamed)}`);
      else if (total === 1) said2.push(np.unnamed ? 'a no-op press, its label in the full record' : `a no-op press on ${Object.keys(np.named)[0]}`);
    }
    if (detail && detail.errors > 0) said2.push(`${many(detail.errors, 'script error')}${detail.firstError ? `, the first: "${detail.firstError}"` : ''}`);
    if (said2.length) lines.push(said2.join('; '));
    // (the full record's stamp where it was read, else the compact row's counters; with the record, the sample's rate
    //  and the last answer too, which say whether the collector was shedding this tab. The transport starts lastStatus
    //  at 0 and sets it back to 0 on a new endpoint (src/skip-log-capture.js), and 0 is also its word for a network
    //  error: so 0 is a network error only where a send failed, and else no answer yet)
    const txs = (detail && detail.tx) || txOf(n);
    const tx = txWords(txs);
    if (tx) {
      const more = [];
      if (typeof txs.sample === 'number' && txs.sample >= 0 && txs.sample < 1) more.push(`its sample ${num(txs.sample)}`);
      if (txs.lastStatus === 0) more.push(Number(txs.failed) > 0 ? 'its last answer a network error' : 'no answer yet');
      else if (typeof txs.lastStatus === 'number' && txs.lastStatus !== 200) more.push(`its last answer ${txs.lastStatus}`);
      lines.push(tx + (more.length ? `; ${more.join(', ')}` : ''));
    }
  }
  if (detailError) lines.push(`(its full record could not be read: ${detailError})`);
  return lines;
}

// (the views under which the meter's lines are written: the first few, a hand's first)
const VIEWS_IN_FULL = 3;

// The words for what of a view his words say (summary.viewsSaid): the signatures, prints and charts a view of these
// minutes shows, which put their views first (after a device he named, where it reported), and the prints and charts
// no view shows, which say he spoke of a view that did not report. '' where his words say none.
function viewsSaidLine(vs, afterDevice = false) {
  if (!vs) return '';
  const and = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const shown = [...vs.sigs.map((s) => `\`${s}\``), ...vs.prints.flatMap((p) => p.shown.map((id) => `the print ${id}`)),
    ...vs.charts.flatMap((c) => c.shown.map((id) => `the chart ${id}`))];
  const unseen = [...vs.prints.filter((p) => !p.shown.length).map((p) => `the print ${p.ids[0]}`),
    ...vs.charts.filter((c) => !c.shown.length).map((c) => `the chart ${c.ids[0]}`)];
  const out = [];
  if (shown.length) out.push(`his words name ${and(shown)}: the views that show ${shown.length > 1 ? 'them' : 'it'} come first${afterDevice ? ', after the device he named' : ''}`);
  if (unseen.length) out.push(`${shown.length ? 'they also name' : 'his words name'} ${and(unseen)}, which no view of these minutes shows`);
  return out.join('; ');
}

/**
 * A note and its episodes as Markdown, in the shape of an entry of REQUESTS.md: the day and the time he spoke, his
 * words as the reader gave them, then what the page had told the collector. `buildNote(buildId, page, { at, buildTs })`
 * may say whose build an id is and how it stood against the live build when he spoke: the collector names the page of
 * an episode (`page`: 'orbiflow', or 'cut' for the Fenchel–Nielsen page), and for Orbiflow's builds of its first day,
 * which still reported as 'cut', the command asks git. `summary.detail` (detailOf of the nearest episode's full
 * record) and `summary.detailError` add to the nearest episode's lines.
 */
export function formatNote(note, summary, { tz = DEFAULT_TZ, padSec = DEFAULT_PAD_SEC, api = DEFAULT_API, win = null, buildNote = null, width = 116 } = {}) {
  const w = win || windowOf(note, { padSec, tz });
  const p = partsIn(w.at, tz);
  const day = `${p.weekday} ${p.d} ${MONTHS[p.mo - 1]} ${p.y}`;
  const lines = [];
  // (a line under a line: folded as a list item two columns in, every one of its lines indented with it)
  const sub = (text) => fold(`- ${text}`, width ? Math.max(20, width - 2) : 0, '  ').split('\n').map((l) => `  ${l}`).join('\n');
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
  const auto = (summary.automated && summary.automated.count) || 0;
  // (what the kept episodes say the collector thinned before them, which need not have been in these minutes: the
  //  device by device line below says what the count is (thinnedOf). No read is spent on it)
  const thinnedN = Number(summary.thinned) || 0;
  const thin = thinnedN > 0 ? `${summary.count === 1 ? 'it says' : 'they say'} the collector thinned ${thinnedN} other${thinnedN === 1 ? '' : 's'} before ${summary.count === 1 ? 'it' : 'them'}` : '';
  lines.push(`**Telemetry**, ${clock(w.from, tz, false)} to ${clock(w.to, tz, false)} (${summary.count} episode${summary.count === 1 ? '' : 's'}${auto ? `; ${auto} automated, left out of his views` : ''}${thin ? `; ${thin}` : ''}):`);
  lines.push('');
  // (the stretch's list held more than the command reads: what is missing is said, since it is the minutes before his
  //  words that go first, the list being read from its end. The stretch is the one asked for, which holds the minutes
  //  of every note close to this one. `his`: the episodes of his own devices in the minutes not read, which the command
  //  asked for by device)
  const cut = summary.listCut;
  if (cut && Number(cut.earliest) > w.from) {
    const stretch = `from ${clock(Number(cut.from ?? w.from), tz, false)} to ${clock(Number(cut.to ?? w.to), tz, false)}`;
    const held = cut.total !== null && Number.isFinite(Number(cut.total)) ? `held ${many(Number(cut.total), 'episode')} ${stretch} and ${cut.read} were read`
      : `held more than the ${cut.read} episodes read ${stretch}`;
    const before = clock(Number(cut.earliest), tz);
    const lost = Number.isFinite(cut.his) && cut.his !== null
      ? `before ${before} only his own devices' are below (${many(cut.his, 'episode')}, asked for by device; a browser of his that the page does not know as his is not among them)`
      : `nothing before ${before} is below`;
    lines.push(fold(`- the collector ${held}, the latest: ${lost} (ask again with a smaller --pad)`, width));
  }
  // (the minutes after the stretch, where an episode begun in these minutes can end, held more than the one page of
  //  them the command reads, its latest: one of these minutes that ended before what was read is missing, but his own
  //  devices', which the command asked for by device. `after.his`: those it found)
  const after = summary.afterCut && summary.afterCut.after;
  if (after && after.cut && Number.isFinite(Number(after.earliest))) {
    const end = clock(Number(summary.afterCut.to ?? w.to), tz, false);
    const tail = `that ended in the ${Math.round(LONGEST_EPISODE_MS / 1e3)} s after ${end}, where one begun in these minutes can end`;
    const held = after.total !== null && Number.isFinite(Number(after.total)) ? `held ${many(Number(after.total), 'episode')} ${tail}, and the latest ${after.read} were read`
      : `held more than the ${after.read} episodes read ${tail}, the latest`;
    const before = clock(Number(after.earliest), tz);
    const lost = Number.isFinite(after.his) && after.his !== null
      ? `of those that ended before ${before} only his own devices' are below (${many(after.his, 'episode')}, asked for by device; a browser of his that the page does not know as his is not among them)`
      : `nothing that ended before ${before} is below`;
    lines.push(fold(`- the collector ${held}: ${lost}`, width));
  }
  for (const d of summary.said || []) {
    lines.push(fold(d.reported ? `- his words name ${d.name}: its views come first`
      : d.automatedOnly ? `- his words name ${d.name}, and only automated episodes came from it in these minutes: the views below are other devices'`
        : `- his words name ${d.name}, and it reported nothing in these minutes: the views below are other devices'`, width));
  }
  const viewSaid = viewsSaidLine(summary.viewsSaid, (summary.said || []).some((d) => d.reported));
  if (viewSaid) lines.push(fold(`- ${viewSaid}`, width));
  summary.groups.slice(0, VIEWS_SHOWN).forEach((g, i) => {
    const where = HOSTS[g.host] || g.host;
    const whose = buildNote ? buildNote(g.buildId, g.page, { at: w.at, buildTs: g.buildTs }) : (g.page === 'orbiflow' ? ' (Orbiflow)' : '');
    const zoom = Number.isFinite(g.zoomMin) ? (g.zoomMin === g.zoomMax ? `, zoom ${num(g.zoomMin)}` : `, zoom ${num(g.zoomMin)} to ${num(g.zoomMax)}`) : '';
    const ghost = g.ghostMax >= 0.4 ? `, ghost ${num(g.ghostMax)}` : '';
    const grade = g.grade !== 'sharp' ? `, ${g.grade}` : '';
    // (who was at it (viewWho): by the stamp's last input where the episodes carry it, else by what the page was doing.
    //  A view with no action named, as jerk-daily's store can give, says nothing of who was there, unless the stamp does)
    const said = viewWho(g);
    const who = said ? ` (${said})` : '';
    const acts = g.actions.length ? `; ${g.actions.slice(0, 5).join(', ')}${who}` : (g.inputKnown && who ? `;${who}` : '');
    const pic = g.canvas.length ? `, picture ${g.canvas.slice(0, 2).join(' and ')}` : '';
    lines.push(fold(`- ${deviceWords(g.device, g.deviceOrdinal, g.devicesOfLabel, !!(summary.marksHis && g.his))}, build \`${g.buildId}\`${whose}, ${where}: \`${g.sig}\` · ${g.print} · ${g.chart}${zoom}${pic}; ${many(g.episodes, 'episode')}, ${many(g.skips, 'skip')}, ${many(g.pops, 'pop')}${ghost}${grade}${acts}`, width));
    if (g.meter && i < VIEWS_IN_FULL) for (const l of viewLines(g)) lines.push(sub(l));
    // (under the first view a hand was on, its worst episode and its replay: the nearest can be a calm one)
    if (g.meter && summary.worst && summary.worst.view === i) lines.push(sub(worstLine(summary.worst, tz)));
  });
  if (summary.groups.length > VIEWS_SHOWN) lines.push(`- and ${many(summary.groups.length - VIEWS_SHOWN, 'more view')}`);
  const thinnedSaid = thinnedLine(summary);
  if (thinnedSaid) lines.push(fold(`- ${thinnedSaid}`, width));
  if (auto) {
    const devs = Object.entries(summary.automated.devices || {}).sort((a, b) => b[1] - a[1]).map(([d, k]) => `${d} (${k})`).join(', ');
    lines.push(fold(`- ${many(auto, 'automated episode')} left out of his views (a driven browser's or the lab's, by tx.auto or the collector's flag): ${devs}`, width));
  }
  const n = summary.nearest;
  if (n) {
    const nd = summary.nearestDevice || {};
    lines.push(fold(`- nearest to the note: episode ${n.id} on ${deviceWords(labelOf(n), nd.ordinal, nd.of, !!(summary.marksHis && nd.his))}, ended ${clock(Number(n.ts), tz)}, \`${n.sig}\` · ${n.print} · ${n.chart}, ${many(Number(n.skips) || 0, 'skip')} and ${many(Number(n.pops) || 0, 'pop')} in ${many(Number(n.frames) || 0, 'frame')}. His view: ${LIVE_PAGE}#${n.urlHash || ''} . Replay: \`node tools/repro-episode.mjs ${n.id}\``, width));
    for (const l of nearestLines(n, summary, { detail: summary.detail || null, detailError: summary.detailError || '', words: !!note.text })) if (l) lines.push(sub(l));
  }
  lines.push(fold(`- the record: \`${queryUrl(w, { api })}\``, width));
  return lines.join('\n') + '\n';
}
