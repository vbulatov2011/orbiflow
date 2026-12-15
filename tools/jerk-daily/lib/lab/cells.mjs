// The cells the lab holds. Two lists, made each morning (and at 00:20, before the mini's lab):
//  - pickCells, v2's reselection (findings/coverage.md §5.6, scripts/coverage/harness2.py): the cells of yesterday's
//    attended skips and notes, every action, carried until they run clean. The page's "Cells" table and the mini's
//    choice of stepped-cost traces read it.
//  - playCells, v3's Play at ×4 (DESIGN-v3 §6): (a) the views he used most in the last 7 days, each made a Play cell at
//    ×4 on his own address; (b) the views his jerk and ghosting notes named, replayed from the address stored with the
//    note's matched episode, verbatim. playCellsFor gives each lab target its share of them. (c), the rotation over
//    every print, is lab/play4x.mjs's, on the mini; rotationInput gives it the page's own lists of charts and surfaces.
//
// A cell is class · print · chart · action:
//  - class, from the signature, by the page's own parser (src/signature.js classifySignature, src/kinds.js kindOf):
//    spherical, flat (wallpaper, frieze or rosette), hyperbolic, with cusps (an ∞ cone or corner, kind-cusp), with
//    funnels (f, |*|, kind-funnel; a funnel wins over a cusp). Turning the 3D surface is one cell of its own,
//    '(any) · (3D surface) · (3D surface) · surface', as in coverage.md.
//  - action, the episode's primary act in families: play, drag, surface, pinch, wheel, slider, paint, unfold, switch,
//    lifecycle, ambient (coverage's ACTFAM; lib/baselines.mjs motionOf names the same families and can be passed in).
//    Play carries its pace in the key: `play@4` when |rate| ≥ 4, else `play@1` (DESIGN-v3 §6: "4x" is |rate| ≥ 4, since
//    his view of 15:15 ran at 5.28). The exact rate stays in the cell (`rate`), and `action` stays 'play'.
// Picked (v2): every cell that held at least 1 % of a device's attended counted skips yesterday, or drew a jerk or
// visual note, plus each device's 3 most used cells (attended frames). Ranked by the sum over devices of the cell's
// share of that device's attended skips, plus 4 × its share of the day's placed jerk and visual notes (harness2.py's
// score). Each keeps a canonical address and his worst attended episode's real address (frames ≥ 300, most skips; per
// device as well). A cell neither hot nor noted on a day had a clean night; one picked before is carried forward until
// its 3rd clean night, then dropped (a most-used cell stays while it is most used).
//
// Attended: ep.attended from lib/telemetry.mjs annotateAttended when the caller set it; else the episode's own act is
// a hand action (a weaker stand-in: it misses the minutes after a touch). playCells marks the episodes itself when no
// episode carries the mark.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { addDays, dayBounds, dayOf, expandHome, pacific } from '../day.mjs';
import { appCounted, UNKNOWN } from '../pages.mjs';
import { annotateAttended, browserOf, hostClass, privacySizedSafari } from '../telemetry.mjs';

// Orbiflow's own source, at the root of the repository this folder sits in (tools/jerk-daily/lib/lab -> src/). Exported
// for test/layout.test.mjs, which fails when the move leaves it null (the approximate classifier would take over silently).
const REPO_ROOT = new URL('../../../../', import.meta.url);
const SRC = new URL('src/', REPO_ROOT);
export let pageSig = null;
try {
  if (existsSync(fileURLToPath(new URL('signature.js', SRC))) && existsSync(fileURLToPath(new URL('kinds.js', SRC)))) {
    const [S, K] = await Promise.all([import(new URL('signature.js', SRC).href), import(new URL('kinds.js', SRC).href)]);
    if (typeof S.parseSignature === 'function' && typeof S.classifySignature === 'function') pageSig = { S, K };
  }
} catch { pageSig = null; }   // the page's source moved or broke: the approximate classifier below takes over

// His screens: tools/lib/devices.mjs, the one table every check, sweep and still reads (orbiflow AGENTS.md, "Check at
// his screens": a size comes from it, never from a size of one's own). Loaded the same guarded way: null when the
// table is not there, and then no cell names a screen (test/cells.test.mjs fails in the orbiflow layout if it is null).
const SCREENS = new URL('tools/lib/devices.mjs', REPO_ROOT);
export let screens = null;
try {
  if (existsSync(fileURLToPath(SCREENS))) {
    const m = await import(SCREENS.href);
    if (Array.isArray(m.DEVICES) && typeof m.pick === 'function') screens = m;
  }
} catch { screens = null; }

export const CLASSES = ['spherical', 'flat', 'hyperbolic', 'with cusps', 'with funnels'];
export const SURFACE = { cls: '(any)', print: '(3D surface)', chart: '(3D surface)', action: 'surface' };
export const HOT_SHARE = 0.01;
export const TOP_USED = 3;
export const DROP_AFTER = 3;
export const WORST_MIN_FRAMES = 300;
const DAY_MS = 86_400_000;

// coverage's ACTFAM
const FAMILY = {
  play: 'play', 'play-gen': 'play',
  drag: 'drag', turn: 'drag',
  'surface-drag': 'surface', 'surface-turn': 'surface',
  'zoom-pinch': 'pinch',
  wheel: 'wheel', zoom: 'wheel',
  slide: 'slider', visc: 'slider', multiscale: 'slider',
  paint: 'paint',
  unfold: 'unfold', zip: 'unfold', 'book-step': 'unfold', decompose: 'unfold',
  'print-menu': 'switch', catalog: 'switch', tab: 'switch', view: 'switch', centre: 'switch', marks: 'switch',
  'tab-return': 'lifecycle', 'tab-return-reload': 'lifecycle', 'idle-wake': 'lifecycle', 'idle-sleep': 'lifecycle', load: 'lifecycle',
  fullscreen: 'lifecycle', info: 'lifecycle', 'views-note': 'lifecycle', 'dead-click': 'lifecycle',
  ambient: 'ambient',
};
const HAND = new Set(['drag', 'surface', 'pinch', 'wheel', 'slider', 'paint', 'unfold', 'switch']);

/** The episode's action family. */
export function actionOf(ep) {
  const a = String(ep?.act ?? '').trim();
  if (FAMILY[a]) return FAMILY[a];
  if (!a) return (ep?.frames ?? 0) > 0 ? 'ambient' : 'lifecycle';
  return 'switch';
}

// A signature as the page writes it in an address: ∞ -> i, × -> x, • -> . (and the dictation's ∗ -> *).
export function tok(sig) {
  return String(sig ?? '').replace(/∞/g, 'i').replace(/×/g, 'x').replace(/•/g, '.').replace(/∗/g, '*').trim();
}
const untok = (s) => String(s ?? '').replace(/i/g, '∞').replace(/x/g, '×').replace(/\./g, '•');
// Two spellings of one signature compare equal: the telemetry's 23(13) and the address's 2.3.13, ∗ and *, | and _.
const sigKey = (s) => tok(s).replace(/[()._|\s]/g, '');

/** A signature's class, by the page's parser when it loads; else by its orbifold Euler characteristic. */
export function classOf(sig) {
  const s = String(sig ?? '').replace(/∗/g, '*').trim();
  if (!s) return 'unknown';
  if (pageSig) {
    for (const cand of [s, untok(s)]) {
      let p;
      try { p = pageSig.S.parseSignature(cand); } catch { p = null; }
      if (!p || p.error !== undefined) continue;
      let c = null, card = null;
      try { c = pageSig.S.classifySignature(p); } catch { c = null; }
      try { card = pageSig.K?.kindOf?.(p) ?? null; } catch { card = null; }
      const kind = c?.kind;
      if (kind === 'S') return 'spherical';
      if (kind === 'E') return 'flat';
      if (kind === 'H') {
        if (card === 'kind-funnel' || (p.funnels ?? 0) > 0 || (p.halfFunnels ?? 0) > 0) return 'with funnels';
        const inf = (v) => v === Infinity || v === null;
        if (card === 'kind-cusp' || (p.orders ?? []).some(inf) || (p.mirrors ?? []).some((m) => (m ?? []).some(inf))) return 'with cusps';
        return 'hyperbolic';
      }
      return 'unknown';
    }
    return 'unknown';
  }
  return approxClass(s);
}

