// lib/pages.mjs — the pages the dashboard scores (config.app.pages), and which page an episode belongs to.
//
// Orbiflow has a page of its own since Fri 11 Dec 2026 (his words: "Yes, the report Orbiflow has a page of its own, so
// the collector can link to it"), and the page it came from (the old page, app.pages.old) is frozen since that evening,
// though its live copies are still open and still report. Both send episodes to the same collector. The config names each page
// (`app.pages`, the headline page first) with its apps, repository, live copies and space origin; `app.split` says
// whether they are scored apart ("page", the default) or every episode as the headline page ("one").
//
// Every other part reads a page through this module: primaryPage() for the headline page, pageView() for a config that
// describes one page alone (what lib/builds.mjs, lib/live.mjs and lib/recheck.mjs read), countedApps() for the apps the
// score counts (the union of the pages' apps: never a list of its own that can drift), and pageOfEpisode() for the
// page an episode belongs to. A config without `app.pages` (an older shape: app.telemetryApps, app.pageUrl,
// app.repoDir, repo) is read as one page.
//
// Nothing here runs git except buildOwners(), through the spawnImpl it is given (lib/builds.mjs resolveIds).
import { expandHome } from './day.mjs';

export const UNKNOWN = 'unknown';
export const SPLITS = ['page', 'one'];

const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const list = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const strOrNull = (v) => (typeof v === 'string' && v.trim() ? v : null);
const originOf = (u) => {
  const s = str(u).trim().toLowerCase().replace(/\/+$/, '');
  try { return s ? new URL(s).origin : ''; } catch { return s; }
};

function normalize(key, p, fallbackName) {
  const sinceMs = Date.parse(str(p?.since));
  return {
    key,
    name: str(p?.name) || fallbackName || key,
    short: str(p?.short) || str(p?.name) || fallbackName || key,
    apps: list(p?.apps),
    repo: strOrNull(p?.repo),
    repoDir: strOrNull(p?.repoDir),
    builtPage: strOrNull(p?.builtPage),
    pageUrl: strOrNull(p?.pageUrl),
    spaceUrl: strOrNull(p?.spaceUrl),
    spaceOrigin: strOrNull(p?.spaceOrigin) ? originOf(p.spaceOrigin) : null,
    since: strOrNull(p?.since),
    sinceMs: Number.isFinite(sinceMs) ? sinceMs : null,
    frozen: p?.frozen === true,
  };
}

/**
 * The pages, the headline page first: [{key, name, short, apps, repo, repoDir, builtPage, pageUrl, spaceUrl,
 * spaceOrigin, since, sinceMs, frozen}]. `config.repo` (run.mjs --repo) stands in for the headline page's repo. A config
 * without app.pages is one page, key 'page', from app.{name, telemetryApps, repoDir, builtPage, pageUrl, spaceUrl} and
 * config.repo.
 */
export function pagesOf(config) {
  const app = config?.app && typeof config.app === 'object' ? config.app : null;
  const repo = strOrNull(config?.repo);
  const hit = app ? memo.get(app) : null;
  if (hit && hit.repo === repo) return hit.pages;
  const a = app ?? {};
  const given = a.pages && typeof a.pages === 'object' && !Array.isArray(a.pages) ? a.pages : null;
  let pages;
  if (given) {
    pages = Object.entries(given).filter(([k, p]) => !k.startsWith('_') && p && typeof p === 'object').map(([k, p]) => normalize(k, p));
  } else {
    pages = [normalize('page', { ...a, apps: a.telemetryApps }, a.name || 'the page')];
  }
  if (pages.length && repo) pages[0] = { ...pages[0], repo };
  pages = Object.freeze(pages.map((p) => Object.freeze({ ...p, apps: Object.freeze([...p.apps]) })));
  if (app) memo.set(app, { repo, pages });
  return pages;
}
// pagesOf is read for every episode (slim's origin, the census): kept per config.app object (and config.repo). The pages
// are frozen, so a part that changes one throws instead of changing every later reader's.
const memo = new WeakMap();

