// How often each of his devices usually skips, per kind of motion, and whether the telemetry around one of his jerk
// notes shows more than that (DESIGN-v2 §8). Skips come in most episodes on every device (76–98 % of hand episodes,
// findings/perf-jerk.md §1), so a note is "caught" only by a jerk-type anomaly or by an episode that stands out against
// the device's own usual rate for that motion; skips at the usual rate are the counter ticking, not the jerk he saw.
//
// computeBaselines(slimEpisodes7d, config) -> {<devKey>: {<motion>: {p50, p75, n, basis}, all: {...}}}
// motionOf(ep) -> one of MOTIONS
// caughtJerk(episodesInWindow, devKey, baselines, {slow, config}) -> {caught: 'yes'|'partly'|'no', why, rule, ...}
//
// Pure functions of their arguments: no network, no clock, no files.
import { annotateAttended, basisOf, countedSkips, deviceKey, hasHand, viewKey } from './telemetry.mjs';
import { sustainedLatency } from './presentation.mjs';
import { hasLongDrawGap } from './interaction.mjs';

export const MOTIONS = ['drag', 'play', 'ambient', 'wheel', 'pinch', 'switch', 'surface', 'paint', 'slider', 'unfold', 'lifecycle'];

// The coverage lens's action families (findings/coverage.md, scripts/coverage/usage.py ACTFAM), by the episode's main
// act (primaryAction); its 'wheel/zoom' is 'wheel' here. Measured on the export of 6–11 Dec 2026 (11,194 episodes):
// '' 3,185, play 2,856, drag 2,021, ambient 1,159, print-menu 349, catalog 237, zoom 218, paint 208, surface-turn 161,
// tab-return 135, tab 84, idle-sleep 77, turn 70, zoom-pinch 61 and 19 rarer acts.
export const ACT_MOTION = {
  drag: 'drag', turn: 'drag',
  play: 'play', 'play-gen': 'play',
  ambient: 'ambient',
  wheel: 'wheel', zoom: 'wheel',
  'zoom-pinch': 'pinch',
  'print-menu': 'switch', catalog: 'switch', tab: 'switch', view: 'switch', centre: 'switch', marks: 'switch',
  'surface-drag': 'surface', 'surface-turn': 'surface',
  paint: 'paint',
  slide: 'slider', visc: 'slider', multiscale: 'slider',
  unfold: 'unfold', zip: 'unfold', 'book-step': 'unfold', decompose: 'unfold',
  'tab-return': 'lifecycle', 'tab-return-reload': 'lifecycle', 'idle-wake': 'lifecycle', 'idle-sleep': 'lifecycle',
  load: 'lifecycle', fullscreen: 'lifecycle', info: 'lifecycle', 'views-note': 'lifecycle', 'dead-click': 'lifecycle',
};

/**
 * The kind of motion of an episode, from its main act (ACT_MOTION). No act: Play when Play was running (older builds
 * sent no act for it), else 'ambient' when it drew and 'lifecycle' when it did not (as the coverage lens). An act the
 * page adds later counts as 'switch' (a control) until it is listed.
 */
export function motionOf(ep) {
  const act = String(ep?.act ?? ep?.primaryAction ?? '').trim();
  if (!act) return ep?.playing ? 'play' : (Number(ep?.frames) > 0 ? 'ambient' : 'lifecycle');
  return ACT_MOTION[act] || 'switch';
}

// The page's anomalies that are a jerk he would see: a drag's, the wheel's or a motion's input cadence, the first
// frames after a load, a view switch that stalls, a tab coming back (findings/perf-jerk.md §3, scripts/perf/common.py
// JERK_ANOM). On the export of 6–11 Dec 2026: cold-start-hitch 430, tab-return 179, wheel-cadence-jerk 166,
// tab-return-reload 31, view-switch-stall 22, drag-cadence-jerk 17, motion-cadence-jerk 2. The visual detectors
// (ghosting, blur, blank, seams, DRS flicker) are not jerk: lib/notes.mjs judges those.
export const JERK_ANOMALIES = new Set(['wheel-cadence-jerk', 'drag-cadence-jerk', 'motion-cadence-jerk', 'zoom-cadence-jerk', 'cold-start-hitch',
  'view-switch-stall', 'tab-return', 'tab-return-reload']);