// Conway's costs: a handle 2, a cone n (n−1)/n (∞: 1), a mirror 1, a corner n (n−1)/2n (∞: ½), a cross-cap 1, a
// funnel 1 (a half funnel ½). χ = 2 − total: > 0 spherical, = 0 flat, < 0 hyperbolic.
export function approxClass(s) {
  const t = untok(s);
  let cost = 0, cusp = false, funnel = false, mirror = false;
  const re = /(o)|(\*)|(×)|(\|\*\|)|(f)|(∞)|(\d+)/g;
  for (const m of t.matchAll(re)) {
    if (m[1]) cost += 2;
    else if (m[2]) { cost += 1; mirror = true; }
    else if (m[3]) cost += 1;
    else if (m[4]) { cost += 0.5; funnel = true; }
    else if (m[5]) { cost += 1; funnel = true; }
    else if (m[6]) { cusp = true; cost += mirror ? 0.5 : 1; }
    else if (m[7]) for (const d of m[7]) { const n = Number(d); if (n >= 2) cost += mirror ? (n - 1) / (2 * n) : (n - 1) / n; }
  }
  const chi = 2 - cost;
  if (Math.abs(chi) < 1e-9) return 'flat';
  if (chi > 0) return 'spherical';
  return funnel ? 'with funnels' : cusp ? 'with cusps' : 'hyperbolic';
}

// ---------------------------------------------------------------------------------------------------------------
// Addresses

const DENY = new Set(['skiplog', 'device', 'sync', 'repro', 'api', 'coi']);
export const HASH_MAX = 2000;
/** An address hash fit for a lab run: no skiplog=, device=, sync=, repro=, api= or coi= (skiplog and device persist in
 *  the browser's storage), no parameter holding another address. Without '#'. At most HASH_MAX characters, cut at a
 *  parameter's end, never inside one. */