/** The headline page (pagesOf()[0]), or a nameless page when the config names none. */
export function primaryPage(config) {
  return pagesOf(config)[0] ?? normalize('page', {}, 'the page');
}

/** The page of a key, or null. */
export function pageByKey(config, key) {
  return pagesOf(config).find((p) => p.key === key) ?? null;
}

/** app.split: 'page' (each page scored apart: the default) or 'one' (every episode as the headline page). */
export function splitOf(config) {
  return config?.app?.split === 'one' ? 'one' : 'page';
}

/**
 * The apps whose episodes count: the union of the pages' apps, in order ([] when no page names one: any app). A
 * pageView() carries the whole config's union as app.countedApps (set there only: config.json never names a list of
 * its own, which could drift from the pages').
 */
export function countedApps(config) {
  const v = config?.app?.countedApps;
  if (Array.isArray(v)) return [...new Set(v.map(str).filter(Boolean))];
  return [...new Set(pagesOf(config).flatMap((p) => p.apps))];
}

/** False only for an episode whose app is named and is not one of countedApps (the old simplified view's 'simple'). */
export function appCounted(app, config) {
  const apps = countedApps(config);
  return !(apps.length && app && !apps.includes(str(app)));
}

/**
 * A config that describes one page alone, as the parts that read one page expect (lib/builds.mjs repoOf and the page's
 * folder, lib/live.mjs the live copies, lib/recheck.mjs the fixes and their links): app.pages holds that page only,
 * first; `repo` is its own (config.repo applies to the headline page only, and is taken off). `countedApps` stays the
 * union of every page's apps (app.countedApps), so an episode of an app the score counts is still an episode of the
 * live page there. Null when no page has that key.
 */
export function pageView(config, key) {
  const pages = pagesOf(config);
  const page = pages.find((p) => p.key === key);
  if (!page) return null;
  const { repo: _drop, ...rest } = config ?? {};
  const raw = { ...page };
  delete raw.key;
  delete raw.sinceMs;
  return { ...rest, app: { ...(config?.app ?? {}), countedApps: countedApps(config), pages: { [key]: raw } } };
}

/** The key of the page whose space origin is this origin, or ''. */
export function pageOfOrigin(origin, config) {
  const o = originOf(origin);
  if (!o) return '';
  return pagesOf(config).find((p) => p.spaceOrigin && p.spaceOrigin === o)?.key ?? '';
}

/**
 * The page an episode belongs to: a page's key, or UNKNOWN. In this order (DESIGN-v3 §2):
 *  1. the collector said the headline page's app as the episode's `page` (it writes 'orbiflow' when the app is orbiflow
 *     or the origin is Orbiflow's space, since animated-groups-fable f7ce00b4). Its 'cut' is not trusted: on GitHub
 *     Pages it cannot tell Orbiflow's first builds from the old page (42 episodes of Orbiflow's bd53fdb said 'cut');
 *  2. the episode's app is one of the headline page's apps;
 *  3. its build is a commit of a page's repository (`owners`: buildOwners(), keyed by the build id with any '@…' cut);
 *     Orbiflow's builds before 161e072 sent app 'cut', and from GitHub Pages only the build tells them apart;
 *  4. its origin is a page's space origin (slim keeps that page's key as `og`, never the origin itself);
 *  5. it came before the headline page's `since`: the page that came before it (the second page);
 *  6. else UNKNOWN: counted in neither score, and counted on the page.
 * With app.split 'one', every episode is the headline page's. `ep` is a slim episode (lib/telemetry.mjs slim: `pageSaid`,
 * `app`, `build`, `og`, `ts`) or a raw row (`page`, `app`, `buildId`, `origin`, `ts`).
 */