// Lifecycle / startup anomalies fire routinely on view switches or tab returns; when judging a note that names an
// ongoing motion (scrolling, spinning, Play) or a different view, do not let an earlier lifecycle hitch mask a miss.
export const LIFECYCLE_JERK_ANOMALIES = new Set(['cold-start-hitch', 'view-switch-stall', 'tab-return', 'tab-return-reload']);
// Additional stall / gap anomalies emitted by client telemetry.
export const STALL_ANOMALIES = new Set(['freeze-stall', 'shown-gap', 'visual-stall']);

// The perf lens's bar (scripts/perf/21_verdicts2.py): an episode stands out with at least 3 counted skips in at least
// 60 frames, at a rate of at least max(10, the device's 75th-percentile episode rate for that motion) per 1000 frames.
export const STANDOUT = { minSkips: 3, minFrames: 60, floorPer1k: 10 };
// Baselines are rates of episodes of 100 frames or more (scripts/perf/11_baselines.py); a motion with fewer than
// MIN_N such episodes on a device is judged by the device's bar over all motions ('all').
export const BASELINE_MIN_FRAMES = 100;
export const MIN_N = 10;

const int = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
const finiteOrNull = (v) => { if (v === undefined || v === null || v === '' || typeof v === 'boolean') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const round2 = (v) => Math.round(v * 100) / 100;
const round1 = (v) => Math.round(v * 10) / 10;
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const plural = (n, word) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`;
const sigKey = (s) => String(s || '').replace(/[∗*]/g, '*').toLowerCase();

function epViewMatch(e, parts) {
  if (!parts || typeof parts !== 'object') return 0;
  let n = 0;
  if (parts.sig && sigKey(parts.sig) === sigKey(e?.sig)) n++;
  if (parts.print && parts.print === e?.print) n++;
  if (parts.chart && (parts.chart === e?.chart || (parts.chart === '3D' && e?.mode === 'surface'))) n++;
  return n;
}

function deviceRedPer1k(config, devKey) {
  const d = (config?.devices ?? []).find((x) => x.key === devKey);
  const r = finiteOrNull(d?.target?.redPer1k);
  return r !== null && r > 0 ? r : null;
}

// Slowness / stall / onset / WebKit-late evidence on a single judged episode `x = { e, motion, f, k, ... }`.
// Returns { rule, severity, why } or null.
function slowEvidence(x, { slow = false, config = null } = {}) {
  const e = x.e;
  const at = hhmm(e.ts, config);
  const view = named(e);
  const min1s = finiteOrNull(e.min1sFps);
  const fpsM = finiteOrNull(e.fpsMotion);
  const fps = finiteOrNull(e.fps);
  const slowF = int(e.slowF ?? e.slowFrames);
  const verySlowF = int(e.verySlowF ?? e.verySlowFrames);
  const intP95 = finiteOrNull(e.intP95 ?? e.intervalP95Ms);
  const intMax = finiteOrNull(e.intMax ?? e.intervalWorstMs);
  const workMax = finiteOrNull(e.workMax ?? e.frameWorkMaxMs);
  const shownLat = sustainedLatency(e.presentation ?? e.stood?.presentation ?? e.diagnostics?.stood?.presentation);
  const gpuQ = finiteOrNull(e.gpuQMax ?? e.gpuQueueMsMax);
  const maxStall = finiteOrNull(e.maxStallMs);
  const stalls = int(e.stallCount);
  const wbLate = int(e.webkitBegunLate);
  const onset = int(e.onsetSkips);
  const onsetMs = finiteOrNull(e.onsetWorstMs);
  const lostRef = int(e.lostRef ?? e.lostRefreshes);
  const activeMotion = hasHand(e) || !!e.playing || ['play', 'drag', 'wheel', 'pinch', 'unfold', 'surface', 'slider', 'paint'].includes(x.motion);

  if ((maxStall !== null && maxStall >= 250) || stalls > 0) {
    const msPart = maxStall !== null && maxStall > 0 ? `${round1(maxStall)} ms max` : '';
    const cntPart = stalls > 0 ? plural(stalls, 'stall') : 'a stall';
    return { rule: 'stall', severity: 1000 + (maxStall || 250), why: `${cntPart}${msPart ? ` (${msPart})` : ''} in ${view}${at}` };
  }
  if (wbLate > 0) {
    return { rule: 'webkit-late', severity: 900 + wbLate, why: `${plural(wbLate, 'WebKit late-start frame')} in ${view}${at}` };
  }
  if (onset > 0) {
    return { rule: 'onset', severity: 850 + onset, why: `${plural(onset, 'onset skip')}${onsetMs ? ` (worst ${round1(onsetMs)} ms)` : ''} in ${view}${at}` };
  }
  if (slow) {
    if (x.f >= 60 && activeMotion && min1s !== null && min1s > 0 && min1s < 50) {
      return { rule: 'slow', severity: 700 + (60 - min1s), why: `${view} dropped to ${round1(min1s)} fps (worst 1 s)${at}` };
    }
    if (x.f >= 60 && activeMotion && fpsM !== null && fpsM > 0 && fpsM < 50) {
      return { rule: 'slow', severity: 680 + (60 - fpsM), why: `${view} drawn at ${round1(fpsM)} fps${at}` };
    }
    if (x.f >= 60 && activeMotion && fps !== null && fps > 0 && fps < 50) {
      return { rule: 'slow', severity: 660 + (60 - fps), why: `${view} drawn at ${round1(fps)} fps${at}` };
    }
    if (x.f >= 60 && ((slowF >= 15 && slowF / x.f >= 0.10) || verySlowF >= 3)) {
      const n = slowF >= 15 && slowF / x.f >= 0.10 ? slowF : verySlowF;
      const lbl = slowF >= 15 && slowF / x.f >= 0.10 ? 'slow frame' : 'very slow frame';
      return { rule: 'slow', severity: 640 + (100 * n) / x.f, why: `${plural(n, lbl)} in ${plural(x.f, 'frame')} (${round1((100 * n) / x.f)}%) in ${view}${at}` };
    }
    if (x.f >= 30) {
      if (workMax !== null && workMax >= 40) return { rule: 'slow', severity: 620 + workMax, why: `frame work reached ${round1(workMax)} ms in ${view}${at}` };
      if (intMax !== null && intMax >= 45) return { rule: 'slow', severity: 610 + intMax, why: `frame gap reached ${round1(intMax)} ms in ${view}${at}` };
      if (intP95 !== null && intP95 >= 25) return { rule: 'slow', severity: 600 + intP95, why: `p95 frame interval ${round1(intP95)} ms in ${view}${at}` };
      if (shownLat !== null && shownLat >= 50) return { rule: 'slow', severity: 590 + shownLat, why: `shown latency ${round1(shownLat)} ms in ${view}${at}` };
      if (gpuQ !== null && gpuQ >= 30) return { rule: 'slow', severity: 580 + gpuQ, why: `GPU queue reached ${round1(gpuQ)} ms in ${view}${at}` };
      if (lostRef >= 2) return { rule: 'slow', severity: 570 + lostRef, why: `${plural(lostRef, 'lost refresh')} in ${view}${at}` };
    }
    const dur = Number(e.dur);
    // Older exports lack active-motion rates. A long tail after a hand
    // rests must not turn a measured smooth drag into a positive.
    const hasRate = [min1s, fpsM, fps].some(v => v > 0);
    if (!hasRate && dur >= 2000 && x.f >= 60 && (hasHand(e) || e.playing || x.motion === 'play')) {
      const avgFps = x.f / (dur / 1000);
      if (avgFps < 50) return { rule: 'slow', severity: 550 + (60 - avgFps), why: `${view} drawn at ${round1(avgFps)} frames a second over ${round1(dur / 1000)} s${at}` };
    }
    return null;
  }
  // Even on non-slow jerk/stutter/jitter notes, catch severe frame work spikes, large frame gaps, severe 1s FPS drops,
  // high slow-frame shares, or heavy GPU queue stalls when skips alone missed them.
  if (x.f >= 30 && workMax !== null && workMax >= 50) {
    return { rule: 'slow', severity: 500 + workMax, why: `frame work spiked to ${round1(workMax)} ms in ${view}${at}` };
  }
  if (x.f >= 30 && intMax !== null && intMax >= 50) {
    return { rule: 'slow', severity: 490 + intMax, why: `frame gap spiked to ${round1(intMax)} ms in ${view}${at}` };
  }
  if (x.f >= 60 && activeMotion && min1s !== null && min1s > 0 && min1s < 45) {
    return { rule: 'slow', severity: 480 + (60 - min1s), why: `${view} dropped to ${round1(min1s)} fps (worst 1 s)${at}` };
  }
  if (x.f >= 60 && ((slowF >= 20 && slowF / x.f >= 0.15) || verySlowF >= 5)) {
    const n = slowF >= 20 && slowF / x.f >= 0.15 ? slowF : verySlowF;
    const lbl = slowF >= 20 && slowF / x.f >= 0.15 ? 'slow frame' : 'very slow frame';
    return { rule: 'slow', severity: 470 + (100 * n) / x.f, why: `${plural(n, lbl)} in ${plural(x.f, 'frame')} (${round1((100 * n) / x.f)}%) in ${view}${at}` };
  }
  if (x.f >= 30 && gpuQ !== null && gpuQ >= 40) {
    return { rule: 'slow', severity: 460 + gpuQ, why: `GPU queue reached ${round1(gpuQ)} ms in ${view}${at}` };
  }
  if (x.f >= 30 && shownLat !== null && shownLat >= 80) {
    return { rule: 'slow', severity: 450 + shownLat, why: `shown latency ${round1(shownLat)} ms in ${view}${at}` };
  }
  return null;
}
// the perf lens's quantile: the value at index floor(p·n) of the sorted list
const quantile = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : null);

// Counted skips of an episode (lib/telemetry.mjs countedSkips), from its `counted` when it has one.
function countedOf(ep, config) {
  const c = Number(ep?.counted);
  return Number.isFinite(c) && c >= 0 ? c : countedSkips(ep, config).counted;
}

/**
 * Per device and motion, the median and 75th percentile of the counted skips per 1000 frames of single episodes:
 * {<devKey>: {<motion>: {p50, p75, n, basis}, all: {p50, p75, n, basis}}}. Over the episodes given (pass the 7 days
 * ending with the day judged: see caughtJerk), attended only (lib/telemetry.mjs annotateAttended; annotated on copies
 * when they are not), of BASELINE_MIN_FRAMES frames or more, not set apart whole (asleep, local, another app), on his
 * configured devices (not 'other'). One basis per device: the basis of its newest such episode (the Pixels count
 * `shown`, the rest `handover`; basisOf), episodes on the other basis left out, since the two count different things.
 * For the 7 days ending Thu 10 Dec 2026 (the export from Sun 6 Dec 17:00), p50 / p75 (n): the M5 drag 5.35 / 11.24
 * (443), play 0 / 2.68 (342), wheel 10.47 / 16.81 (143), all 2.61 / 9.16 (1,735); the iPad drag 15.21 / 27.03 (663),
 * play 6.13 / 33.96 (558), all 10.45 / 24.91 (2,268); the Pixel 10 drag 24.15 / 42.02 (524), play 12.4 / 30.3 (190),
 * all 20.48 / 41.04 (1,194); the Pixel 9 drag 34.36 / 53.76 (47), all 16.22 / 38.02 (135); the mini none.
 */
export function computeBaselines(slimEpisodes7d, config = null, { minFrames = BASELINE_MIN_FRAMES } = {}) {
  let eps = (Array.isArray(slimEpisodes7d) ? slimEpisodes7d : []).filter((e) => e && typeof e === 'object');
  if (eps.some((e) => typeof e.attended !== 'boolean')) eps = annotateAttended(eps.map((e) => ({ ...e })), config);
  const byDev = new Map();
  for (const e of eps) {
    if (e.attended !== true) continue;
    const frames = int(e.frames);
    if (frames < minFrames) continue;
    const devKey = e.devKey || deviceKey(e, config);
    if (!devKey || devKey === 'other') continue;
    if (countedSkips(e, config).whole) continue;
    if (!byDev.has(devKey)) byDev.set(devKey, []);
    byDev.get(devKey).push({ e, rate: (1000 * countedOf(e, config)) / frames, motion: motionOf(e), basis: basisOf(e), ts: Number(e.ts) || 0 });
  }
  const out = {};
  for (const [devKey, list] of byDev) {
    let newest = list[0];
    for (const x of list) if (x.ts > newest.ts || (x.ts === newest.ts && String(x.e.id) > String(newest.e.id))) newest = x;
    const basis = newest.basis;
    const groups = new Map([['all', []]]);
    for (const x of list) {
      if (x.basis !== basis) continue;
      groups.get('all').push(x.rate);
      if (!groups.has(x.motion)) groups.set(x.motion, []);
      groups.get(x.motion).push(x.rate);
    }
    const dev = {};
    for (const m of [...MOTIONS, 'all']) {
      const v = groups.get(m);
      if (!v || !v.length) continue;
      v.sort((a, b) => a - b);
      dev[m] = { p50: round2(quantile(v, 0.5)), p75: round2(quantile(v, 0.75)), n: v.length, basis };
    }
    out[devKey] = dev;
  }
  return out;
}

/**
 * The rate an episode of this motion must reach on this device to stand out: {bar, from, p75, n}. `from` says what the
 * bar came from: 'motion' (the device's p75 for the motion), 'all' (its p75 over all motions, when the motion has
 * fewer than MIN_N episodes), 'floor' (no baseline, or one on another basis than the episode's), and the floor of
 * STANDOUT.floorPer1k (10) applies whatever the baseline.
 */
export function barFor(baselines, devKey, motion, basis = null) {
  const dev = baselines?.[devKey] || null;
  const usable = (b) => b && Number.isFinite(Number(b.p75)) && (!basis || !b.basis || b.basis === basis);
  let b = dev?.[motion], from = 'motion';
  if (!usable(b) || b.n < MIN_N) { b = dev?.all; from = 'all'; }
  if (!usable(b)) return { bar: STANDOUT.floorPer1k, from: 'floor', p75: null, n: 0 };
  return { bar: Math.max(STANDOUT.floorPer1k, Number(b.p75)), from, p75: Number(b.p75), n: Number(b.n) || 0 };
}

function hhmm(ts, config) {
  if (!config?.day?.tz || !Number.isFinite(Number(ts))) return '';
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: config.day.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(Number(ts)));
  return ` at ${p}`;
}
const named = (e) => e?.view || viewKey(e || {}) || 'a view with no name';
// The bar an episode was held to, in words.
function barWords(x) {
  const what = x.from === 'motion' ? x.motion : 'all motions';
  if (x.from === 'floor') return `the floor of ${STANDOUT.floorPer1k} per 1000 (no baseline for ${x.motion} on this device)`;
  if (x.bar > STANDOUT.floorPer1k) return `the device's usual ${round1(x.bar)} per 1000 for ${what} (its 75th percentile, ${plural(x.n, 'episode')})`;
  return `the floor of ${STANDOUT.floorPer1k} per 1000 (the device's 75th percentile for ${what} is ${round1(x.p75)})`;
}

