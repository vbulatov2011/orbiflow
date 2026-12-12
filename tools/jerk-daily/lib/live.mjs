// lib/live.mjs — which build each live copy serves (DESIGN-v2 §3): GitHub Pages and the spacesheep space of each page
// (config.app.pages: Orbiflow's two, then the old page's two, whose copies stay live while it is frozen).
//
// The built page stamps its bundle with `window.__ORBIFLOW_BUILD__="<short sha>"` (the old page: `__FN_BUILD__`) and a
// `…_BUILD_TS__="<iso>"` beside it (tools/build.mjs). Pages is read over HTTP: a range request for the first 512 KB (the stamp sits about 150 KB in, in a
// 3.8 MB page), then the whole page only if the stamp was not in that part. The spacesheep copy is read with flush-util's
// `sheep read <space> --full`, which prints the served file and nothing else (read-only: it changes nothing in the
// space). Reading the HTML runs none of the page, so no telemetry is sent and his storage is not touched.
//
// Each copy's build is then placed against main (lib/builds.mjs): on main or not, how many commits behind.
import { expandHome } from './day.mjs';
import { findBuild, resolveBuilds, runCommand } from './builds.mjs';
import { pagesOf } from './pages.mjs';

export const RANGE_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 60_000;
const SHEEP_TIMEOUT_MS = 120_000;
export const SPACESHEEP_ERROR = 'could not read the spacesheep copy\'s build';

// `__FN_BUILD__="15f06a2"` and `__FN_BUILD_TS__="2026-12-11T18:25:07.778Z"`; another app's prefix (`__OF_BUILD__`) reads
// the same way.
const BUILD_RE = /__(?:[A-Z0-9]+_)*BUILD__\s*=\s*"([^"]{1,64})"/;
const BUILD_TS_RE = /__(?:[A-Z0-9]+_)*BUILD_TS__\s*=\s*"([^"]{1,64})"/;

/** {build, buildTs} from a page's text; null fields when the stamp is not there. */
export function readStamp(html) {
  const s = String(html ?? '');
  const b = BUILD_RE.exec(s);
  const t = BUILD_TS_RE.exec(s);
  const build = b ? b[1].trim() : null;
  const ts = t ? t[1].trim() : null;
  return { build: build || null, buildTs: ts && Number.isFinite(Date.parse(ts)) ? new Date(Date.parse(ts)).toISOString() : (ts || null) };
}

function withTimeout(fetchImpl, url, init, ms) {
  if (typeof AbortController !== 'function') return fetchImpl(url, init);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  return Promise.resolve(fetchImpl(url, { ...init, signal: ctl.signal })).finally(() => clearTimeout(timer));
}

/** The Pages copy: {url, build, buildTs, lastModified, error}. */
export async function readPagesStamp({ url, fetchImpl, userAgent = 'curl/8.7.1', timeoutMs = FETCH_TIMEOUT_MS }) {
  const out = { url, build: null, buildTs: null, lastModified: null, error: null };
  const headers = { 'User-Agent': userAgent, Accept: 'text/html' };
  try {
    let res = await withTimeout(fetchImpl, url, { headers: { ...headers, Range: `bytes=0-${RANGE_BYTES - 1}` } }, timeoutMs);
    if (!res.ok) throw new Error(`answered ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`);
    out.lastModified = res.headers?.get?.('last-modified') ?? null;
    let stamp = readStamp(await res.text());
    if (!stamp.build && res.status === 206) {
      // the stamp was not in the first part: read the whole page once
      res = await withTimeout(fetchImpl, url, { headers }, timeoutMs);
      if (!res.ok) throw new Error(`answered ${res.status}${res.statusText ? ` ${res.statusText}` : ''} for the whole page`);
      stamp = readStamp(await res.text());
    }
    if (!stamp.build) throw new Error('the page carries no build stamp');
    Object.assign(out, stamp);
  } catch (e) {
    out.error = `could not read the Pages copy's build: ${e?.name === 'AbortError' ? `no answer in ${Math.round(timeoutMs / 1000)} s` : (e?.message ?? e)}`;
  }
  return out;
}

/** The spacesheep copy, by `sheep read <space> --full`: {url, build, buildTs, error}. The error always begins with
 *  SPACESHEEP_ERROR: when sheep cannot read the space, it is said, never guessed. */
export async function readSpaceStamp({ space, sheep, spawnImpl, timeoutMs = SHEEP_TIMEOUT_MS }) {
  const out = { url: space, build: null, buildTs: null, error: null };
  const r = await runCommand(spawnImpl, expandHome(sheep), ['read', space, '--full'], { timeoutMs, maxBuffer: 128 * 1024 * 1024 });
  if (!r.ok) {
    const why = r.error || `sheep exited ${r.status}${r.stderr.trim() ? `: ${r.stderr.trim().split('\n').pop().slice(0, 200)}` : ''}`;
    out.error = `${SPACESHEEP_ERROR} (${why})`;
    return out;
  }
  const stamp = readStamp(r.stdout);
  if (!stamp.build) {
    out.error = `${SPACESHEEP_ERROR} (sheep read gave ${r.stdout.length ? `${Math.round(r.stdout.length / 1024)} KB without a build stamp` : 'nothing'})`;
    return out;
  }
  return Object.assign(out, stamp);
}

