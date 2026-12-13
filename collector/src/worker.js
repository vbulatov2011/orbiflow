// worker.js — Cloudflare Worker + D1 backend for Fenchel-Nielsen operations & skip telemetry.

import { countRows, readD1Snapshot, writeD1Snapshot } from './kept-count.js';
import { MEM_CACHE_LIMITS, createMemCache } from './mem-cache.js';
import {
  COMPACT_EPISODE_SELECT,
  EPISODE_TS_AHEAD_MAX_MS,
  EXPORT_MAX_LIMIT,
  MAX_BODY_BYTES,
  buildAgentMarkdown,
  buildAgentReport,
  buildExportMarkdown,
  buildReproSteps,
  buildSummary,
  clampInt,
  episodesToCsv,
  formatApproxLocation,
  formatEpisodeMarkdown,
  ipToApproxPrefix,
  isPrivateIp,
  lookupApproxLocation,
  normalizeIngestPayload,
  parseQueryFilters,
  parseSwipeFilters,
  rowToEpisode,
  rowToSwipe,
  sanitizeStr,
  withDiagnosticsCount,
  withThinnedBefore,
} from './stats.js';
import {
  queryAgentTopEpisodesFromDb,
  queryLegacyByViewFromDb,
  querySummaryFromDb,
  querySwipesFromDb,
  readDevicesByIds,
  withEpisodeDeviceMatch,
  withSwipeDeviceMatch,
  withoutAutomated,
} from './sql-queries.js';
import {
  CF_FREE_LIMITS,
  STORAGE_STAGES,
  planLimits,
  projectMonthTotal,
  resolvePlan,
  storageStage,
  utcMonthInfo,
} from './plan.js';
import {
  CORS_EXPOSE_HEADERS,
  INGEST_CAPS,
  INGEST_ORIGIN_RULES,
  OWNER_PAUSE_PASS_PER_HOUR,
  RATE_LIMITS,
  RETRY_AFTER_SEC,
  SAMPLE_RULES,
  THIN_RULES,
  addressKey,
  checkDeviceCount,
  classifyD1Error,
  createIngestLimiter,
  createShedCounters,
  decideSample,
  isAllowedIngestOrigin,
  isUnattendedEpisode,
} from './ingest-guard.js';
import {
  HEAVY_MIN_AGE_MS,
  READ_BUDGET,
  asksFresh,
  canonicalHeavyQuery,
  canonicalSearch,
  createReadBudget,
  createSingleFlight,
  heavyReadSpec,
  waitForAnswer,
} from './read-guard.js';

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Telemetry-Key',
  // Without this a page cannot read Retry-After or X-Telemetry-Sample (CORS hides every other header), which is
  // why the page never followed either until Sat 12 Dec 2026.
  'Access-Control-Expose-Headers': CORS_EXPOSE_HEADERS,
  'Access-Control-Max-Age': '86400',
};

export const OWNER_DEVICE_IDS = Object.freeze([
  'dev_ff916c28cd724398',
  'dev_7c9b44cc6ffa46e5',
  'dev_a3c42aea241b4650',
  'dev_9a4067f647c343ed',
  'dev_917677e46a194b1f',
  'dev_4979a2998dd14bc6',
  'dev_237a763591744822',
  'dev_15a5141c7c6a4848',
  'dev_1918daf1024f403c',
  'dev_7b892b797c7b4252',
  'dev_b798d284fb4a43ce',
  'dev_9552f207cb6c4875',
]);
const OWNER_DEVICE_ID_SET = new Set(OWNER_DEVICE_IDS);
const OWNER_IP_LOOKBACK_MS = 30 * 86400_000;
const DASHBOARD_AUTH_COOKIE = 'fn_dash_auth';
const DASHBOARD_COOKIE_TTL_SEC = 365 * 86400;
// SHA-256 hex digest of the dashboard gate password (overrideable via env.DASHBOARD_PASS_SHA256).
const DEFAULT_DASHBOARD_PASS_SHA256 = '603afba73d6ba02dcae9891d97316f0eafc133b14bf54b87f14a77e5a71286b6';

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  const len = Math.max(sa.length, sb.length);
  let diff = sa.length ^ sb.length;
  for (let i = 0; i < len; i++) {
    diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function parseCookies(cookieHeader) {
  const out = new Map();
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out.set(k, v);
  }
  return out;
}

function resolveExpectedPassHash(env) {
  const custom = sanitizeStr(env?.DASHBOARD_PASS_SHA256 || '', 128).toLowerCase();
  return /^[0-9a-f]{64}$/.test(custom) ? custom : DEFAULT_DASHBOARD_PASS_SHA256;
}

async function createAuthToken(expectedPassHash, nowTs) {
  const expMs = Math.round(nowTs) + DASHBOARD_COOKIE_TTL_SEC * 1000;
  const sig = await sha256Hex(`fn-dash-cookie-v1:${expectedPassHash}:${expMs}`);
  return `${expMs}.${sig}`;
}

async function verifyAuthToken(token, expectedPassHash, nowTs) {
  if (!token || typeof token !== 'string') return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const expStr = token.slice(0, dot);
  const sigHex = token.slice(dot + 1).toLowerCase();
  if (!/^\d{10,16}$/.test(expStr) || !/^[0-9a-f]{64}$/.test(sigHex)) return false;
  if (Number(expStr) <= nowTs) return false;
  const expectedSig = await sha256Hex(`fn-dash-cookie-v1:${expectedPassHash}:${expStr}`);
  return constantTimeEqual(sigHex, expectedSig);
}

function makeAuthCookieHeader(token, isHttps) {
  return `${DASHBOARD_AUTH_COOKIE}=${token}; Path=/; Max-Age=${DASHBOARD_COOKIE_TTL_SEC}; HttpOnly; SameSite=Lax${isHttps ? '; Secure' : ''}`;
}

/**
 * Deleting records and renaming a device take a key (Sat 12 Dec 2026; the Orbiflow Hub's first open item). This
 * address stands in the source of a public page, and until then anyone who read it could erase the record his notes
 * are checked against. The key is its own: neither the dashboard's password nor its cookie opens these calls. The
 * Worker holds the key's SHA-256 alone, the Cloudflare secret WRITE_KEY_SHA256 (scripts/new-secret.sh write-key
 * makes the key and sets it); without that secret nothing can be deleted or renamed. Returns the refusal, or null
 * where the key is the right one.
 */
async function refuseWrite(request, env) {
  const want = sanitizeStr(env?.WRITE_KEY_SHA256 || '', 128).toLowerCase();
  const bearer = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') || '');
  const key = (request.headers.get('x-telemetry-key') || (bearer ? bearer[1] : '')).trim().slice(0, 256);
  const refuse = (error) => jsonResponse({ ok: false, needsKey: true, error }, 401, { 'Cache-Control': 'no-store' });
  if (!/^[0-9a-f]{64}$/.test(want)) return refuse('locked: no key has been set (scripts/new-secret.sh write-key)');
  if (!key) return refuse('a key is needed to delete records or rename a device');
  return constantTimeEqual(await sha256Hex(key), want) ? null : refuse('that is not the key');
}

/**
 * Whether a read carries the write key (the same check as refuseWrite, answering yes or no): with it, `_fresh` on a
 * heavy read makes a new answer, as it did for everyone until Sat 12 Dec 2026, and nothing it reads is counted against
 * the read budget (read-guard.js). Without it a read made afresh is paid for from that budget.
 */
async function carriesWriteKey(request, env) {
  const bearer = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') || '');
  const key = (request.headers.get('x-telemetry-key') || (bearer ? bearer[1] : '')).trim().slice(0, 256);
  if (!key) return false;
  return (await refuseWrite(request, env)) === null;
}

function isDashboardPath(pathname) {
  return pathname === '/' || pathname === '/index.html' || pathname === '/index';
}

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

function renderLoginGateHtml(errorMsg = '') {
  const errBlock = errorMsg
    ? `<div class="gate-err" role="alert">${escHtml(errorMsg)}</div>`
    : '<div class="gate-err" id="gate-err" role="alert" hidden></div>';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Telemetry Access</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 20px; background: #070c0f; color: #e7f1f3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
    }
    .gate-card {
      width: min(380px, 100%); background: #0d1519; border: 1px solid #1e313a;
      border-radius: 14px; padding: 24px 22px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5);
    }
    h1 { margin: 0 0 6px; font-size: 18px; font-weight: 700; letter-spacing: -0.01em; }
    p { margin: 0 0 18px; font-size: 13px; color: #8da6b0; line-height: 1.45; }
    label { display: block; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #8da6b0; margin-bottom: 6px; }
    input[type="password"] {
      width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #2b4552;
      background: #070c0f; color: #e7f1f3; font-size: 15px; outline: none;
    }
    input[type="password"]:focus { border-color: #2dd4bf; }
    button {
      margin-top: 14px; width: 100%; padding: 10px 14px; border-radius: 8px; border: none;
      background: #2dd4bf; color: #04221f; font-size: 14px; font-weight: 700; cursor: pointer;
    }
    button:hover { filter: brightness(1.06); }
    button:disabled { opacity: 0.6; cursor: wait; }
    .gate-err {
      margin-top: 12px; padding: 8px 10px; border-radius: 8px; font-size: 12.5px;
      background: rgba(244, 63, 94, 0.15); border: 1px solid rgba(251, 113, 133, 0.38); color: #fb7185;
    }
    .gate-err[hidden] { display: none; }
  </style>
</head>
<body>
  <main class="gate-card">
    <h1>Telemetry Dashboard</h1>
    <p>Unrecognized device. Enter the dashboard password to unlock this browser.</p>
    <form id="gate-form" method="POST" action="/api/auth">
      <label for="gate-password">Password</label>
      <input id="gate-password" name="password" type="password" autocomplete="current-password" required autofocus>
      <button id="gate-submit" type="submit">Unlock Dashboard</button>
      ${errBlock}
    </form>
  </main>
  <script>
  (() => {
    const form = document.getElementById('gate-form');
    const inp = document.getElementById('gate-password');
    const btn = document.getElementById('gate-submit');
    const err = document.querySelector('.gate-err');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (err) { err.hidden = true; err.textContent = ''; }
      btn.disabled = true;
      try {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ password: inp ? inp.value : '' }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          location.reload();
          return;
        }
        if (err) {
          err.textContent = data.error || 'Incorrect password.';
          err.hidden = false;
        }
        if (inp) { inp.select(); inp.focus(); }
      } catch {
        form.submit();
      } finally {
        btn.disabled = false;
      }
    });
  })();
  </script>