export function pageOfEpisode(ep, config, owners = null) {
  const pages = pagesOf(config);
  const first = pages[0];
  if (!first) return UNKNOWN;
  if (splitOf(config) === 'one' || pages.length === 1) return first.key;
  const said = str(ep?.pageSaid ?? ep?.page);
  if (said && first.apps.includes(said)) return first.key;
  const app = str(ep?.app);
  if (app && first.apps.includes(app)) return first.key;
  const id = buildKey(ep?.build ?? ep?.buildId);
  const owner = id && owners ? (owners instanceof Map ? owners.get(id) : owners[id]) : null;
  if (owner && pages.some((p) => p.key === owner)) return owner;
  const og = str(ep?.og) || (ep?.origin ? pageOfOrigin(ep.origin, config) : '');
  if (og && pages.some((p) => p.key === og)) return og;
  const ts = Number(ep?.ts);
  if (Number.isFinite(first.sinceMs) && Number.isFinite(ts) && ts < first.sinceMs && pages[1]) return pages[1].key;
  return UNKNOWN;
}

/** A build as a key for owners: the commit id, '@…' (an older builder's time) cut off, lower case; '' when not hex. */
export function buildKey(build) {
  const id = str(build).trim().split('@')[0].toLowerCase();
  return /^[0-9a-f]{4,40}$/.test(id) ? id : '';
}

/**
 * Which page's repository each build is a commit of: Map(buildKey -> page key), the pages asked in order (the headline
 * page first), one `git cat-file --batch-check` per repository (lib/builds.mjs resolveIds). `resolveIdsImpl({repo, ids,
 * spawnImpl})` is lib/builds.mjs resolveIds (passed in, so this module needs no git of its own). A repository that
 * cannot answer (missing on this machine, git failing) adds a warning and places nothing. Resolves to {owners, warnings}.
 */
export async function buildOwners({ config, builds = [], spawnImpl, resolveIdsImpl }) {
  const owners = new Map();
  const warnings = [];
  const left = new Set([...builds].map(buildKey).filter(Boolean));
  if (splitOf(config) === 'one') return { owners, warnings };
  for (const page of pagesOf(config)) {
    if (!left.size) break;
    if (!page.repo) continue;
    let res;
    try {
      res = await resolveIdsImpl({ repo: expandHome(page.repo), ids: [...left], spawnImpl });
    } catch (e) {
      warnings.push(`${page.short}'s repository could not say which builds are its own (${str(e?.message ?? e).split('\n')[0].slice(0, 200)})`);
      continue;
    }
    for (const id of [...left]) {
      if (res?.get?.(id)?.sha) { owners.set(id, page.key); left.delete(id); }
    }
  }
  return { owners, warnings };
}

/**
 * Sets `pageKey` on every episode (pageOfEpisode with the owners given) and returns the census {<page key>: n,
 * unknown: n} over the episodes whose app the score counts (appCounted).
 */
export function classifyEpisodes(episodes, config, owners = null) {
  const census = Object.fromEntries([...pagesOf(config).map((p) => [p.key, 0]), [UNKNOWN, 0]]);
  for (const ep of episodes ?? []) {
    if (!ep || typeof ep !== 'object') continue;
    ep.pageKey = pageOfEpisode(ep, config, owners);
    if (appCounted(ep.app, config)) census[ep.pageKey] = (census[ep.pageKey] ?? 0) + 1;
  }
  return census;
}

/** "pages: orbiflow 412, old 1288, unknown 0" (the run.log line, DESIGN-v3 §2). */
export function censusWords(census) {
  const entries = Object.entries(census ?? {});
  const known = entries.filter(([k]) => k !== UNKNOWN);
  return `pages: ${[...known, [UNKNOWN, census?.[UNKNOWN] ?? 0]].map(([k, n]) => `${k} ${n}`).join(', ')}`;
}

/** The page's live address at a state hash ("k=3333&print=jets"), or null with no hash. A full address stays as it is. */
export function addressOn(page, url) {
  if (url == null || url === '') return null;
  const s = str(url);
  if (/^https?:\/\//i.test(s)) return s;
  return `${page?.pageUrl ?? ''}#${s.replace(/^#/, '')}`;
}
