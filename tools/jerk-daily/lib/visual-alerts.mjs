// Visual evidence has its own denominator. A skipped frame, a pop or a
// spoken note is not required. Only replay-safe fields enter the page.
import { dayBounds } from './day.mjs';
import { pageOfEpisode, primaryPage, splitOf } from './pages.mjs';
import { countedSkips } from './telemetry.mjs';
import { visibleReading } from './notes.mjs';
import { loadGroup } from './load-context.mjs';
import { readCutBands, describeCutBands } from './cut-bands.mjs';
import { surfaceAliasCounts, describeAliasCrops } from './surface-alias.mjs';
import { slimGeneratorMarks } from './generator-marks.mjs';

// Only retained detector names. A timer gap by itself says nothing about
// what the viewer saw. Never carry arbitrary anomaly text into this list.
const alerts = new Map(Object.entries({
  'blank-screen': 'Blank picture', 'content-vanished': 'Loss of contrast',
  'partial-blank': 'Partly blank picture', 'white-swath': 'White strip',
  'sampled-scene-pulse': 'Brightness pulse in sampled images',
  'sampled-scene-repeat': 'Repeated image samples', 'visual-stall': 'Picture held still',
  'center-seam': 'Seam in the picture', 'border-stray-ink': 'Stray ink at the edge',
  'edge-color-band': 'Band of colour at the edge', 'disc-rim-gap': 'Gap at the rim',
  'viewport-clip': 'Clipped view', 'comma-screen-fill': 'Screen filled by a comma',
  'pan-drift': 'Drift during a pan', 'play-dir-flip': 'Play reversed direction',
  'feature-label-jump': 'Label jump', 'local-figure-pop': 'Figure appeared or disappeared',
  'cut-band-jagged': 'Jagged cut', 'surface-faceting': 'Faceted handle',
  'surface-alias-risk': 'Surface aliasing risk', 'drs-flicker': 'Flicker',
  'drs-thrash': 'Repeated quality changes', 'zoom-quality-pop': 'Quality change during zoom',
  'severe-ghosting': 'Severe ghosting', 'moderate-ghosting': 'Moderate ghosting',
  'generator-ghosting': 'Ghosting on generator marks',
  'center-pixelated': 'Pixelated centre', 'uhp-top-blur': 'Blur at the top of the half-plane',
}));

function signals(e) {
  const kinds = new Set((e.anom ?? []).filter(k => alerts.has(k)));
  const readings = [], details = new Map();
  const add = (label, detail, ...related) => {
    const key = related.find(k => kinds.has(k));
    if (key) details.set(key, detail);
    else readings.push({ label, detail });
  };
  // A settled outline can be measured even on a zero-frame flush.
  const bands = readCutBands(e.cutBands);
  if (bands?.jagged) add('Jagged cut', describeCutBands(bands), 'cut-band-jagged');
  const crops = surfaceAliasCounts(e);
  if (crops.surfaceAliasRisks) add('Surface aliasing risk', describeAliasCrops(crops), 'surface-alias-risk');
  if (e.blankFramesMode === 'window-delta' && Number.isSafeInteger(e.blankFrames) && e.blankFrames > 0 &&
      Number.isSafeInteger(e.blankProbes) && e.blankProbes >= e.blankFrames)
    add('Blank image probes', e.blankFrames + ' of ' + e.blankProbes + ' probes', 'blank-screen', 'content-vanished', 'partial-blank', 'white-swath');
  if (e.frames > 0) {
    const marks = slimGeneratorMarks(e.generatorMarks, e);
    if (marks?.empty) add('Empty generator marks', marks.empty + ' of ' + marks.samples + ' motion samples');
    if (Number.isFinite(e.ghost) && e.ghost >= 0.4 && e.ghost <= 1)
      add('Ghosting risk', 'peak score ' + e.ghost, 'severe-ghosting', 'moderate-ghosting');
    const grade = ['blurry', 'soft'].find(g => e.fid === g || e.fidGrade === g);
    if (grade) add('Reduced sharpness', e.fidGrade === grade ? 'final grade ' + grade : 'worst grade ' + grade,
      'center-pixelated', 'uhp-top-blur');
  }
  return { kinds, readings, details };
}

function replay(e, config) {
  const view = [e.sig, e.print, e.chart].filter(s => typeof s === 'string' && /^[a-z0-9.FO×∗∞*•|_-]{1,48}$/i.test(s)).join(' · ');
  const device = config.devices.find(d => d.key === e.devKey)?.key ?? 'other';
  return { id: e.id, ts: e.ts, build: typeof e.build === 'string' && /^[0-9a-f]{7,40}$/i.test(e.build) ? e.build : null,
    device, view, pressure: loadGroup(e.loadContext) === 'unknown' ? null : e.loadContext.cpuPeak };
}

export function visualAlerts(date, episodes, config) {
  const { fromMs, toMs } = dayBounds(date, config);
  const page = splitOf(config) === 'page' ? primaryPage(config).key : null;
  const seen = new Set(), groups = new Map();
  let checked = 0, omitted = 0, flagged = 0, measuredOnly = 0;
  for (const e of episodes) {
    if (!Number.isSafeInteger(e?.id) || e.id < 1 || seen.has(e.id) || !Number.isSafeInteger(e.ts) ||
        e.ts < fromMs || e.ts >= toMs || countedSkips(e, config).whole || !visibleReading(e) ||
        (page && (e.pageKey || pageOfEpisode(e, config)) !== page)) continue;
    seen.add(e.id);
    // Use the recorded counters before tail exclusions. Qualify the
    // recording even if it was short or the action was ambient.
    if (e.skips !== 0 || e.pops !== 0) continue;
    checked++;
    if (e.anomaliesOmitted > 0) omitted++;
    const { kinds, readings, details } = signals(e);
    if (!kinds.size && !readings.length) continue;
    const row = replay(e, config);
    const put = (key, label, detail) => {
      if (!groups.has(key)) groups.set(key, { label, alert: alerts.has(key), rows: [] });
      groups.get(key).rows.push(detail ? { ...row, detail } : row);
    };
    if (kinds.size) flagged++;
    else measuredOnly++;
    for (const k of kinds) put(k, alerts.get(k), details.get(k));
    for (const r of readings) put(r.label, r.label, r.detail);
  }
  const list = [...groups.values()].sort((a, b) => Number(b.alert) - Number(a.alert) ||
    a.rows.length - b.rows.length || a.label.localeCompare(b.label));
  for (const group of list) group.rows.sort((a, b) => b.ts - a.ts || b.id - a.id);
  return { date, checked, flagged, measuredOnly, omitted, groups: list };
}