</body>
</html>`;
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function textResponse(body, status = 200, contentType = 'text/plain; charset=utf-8', extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': contentType,
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

// last_seen is the newest episode's ts, the page's own clock (capped at the collector's time plus
// EPISODE_TS_AHEAD_MAX_MS since Sat 12 Dec 2026). A stored one further ahead than that (the last bound value) came in
// before the cap and would stand for good under MAX, so the new one replaces it.
const UPSERT_DEVICE_SQL = `
  INSERT INTO devices (
    device_id, alias, auto_name, device_class, os, browser, gpu, vp, dpr,
    first_seen, last_seen, episode_count, total_skips, total_pops, last_ip
  ) VALUES (?, NULL, ?, COALESCE(NULLIF(?, ''), 'desktop'), ?, ?, ?, ?, CASE WHEN ? > 0 THEN ? ELSE 1 END, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(device_id) DO UPDATE SET
    auto_name = CASE WHEN excluded.auto_name != '' THEN excluded.auto_name ELSE devices.auto_name END,
    device_class = CASE WHEN ? != '' THEN ? ELSE devices.device_class END,
    os = CASE WHEN excluded.os != '' AND excluded.os != 'Unknown' THEN excluded.os ELSE devices.os END,
    browser = CASE WHEN excluded.browser != '' AND excluded.browser != 'Unknown' THEN excluded.browser ELSE devices.browser END,
    gpu = CASE WHEN excluded.gpu != '' THEN excluded.gpu ELSE devices.gpu END,
    vp = CASE WHEN excluded.vp != '' THEN excluded.vp ELSE devices.vp END,
    dpr = CASE WHEN ? > 0 THEN ? ELSE devices.dpr END,
    first_seen = MIN(COALESCE(devices.first_seen, excluded.first_seen), excluded.first_seen),
    last_seen = CASE WHEN COALESCE(devices.last_seen, 0) > ? THEN excluded.last_seen
                     ELSE MAX(COALESCE(devices.last_seen, excluded.last_seen), excluded.last_seen) END,
    episode_count = COALESCE(devices.episode_count, 0) + excluded.episode_count,
    total_skips = COALESCE(devices.total_skips, 0) + excluded.total_skips,
    total_pops = COALESCE(devices.total_pops, 0) + COALESCE(excluded.total_pops, 0),
    last_ip = CASE WHEN excluded.last_ip != '' THEN excluded.last_ip ELSE devices.last_ip END
`;

const INSERT_EPISODE_SQL = `
  INSERT INTO episodes (
    ts, received_at, episode_start_ts, duration_ms, session_id, device_id, device_name,
    host, origin, app, build_id, mark_face, pacer_div, draw_hz,
    reason, sig, kind, print, chart, mode, jets_look,
    zoom, tier, tier_min, tier_max, tier_changes,
    toy, decomposing, playing, start_url_hash, url_hash,
    frames, skips, total_skips, pops, total_pops, pop_readbacks, max_pop_score,
    fid_grade, fid_worst_grade, fid_ppt, fid_worst_ppt,
    dye_res, sim_res, drs_scale, child_active, gpu_ready, fid_source, canvas_px, display_filter, bloom_levels,
    by_method, fps, hz, slow_frames,
    handover_usual_ms, handover_max_ms, frame_work_usual_ms, frame_work_max_ms,
    interval_p50_ms, interval_p95_ms, interval_p99_ms, interval_worst_ms,
    shown_latency_ms, max_shown_late_ms, primary_action,
    actions_json, causes_json, slow_notes_json, top_stages_json,
    skip_events_json, pop_events_json, near_miss_pops_json, tier_events_json,
    fidelity_json, diagnostics_json, trace_json, device_json,
    ghost_max, ghost_grade, ghost_step_px, ghost_copies, mprt_blur_px, scroll_vel_px, shutter_covered_pct,
    img_sharpness, center_sharpness, edge_sharpness, center_blur_ratio, luma_mean, luma_std, flat_frac, white_frac, black_frac, seam_score, blank_frames,
    view_switch_ms, anomaly_count, anomalies_json
  ) VALUES (
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?
  )
`;

function buildDeviceMap(deviceRows) {
  const map = new Map();
  for (const d of deviceRows || []) {
    map.set(d.device_id, d);
  }
  return map;
}

const INSERT_SWIPE_SQL = `
INSERT INTO swipes (
  episode_id, ts, device_id, sig, kind, print, chart, mode,
  op, target, t_rel_ms, dt_ms, coast_ms,
  x0, y0, x1, y1, dist, path_len, straightness, angle_deg, dir,
  flick, ptr, fingers, v_mean, v_release, v_peak_px, step_max_px,
  frames, skips, pops, tier_changes, ghost_max, first_frame_ms, handed_max_ms,
  surrogate, backfilled
) VALUES (
  ?, ?, ?, ?, ?, ?, ?, ?,
  ?, ?, ?, ?, ?,
  ?, ?, ?, ?, ?, ?, ?, ?, ?,
  ?, ?, ?, ?, ?, ?, ?,
  ?, ?, ?, ?, ?, ?, ?,
  ?, ?
)`;

// (the plan's figures, and the Free plan's for reference, are in plan.js)

const UPSERT_DAILY_USAGE_SQL = `
  INSERT INTO daily_usage (day_utc, worker_reqs, d1_queries, rows_read, rows_written, db_size_bytes, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(day_utc) DO UPDATE SET
    worker_reqs = daily_usage.worker_reqs + excluded.worker_reqs,
    d1_queries = daily_usage.d1_queries + excluded.d1_queries,
    rows_read = daily_usage.rows_read + excluded.rows_read,
    rows_written = daily_usage.rows_written + excluded.rows_written,
    db_size_bytes = CASE WHEN excluded.db_size_bytes > 0 THEN excluded.db_size_bytes ELSE daily_usage.db_size_bytes END,
    updated_at = MAX(daily_usage.updated_at, excluded.updated_at)
`;

const UPSERT_IP_GEO_SQL = `
  INSERT INTO ip_geo (ip_prefix, location, city, region, country, updated_at)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(ip_prefix) DO UPDATE SET
    location = CASE WHEN excluded.location != '' THEN excluded.location ELSE ip_geo.location END,
    city = CASE WHEN excluded.city != '' THEN excluded.city ELSE ip_geo.city END,
    region = CASE WHEN excluded.region != '' THEN excluded.region ELSE ip_geo.region END,
    country = CASE WHEN excluded.country != '' THEN excluded.country ELSE ip_geo.country END,
    updated_at = MAX(ip_geo.updated_at, excluded.updated_at)
`;

const RAW_STMT = Symbol('rawStmt');

function utcDayInfo(ts) {
  const d = new Date(Number.isFinite(ts) ? ts : Date.now());
  const dayUtc = d.toISOString().slice(0, 10);
  const nextDayMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return { dayUtc, resetsAtUtc: new Date(nextDayMs).toISOString() };
}

function pct2(numVal, lim) {
  if (!lim || !Number.isFinite(numVal) || numVal <= 0) return 0;
  return Math.round((numVal * 10000) / lim) / 100;
}

function extractClientIp(request) {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return sanitizeStr(cfIp, 64);
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return sanitizeStr(xff.split(',')[0], 64);
  const xri = request.headers.get('x-real-ip');
  if (xri) return sanitizeStr(xri, 64);
  return '';
}

function extractClientGeo(request) {
  const cf = request && typeof request === 'object' && request.cf && typeof request.cf === 'object' ? request.cf : {};
  const city = sanitizeStr(cf.city || request.headers.get('cf-ipcity') || '', 48);
  const regionCode = sanitizeStr(cf.regionCode || request.headers.get('cf-region-code') || '', 12);
  const region = sanitizeStr(cf.region || request.headers.get('cf-region') || '', 48);
  const country = sanitizeStr(cf.country || request.headers.get('cf-ipcountry') || '', 8).toUpperCase();
  const location = formatApproxLocation({ city, region, regionCode, country });
  return {
    location,
    city,
    region: regionCode || region,
    country,
  };
}

function isDocOrTestIp(ip) {
  const s = String(ip || '').trim().toLowerCase();
  return (
    s.startsWith('192.0.2.') ||
    s.startsWith('198.51.100.') ||
    s.startsWith('203.0.113.') ||
    s.startsWith('2001:db8:') ||
    s.startsWith('2001:0db8:')
  );
}

async function defaultGeoLookup(ip) {
  if (!ip || isPrivateIp(ip) || isDocOrTestIp(ip) || typeof fetch !== 'function') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 1500) : null;
  try {
    const res = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,region,region_code,country_code`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.success === false) return null;
    const city = sanitizeStr(data.city || '', 48);
    const regionCode = sanitizeStr(data.region_code || '', 12);
    const region = sanitizeStr(data.region || '', 48);
    const country = sanitizeStr(data.country_code || '', 8).toUpperCase();
    const location = formatApproxLocation({ city, region, regionCode, country });
    if (!location) return null;
    return { location, city, region: regionCode || region, country };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function wrapMeteredDb(rawDb, onMeta) {
  if (!rawDb || typeof rawDb.prepare !== 'function') return rawDb;
  const wrapStmt = (rawStmt) => {
    const wrapped = {
      [RAW_STMT]: rawStmt,
      bind(...args) {
        return wrapStmt(rawStmt.bind(...args));
      },
      async run() {
        const res = await rawStmt.run();
        onMeta(res?.meta || null, 'run', 0);
        return res;
      },
      async all() {
        const res = await rawStmt.all();
        onMeta(res?.meta || null, 'all', Array.isArray(res?.results) ? res.results.length : 0);
        return res;
      },
      async first(col) {
        // Real Cloudflare D1 prepared statements expose `.raw()`; routing `.first()` via `.all()`
        // preserves exact `meta.rows_read` / `meta.size_after` without changing return value.
        if (typeof rawStmt.raw === 'function' && typeof rawStmt.all === 'function') {
          const res = await rawStmt.all();
          onMeta(res?.meta || null, 'first', Array.isArray(res?.results) ? res.results.length : 0);
          const row = res?.results?.[0];
          if (row === undefined) return null;
          return col !== undefined ? (row[col] ?? null) : row;
        }
        const row = await rawStmt.first(col);
        onMeta(null, 'first', row ? 1 : 0);
        return row;
      },
    };
    return wrapped;
  };
  return {
    prepare(sql) {
      return wrapStmt(rawDb.prepare(sql));
    },
    ...(typeof rawDb.batch === 'function'
      ? {
          async batch(stmts) {
            const rawStmts = (stmts || []).map((s) => (s && s[RAW_STMT]) ? s[RAW_STMT] : s);
            const results = await rawDb.batch(rawStmts);
            if (Array.isArray(results)) {
              for (let i = 0; i < results.length; i++) {
                onMeta(results[i]?.meta || null, 'batch', Array.isArray(results[i]?.results) ? results[i].results.length : 0);
              }
            }
            return results;
          },
        }
      : {}),
    ...(typeof rawDb.exec === 'function' ? { exec: (...args) => rawDb.exec(...args) } : {}),
  };
}

async function handleHealth(db, now, readCfUsage = null) {
  const epCount = await db.prepare(
    'SELECT COUNT(*) AS cnt, COALESCE(SUM(COALESCE(pops, 0)), 0) AS pops, COALESCE(SUM(COALESCE(anomaly_count, 0)), 0) AS anomalies, COALESCE(SUM(CASE WHEN COALESCE(ghost_max, 0) >= 0.70 THEN 1 ELSE 0 END), 0) AS severe_ghost_ops FROM episodes'
  ).first();
  const devCount = await db.prepare('SELECT COUNT(*) AS cnt FROM devices').first();
  let swipesCount = 0;
  try {
    const swCount = await db.prepare('SELECT COUNT(*) AS cnt FROM swipes').first();
    swipesCount = Number(swCount?.cnt || 0);
  } catch { swipesCount = 0; }
  const cfUsage = typeof readCfUsage === 'function' ? await readCfUsage(now) : null;
  return jsonResponse({
    ok: true,
    db: 'ok',
    schemaVersion: 6,
    episodes: Number(epCount?.cnt || 0),
    swipes: swipesCount,
    pops: Number(epCount?.pops || 0),
    anomalies: Number(epCount?.anomalies || 0),
    severeGhostOps: Number(epCount?.severe_ghost_ops || 0),
    devices: Number(devCount?.cnt || 0),
    ...(cfUsage ? { cfUsage } : {}),
    now,
  });
}

function anomalyKindsSignature(anomaliesJson) {
  if (!anomaliesJson || anomaliesJson.length <= 2) return '';
  try {
    const arr = JSON.parse(anomaliesJson);
    if (!Array.isArray(arr) || arr.length === 0) return '';
    const kinds = new Set();
    for (let i = 0; i < arr.length; i++) {
      const k = arr[i] && typeof arr[i].kind === 'string' ? arr[i].kind : '';
      if (k) kinds.add(k);
    }
    return [...kinds].sort().join(',');
  } catch {
    return '';
  }
}

/**
 * An ingest answer, the shared contract's B (Sat 12 Dec 2026): when it sheds, how long to wait (Retry-After), and the
 * share of sessions to send (X-Telemetry-Sample) when the collector knows whose device asks; both readable by the page
 * since CORS_HEADERS exposes them. A shed answer is a 202, which every build of the page takes as delivered and as a
 * pause, never as a failure that could close its telemetry for good (though a page built before Sat 12 Dec 2026 stops
 * until it is loaded again on any 2xx that says sample 0, which only a pause sends). `sample: null` sends no sample:
 * an answer given before the body was read (nobody knows whose device it is), a 400 or a 413 (the page keeps the share
 * it has), and a 500 (the page reads the sample from 2xx and 429 answers only).
 */
function ingestAnswer(data, status, { sample = null, retryAfterSec = 0 } = {}) {
  const headers = sample === null ? {} : { 'X-Telemetry-Sample': String(sample) };
  if (retryAfterSec > 0) headers['Retry-After'] = String(Math.round(retryAfterSec));
  return jsonResponse(data, status, headers);
}

async function handleIngest(
  request,
  db,
  now,
  {
    burstDedupeMap = null,
    burstDedupeMs = 0,
    resolveCachedLocation = null,
    onGeoObserved = null,
    onIngested = null,
    guard = null,
    seen = null, // filled with whose device it is, once known, for the route's last catch (a 500's Retry-After)
  } = {}
) {
  // Refused before the body is read: another site's page (the one answer meant as a stop for good: sample 0 and no
  // Retry-After), or an address over its rate.
  const reqOrigin = request.headers.get('origin') || '';
  if (guard && !guard.originAllowed(reqOrigin)) {
    guard.shed('origin', now);
    return ingestAnswer({ ok: false, error: 'this origin may not post telemetry here' }, 403, { sample: 0 });
  }
  const clientIp = extractClientIp(request);
  if (guard) {
    const early = guard.beforeBody({ ip: clientIp, now });
    if (early) return early;
  }

  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    guard?.shed('caps', now);
    return ingestAnswer({ ok: false, error: 'payload exceeds 64KB limit' }, 413);
  }

  let buf;
  try {
    buf = await request.arrayBuffer();
  } catch {
    return ingestAnswer({ ok: false, error: 'failed to read body' }, 400);
  }
  if (buf.byteLength > MAX_BODY_BYTES) {
    guard?.shed('caps', now);
    return ingestAnswer({ ok: false, error: 'payload exceeds 64KB limit' }, 413);
  }

  const bodyText = new TextDecoder().decode(buf);
  const cfGeo = extractClientGeo(request);
  let clientLocation = cfGeo.location || '';
  if (clientIp && cfGeo.location && typeof onGeoObserved === 'function') {
    onGeoObserved(clientIp, cfGeo);
  } else if (clientIp && !clientLocation && typeof resolveCachedLocation === 'function') {
    clientLocation = resolveCachedLocation(clientIp) || '';
  }
  const normalized = normalizeIngestPayload(bodyText, {
    now,
    origin: reqOrigin,
    userAgent: request.headers.get('user-agent') || '',
    ip: clientIp,
    location: clientLocation,
  });
  if (!normalized.ok) {
    if (normalized.status === 413) guard?.shed('caps', now);
    return ingestAnswer({ ok: false, error: normalized.error }, normalized.status || 400);
  }
  const deviceError = checkDeviceCount(normalized.items, INGEST_CAPS);
  if (deviceError) {
    guard?.shed('devices', now);
    return ingestAnswer({ ok: false, error: deviceError }, 413);
  }
  // Swipes past the request's 48, cut with their episodes kept (ingest-guard.js, pickSwipesToKeep): said in the answer
  // of a request whose episodes were stored and counted in /api/usage then, and each episode's diagnostics say how many
  // of its own were cut.
  const swipesCut = normalized.swipesCut || 0;
  // Episodes past the request's 10, the oldest, cut unread (ingest-guard.js, episodesToCut): said in every answer that
  // stores (a 200), counted in /api/usage then, and carried by the first episode of the request stored.
  const episodesCut = normalized.episodesCut || 0;
  const cutAnswer = episodesCut > 0 ? { episodesCut } : {};

  // Whose device, its rate, and the share of its sessions to send.
  const deviceId = normalized.items[0]?.device?.device_id || '';
  let verdict = { owner: false, sample: 1 };
  if (guard) {
    verdict = await guard.afterParse({ deviceId, episodes: normalized.items.length, ip: clientIp, now });
    if (seen) seen.owner = verdict.owner;
    if (verdict.response) return verdict.response;
  }
  const answer = (data, status = 200) => ingestAnswer(data, status, { sample: verdict.sample });

  // Filter out empty 0-frame hidden/pagehide heartbeats and repetitive anomaly-only bursts
  // from stale browser tabs (zero D1 reads/writes).
  let acceptedItems = [];
  let deduplicated = 0;
  let droppedEmpty = 0;
  for (const item of normalized.items) {
    const ep = item.episode;
    const swipes = item.swipes || [];
    if (
      (ep.reason === 'hidden' || ep.reason === 'pagehide')
      && ep.frames === 0
      && ep.skips === 0
      && ep.pops === 0
      && ep.tier_changes === 0
      && ep.anomaly_count === 0
      && ep.ghost_max < 0.40
      && swipes.length === 0
      && ep.actions_json === '[]'
      && ep.trace_json === '[]'
      && ep.duration_ms < 1200
    ) {
      droppedEmpty++;
      continue;
    }
    if (
      burstDedupeMap
      && burstDedupeMs > 0
      && ep.reason === 'burst'
      && ep.skips === 0
      && ep.pops === 0
      && ep.tier_changes === 0
      && ep.anomaly_count > 0
      && swipes.length === 0
    ) {
      const kindsSig = anomalyKindsSignature(ep.anomalies_json);
      if (kindsSig) {
        const dKey = `${ep.device_id}|${ep.session_id}|${ep.sig}|${ep.print}|${ep.chart}|${kindsSig}`;
        const prevTs = burstDedupeMap.get(dKey);
        if (prevTs !== undefined && (now - prevTs) < burstDedupeMs) {
          deduplicated++;
          continue;
        }
        if (burstDedupeMap.size >= 256) {
          const oldest = burstDedupeMap.keys().next().value;
          if (oldest !== undefined) burstDedupeMap.delete(oldest);
        }
        burstDedupeMap.set(dKey, now);
      }
    }
    acceptedItems.push(item);
  }

  // Of a busy device's unattended episodes, one in four is stored; every attended one, and all of his (ingest-guard.js,
  // THIN_RULES). The answer stays a 200: `inserted` says what was kept, `thinned` what was left out. A kept episode
  // says in its diagnostics how many of its device's were thinned since the last one kept (`thinnedBefore`).
  let thinned = 0;
  let thinCarried = 0; // the thinned counts the kept episodes carry, handed back if their write fails
  if (guard && acceptedItems.length > 0) {
    const t = await guard.thin({ deviceId, ip: clientIp, now, items: acceptedItems, verdict });
    thinned = t.thinned;
    const kept = [];
    acceptedItems.forEach((item, i) => {
      if (!t.keep[i]) return;
      if (t.before[i] > 0) {
        item.episode.diagnostics_json = withThinnedBefore(item.episode.diagnostics_json, t.before[i]);
        thinCarried += t.before[i];
      }
      kept.push(item);
    });
    acceptedItems = kept;
  }
  // The episodes cut stood before every episode kept: the first one stored says how many (`episodesCutBefore`), so a gap
  // in the device's record is told from a loss, as `thinnedBefore` tells thinning. When none is stored (every one an
  // empty heartbeat or a repeated burst), the answer and /api/usage still count them.
  if (episodesCut > 0 && acceptedItems.length > 0) {
    const first = acceptedItems[0].episode;
    first.diagnostics_json = withDiagnosticsCount(first.diagnostics_json, 'episodesCutBefore', episodesCut);
  }

  if (acceptedItems.length === 0) {
    guard?.episodesCut(episodesCut, now);
    return answer({
      ok: true,
      inserted: 0,
      swipesInserted: 0,
      ids: [],
      ...(deduplicated > 0 ? { deduplicated } : {}),
      ...(droppedEmpty > 0 ? { droppedEmpty } : {}),
      ...(thinned > 0 ? { thinned } : {}),
      ...cutAnswer,
    });
  }

  // Coalesce device upserts per unique device_id within a batch (1 write per device, not N).
  const devBatches = new Map();
  for (const { device } of acceptedItems) {
    const prev = devBatches.get(device.device_id);
    if (!prev) {
      devBatches.set(device.device_id, {
        ...device,
        first_seen: device.ts,
        last_seen: device.ts,
        count: 1,
      });
    } else {
      if (device.auto_name) prev.auto_name = device.auto_name;
      if (device.device_class) prev.device_class = device.device_class;
      if (device.os && device.os !== 'Unknown') prev.os = device.os;
      if (device.browser && device.browser !== 'Unknown') prev.browser = device.browser;
      if (device.gpu) prev.gpu = device.gpu;
      if (device.vp) prev.vp = device.vp;
      if (device.dpr > 0) prev.dpr = device.dpr;
      if (device.last_ip) prev.last_ip = device.last_ip;
      if (device.ts < prev.first_seen) prev.first_seen = device.ts;
      if (device.ts > prev.last_seen) prev.last_seen = device.ts;
      prev.count += 1;
      prev.skips += device.skips;
      prev.pops += device.pops;
    }
  }

  const stmts = [];
  for (const d of devBatches.values()) {
    stmts.push(
      db.prepare(UPSERT_DEVICE_SQL).bind(
        d.device_id,
        d.auto_name,
        d.device_class,
        d.os,
        d.browser,
        d.gpu,
        d.vp,
        d.dpr,
        d.dpr,
        d.first_seen,
        d.last_seen,
        d.count,
        d.skips,
        d.pops,
        d.last_ip || '',
        d.device_class,
        d.device_class,
        d.dpr,
        d.dpr,
        now + EPISODE_TS_AHEAD_MAX_MS
      )
    );
  }
  const epStartIdx = stmts.length;
  for (const { episode } of acceptedItems) {
    stmts.push(
      db.prepare(INSERT_EPISODE_SQL).bind(
        episode.ts,
        episode.received_at,
        episode.episode_start_ts,
        episode.duration_ms,
        episode.session_id,
        episode.device_id,
        episode.device_name,
        episode.host,
        episode.origin,
        episode.app,
        episode.build_id,
        episode.mark_face,
        episode.pacer_div,
        episode.draw_hz,
        episode.reason,
        episode.sig,
        episode.kind,
        episode.print,
        episode.chart,
        episode.mode,
        episode.jets_look,
        episode.zoom,
        episode.tier,
        episode.tier_min,
        episode.tier_max,
        episode.tier_changes,
        episode.toy,
        episode.decomposing,
        episode.playing,
        episode.start_url_hash,
        episode.url_hash,
        episode.frames,
        episode.skips,
        episode.total_skips,
        episode.pops,
        episode.total_pops,
        episode.pop_readbacks,
        episode.max_pop_score,
        episode.fid_grade,
        episode.fid_worst_grade,
        episode.fid_ppt,
        episode.fid_worst_ppt,
        episode.dye_res,
        episode.sim_res,
        episode.drs_scale,
        episode.child_active,
        episode.gpu_ready,
        episode.fid_source,
        episode.canvas_px,
        episode.display_filter,
        episode.bloom_levels,
        episode.by_method,
        episode.fps,
        episode.hz,
        episode.slow_frames,
        episode.handover_usual_ms,
        episode.handover_max_ms,
        episode.frame_work_usual_ms,
        episode.frame_work_max_ms,
        episode.interval_p50_ms,
        episode.interval_p95_ms,
        episode.interval_p99_ms,
        episode.interval_worst_ms,
        episode.shown_latency_ms,
        episode.max_shown_late_ms,
        episode.primary_action,
        episode.actions_json,
        episode.causes_json,
        episode.slow_notes_json,
        episode.top_stages_json,
        episode.skip_events_json,
        episode.pop_events_json,
        episode.near_miss_pops_json,
        episode.tier_events_json,
        episode.fidelity_json,
        episode.diagnostics_json,
        episode.trace_json,
        episode.device_json,
        episode.ghost_max,
        episode.ghost_grade,
        episode.ghost_step_px,
        episode.ghost_copies,
        episode.mprt_blur_px,
        episode.scroll_vel_px,
        episode.shutter_covered_pct,
        episode.img_sharpness,
        episode.center_sharpness,
        episode.edge_sharpness,
        episode.center_blur_ratio,
        episode.luma_mean,
        episode.luma_std,
        episode.flat_frac,
        episode.white_frac,
        episode.black_frac,
        episode.seam_score,
        episode.blank_frames,
        episode.view_switch_ms,
        episode.anomaly_count,
        episode.anomalies_json
      )
    );
  }

  // A D1 failure here is classified (busy, full, other) and answered as such, never thrown to the 500 below.
  let results;
  try {
    if (typeof db.batch === 'function') {
      results = await db.batch(stmts);
    } else {
      results = [];
      for (const s of stmts) results.push(await s.run());
    }
  } catch (err) {
    if (!guard) throw err;
    if (thinCarried > 0) guard.unattachThinned({ deviceId, ip: clientIp, n: thinCarried });
    return guard.d1Failed(err, { now, verdict, inserted: 0 });
  }

  const ids = [];
  for (let i = epStartIdx; i < results.length; i++) {
    const id = Number(results[i]?.meta?.last_row_id || 0);
    if (id > 0) ids.push(id);
  }
  if (ids.length > 0) guard?.episodesCut(episodesCut, now); // the episodes are in, the first with the count

  const swipeStmts = [];
  for (let idx = 0; idx < acceptedItems.length; idx++) {
    const epId = Number(results[epStartIdx + idx]?.meta?.last_row_id || 0);
    if (epId <= 0) continue;
    const swipes = acceptedItems[idx]?.swipes || [];
    for (const s of swipes) {
      swipeStmts.push(
        db.prepare(INSERT_SWIPE_SQL).bind(
          epId,
          s.ts,
          s.device_id,
          s.sig,
          s.kind,
          s.print,
          s.chart,
          s.mode,
          s.op,
          s.target,
          s.t_rel_ms,
          s.dt_ms,
          s.coast_ms,
          s.x0,
          s.y0,
          s.x1,
          s.y1,
          s.dist,
          s.path_len,
          s.straightness,
          s.angle_deg,
          s.dir,
          s.flick,
          s.ptr,
          s.fingers,
          s.v_mean,
          s.v_release,
          s.v_peak_px,
          s.step_max_px,
          s.frames,
          s.skips,
          s.pops,
          s.tier_changes,
          s.ghost_max,
          s.first_frame_ms,
          s.handed_max_ms,
          s.surrogate,
          s.backfilled
        )
      );
    }
  }
  let swipeFailure = null;
  if (swipeStmts.length > 0) {
    try {
      if (typeof db.batch === 'function') {
        await db.batch(swipeStmts);
      } else {
        for (const st of swipeStmts) await st.run();
      }
    } catch (err) {
      if (!guard) throw err;
      swipeFailure = err; // the episodes are in; their swipes are not
    }
  }

  await guard?.kept({ deviceId, episodes: ids.length, ip: clientIp, now, passing: !!verdict.passing });
  if (typeof onIngested === 'function' && (ids.length > 0 || (swipeStmts.length > 0 && !swipeFailure))) {
    onIngested({
      ids,
      swipesInserted: swipeFailure ? 0 : swipeStmts.length,
      deviceIds: [...devBatches.keys()],
      clientIp,
    });
  }
  if (swipeFailure) {
    return guard.d1Failed(swipeFailure, { now, verdict, inserted: ids.length, ids, stored: ids.length > 0 ? cutAnswer : {} });
  }
  if (swipesCut > 0 && ids.length > 0) guard?.swipesCut(swipesCut, now);

  return answer({
    ok: true,
    inserted: ids.length,
    swipesInserted: swipeStmts.length,
    ids,
    ...(deduplicated > 0 ? { deduplicated } : {}),
    ...(droppedEmpty > 0 ? { droppedEmpty } : {}),
    ...(thinned > 0 ? { thinned } : {}),
    ...(ids.length > 0 ? cutAnswer : {}),
    ...(swipesCut > 0 && ids.length > 0 ? { swipesCut } : {}),
  });
}