/**
 * liveCopies({config, fetchImpl, spawnImpl, builds}) -> [{page, pageName, where: 'pages'|'spacesheep', url, build,
 * buildTs, onMain, behindMain, pageBehindMain, known, error, ...}], one per live copy of each page (config.app.pages, the
 * headline page first: its pageUrl, then its spaceUrl). `page` is the page's key and `pageName` its short name (null
 * when the config names one page only).
 * `builds` is resolveBuilds' answer when the caller has one; a served build it does not hold is resolved here (each
 * page's repository in turn, lib/builds.mjs). behindMain counts every commit that page's main has and the build lacks;
 * pageBehindMain only those touching the page's folder (null when the whole repository is the page), the ones a
 * rebuild would change. A copy that could not be read has `error` and null fields, and is never shown as up to date.
 */
export async function liveCopies({ config, fetchImpl = globalThis.fetch, spawnImpl, builds = null, fetch = true } = {}) {
  const copies = [];
  const pages = pagesOf(config);
  for (const page of pages) {
    // the page's name goes before each copy's words only when there is more than one page to tell apart
    const tag = { page: page.key, pageName: pages.length > 1 ? page.short : null };
    if (page.pageUrl) {
      const p = await readPagesStamp({ url: page.pageUrl, fetchImpl, userAgent: config?.telemetry?.userAgent ?? 'curl/8.7.1' });
      copies.push({ ...tag, where: 'pages', ...p });
    }
    if (page.spaceUrl) {
      const s = await readSpaceStamp({ space: page.spaceUrl, sheep: config?.publish?.sheep ?? '~/git0/flush-util/sheep', spawnImpl });
      copies.push({ ...tag, where: 'spacesheep', ...s });
    }
  }
  // place each served build against main: from the caller's map, else resolved now (one batch for all copies)
  const missing = copies.filter((c) => c.build && !findBuild(builds, c.build)).map((c) => c.build);
  let resolved = builds;
  let gitError = null;
  if (missing.length) {
    try {
      const more = await resolveBuilds({ config, builds: missing, spawnImpl, fetch });
      resolved = { ...(builds ?? {}), ...more };
    } catch (e) {
      gitError = `could not place the build against main: ${e?.message ?? e}`;
    }
  }
  return copies.map((c) => {
    const b = c.build ? findBuild(resolved, c.build) : null;
    const known = b ? b.known : null;
    return {
      page: c.page, pageName: c.pageName, where: c.where, url: c.url, build: c.build, buildTs: c.buildTs,
      onMain: b ? b.onMain : null,
      behindMain: b && b.known ? b.commitsBehind : null,
      pageBehindMain: b && b.known ? b.pageCommitsBehind : null,
      hoursBehind: b && b.known ? b.hoursBehind : null,
      known, state: b?.state ?? null, rebasedAs: b?.rebasedAs ?? null, subject: b?.subject ?? null, commitTs: b?.commitTs ?? null,
      ...(c.lastModified !== undefined ? { lastModified: c.lastModified } : {}),
      error: c.error ?? (c.build && !b ? gitError : null),
    };
  });
}

/** "Orbiflow · Pages serves 81a52ac, main's 143d7f0 built before its rebase, 7 commits behind main (4 on the page)"; a
 *  copy without a page name ("Pages serves …") as before. */
export function liveWords(c) {
  const host = c.where === 'pages' ? 'Pages' : c.where === 'spacesheep' ? 'Spacesheep' : c.where;
  const name = c.pageName ? `${c.pageName} · ${host}` : host;
  if (c.error && !c.build) return `${name}: ${c.error}`;
  if (c.known === false) return `${name} serves ${c.build}, a build git does not know`;
  const parts = [`${name} serves ${c.build}`];
  if (c.onMain === false) parts.push(c.rebasedAs ? `main's ${c.rebasedAs.slice(0, 7)} built before its rebase` : 'not on main');
  if (Number.isFinite(c.behindMain)) {
    if (c.behindMain === 0) parts.push(c.onMain === false ? 'nothing behind main' : 'main\'s head');
    else {
      const page = Number.isFinite(c.pageBehindMain) ? ` (${c.pageBehindMain} on the page)` : '';
      parts.push(`${c.behindMain} commit${c.behindMain === 1 ? '' : 's'} behind main${page}`);
    }
  }
  return parts.join(', ');
}
