// lib/recheck.mjs — the queue of fixes waiting for his look (DESIGN-v2 §2; findings/process.md §1, scripts p18, p23).
//
// Writing a fix is quick; checking it on his device is the step that is missing: of 79 fixes since builds were
// stamped, 44 were never opened again in the note's own view on the device he spoke from (process.md, Fri 11 Dec
// 2026). So, for each of his notes of the last 14 days that a commit on main answers:
//  - the fix: the earliest commit on origin/main, at or after the note, whose message cites the note (its day and
//    time, ±1 minute; the citation formats are below);
//  - live: from the first episode, on one of his devices, whose build holds the fix;
//  - 're-seen': the note's device later shows an attended episode in the note's view (signature, print, chart and browser) on a build
//    holding the fix;
//  - 'reopened': a later note on the same device and view asks again about the same thing (of the same category, with
//    TOPIC_MIN distinctive words in common with the note), once the fix had reached him;
//  - else 'waiting', with the link that opens the note's own view: the page's pageUrl + '#' + its episode's address
//    (the page whose repository holds the fix: run.mjs makes the queue once per page, lib/pages.mjs pageView).
//
// Git is read through the spawnImpl it is given (lib/builds.mjs), so the tests run offline.
import { pacific } from './day.mjs';
import { ancestry, buildIdOf, dirtyBuild, fetchMain, git, MAIN_REF, repoDirOf, repoOf, resolveIds } from './builds.mjs';
import { loadGroup, slimLoad } from './load-context.mjs';
import { classifyReport, deviceHintsOf, fringeScale, jetReadingVisible, joinNotes, matchesNamedView, NOTE_NAME_WORDS, visibleReading } from './notes.mjs';
import { gestureOf, poleReport, returnMeasurement, ringReport, sameFringeSettings, samePoleView, sameRingView, sameUnfoldView, unfoldReport } from './return-reading.mjs';
import { appCounted, primaryPage } from './pages.mjs';
import { annotateAttended, browserOf, deviceModelOf, hasHand, isUserEpisode, watched } from './telemetry.mjs';
import { param, sameMeasuredPane, sameSurface, surfaceOf } from './surface-view.mjs';
import { reportTestFiles } from './typed-reports.mjs';

export const KEEP_DAYS = 14;
export const CITE_SLACK_MIN = 1;
// "about 08:50" in a message: the one note within five minutes of it
export const APPROX_MIN = 5;
const DAY_MS = 86_400_000;
const WINDOW_SLACK_S = 2 * 86_400;
// the categories a later note can ask again in (its own category must be the fixed note's: see sharedTopic)
export const REASK_CATEGORIES = new Set(['jerk', 'visual', 'ui', 'math', 'feature']);