async function handleSwipes(url, db, now) {
  const filters = parseSwipeFilters(url.searchParams, { now, defaultWindow: '7d' });
  const includeCorpus = url.searchParams.get('includeCorpus') === '1' || url.searchParams.get('includeCorpus') === 'true';
  const maxTemplates = includeCorpus ? clampInt(url.searchParams.get('templates') ?? 12, 1, 32, 12) : 12;
  const maxCombos = includeCorpus ? clampInt(url.searchParams.get('combos') ?? 10, 1, 25, 10) : 15;
  const { total, report, swipes, corpus } = await querySwipesFromDb(db, filters, {
    includePage: true,
    includeRecent: true,
    includeArchetypes: includeCorpus,
    recentLimit: Math.min(filters.limit, 100),
    maxTemplates,
    maxCombos,
  });

  return jsonResponse({
    window: filters.window,
    total,
    limit: filters.limit,
    offset: filters.offset,
    ...report,
    swipes,
    ...(includeCorpus ? { corpus } : {}),
  });
}

async function handleSwipeCorpus(url, db, now) {
  const filters = parseSwipeFilters(url.searchParams, {
    now,
    defaultWindow: '30d',
    defaultLimit: 5000,
    maxLimit: 5000,
  });
  const maxTemplates = clampInt(url.searchParams.get('templates') ?? 12, 1, 32, 12);
  const maxCombos = clampInt(url.searchParams.get('combos') ?? 10, 1, 25, 10);
  const { corpus } = await querySwipesFromDb(db, filters, {
    includePage: false,
    includeRecent: false,
    includeArchetypes: true,
    maxTemplates,
    maxCombos,
  });

  return jsonResponse({
    window: filters.window,
    ...corpus,
  });
}

async function handleSummary(url, db, now, readCfUsage = null, resolveGeoMap = null) {
  const filters = parseQueryFilters(url.searchParams, { now, defaultWindow: '7d' });
  const summary = await querySummaryFromDb(db, filters, {
    comboLimit: filters.comboLimit,
    sessionLimit: 25,
    sessionStepsLimit: 12,
    includeTimeline: true,
    includeSessions: true,
    includeDevices: true,
    includeAvailableBuilds: true,
  });
  if (typeof resolveGeoMap === 'function' && Array.isArray(summary.devices)) {
    const ips = summary.devices.map((d) => d.lastIp).filter(Boolean);
    if (ips.length > 0) {
      const geoMap = await resolveGeoMap(ips, now);
      for (const d of summary.devices) {
        if (d.lastIp && !d.lastLocation) {
          d.lastLocation = lookupApproxLocation(geoMap, d.lastIp);
        }
      }
    }
  }
  const cfUsage = typeof readCfUsage === 'function' ? await readCfUsage(now) : null;
  if (cfUsage) summary.cfUsage = cfUsage;
  try {
    const latestRow = await db.prepare('SELECT ts, received_at FROM episodes ORDER BY id DESC LIMIT 1').first();
    if (latestRow) {
      summary.lastIngestedAt = Number(latestRow.received_at || latestRow.ts || 0);
      summary.latestEpisodeTs = Number(latestRow.ts || 0);
    } else {
      summary.lastIngestedAt = 0;
      summary.latestEpisodeTs = 0;
    }
  } catch { /* ignore if mocked db omits episodes table */ }
  return jsonResponse(summary);
}

async function handleEpisodesList(url, db, now, isLegacyReports = false, resolveGeoMap = null) {
  const filters = parseQueryFilters(url.searchParams, {
    now,
    defaultWindow: isLegacyReports ? 'all' : '7d',
  });
  const useCompact = !isLegacyReports && filters.compact;
  const selectCols = useCompact ? COMPACT_EPISODE_SELECT : '*';
  const listSql = `SELECT ${selectCols} FROM episodes ${filters.whereSql} ORDER BY ${filters.sortSql} LIMIT ? OFFSET ?`;

  const [listRes, legacyRes] = await Promise.all([
    db.prepare(listSql).bind(...filters.whereParams, filters.limit, filters.offset).all(),
    isLegacyReports ? queryLegacyByViewFromDb(db, filters) : Promise.resolve(null),
  ]);

  const rows = listRes?.results || [];
  // The devices of this page's rows, and no others (it read every device on each call until Sat 12 Dec 2026).
  const deviceMap = buildDeviceMap(await readDevicesByIds(db, rows.map((r) => r.device_id)));
  // A page that is not full is the last one, and says how many there are. A full page, or one past the end, takes a count:
  // a count reads every row of the window, and was a third of all the rows this store read in a day.
  const lastPage = rows.length < filters.limit && (rows.length > 0 || filters.offset === 0);
  const total = lastPage ? filters.offset + rows.length : await countRows(db, 'episodes', filters, now);
  let episodes = rows.map((row) => rowToEpisode(row, deviceMap, { compact: useCompact }));

  if (typeof resolveGeoMap === 'function') {
    const missingIps = episodes.filter((ep) => ep.clientIp && !ep.clientLocation).map((ep) => ep.clientIp);
    if (missingIps.length > 0) {
      const geoMap = await resolveGeoMap(missingIps, now);
      episodes = episodes.map((ep) => {
        if (ep.clientIp && !ep.clientLocation) {
          const loc = lookupApproxLocation(geoMap, ep.clientIp);
          if (loc) {
            ep.clientLocation = loc;
            if (ep.device && typeof ep.device === 'object') ep.device.location = loc;
          }
        }
        return ep;
      });
    }
  }

  if (!isLegacyReports) {
    return jsonResponse({
      total,
      limit: filters.limit,
      offset: filters.offset,
      episodes,
    });
  }

  return jsonResponse({
    total,
    limit: filters.limit,
    offset: filters.offset,
    episodes,
    totalSkips: legacyRes.totalSkips,
    byView: legacyRes.byView,
    recent: episodes,
  });
}

async function handleEpisodeById(idRaw, url, db, now = Date.now(), resolveGeoMap = null) {
  const id = Number(idRaw);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ ok: false, error: 'invalid episode id' }, 400);
  }
  const row = await db.prepare('SELECT * FROM episodes WHERE id = ?').bind(id).first();
  if (!row) {
    return jsonResponse({ ok: false, error: 'episode not found' }, 404);
  }

  const deviceMap = new Map();
  if (row.device_id) {
    const devRow = await db
      .prepare('SELECT * FROM devices WHERE device_id = ?')
      .bind(row.device_id)
      .first();
    if (devRow) deviceMap.set(devRow.device_id, devRow);
  }

  const ep = rowToEpisode(row, deviceMap);
  if (ep.clientIp && !ep.clientLocation && typeof resolveGeoMap === 'function') {
    const geoMap = await resolveGeoMap([ep.clientIp], now);
    const loc = lookupApproxLocation(geoMap, ep.clientIp);
    if (loc) {
      ep.clientLocation = loc;
      if (ep.device && typeof ep.device === 'object') ep.device.location = loc;
    }
  }
  // The episode's own swipes (24 at most, by the index on episode_id): their release and peak speeds and their coast
  // were stored all along, but this answer never carried them (Sat 12 Dec 2026).
  try {
    const swRes = await db.prepare('SELECT * FROM swipes WHERE episode_id = ? ORDER BY t_rel_ms ASC, id ASC LIMIT 48').bind(id).all();
    ep.swipes = (swRes?.results || []).map((r) => rowToSwipe(r, deviceMap));
  } catch {
    ep.swipes = [];
  }
  ep.reproSteps = buildReproSteps(ep);

  const fmt = (url.searchParams.get('format') || 'json').toLowerCase();
  if (fmt === 'md' || fmt === 'markdown') {
    return textResponse(formatEpisodeMarkdown(ep), 200, 'text/markdown; charset=utf-8');
  }
  return jsonResponse(ep);
}

async function handleExport(url, db, now, resolveGeoMap = null) {
  const filters = parseQueryFilters(url.searchParams, {
    now,
    defaultWindow: '7d',
    defaultLimit: 500,
    maxLimit: EXPORT_MAX_LIMIT,
  });

  const listSql = `SELECT * FROM episodes ${filters.whereSql} ORDER BY ${filters.sortSql} LIMIT ? OFFSET ?`;
  const listRes = await db.prepare(listSql).bind(...filters.whereParams, filters.limit, filters.offset).all();
  const rows = listRes?.results || [];
  // The devices of the rows exported, newest first, and no others.
  const deviceRows = (await readDevicesByIds(db, rows.map((r) => r.device_id)))
    .sort((a, b) => Number(b.last_seen || 0) - Number(a.last_seen || 0));
  const deviceMap = buildDeviceMap(deviceRows);
  const episodes = rows.map((r) => rowToEpisode(r, deviceMap));
  let geoMap = null;
  if (typeof resolveGeoMap === 'function') {
    const ips = [
      ...episodes.filter((ep) => ep.clientIp && !ep.clientLocation).map((ep) => ep.clientIp),
      ...deviceRows.map((d) => d.last_ip).filter(Boolean),
    ];
    if (ips.length > 0) {
      geoMap = await resolveGeoMap(ips, now);
      for (const ep of episodes) {
        if (ep.clientIp && !ep.clientLocation) {
          const loc = lookupApproxLocation(geoMap, ep.clientIp);
          if (loc) {
            ep.clientLocation = loc;
            if (ep.device && typeof ep.device === 'object') ep.device.location = loc;
          }
        }
      }
    }
  }

  const fmt = (url.searchParams.get('format') || 'json').toLowerCase();
  if (fmt === 'csv') {
    return textResponse(episodesToCsv(episodes), 200, 'text/csv; charset=utf-8', {
      'Content-Disposition': 'attachment; filename="fn-telemetry.csv"',
    });
  }

  const summary = buildSummary({
    window: filters.window,
    windowStartTs: filters.windowStartTs,
    windowEndTs: filters.windowEndTs,
    bucketFrom: filters.bucketFrom,
    bucketTo: filters.bucketTo,
    episodeRows: rows,
    deviceRows,
    geoMap,
  });

  if (fmt === 'md' || fmt === 'markdown') {
    return textResponse(buildExportMarkdown(summary, episodes, filters), 200, 'text/markdown; charset=utf-8');
  }

  return jsonResponse({
    exportedAt: now,
    total: episodes.length,
    filters: {
      window: filters.window,
      device: filters.device || null,
      host: filters.host,
      app: filters.app,
      sig: filters.sig || null,
      print: filters.print || null,
      chart: filters.chart || null,
      action: filters.action || null,
      buildId: filters.buildId || null,
      hz: filters.hz || null,
      onlySkips: filters.onlySkips,
      bucketFrom: filters.bucketFrom,
      bucketTo: filters.bucketTo,
      session: filters.session || null,
    },
    summary,
    episodes,
  });
}