/**
 * Whether the episodes in a note's window show the jerk he spoke of, by the perf lens's rule (DESIGN-v2 §8,
 * scripts/perf/21_verdicts2.py):
 *  - 'yes': a jerk-type anomaly (JERK_ANOMALIES) in an episode, or an episode that stands out (STANDOUT: >= 3 counted
 *    skips in >= 60 frames at a rate >= max(10, the device's p75 for that episode's motion, barFor)); with
 *    `slow: true` (he said it was slow, not jerky) also an episode of 2 s or more drawn below 50 frames a second with
 *    his hand on it or Play running.
 *  - 'partly': counted skips, none standing out, or draw timing alone in at least 30 frames.
 *  - 'no': no counted skip and no jerk anomaly (or no episode at all).
 * It judges the episodes it is given: pass the ones he was there for (attended) when there are any.
 * Returns {caught, why, rule: 'anomaly'|'standout'|'slow'|'background'|'draw-gap'|'none'|'no-episodes', bar, episodes, frames,
 * skips, per1k, standout: [ids], anomalies: [kinds]}; `why` says it in words, with the numbers.
 * On the perf lens's 48 frame-timing complaints of 6–11 Dec 2026 (scripts/perf/verdicts2.json, the same episodes
 * judged), with baselines over the 7 days ending with the note's day: yes 27 (a jerk anomaly 9, a standout episode
 * 18), partly 19, no 2, agreeing with the perf lens on 47. The 48th is an M5 wheel episode at 14.1 per 1000, under the
 * M5's wheel p75 of 17.0, where the perf lens's bar was its hand p75 of 13. On their own, the standout rule catches 25
 * of the 48 and the anomaly rule 9. Baselines over the 7 days before the note's day (none for the first days) agree
 * on 44; so do baselines over the whole export.
 */