// ------------------------------------------------------------------------------------------------ wall clock
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const WEEKDAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
function validYmd(y, m, d) {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
// minutes of a wall-clock 'YYYY-MM-DD' + 'HH:MM', read as if UTC: comparable with each other, never with real instants
export function wallMinute(date, hm) {
  const [y, m, d] = String(date).split('-').map(Number);
  const [H, M] = String(hm).split(':').map(Number);
  return Date.UTC(y, m - 1, d, H, M) / 60000;
}
const minuteToWall = (k) => {
  const t = new Date(k * 60000);
  return { date: ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()), hm: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}` };
};
const addDaysYmd = (date, k) => minuteToWall(wallMinute(date, '00:00') + k * 1440).date;
const weekdayOf = (date) => new Date(wallMinute(date, '00:00') * 60000).getUTCDay();

// ------------------------------------------------------------------------------------------------ citations
// How a commit message cites one of his notes (learned from the commit bodies on main, 27 Nov – 11 Dec 2026):
//  - in a clause about his notes: "His note of Tue 8 Dec 2026, 13:35", "his notes of Wed 9 Dec 2026, 15:05 and 16:35",
//    "his note of Tue 8 Dec, 15:53", "his note of 17:18", "his note of Thu 14:49", "His notes of Tue 8 Dec 2026 (14:29,
//    14:36, 14:53)", "His notes of Thu 3 Dec (23:38) and Fri 4 Dec 2026 (08:52 to 09:36)", "REQUESTS: the entry of
//    6 Dec 12:54" (REQUESTS.md holds one entry per note);
//  - a list after such a clause, each item led by its time: "Four of his notes of Wed 9 Dec 2026. 10:31, the laptop:
//    "…" 11:54, the phone: "…"", "16:59 and 17:00: "…"", "- 17:25, "…"", "Two older notes of his. Sat 5 Dec 2026,
//    00:02: "…"";
//  - a time alone in brackets, in a message that cites notes: "the slide of the page's arrows (16:22)", "- Catalog
//    (Fri 10:15, 10:18): …", "(5 Dec 08:56)";
//  - a note id anywhere: "n-1211-104433";
//  - a clause about his note with a date and his words but no time: "His note of Thu 10 Dec 2026: "Try to …"" (matched
//    by the words, ≥ 75 % of them, on that date).
// Not citations: times of commits, pushes and deploys ("Pushed 16:11", "byte for byte at 16:13", "(96dc265a, 12:44)",
// "(09:51, another session)"), his typed asks ("His ask of …": not voice notes), times in UTC, and a note the message
// says it leaves open ("left to the session that …", "recorded as open", "not built: 16:13 …", "Open, next: 07:03").
// A note left open stays open in the whole message: a later "REQUESTS: the entries of …" that names its time again (the
// record line every such commit ends with) does not cite it (cddf2c72 left 06:55 and 06:58 to another session, and
// d9968346 called 09:57 not built, and each then named those times in its REQUESTS line).
// "His note of Thu 14:49 was mended on main, df6d3b60" credits df6d3b60.
const WD = '(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\\.?';
const MON = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?';
const TIME = '(?<![\\d:.])([01]?\\d|2[0-3]):([0-5]\\d)(?!\\d)(?!:\\d)';
const RE = {
  dayMonth: new RegExp(`\\b(?:${WD},?\\s+)?(\\d{1,2})\\s+${MON}(?:,?\\s+(20\\d\\d))?\\b`, 'gi'),
  monthDay: new RegExp(`\\b(?:${WD},?\\s+)?${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?\\b`, 'gi'),
  iso: /\b(20\d\d)-(\d\d)-(\d\d)\b/g,
  wdTime: new RegExp(`\\b${WD},?\\s+(?:at\\s+)?(?=${TIME})`, 'gi'),
  time: new RegExp(TIME, 'g'),
  anchor: /\b(?:voice\s+)?(?:notes?|entr(?:y|ies))\b/gi,
  noteId: /\bn-(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})?([a-z]|-\d+)?\b/g,
  // a note the message leaves open (editorial words only: "not tried" still ships a fix, and "while Unfold is open"
  // is the page's own state)
  open: /\b(?:left (?:open|(?:to|for) (?:the|another|a|his) (?:session|agent|owner|next))|(?:recorded|listed|kept|marked) as open|open, next|not (?:yet )?(?:built|done|answered|started)|not in this commit|nothing (?:was |is |has been )?(?:built|done|changed)(?: for it)?)\b/i,
  // between a time and the word for his note that follows it ("18:29 voice note", "18:27 spoken note", orbiflow's
  // Answers: lines): the time is the note's
  timeBeforeAnchor: /^\s*,?\s*(?:(?:his|the)\s+)?(?:(?:spoken|typed|dictated|recorded)\s+)?$/i,
  credit: /\b(?:mended|fixed|answered|built|landed|done)\b[^.;]{0,40}?\b([0-9a-f]{7,40})\b/i,
};
// Every match of a global pattern, from the start (matchAll copies the pattern's lastIndex, so a scan never depends on
// an earlier one).
function scan(re, text) {
  re.lastIndex = 0;
  return String(text).matchAll(re);
}

// Quoted spans ("…", “…”) are cut out of a sentence (kept apart, with their places) so that times and words inside his
// quoted words are never read as citations.
function maskQuotes(s) {
  const quotes = [];
  let out = '';
  let open = -1;
  let closer = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (open < 0 && (c === '"' || c === '“')) { open = i; closer = c === '"' ? '"' : '”'; out += ' '; continue; }
    if (open >= 0 && c === closer) { quotes.push({ pos: open, end: i + 1, text: s.slice(open + 1, i) }); open = -1; out += ' '; continue; }
    out += open >= 0 ? ' ' : c;
  }
  if (open >= 0) { // an unclosed quote: keep the text as it is
    out = out.slice(0, open) + s.slice(open);
  }
  return { text: out, quotes };
}

// A paragraph's items (a line led by "- ", "* " or "• " starts one) and each item's sentences, never split inside a
// quote. A sentence also ends where a closing quote is followed by a time ("… it" 22:03, spoken …).
export function sentencesOf(paragraph) {
  const items = [];
  for (const line of paragraph.split('\n')) {
    if (/^\s*(?:[-*•]|\d+\.)\s+/.test(line) || !items.length) items.push(line.trim());
    else items[items.length - 1] += ` ${line.trim()}`;
  }
  const out = [];
  for (const item of items) {
    let start = 0;
    let inQuote = false;
    let closer = '';
    for (let i = 0; i < item.length; i++) {
      const c = item[i];
      if (!inQuote && (c === '"' || c === '“')) { inQuote = true; closer = c === '"' ? '"' : '”'; continue; }
      if (inQuote) {
        if (c === closer) {
          inQuote = false;
          if (/^\s+(?:about\s+)?[0-2]?\d:[0-5]\d\b/i.test(item.slice(i + 1))) { out.push(item.slice(start, i + 1)); start = i + 1; }
        }
        continue;
      }
      if ((c === '.' || c === '!' || c === '?') && /^\s+["“(\-A-Z0-9]/.test(item.slice(i + 1))) {
        out.push(item.slice(start, i + 1));
        start = i + 1;
      }
    }
    out.push(item.slice(start));
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

function yearFor(m, d, ctx) {
  // the commit's year, or the year before when that date would lie more than 30 days after the commit
  const y = Number(ctx.commitDate.slice(0, 4));
  return wallMinute(ymd(y, m, d), '00:00') > wallMinute(ctx.commitDate, '00:00') + 30 * 1440 ? y - 1 : y;
}

// Tokens of one sentence (quotes masked), in order: dates, weekdays before a time, times (with a range's end), the
// anchor words, quotes.
export function tokensOf(sentence, ctx) {
  const { text, quotes } = maskQuotes(sentence);
  const toks = [];
  const taken = [];
  const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
  const add = (t) => { toks.push(t); taken.push([t.pos, t.end]); };
  const dateTok = (m, y, mo, d) => {
    if (!validYmd(y, mo, d)) return;
    if (free(m.index, m.index + m[0].length)) add({ type: 'date', date: ymd(y, mo, d), pos: m.index, end: m.index + m[0].length });
  };
  for (const m of scan(RE.iso, text)) dateTok(m, +m[1], +m[2], +m[3]);
  for (const m of scan(RE.dayMonth, text)) {
    const mo = MONTHS[m[3].slice(0, 3).toLowerCase()];
    const d = +m[2];
    dateTok(m, m[4] ? +m[4] : yearFor(mo, d, ctx), mo, d);
  }
  for (const m of scan(RE.monthDay, text)) {
    const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
    const d = +m[3];
    dateTok(m, m[4] ? +m[4] : yearFor(mo, d, ctx), mo, d);
  }
  for (const m of scan(RE.wdTime, text)) {
    if (free(m.index, m.index + m[0].length)) add({ type: 'wd', wd: WEEKDAYS[m[1].slice(0, 3).toLowerCase()], pos: m.index, end: m.index + m[0].length });
  }
  for (const m of scan(RE.time, text)) {
    const end = m.index + m[0].length;
    if (!free(m.index, end)) continue;
    if (/^\s*(?:UTC|GMT|Z\b)/.test(text.slice(end))) continue;            // not his wall clock
    const approx = /\b(?:about|around|circa|c\.|approximately|~)\s*$/i.test(text.slice(Math.max(0, m.index - 16), m.index));
    add({ type: 'time', hm: `${pad(+m[1])}:${m[2]}`, pos: m.index, end, approx });
  }
  for (const m of scan(RE.anchor, text)) add({ type: 'anchor', pos: m.index, end: m.index + m[0].length });
  for (const q of quotes) toks.push({ type: 'quote', text: q.text, pos: q.pos, end: q.end });
  toks.sort((a, b) => a.pos - b.pos);
  // "08:52 to 09:36": a range, when the second time follows within the hour and a half
  const times = toks.filter((t) => t.type === 'time');
  for (let i = 0; i + 1 < times.length; i++) {
    const a = times[i], b = times[i + 1];
    if (/^\s*(?:to|–|—|-|until)\s*$/i.test(text.slice(a.end, b.pos))) {
      const span = wallMinute('2000-01-01', b.hm) - wallMinute('2000-01-01', a.hm);
      if (span > 0 && span <= 90) a.rangeTo = b.hm;
    }
  }
  return { text, toks };
}

// The date a time is read on: the date written before it in its clause; else a weekday written before it (the latest
// such day whose moment is not after the commit); else the date of the last "notes of <date>"; else the commit's own
// day. A date that was not written next to the time is moved a day back when the moment would follow the commit (a
// note cannot follow the commit that answers it).
function resolveDate(hm, date, wd, ctx) {
  if (date) return date;
  // "REQUESTS: his note of 21:30" repeats a time the message cited with its date
  if ((wd === null || wd === undefined) && ctx.cited?.has(hm)) return ctx.cited.get(hm);
  const after = (d) => wallMinute(d, hm) > ctx.commitMinute + CITE_SLACK_MIN;
  if (wd !== null && wd !== undefined) {
    let d = ctx.commitDate;
    for (let k = 0; k < 7 && weekdayOf(d) !== wd; k++) d = addDaysYmd(d, -1);
    return after(d) ? addDaysYmd(d, -7) : d;
  }
  const d = ctx.anchorDate ?? ctx.commitDate;
  return after(d) ? addDaysYmd(d, -1) : d;
}

// "notes of Tue 8 Dec 2026", "the entry of 6 Dec": a date right after the anchor word is the date of the notes the
// message goes on to cite; a date elsewhere in a sentence ("the checks of Sat 5 Dec 17:19") holds for its own clause.
const ANCHOR_TO_DATE = /^\s*(?:,|:)?\s*(?:of|from|on)?\s*(?:his\s+)?$/i;

const PAREN_ONLY_TIMES = new RegExp(`^\\s*(?:(?:${WD},?\\s+)?(?:\\d{1,2}\\s+${MON},?\\s+)?${TIME}(?:\\s*(?:,|and|to|–|-)\\s*)?)+\\s*$`, 'i');

/**
 * The citations of his notes in one commit message: [{date, hm|null, rangeTo, id, quote, how, credit}], `how` one of
 * 'note-clause', 'list', 'paren', 'id', 'quote'. `credit` is a commit id the message credits with the fix.
 * ctx: {commitTs (ms), config}.
 */
export function citationsOf(body, { commitTs, config }) {
  const wall = pacific(commitTs, config);
  const ctx = { commitDate: wall.slice(0, 10), commitMinute: wallMinute(wall.slice(0, 10), wall.slice(11, 16)), anchorDate: null, cited: new Map(), openKeys: new Set() };
  const out = [];
  const seen = new Set();
  // a note the message leaves open: "<date>|<hm>", dropped from every citation at the end
  const leaveOpen = (date, hm) => { if (date && hm) ctx.openKeys.add(`${date}|${hm}`); };
  const push = (c) => {
    if (c.hm && !ctx.cited.has(c.hm)) ctx.cited.set(c.hm, c.date);
    const k = `${c.id ?? ''}|${c.date}|${c.hm}|${c.rangeTo ?? ''}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(c);
  };
  const text = String(body ?? '').replace(/\r/g, '');
  // The display fix can precede the ID assigned to a typed report.
  // A dedicated trailer can point back to it. Scan before deduplicating
  // mentions, so a reference in the subject cannot claim the fix.
  const credits = new Map();
  for (const [, id, sha] of text.matchAll(/^Answers:[ \t]+(n-\d{4}-\d{6}-[1-9]\d*)[ \t]+fixed in[ \t]+([^\n]*)$/gm)) {
    const value = sha.trim().replace(/\.$/, '');
    credits.set(id, credits.has(id) && credits.get(id) !== value ? '' : value);
  }
  // note ids, anywhere
  for (const m of scan(RE.noteId, text)) {
    const mo = +m[1], d = +m[2];
    const y = yearFor(mo, d, ctx);
    if (!validYmd(y, mo, d)) continue;
    const credit = credits.get(m[0]);
    if (credit != null && !/^[0-9a-f]{7,40}$/.test(credit)) continue;
    push({ date: ymd(y, mo, d), hm: `${m[3]}:${m[4]}`, id: m[0], quote: null, how: 'id', credit: credit ?? null });
  }
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim() && !/^\s*Co-Authored-By:/im.test(p.trim().split('\n')[0]));
  const anyAnchor = paragraphs.some((p) => sentencesOf(p).some((s) => [...scan(RE.anchor, maskQuotes(s).text)].length > 0));
  // After a clause about his notes, a sentence led by a time that labels it ("16:01: …", "10:31, the laptop: …") cites
  // a note, to the end of the message: such lists run over paragraphs with explanations between them.
  let header = false;
  for (const p of paragraphs) {
    const sents = sentencesOf(p);
    for (const s of sents) {
      const { text: masked, toks } = tokensOf(s, ctx);
      // a note left open is read clause by clause ("his note of 18:08 (REQUESTS.md); and of 18:09, for which nothing
      // was built" answers 18:08 alone)
      const clauseOf = (pos) => {
        const a = masked.lastIndexOf(';', pos - 1), b = masked.indexOf(';', pos);
        return masked.slice(a + 1, b < 0 ? masked.length : b);
      };
      const open = RE.open.test(masked);
      const openAt = (pos) => open && RE.open.test(clauseOf(pos));
      const creditM = RE.credit.exec(masked);
      const credit = creditM ? creditM[1] : null;
      const anchorAt = toks.findIndex((t) => t.type === 'anchor');
      if (anchorAt >= 0) {
        let got = 0;
        // a time just before the word for his note ("Answers: 11 Dec 2026 18:29 voice note", "the 18:19 spoken note")
        for (let i = 0; i < toks.length; i++) {
          const t = toks[i], nx = toks[i + (t.rangeTo ? 2 : 1)];
          if (t.type !== 'time' || nx?.type !== 'anchor' || !RE.timeBeforeAnchor.test(masked.slice(toks[i + (t.rangeTo ? 1 : 0)].end, nx.pos))) continue;
          const before = [...toks.slice(0, i)].reverse();
          const d = resolveDate(t.hm, before.find((x) => x.type === 'date')?.date ?? null, before.find((x) => x.type === 'wd')?.wd ?? null, ctx);
          got++;
          if (openAt(t.pos)) leaveOpen(d, t.hm);
          else push({ date: d, hm: t.hm, rangeTo: t.rangeTo ?? null, approx: t.approx, id: null, quote: nextQuote(toks, i), how: 'note-clause', credit });
        }
        // a clause about his notes: every time after the anchor, read on the date before it in the clause
        let date = [...toks.slice(0, anchorAt)].reverse().find((t) => t.type === 'date')?.date ?? null;
        let wd = null;
        for (let i = anchorAt + 1; i < toks.length; i++) {
          const t = toks[i];
          if (t.type === 'date') {
            date = t.date;
            wd = null;
            const prev = toks[i - 1];
            if (prev.type === 'anchor' && ANCHOR_TO_DATE.test(masked.slice(prev.end, t.pos))) ctx.anchorDate = t.date;
          } else if (t.type === 'wd') wd = t.wd;
          else if (t.type === 'anchor') { date = null; wd = null; }       // "… and the notes of 12:46": a new clause
          else if (t.type === 'time') {
            got++;
            const d = resolveDate(t.hm, date, wd, ctx);
            if (openAt(t.pos)) leaveOpen(d, t.hm);
            else push({ date: d, hm: t.hm, rangeTo: t.rangeTo ?? null, approx: t.approx, id: null, quote: nextQuote(toks, i), how: 'note-clause', credit });
            if (t.rangeTo) i++; // the range's end is not cited alone
          }
        }
        if (!got && !open) {
          // a date and his quoted words, no time: matched by the words
          const q = toks.find((t, i) => i > anchorAt && t.type === 'quote' && t.text.split(/\s+/).length >= 4);
          const d = [...toks].slice(anchorAt + 1).find((t) => t.type === 'date')?.date;
          if (q && d) push({ date: d, hm: null, rangeTo: null, id: null, quote: q.text, how: 'quote', credit });
        }
        header = true;
        continue;
      }
      if (header) {
        const lead = leadingTimes(s, ctx);
        if (open) for (const c of lead) leaveOpen(c.date, c.hm);
        else for (const c of lead) push({ ...c, how: 'list', credit });
        if (lead.length) continue;
      }
      if (anyAnchor && !open) {
        // a time alone in brackets
        for (const m of masked.matchAll(/\(([^()]{1,60})\)/g)) {
          if (!PAREN_ONLY_TIMES.test(m[1])) continue;
          const inner = tokensOf(m[1], ctx).toks;
          let date = null, wd = null;
          for (let i = 0; i < inner.length; i++) {
            const t = inner[i];
            if (t.type === 'date') { date = t.date; wd = null; }
            else if (t.type === 'wd') wd = t.wd;
            else if (t.type === 'time') {
              push({ date: resolveDate(t.hm, date, wd, ctx), hm: t.hm, rangeTo: t.rangeTo ?? null, id: null, quote: null, how: 'paren', credit });
              if (t.rangeTo) i++;
            }
          }
        }
      }
    }
  }
  return ctx.openKeys.size ? out.filter((c) => !(c.hm && ctx.openKeys.has(`${c.date}|${c.hm}`))) : out;
}