async function handleAgentReport(url, db, now, asMarkdown = false, extraHeaders = null, resolveGeoMap = null) {
  const baseFilters = parseQueryFilters(url.searchParams, { now, defaultWindow: '7d' });
  const deviceMatch = sanitizeStr(url.searchParams.get('deviceMatch') || '', 80);
  const rawTop = url.searchParams.get('top');
  const rawRecent = url.searchParams.get('recent');
  const topN = rawTop !== null && rawTop !== '' ? clampInt(rawTop, 1, 50, 8) : 8;
  const recentN = rawRecent !== null && rawRecent !== '' ? clampInt(rawRecent, 1, 50, 8) : 8;
  const fmt = (url.searchParams.get('format') || '').toLowerCase();
  const wantMd = asMarkdown || fmt === 'md' || fmt === 'markdown';

  const includeAuto = url.searchParams.get('includeAuto') === '1' || url.searchParams.get('includeAuto') === 'true';
  const matched = withEpisodeDeviceMatch(baseFilters, deviceMatch);
  // Runs a driver made (headless Chrome, Playwright, the page's tx.auto) stay out of the hotspots and worst lists.
  const filters = includeAuto ? matched : withoutAutomated(matched);
  const swipeFilters = withSwipeDeviceMatch(
    parseSwipeFilters(url.searchParams, {
      now,
      defaultWindow: filters.window || '7d',
      defaultLimit: 5000,
      maxLimit: 5000,
    }),
    deviceMatch
  );

  // Each query reads the devices it labels, and no others (it read every device first until Sat 12 Dec 2026). What a
  // driver ran is counted by the summary, in the pass that counts the sessions (`automatedFrom`: no scan of its own).
  const [summary, topEpisodes, swipeData] = await Promise.all([
    querySummaryFromDb(db, filters, {
      comboLimit: topN,
      includeTimeline: false,
      includeSessions: false,
      includeDevices: true,
      includeAvailableBuilds: false,
      ...(includeAuto ? {} : { automatedFrom: matched }),
    }),
    queryAgentTopEpisodesFromDb(db, filters, { topN, recentN, markdownOnly: wantMd }),
    querySwipesFromDb(db, swipeFilters, {
      includePage: false,
      includeRecent: !wantMd,
      includeArchetypes: true,
      recentLimit: wantMd ? 1 : 20,
      maxTemplates: 12,
      maxCombos: 10,
    }).catch(() => ({ report: null, corpus: null })),
  ]);
  const automatedCount = summary.automated || null;

  const shownRows = [
    ...topEpisodes.worstRows, ...topEpisodes.recentSkippedRows, ...topEpisodes.worstPoppedRows,
    ...topEpisodes.worstGhostRows, ...topEpisodes.recentAnomalyRows, ...topEpisodes.recentIssueRows,
  ];
  const deviceRows = await readDevicesByIds(db, shownRows.map((r) => r.device_id));
  const deviceMap = buildDeviceMap(deviceRows);
  let geoMap = null;
  if (typeof resolveGeoMap === 'function') {
    const devIps = [...deviceRows.map((d) => d.last_ip), ...(summary.devices || []).map((d) => d.lastIp)].filter(Boolean);
    if (devIps.length > 0) {
      geoMap = await resolveGeoMap(devIps, now);
      for (const d of summary.devices || []) {
        if (d.lastIp && !d.lastLocation) d.lastLocation = lookupApproxLocation(geoMap, d.lastIp);
      }
    }
  }

  const hydratedCache = new Map();
  const hydrate = (row) => {
    let ep = hydratedCache.get(row.id);
    if (!ep) {
      ep = rowToEpisode(row, deviceMap, { geoMap });
      ep.reproSteps = buildReproSteps(ep);
      hydratedCache.set(row.id, ep);
    }
    return ep;
  };

  const baseUrl = `${url.protocol}//${url.host}`;
  const report = buildAgentReport({
    summary,
    worstEpisodes: topEpisodes.worstRows.map(hydrate),
    recentSkippedEpisodes: topEpisodes.recentSkippedRows.map(hydrate),
    worstPoppedEpisodes: topEpisodes.worstPoppedRows.map(hydrate),
    worstGhostEpisodes: topEpisodes.worstGhostRows.map(hydrate),
    recentAnomalyEpisodes: topEpisodes.recentAnomalyRows.map(hydrate),
    recentIssueEpisodes: topEpisodes.recentIssueRows.map(hydrate),
    swipesReport: swipeData?.report || null,
    swipeCorpus: swipeData?.corpus || null,
    filters: { ...filters, deviceMatch },
    baseUrl,
    now,
    topN,
    recentN,
    automated: includeAuto ? { excluded: false } : (automatedCount ? { excluded: true, ...automatedCount } : null),
  });

  if (wantMd) {
    return textResponse(buildAgentMarkdown(report), 200, 'text/markdown; charset=utf-8', extraHeaders || {});
  }
  return jsonResponse(report, 200, extraHeaders || {});
}

async function handlePatchDevice(deviceIdRaw, request, db) {
  let deviceId;
  try {
    deviceId = sanitizeStr(decodeURIComponent(deviceIdRaw || ''), 128);
  } catch {
    return jsonResponse({ ok: false, error: 'invalid deviceId' }, 400);
  }
  if (!deviceId) {
    return jsonResponse({ ok: false, error: 'missing deviceId' }, 400);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'invalid JSON' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) || !('alias' in body)) {
    return jsonResponse({ ok: false, error: 'body must contain alias' }, 400);
  }
  if (body.alias !== null && typeof body.alias !== 'string') {
    return jsonResponse({ ok: false, error: 'alias must be a string or null' }, 400);
  }

  const existing = await db
    .prepare('SELECT device_id FROM devices WHERE device_id = ?')
    .bind(deviceId)
    .first();
  if (!existing) {
    return jsonResponse({ ok: false, error: 'device not found' }, 404);
  }

  const cleanAlias = body.alias === null ? '' : sanitizeStr(body.alias, 80);
  const dbAlias = cleanAlias || null;
  await db
    .prepare('UPDATE devices SET alias = ? WHERE device_id = ?')
    .bind(dbAlias, deviceId)
    .run();

  return jsonResponse({
    ok: true,
    deviceId,
    alias: cleanAlias,
  });
}

async function handleDeleteEpisodes(url, db) {
  if (url.searchParams.get('confirm') !== '1') {
    return jsonResponse({ ok: false, error: 'confirm=1 query parameter is required' }, 400);
  }

  const clauses = [];
  const params = [];

  const idRaw = url.searchParams.get('id');
  if (idRaw !== null && idRaw !== '') {
    const id = Number(idRaw);
    if (!Number.isInteger(id) || id <= 0) {
      return jsonResponse({ ok: false, error: 'invalid id' }, 400);
    }
    clauses.push('id = ?');
    params.push(id);
  }

  const device = sanitizeStr(url.searchParams.get('device') || '', 128);
  if (device) {
    clauses.push('device_id = ?');
    params.push(device);
  }

  const deviceName = sanitizeStr(url.searchParams.get('deviceName') || '', 120);
  if (deviceName) {
    clauses.push('device_name = ?');
    params.push(deviceName);
  }

  const beforeTsRaw = url.searchParams.get('beforeTs');
  if (beforeTsRaw !== null && beforeTsRaw !== '') {
    const beforeTs = Number(beforeTsRaw);
    if (!Number.isFinite(beforeTs) || beforeTs < 0) {
      return jsonResponse({ ok: false, error: 'invalid beforeTs' }, 400);
    }
    clauses.push('ts < ?');
    params.push(Math.round(beforeTs));
  }

  const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const delEpRes = await db
    .prepare(`DELETE FROM episodes ${whereSql}`)
    .bind(...params)
    .run();
  const deleted = Number(delEpRes?.meta?.changes || 0);

  try {
    await db
      .prepare('DELETE FROM swipes WHERE episode_id NOT IN (SELECT id FROM episodes)')
      .run();
  } catch { /* ignore if swipes table absent */ }

  const delDevRes = await db
    .prepare(
      `DELETE FROM devices WHERE device_id NOT IN (
        SELECT DISTINCT device_id FROM episodes WHERE device_id IS NOT NULL AND device_id != ''
      )`
    )
    .run();
  const orphanedDevicesRemoved = Number(delDevRes?.meta?.changes || 0);

  await db
    .prepare(
      `UPDATE devices SET
        episode_count = COALESCE((SELECT COUNT(*) FROM episodes e WHERE e.device_id = devices.device_id), 0),
        total_skips = COALESCE((SELECT SUM(e.skips) FROM episodes e WHERE e.device_id = devices.device_id), 0),
        total_pops = COALESCE((SELECT SUM(COALESCE(e.pops, 0)) FROM episodes e WHERE e.device_id = devices.device_id), 0),
        first_seen = (SELECT MIN(e.ts) FROM episodes e WHERE e.device_id = devices.device_id),
        last_seen = (SELECT MAX(e.ts) FROM episodes e WHERE e.device_id = devices.device_id)`
    )
    .run();

  return jsonResponse({
    ok: true,
    deleted,
    orphanedDevicesRemoved,
  });
}


// canonicalSearch (the key of a light read) is in read-guard.js, beside the key of a heavy read.

function unchangedSnapshotMaxAgeMs(url, fallbackMs) {
  const win = (url.searchParams.get('window') || '').toLowerCase();
  if (win === '1h') return Math.max(fallbackMs, 15 * 60 * 1000);
  if (win === '24h') return Math.max(fallbackMs, 30 * 60 * 1000);
  return Math.max(fallbackMs, 60 * 60 * 1000);
}

function isPersistableSnapshotKey(url, allowD1Snapshot) {
  if (!allowD1Snapshot) return false;
  if (url.searchParams.has('bucketFrom') || url.searchParams.has('bucketTo') || url.searchParams.has('around')) return false;
  const off = Number(url.searchParams.get('offset') || 0);
  if (Number.isFinite(off) && off > 0) return false;
  return true;
}

async function readD1DataVersion(db) {
  try {
    const row = await db.prepare(
      'SELECT COALESCE((SELECT MAX(id) FROM episodes), 0) AS ep_max, COALESCE((SELECT MAX(id) FROM swipes), 0) AS sw_max'
    ).first();
    if (!row || (row.ep_max === undefined && row.sw_max === undefined)) return '';
    return `${Number(row.ep_max || 0)}:${Number(row.sw_max || 0)}`;
  } catch {
    return '';
  }
}

/** The guard's fixed rules as text, for the plain copy each usage answer is given (sheddingSnapshot says why). */
const FIXED_RULES_JSON = JSON.stringify({
  caps: INGEST_CAPS,
  originRules: INGEST_ORIGIN_RULES,
  sampleRules: SAMPLE_RULES,
  thinRules: THIN_RULES,
  retryAfterSec: RETRY_AFTER_SEC,
});