const LIFECYCLE_NEAR_MS = 90_000;
const ONGOING_ACTS = new Set(['scroll', 'rotate', 'play', 'zoom', 'draw', 'pointer', 'drag', 'wheel']);

// Camera holds are measured during Play alone. The broader cadence
// detector also runs during a coast or slider movement. An episode may
// contain several of those modes, plus ordinary hand motion.
const motionByGesture = {
  play: ['play'], zoom: ['zoom'], wheel: ['wheel'], drag: ['drag'],
  scroll: ['drag', 'wheel', 'coast'], rotate: ['turn', 'drag'],
  pointer: ['drag', 'wheel', 'turn'], twist: ['slide'],
};
const fixedMode = {
  'visual-stall': 'play', 'wheel-jerk-pop': 'wheel',
  'wheel-cadence-jerk': 'wheel', 'zoom-cadence-jerk': 'zoom', 'drag-cadence-jerk': 'drag',
};

// Return a count for a pop histogram as well as a yes/no for anomalies.
// Without a named action keep all detections, including old untagged ones.
export function matchingMotionCount(e, kind, actHint, count = 1) {
  if (!actHint) return count;
  const allowed = motionByGesture[actHint] || [];
  if (fixedMode[kind]) return allowed.includes(fixedMode[kind]) ? count : 0;
  if (kind !== 'motion-cadence-jerk' && kind !== 'cadence-jerk-pop') return count;
  const modes = e.motionModes?.[kind];
  if (!modes) return 0;
  return Math.min(count, modes.filter(m => allowed.includes(m)).length);
}

