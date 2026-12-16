// A page refreshed between daily scores can show today's reports without
// modifying the completed day. This path reads local data only. The report
// ID can name a change even when no recording was verified.
import { addDays, dayBounds, dayOf } from './day.mjs';
import { typedReports } from './typed-reports.mjs';
import { joinNotes } from './notes.mjs';
import { linkFixes, primaryChange, readCommits } from './recheck.mjs';

export async function reportsAfterCutoff({
  date, markdown, now, config, loadEpisodes = () => [], history = readCommits, spawnImpl,
}) {
  const warnings = [], notes = [];
  const end = dayOf(now, config);
  const start = addDays(date, 1);
  if (!markdown || start > end) return { rows: [], warnings };
  const { fromMs } = dayBounds(start, config);
  // Parse only days that have markers, including the previous civil
  // date for reports made between midnight and the 03:00 cutoff.
  const days = new Set();
  for (const [, stamp] of markdown.matchAll(/^<!-- orbiflow-report (?:visual|jerk) (\S+)/gm)) {
    const t = Date.parse(stamp);
    if (t >= fromMs && t <= now) days.add(dayOf(t, config));
  }
  for (const d of days) {
    const parsed = typedReports(markdown, d, config);
    warnings.push(...parsed.warnings);
    notes.push(...parsed.notes.filter(n => n.ts <= now));
  }
  if (!notes.length) return { rows: [], warnings };
  let episodes = [], commits = [];
  if (notes.some(n => n.pin)) {
    try { episodes = await loadEpisodes(notes); }
    catch { warnings.push('Could not verify recent report recordings'); }
  }
  try { commits = await history({ config, sinceMs: fromMs, untilMs: now, spawnImpl }); }
  catch { warnings.push('Could not read recent main history for change links'); }
  const links = linkFixes({ notes, commits, config });
  const rows = joinNotes(notes, episodes, config, { block: false }).map(n => {
    const change = primaryChange(links.get(n.id));
    // Do not carry a detector verdict, neighbor evidence or inferred
    // device onto a still incomplete day.
    const { id, ts, text, source, pin, inspection, episodeId, episodeTs, build } = n;
    return { id, ts, text, source, pin, inspection, episodeId, episodeTs, build,
      ...(change && { recheck: { source, noteId: id, fixSha: change.sha, fixTs: change.ts, fixSubject: change.subject } }) };
  });
  return { rows, warnings: [...new Set(warnings)] };
}
