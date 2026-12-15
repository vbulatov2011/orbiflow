// Only an explicitly marked report in REQUESTS.md is an input. The quote
// is already public. Never read chat logs, attachments or surrounding prose.
import { dayBounds, pacific } from './day.mjs';

const tag = /^<!-- orbiflow-report (visual|jerk) (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d)(?: ([1-9]\d*) ([a-f0-9]{7,40}))? -->$/;

export function typedReports(markdown, date, config) {
  const notes = [], warnings = [];
  if (!markdown) return { notes, warnings };
  const { fromMs, toMs } = dayBounds(date, config);
  const seen = new Set();
  // Require the marker at the top of a dated entry and exactly one quoted
  // line. A numeric suffix keeps this ID separate from dictation that second.
  const lines = markdown.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith('<!-- orbiflow-report ')) continue;
    const m = tag.exec(lines[i]);
    const ts = m ? Date.parse(m[2]) : NaN;
    if (Number.isFinite(ts) && (ts < fromMs || ts >= toMs)) continue;
    const heading = lines[i - 1] === '' ? lines[i - 2] : lines[i - 1];
    const id = heading?.match(/^## .*?\b(n-\d{4}-\d{6}-[1-9]\d*)\b/)?.[1];
    const text = /^> (.+)$/.exec(lines[i + 1])?.[1]?.trim();
    const pt = Number.isFinite(ts) ? pacific(ts, config) : null;
    const clock = m && m[2].slice(5, 10).replace('-', '') + '-' + m[2].slice(11, 19).replaceAll(':', '');
    const malformed = !pt || pt !== m[2].slice(0, 16).replace('T', ' ') || !id?.startsWith('n-' + clock + '-') ||
      !text || lines[i + 2]?.startsWith('>') || (m[3] && !Number.isSafeInteger(+m[3]));
    if (malformed || seen.has(id)) {
      warnings.push('Check the typed report in REQUESTS.md at line ' + (i + 1) + (malformed ? ' (format)' : ' (duplicate)'));
      continue;
    }
    seen.add(id);
    notes.push({ id, ts, pt, text, source: 'typed', reportKind: m[1],
      pin: m[3] ? { id: +m[3], build: m[4] } : null });
  }
  return { notes, warnings };
}