function explainHiding(e, why, config) {
  const { counted, apart } = countedSkips(e, config);
  if (!apart.hiding || counted !== countedOf(e, config)) return why;
  return `${why}. ${e.skips} recorded, ${apart.hiding} excluded as the page hid`;
}

// A note's replay is picked by proximity and action. A different gesture
// can win the window by severity. Keep the two readings separate.
export function caughtJerk(episodesInWindow, devKey, baselines, options = {}) {
  const grade = eps => gradeJerk(eps, devKey, baselines, options);
  const window = grade(episodesInWindow);
  const { replay } = options;
  if (!replay || !window.episodes || !episodesInWindow.includes(replay)) return window;
  const result = window.episodes > 1 ? grade([replay]) : window;
  result.why = explainHiding(replay, result.why, options.config);
  if (window.sourceId != null && window.sourceId !== replay.id) {
    const e = episodesInWindow.find(x => x?.id === window.sourceId);
    result.otherJerk = { id: e.id, ts: e.ts, build: e.build, motion: motionOf(e),
      why: explainHiding(e, window.why, options.config), caught: window.caught,
      ...(e.loadContext && { loadContext: e.loadContext }) };
  }
  return result;
}

function gradeJerk(episodesInWindow, devKey, baselines, {
  slow = false, config = null, viewParts = null, noteTs = null, symptoms = null, actHint = null, replay = null,
} = {}) {
  const eps = (Array.isArray(episodesInWindow) ? episodesInWindow : []).filter((e) => e && typeof e === 'object');
  const frames = eps.reduce((s, e) => s + int(e.frames), 0);
  const skips = eps.reduce((s, e) => s + countedOf(e, config), 0);
  const base = { episodes: eps.length, frames, skips, per1k: frames > 0 ? round2((1000 * skips) / frames) : null, standout: [], anomalies: [], bar: null };
  if (!eps.length) return { ...base, caught: 'no', rule: 'no-episodes', why: 'no episode in the window' };

  const hasView = Boolean(viewParts && (viewParts.sig || viewParts.print || viewParts.chart));
  const maxMatch = hasView ? Math.max(0, ...eps.map((e) => epViewMatch(e, viewParts))) : 0;
  const matched = maxMatch > 0 ? eps.filter((e) => epViewMatch(e, viewParts) === maxMatch) : [];
  const scope = matched.length ? matched : eps;
  const syms = new Set(Array.isArray(symptoms) ? symptoms : []);
  const startupNote = syms.has('cold-start');
  const ongoingMotion = ONGOING_ACTS.has(actHint);
  const hasNoteTs = Number.isFinite(noteTs);

  const relevantAnomOf = (e) => {
    const raw = Array.isArray(e.anom) ? e.anom : [];
    const out = [];
    for (const k of raw) {
      if (!JERK_ANOMALIES.has(k) && !STALL_ANOMALIES.has(k)) continue;
      if (!matchingMotionCount(e, k, actHint)) continue;
      if (LIFECYCLE_JERK_ANOMALIES.has(k) && hasNoteTs && !startupNote) {
        // When the note names a view and no episode matched that view, do not blame a lifecycle hitch on another view.
        if (hasView && epViewMatch(e, viewParts) === 0) continue;
        // A lifecycle hitch (cold-start-hitch, tab-return, view-switch-stall) far before the note is unrelated noise.
        const dist = Number.isFinite(e.ts) ? Math.abs(noteTs - e.ts) : Infinity;
        if (dist > LIFECYCLE_NEAR_MS) continue;
        // For ongoing motion complaints (scrolling/spinning/playing), ignore cold-start/tab-return unless right at the note.
        if (ongoingMotion && k !== 'view-switch-stall' && dist > 30_000) continue;
      }
      out.push(k);
    }
    return out;
  };

  // Prefer episodes nearest noteTs when picking which anomaly to report.
  const orderedScope = hasNoteTs
    ? [...scope].sort((a, b) => Math.abs((a.ts ?? 0) - noteTs) - Math.abs((b.ts ?? 0) - noteTs))
    : scope;
  const anomalies = [...new Set(orderedScope.flatMap(relevantAnomOf))].sort();
  const motionAnomalies = anomalies.filter((k) => !LIFECYCLE_JERK_ANOMALIES.has(k));

  const judged = scope.map((e) => {
    const motion = motionOf(e);
    const f = int(e.frames), k = countedOf(e, config);
    return { e, motion, f, k, rate: f > 0 ? (1000 * k) / f : 0, ...barFor(baselines, devKey, motion, basisOf(e)) };
  });
  const over = judged.filter((x) => x.k >= STANDOUT.minSkips && x.f >= STANDOUT.minFrames && x.rate >= x.bar)
    .sort((a, b) => (b.rate - a.rate) || (b.k - a.k));
  const out = { ...base, anomalies, standout: over.map((x) => x.e.id) };

  // Prefer direct motion/stall anomalies first; for non-startup notes, prefer standout skips over incidental lifecycle hitches.
  const primaryAnoms = (startupNote || !over.length) ? anomalies : motionAnomalies;
  if (primaryAnoms.length) {
    // When the replay already has the nearest alert, use the context
    // slot for a distinct warning. A repeat alone adds no information.
    const nearest = orderedScope.find(x => relevantAnomOf(x).some(k => primaryAnoms.includes(k)));
    const extra = nearest === replay ? primaryAnoms.filter(k => !relevantAnomOf(replay).includes(k)) : [];
    const e = extra.length ? orderedScope.find(x => relevantAnomOf(x).some(k => extra.includes(k))) : nearest;
    const own = relevantAnomOf(e);
    const kinds = primaryAnoms.filter(k => own.includes(k));
    const more = kinds.length > 1 ? ` (and ${kinds.slice(1).join(', ')})` : '';
    return { ...out, sourceId: e.id, caught: 'yes', rule: 'anomaly', bar: over.find(x => x.e === e)?.bar ?? null,
      why: `a ${kinds[0]}${more} in ${named(e)}${hhmm(e.ts, config)}` };
  }
  if (over.length) {
    const x = over[0];
    return { ...out, sourceId: x.e.id, caught: 'yes', rule: 'standout', bar: round2(x.bar),
      why: `${plural(x.k, 'skip')} in ${plural(x.f, 'frame')} of ${x.motion} (${round1(x.rate)} per 1000) in ${named(x.e)}${hhmm(x.e.ts, config)}, over ${barWords(x)}` };
  }
  // Boiling-frog guard: when a device's 7-day p75 is chronically above 2× its red line (min 15/1k), severe skips
  // still count as caught rather than being downgraded to 'partly'.
  const red = deviceRedPer1k(config, devKey);
  if (red !== null) {
    const severeBar = Math.max(15, red * 2);
    const severe = judged.filter((x) => x.k >= STANDOUT.minSkips && x.f >= STANDOUT.minFrames && x.rate >= severeBar && x.bar > severeBar)
      .sort((a, b) => (b.rate - a.rate) || (b.k - a.k));
    if (severe.length) {
      const x = severe[0];
      return {
        ...out, sourceId: x.e.id, caught: 'yes', rule: 'severe', bar: round2(severeBar), standout: severe.map((s) => s.e.id),
        why: `${plural(x.k, 'skip')} in ${plural(x.f, 'frame')} of ${x.motion} (${round1(x.rate)} per 1000) in ${named(x.e)}${hhmm(x.e.ts, config)}, over the severe bar of ${round1(severeBar)} per 1000 (red line ${red}; device's 75th percentile is ${round1(x.bar)})`,
      };
    }
  }
  // Real slowness, stalls, WebKit late-start, onset skips, frame-work/gap spikes (for slow=true and severe zero-skip jerk).
  const slowHits = judged.map((x) => ({ x, hit: slowEvidence(x, { slow, config }) })).filter((o) => o.hit)
    .sort((a, b) => b.hit.severity - a.hit.severity);
  if (slowHits.length) {
    const { x, hit } = slowHits[0];
    return { ...out, sourceId: x.e.id, caught: 'yes', rule: hit.rule, why: hit.why };
  }
  if (skips > 0) {
    const allJudged = scope === eps ? judged : eps.map((e) => {
      const motion = motionOf(e);
      const f = int(e.frames), k = countedOf(e, config);
      return { e, motion, f, k, rate: f > 0 ? (1000 * k) / f : 0, ...barFor(baselines, devKey, motion, basisOf(e)) };
    });
    const top = allJudged.filter((x) => x.k > 0).sort((a, b) => (b.k - a.k) || (b.rate - a.rate))[0];
    return { ...out, caught: 'partly', rule: 'background', bar: round2(top.bar),
      why: `${plural(skips, 'skip')} in ${plural(frames, 'frame')} (${round1((1000 * skips) / frames)} per 1000), none over ${barWords(top)}` };
  }
  // A raw draw gap cannot establish a presentation loss. Keep this last
  // and don't revive a lifecycle event filtered out above.
  const gap = !startupNote && (!hasView || maxMatch > 0) && orderedScope.find(e =>
    e.frames >= 30 && hasLongDrawGap(e) &&
    !(Array.isArray(e.anom) && e.anom.some(k => LIFECYCLE_JERK_ANOMALIES.has(k))));
  if (gap) {
    const ms = gap.intervalWorstMs ?? gap.intMax ?? gap.diagnostics?.intervalWorstMs;
    const hz = gap.drawHz ?? gap.diagnostics?.drawHz;
    const interval = Number.isFinite(ms) && ms > 0 ? ` of ${round2(ms)} ms` : '';
    const rate = Number.isFinite(hz) && hz > 0 ? ` at a ${round2(hz)} Hz draw target` : '';
    return { ...out, sourceId: gap.id, caught: 'partly', rule: 'draw-gap',
      why: `a draw gap${interval}${rate} in ${named(gap)}${hhmm(gap.ts, config)}. 0 counted skips. Display timing is unconfirmed.` };
  }
  return { ...out, caught: 'no', rule: 'none', why: `0 skips in ${plural(frames, 'frame')} and no jerk anomaly` };
}
