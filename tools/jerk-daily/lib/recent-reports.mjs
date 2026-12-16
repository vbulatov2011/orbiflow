// A page refreshed between daily scores can show today's reports without
// modifying the completed day. This path reads local data only. The report
// ID can name a change even when no recording was verified.
import { addDays, dayBounds, dayOf } from './day.mjs';
import { typedReports } from './typed-reports.mjs';
import { joinNotes, spokenReportCue } from './notes.mjs';
import { linkFixes, readCommits, typedChange } from './recheck.mjs';
import { reportCoverage } from './report-coverage.mjs';

// Keep dictation out of the history and pinned-episode readers. Until
// the daily join, use only explicit cues and named follow-ups.
// A nearby visit does not establish which picture the speaker meant.
async function spokenReports(date, now, config, loadVoice, warnings) {
  const { fromMs, toMs } = dayBounds(date, config);
  const warning = 'Some recent spoken reports could not be read';
  let clips;
  try {
    const raw = await loadVoice(date, now);
    if (raw.warnings?.length) warnings.push(warning);
    clips = raw.filter(n => n && Number.isSafeInteger(n.ts) && n.ts >= fromMs && n.ts < toMs &&
      n.ts <= now && typeof n.text === 'string' && !n.source && /^n-\d{4}-\d{6}[b-z]?$/.test(n.id));
  } catch {
    // Reader diagnostics may contain private paths and parts of a clip.
    warnings.push(warning);
    return [];
  }
  clips.sort((a, b) => a.ts - b.ts);
  const joined = joinNotes(clips, [], config, { block: false });
  const checks = reportCoverage(date, joined, [], { rows: [] }, config).rows;
  const wanted = new Map(checks.map(n => [n.id, n.checks.map(m => m.label)]));
  const rows = [];
  for (const [i, n] of clips.entries()) {
    const { id, ts, text } = n;
    if (!wanted.has(id) || !spokenReportCue(n, clips[i - 1], clips[i + 1])) continue;
    rows.push({ id, ts, text, source: 'voice', pendingChecks: wanted.get(id) });
    wanted.delete(id);
  }
  return rows;
}

export async function reportsAfterCutoff({
  date, markdown, now, config, loadVoice, loadEpisodes = () => [], history = readCommits, spawnImpl,
}) {
  const warnings = [], notes = [];
  const end = dayOf(now, config);
  const start = addDays(date, 1);
  if (start > end) return { rows: [], warnings };
  const voice = [];
  if (loadVoice) {
    for (let d = start; d <= end; d = addDays(d, 1))
      voice.push(...await spokenReports(d, now, config, loadVoice, warnings));
  }
  const { fromMs } = dayBounds(start, config);
  // Parse only days that have markers, including the previous civil
  // date for reports made between midnight and the 03:00 cutoff.
  const days = new Set();
  for (const [, stamp] of (markdown ?? '').matchAll(/^<!-- orbiflow-report (?:visual|jerk) (\S+)/gm)) {
    const t = Date.parse(stamp);
    if (t >= fromMs && t <= now) days.add(dayOf(t, config));
  }
  for (const d of days) {
    const parsed = typedReports(markdown, d, config);
    warnings.push(...parsed.warnings);
    notes.push(...parsed.notes.filter(n => n.ts <= now));
  }
  if (!notes.length) return { rows: voice.sort((a, b) => a.ts - b.ts), warnings: [...new Set(warnings)] };
  let episodes = [], commits = [];
  if (notes.some(n => n.pin)) {
    try { episodes = await loadEpisodes(notes); }
    catch { warnings.push('Could not verify recent report recordings'); }
  }
  try { commits = await history({ config, sinceMs: fromMs, untilMs: now, spawnImpl }); }
  catch { warnings.push('Could not read recent main history for change links'); }
  const links = linkFixes({ notes, commits, config });
  const joined = joinNotes(notes, episodes, config, { block: false });
  // Reuse the daily evidence rules without touching the scores. Reports
  // can straddle multiple days and only an exact pin can carry readings.
  const verified = n => n.episodeId != null && !n.inspection &&
    n.pin?.id === n.episodeId && n.pin.build === n.build;
  const coverage = reportCoverage(start, joined.filter(verified), episodes, { rows: [] }, config);
  const byNote = new Map(coverage.rows.map(r => [r.id, r]));
  // An unverified report can still name the next measurement to take.
  // Derive only labels, with no recordings available to the probes.
  const missing = reportCoverage(start, joined.filter(n => !verified(n)), [], { rows: [] }, config);
  const pending = new Map(missing.rows.map(r => [r.id, r.checks.map(m => m.label)]));
  const rows = joined.map(n => {
    const change = typedChange(n, links);
    // Do not carry a detector verdict, neighbor evidence or inferred
    // device onto a still incomplete day.
    const { id, ts, text, source, pin, inspection, episodeId, episodeTs, build } = n;
    const reading = byNote.get(id);
    return { id, ts, text, source, pin, inspection, episodeId, episodeTs, build,
      ...(pending.has(id) && { pendingChecks: pending.get(id) }),
      ...(reading && reading.episodeId === episodeId && reading.episodeTs === episodeTs && reading.checks.length &&
        { reading: { episodeId, episodeTs, build, checks: reading.checks, cpuPeak: reading.cpuPeak } }),
      ...(change && { recheck: change }) };
  });
  return { rows: rows.concat(voice).sort((a, b) => a.ts - b.ts), warnings: [...new Set(warnings)] };
}