export function safeHash(hash) {
  const h = String(hash ?? '').replace(/^#/, '').trim();
  if (!h) return '';
  const kept = h.split('&').filter((kv) => {
    if (!kv) return false;
    const k = kv.split('=')[0].toLowerCase();
    const v = kv.slice(k.length + 1);
    let dv = v;
    try { dv = decodeURIComponent(v); } catch { /* raw */ }
    return /^[a-z0-9_.-]+$/i.test(k) && !DENY.has(k) && !/:\/\/|^javascript:/i.test(dv);
  });
  let out = '';
  for (const kv of kept) {
    const next = out ? `${out}&${kv}` : kv;
    if (next.length > HASH_MAX) break;
    out = next;
  }
  return out;
}

/** An address's parameters in order, [[key, raw value]] (a bare key's value is null); '' and '#' give []. */
export function paramsOf(hash) {
  const h = String(hash ?? '').replace(/^#/, '').trim();
  if (!h) return [];
  return h.split('&').filter(Boolean).map((kv) => {
    const i = kv.indexOf('=');
    return i < 0 ? [kv, null] : [kv.slice(0, i), kv.slice(i + 1)];
  });
}
const joinParams = (ps) => ps.map(([k, v]) => (v === null ? k : `${k}=${v}`)).join('&');

/** A parameter's value, decoded, as the page reads it (URLSearchParams.get: the first one); null when absent. */
export function paramOf(hash, name) {
  const p = paramsOf(hash).find(([k]) => k === name);
  if (!p) return null;
  const v = p[1] ?? '';
  try { return decodeURIComponent(v.replace(/\+/g, ' ')); } catch { return v; }
}

// The pace. The page writes Play's pace into its address as rate= (src/play-path.js pathTokens), leaves it out at its
// own pace of 1, and starts Play from play=1 (src/page-address.js, `go: q.get('play') === '1'`). A rate may be
// negative (the other way along the line). "4x" is |rate| ≥ 4: his 15:15 view ran at rate=5.28 (DESIGN-v3 §0.3).
export const FAST = 4;
/** 4 when |rate| ≥ FAST, else 1 (the pace in a Play cell's key). */
export function paceOf(rate) {
  const r = Math.abs(Number(rate));
  return Number.isFinite(r) && r >= FAST ? FAST : 1;
}
/** The address's rate= as a number (signed); null when it names none (the page's own pace, 1). */
export function rateOf(hash) {
  const v = paramOf(hash, 'rate');
  if (v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n !== 0 ? n : null;
}
/** The address starts Play as it opens (play=1). */
export const isPlaying = (hash) => paramOf(hash, 'play') === '1';
const fmtRate = (r) => String(Math.round(Number(r) * 100) / 100);

/** The address with Play going at `rate`: rate= and play=1 in place of any it had, at its end (rate=1, the page's own
 *  pace, is left out as the page leaves it out). Everything else stays as it was, in order. */
export function withPace(hash, rate = FAST) {
  const kept = paramsOf(safeHash(hash)).filter(([k]) => k !== 'rate' && k !== 'play');
  const r = Number(rate);
  if (Number.isFinite(r) && r !== 0 && r !== 1) kept.push(['rate', fmtRate(r)]);
  kept.push(['play', '1']);
  return safeHash(joinParams(kept));
}

/** The address naming its chart: chart=<chart> added when it names none. The page's default chart has changed (a
 *  frieze opened in its ring until Fri 11 Dec 2026, 11:41, and opens flat since: src/euclid-chart.js), so an old
 *  address that relied on the default would open another chart today. An address that names a chart is not changed. */
export function pinChart(hash, chart) {
  const h = safeHash(hash);
  const c = String(chart ?? '').trim();
  if (!h || !c || c.startsWith('(') || paramOf(h, 'chart') !== null) return h;
  const ps = paramsOf(h);
  const at = ps.findIndex(([k]) => k === 'rate' || k === 'dir' || k === 'play');
  ps.splice(at < 0 ? ps.length : at, 0, ['chart', encodeURIComponent(c)]);
  return safeHash(joinParams(ps));
}

// The page's tab in an address: tab=surface is the 3D surface (with its unfoldings); none, or tab=pattern, the pattern.
const offPatternHash = (hash) => { const t = paramOf(hash, 'tab'); return t !== null && t !== 'pattern'; };
function offPattern(ep) {
  if (offPatternHash(ep?.url ?? '')) return true;
  const mode = String(ep?.mode ?? '');
  if (mode === 'surface' || mode === 'unfold' || mode === 'zip') return true;
  const a = actionOf(ep);
  return a === 'surface' || a === 'unfold';
}

/** The canonical address of a cell, shown by its representative signature. A Play cell writes its pace:
 *  rate=<rate>&play=1, or play=1 alone at the page's own pace of 1 (which the page never writes). */
export function canonicalAddress({ sig, print, chart, action, rate = null, pace = null }) {
  const k = `k=${encodeURIComponent(tok(sig)).replace(/%2A/gi, '*')}`;
  if (action === 'surface') return `${k}&tab=surface`;
  const parts = [k];
  if (print && !print.startsWith('(')) parts.push(`print=${encodeURIComponent(print)}`);
  if (chart && !chart.startsWith('(')) parts.push(`chart=${encodeURIComponent(chart)}`);
  if (action === 'play' || /^play@\d+$/.test(String(action ?? ''))) {
    const r = Number(rate ?? pace ?? 1);
    if (Number.isFinite(r) && r !== 0 && r !== 1) parts.push(`rate=${fmtRate(r)}`);
    parts.push('play=1');
  }
  return parts.join('&');
}

/** A cell's action as its key writes it: play@4 or play@1 for Play (by `rate`, else `pace`), else the action. */
export function actionWord(c) {
  const a = String(c?.action ?? '');
  if (a !== 'play') return a;
  return `play@${paceOf(c?.rate ?? c?.pace ?? 1)}`;
}
export const cellKey = (c) => `${c.cls} · ${c.print} · ${c.chart} · ${actionWord(c)}`;

export function cellOf(ep, { motionOf = actionOf, classify = classOf } = {}) {
  const action = motionOf(ep);
  if (action === 'surface') return { ...SURFACE, key: cellKey(SURFACE) };
  const c = { cls: classify(ep?.sig), print: String(ep?.print || '(none)'), chart: String(ep?.chart || '(none)'), action };
  if (action === 'play') c.rate = rateOf(ep?.url ?? '') ?? 1;
  return { ...c, key: cellKey(c) };
}

// A cell kept by v2 before the pace was in the key ('… · play'): read as play@1 (play@4 when it kept a fast rate).
function rekey(p) {
  if (!p?.cell || !/ · play$/.test(p.cell)) return p;
  const rate = Number.isFinite(Number(p.rate)) && Number(p.rate) !== 0 ? Number(p.rate) : 1;
  return { ...p, cell: p.cell.replace(/ · play$/, ` · play@${paceOf(rate)}`), rate, pace: paceOf(rate) };
}

const skipsOf = (ep) => (Number.isFinite(ep?.counted) ? ep.counted : Number(ep?.skips) || 0);
const per1k = (s, f) => (f > 0 ? Math.round((1000 * s / f) * 100) / 100 : null);
function attended(ep) {
  if (typeof ep?.attended === 'boolean') return ep.attended;
  return HAND.has(actionOf(ep));
}
const NOTE_KINDS = new Set(['jerk', 'visual']);

// The joined IDs describe the whole window. Only episodeId selects the
// gesture. An unavailable or inconsistent selection is not a legacy note.
function selectedEpisode(n, byId, config) {
  const ep = byId.get(String(n.episodeId));
  if (!ep || (n.url && safeHash(n.url) !== safeHash(ep.url))) return null;
  const browser = browserOf(ep);
  if (n.browser && browser && n.browser !== browser) return null;
  const v = n.viewParts;
  if ((v?.sig && sigKey(v.sig) !== sigKey(ep.sig)) || (v?.print && v.print !== ep.print) ||
      (v?.chart && v.chart !== ep.chart) || (n.build && ep.build && n.build !== ep.build)) return null;
  // Only the join can corroborate a privacy-sized Safari session.
  // Use a copy for this one note. Its frames stay out of device totals.
  if (ep.devKey === 'other') {
    const confirmed = n.inferred === true && n.devKey === 'm5' && n.browser === 'Safari' &&
      ep.sess && v?.sig && n.url && n.evidenceEpisodes?.some(id => String(id) === String(ep.id)) &&
      privacySizedSafari(ep, config);
    return confirmed ? { ...ep, devKey: n.devKey } : null;
  }
  return n.devKey && n.devKey !== ep.devKey ? null : ep;
}

/**
 * pickCells({episodes, notes, previous, config, date}) -> [{cell, cls, sig, print, chart, action, canonical, realUrl,
 * devices: {<devKey>: {frames, skips, per1k, share}}, notes, why, cleanNights, …}], most important first. A Play cell
 * also has `rate` (the rate of its most frames) and `pace`.
 *  - episodes: yesterday's slim episodes (lib/telemetry.mjs), attended set by annotateAttended when possible; those
 *    outside `date` (his day) are left out when they carry ts.
 *  - notes: the day's joined notes (lib/notes.mjs Note: category, devKey, view, episodes).
 *  - previous: yesterday's pickCells() list (days/<date-1>/cells.json), carried forward.
 * Optional: motionOf(ep) (lib/baselines.mjs's), classify(sig).
 */
export function pickCells({ episodes = [], notes = [], previous = [], config, date = null, motionOf = actionOf, classify = classOf } = {}) {
  const devKeys = (config?.devices ?? []).map((d) => d.key);
  const known = new Set(devKeys);
  const inDay = (ep) => !date || !config?.day || !Number.isFinite(Number(ep?.ts)) || dayOf(Number(ep.ts), config) === date;
  const day = (Array.isArray(episodes) ? episodes : []).filter((e) => e && inDay(e));
  const eps = day.filter(e => known.has(e.devKey));
  const byId = new Map(day.map((e) => [String(e.id), e]));
  const opts = { motionOf, classify };
  const cells = new Map();
  const devSkips = Object.fromEntries(devKeys.map((k) => [k, 0]));
  const get = (c) => {
    if (!cells.has(c.key)) cells.set(c.key, { ...c, devices: {}, sigs: new Map(), rates: new Map(), notes: [], worst: null, worstBy: {} });
    return cells.get(c.key);
  };

  for (const ep of eps) {
    if (!attended(ep)) continue;
    const c = get(cellOf(ep, opts));
    const s = skipsOf(ep), f = Number(ep.frames) || 0;
    const d = (c.devices[ep.devKey] ??= { frames: 0, skips: 0, episodes: 0 });
    d.frames += f; d.skips += s; d.episodes++;
    devSkips[ep.devKey] += s;
    const sg = c.sigs.get(ep.sig) ?? { skips: 0, frames: 0 };
    sg.skips += s; sg.frames += f;
    c.sigs.set(ep.sig, sg);
    if (c.action === 'play') { const r = rateOf(ep.url ?? '') ?? 1; c.rates.set(r, (c.rates.get(r) ?? 0) + f); }
    if (f >= WORST_MIN_FRAMES && ep.url) {
      const better = (w) => !w || s > w.skips || (s === w.skips && per1k(s, f) > per1k(w.skips, w.frames));
      const row = { devKey: ep.devKey, id: ep.id ?? null, frames: f, skips: s, build: ep.build || null, url: safeHash(ep.url) };
      if (better(c.worst)) c.worst = row;
      if (better(c.worstBy[ep.devKey])) c.worstBy[ep.devKey] = row;
    }
  }

  // Older reports without a selection used the first joined episode, then the view.
  let placed = 0;
  for (const n of Array.isArray(notes) ? notes : []) {
    if (!n || !NOTE_KINDS.has(n.category) || n.caught === 'no-telemetry') continue;
    let c = null, sig = null;
    const ep = n.episodeId != null ? selectedEpisode(n, byId, config)
      : (n.episodes ?? []).map((id) => byId.get(String(id))).find(e => known.has(e?.devKey));
    if (n.episodeId != null && !known.has(ep?.devKey)) continue;
    if (ep) { c = get(cellOf(ep, opts)); sig = ep.sig; }
    else if (n.view) {
      const [vs, print, chart] = String(n.view).split(' · ').map((x) => x.trim());
      const act = n.hints?.act ?? n.act ?? '';
      if (vs) { c = get(cellOf({ sig: vs, print, chart, act, frames: 1, url: n.url ?? '' }, opts)); sig = vs; }
    }
    if (!c) continue;
    if (sig && !c.sigs.has(sig)) c.sigs.set(sig, { skips: 0, frames: 0 });
    placed++;
    const devKey = n.episodeId != null ? ep.devKey : n.devKey ?? null;
    c.notes.push({ id: n.id ?? null, category: n.category, devKey });
    if (known.has(devKey)) c.devices[devKey] ??= { frames: 0, skips: 0, episodes: 0 };
  }

  // Shares, score, the most used per device.
  const topBy = {};
  for (const k of devKeys) {
    topBy[k] = [...cells.values()].filter((c) => (c.devices[k]?.frames ?? 0) > 0)
      .sort((a, b) => b.devices[k].frames - a.devices[k].frames || a.key.localeCompare(b.key)).slice(0, TOP_USED).map((c) => c.key);
  }
  const prev = new Map((Array.isArray(previous) ? previous : []).filter((c) => c?.cell).map(rekey).map((c) => [c.cell, c]));
  const out = [];
  for (const c of cells.values()) {
    let score = 0;
    const hotOn = [];
    for (const [k, d] of Object.entries(c.devices)) {
      d.per1k = per1k(d.skips, d.frames);
      d.share = devSkips[k] > 0 ? Math.round((d.skips / devSkips[k]) * 10000) / 10000 : 0;
      score += d.share;
      if (d.skips >= 1 && d.share >= HOT_SHARE) hotOn.push(k);
    }
    score += placed ? (4 * c.notes.length) / placed : 0;
    const topOn = devKeys.filter((k) => topBy[k].includes(c.key));
    const noted = c.notes.length > 0;
    const p = prev.get(c.key);
    const cleanNights = hotOn.length || noted ? 0 : (p?.cleanNights ?? 0) + 1;
    const fresh = hotOn.length || noted || topOn.length;
    if (!fresh && !(p && cleanNights < DROP_AFTER)) continue;
    out.push(finish(c, { score, hotOn, topOn, cleanNights, p, date, config }));
  }
  // Cells picked before and not seen at all today: carried until their 3rd clean night.
  for (const [key, p] of prev) {
    if (cells.has(key)) continue;
    const cleanNights = (p.cleanNights ?? 0) + 1;
    if (cleanNights >= DROP_AFTER) continue;
    out.push({ ...p, devices: {}, notes: [], score: 0, hot: false, noted: false, topUsedBy: [], carried: true, cleanNights,
      why: `carried from ${p.firstPicked ?? 'before'}: ${cleanNights} clean night${cleanNights === 1 ? '' : 's'}, not seen today` });
  }
  return out.sort((a, b) => b.score - a.score || total(b) - total(a) || a.cell.localeCompare(b.cell));
}

const total = (c) => Object.values(c.devices ?? {}).reduce((s, d) => s + (d.frames ?? 0), 0);

function finish(c, { score, hotOn, topOn, cleanNights, p, date, config }) {
  const label = (k) => (config?.devices ?? []).find((d) => d.key === k)?.short ?? k;
  const sig = [...c.sigs.entries()].sort((a, b) => (b[1].skips + 0.001 * b[1].frames) - (a[1].skips + 0.001 * a[1].frames))[0]?.[0] ?? null;
  const why = [];
  for (const k of hotOn) why.push(`${Math.round(c.devices[k].share * 1000) / 10} % of the ${label(k)}'s attended skips`);
  const nj = c.notes.filter((n) => n.category === 'jerk').length, nv = c.notes.length - nj;
  if (nj) why.push(`${nj} jerk note${nj > 1 ? 's' : ''}`);
  if (nv) why.push(`${nv} visual note${nv > 1 ? 's' : ''}`);
  if (topOn.length) why.push(`most used on the ${topOn.map(label).join(', ')}`);
  if (!why.length) why.push(`carried from ${p?.firstPicked ?? 'before'}: ${cleanNights} clean night${cleanNights === 1 ? '' : 's'}`);
  const repSig = sig ?? p?.sig ?? null;
  const devices = {};
  for (const [k, d] of Object.entries(c.devices)) devices[k] = { frames: d.frames, skips: d.skips, per1k: d.per1k, share: d.share };
  const realUrlBy = {};
  for (const [k, w] of Object.entries(c.worstBy)) realUrlBy[k] = w.url;
  // A Play cell keeps the exact rate of most of its frames (its key holds only the pace).
  const pace = {};
  if (c.action === 'play') {
    const rate = [...c.rates.entries()].sort((a, b) => b[1] - a[1] || Math.abs(b[0]) - Math.abs(a[0]))[0]?.[0] ?? c.rate ?? 1;
    pace.rate = rate;
    pace.pace = paceOf(rate);
  }
  return {
    cell: c.key, cls: c.cls, sig: repSig, print: c.print, chart: c.chart, action: c.action, ...pace,
    canonical: repSig ? canonicalAddress({ sig: repSig, print: c.print, chart: c.chart, action: c.action, rate: pace.rate }) : p?.canonical ?? null,
    realUrl: c.worst?.url ?? p?.realUrl ?? null,
    realUrlBy: Object.keys(realUrlBy).length ? realUrlBy : p?.realUrlBy ?? {},
    worst: c.worst ? { devKey: c.worst.devKey, id: c.worst.id, frames: c.worst.frames, skips: c.worst.skips, build: c.worst.build } : p?.worst ?? null,
    devices,
    notes: c.notes,
    why: why.join('; '),
    score: Math.round(score * 10000) / 10000,
    hot: hotOn.length > 0,
    noted: c.notes.length > 0,
    topUsedBy: topOn,
    cleanNights,
    carried: !hotOn.length && !c.notes.length && !topOn.length,
    firstPicked: p?.firstPicked ?? date ?? null,
    lastHot: hotOn.length || c.notes.length ? date ?? null : p?.lastHot ?? null,
  };
}

/** The cells to hold on one device, most important for it first: its share of the device's skips, its notes there,
 *  then its frames. Each carries realUrl = his worst episode's address on that device when there is one. */
export function cellsForDevice(cells, devKey, n = 6) {
  // A seeded cell (coverage.md's ranked set, run.mjs's cells seed) carries the device's rate and share without frames.
  const mine = (Array.isArray(cells) ? cells : []).filter((c) => c && ((c.devices?.[devKey]?.frames ?? 0) > 0
    || (c.seeded && Number.isFinite(c.devices?.[devKey]?.per1k))
    || (c.topUsedBy ?? []).includes(devKey) || (c.notes ?? []).some((x) => x.devKey === devKey)));
  const weight = (c) => (c.devices?.[devKey]?.share ?? 0) + 4 * (c.notes ?? []).filter((x) => x.devKey === devKey).length / 10;
  return mine.sort((a, b) => weight(b) - weight(a) || (b.devices?.[devKey]?.frames ?? 0) - (a.devices?.[devKey]?.frames ?? 0))
    .slice(0, n).map((c) => ({ ...c, realUrl: c.realUrlBy?.[devKey] ?? c.realUrl ?? null }));
}

// A trace's action, in the cells' families.
function traceAction(t) {
  if (t.tab === 'surface') return 'surface';
  const a = (t.actions ?? [])[0];
  if (!a) return 'ambient';
  if (a.kind === 'pointer') return a.mode === 'draw' ? 'paint' : 'drag';
  if (a.kind === 'play') return 'play';
  if (a.kind === 'slider') return 'slider';
  if (a.kind === 'wheel') return 'wheel';
  return 'ambient';
}

// The traces the mini times when no cell says better: one per class and the most used prints (tools/perf/traces.mjs).
export const DEFAULT_TRACES = ['jets-3333-pan', 'jets-3333-play', 'iif-jets-disc-pan', 'jets-star238-fast', '24oo-jets-uhp', 's225-jets-drag',
  '3333-chain-play', 's532-chain-play', 'pebbles-4star2-scroll', 'rest-idle'];

/**
 * The ~10 traces closest to the ranked cells: for each cell in order, the unused trace that matches it best (print
 * +4, class +3, action +3, chart +2, signature +1; at least print or class and one more), then DEFAULT_TRACES to fill.
 * `traces`: tools/perf/traces.mjs's TRACES and TELEMETRY_TRACES.
 */
export function tracesForCells(cells, traces, n = 10, { classify = classOf } = {}) {
  const list = (Array.isArray(traces) ? traces : []).filter((t) => t && t.id);
  const meta = list.map((t) => ({ t, cls: classify(t.sig), act: traceAction(t), chart: t.chart === 'flat' ? 'plane' : t.chart }));
  const chosen = [];
  for (const c of Array.isArray(cells) ? cells : []) {
    if (chosen.length >= n) break;
    let best = null, bestScore = 0;
    for (const m of meta) {
      if (chosen.includes(m.t.id)) continue;
      const s = (c.action === 'surface' ? (m.act === 'surface' ? 10 : 0) : 0)
        + (m.t.print === c.print ? 4 : 0) + (m.cls === c.cls ? 3 : 0) + (m.act === c.action ? 3 : 0) + (m.chart === c.chart ? 2 : 0)
        + (c.sig && tok(m.t.sig) === tok(c.sig) ? 1 : 0) - (m.t.priority > 1 ? 0.1 : 0);
      if (s > bestScore) { best = m; bestScore = s; }
    }
    if (best && bestScore >= 5) chosen.push(best.t.id);
  }
  const have = new Set(list.map((t) => t.id));
  for (const id of DEFAULT_TRACES) { if (chosen.length >= n) break; if (!chosen.includes(id) && (have.size === 0 || have.has(id))) chosen.push(id); }
  return chosen.slice(0, n);
}

// ---------------------------------------------------------------------------------------------------------------
// His screens

// Which of the table's own profiles stand for each of the dashboard's devices (config.devices[].key). Names only: the
// sizes are the table's (a device in config.json may name its own with "screens": [ids]). The M4 mini is not one of
// the five screens in the table, so its cells name none.
export const SCREEN_IDS = { m5: ['laptop'], ipad: ['ipad-chrome', 'ipad-safari'], pixel10: ['pixel-10'], pixel9: ['pixel-9'] };

const vpOf = (vp) => { const m = /^(\d+)\s*[x×]\s*(\d+)$/.exec(String(vp ?? '').trim()); return m ? [Number(m[1]), Number(m[2])] : null; };

/**
 * The profile of tools/lib/devices.mjs an episode was drawn at: {id, of, name, engine, host, note?}, or null.
 * The device by its key; on the iPad, Safari when the episode's label says Safari (Chrome's says Chrome). In
 * Spacesheep's frame (the episode's `framed`), the profile nearest the episode's own viewport among the frame's
 * profiles of that device and the device's own window (a frame on a tie, and when the episode gave no viewport): the
 * laptop's frame or its wide window by the width; and the iPad's window when the frame filled it, as at 15:15 on Fri
 * 11 Dec 2026 (1376×900 in the frame: the window's 1376×894, not the frame's 1376×836). `note` says what a replay at
 * that size cannot tell, when the device's engine is not Chromium (the table's own header).
 */
export function screenOf(ep, { config = null, table = screens?.DEVICES } = {}) {
  const list = Array.isArray(table) ? table : [];
  const devKey = ep?.devKey ?? null;
  const own = (config?.devices ?? []).find((d) => d.key === devKey)?.screens;
  const ids = Array.isArray(own) && own.length ? own : SCREEN_IDS[devKey] ?? [];
  const bases = ids.map((id) => list.find((d) => d.id === id && d.host !== 'frame')).filter(Boolean);
  if (!bases.length) return null;
  const label = String(ep?.dev ?? '');
  const safari = /\bSafari\b/.test(label) && !/\b(?:Chrome|CriOS|Chromium)\b/.test(label);
  const base = bases.find((d) => /\bSafari\b/.test(d.name ?? '') === safari) ?? bases[0];
  let pick = base;
  if (ep?.framed) {
    const frames = list.filter((d) => d.host === 'frame' && d.of === base.id);
    const vp = vpOf(ep?.vp);
    const dist = (d) => (vp && d.viewport ? Math.abs(d.viewport.width - vp[0]) + Math.abs(d.viewport.height - vp[1]) : Infinity);
    if (vp) pick = [...frames, base].reduce((a, b) => (dist(b) < dist(a) ? b : a));
    else if (frames.length) pick = frames[0];
  }
  const out = { id: pick.id, of: pick.of ?? null, name: pick.name, engine: pick.engine, host: pick.host };
  if (pick.engine && pick.engine !== 'chromium') {
    out.note = `Chromium at the size of ${pick.name}: it says how the page is laid out there, nothing of how ${pick.engine === 'webkit' ? 'WebKit' : pick.engine} draws or times it`;
  }
  return out;
}

// A cell's screen fields from screenOf's answer: the profile's id, and what a replay there cannot tell.
const screenFields = (scr) => ({ screen: scr?.id ?? null, screenNote: scr?.note ?? null });

// ---------------------------------------------------------------------------------------------------------------
// Play at ×4 (DESIGN-v3 §6)

export const USED_DAYS = 7;   // (a): the views he used most in the last 7 days
export const USED_TOP = 3;    // (a): the top 3 overall, plus each device's top one when it is not already in

const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const shortOf = (config, k) => (config?.devices ?? []).find((d) => d.key === k)?.short ?? k;
const hhmmOf = (n, config) => {
  const m = /(\d{2}:\d{2})/.exec(String(n?.pt ?? ''));
  if (m) return m[1];
  return Number.isFinite(n?.ts) && config?.day ? pacific(n.ts, config).slice(11) : '';
};
const viewOf = (c) => [c.sig, c.print, c.chart].filter((x) => x && !String(x).startsWith('(')).join(' · ');

// The episodes marked attended: as given when any carries the mark, else marked here (on copies) by the same rule.
function withAttended(list, config) {
  const eps = (Array.isArray(list) ? list : []).filter((e) => e && typeof e === 'object');
  if (eps.some((e) => typeof e.attended === 'boolean')) return eps;
  return annotateAttended(eps.map((e) => ({ ...e })), config);
}

// The address opens the episode's own view: its signature, and its print and chart where it names them, on the pattern.
function agrees(ep, hash) {
  const k = paramOf(hash, 'k');
  if (!k || sigKey(k) !== sigKey(ep?.sig)) return false;
  const p = paramOf(hash, 'print'), c = paramOf(hash, 'chart');
  if (p !== null && p !== String(ep?.print ?? '')) return false;
  if (c !== null && c !== String(ep?.chart ?? '')) return false;
  return !offPatternHash(hash);
}

/** The notes his named cells come from: a jerk note, or a visual note with the ghosting symptom (DESIGN-v3 §6b, §7). */
export function isNamedNote(n) {
  if (!n) return false;
  if (n.category === 'jerk') return true;
  return n.category === 'visual' && Array.isArray(n.symptoms) && n.symptoms.includes('ghosting');
}

// Only legacy reports need the nearest-address heuristic.
function noteEpisode(n, byId, config) {
  if (n.episodeId != null) {
    const ep = selectedEpisode(n, byId, config);
    return { ep, exact: !!ep && !offPattern(ep) && agrees(ep, safeHash(n.url)) };
  }
  const eps = (Array.isArray(n?.episodes) ? n.episodes : []).map((id) => byId.get(String(id))).filter(Boolean);
  if (!eps.length) return { ep: null, exact: false };
  const url = safeHash(n.url ?? '');
  const near = (a, b) => Math.abs((a.ts ?? 0) - (n.ts ?? 0)) - Math.abs((b.ts ?? 0) - (n.ts ?? 0));
  const same = eps.filter((e) => url && safeHash(e.url ?? '') === url).sort(near);
  if (same.length) return { ep: same[0], exact: true };
  return { ep: [...eps].sort(near)[0], exact: false };
}

/**
 * (b) The views his notes named: [{source: 'named', cell, cls, sig, print, chart, action: 'play', rate, pace, hash,
 * playing, changes, notes: [{id, ts, pt, hhmm, category, symptoms, devKey, episode, build}], devKey, devices, episode,
 * screen, screenNote, vp, why}], newest note first, and `left`: the notes that gave no cell, with the reason.
 * Each comes from a note isNamedNote() takes, mapped to its episode by lib/notes.mjs (the Note's `url` is that
 * episode's stored address). The cell is that address verbatim after safeHash: his rate, p, c, tc, v and zoom stay.
 * Changed only: a view that was not playing gets play=1, at rate=4 (his own rate is kept when it is already 4 or
 * faster); and an address that names no chart gets the episode's (pinChart). Two notes on one address make one cell.
 * `screen` is the id of his device's profile in tools/lib/devices.mjs (screenOf), for a replay at its size on the mini
 * (play4x.mjs --device); `screenNote` what a replay there cannot tell (Chromium at a WebKit device's size), or null.
 */
export function namedCells({ notes = [], episodes = [], config = null, classify = classOf } = {}) {
  const byId = new Map((Array.isArray(episodes) ? episodes : []).filter(Boolean).map((e) => [String(e.id), e]));
  const cells = new Map();
  const left = [];
  for (const n of Array.isArray(notes) ? notes : []) {
    if (!isNamedNote(n)) continue;
    const at = hhmmOf(n, config);
    const raw = safeHash(n.url ?? '');
    if (!raw || n.caught === 'no-telemetry') {
      left.push({ note: n.id ?? null, pt: n.pt ?? null, devKey: n.devKey ?? null, why: n.caught === 'no-telemetry' || !(n.episodes ?? []).length
        ? 'no episode of his devices near it: no address to replay' : 'its episode kept no address' });
      continue;
    }
    if (offPatternHash(raw)) {
      left.push({ note: n.id ?? null, pt: n.pt ?? null, devKey: n.devKey ?? null, why: 'on the 3D surface: Play at ×4 moves the pattern, and the rest of the grid is not built yet' });
      continue;
    }
    const { ep, exact } = noteEpisode(n, byId, config);
    if (n.episodeId != null && !exact) {
      left.push({ note: n.id ?? null, pt: n.pt ?? null, devKey: n.devKey ?? null, why: 'the selected episode is missing or does not match this device and address' });
      continue;
    }
    const selected = n.episodeId != null ? ep : null;
    const vp = selected ?? n.viewParts ?? {};
    // the view the address opens (its k, print and chart), spelt as the episode spells it where the two agree
    const k = paramOf(raw, 'k');
    const sig = k ? untokSig(k, vp.sig) : vp.sig ?? null;
    const print = paramOf(raw, 'print') ?? vp.print ?? null;
    const chart = paramOf(raw, 'chart') ?? vp.chart ?? null;
    const changes = [];
    const dropped = [...new Set(paramsOf(n.url ?? '').map(([key]) => key.toLowerCase()).filter((key) => !paramsOf(raw).some(([kk]) => kk.toLowerCase() === key)))];
    if (dropped.length) changes.push(`${dropped.map((x) => `${x}=`).join(', ')} dropped`);
    let hash = pinChart(raw, chart);
    if (hash !== raw) changes.push(`chart=${chart} added (the address named none)`);
    const playing = isPlaying(raw);
    if (!playing) {
      const r = rateOf(hash);
      const keep = r !== null && paceOf(r) === FAST;
      hash = withPace(hash, keep ? r : FAST);
      changes.push(keep ? `play=1 added (not playing; his rate=${fmtRate(r)} kept)` : 'rate=4&play=1 added (not playing)');
    }
    const rate = rateOf(hash) ?? 1;
    const note = { id: n.id ?? null, ts: n.ts ?? null, pt: n.pt ?? null, hhmm: at, category: n.category, symptoms: [...(n.symptoms ?? [])],
      devKey: selected?.devKey ?? n.devKey ?? null, episode: exact ? ep?.id ?? null : null, build: selected?.build ?? n.build ?? null };
    const have = cells.get(hash);
    if (have) {
      have.notes.push(note);
      if (note.devKey && !have.devices.includes(note.devKey)) have.devices.push(note.devKey);
      continue;
    }
    const c = { cls: classify(sig), print: String(print || '(none)'), chart: String(chart || '(none)'), action: 'play', rate };
    cells.set(hash, {
      source: 'named', cell: cellKey(c), cls: c.cls, sig: sig ?? null, print: c.print, chart: c.chart, action: 'play', rate, pace: paceOf(rate),
      hash, playing, changes, notes: [note], devKey: note.devKey, devices: note.devKey ? [note.devKey] : [],
      episode: note.episode, ...screenFields(screenOf(ep ?? { devKey: n.devKey }, { config })), vp: ep?.vp || null,
    });
  }
  const out = [...cells.values()].map((c) => {
    c.notes.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
    const times = [...new Set(c.notes.map((x) => x.hhmm).filter(Boolean))].reverse();
    const syms = [...new Set(c.notes.flatMap((x) => (x.category === 'jerk' ? ['jerk'] : x.symptoms.includes('ghosting') ? ['ghosting'] : [x.category])))];
    const devs = c.devices.map((k) => `the ${shortOf(config, k)}`).join(' and ');
    c.why = `the ${times.join(' and ') || '?'} note${c.notes.length > 1 ? 's' : ''}${devs ? ` on ${devs}` : ''} (${syms.join(', ')}), at ${c.pace === FAST ? `×${fmtRate(c.rate)}` : `×${fmtRate(c.rate)}, as he had it playing`}`;
    return c;
  });
  out.sort((a, b) => (b.notes[0]?.ts ?? 0) - (a.notes[0]?.ts ?? 0) || a.hash.localeCompare(b.hash));
  return { cells: out, left };
}
// An address's k= in the page's spelling: the episode's own signature when the two agree, else the token read back.
function untokSig(k, fallback) {
  if (fallback && sigKey(fallback) === sigKey(k)) return fallback;
  return /\d\.\d/.test(k) ? k : untok(k);
}

/**
 * (a) The views he used most: [{source: 'used', cell, cls, sig, print, chart, action: 'play', rate: 4, pace: 4, hash,
 * hashBy: {<devKey>: hash}, sigBy, episode, episodeBy, devKey, screen, screenNote, vp, frames, framesBy, episodes, share,
 * rank, top, topOf, address, why}], and `out`: how many episodes were left out, and why. A view is a class, so each device's own
 * longest episode there may be another signature of that class (`sigBy`).
 * From the episodes of the USED_DAYS days to `toMs` (from the local store: run.mjs's window), counting the frames he
 * attended (lib/telemetry.mjs annotateAttended), on GitHub Pages or Spacesheep, on either page, on the pattern, from
 * one of his devices (config.devices: the page is public, and a stranger's session never makes a view his), grouped
 * as class · print · chart. The top USED_TOP overall, then each device's top one when it is not in already.
 * Each is a Play cell at ×4 on that view's longest episode's own address (its v, p, c, tc and zoom), with rate=4&play=1
 * in place of any rate or play it had; `hashBy` the same from each device's own longest episode there. An episode
 * whose address does not open its view (it changed view before it flushed) is not taken; a view with no such episode
 * falls back to its canonical address (`address: 'plain'`).
 */
export function usedCells({ episodes = [], config = null, toMs = null, days = USED_DAYS, top = USED_TOP, classify = classOf } = {}) {
  const keys = (config?.devices ?? []).map((d) => d.key);
  const known = new Set(keys);
  const from = Number.isFinite(toMs) ? toMs - days * DAY_MS : -Infinity;
  const to = Number.isFinite(toMs) ? toMs : Infinity;
  const out = { outside: 0, stranger: 0, unattended: 0, host: 0, page: 0, surface: 0, noView: 0 };
  const groups = new Map();
  let all = 0;
  for (const ep of withAttended(episodes, config)) {
    const ts = Number(ep.ts);
    if (Number.isFinite(toMs) && !(ts >= from && ts < to)) { out.outside++; continue; }
    if (!known.has(ep.devKey)) { out.stranger++; continue; }
    if (ep.attended !== true) { out.unattended++; continue; }
    const host = hostClass(ep);
    if (host !== 'pages' && host !== 'spacesheep') { out.host++; continue; }
    if (!appCounted(ep.app, config) || ep.pageKey === UNKNOWN) { out.page++; continue; }
    if (offPattern(ep)) { out.surface++; continue; }
    const frames = Number(ep.frames) || 0;
    if (!ep.sig || !ep.print || !ep.chart || frames <= 0) { out.noView++; continue; }
    const cls = classify(ep.sig);
    const key = `${cls} · ${ep.print} · ${ep.chart}`;
    let g = groups.get(key);
    if (!g) groups.set(key, g = { key, cls, print: String(ep.print), chart: String(ep.chart), frames: 0, by: {}, episodes: 0, sigs: new Map(), best: null, bestBy: {} });
    g.frames += frames; all += frames; g.episodes++;
    g.by[ep.devKey] = (g.by[ep.devKey] ?? 0) + frames;
    g.sigs.set(ep.sig, (g.sigs.get(ep.sig) ?? 0) + frames);
    const addr = safeHash(ep.url ?? '');
    if (addr && agrees(ep, addr)) {
      const better = (w) => !w || frames > w.frames || (frames === w.frames && ts > w.ts);
      const row = { ep, frames, ts, addr };
      if (better(g.best)) g.best = row;
      if (better(g.bestBy[ep.devKey])) g.bestBy[ep.devKey] = row;
    }
  }
  const ranked = [...groups.values()].sort((a, b) => b.frames - a.frames || a.key.localeCompare(b.key));
  ranked.forEach((g, i) => { g.rank = i + 1; g.topOf = []; });
  const chosen = ranked.slice(0, Math.max(0, top));
  for (const k of keys) {
    const best = ranked.filter((g) => (g.by[k] ?? 0) > 0).sort((a, b) => b.by[k] - a.by[k] || a.rank - b.rank)[0];
    if (!best) continue;
    best.topOf.push(k);
    if (!chosen.includes(best)) chosen.push(best);
  }
  const cells = chosen.map((g) => {
    const sig = [...g.sigs.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0][0];
    const c = { cls: g.cls, print: g.print, chart: g.chart, action: 'play', rate: FAST };
    const made = (row) => withPace(pinChart(row.addr, g.chart), FAST);
    const hashBy = {}, episodeBy = {}, sigBy = {};
    for (const [k, row] of Object.entries(g.bestBy)) { hashBy[k] = made(row); episodeBy[k] = row.ep.id ?? null; sigBy[k] = row.ep.sig; }
    const isTop = g.rank <= top;
    // a device's own top view, not in the top overall: replayed (on the mini) at that device's size, from its address
    const lead = isTop ? g.best : (g.bestBy[g.topOf[0]] ?? g.best);
    const leadSig = lead?.ep.sig ?? sig;
    const words = Object.entries(g.by).sort((a, b) => b[1] - a[1]).map(([k, f]) => `${shortOf(config, k)} ${fmt(f)}`).join(', ');
    const whyTop = isTop ? `the ${['', 'most', '2nd most', '3rd most'][g.rank] ?? `${g.rank}th most`} used view of the ${days} days` : null;
    const whyDev = g.topOf.length ? `the ${g.topOf.map((k) => shortOf(config, k)).join(', ')}'s most used` : null;
    return {
      source: 'used', cell: cellKey(c), cls: g.cls, sig: leadSig, print: g.print, chart: g.chart, action: 'play', rate: FAST, pace: FAST,
      hash: lead ? made(lead) : canonicalAddress({ sig: leadSig, print: g.print, chart: g.chart, action: 'play', rate: FAST }),
      hashBy, sigBy, episode: lead?.ep.id ?? null, episodeBy, devKey: lead?.ep.devKey ?? g.topOf[0] ?? null,
      ...screenFields(lead ? screenOf(lead.ep, { config }) : null), vp: lead?.ep.vp || null,
      frames: g.frames, framesBy: { ...g.by }, episodes: g.episodes, share: all > 0 ? Math.round((g.frames / all) * 10000) / 10000 : 0,
      rank: g.rank, top: isTop, topOf: [...g.topOf], address: lead ? 'his' : 'plain',
      why: `${[whyTop, whyDev].filter(Boolean).join('; ')}: ${fmt(g.frames)} frames while you used it (${words})`,
    };
  });
  return { cells, out, frames: all, views: ranked.length };
}

/**
 * The Play at ×4 cells of a day: {date, window: {fromMs, toMs, days}, rules, named, used, left, usedOut}.
 *  - episodes: slim episodes from the store (run.mjs's window), at least the USED_DAYS days to `toMs`, with each
 *    episode's `pageKey` when the run placed them (lib/pages.mjs); `notes`: the day's joined notes (lib/notes.mjs).
 *  - toMs: the end of the window (default: the end of his day `date`).
 * run.mjs writes it into the day's cells.json as `play`, beside v2's `cells`; playCellsFor gives each target its part.
 */
export function playCells({ episodes = [], notes = [], config = null, date = null, toMs = null, days = USED_DAYS, top = USED_TOP } = {}) {
  const to = Number.isFinite(toMs) ? toMs : (date && config?.day ? dayBounds(date, config).toMs : null);
  const named = namedCells({ notes, episodes, config });
  const used = usedCells({ episodes, config, toMs: to, days, top });
  return {
    date: date ?? null,
    window: { fromMs: Number.isFinite(to) ? to - days * DAY_MS : null, toMs: Number.isFinite(to) ? to : null, days },
    rules: { fast: FAST, top, days },
    named: named.cells,
    used: used.cells,
    left: named.left,
    usedOut: used.out,
    usedFrames: used.frames,
    usedViews: used.views,
  };
}

// What each lab target takes (DESIGN-v3 §6, "What each device runs"): the M5 at most 6 (config.lab.m5.cells), named
// first (every device's), then (a); a phone at most 3, first the cells named on it, then (a) for it; the mini every (a)
// and (b) cell (then play4x's rotation). The iPad takes none: there is no iPad lab (§4).
export const PLAY_TAKES = {
  m5: { named: 'all', used: 'all', n: 6 },
  pixel9: { named: 'own', used: 'own', n: 3 },
  pixel10: { named: 'own', used: 'own', n: 3 },
  mini: { named: 'all', used: 'all', n: Infinity, order: 'rank', screens: true },
};

/**
 * The Play cells a target runs, in order: [{id, source, cell, view, cls, sig, print, chart, rate, pace, hash, from,
 * screen, screenNote, notes, why}]. `play`: playCells()'s answer. `n` overrides the count (the first attended run's smoke size).
 * A phone runs its own address of a used view (hashBy) when it has one. On the M5 and the phones a used cell whose key
 * a named cell already holds is left out (the same class, print, chart and pace); the mini runs every distinct address.
 * `screen` (the mini only) is the id of the profile of tools/lib/devices.mjs to replay at, the device the address came
 * from (lib/lab/mini.mjs profileOf reads it as play4x.mjs's --device), and `screenNote` what that replay cannot tell.
 */
export function playCellsFor(play, target, { n = null, config = null } = {}) {
  const rule = PLAY_TAKES[target];
  if (!rule || !play) return [];
  const cap = Number.isFinite(n) && n >= 0 ? n : Number(config?.lab?.[target]?.cells) || rule.n;
  const named = (Array.isArray(play.named) ? play.named : []).filter((c) => c?.hash
    && (rule.named === 'all' || (c.devices ?? [c.devKey]).includes(target)));
  // his notes on this device first, then those at ×4 or faster, then the newest
  const mineFirst = (c) => ((c.devices ?? [c.devKey]).includes(target) ? 0 : 1);
  named.sort((a, b) => mineFirst(a) - mineFirst(b) || (b.pace ?? 1) - (a.pace ?? 1) || (b.notes?.[0]?.ts ?? 0) - (a.notes?.[0]?.ts ?? 0));
  const used = (Array.isArray(play.used) ? play.used : []).filter((c) => c?.hash
    && (rule.used === 'all' || (c.framesBy?.[target] ?? 0) > 0));
  used.sort(rule.order === 'rank' ? (a, b) => (a.rank ?? 0) - (b.rank ?? 0)
    : (a, b) => (b.framesBy?.[target] ?? 0) - (a.framesBy?.[target] ?? 0) || (a.rank ?? 0) - (b.rank ?? 0));
  const out = [], keys = new Set(), hashes = new Set();
  const push = (c, hash) => {
    if (out.length >= cap || hashes.has(hash)) return;
    if (rule.order !== 'rank' && c.source === 'used' && keys.has(c.cell)) return;
    keys.add(c.cell); hashes.add(hash);
    const id = `${c.source === 'named' ? 'n' : 'u'}${out.filter((x) => x.source === c.source).length + 1}`;
    // the target's own address of a used view opens its own signature of the class
    const own = c.source === 'used' && c.hashBy?.[target] !== undefined && hash === c.hashBy[target];
    const sig = own ? c.sigBy?.[target] ?? c.sig : c.sig;
    out.push({
      id, source: c.source, cell: c.cell, view: viewOf({ ...c, sig }), cls: c.cls, sig, print: c.print, chart: c.chart,
      rate: rateOf(hash) ?? 1, pace: paceOf(rateOf(hash) ?? 1), hash,
      from: own ? target : c.devKey ?? null,
      screen: rule.screens ? c.screen ?? null : null, screenNote: rule.screens ? c.screenNote ?? null : null,
      notes: (c.notes ?? []).map((x) => ({ id: x.id, hhmm: x.hhmm, devKey: x.devKey })), why: c.why ?? null,
    });
  };
  for (const c of named) push(c, c.hash);
  for (const c of used) push(c, rule.order !== 'rank' ? (c.hashBy?.[target] ?? c.hash) : c.hash);
  return out;
}

/** The day's Play cells: `play` as given, else the `play` of days/<date>/cells.json, of the day before, or of the
 *  standing <data root>/cells.json; null when none has one. */
export function playOf({ play = null, config = null, date = null } = {}) {
  if (play && typeof play === 'object' && (Array.isArray(play.named) || Array.isArray(play.used))) return play;
  const root = config?.dataDir || (config?.data ? expandHome(config.data) : '');
  if (!root) return null;
  const read = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
  for (const d of [date, date ? addDays(date, -1) : null]) {
    if (!d) continue;
    const j = read(join(root, 'days', d, 'cells.json'));
    if (j?.play && (Array.isArray(j.play.named) || Array.isArray(j.play.used))) return j.play;
  }
  const j = read(join(root, 'cells.json'));
  return j?.play && (!date || !j.date || j.date <= date) ? j.play : null;
}

// ---------------------------------------------------------------------------------------------------------------
// The rotation's input (DESIGN-v3 §6c), from the page's own lists, never from a list of this file's

// Each kind's charts, as the page's own modules export them. The prints are not here: the page does not export its
// list of prints (DESIGN_PRINCIPLES.md, principle 1, "Not built"), so lab/play4x.mjs reads orbiflow.state().prints from
// the running page.
export const CHART_SOURCES = Object.freeze([
  { kind: 'H', file: 'src/chart.js', name: 'CHARTS' },
  { kind: 'S', file: 'src/sphere-chart.js', name: 'SPHERE_CHARTS' },
  { kind: 'wallpaper', file: 'src/euclid-chart.js', name: 'EUCLID_WALLPAPER_CHARTS' },
  { kind: 'frieze', file: 'src/euclid-chart.js', name: 'EUCLID_FRIEZE_CHARTS' },
  { kind: 'rosette', file: 'src/euclid-chart.js', name: 'EUCLID_ROSETTE_CHARTS' },
]);
export const CATALOGUE = 'data/famous-orbifolds.json';

/** A catalogue entry's kind in the charts' kinds: H_compact, H_cusped, H_funnel → 'H'; S; E_wallpaper → 'wallpaper';
 *  E_frieze → 'frieze'; E_rosette → 'rosette'; anything else (the bad orbifolds) → null, as it has no chart. */
export function kindOfEntry(e) {
  const k = String(e?.kind ?? '');
  if (k === 'S') return 'S';
  if (k === 'E_wallpaper') return 'wallpaper';
  if (k === 'E_frieze') return 'frieze';
  if (k === 'E_rosette') return 'rosette';
  return /^H(?:_|$)/.test(k) ? 'H' : null;
}

function rootUrl(root) {
  if (root instanceof URL) return root.href.endsWith('/') ? root : new URL(`${root.href}/`);
  const s = String(root ?? '');
  if (/^file:/i.test(s)) return new URL(s.endsWith('/') ? s : `${s}/`);
  return pathToFileURL(s.endsWith('/') ? s : `${s}/`);
}
const firstLine = (e) => String(e?.message ?? e).split('\n')[0].slice(0, 200);

/**
 * {charts: {<kind>: [chart]}, surfaces: {<kind>: [{id, sig, ascii, kind, name}]}, kinds: [{kind, charts, surfaces}],
 * chartCount, without: {<catalogue kind or chart kind>: why}, sources, errors}, read from the repository at `root`
 * (default: the one this file is in): the charts from the page's modules (CHART_SOURCES), the surfaces from the
 * catalogue (data/famous-orbifolds.json, in its order). `kinds` holds the kinds that have both, which the rotation
 * covers: today H, S, wallpaper and frieze, 11 charts (the rosettes have charts and no entry in the catalogue; the bad
 * orbifolds an entry and no chart). A list that cannot be read is named in `errors` and left out, so the planner fails
 * the cases it cannot take rather than guess them (principle 1, DESIGN_PRINCIPLES.md).
 */
export async function rotationInput({ root = REPO_ROOT, importImpl = (href) => import(href), readImpl = (p) => readFileSync(p, 'utf8') } = {}) {
  const base = rootUrl(root);
  const charts = {}, errors = [], mods = new Map();
  for (const s of CHART_SOURCES) {
    try {
      if (!mods.has(s.file)) mods.set(s.file, importImpl(new URL(s.file, base).href));
      const v = (await mods.get(s.file))?.[s.name];
      if (!Array.isArray(v) || !v.length || v.some((x) => typeof x !== 'string' || !x)) throw new Error(`${s.name} is not a list of chart names`);
      charts[s.kind] = [...new Set(v)];
    } catch (e) {
      errors.push(`${s.file} ${s.name}: ${firstLine(e)}`);
    }
  }
  const surfaces = {}, without = {}, chartless = {};
  try {
    const j = JSON.parse(readImpl(fileURLToPath(new URL(CATALOGUE, base))));
    if (!Array.isArray(j?.entries)) throw new Error('it has no list of entries');
    for (const e of j.entries) {
      const kind = kindOfEntry(e);
      if (!kind) { const k = String(e?.kind ?? '?'); chartless[k] = (chartless[k] ?? 0) + 1; continue; }
      (surfaces[kind] ??= []).push({ id: e.id ?? null, sig: e.sig ?? null, ascii: e.ascii ?? tok(e.sig), kind: e.kind, name: e.name ?? null });
    }
  } catch (e) {
    errors.push(`${CATALOGUE}: ${firstLine(e)}`);
  }
  for (const [k, n] of Object.entries(chartless)) without[k] = `${n} in the catalogue, and no chart`;
  for (const k of Object.keys(charts)) if (!surfaces[k]?.length) without[k] = 'charts, and no entry in the catalogue';
  const kinds = Object.keys(charts).filter((k) => surfaces[k]?.length).map((k) => ({ kind: k, charts: charts[k], surfaces: surfaces[k] }));
  return {
    charts, surfaces, kinds, chartCount: kinds.reduce((s, k) => s + k.charts.length, 0), without,
    sources: { charts: CHART_SOURCES.map((s) => `${s.file} ${s.name}`), surfaces: CATALOGUE }, errors,
  };
}

/** A night's number (days since 1970-01-01) from its key 'YYYY-MM-DD' (or the number itself); null otherwise. */
export function nightNumber(night) {
  if (Number.isInteger(night)) return night;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(night ?? ''));
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS) : null;
}

/** The night's surface of each kind: one catalogue entry per kind, rotated by night (entry number night mod count), so
 *  over as many nights as a kind has entries each comes once. `surfaces`: rotationInput()'s answer or its `surfaces`. */
export function surfacesForNight(surfaces, night) {
  const map = surfaces?.surfaces && typeof surfaces.surfaces === 'object' ? surfaces.surfaces : surfaces;
  const n = nightNumber(night);
  const out = {};
  if (n === null || !map || typeof map !== 'object') return out;
  for (const [kind, list] of Object.entries(map)) {
    if (Array.isArray(list) && list.length) out[kind] = list[((n % list.length) + list.length) % list.length];
  }
  return out;
}