export function createWorkerHandler({
  now: nowFn,
  cacheTtlMs,
  burstDedupeMs,
  geoLookupFn = defaultGeoLookup,
  readMinAgeMs = null,
  limits = RATE_LIMITS,
  readBudget = READ_BUDGET,
  memCacheLimits = MEM_CACHE_LIMITS,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  // Multi-layer cache (in-isolate memCache -> Cloudflare Edge -> global D1 cache_snapshots)
  // for read-heavy dashboard & agent endpoints (disabled by default when a fixed nowFn is injected in unit tests).
  // Short edge/isolate TTL (15s) + data_version validation ensures newly ingested episodes appear immediately
  // while keeping D1 read cost low via unchanged-version snapshot reuse.
  const ttlMs = Number.isFinite(cacheTtlMs) ? cacheTtlMs : (typeof nowFn === 'function' ? 0 : 15000);
  const agentTtlMs = Number.isFinite(cacheTtlMs)
    ? (ttlMs > 0 ? Math.min(ttlMs, Math.max(60000, Math.floor(ttlMs / 2))) : 0)
    : (ttlMs > 0 ? 300000 : 0);                          // (the agents' reports: 60,000 to 200,000 rows each, read by every session)
  // How long one answer of a heavy read stands, whatever arrives meanwhile (read-guard.js): in production the
  // summary and swipes a minute and the agents' reports and health five minutes; a caller that sets its own cache
  // times (the tests) keeps the old short recompute floors unless it names these too.
  const prodCache = !Number.isFinite(cacheTtlMs) && typeof nowFn !== 'function';
  const summaryMinRecomputeMs = Number.isFinite(readMinAgeMs?.summary)
    ? readMinAgeMs.summary
    : (ttlMs > 0 ? (prodCache ? HEAVY_MIN_AGE_MS.summary : Math.min(ttlMs, 5000)) : 0);
  const agentMinRecomputeMs = Number.isFinite(readMinAgeMs?.agent)
    ? readMinAgeMs.agent
    : (agentTtlMs > 0 ? (prodCache ? HEAVY_MIN_AGE_MS.agent : Math.min(agentTtlMs, 30000)) : 0);
  const summaryTtlMs = ttlMs > 0 ? Math.max(ttlMs, summaryMinRecomputeMs) : 0;
  const agentEffTtlMs = agentTtlMs > 0 ? Math.max(agentTtlMs, agentMinRecomputeMs) : 0;
  const staleGraceMs = 7200000; // serve last good snapshot up to 2h if D1 throttles or hits quota
  const dedupeMs = Number.isFinite(burstDedupeMs) ? burstDedupeMs : (typeof nowFn === 'function' ? 0 : 45000);
  // Plain-data in-isolate cache (strings + header tuples ONLY — never store I/O objects
  // or Promises across requests, which Cloudflare Workers forbids). 64 answers and about 24 MB at most (mem-cache.js:
  // an answer over 2,000,000 characters, an export of 1,000 full rows, is kept only into room the budget has free).
  const memCache = createMemCache(memCacheLimits);
  let memGen = 0; // each answer kept gets the next number: a request waiting on a recompute knows a new one by it
  const flights = createSingleFlight();
  const putMem = (key, entry) => {
    memCache.set(key, { ...entry, gen: ++memGen });
  };
  const burstDedupeMap = new Map();
  // Runtime cache of recent owner IP lookups against `devices.last_ip` for OWNER_DEVICE_IDS.
  const ownerIpCache = new Map(); // ip -> { allowed, expiresAt }
  const OWNER_IP_CACHE_TTL_MS = 60_000;
  // Approximate IP-prefix geo cache (/24 IPv4, /48 IPv6) backed by D1 `ip_geo`.
  const geoMemCache = new Map(); // ip_prefix -> { location, updatedAt }
  const geoNegCache = new Map(); // ip_prefix -> failedAtMs
  let geoLoadedAt = 0;
  const GEO_DB_SYNC_MS = 600_000; // re-sync ip_geo table at most once per 10 min per isolate
  const GEO_ENTRY_TTL_MS = 30 * 86400_000; // reuse cached approximate location for 30 days
  const GEO_NEG_TTL_MS = 3600_000; // don't retry failed geo lookup for 1 hour

  const buildGeoStringMap = () => {
    const out = new Map();
    for (const [k, v] of geoMemCache.entries()) {
      if (v && v.location) out.set(k, v.location);
    }
    return out;
  };

  const syncGeoFromDb = async (rawDb, nowTs, { force = false } = {}) => {
    if (!rawDb || typeof rawDb.prepare !== 'function') return;
    if (!force && geoLoadedAt > 0 && (nowTs - geoLoadedAt) < GEO_DB_SYNC_MS) return;
    geoLoadedAt = nowTs;
    try {
      const res = await rawDb.prepare('SELECT ip_prefix, location, updated_at FROM ip_geo').all();
      const rows = res?.results || [];
      for (const r of rows) {
        if (r && r.ip_prefix && r.location) {
          geoMemCache.set(r.ip_prefix, { location: r.location, updatedAt: Number(r.updated_at || nowTs) });
        }
      }
    } catch { /* ignore if ip_geo table absent */ }
  };

  const persistIpGeo = async (rawDb, ip, geo, nowTs) => {
    const prefix = ipToApproxPrefix(ip);
    if (!prefix || !geo || !geo.location) return;
    const prev = geoMemCache.get(prefix);
    if (prev && prev.location === geo.location && (nowTs - prev.updatedAt) < 86400_000) return;
    geoMemCache.set(prefix, { location: geo.location, updatedAt: nowTs });
    geoNegCache.delete(prefix);
    if (!rawDb || typeof rawDb.prepare !== 'function') return;
    try {
      await rawDb.prepare(UPSERT_IP_GEO_SQL)
        .bind(prefix, geo.location, geo.city || '', geo.region || '', geo.country || '', nowTs)
        .run();
    } catch { /* ignore if ip_geo table absent */ }
  };

  const resolveGeoMapForIps = async (rawDb, ips, nowTs, { maxLookups = 3 } = {}) => {
    const uniquePrefixes = new Map(); // prefix -> sampleIp
    for (const ip of ips || []) {
      if (!ip || isPrivateIp(ip)) continue;
      const prefix = ipToApproxPrefix(ip);
      if (prefix && !uniquePrefixes.has(prefix)) uniquePrefixes.set(prefix, ip);
    }
    if (uniquePrefixes.size === 0) return buildGeoStringMap();

    await syncGeoFromDb(rawDb, nowTs, { force: false });

    const missing = [];
    for (const [prefix, sampleIp] of uniquePrefixes.entries()) {
      const hit = geoMemCache.get(prefix);
      if (hit && hit.location && (nowTs - hit.updatedAt) < GEO_ENTRY_TTL_MS) continue;
      const negTs = geoNegCache.get(prefix);
      if (negTs !== undefined && (nowTs - negTs) < GEO_NEG_TTL_MS) continue;
      missing.push([prefix, sampleIp]);
    }

    // If a prefix wasn't in memory and our in-memory snapshot was older than 5s, re-check D1 once
    // before hitting any external geo API (another isolate may have already cached it!).
    if (missing.length > 0 && (nowTs - geoLoadedAt) > 5000) {
      await syncGeoFromDb(rawDb, nowTs, { force: true });
    }

    if (typeof geoLookupFn === 'function') {
      let looked = 0;
      for (const [prefix, sampleIp] of missing) {
        if (looked >= maxLookups) break;
        const recheck = geoMemCache.get(prefix);
        if (recheck && recheck.location && (nowTs - recheck.updatedAt) < GEO_ENTRY_TTL_MS) continue;
        looked++;
        const geo = await geoLookupFn(sampleIp);
        if (geo && geo.location) {
          await persistIpGeo(rawDb, sampleIp, geo, nowTs);
        } else {
          geoNegCache.set(prefix, nowTs);
        }
      }
    }
    return buildGeoStringMap();
  };
  const pendingUsage = {
    dayUtc: '',
    workerReqs: 0,
    d1Queries: 0,
    rowsRead: 0,
    rowsWritten: 0,
    dbSizeBytes: 0,
    lastFlushedAt: 0,
  };

  const ensurePendingDay = (nowTs) => {
    const { dayUtc } = utcDayInfo(nowTs);
    if (pendingUsage.dayUtc !== dayUtc) {
      pendingUsage.dayUtc = dayUtc;
      pendingUsage.workerReqs = 0;
      pendingUsage.d1Queries = 0;
      pendingUsage.rowsRead = 0;
      pendingUsage.rowsWritten = 0;
      pendingUsage.lastFlushedAt = 0;
    }
    return dayUtc;
  };

  // (Returns the rows it counted as read: a request's own count, for the read budget.)
  const recordD1Meta = (nowTs, meta, kind, rowCount) => {
    ensurePendingDay(nowTs);
    pendingUsage.d1Queries += 1;
    if (meta && typeof meta === 'object') {
      const rr = Number(meta.rows_read);
      const rw = Number(meta.rows_written);
      const sz = Number(meta.size_after);
      if (Number.isFinite(rr) && rr > 0) pendingUsage.rowsRead += rr;
      if (Number.isFinite(rw) && rw > 0) pendingUsage.rowsWritten += rw;
      if (Number.isFinite(sz) && sz > 0) pendingUsage.dbSizeBytes = sz;
      return Number.isFinite(rr) && rr > 0 ? rr : 0;
    }
    if (kind === 'run') {
      pendingUsage.rowsWritten += 1;
      return 0;
    }
    if (rowCount > 0) pendingUsage.rowsRead += rowCount;
    return rowCount > 0 ? rowCount : 0;
  };

  const flushUsageToDb = async (rawDb, nowTs, { force = false } = {}) => {
    if (!rawDb || typeof rawDb.prepare !== 'function') return;
    const dayUtc = ensurePendingDay(nowTs);
    const hasDelta = pendingUsage.workerReqs > 0 || pendingUsage.d1Queries > 0
      || pendingUsage.rowsRead > 0 || pendingUsage.rowsWritten > 0;
    if (!hasDelta) return;
    const shouldFlush = force
      || pendingUsage.workerReqs >= 20
      || pendingUsage.rowsRead >= 20000
      || pendingUsage.rowsWritten >= 25
      || (pendingUsage.lastFlushedAt > 0 ? (nowTs - pendingUsage.lastFlushedAt) >= 60000 : pendingUsage.d1Queries > 0);
    if (!shouldFlush) return;

    const wReqs = pendingUsage.workerReqs;
    const d1Q = pendingUsage.d1Queries;
    const rRead = pendingUsage.rowsRead;
    const rWrite = pendingUsage.rowsWritten;
    const sz = pendingUsage.dbSizeBytes;
    pendingUsage.workerReqs = 0;
    pendingUsage.d1Queries = 0;
    pendingUsage.rowsRead = 0;
    pendingUsage.rowsWritten = 0;
    pendingUsage.lastFlushedAt = nowTs;
    try {
      const res = await rawDb.prepare(UPSERT_DAILY_USAGE_SQL)
        .bind(dayUtc, wReqs, d1Q, rRead, rWrite, sz, nowTs)
        .run();
      if (res?.meta && typeof res.meta === 'object') {
        const rr = Number(res.meta.rows_read);
        const rw = Number(res.meta.rows_written);
        const szAfter = Number(res.meta.size_after);
        if (Number.isFinite(rr) && rr > 0) pendingUsage.rowsRead += rr;
        if (Number.isFinite(rw) && rw > 0) pendingUsage.rowsWritten += rw;
        if (Number.isFinite(szAfter) && szAfter > 0) pendingUsage.dbSizeBytes = szAfter;
        pendingUsage.d1Queries += 1;
      }
    } catch { /* ignore if daily_usage table absent or read-only */ }
  };

  // The month so far, from the meter's daily rows (31 at most), kept in the isolate for ten minutes: the days before
  // today do not change, and today's row is read on its own.
  const MONTH_CACHE_MS = 600_000;
  let monthCache = { key: '', sums: null, fetchedAt: 0 };
  const readMonthBeforeToday = async (rawDb, nowTs) => {
    const { dayUtc } = utcDayInfo(nowTs);
    const mi = utcMonthInfo(nowTs);
    const key = `${mi.monthUtc}|${dayUtc}`;
    if (monthCache.key === key && monthCache.sums && nowTs >= monthCache.fetchedAt && nowTs - monthCache.fetchedAt < MONTH_CACHE_MS) {
      return monthCache.sums;
    }
    let sums = { workerReqs: 0, d1Queries: 0, rowsRead: 0, rowsWritten: 0, days: 0, lastSize: 0 };
    if (rawDb && typeof rawDb.prepare === 'function') {
      try {
        // (with the size the database had at the end of the last day that reported one: a new day's row starts at 0
        // until a write of this isolate reports it, and the storage stages must not read an empty database meanwhile)
        const row = await rawDb.prepare(
          `SELECT COALESCE(SUM(worker_reqs), 0) AS worker_reqs, COALESCE(SUM(d1_queries), 0) AS d1_queries,
                  COALESCE(SUM(rows_read), 0) AS rows_read, COALESCE(SUM(rows_written), 0) AS rows_written, COUNT(*) AS days,
                  (SELECT db_size_bytes FROM daily_usage WHERE day_utc < ? AND db_size_bytes > 0 ORDER BY day_utc DESC LIMIT 1) AS last_size
           FROM daily_usage WHERE day_utc >= ? AND day_utc < ?`
        ).bind(dayUtc, mi.firstDayUtc, dayUtc).first();
        sums = {
          workerReqs: Number(row?.worker_reqs || 0),
          d1Queries: Number(row?.d1_queries || 0),
          rowsRead: Number(row?.rows_read || 0),
          rowsWritten: Number(row?.rows_written || 0),
          days: Number(row?.days || 0),
          lastSize: Number(row?.last_size || 0),
        };
      } catch { /* ignore if daily_usage is absent */ }
    }
    monthCache = { key, sums, fetchedAt: nowTs };
    return sums;
  };

  const readCfUsage = async (rawDb, nowTs, env = {}) => {
    const { dayUtc, resetsAtUtc } = utcDayInfo(nowTs);
    ensurePendingDay(nowTs);
    const plan = planLimits(resolvePlan(env));
    let stored = null;
    if (rawDb && typeof rawDb.prepare === 'function') {
      try {
        stored = await rawDb.prepare(
          'SELECT worker_reqs, d1_queries, rows_read, rows_written, db_size_bytes, updated_at FROM daily_usage WHERE day_utc = ?'
        ).bind(dayUtc).first();
      } catch {
        stored = null;
      }
    }
    const mi = utcMonthInfo(nowTs);
    const before = await readMonthBeforeToday(rawDb, nowTs);
    const rowsRead = Number(stored?.rows_read || 0) + pendingUsage.rowsRead;
    const rowsWritten = Number(stored?.rows_written || 0) + pendingUsage.rowsWritten;
    const workerReqs = Number(stored?.worker_reqs || 0) + pendingUsage.workerReqs;
    const d1Queries = Number(stored?.d1_queries || 0) + pendingUsage.d1Queries;
    const dbSizeBytes = pendingUsage.dbSizeBytes || Number(stored?.db_size_bytes || 0) || before.lastSize;
    const updatedAt = Math.max(Number(stored?.updated_at || 0), nowTs);
    const L = plan.limits;

    const monthSums = {
      rowsRead: before.rowsRead + rowsRead,
      rowsWritten: before.rowsWritten + rowsWritten,
      workerReqs: before.workerReqs + workerReqs,
      d1Queries: before.d1Queries + d1Queries,
    };
    const M = plan.limitsMonthly;
    const month = {
      monthUtc: mi.monthUtc,
      startsAtUtc: mi.startsAtUtc,
      resetsAtUtc: mi.resetsAtUtc,
      // (a calendar month in UTC; Cloudflare's billing month starts on the account's renewal day instead)
      daysCounted: before.days + 1,
      ...monthSums,
      cpuMs: null, // the Worker cannot read its own CPU time; Cloudflare's dashboard has it
      projected: {
        rowsRead: Math.round(projectMonthTotal(monthSums.rowsRead, mi.elapsedFrac)),
        rowsWritten: Math.round(projectMonthTotal(monthSums.rowsWritten, mi.elapsedFrac)),
        workerReqs: Math.round(projectMonthTotal(monthSums.workerReqs, mi.elapsedFrac)),
      },
      pct: M
        ? {
            rowsRead: pct2(monthSums.rowsRead, M.rowsRead),
            rowsWritten: pct2(monthSums.rowsWritten, M.rowsWritten),
            workerReqs: pct2(monthSums.workerReqs, M.workerReqs),
          }
        : null,
    };
    const stage = d1FullUntil > nowTs ? 'full' : storageStage(dbSizeBytes, plan.maxBytes);
    return {
      plan: plan.plan,
      dayUtc,
      resetsAtUtc,
      updatedAt,
      // On the paid plan these are the month's allowances spread over 30 days: today/limits stays the share of a
      // day's pace, so the dashboard's strip and jerk-daily's 90 % rule follow the plan with no change of theirs.
      limits: { ...L },
      limitsMonthly: M ? { ...M } : null,
      today: {
        rowsRead,
        rowsWritten,
        workerReqs,
        d1Queries,
        dbSizeBytes,
      },
      pct: {
        rowsRead: pct2(rowsRead, L.rowsReadDaily),
        rowsWritten: pct2(rowsWritten, L.rowsWrittenDaily),
        workerReqs: pct2(workerReqs, L.workerReqsDaily),
        storage: pct2(dbSizeBytes, L.storageBytes),
      },
      month,
      storage: {
        dbSizeBytes,
        includedBytes: plan.includedBytes,
        maxBytes: plan.maxBytes,
        pctOfMax: pct2(dbSizeBytes, plan.maxBytes),
        stage,
        sampleOthersAtPct: STORAGE_STAGES.sampleAt * 100,
        pauseOthersAtPct: STORAGE_STAGES.pauseOthersAt * 100,
      },
      shedding: sheddingSnapshot(env, nowTs),
      freeLimits: { ...CF_FREE_LIMITS },
    };
  };

  // After a keyed rename or deletion: the kept answers and the kept counts (`count:*`, which kept-count.js takes again
  // from the rows once its row is gone) say what the store held before, so they go. The guard's rows stay
  // (`guard:owner-addr:*`, `guard:owner-addr-epoch`, `guard:owner-pass:*`, `guard:read-rows:*`): they count posts and
  // reads, not rows, and until Sun 13 Dec 2026 one rename made his Spacesheep ids at his address strangers for up to
  // five minutes, gave his ids a new hour's pass through a pause, and reset every isolate's read budget.
  const clearDbCache = async (db) => {
    memCache.clear();
    if (db) {
      try {
        await db.prepare("DELETE FROM cache_snapshots WHERE cache_key NOT LIKE 'guard:%'").run();
      } catch { /* ignore if cache_snapshots table absent */ }
    }
  };

  const isKnownOwnerIp = async (rawDb, clientIp, nowTs) => {
    if (!clientIp || !rawDb || typeof rawDb.prepare !== 'function' || OWNER_DEVICE_IDS.length === 0) {
      return false;
    }
    const cached = ownerIpCache.get(clientIp);
    if (cached && cached.expiresAt > nowTs) {
      return cached.allowed;
    }
    let allowed = false;
    try {
      const placeholders = OWNER_DEVICE_IDS.map(() => '?').join(', ');
      const cutoffTs = Math.max(0, nowTs - OWNER_IP_LOOKBACK_MS);
      const row = await rawDb.prepare(
        `SELECT 1 AS ok FROM devices WHERE device_id IN (${placeholders}) AND last_ip = ? AND COALESCE(last_seen, 0) >= ? LIMIT 1`
      ).bind(...OWNER_DEVICE_IDS, clientIp, cutoffTs).first();
      allowed = !!(row && row.ok);
    } catch {
      allowed = false;
    }
    if (ownerIpCache.size >= 128) {
      const oldest = ownerIpCache.keys().next().value;
      if (oldest !== undefined) ownerIpCache.delete(oldest);
    }
    ownerIpCache.set(clientIp, { allowed, expiresAt: nowTs + OWNER_IP_CACHE_TTL_MS });
    return allowed;
  };

  // ---- The ingest guard's state, per isolate (ingest-guard.js has the rules and their reasons) ----
  // Whose device it is goes by its id alone (OWNER_DEVICE_IDS), never by the address it posts from, for everything the
  // collector enforces: until the review of Sat 12 Dec 2026 one request naming one of his ids made its address his for
  // 30 minutes (here and, through devices.last_ip, in every isolate), and every id from it then had his rates and
  // passed the storage pause. What an address may still grant is below (`isCooperativeOwner`).
  const limiter = createIngestLimiter({ limits });

  // ---- Who is his, for what costs nothing to grant (the shared contract's E, Sat 12 Dec 2026) ----
  // A device counts as his for two COOPERATIVE uses when it posts from an address that one of his listed ids posted
  // from in the last 30 minutes: the X-Telemetry-Sample its answers say (1), and the thinning of its unattended
  // episodes (none). Why an address is safe here and not for the rest: an honest page obeys the sample and a dishonest
  // client ignores it anyway, so granting 1 gives nothing a liar does not take; and thinning trusts the page's own word
  // about attendance, so a client that lies says it was attended and is never thinned either. Neither bounds a flood.
  // What does bound one is ENFORCED (five times the rates, never a 429, a wait of 30 s at most, the pass through a pause
  // of others), and that stays keyed on the listed id alone: his ids are public, so a stranger who names one from
  // address X makes X count as his here, and nowhere else. It matters because his devices mint a new id on each
  // Spacesheep space (each space is an origin of its own), and without it they were sampled and thinned as strangers.
  //
  // Kept by the address, on the collector's own clock, where a stranger can add an address but never move or age his.
  // A post under a listed id notes its address (`addressKey`: an IPv6 /64 is one) in the isolate and, at most every
  // five minutes from each isolate, in D1: a row of cache_snapshots of its own, `guard:owner-addr:<hash of the
  // address>`, whose body is the time the collector received the post (no migration; the address itself is not
  // copied there). An isolate that did not see the post reads that one row by its primary key, at most once a minute
  // for an address, one read shared by the requests that wait on it. The first form (the review of Sat 12 Dec 2026,
  // round 3) read devices.last_ip and last_seen of his twelve ids instead, which three things defeated: any post naming
  // an id rewrites its last_ip; last_seen is the page's own clock kept by MAX, so one post with a ts centuries ahead
  // left a row no later post could make recent again; and the isolate kept 64 addresses, which posts naming his ids
  // from 64 other addresses pushed out. Here the isolate's map is only a cache of D1's rows.
  //
  // What an isolate found not his stays so without a read while no address has become his anywhere: a row of its own,
  // `guard:owner-addr-epoch`, takes the time whenever a row is written for an address whose row held nothing recent
  // (in the same batch, so never one without the other), and an isolate reads it at most once a minute for all its
  // addresses. Without it, past 60 % of the store (where the sample is asked for every stranger) an ingest read its
  // address's row once a minute: 1,079 reads for 1,080 requests of 36 devices in an hour, against 59 before E moved to
  // D1. An address that was his and has aged here is read again whatever the epoch says, since his posts in another
  // isolate keep its row recent without moving the epoch.
  const OWNER_ADDRESS_WINDOW_MS = 30 * 60_000;
  const OWNER_ADDRESS_WRITE_EVERY_MS = 5 * 60_000; // (so in another isolate the window runs 25 to 30 minutes from his last post)
  const OWNER_ADDRESS_RECHECK_MS = 60_000; // how long an isolate takes its last answer, and the epoch, without reading D1
  const OWNER_ADDRESS_MAX_KEYS = 1024;
  const OWNER_EPOCH_KEY = 'guard:owner-addr-epoch';
  // addressKey -> { seen: the newest time a listed id posted from it, as known here; checkedAt: when D1 was last read
  // for it; negative: that read found nothing recent; epochAtCheck: the epoch as known before that read; wroteAt: when
  // this isolate last wrote it }, in order of use
  const ownerAddresses = new Map();
  const ownerAddressReads = new Map(); // addressKey -> the D1 read in flight
  const ownerEpoch = { value: null, readAt: 0, pending: null };
  // The epoch as this isolate knows it, read again after a minute (one read shared by the requests that wait on it);
  // null when D1 did not answer, which no answer kept here can match.
  const readOwnerEpoch = async (db, now) => {
    if (ownerEpoch.readAt > 0 && now >= ownerEpoch.readAt && now - ownerEpoch.readAt < OWNER_ADDRESS_RECHECK_MS) return ownerEpoch.value;
    if (!ownerEpoch.pending) {
      ownerEpoch.pending = (async () => {
        try {
          const row = await db.prepare('SELECT body AS epoch FROM cache_snapshots WHERE cache_key = ?').bind(OWNER_EPOCH_KEY).first();
          return { ok: true, value: Number(row?.epoch) || 0 };
        } catch {
          return { ok: false, value: null };
        }
      })().finally(() => { ownerEpoch.pending = null; });
    }
    const got = await ownerEpoch.pending;
    if (got.ok) {
      ownerEpoch.value = got.value;
      ownerEpoch.readAt = now;
    }
    return got.value;
  };
  const ownerAddressEntry = (key, make = true) => {
    let e = ownerAddresses.get(key);
    if (e) {
      ownerAddresses.delete(key);
      ownerAddresses.set(key, e);
      return e;
    }
    if (!make) return null;
    if (ownerAddresses.size >= OWNER_ADDRESS_MAX_KEYS) {
      const oldest = ownerAddresses.keys().next().value;
      if (oldest !== undefined) ownerAddresses.delete(oldest);
    }
    e = { seen: 0, checkedAt: 0, negative: false, epochAtCheck: null, wroteAt: 0 };
    ownerAddresses.set(key, e);
    return e;
  };
  const ownerAddressRowKey = async (key) => `guard:owner-addr:${(await sha256Hex(`owner-addr|${key}`)).slice(0, 32)}`;
  // (the times are the collector's, every isolate's clock within a second of the others'; a minute ahead is allowed)
  const recentOwnerTime = (seen, now) => seen > 0 && now - seen < OWNER_ADDRESS_WINDOW_MS && seen - now < 60_000;
  const noteOwnerAddress = async (db, ip, now) => {
    const key = addressKey(ip);
    if (!key) return;
    const e = ownerAddressEntry(key);
    e.seen = Math.max(e.seen, now);
    e.negative = false; // (seen here: when it ages, its row is read again, whatever the epoch)
    if (e.wroteAt > 0 && now >= e.wroteAt && now - e.wroteAt < OWNER_ADDRESS_WRITE_EVERY_MS) return;
    const wroteBefore = e.wroteAt;
    e.wroteAt = now; // (before the write, so a second post of his at the same moment does not write it again)
    try {
      const rowKey = await ownerAddressRowKey(key);
      const stmts = [
        // the epoch first, while the address's row still shows whether it held anything recent
        db.prepare(
          `INSERT INTO cache_snapshots (cache_key, body, content_type, created_at, expires_at, data_version)
           SELECT ?, ?, 'text/plain', ?, ?, ''
           WHERE NOT EXISTS (SELECT 1 FROM cache_snapshots WHERE cache_key = ? AND CAST(body AS INTEGER) > ?)
           ON CONFLICT(cache_key) DO UPDATE SET body = excluded.body, created_at = excluded.created_at, expires_at = excluded.expires_at`
        ).bind(OWNER_EPOCH_KEY, String(now), now, now + 365 * 86400_000, rowKey, now - OWNER_ADDRESS_WINDOW_MS),
        db.prepare(
          `INSERT INTO cache_snapshots (cache_key, body, content_type, created_at, expires_at, data_version)
           VALUES (?, ?, 'text/plain', ?, ?, '')
           ON CONFLICT(cache_key) DO UPDATE SET body = excluded.body, created_at = excluded.created_at, expires_at = excluded.expires_at
           WHERE CAST(excluded.body AS INTEGER) > CAST(cache_snapshots.body AS INTEGER)`
        ).bind(rowKey, String(now), now, now + OWNER_ADDRESS_WINDOW_MS),
      ];
      if (typeof db.batch === 'function') await db.batch(stmts);
      else for (const s of stmts) await s.run();
    } catch {
      e.wroteAt = wroteBefore; // (a busy or full D1: his next post tries again)
    }
  };
  const isCooperativeOwner = async (db, deviceId, ip, now) => {
    if (OWNER_DEVICE_ID_SET.has(deviceId)) return true;
    const key = addressKey(ip);
    if (!key) return false;
    const known = ownerAddressEntry(key, false);
    if (known && recentOwnerTime(known.seen, now)) return true;
    if (known && known.checkedAt > 0 && now >= known.checkedAt && now - known.checkedAt < OWNER_ADDRESS_RECHECK_MS) return false;
    const epoch = await readOwnerEpoch(db, now);
    // Found not his by a read, and no address has become his since: still not his (read again within the window at
    // the latest, should an epoch ever be lost).
    if (known && known.negative && epoch !== null && epoch === known.epochAtCheck
        && now >= known.checkedAt && now - known.checkedAt < OWNER_ADDRESS_WINDOW_MS) return false;
    let read = ownerAddressReads.get(key);
    if (!read) {
      // (the epoch the read starts after: one that moves while it is in flight shows as moved next time)
      const epochBefore = epoch;
      read = (async () => {
        try {
          // (its own words, so D1's insights and the tests tell it from the hourly counts' read of the same table)
          const row = await db.prepare('SELECT body AS seen FROM cache_snapshots WHERE cache_key = ?').bind(await ownerAddressRowKey(key)).first();
          return { seen: Number(row?.seen) || 0, epoch: epochBefore };
        } catch {
          return { seen: 0, epoch: null }; // (taken as "not his" for a minute, as an answer would be)
        }
      })().finally(() => ownerAddressReads.delete(key));
      ownerAddressReads.set(key, read);
    }
    const got = await read;
    const e = ownerAddressEntry(key);
    e.seen = Math.max(e.seen, got.seen);
    e.checkedAt = now;
    e.epochAtCheck = got.epoch;
    e.negative = !recentOwnerTime(e.seen, now);
    return !e.negative;
  };
  const shedCounters = createShedCounters(typeof nowFn === 'function' ? nowFn() : Date.now());
  let d1FullUntil = 0; // after "Exceeded maximum DB size": others are paused for ten minutes without touching D1
  let lastOthersSample = 1;
  let guardUsage = { dayUtc: '', row: null, fetchedAt: 0 };
  // Counts every isolate shares, by the hour, in D1: a row of cache_snapshots under its own key (which no read of a
  // kept answer asks for), so no migration. Each isolate reads the row again at most every 15 s and adds what it has
  // counted since; it writes what it has counted when `flushAt` of it has gathered or 15 s have passed (each
  // addition at once, with flushAt 0). What his ids have passed of a pause (ownerPass), and the rows read afresh
  // without the write key (readRows, the read budget's cap of every isolate: read-guard.js).
  const createHourCount = (prefix, { flushAt = 0 } = {}) => {
    let st = { key: '', n: 0, local: 0, pending: 0, fetchedAt: 0, wroteAt: 0 };
    const keyOf = (ts) => `${prefix}:${Math.floor(ts / 3600_000)}`;
    const roll = (ts) => {
      const key = keyOf(ts);
      if (st.key !== key) st = { key, n: 0, local: 0, pending: 0, fetchedAt: 0, wroteAt: ts };
      return key;
    };
    return {
      async read(db, ts) {
        const key = roll(ts);
        if (st.fetchedAt === 0 || ts < st.fetchedAt || ts - st.fetchedAt >= 15_000) {
          try {
            const row = await db.prepare('SELECT body FROM cache_snapshots WHERE cache_key = ?').bind(key).first();
            const stored = Number(row?.body);
            // The stored count holds every isolate's writes, this one's included; what it has not written stays local.
            if (row && Number.isFinite(stored)) st = { ...st, n: stored, local: st.pending };
          } catch { /* the isolate's own count stands */ }
          st.fetchedAt = ts;
        }
        return st.n + st.local;
      },
      async add(db, ts, amount) {
        if (!(amount > 0)) return;
        const key = roll(ts);
        st.local += amount;
        st.pending += amount;
        if (st.pending < flushAt && ts - st.wroteAt < 15_000) return;
        const n = st.pending;
        st.pending = 0;
        st.wroteAt = ts;
        try {
          await db.prepare(
            `INSERT INTO cache_snapshots (cache_key, body, content_type, created_at, expires_at, data_version)
             VALUES (?, ?, 'text/plain', ?, ?, '')
             ON CONFLICT(cache_key) DO UPDATE SET body = CAST(CAST(cache_snapshots.body AS INTEGER) + ? AS TEXT)`
          ).bind(key, String(n), ts, (Math.floor(ts / 3600_000) + 1) * 3600_000, n).run();
        } catch { /* a full database takes no count; the isolate's own stands */ }
      },
      peek(ts) {
        return st.key === keyOf(ts) ? st.n + st.local : 0;
      },
    };
  };
  const ownerPass = createHourCount('guard:owner-pass');
  const readRows = createHourCount('guard:read-rows', { flushAt: 20_000 });
  const rowBudget = createReadBudget(readBudget);
  const manualSample = (env) => {
    const raw = env?.SAMPLE_OTHERS;
    if (raw === undefined || raw === null || String(raw).trim() === '') return 1;
    const v = Number(raw);
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
  };
  // The month's rows written so far (the paid plan's dear unit), and the database's size: today's meter row once a
  // minute, the days before it once in ten minutes, and this isolate's own count since its last flush.
  const readGuardUsage = async (db, nowTs, plan) => {
    const { dayUtc } = utcDayInfo(nowTs);
    if (guardUsage.dayUtc !== dayUtc || nowTs < guardUsage.fetchedAt || nowTs - guardUsage.fetchedAt >= 60_000) {
      let row = null;
      try {
        row = await db.prepare('SELECT rows_written, db_size_bytes FROM daily_usage WHERE day_utc = ?').bind(dayUtc).first();
      } catch { row = null; }
      guardUsage = { dayUtc, row, fetchedAt: nowTs };
    }
    const before = await readMonthBeforeToday(db, nowTs);
    const todayWritten = Number(guardUsage.row?.rows_written || 0) + pendingUsage.rowsWritten;
    const dbSizeBytes = pendingUsage.dbSizeBytes || Number(guardUsage.row?.db_size_bytes || 0) || before.lastSize;
    if (plan.period === 'month') {
      return {
        dbSizeBytes,
        periodWritten: before.rowsWritten + todayWritten,
        elapsedFrac: utcMonthInfo(nowTs).elapsedFrac,
        included: plan.limitsMonthly.rowsWritten,
      };
    }
    const dayStart = Date.parse(`${dayUtc}T00:00:00Z`);
    return {
      dbSizeBytes,
      periodWritten: todayWritten,
      elapsedFrac: Math.min(1, Math.max(0, (nowTs - dayStart) / 86400_000)),
      included: plan.limits.rowsWrittenDaily,
    };
  };

  // The fixed rules are written into every answer that carries the usage (/api/usage, /api/health, the summary) from
  // a copy JSON.parse makes afresh: V8 serialises a whole answer on its slow path once it meets a frozen array
  // (THIN_RULES.watched, the hosts of INGEST_ORIGIN_RULES) or a string it has since interned (the tailnet's block,
  // joined at load). Measured Sun 13 Dec 2026 on the scale test's week: the summary took 2.1 ms to serialise with the
  // rules spread from the constants and 1.4 without them, the cost of each summary, health or usage answer.
  const sheddingSnapshot = (env, nowTs) => {
    const fixed = JSON.parse(FIXED_RULES_JSON);
    return {
      rules: {
        caps: fixed.caps,
        originRules: fixed.originRules,
        rateLimits: {
          deviceRequestsPerMin: limits.deviceRequests.rate,
          deviceRequestsBurst: limits.deviceRequests.burst,
          deviceEpisodesPer10Min: limits.deviceEpisodes.rate,
          addressRequestsPerMin: limits.addressRequests.rate,
          ownerFactor: limits.ownerFactor,
          abuseFactor: limits.abuseFactor,
          ownerPausePassPerHour: OWNER_PAUSE_PASS_PER_HOUR,
        },
        sampleOthers: manualSample(env),
        sampleRules: fixed.sampleRules,
        thinRules: fixed.thinRules,
        retryAfterSec: fixed.retryAfterSec,
        othersPausedUntil: d1FullUntil > nowTs ? new Date(d1FullUntil).toISOString() : null,
        lastOthersSample,
        // what his ids passed of a pause this hour, as this isolate last read it (the count itself is in D1)
        ownerPassThisHour: ownerPass.peek(nowTs),
        readBudget: {
          address: { ...readBudget.address },
          allHourRows: rowBudget.allHourRows(planLimits(resolvePlan(env)).limits.rowsReadDaily),
        },
      },
      // (counted in this isolate since it started; another isolate keeps its own)
      counters: shedCounters.snapshot(),
      limiterKeys: limiter.size(),
      singleFlight: flights.stats(),
      // reads made afresh without the key: started, refused (an address's budget, or every isolate's hour), kept answers
      // given instead, rows spent; and the rows every isolate has read so this hour, as this isolate last read them
      readBudget: { ...rowBudget.snapshot(), allThisHour: readRows.peek(nowTs) },
    };
  };

  /** The per-request face of the guard: closures over the isolate's state and this request's env and db. */
  const guardFor = (env, db) => {
    const plan = planLimits(resolvePlan(env));
    // One of his ids is asked to wait RETRY_AFTER_SEC.ownerMax at most, whatever the answer (ingest-guard.js says why).
    const waitSec = (sec, owner) => (owner ? Math.min(RETRY_AFTER_SEC.ownerMax, sec) : sec);
    const shedAnswer = (v, sample, now) => {
      if (v.abuse) {
        shedCounters.bump('rateAbuse', now);
        return ingestAnswer({ ok: false, shed: 'rate', error: 'far over the rate: wait Retry-After seconds' }, 429, { sample, retryAfterSec: v.retryAfterSec });
      }
      shedCounters.bump('rate', now);
      return ingestAnswer({ ok: true, inserted: 0, shed: 'rate' }, 202, { sample, retryAfterSec: v.retryAfterSec });
    };
    return {
      originAllowed: (origin) => isAllowedIngestOrigin(origin),
      shed: (kind, now) => shedCounters.bump(kind, now),
      episodesCut: (n, now) => shedCounters.noteEpisodesCut(n, now),
      swipesCut: (n, now) => shedCounters.noteSwipesCut(n, now),
      beforeBody({ ip, now }) {
        const v = limiter.takeAddress({ now, address: ip });
        if (v.ok) return null;
        // A 202 (never a 429: his devices may be behind the address) with no sample: before the body is read nobody
        // knows whose device it is, so the page keeps the share it has.
        shedCounters.bump('addressRate', now);
        return ingestAnswer({ ok: true, inserted: 0, shed: 'rate' }, 202, { sample: null, retryAfterSec: v.retryAfterSec });
      },
      async afterParse({ deviceId, episodes, ip, now }) {
        // His by the id alone for all that is enforced; its buckets are the id's at this address, so a stranger naming
        // it spends their own.
        const owner = OWNER_DEVICE_ID_SET.has(deviceId);
        if (owner) await noteOwnerAddress(db, ip, now);
        const v = limiter.takeDevice({ now, deviceId, address: ip, episodes, owner });
        // His for the sample and the thinning (isCooperativeOwner): asked only when the answer would change something.
        let coop = owner ? true : null;
        const isCoop = async () => {
          if (coop === null) coop = await isCooperativeOwner(db, deviceId, ip, now);
          return coop;
        };

        // What pauses other people's devices (a full database, the storage at 90 %, SAMPLE_OTHERS=0), and their share.
        let sample = 1;
        let pause = null;
        if (d1FullUntil > now) {
          pause = 'd1-full';
        } else {
          const u = await readGuardUsage(db, now, plan);
          const d = decideSample({
            owner: false,
            manual: manualSample(env),
            dbSizeBytes: u.dbSizeBytes,
            dbMaxBytes: plan.maxBytes,
            monthRowsWritten: u.periodWritten,
            monthElapsedFrac: u.elapsedFrac,
            includedRowsWritten: u.included,
            pauseAt: STORAGE_STAGES.pauseOthersAt,
            sampleAt: STORAGE_STAGES.sampleAt,
          });
          lastOthersSample = d.sample;
          if (d.pause) pause = d.reasons.includes('storage-paused') ? 'storage' : 'manual';
          else sample = d.sample;
        }
        // The sample a device at his address is told is his: 1 (a pause still pauses it, with that sample).
        if ((pause || sample < 1) && (await isCoop())) sample = 1;
        else if (pause) sample = 0;
        const verdict = { owner, sample, isCoop };
        if (!v.ok) return { ...verdict, response: shedAnswer(v, sample, now) };
        if (pause && owner) {
          // His ids pass, but only so far: they are public, and a stranger naming one would pass too.
          if (await ownerPass.read(db, now) + episodes <= OWNER_PAUSE_PASS_PER_HOUR) return { ...verdict, passing: true };
          shedCounters.bump('ownerPassSpent', now);
          return {
            ...verdict,
            response: ingestAnswer({ ok: true, inserted: 0, shed: 'owner-pass-spent', paused: pause }, 202, { sample: 1, retryAfterSec: RETRY_AFTER_SEC.ownerMax }),
          };
        }
        if (pause) {
          // Sample 0 only ever goes with a Retry-After (the shared contract's B), and never to one of his.
          shedCounters.bump(pause === 'storage' ? 'storagePaused' : pause === 'd1-full' ? 'd1Full' : 'manualPaused', now);
          return {
            ...verdict,
            response: ingestAnswer({ ok: true, inserted: 0, shed: pause }, 202, { sample, retryAfterSec: RETRY_AFTER_SEC.storagePaused }),
          };
        }
        if (sample < 1) shedCounters.noteSampled();
        return verdict;
      },
      /**
       * Which of the accepted items to store (THIN_RULES): `{ keep: boolean[], thinned, before: number[] }`, `before[i]`
       * the device's episodes thinned since its last kept one, carried by kept item i (the limiter's thinUnattended).
       */
      async thin({ deviceId, ip, now, items, verdict }) {
        const unattended = items.map((it) => isUnattendedEpisode({ tx: it.tx, primaryAction: it.episode?.primary_action }));
        // Nothing can be thinned unless the device is busy (THIN_RULES), so only then is whose device it is asked; what
        // was thinned before is handed on to the kept items either way.
        let thin = unattended.some(Boolean)
          && limiter.episodesLastHour({ now, deviceId, address: ip }) + items.length > THIN_RULES.busyDeviceEpisodesPerHour;
        if (thin && (verdict?.isCoop ? await verdict.isCoop() : OWNER_DEVICE_ID_SET.has(deviceId))) thin = false;
        const t = limiter.thinUnattended({ now, deviceId, address: ip, unattended, thin });
        shedCounters.noteThinned(t.thinned, now);
        return t;
      },
      unattachThinned({ deviceId, ip, n }) {
        limiter.unattachThinned({ deviceId, address: ip, n });
      },
      async kept({ deviceId, episodes, ip, now, passing = false }) {
        limiter.noteEpisodes({ now, deviceId, address: ip, episodes });
        if (passing) await ownerPass.add(db, now, episodes);
      },
      /**
       * A write that D1 refused. Nothing stored (`ids` empty): busy and full are shed on purpose, 202 with the wait;
       * any other error is a 500 with the wait and no sample (the page reads the sample from 2xx and 429 answers only).
       * The episodes stored and only their swipes refused: a 200, since what the page counts as sent is what was
       * stored, with the same wait, and with what the request's answer says of the episodes stored (`stored`: the
       * episodes cut before them).
       */
      async d1Failed(err, { now, verdict = {}, inserted = 0, ids = [], stored = {} }) {
        const owner = !!verdict.owner;
        let sample = verdict.sample ?? 1;
        const kind = classifyD1Error(err);
        let retryAfterSec = waitSec(RETRY_AFTER_SEC.other, owner);
        if (kind === 'busy') {
          shedCounters.bump('d1Busy', now);
          retryAfterSec = waitSec(RETRY_AFTER_SEC.d1Busy, owner);
        } else if (kind === 'full') {
          shedCounters.bump('d1Full', now);
          d1FullUntil = now + 10 * 60_000;
          // Others are paused from now: sample 0 with the wait, but 1 to a device of his (isCooperativeOwner).
          const coop = owner || (verdict.isCoop ? await verdict.isCoop() : false);
          sample = coop ? 1 : 0;
          retryAfterSec = waitSec(RETRY_AFTER_SEC.full, owner);
        } else {
          shedCounters.bump('d1Other', now);
        }
        const why = `d1-${kind}`;
        if (inserted > 0) {
          return ingestAnswer({ ok: true, inserted, swipesInserted: 0, ids, swipesShed: why, ...stored }, 200, { sample, retryAfterSec });
        }
        if (kind !== 'other') return ingestAnswer({ ok: true, inserted: 0, shed: why }, 202, { sample, retryAfterSec });
        const msg = err instanceof Error ? err.message : String(err || 'internal error');
        return ingestAnswer({ ok: false, error: msg, inserted: 0 }, 500, { sample: null, retryAfterSec });
      },
    };
  };

  const withLiveNoStore = (headers) => {
    const out = headers.filter(([k]) => k.toLowerCase() !== 'cache-control');
    out.push(['Cache-Control', 'no-store']);
    return out;
  };

  // Who asks, by request (set in fetch): the address, whether the write key came, the rows D1 has read for it so far,
  // and every isolate's hourly cap of rows read without the key. A WeakMap, so nothing outlives the request.
  const askers = new WeakMap();
  // May this read be made afresh? Every isolate's hour first (a row of D1, read at most every 15 s), then the address.
  const startRead = async (db, ts, asker, path, heavy) => {
    if (asker.hourCap > 0 && (await readRows.read(db, ts)) >= asker.hourCap) {
      rowBudget.note('refusedAll');
      const toNextHour = Math.ceil((3600_000 - (ts % 3600_000)) / 1000);
      return { ok: false, which: 'all', retryAfterSec: Math.max(1, Math.min(readBudget.retryAfterMaxSec, toNextHour)) };
    }
    return rowBudget.start({ now: ts, address: asker.address, path, heavy });
  };
  const endRead = async (db, ts, asker, path, reserved, rows) => {
    rowBudget.settle({ now: ts, address: asker.address, path, reserved, rows });
    await readRows.add(db, ts, rows);
  };

  const serveCachedGet = async (
    request,
    url,
    db,
    ctx,
    key,
    fn,
    {
      allowEdgeCache = true,
      allowD1Snapshot = true,
      effectiveTtlMs = ttlMs,
      minRecomputeMs = 0,
      heavy = false,
      keyed = false,
      cacheQs = null,
      keyUrl = url, // the words the answer is kept by (a heavy read's canonical question), for the D1 snapshot's rules
    } = {}
  ) => {
    const isLive = url.searchParams.has('_live');
    // A heavy read is made afresh only when the write key comes with `_fresh` (read-guard.js); a light one by
    // `_fresh` alone, as before.
    const bypass = effectiveTtlMs <= 0 || (heavy ? (keyed && asksFresh(url)) : url.searchParams.has('_fresh'));
    const nowTs = typeof nowFn === 'function' ? nowFn() : Date.now();
    const prevHit = memCache.get(key);
    // A heavy answer stands this long whatever arrives meanwhile: an ingest does not cut it short.
    const holdMs = heavy ? minRecomputeMs : 0;
    const edgeUrl = `${url.origin}${url.pathname}${cacheQs !== null ? cacheQs : canonicalSearch(url)}`;
    const cacheKey = (!isLive && allowEdgeCache && typeof caches !== 'undefined' && caches?.default)
      ? new Request(edgeUrl, { method: 'GET' })
      : null;
    const useD1Snap = effectiveTtlMs > 0 && isPersistableSnapshotKey(keyUrl, allowD1Snapshot);
    const tagged = (entry, tag) => {
      const base = (isLive ? withLiveNoStore(entry.headers) : entry.headers).filter(([k]) => k.toLowerCase() !== 'x-telemetry-cache');
      return new Response(entry.body, { status: entry.status, headers: [...base, ['X-Telemetry-Cache', tag]] });
    };

    if (!bypass && !isLive) {
      if (prevHit && !prevHit.invalidated && prevHit.expiresAt > nowTs) {
        return new Response(prevHit.body, { status: prevHit.status, headers: prevHit.headers });
      }
      if (cacheKey) {
        try {
          const edgeHit = await caches.default.match(cacheKey);
          if (edgeHit) return edgeHit;
        } catch { /* ignore edge cache read error */ }
      }
    }
    // The dashboard's live refresh (every 30 s) inside a heavy answer's age reads no row at all.
    if (!bypass && isLive && heavy && prevHit && !prevHit.invalidated && minRecomputeMs > 0 && (nowTs - prevHit.storedAt) < minRecomputeMs) {
      return tagged(prevHit, 'mem-live');
    }
    // The light reads keep their old ways (a recompute of their own each time they miss).
    if (!heavy || bypass) return recompute();
    // Another request of this isolate is making this answer: give the last one, or wait for the new one.
    if (flights.isRunning(key)) {
      if (prevHit && (nowTs - prevHit.storedAt) < staleGraceMs) {
        flights.noteShared();
        return tagged(prevHit, 'stale-while-revalidate');
      }
      const startGen = prevHit ? prevHit.gen : 0;
      const got = await waitForAnswer({
        read: () => {
          const e = memCache.get(key);
          return e && e.gen > startGen ? e : null;
        },
        isRunning: () => flights.isRunning(key),
        sleep,
      });
      if (got) {
        flights.noteShared();
        return tagged(got, 'single-flight');
      }
    }
    flights.begin(key);
    try {
      return await recompute();
    } finally {
      flights.end(key);
    }

    async function recompute() {
    // Layer 3: Global cross-PoP D1 snapshot cache (3 rows read instead of 50k-100k+ on PoP/isolate miss).
    let d1Snap = null;
    let curVersion = '';
    if (useD1Snap) {
      const [snapRow, verStr] = await Promise.all([
        !bypass ? readD1Snapshot(db, key) : Promise.resolve(null),
        readD1DataVersion(db),
      ]);
      d1Snap = snapRow;
      curVersion = verStr;

      // In live dashboard mode (_live=1), validate memCache against curVersion first (0 heavy SQL scans if unchanged).
      if (isLive && !bypass && prevHit && !prevHit.invalidated) {
        const memVerOk = !curVersion || !prevHit.dataVersion || prevHit.dataVersion === curVersion;
        const memWithinCooldown = minRecomputeMs > 0 && (nowTs - prevHit.storedAt) < minRecomputeMs;
        const memMaxAge = unchangedSnapshotMaxAgeMs(keyUrl, effectiveTtlMs);
        if ((memVerOk && (nowTs - prevHit.storedAt) < memMaxAge) || memWithinCooldown) {
          return new Response(prevHit.body, {
            status: prevHit.status,
            headers: [...withLiveNoStore(prevHit.headers), ['X-Telemetry-Cache', 'mem-live']],
          });
        }
      }

      if (!bypass && d1Snap) {
        const snapExpiresAt = Number(d1Snap.expires_at || 0);
        const snapCreatedAt = Number(d1Snap.created_at || 0);
        const versionKnown = !!curVersion && !!d1Snap.data_version;
        const versionMatches = !versionKnown || d1Snap.data_version === curVersion;
        const withinCooldown = minRecomputeMs > 0 && (nowTs - snapCreatedAt) < minRecomputeMs;
        const unchangedOk = versionKnown
          && d1Snap.data_version === curVersion
          && (nowTs - snapCreatedAt) < unchangedSnapshotMaxAgeMs(keyUrl, effectiveTtlMs);
        if ((versionMatches && (snapExpiresAt > nowTs || unchangedOk)) || withinCooldown) {
          const effTtlSec = Math.max(1, Math.floor(effectiveTtlMs / 1000));
          const remMs = snapExpiresAt > nowTs ? Math.min(effectiveTtlMs, snapExpiresAt - nowTs) : effectiveTtlMs;
          const headers = [
            ['Content-Type', d1Snap.content_type || 'application/json; charset=utf-8'],
            ...Object.entries(CORS_HEADERS),
            ['Cache-Control', isLive ? 'no-store' : `public, max-age=${effTtlSec}, stale-while-revalidate=${effTtlSec * 2}`],
            ['X-Telemetry-Cache', 'd1-snapshot'],
          ];
          putMem(key, {
            body: d1Snap.body,
            status: 200,
            headers,
            storedAt: snapCreatedAt || nowTs,
            expiresAt: nowTs + Math.max(5000, remMs),
            holdUntil: holdMs > 0 ? (snapCreatedAt || nowTs) + holdMs : 0,
            dataVersion: curVersion || d1Snap.data_version || '',
          });
          if (cacheKey) {
            try {
              const putPromise = caches.default.put(cacheKey, new Response(d1Snap.body, { status: 200, headers }));
              if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(putPromise);
            } catch { /* ignore edge cache write error */ }
          }
          return new Response(d1Snap.body, { status: 200, headers });
        }
      }
    } else if (isLive && !bypass && prevHit && !prevHit.invalidated && prevHit.expiresAt > nowTs) {
      return new Response(prevHit.body, {
        status: prevHit.status,
        headers: withLiveNoStore(prevHit.headers),
      });
    }

    // The budget (read-guard.js): what is made afresh without the write key is paid for, in the rows D1 says it read,
    // by its address and by every isolate's hour. Past either: the answer kept for this question, or a 503.
    const asker = askers.get(request) || null;
    let make = fn;
    if (asker && !keyed && !(await asker.hasKey())) {
      // (the estimate of what a read costs is kept by route: one episode's path names its id)
      const route = url.pathname.startsWith('/api/episodes/') ? '/api/episodes/:id' : url.pathname;
      const ticket = await startRead(db, nowTs, asker, route, heavy);
      if (!ticket.ok) return budgetAnswer(ticket);
      let reserved = ticket.reserved;
      make = async () => {
        const before = asker.rows;
        try {
          return await fn();
        } finally {
          await endRead(db, nowTs, asker, route, reserved, asker.rows - before);
          reserved = 0;
        }
      };
    }

    let entry = null;
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await make();
        const body = await res.text();
        let headers = [...res.headers.entries()];
        if (res.status === 200) {
          if (isLive) {
            headers = withLiveNoStore(headers);
          } else if (allowEdgeCache && effectiveTtlMs > 0 && !bypass) {
            const hasCc = headers.some(([k]) => k.toLowerCase() === 'cache-control');
            if (!hasCc) {
              const effTtlSec = Math.max(1, Math.floor(effectiveTtlMs / 1000));
              headers.push(['Cache-Control', `public, max-age=${effTtlSec}, stale-while-revalidate=${effTtlSec * 2}`]);
            }
          }
        }
        entry = { body, status: res.status, headers, staleFallback: false };
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err || '');
        const isOverloaded = /overloaded|too many resources|busy|locked|exceeded.*limit|daily.*limit/i.test(msg);
        if (isOverloaded) {
          if (prevHit && (nowTs - prevHit.storedAt) < staleGraceMs) {
            entry = {
              body: prevHit.body,
              status: prevHit.status,
              headers: [...prevHit.headers, ['X-Telemetry-Stale', '1']],
              staleFallback: true,
            };
            break;
          }
          if (d1Snap && (nowTs - Number(d1Snap.created_at || 0)) < staleGraceMs) {
            entry = {
              body: d1Snap.body,
              status: 200,
              headers: [
                ['Content-Type', d1Snap.content_type || 'application/json; charset=utf-8'],
                ...Object.entries(CORS_HEADERS),
                ['X-Telemetry-Stale', '1'],
              ],
              staleFallback: true,
            };
            break;
          }
        }
        if (attempt === 0 && isOverloaded) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        throw err;
      }
    }
    if (!entry) throw lastErr || new Error('failed to build response');

    if (entry.status === 200 && effectiveTtlMs > 0 && !entry.staleFallback) {
      const expiresAt = nowTs + effectiveTtlMs;
      putMem(key, {
        body: entry.body,
        status: entry.status,
        headers: entry.headers,
        storedAt: nowTs,
        expiresAt,
        holdUntil: holdMs > 0 ? nowTs + holdMs : 0,
        dataVersion: curVersion,
      });
      if (cacheKey && !bypass) {
        try {
          const putPromise = caches.default.put(
            cacheKey,
            new Response(entry.body, { status: entry.status, headers: entry.headers })
          );
          if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(putPromise);
        } catch { /* ignore edge cache write error */ }
      }
      if (useD1Snap) {
        const ctHeader = entry.headers.find(([k]) => k.toLowerCase() === 'content-type');
        const contentType = ctHeader ? ctHeader[1] : 'application/json; charset=utf-8';
        const writePromise = writeD1Snapshot(db, key, entry.body, contentType, nowTs, expiresAt, curVersion, staleGraceMs);
        if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(writePromise);
        else await writePromise;
      }
    }
    return new Response(entry.body, { status: entry.status, headers: entry.headers });

    function budgetAnswer(ticket) {
      let kept = null;
      if (prevHit && (nowTs - prevHit.storedAt) < staleGraceMs) {
        kept = { body: prevHit.body, status: prevHit.status, headers: prevHit.headers };
      } else if (d1Snap && (nowTs - Number(d1Snap.created_at || 0)) < staleGraceMs) {
        kept = {
          body: d1Snap.body,
          status: 200,
          headers: [['Content-Type', d1Snap.content_type || 'application/json; charset=utf-8'], ...Object.entries(CORS_HEADERS)],
        };
      }
      if (kept) {
        rowBudget.note('keptAnswers');
        const base = kept.headers.filter(([k]) => !/^(cache-control|x-telemetry-cache|x-telemetry-stale)$/i.test(k));
        return new Response(kept.body, {
          status: kept.status,
          headers: [...base, ['Cache-Control', 'no-store'], ['X-Telemetry-Cache', 'budget-kept'], ['X-Telemetry-Stale', '1']],
        });
      }
      return jsonResponse(
        { ok: false, busy: true, error: `reads made afresh without the key are spent (${ticket.which === 'all' ? 'every reader, this hour' : 'this address'}); retry after ${ticket.retryAfterSec} s` },
        503,
        { 'Retry-After': String(ticket.retryAfterSec), 'Cache-Control': 'no-store' }
      );
    }
    }
  };

  return {
    async fetch(request, env = {}, ctx = null) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      const url = new URL(request.url);
      const path = url.pathname;
      const now = typeof nowFn === 'function' ? nowFn() : Date.now();
      const rawDb = env?.DB;

      if (request.method === 'POST' && path === '/api/auth') {
        const expectedPassHash = resolveExpectedPassHash(env);
        const ct = (request.headers.get('content-type') || '').toLowerCase();
        let submittedPassword = '';
        let isJsonBody = ct.includes('application/json');
        try {
          const rawText = await request.text();
          if (isJsonBody) {
            const parsed = JSON.parse(rawText || '{}');
            submittedPassword = typeof parsed?.password === 'string' ? parsed.password : '';
          } else {
            const params = new URLSearchParams(rawText);
            submittedPassword = params.get('password') || '';
          }
        } catch {
          submittedPassword = '';
        }
        const accept = (request.headers.get('accept') || '').toLowerCase();
        const wantsJson = isJsonBody || accept.includes('application/json');
        const submittedHash = submittedPassword ? await sha256Hex(submittedPassword) : '';
        if (submittedHash && constantTimeEqual(submittedHash, expectedPassHash)) {
          const token = await createAuthToken(expectedPassHash, now);
          const isHttps = url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
          const setCookie = makeAuthCookieHeader(token, isHttps);
          if (wantsJson) {
            return new Response(JSON.stringify({ ok: true }), {
              status: 200,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store',
                'Set-Cookie': setCookie,
              },
            });
          }
          return new Response(null, {
            status: 303,
            headers: {
              Location: '/',
              'Cache-Control': 'no-store',
              'Set-Cookie': setCookie,
            },
          });
        }
        if (wantsJson) {
          return new Response(JSON.stringify({ ok: false, error: 'Invalid password' }), {
            status: 401,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          });
        }
        return new Response(renderLoginGateHtml('Incorrect password.'), {
          status: 401,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'private, no-store',
          },
        });
      }

      const isApiRoute =
        path === '/api/health' ||
        path === '/api/usage' ||
        path === '/api/ingest' ||
        path === '/log' ||
        path === '/api/summary' ||
        path === '/api/episodes' ||
        path === '/api/swipes' ||
        path === '/api/swipes/corpus' ||
        path === '/reports' ||
        path.startsWith('/api/episodes/') ||
        path === '/api/export' ||
        path === '/agent.json' ||
        path === '/agent.md' ||
        path === '/llms.txt' ||
        path === '/api/agent' ||
        path.startsWith('/api/devices/');

      if (isApiRoute && !rawDb) {
        // (an ingest answer asks for a wait, as every server error of the ingest route does)
        const ingestRoute = path === '/api/ingest' || path === '/log';
        return ingestRoute
          ? ingestAnswer({ ok: false, db: 'error', error: 'D1 binding DB is missing' }, 500, { sample: null, retryAfterSec: RETRY_AFTER_SEC.other })
          : jsonResponse({ ok: false, db: 'error', error: 'D1 binding DB is missing' }, 500);
      }

      ensurePendingDay(now);
      pendingUsage.workerReqs += 1;
      // Who asks, for the read budget (read-guard.js); the metered db counts the rows this request has read.
      let keyCheck = null;
      const asker = {
        address: extractClientIp(request),
        hasKey: () => keyCheck || (keyCheck = carriesWriteKey(request, env)),
        rows: 0,
        hourCap: rowBudget.allHourRows(planLimits(resolvePlan(env)).limits.rowsReadDaily),
      };
      askers.set(request, asker);
      const db = rawDb
        ? wrapMeteredDb(rawDb, (meta, kind, cnt) => { asker.rows += recordD1Meta(now, meta, kind, cnt); })
        : null;
      const scheduleUsageFlush = async (force = false) => {
        if (!rawDb) return;
        const p = flushUsageToDb(rawDb, now, { force });
        if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
        else await p;
      };

      try {
        const isGetOrHead = request.method === 'GET' || request.method === 'HEAD';
        const finalize = async (res) => {
          await scheduleUsageFlush(false);
          return request.method === 'HEAD' ? new Response(null, { status: res.status, headers: res.headers }) : res;
        };
        const normQs = canonicalSearch(url);
        const resolveGeoMap = (ips, t) => resolveGeoMapForIps(rawDb, ips, t);
        const usageFor = (t) => readCfUsage(rawDb, t, env);
        // A heavy read is kept, and made, by its canonical question (read-guard.js): its handler is given those words.
        // With the write key it is answered as asked; the key is hashed only when that could differ (`_fresh`, or a
        // word the endpoint does not read).
        const heavyKey = async (spec) => {
          const { qs, ignored } = canonicalHeavyQuery(url, spec, { now });
          const keyed = (asksFresh(url) || ignored.length > 0) ? await asker.hasKey() : false;
          return { keyed, qs: keyed ? normQs : qs, askUrl: keyed ? url : new URL(`${url.origin}${url.pathname}${qs}`) };
        };

        if (isGetOrHead && path === '/api/health') {
          const hk = await heavyKey(heavyReadSpec(path));
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `v6:health:${url.host}`,
            () => handleHealth(db, now, usageFor),
            // (it counts both tables whole, 23,000 rows: five minutes; /api/usage has the day's reads for four rows)
            {
              effectiveTtlMs: Number.isFinite(cacheTtlMs) ? ttlMs : (ttlMs > 0 ? 300000 : 0),
              minRecomputeMs: ttlMs > 0 ? 300000 : 0,
              heavy: true,
              keyed: hk.keyed,
              cacheQs: hk.qs,
              keyUrl: hk.askUrl,
            }
          ));
        }

        if (isGetOrHead && path === '/api/usage') {
          const usage = await usageFor(now);
          return await finalize(jsonResponse(usage, 200, { 'Cache-Control': 'public, max-age=30' }));
        }

        if (request.method === 'POST' && (path === '/api/ingest' || path === '/log')) {
          const preWriteCount = pendingUsage.rowsWritten;
          const geoPersistPromises = [];
          const seen = { owner: false };
          const res = await handleIngest(request, db, now, {
            guard: guardFor(env, db),
            seen,
            burstDedupeMap,
            burstDedupeMs: dedupeMs,
            resolveCachedLocation: (ip) => lookupApproxLocation(buildGeoStringMap(), ip),
            onGeoObserved: (ip, geo) => {
              const p = persistIpGeo(rawDb, ip, geo, now);
              if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
              else geoPersistPromises.push(p);
            },
            onIngested: ({ deviceIds, clientIp }) => {
              // Mark memCache entries invalidated rather than deleting so stale bodies remain available on D1 overload.
              // A heavy answer inside its age stands (read-guard.js): ingest no longer cuts it short.
              for (const entry of memCache.values()) {
                if (entry.holdUntil > now) continue;
                entry.expiresAt = 0;
                entry.invalidated = true;
              }
              if (clientIp && Array.isArray(deviceIds) && deviceIds.some((id) => OWNER_DEVICE_ID_SET.has(id))) {
                ownerIpCache.set(clientIp, { allowed: true, expiresAt: now + OWNER_IP_CACHE_TTL_MS });
              }
            },
          }).catch((err) => {
            // Any other server error: a 500 that asks for a wait (the shared contract's B), 30 s at most for one of his
            // ids, and no sample. (The page counts it a failure; the old transport closes after three.)
            shedCounters.bump('d1Other', now);
            return ingestAnswer(
              { ok: false, error: err instanceof Error ? err.message : 'internal error' },
              500,
              { sample: null, retryAfterSec: seen.owner ? RETRY_AFTER_SEC.ownerMax : RETRY_AFTER_SEC.other }
            );
          });
          if (geoPersistPromises.length > 0) await Promise.all(geoPersistPromises);
          await scheduleUsageFlush(pendingUsage.rowsWritten > preWriteCount);
          return res;
        }

        if (isGetOrHead && path === '/api/summary') {
          const hk = await heavyKey(heavyReadSpec(path));
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `v6:summary:${hk.qs}`,
            () => handleSummary(hk.askUrl, db, now, usageFor, resolveGeoMap),
            { effectiveTtlMs: summaryTtlMs, minRecomputeMs: summaryMinRecomputeMs, heavy: true, keyed: hk.keyed, cacheQs: hk.qs, keyUrl: hk.askUrl }
          ));
        }

        if (isGetOrHead && (path === '/api/episodes' || path === '/reports')) {
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `v6:${path}:${normQs}`,
            () => handleEpisodesList(url, db, now, path === '/reports', resolveGeoMap)
          ));
        }

        if (isGetOrHead && path === '/api/swipes') {
          const hk = await heavyKey(heavyReadSpec(path));
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `swipes:${hk.qs}`,
            () => handleSwipes(hk.askUrl, db, now),
            { effectiveTtlMs: summaryTtlMs, minRecomputeMs: summaryMinRecomputeMs, heavy: true, keyed: hk.keyed, cacheQs: hk.qs, keyUrl: hk.askUrl }
          ));
        }

        if (isGetOrHead && path === '/api/swipes/corpus') {
          const hk = await heavyKey(heavyReadSpec(path));
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `corpus:${hk.qs}`,
            () => handleSwipeCorpus(hk.askUrl, db, now),
            { effectiveTtlMs: summaryTtlMs, minRecomputeMs: summaryMinRecomputeMs, heavy: true, keyed: hk.keyed, cacheQs: hk.qs, keyUrl: hk.askUrl }
          ));
        }

        if (isGetOrHead && path.startsWith('/api/episodes/')) {
          const idPart = path.slice('/api/episodes/'.length);
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `v6:ep:${idPart}:${normQs}`,
            () => handleEpisodeById(idPart, url, db, now, resolveGeoMap),
            { allowD1Snapshot: false }
          ));
        }

        if (isGetOrHead && path === '/api/export') {
          // Up to 1,000 whole rows a time: kept in the isolate only (not the edge, not D1), for a minute, so a loop
          // of exports reads them once.
          const hk = await heavyKey(heavyReadSpec(path));
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `v6:export:${hk.qs}`,
            () => handleExport(hk.askUrl, db, now, resolveGeoMap),
            {
              allowEdgeCache: false,
              allowD1Snapshot: false,
              effectiveTtlMs: summaryTtlMs,
              minRecomputeMs: summaryMinRecomputeMs,
              heavy: true,
              keyed: hk.keyed,
              cacheQs: hk.qs,
              keyUrl: hk.askUrl,
            }
          ));
        }

        if (isGetOrHead && (path === '/agent.json' || path === '/api/agent')) {
          const agentHdrs = agentTtlMs > 0 ? undefined : { 'Cache-Control': 'no-store' };
          const hk = await heavyKey(heavyReadSpec(path));
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `v6:agentj:${url.host}${hk.qs}`,
            () => handleAgentReport(hk.askUrl, db, now, false, agentHdrs, resolveGeoMap),
            { allowEdgeCache: true, effectiveTtlMs: agentEffTtlMs, minRecomputeMs: agentMinRecomputeMs, heavy: true, keyed: hk.keyed, cacheQs: hk.qs, keyUrl: hk.askUrl }
          ));
        }

        if (isGetOrHead && (path === '/agent.md' || path === '/llms.txt')) {
          const agentHdrs = agentTtlMs > 0 ? undefined : { 'Cache-Control': 'no-store' };
          const hk = await heavyKey(heavyReadSpec(path));
          return await finalize(await serveCachedGet(
            request,
            url,
            db,
            ctx,
            `v6:agentm:${url.host}${hk.qs}`,
            () => handleAgentReport(hk.askUrl, db, now, true, agentHdrs, resolveGeoMap),
            { allowEdgeCache: true, effectiveTtlMs: agentEffTtlMs, minRecomputeMs: agentMinRecomputeMs, heavy: true, keyed: hk.keyed, cacheQs: hk.qs, keyUrl: hk.askUrl }
          ));
        }

        if (request.method === 'PATCH' && path.startsWith('/api/devices/')) {
          const refused = await refuseWrite(request, env);
          if (refused) return refused;
          const devIdPart = path.slice('/api/devices/'.length);
          const res = await handlePatchDevice(devIdPart, request, db);
          await clearDbCache(db);
          await scheduleUsageFlush(true);
          return res;
        }

        if (request.method === 'DELETE' && path === '/api/episodes') {
          const refused = await refuseWrite(request, env);
          if (refused) return refused;
          const res = await handleDeleteEpisodes(url, db);
          await clearDbCache(db);
          await scheduleUsageFlush(true);
          return res;
        }

        if (isGetOrHead && isDashboardPath(path)) {
          const expectedPassHash = resolveExpectedPassHash(env);
          const cookies = parseCookies(request.headers.get('cookie') || '');
          const cookieToken = cookies.get(DASHBOARD_AUTH_COOKIE) || '';
          let authorized = await verifyAuthToken(cookieToken, expectedPassHash, now);
          let setCookieHeader = '';
          if (!authorized) {
            const clientIp = extractClientIp(request);
            const ownerMatch = await isKnownOwnerIp(rawDb, clientIp, now);
            if (ownerMatch) {
              authorized = true;
              const token = await createAuthToken(expectedPassHash, now);
              const isHttps = url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
              setCookieHeader = makeAuthCookieHeader(token, isHttps);
            }
          }
          if (!authorized) {
            return await finalize(new Response(renderLoginGateHtml(), {
              status: 401,
              headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'private, no-store',
              },
            }));
          }
          if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
            const assetReq = new Request(url.toString(), { method: request.method === 'HEAD' ? 'HEAD' : 'GET' });
            const assetRes = await env.ASSETS.fetch(assetReq);
            const headers = new Headers(assetRes.headers);
            headers.set('Cache-Control', 'private, no-store');
            if (setCookieHeader) headers.append('Set-Cookie', setCookieHeader);
            return await finalize(new Response(assetRes.body, { status: assetRes.status, headers }));
          }
          return await finalize(jsonResponse({ ok: false, error: 'not found' }, 404));
        }

        if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
          return await env.ASSETS.fetch(request);
        }

        return jsonResponse({ ok: false, error: 'not found' }, 404);
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : 'internal error' },
          500
        );
      }
    },
  };
}

export default createWorkerHandler();