function nextQuote(toks, i) {
  for (let k = i + 1; k < toks.length; k++) {
    if (toks[k].type === 'time') return null;
    if (toks[k].type === 'quote') return toks[k].text;
  }
  return null;
}

// The times that lead a sentence ("10:31, the laptop: …", "16:59 and 17:00: …", "- 17:25, …", "Sat 5 Dec 2026, 00:02:
// …", "And of Mon 7 Dec, 14:29: …"), each with its date.
function leadingTimes(sentence, ctx) {
  const prefix = /^\s*(?:[-*•]\s*)?(?:and\s+)?(?:of\s+)?(?:about\s+)?/i.exec(sentence)[0].length;
  const { text, toks } = tokensOf(sentence, ctx);
  const out = [];
  let date = null, wd = null;
  let at = prefix;
  for (const t of toks) {
    if (t.type === 'quote' || t.type === 'anchor') break;
    const gap = text.slice(at, t.pos);
    if (!/^\s*(?:,|and|&)?\s*$/i.test(gap)) break;
    if (t.type === 'date') { if (out.length) break; date = t.date; wd = null; }
    else if (t.type === 'wd') wd = t.wd;
    else if (t.type === 'time') {
      out.push({ date: resolveDate(t.hm, date, wd, ctx), hm: t.hm, rangeTo: t.rangeTo ?? null, approx: t.approx, id: null, quote: null });
    }
    at = t.end;
    if (t.rangeTo) break;
  }
  // the times must label the sentence: a comma, a colon, a bracket, a dash or his quoted words come next ("16:13 Pages
  // served it" is not a list item)
  if (out.length && !/^\s*(?:[,:(—–-]|["“]|$)/.test(sentence.slice(at))) return [];
  return out;
}

// ------------------------------------------------------------------------------------------------ commits and links
/** Commits on origin/main since `sinceMs` (and until `untilMs`), touching `paths` when given: [{sha, ts, subject,
 *  body}], oldest first. */
export async function readCommits({ config, spawnImpl, sinceMs, untilMs = null, paths = null }) {
  const repo = repoOf(config);
  // Keep paths out of the message parser. Read them in the same local
  // history pass, without a separate process for each report.
  const args = ['log', '--format=%x1e%H%x09%ct%x09%B%x00', '--name-status', '--no-renames',
    `--since=@${Math.floor(sinceMs / 1000)}`];
  if (Number.isFinite(untilMs)) args.push(`--until=@${Math.floor(untilMs / 1000)}`);
  args.push(MAIN_REF);
  const ps = (paths ?? []).filter(Boolean);
  if (ps.length) args.push('--', ...ps);
  const r = await git(spawnImpl, repo, args);
  if (!r.ok) throw new Error(`git log ${MAIN_REF} failed (${r.error || `exit ${r.status}: ${r.stderr.trim().split('\n')[0]}`})`);
  const out = [];
  for (const chunk of r.stdout.split('\x1e')) {
    if (!chunk.trim()) continue;
    const [message, paths = ''] = chunk.split('\0');
    const [sha, ct, ...rest] = message.split('\t');
    if (!/^[0-9a-f]{40}$/.test(sha?.trim() ?? '')) continue;
    const body = rest.join('\t').replace(/\s+$/, '');
    const tests = reportTestFiles(paths.split('\n').filter(line => /^[AM]\t/.test(line)).map(line => line.slice(2)));
    out.push({ sha: sha.trim(), ts: Number(ct) * 1000, subject: body.split('\n')[0], body,
      ...(tests.length && { tests }) });
  }
  return out.sort((a, b) => a.ts - b.ts);
}

const words = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 3);
/** How much of a quote is in a note's words: the share of the quote's words (3 letters or more) found there. */
export function quoteOverlap(quote, text) {
  const q = [...new Set(words(String(quote).replace(/\.\.\.|…/g, ' ')))];
  if (q.length < 4) return 0;
  const have = new Set(words(text));
  return q.filter((w) => have.has(w)).length / q.length;
}

function noteWall(n, config) {
  const pt = n.pt && /^\d{4}-\d\d-\d\d \d\d:\d\d/.test(n.pt) ? n.pt : pacific(n.ts, config);
  return { date: pt.slice(0, 10), minute: wallMinute(pt.slice(0, 10), pt.slice(11, 16)) };
}

/**
 * Which commits cite which notes: Map(noteId -> [{sha, ts, subject, how}]) oldest first, each commit at or after the
 * note (a minute's slack). A citation matches the notes at its minute; with none there, those a minute either side;
 * with several and his quoted words, the one they match best. A time before the day's start hour (03:00) is also
 * tried on the next date (his day runs 03:00 to 03:00, and a message may give either).
 */
export function linkFixes({ notes, commits, config }) {
  const byMinute = new Map();
  const byDate = new Map();
  const byId = new Map();
  for (const n of notes) {
    if (!Number.isFinite(n?.ts)) continue;
    if (n.source === 'typed') {
      // A screenshot timestamp isn't a voice clip time. Only an explicit
      // report ID may credit a commit, even if he spoke that same minute.
      byId.set(n.id, n);
      continue;
    }
    const w = noteWall(n, config);
    if (!byMinute.has(w.minute)) byMinute.set(w.minute, []);
    byMinute.get(w.minute).push(n);
    if (!byDate.has(w.date)) byDate.set(w.date, []);
    byDate.get(w.date).push(n);
    if (n.id) byId.set(n.id, n);
  }
  const startHour = config?.day?.startHour ?? 3;
  const links = new Map();
  const add = (n, commit, how) => {
    if (n.ts > commit.ts + CITE_SLACK_MIN * 60_000) return;
    if (!links.has(n.id)) links.set(n.id, []);
    const list = links.get(n.id);
    const existing = list.find(l => l.sha === commit.sha);
    if (!existing) list.push({ sha: commit.sha, ts: commit.ts, subject: commit.subject, how,
      ...(n.source === 'typed' && commit.tests?.length && { tests: commit.tests }) });
    else if (how === 'fixed-in') existing.how = how;
  };
  const atMinute = (k) => byMinute.get(k) ?? [];
  const pick = (cands, quote) => {
    if (cands.length <= 1 || !quote) return cands;
    const scored = cands.map((n) => [n, quoteOverlap(quote, n.text)]).sort((a, b) => b[1] - a[1]);
    return scored[0][1] >= 0.5 ? [scored[0][0]] : cands;
  };
  for (const commit of commits) {
    const cites = commit.cites ?? citationsOf(commit.body, { commitTs: commit.ts, config });
    for (const c of cites) {
      let target = commit;
      if (c.credit) {
        const credited = commits.filter(x => x.sha.startsWith(c.credit.toLowerCase()));
        if (credited.length !== 1) continue;
        if (c.id && (credited[0].ts > commit.ts || credited[0].sha === commit.sha ||
            credited[0].ts < byId.get(c.id)?.ts)) continue;
        target = credited[0];
      }
      if (c.id && byId.has(c.id)) {
        const note = byId.get(c.id);
        add(note, target, c.credit && note.source === 'typed' ? 'fixed-in' : c.how);
        continue;
      }
      if (c.id && /-\d{6}-\d+$/.test(c.id)) continue;
      if (c.hm) {
        const dates = [c.date];
        if (Number(c.hm.slice(0, 2)) < startHour) dates.push(addDaysYmd(c.date, 1));
        for (const date of dates) {
          const k = wallMinute(date, c.hm);
          let cands;
          if (c.rangeTo) {
            // "the entry of 22:46 to 23:25": REQUESTS groups notes, some still open, so only the two ends are cited
            const near = (x) => (atMinute(x).length ? atMinute(x) : [...atMinute(x - 1), ...atMinute(x + 1)]);
            cands = [...near(k), ...near(wallMinute(date, c.rangeTo))];
          } else {
            cands = atMinute(k);
            if (!cands.length) cands = [...atMinute(k - 1), ...atMinute(k + 1)];
            if (!cands.length && c.approx) {
              // "about 08:50": the one note within APPROX_MIN, else (none, or several and no words to choose) none
              const near = [];
              for (let x = k - APPROX_MIN; x <= k + APPROX_MIN; x++) near.push(...atMinute(x));
              const chosen = pick(near, c.quote);
              cands = chosen.length === 1 ? chosen : [];
            }
            cands = pick(cands, c.quote);
          }
          for (const n of cands) add(n, target, c.how);
        }
        continue;
      }
      if (c.quote) {
        const scored = (byDate.get(c.date) ?? []).map((n) => [n, quoteOverlap(c.quote, n.text)]).filter(([, s]) => s >= 0.75).sort((a, b) => b[1] - a[1]);
        if (scored.length && (scored.length === 1 || scored[0][1] > scored[1][1])) add(scored[0][0], target, 'quote');
      }
    }
  }
  for (const list of links.values()) list.sort((a, b) => a.ts - b.ts);
  return links;
}

// A probe is often the first commit mentioning the report. A verified
// attribution can identify the actual fix later in the same history.
// Preserve chronological order for the complete list of citations.
export function primaryChange(list) {
  return list?.find(link => link.how === 'fixed-in') ?? list?.[0];
}

// The commit cites a report directly. It can be linked even when there
// is no device or recording with which to check a later visit.
export function typedChange(note, links) {
  if (note.source !== 'typed') return;
  const change = primaryChange(links.get(note.id));
  if (change && change.ts >= note.ts) return { source: 'typed', noteId: note.id,
    fixSha: change.sha, fixTs: change.ts, fixSubject: change.subject,
    ...(change.tests?.length && { tests: change.tests }) };
}

// ------------------------------------------------------------------------------------------------ views, episodes
const sigKey = (s) => String(s ?? '').replace(/∗/g, '*').trim().toLowerCase();
const printKey = (s) => String(s ?? '').trim().toLowerCase();
const PRINT_WORDS = new Set(['jets', 'chain', 'scrolls', 'geodesics', 'clocks', 'waves', 'pebbles', 'drops', 'kagome', 'weave', 'pinwheels', 'commas', 'rings', 'draw', 'fluid']);
const CHART_WORDS = new Set(['disc', 'plane', 'uhp', 'globe', 'klein', 'stereo', 'peirce', 'riemann', 'ring', 'logpolar', 'proj', 'projdisc', 'lambert', '3d', 'surface', 'strip', 'band', 'tube']);

/** {sig, print, chart} from a view string "<sig> · <print> · <chart>" whose missing parts were left out. */
export function viewParts(view, prints = PRINT_WORDS) {
  const parts = String(view ?? '').split(' · ').map((s) => s.trim()).filter(Boolean);
  const out = { sig: null, print: null, chart: null };
  for (const p of parts) {
    const low = p.toLowerCase();
    if (!out.print && (prints.has(low) || PRINT_WORDS.has(low))) out.print = p;
    else if (!out.chart && CHART_WORDS.has(low)) out.chart = p;
    else if (!out.sig) out.sig = p;
  }
  return out;
}

const encSig = (s) => String(s || '').replace(/∗/g, '*').replace(/∞/g, 'i').replace(/×/g, 'x').replace(/•/g, '.').replace(/\|/g, '_');

// ------------------------------------------------------------------------------------------------ topic
// "Complains again" takes more than the same device and view. On the record of 6–11 Dec 2026 each of the 14 later
// complaints on a fixed note's device and view was about another matter (3333 · jets, the default view, holds most
// notes): a menu fixed, then blur; the mouse wheel fixed, then the frame counter. So a later note reopens a fix only
// when it is of the same category and shares the note's topic: TOPIC_MIN distinctive words with the note itself. Not
// with the fix's subject: one commit often answers several notes, and its subject then names their matters too (three
// false reopens on that record came from such subjects; the last two shared only "default" and a second common word,
// across categories). Distinctive: not the page's name as dictated, not a view's or device's name, not a number, not
// common speech. His real re-asks in those days (the animation stopping under a pencil or a drag, four notes) moved
// from device to device and view to view, so this rule, held to one device and view, does not see them.
export const TOPIC_MIN = 2;
const TOPIC_STOP_WORDS = (
  // the page's name as he dictates it (lib/notes.mjs NOTE_NAME_WORDS), and the opening of a note
  `${NOTE_NAME_WORDS.join(' ')} `
  + 'feedback request requests user interface visualization visualizer pattern '
  // views and devices: the view is matched apart, and a device is the note's own
  + 'star infinity infinities ipad iphone pixel phone laptop macbook chrome safari desktop tablet computer screen '
  + `${[...PRINT_WORDS, ...CHART_WORDS].join(' ')} `
  // speech
  + 'about actually after again already also although always another anymore around asked back basically because been '
  + 'before being better broke broken came change changed click clicked clicking could currently definitely different does '
  + 'doesn done during each even ever every feel feels fine first fixed from getting give going good happen happened '
  + 'happening have here however instead into issue just keep keeps kind know last like little longer look looked looking '
  + 'looks made make making many maybe mean means more most much need needs never next okay only open opened opening '
  + 'other over page part please point press pressed pressing pretty probably problem quite really right said same second '
  + 'seeing seem seems seen should show showing shown shows some something sometimes sort still stuff sure take tell than '
  + 'that their them then there these they thing things this those though through time times tried trying under used very '
  + 'view views want wanted wants weird well were what when where which while whole with work working works would wrong '
  + 'yeah your think using able doing '
  // numbers in words (his signatures are dictated: "four star two")
  + 'zero one two three four five six seven eight nine ten eleven twelve half'
).split(/\s+/).filter(Boolean);
const stem = (w) => (w.length > 6 && w.endsWith('ing') ? w.slice(0, -3)
  : w.length > 5 && w.endsWith('ed') ? w.slice(0, -2)
    : w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const TOPIC_STOP = new Set(TOPIC_STOP_WORDS.flatMap((w) => [w, stem(w)]));

/** The distinctive words of a note or a subject, stemmed lightly: Set. */
export function topicWords(text) {
  const out = new Set();
  const s = String(text ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ');
  for (const w of s.split(/\s+/)) {
    if (w.length < 4 || /\d/.test(w) || TOPIC_STOP.has(w)) continue;
    const st = stem(w);
    if (!TOPIC_STOP.has(st)) out.add(st);
  }
  return out;
}

/** The distinctive words a later note shares with a topic (a Set from topicWords): array. */
export function sharedTopic(topic, text) {
  return [...topicWords(text)].filter((w) => topic.has(w));
}

// The link opens the note's own view on whichever device he clicks it: the page's settings that persist in its storage
// (`device=`, `skiplog=`) never ride along, should an address ever carry them.
const PERSISTING = new Set(['device', 'skiplog']);
function safeAddress(url) {
  return String(url).replace(/^#/, '').split('&').filter((kv) => kv && !PERSISTING.has(kv.split('=')[0].toLowerCase())).join('&');
}

/** The episode a note was joined by (the one its view and build came from), else null. */
export function noteEpisode(n, byId) {
  if (n?.episodeId != null) return byId.get(n.episodeId) ?? null;
  const ids = Array.isArray(n?.episodes) ? n.episodes : [];
  const eps = ids.map((id) => byId.get(id)).filter(e => e && (!surfaceOf(n) || sameSurface(e, n)));
  if (!eps.length) return null;
  const v = String(n.view ?? '').replace(/∗/g, '*');
  const score = (e) => (String(e.view ?? '').replace(/∗/g, '*') === v ? 2 : 0) + (n.build && e.build === n.build ? 1 : 0);
  return [...eps].sort((a, b) => score(b) - score(a) || Math.abs(a.ts - n.ts) - Math.abs(b.ts - n.ts))[0];
}

/** Attended: the episode says so (lib/telemetry.mjs annotateAttended, which recheckQueue applies when the caller did
 *  not); else, judged alone, a hand action of its own on a watched page (annotateAttended without the 5 minutes of its
 *  page session). */
export function isAttended(e) {
  if (typeof e?.attended === 'boolean') return e.attended;
  if (!e || e.sleep === true) return false;
  return hasHand(e) && watched(e);
}

// An episode of a live page (not a local copy, and an app the score counts: the union of the pages' apps, so Orbiflow's
// first builds, which said 'cut', are still Orbiflow's here), from his devices. A build of another page's repository
// never holds this page's fix: git places it nowhere here.
function liveEpisode(e, config) {
  if (!e || !Number.isFinite(e.ts) || e.host === 'local') return false;
  return !dirtyBuild(e.build) && config.devices.some(d => d.key === e.devKey) && appCounted(e.app, config);
}

// Both iPads share a device key. Split View describes a window, not a model.
function ipadModel(e) {
  if (e?.devKey !== 'ipad') return null;
  const model = e.devModel || deviceModelOf(e);
  return model === 'M1' || model === 'M4' ? model : null;
}

// An unfocused screenshot can identify a place to look again, never a
// baseline. Revalidate the unique pin against the archive and retain only
// view identity, without the original measurements, load or counters.
function inspectionTarget(n, episodes, config) {
  if (n.source !== 'typed' || !n.inspection || n.episodeId != null ||
      n.hints?.act !== 'zoom' || !n.symptoms?.includes('jets-fringe')) return;
  const matches = episodes.filter(e => e.id === n.inspection.id);
  if (matches.length !== 1) return;
  const [e] = matches;
  const checked = joinNotes([n], matches, config, { block: false })[0]?.inspection;
  if (!checked || checked.ts !== n.inspection.ts || checked.build !== n.inspection.build ||
      !liveEpisode(e, config) || !browserOf(e) || !e.chart || !e.sig || !e.jetsLook ||
      e.print !== 'jets' || !fringeScale(e) || (e.devKey === 'ipad' && !ipadModel(e))) return;
  const hash = n.text.match(/#k=[^\s)\]]+/)?.[0]?.replace(/[.,]+$/, '');
  if (!hash || ['k', 'print', 'v', 'tc', 'p', 'c'].some(key =>
      param(hash, key) != null && param(hash, key) !== param(e.url, key))) return;
  const { id, sig, print, chart, mode, url, jetsLook, zoom, devKey } = e;
  return { id, sig, print, chart, mode, url, jetsLook, zoom, devKey, devModel: ipadModel(e), browser: browserOf(e) };
}

// The first visit stays in the record. For checking the gesture prefer
// an observed lower-pressure sample. Unknown load never counts as lower.
function gestureFollowUp({ action, matches, settled }, visits) {
  let match;
  for (const e of visits) {
    if (e.id == null || !(e.frames > 0 || (settled && e.frames === 0)) || !visibleReading(e) || !matches(e)) continue;
    match ??= e;
    if (loadGroup(e.loadContext) === 'lower') { match = e; break; }
  }
  return { action, episodeId: match?.id ?? null, build: match?.build ?? null,
    ...(match?.loadContext && { load: loadGroup(match.loadContext) }) };
}

// A single recording may support several measurements. Keep its context
// once, and only for the episodes cited in this row, never a device average.
function returnLoads(visits, followUp, measurement) {
  const ids = new Set([visits[0]?.id, followUp?.episodeId]);
  if (measurement) for (const m of [measurement, ...(measurement.also ?? [])]) {
    ids.add(m.episodeId);
    ids.add(m.comparison?.episodeId);
    ids.add(m.longestWait?.episodeId);
    ids.add(m.responseOnly?.episodeId);
  }
  const loads = [];
  for (const e of visits) {
    if (e?.id == null || !ids.delete(e.id)) continue;
    const load = slimLoad(e.loadContext);
    if (load) loads.push({ episodeId: e.id, ...load });
  }
  return loads;
}

// ------------------------------------------------------------------------------------------------ the queue
const STATUS_ORDER = { waiting: 0, reopened: 1, 're-seen': 2 };
const nowOf = (now) => {
  const t = typeof now === 'function' ? now() : now;
  return Number.isFinite(t) ? t : Date.now();
};

/**
 * recheckQueue({config, notes, episodes, spawnImpl, now}) -> [{noteId, noteTs, text, devKey, view, sig, print,
 * fixCommit, fixTs, liveTs, status: 'waiting'|'re-seen'|'reopened', reSeenTs, link, ...}], waiting first.
 *  - notes: Note[] (lib/notes.mjs joinNotes) of the last days; those older than `days` (14) are left out.
 *  - episodes: slim episodes of the same days, from every device (the first to run a fix need not be his); with
 *    `attended` set by lib/telemetry.mjs annotateAttended over the window, else annotated here on copies.
 * An item is a note that a commit on main answers, spoken on one of config.devices, in a view (a signature, and a print
 * when it had one): the re-check is a look at that view on that device. The other answered notes are counted apart in
 * stats.unplaceable ({notes, noDevice, noView, ids}): spoken from another device or none known (before the telemetry's
 * first day), or with no view to open.
 * A 'waiting' item whose fix no episode ran yet has liveTs null (counted in stats['not-live'] as well): he cannot see it
 * yet, so a headline of fixes waiting for his look counts the waiting items with a liveTs. A live 'waiting' item whose
 * view (signature) no episode of the window names, on any device, has `seeable: false` (counted in stats.unseeable): no
 * episode can re-see it, so it is shown apart and not in that headline (every other item has `seeable: true`).
 * Each item also has: notePt, category, fixSha (full), fixSubject, fixCommits (every commit citing the note, oldest
 * first), liveDev (the device that first ran the fix), reSeenBuild, reopenedBy ({noteId, ts, pt, words: the topic
 * words the two notes share}) and `why` in words. `link` never carries the page's persisting settings (device=,
 * skiplog=).
 * fixCommit is the fix's id to 8 characters. The array also carries, not enumerable, `stats` ({notes, withFix, items,
 * waiting, 'not-live', unseeable, 're-seen', reopened, unplaceable, commits, citing, warnings}).
 * Options: fetch (default true: one `git fetch origin main` per run; a frozen page's repository once a day), days (14),
 * paths (the folders whose commits count, default the page's folder, repoDirOf: every commit when it names none).
 * `config` describes one page (the headline page of lib/pages.mjs; run.mjs passes pageView(config, key) for each).
 */
export async function recheckQueue({ config, notes = [], episodes = [], spawnImpl, now = Date.now, fetch = true, days = KEEP_DAYS, paths = null } = {}) {
  const nowMs = nowOf(now);
  const fromMs = nowMs - days * DAY_MS;
  const kept = (notes ?? []).filter((n) => n && n.id && Number.isFinite(n.ts) && n.ts >= fromMs && n.ts <= nowMs).sort((a, b) => a.ts - b.ts);
  const warnings = [];
  const unplaceable = { notes: 0, noDevice: 0, noView: 0, ids: [] };
  const stats = { notes: kept.length, withFix: 0, items: 0, waiting: 0, 'not-live': 0, unseeable: 0, 're-seen': 0, reopened: 0, unplaceable, commits: 0, citing: 0, warnings };
  const typedChanges = [];
  const done = items => Object.defineProperties(items, { stats: { value: stats }, typedChanges: { value: typedChanges } });
  if (!kept.length) return done([]);

  const f = await fetchMain({ config, spawnImpl, fetch });
  if (f.error) warnings.push(f.error);
  const fixPaths = paths ?? [repoDirOf(config)].filter(Boolean);
  const commits = await readCommits({ config, spawnImpl, sinceMs: fromMs, untilMs: nowMs, paths: fixPaths });
  for (const c of commits) c.cites = citationsOf(c.body, { commitTs: c.ts, config });
  stats.commits = commits.length;
  stats.citing = commits.filter((c) => c.cites.length).length;
  const links = linkFixes({ notes: kept, commits, config });
  const fixed = kept.filter((n) => links.get(n.id)?.length);
  stats.withFix = fixed.length;
  if (!fixed.length) return done([]);

  // one rule for attended, the score's: the caller's annotation, else annotateAttended here (on copies)
  const given = (episodes ?? []).filter((e) => e && typeof e === 'object' && isUserEpisode(e));
  const all = given.some((e) => typeof e.attended !== 'boolean') ? annotateAttended(given.map((e) => ({ ...e })), config) : given;
  // builds of the live episodes, to commits; one graph of the window for every containment test
  const eps = all.filter((e) => liveEpisode(e, config)).sort((a, b) => a.ts - b.ts);
  const byId = new Map(all.filter((e) => e.id).map((e) => [e.id, e]));
  const repo = repoOf(config);
  const buildIds = [...new Set(eps.map((e) => buildIdOf(e.build)).filter(Boolean))];
  const ids = await resolveIds({ repo, ids: buildIds, spawnImpl });
  const shaOfBuild = new Map();
  for (const e of eps) {
    if (shaOfBuild.has(e.build)) continue;
    const id = buildIdOf(e.build);
    shaOfBuild.set(e.build, id ? (ids.get(id)?.sha ?? null) : null);
  }
  const graph = await ancestry({
    repo, tips: [...new Set([...shaOfBuild.values()].filter(Boolean))],
    sinceSec: Math.min(fromMs / 1000, ...fixed.map((n) => links.get(n.id)[0].ts / 1000)) - WINDOW_SLACK_S, spawnImpl,
  });
  const holds = (build, sha) => {
    if (dirtyBuild(build)) return false;
    const b = shaOfBuild.has(build) ? shaOfBuild.get(build) : (() => {
      const id = buildIdOf(build);
      return id ? (ids.get(id)?.sha ?? [...ids.values()].find((v) => v.sha?.startsWith(id))?.sha ?? null) : null;
    })();
    return Boolean(b) && graph.contains(b, sha);
  };

  const devKeys = new Set((config?.devices ?? []).map((d) => d.key));
  const epsByDev = new Map();
  for (const e of eps) {
    if (!devKeys.has(e.devKey)) continue;
    if (!epsByDev.has(e.devKey)) epsByDev.set(e.devKey, []);
    epsByDev.get(e.devKey).push(e);
  }
  const prints = new Set(eps.map((e) => printKey(e.print)).filter(Boolean));
  // the views the telemetry names (any device, the whole window): a note's view outside them ("4∗2∞" and "of•" of 6 Dec,
  // which no episode of 6–11 Dec names) is never re-seen by an episode, however often he opens it
  const shownSigs = new Set(eps.map((e) => sigKey(e.sig)).filter(Boolean));
  const viewOfNote = (n, e = noteEpisode(n, byId)) => {
    const p = n.viewParts ?? viewParts(n.view, prints);
    // A nearby episode is useful context but cannot stand in for the
    // picture he named, either as the original or as a repeat complaint.
    if (n.namedViewParts && !matchesNamedView(e ?? p, n.namedViewParts, deviceHintsOf(n.text).sure)) return {};
    return { sig: e?.sig || p.sig, print: e?.print || p.print, chart: e?.chart || p.chart,
      devKey: n.devKey, devModel: ipadModel(n) || (n.episodeId != null && isAttended(e) && e.frames !== 0 ? ipadModel(e) : null),
      mode: e?.mode || n.mode || p.mode || null, browser: n.browser || browserOf(e), url: e?.url || n.url || null,
      fullPattern: e ? e.fullPattern : n.fullPattern, visiblePanes: e ? e.visiblePanes : n.visiblePanes,
      symptoms: unfoldReport(n) ? ['unfold-seams'] : poleReport(n) ? ['riemann-pole'] : n.symptoms,
      surfaceView: e?.surfaceView || n.surfaceView, surfaceMixed: e?.surfaceMixed || n.surfaceMixed,
      decomposing: e?.decomposing || n.decomposing };
  };
  const sameView = (a, b) => Boolean(a.sig && b.sig) && sigKey(a.sig) === sigKey(b.sig)
    && (!b.devModel || ipadModel(a) === b.devModel)
    && (!b.print || printKey(a.print) === printKey(b.print)) && (!b.chart || a.chart === b.chart)
    && (!b.browser || browserOf(a) === b.browser) && sameMeasuredPane(a, b, b.symptoms, { allowMissingMode: true });
  const pageUrl = primaryPage(config).pageUrl ?? '';
  const label = (k, model) => k === 'ipad' ? (model ? model + ' iPad' : 'iPad')
    : (config?.devices ?? []).find((d) => d.key === k)?.short ?? k ?? 'an unknown device';
  const hhmm = (ms) => pacific(ms, config).slice(5);

  const items = [];
  for (const recorded of fixed) {
    const change = typedChange(recorded, links);
    if (change) typedChanges.push(change);
    const target = inspectionTarget(recorded, all, config);
    // Only this local lookup uses the target. The scored report keeps its
    // inspection link and no selected episode.
    const n = target ? { ...recorded, devKey: target.devKey, devModel: target.devModel,
      episodeId: target.id, browser: target.browser } : recorded;
    const original = target ?? noteEpisode(n, byId);
    const v = viewOfNote(n, original);
    const dev = devKeys.has(n.devKey) ? n.devKey : null;
    if (!dev || !v.sig || (n.inspection && !target)) {
      unplaceable.notes++;
      if (!dev) unplaceable.noDevice++;
      else unplaceable.noView++;
      unplaceable.ids.push(n.id);
      continue;
    }
    const fixList = links.get(n.id);
    const fix = primaryChange(fixList);
    const live = eps.find((e) => holds(e.build, fix.sha)) ?? null;
    // re-seen: the note's device, attended, the note's view, a build holding the fix
    const zoom = target && gestureOf(n, target);
    const unfold = unfoldReport(n);
    const finished = unfold && n.text && classifyReport(n).unfoldedResult;
    const ring = ringReport(n);
    const pole = poleReport(n);
    const sameZoom = e => e && e.id !== target.id && e.frames > 0 && e.focused === true && jetReadingVisible(e) &&
      zoom.matches(e) && sameFringeSettings(target, e) && param(target.url, 'v') === param(e.url, 'v');
    const returned = e => e.ts > n.ts && isAttended(e) && sameView(e, v) && holds(e.build, fix.sha) &&
      (!target || sameZoom(e)) &&
      (!pole || (visibleReading(e) && n.episodeId != null && n.episodeId === original?.id &&
        samePoleView(original, e) && (!n.text || matchesNamedView(original, classifyReport(n).viewParts)))) &&
      (!unfold || (visibleReading(e) && n.episodeId != null && n.episodeId === original?.id && sameUnfoldView(original, e, finished))) &&
      (!ring || (n.episodeId != null && n.episodeId === original?.id && sameRingView(original, e)));
    const visits = epsByDev.get(dev) ?? [];
    const problem = ['visual', 'jerk'].includes(n.category);
    const returns = problem ? visits.filter(returned) : [visits.find(returned)];
    const seen = returns[0] ?? null;
    // Reopening an idle tab counts as a return. It cannot test a scroll.
    // A later action can be evidence even if the first visit was idle.
    let followUp, measurement;
    if (seen && problem) {
      const gesture = n.hints?.act ? gestureOf(n, original) : null;
      if (gesture) followUp = gestureFollowUp(gesture, returns);
      // Legacy visits may identify a view only loosely. The history still
      // shows them but a comparison needs the browser, chart and model.
      const identified = v.browser && v.chart && v.print && !v.surfaceMixed && (dev !== 'ipad' || v.devModel);
      measurement = returnMeasurement(n, original, identified ? returns : [], gesture);
    }
    // reopened: a later complaint on the same device and view, about the same thing, once the fix had reached him
    const topicText = note => note.source === 'typed'
      ? (note.text ?? '').replace(/(?:https?:\/\/|#k=)\S+/gi, '') : note.text;
    const topic = topicWords(topicText(n));
    let reopenWords = [];
    const reopener = kept.find((m) => {
      if (m.ts <= n.ts || m.id === n.id || m.devKey !== dev || m.category !== n.category || !REASK_CATEGORIES.has(m.category)) return false;
      if (!sameView(viewOfNote(m), v)) return false;
      if (m.build && buildIdOf(m.build) ? !holds(m.build, fix.sha) : !(live && m.ts >= live.ts)) return false;
      if (target && (!m.symptoms?.includes('jets-fringe') || !returns.some(e => e.id === m.episodeId))) return false;
      if (unfold && (!unfoldReport(m) || !returns.some(e => e.id === m.episodeId))) return false;
      if (ring && (!ringReport(m) || !returns.some(e => e.id === m.episodeId))) return false;
      if (pole && (!poleReport(m) || !returns.some(e => e.id === m.episodeId))) return false;
      const shared = sharedTopic(topic, topicText(m));
      if (shared.length < TOPIC_MIN) return false;
      reopenWords = shared;
      return true;
    }) ?? null;
    const status = reopener ? 'reopened' : seen ? 're-seen' : 'waiting';
    const view = [v.sig, v.print, v.chart].filter(Boolean).join(' · ');
    const drawing = surfaceOf(v);
    const tab = drawing ? '&tab=surface' + (drawing !== 'figure' ? '&sv=' + drawing : '') : '';
    const address = v.url ? safeAddress(v.url) : `k=${encSig(v.sig)}${v.print ? `&print=${encodeURIComponent(v.print)}` : ''}${v.chart ? `&chart=${encodeURIComponent(v.chart)}` : ''}${tab}`;
    // a live fix in a view no episode names: it waits for his look, and no episode can end the wait
    const seeable = !(status === 'waiting' && live && !shownSigs.has(sigKey(v.sig)));
    const device = label(dev, v.devModel);
    let why;
    if (status === 'reopened') why = `his note of ${hhmm(reopener.ts)} on the ${device} asks again about ${view} (${reopenWords.join(', ')}), after the fix reached him`;
    else if (status === 're-seen') why = `opened again on the ${device} at ${hhmm(seen.ts)} in ${view}, on ${seen.build}, which holds the fix`;
    else if (!live) why = 'No recorded visit used a build with this change';
    else if (unfold) why = 'No attended return matched the original Unfold camera, print, slider and viewport on a build with the change';
    else if (ring) why = 'No attended return could be matched to the original ring address, zoom and viewport on a build with the change';
    else if (pole) why = 'No attended return matched the Riemann print, globe rotation and viewport on a build with the change';
    else if (!seeable) why = `live since ${hhmm(live.ts)}; cannot be re-seen: no episode of the last ${days} days, on any device, names the view ${v.sig} (the page names its views otherwise), so only your look can close it`;
    else why = `live since ${hhmm(live.ts)} (first on the ${label(live.devKey, ipadModel(live))}); no attended episode in ${view} on the ${device} on a build that holds it`;
    if (followUp) why += followUp.episodeId == null
      ? `. No matching ${followUp.action} action recorded on a build with the change.`
      : `. Recorded ${followUp.action} in episode ${followUp.episodeId} on ${followUp.build}. Detector accuracy still needs verification.`;
    if (target) why += (why.endsWith('.') ? '' : '.') + ' Original window unfocused. Only later, focused visits supply measurements.';
    const loads = returnLoads(returns, followUp, measurement);
    items.push({
      noteId: n.id, noteTs: n.ts, notePt: n.pt || pacific(n.ts, config), text: n.text ?? '', category: n.category ?? null,
      ...(n.source === 'typed' && { source: 'typed' }),
      devKey: dev, view, sig: v.sig, print: v.print, chart: v.chart || null, browser: v.browser || null,
      ...(v.devModel && { devModel: v.devModel }),
      ...(v.mode && { mode: v.mode }), ...(v.decomposing && { decomposing: true }),
      ...(v.visiblePanes && { visiblePanes: v.visiblePanes }),
      ...(v.surfaceMixed ? { surfaceMixed: true } : drawing && { surfaceView: drawing }),
      ...(fix.how === 'fixed-in' && { explicitFix: true }),
      fixCommit: fix.sha.slice(0, 8), fixSha: fix.sha, fixTs: fix.ts, fixSubject: fix.subject,
      fixCommits: fixList.map((l) => ({ commit: l.sha.slice(0, 8), ts: l.ts, subject: l.subject, how: l.how })),
      liveTs: live ? live.ts : null, liveDev: live ? live.devKey : null,
      status, seeable, reSeenTs: seen ? seen.ts : null, reSeenBuild: seen ? seen.build : null,
      ...(seen?.id != null && { reSeenEpisodeId: seen.id, reSeenAction: seen.act || null }),
      ...(seen?.loadContext && { reSeenLoad: loadGroup(seen.loadContext) }),
      ...(loads.length && { returnLoads: loads }),
      ...(followUp && { followUp }),
      ...(measurement && { measurement }),
      reopenedBy: reopener ? { noteId: reopener.id, ts: reopener.ts, pt: reopener.pt || pacific(reopener.ts, config), words: reopenWords } : null,
      link: v.surfaceMixed ? null : `${pageUrl}#${address}`, why,
    });
    stats[status]++;
    if (status === 'waiting' && !live) stats['not-live']++;
    if (!seeable) stats.unseeable++;
  }
  stats.items = items.length;
  // waiting first, the longest waiting first (not yet live last among them); then reopened; then re-seen, the latest
  // first
  items.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
    || (a.status === 'waiting' ? (a.liveTs ?? Infinity) - (b.liveTs ?? Infinity) || a.noteTs - b.noteTs
      : a.status === 're-seen' ? b.reSeenTs - a.reSeenTs : a.noteTs - b.noteTs));
  return done(items);
}
