// ratchet.mjs — unified verdict, error-fingerprinting, pass-validation and build-manifest engine for Orbiflow's
// browser gate (tools/check.mjs, tools/ratchet.mjs, tools/main-check.mjs, tools/jerk-daily/lab/mini-result.mjs).
//
// Why (docs/reports/why-you-find-problems-first, section 5; orbiflow-timing-telemetry-regressions G1 & G2):
// - A change may not add a failing check or a new console/page error.
// - A blanket "(the whole run) no error was logged" baseline entry must NEVER mask an unrelated/new error or a 4th error.
// - Every pass (initial run and isolated retry) is validated independently: complete workers, section coverage, exact
//   footer arithmetic, matching run/artifact IDs, and matching served build digest & loaded stamp.
// - Retry reconciles EVERY key against the same baseline: new failures in pass 2 fail fresh (exit 1); truncated or
//   crashed passes fail invalid (exit 2), blocking promotion, attribution, and automatic tightening.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const WHOLE = '(the whole run)';
const SEP = '\u0001';

export const PLAN_SCHEMA = 'orbiflow-check-plan/v1';
export const SECTION_SCHEMA = 'orbiflow-check-section/v1';
export const RUN_SCHEMA = 'orbiflow-check-run/v1';
export const VERDICT_SCHEMA = 'orbiflow-verdict/v1';
export const MANIFEST_SCHEMA = 'orbiflow-build-manifest/v1';

export const PLAN_MARKER = '@@orbiflow-plan-v1 ';
export const SECTION_MARKER = '@@orbiflow-section-v1 ';
export const RUN_MARKER = '@@orbiflow-run-v1 ';
export const VERDICT_MARKER = '@@orbiflow-verdict-v1 ';

export const RERUN_RE = /^(\d+) new failures? in (\d+) sections?: run once more, alone$/;
export const ONCE_RE = /^failed once and passed alone \((\d+)\)/;
export const HEAD_RE = /^ratchet: (\d+) checks? in (\d+) sections?; (\d+) fail(?:, (\d+) of them NEW|, each named in .+)?$/;
export const NOT_WHOLE_RE = /^\((\d+) of (\d+|\?) sections ran: the others are not judged\)$/;
export const FOOTER_RE = /^(\d+) of (\d+) checks passed(?:; (\d+) not judged.*?)?(?:\s*\(([\d.]+)s, (\d+) workers?\))?\s*$/;
const ITEM_RE = /^ {2}- \[(.*?)\] (.*)$/;
const BUILD_RE = /__(?:[A-Z0-9]+_)*BUILD__\s*=\s*"([^"]{1,64})"/;
const BUILD_TS_RE = /__(?:[A-Z0-9]+_)*BUILD_TS__\s*=\s*"([^"]{1,64})"/;
const TRUNC_RE = /\s*\(\+(\d+) more\)\s*$/;

// ------------------------------------------------------------------------------------------------ hashes & manifests
export const sha256Hex = (data) => crypto.createHash('sha256').update(data).digest('hex');
export const sectionIdOf = (name) => `sec:${sha256Hex(String(name ?? '')).slice(0, 12)}`;

export function stampOfHtml(html) {
  const s = String(html ?? '');
  const b = BUILD_RE.exec(s), t = BUILD_TS_RE.exec(s);
  const build = b ? b[1].trim() : null;
  const ts = t ? t[1].trim() : null;
  return {
    build: build || null,
    buildTs: ts && Number.isFinite(Date.parse(ts)) ? new Date(Date.parse(ts)).toISOString() : (ts || null),
  };
}

/** Compute an ephemeral manifest from a directory containing index.html (and optional orbiflow-coi-sw.js). */
export function manifestFromDir(dir, meta = {}) {
  const absDir = path.resolve(dir);
  const indexPath = path.join(absDir, 'index.html');
  if (!fs.existsSync(indexPath)) throw new Error(`missing index.html in ${absDir}`);
  const indexBuf = fs.readFileSync(indexPath);
  const indexSha = sha256Hex(indexBuf);
  const stamp = stampOfHtml(indexBuf.toString('utf8'));
  const files = { 'index.html': { bytes: indexBuf.length, sha256: indexSha } };
  const swPath = path.join(absDir, 'orbiflow-coi-sw.js');
  if (fs.existsSync(swPath)) {
    const swBuf = fs.readFileSync(swPath);
    files['orbiflow-coi-sw.js'] = { bytes: swBuf.length, sha256: sha256Hex(swBuf) };
  }
  return {
    schema: MANIFEST_SCHEMA,
    createdAt: meta.createdAt || new Date().toISOString(),
    sourceRev: meta.sourceRev ?? null,
    sourceShortRev: meta.sourceShortRev ?? stamp.build ?? null,
    sourceDirty: meta.sourceDirty ?? null,
    sourceDigest: meta.sourceDigest ?? null,
    bundleStamp: stamp,
    entry: 'index.html',
    indexSha256: indexSha,
    files,
  };
}

/** Verify all files declared in a build manifest against the actual directory on disk. */
export function verifyManifestFiles(dir, manifest) {
  const reasons = [];
  const observed = { indexSha256: null, bundleStamp: null, files: {} };
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, reasons: ['missing or malformed build manifest'], observed };
  }
  const absDir = path.resolve(dir);
  const expectedFiles = manifest.files && typeof manifest.files === 'object'
    ? manifest.files
    : (manifest.indexSha256 ? { 'index.html': { sha256: manifest.indexSha256 } } : {});
  if (!Object.keys(expectedFiles).length) {
    reasons.push('build manifest declares no files');
  }
  for (const [rel, spec] of Object.entries(expectedFiles)) {
    const filePath = path.join(absDir, rel);
    if (!fs.existsSync(filePath)) {
      reasons.push(`served file missing from build dir: ${rel}`);
      continue;
    }
    const buf = fs.readFileSync(filePath);
    const actualSha = sha256Hex(buf);
    observed.files[rel] = { bytes: buf.length, sha256: actualSha };
    if (spec?.sha256 && actualSha !== spec.sha256) {
      reasons.push(`file digest mismatch for ${rel}: expected ${spec.sha256.slice(0, 12)}, got ${actualSha.slice(0, 12)}`);
    }
    if (Number.isFinite(spec?.bytes) && buf.length !== spec.bytes) {
      reasons.push(`file size mismatch for ${rel}: expected ${spec.bytes} bytes, got ${buf.length}`);
    }
    if (rel === 'index.html') {
      observed.indexSha256 = actualSha;
      observed.bundleStamp = stampOfHtml(buf.toString('utf8'));
    }
  }
  if (manifest.indexSha256 && observed.indexSha256 && observed.indexSha256 !== manifest.indexSha256) {
    reasons.push(`index.html digest mismatch: expected ${manifest.indexSha256.slice(0, 12)}, got ${observed.indexSha256.slice(0, 12)}`);
  }
  if (manifest.bundleStamp?.build && observed.bundleStamp && observed.bundleStamp.build !== manifest.bundleStamp.build) {
    reasons.push(`bundle stamp build mismatch: expected ${manifest.bundleStamp.build}, got ${observed.bundleStamp.build}`);
  }
  if (manifest.bundleStamp?.buildTs && observed.bundleStamp && observed.bundleStamp.buildTs !== manifest.bundleStamp.buildTs) {
    reasons.push(`bundle stamp buildTs mismatch: expected ${manifest.bundleStamp.buildTs}, got ${observed.bundleStamp.buildTs}`);
  }
  return { ok: reasons.length === 0, reasons, observed };
}

// ------------------------------------------------------------------------------------------------ stable check keys
export function canonicalParams(params) {
  if (params === undefined || params === null) return '';
  if (typeof params !== 'object') return JSON.stringify(params);
  if (Array.isArray(params)) return `[${params.map(canonicalParams).join(',')}]`;
  const keys = Object.keys(params).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalParams(params[k])}`).join(',')}}`;
}

/**
 * One stable key for a check.
 * - Regular check: (section, what, nth) — backwards compatible with test/check-baseline.json.
 * - Check with stable test id + optional case params: (section, id, canonicalParams) so reordering duplicate
 *   display names cannot shift exemptions.
 * - Fingerprinted error check: (section, what, fp:<fingerprint>).
 */
export function keyOf(section, what, nth = 0, extra = null) {
  if (typeof extra === 'string' && extra) return `${section}${SEP}${what}${SEP}fp:${extra}`;
  if (extra && typeof extra === 'object') {
    if (extra.fingerprint) return `${section}${SEP}${what}${SEP}fp:${extra.fingerprint}`;
    if (extra.id) {
      const p = extra.params !== undefined && extra.params !== null ? `${SEP}p:${canonicalParams(extra.params)}` : '';
      return `${section}${SEP}id:${extra.id}${p}`;
    }
    if (extra.params !== undefined && extra.params !== null) {
      return `${section}${SEP}${what}${SEP}p:${canonicalParams(extra.params)}`;
    }
  }
  return `${section}${SEP}${what}${nth ? `${SEP}${nth + 1}` : ''}`;
}

/**
 * A check's key as it reads where its section has another name: the same section, known by its id, before or after
 * a rename (tools/main-check.mjs, looking at an older commit). A key of another section is left as it is.
 */
export function keyInSection(key, from, to) {
  const k = String(key ?? '');
  return from !== to && k.startsWith(`${from}${SEP}`) ? `${to}${k.slice(String(from).length)}` : k;
}

export function entryKey(e) {
  if (!e || typeof e !== 'object') return '';
  if (e.fingerprint) return keyOf(e.section, e.what, 0, { fingerprint: e.fingerprint });
  if (e.errorFingerprint) {
    const fp = e.errorFingerprint.fingerprint || fingerprintError(e.errorFingerprint).fingerprint;
    return keyOf(e.section, e.what, 0, { fingerprint: fp });
  }
  if (e.id) return keyOf(e.section, e.what, 0, { id: e.id, params: e.params });
  if (e.params !== undefined && e.params !== null) return keyOf(e.section, e.what, 0, { params: e.params });
  return keyOf(e.section, e.what, (e.nth || 1) - 1);
}

// ------------------------------------------------------------------------------------------------ error fingerprinting
/**
 * Normalize an error message by stripping ONLY proven volatility (loopback ports, blob UUIDs, local filesystem roots,
 * temp directories, and URL :line:col suffixes) while preserving error type, message text, and identity.
 */
export function normalizeErrorMessage(raw) {
  let s = String(raw ?? '').replace(/\r\n?/g, '\n');
  const stackAt = s.search(/\n\s+at\s+/);
  if (stackAt >= 0) s = s.slice(0, stackAt);
  s = s.replace(TRUNC_RE, '');
  s = s.replace(/\n+/g, ' ');
  // Loopback ports
  s = s.replace(/(https?:\/\/(?:127\.0\.0\.1|localhost)):\d+/gi, '$1:<port>');
  // Blob URLs with random UUIDs
  s = s.replace(/(blob:https?:\/\/[^/\s]+\/)[0-9a-f-]{16,}/gi, '$1<uuid>');
  // Owned repo paths under local filesystem roots -> <repo>/src/... (strip volatile :line:col)
  s = s.replace(
    /(?:file:\/\/)?(?:\/(?:Users|home|private\/var|var\/folders|tmp|opt|workspace)[^\s):'"]*\/)((?:src|tools|test|docs|cards|data)\/[^\s):'":]+)(?::\d+(?::\d+)?)?(?=[\s):'"]|$)/g,
    '<repo>/$1',
  );
  // Remaining temp directories
  s = s.replace(/(?:file:\/\/)?\/(?:private\/var\/folders|var\/folders|tmp)\/[^\s):'"]+/g, '<tmp>');
  // Remaining home directories
  s = s.replace(/(?:file:\/\/)?\/(?:Users|home)\/[^/\s]+(?:\/[^\s):'"]*)?/g, '<path>');
  // Volatile :line:col after HTTP(S) and blob URLs
  s = s.replace(/(https?:\/\/[^/\s)'"]+(?:\/[^\s):'"]*)?):\d+(?::\d+)?(?=[\s)'"]|$)/g, '$1');
  s = s.replace(/(blob:https?:\/\/[^/\s)'"]+(?:\/[^\s):'"]*)?):\d+(?::\d+)?(?=[\s)'"]|$)/g, '$1');
  return s.replace(/\s+/g, ' ').trim();
}

function normalizeFrameTarget(rawTarget) {
  const t = String(rawTarget ?? '').trim();
  if (!t) return '';
  if (/node_modules\/|node:internal|__playwright|utilityScript/i.test(t)) return '';
  // Owned local repo file
  const repoMatch = /(?:^|\/)((?:src|tools|test|cards|data)\/[^:)\s?#]+)/.exec(t);
  if (repoMatch) return repoMatch[1];
  // Served loopback page or worker
  const urlMatch = /^(?:blob:)?https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/([^:)\s?#]+)/i.exec(t);
  if (urlMatch) {
    const p = urlMatch[1];
    if (/^[0-9a-f-]{16,}$/i.test(p)) return 'blob:<uuid>';
    return p;
  }
  // Hosted Orbiflow page
  const hostMatch = /^https?:\/\/(?:yaroslavvb\.github\.io\/orbiflow|[^/]*spacesheep[^/]*)\/([^:)\s?#]+)/i.exec(t);
  if (hostMatch) return hostMatch[1];
  return '';
}

/** Extract the first owned source frame from a stack trace or Playwright console location. */
export function extractFirstOwnedFrame(stack, location = null) {
  const lines = String(stack ?? '').replace(/\r\n?/g, '\n').split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    // V8 format: "at fnName (target:line:col)" or "at target:line:col"
    let fn = '';
    let target = '';
    const v8Named = /^at\s+(?:async\s+)?([^\s(]+)\s+\((.+)\)$/.exec(line);
    const v8Anon = !v8Named ? /^at\s+(?:async\s+)?(.+)$/.exec(line) : null;
    const jsc = !v8Named && !v8Anon ? /^([^@\s]*)@(.+)$/.exec(line) : null;
    if (v8Named) { fn = v8Named[1]; target = v8Named[2]; }
    else if (v8Anon) { target = v8Anon[1]; }
    else if (jsc) { fn = jsc[1]; target = jsc[2]; }
    else continue;

    // Strip trailing :line:col from target
    const cleanTarget = target.replace(/:\d+(?::\d+)?$/, '');
    const owned = normalizeFrameTarget(cleanTarget);
    if (!owned) continue;
    const cleanFn = fn && fn !== '<anonymous>' && fn !== 'Object.<anonymous>' ? fn : '';
    return cleanFn ? `${cleanFn}@${owned}` : owned;
  }
  if (location && location.url) {
    const owned = normalizeFrameTarget(location.url);
    if (owned) return owned;
  }
  return '';
}

/**
 * Fingerprint a logged console/page/section error by kind, normalized message, and first owned source frame.
 * Retains section and phase attribution alongside the canonical fingerprint hash.
 */
export function fingerprintError(err) {
  const obj = typeof err === 'string' ? { message: err } : (err && typeof err === 'object' ? err : { message: String(err ?? '') });
  const kind = String(obj.kind || 'logged');
  const rawMessage = String(obj.rawMessage ?? obj.message ?? '');
  const rawStack = String(obj.stack ?? obj.rawStack ?? (rawMessage.includes('\n    at ') ? rawMessage : ''));
  const message = obj.normalizedMessage !== undefined ? String(obj.normalizedMessage) : normalizeErrorMessage(rawMessage);
  const frame = obj.frame !== undefined ? String(obj.frame) : extractFirstOwnedFrame(rawStack, obj.location || null);
  const section = obj.section || WHOLE;
  const phase = obj.phase || (section === WHOLE ? 'global' : 'run');
  const unfingerprinted = Boolean(obj.unfingerprinted || (!message && !frame));
  const fingerprint = unfingerprinted
    ? 'fp:unfingerprinted'
    : `fp:${sha256Hex(`${kind}\0${message}\0${frame}`).slice(0, 16)}`;
  return {
    fingerprint,
    kind,
    message: message || '(unfingerprinted error)',
    frame,
    section,
    phase,
    ...(unfingerprinted ? { unfingerprinted: true } : {}),
  };
}

/** Aggregate raw error records into unique (section, phase, fingerprint) buckets, retaining multiplicity (count). */
export function aggregateErrors(records) {
  const byKey = new Map();
  for (const r of records || []) {
    const fp = fingerprintError(r);
    const count = Number.isFinite(r?.count) && r.count > 0 ? r.count : 1;
    const sample = String(r?.sample ?? (typeof r === 'string' ? r : (r?.message ?? fp.message))).split('\n')[0].slice(0, 300);
    const bucketKey = `${fp.section}${SEP}${fp.phase}${SEP}${fp.fingerprint}`;
    const existing = byKey.get(bucketKey);
    if (existing) {
      existing.count += count;
    } else {
      byKey.set(bucketKey, { ...fp, count, sample });
    }
  }
  return [...byKey.values()];
}

export function errorCheckItem(ef) {
  const section = ef.section || WHOLE;
  const count = Number.isFinite(ef.count) && ef.count > 0 ? ef.count : 1;
  const more = `${ef.kind}: ${ef.message}${ef.frame ? ` [${ef.frame}]` : ''}${count > 1 ? ` (×${count})` : ''}`;
  return {
    section,
    sectionId: section !== WHOLE ? sectionIdOf(section) : null,
    what: 'no error was logged',
    more,
    status: 'FAIL',
    key: keyOf(section, 'no error was logged', 0, { fingerprint: ef.fingerprint }),
    fingerprint: ef.fingerprint,
    isErrorRecord: true,
    errorFingerprint: {
      fingerprint: ef.fingerprint,
      kind: ef.kind,
      message: ef.message,
      frame: ef.frame || '',
      section,
      phase: ef.phase || (section === WHOLE ? 'global' : 'run'),
      count,
      ...(ef.unfingerprinted ? { unfingerprinted: true } : {}),
    },
  };
}

export function isBlanketErrorEntry(e) {
  return Boolean(e && e.what === 'no error was logged' && !e.fingerprint && !e.errorFingerprint);
}

export function isNarrowErrorEntry(e) {
  return Boolean(e && e.what === 'no error was logged' && (e.fingerprint || e.errorFingerprint));
}

function entryFingerprintOf(e) {
  if (!e) return '';
  if (e.fingerprint) return String(e.fingerprint);
  if (e.errorFingerprint) return e.errorFingerprint.fingerprint || fingerprintError(e.errorFingerprint).fingerprint;
  return '';
}

/** Match an observed error fingerprint against a narrow baseline error entry (NEVER matches blanket entries). */
export function matchesErrorEntry(ef, e) {
  if (!ef || !e || ef.unfingerprinted) return false;
  if (!isNarrowErrorEntry(e)) return false;
  // Section scope: exact section match, or run-wide entry (section === WHOLE) without a narrower section pin.
  const entrySec = e.errorFingerprint?.section || e.section || WHOLE;
  const sectionMatch = entrySec === ef.section || (e.section === WHOLE && entrySec === WHOLE);
  if (!sectionMatch) return false;
  if (Number.isFinite(e.maxCount) && (ef.count || 1) > e.maxCount) return false;
  const eFp = entryFingerprintOf(e);
  if (eFp && eFp === ef.fingerprint) return true;
  // Explicit normalized message+frame match when entry declared errorFingerprint with matching kind.
  if (e.errorFingerprint) {
    const eKind = String(e.errorFingerprint.kind || 'logged');
    const eMsg = normalizeErrorMessage(e.errorFingerprint.message || '');
    const eFrame = String(e.errorFingerprint.frame || '');
    if (eKind === ef.kind && eMsg && eMsg === ef.message && eFrame === (ef.frame || '')) return true;
  }
  return false;
}

// ------------------------------------------------------------------------------------------------ footer & pass parsing
export function parseFooter(line) {
  const m = FOOTER_RE.exec(String(line ?? '').replace(/\r$/, ''));
  if (!m) return null;
  return {
    passed: +m[1],
    total: +m[2],
    unjudged: m[3] ? +m[3] : 0,
    hasUnjudgedText: m[3] !== undefined,
    seconds: m[4] ? +m[4] : null,
    workers: m[5] ? +m[5] : null,
    line: m[0].trim(),
  };
}

function parseNaReason(what, more) {
  const combined = `${what}${more ? `  ${more}` : ''}`;
  const m = /\(not judged:\s*([^)]+)\)\s*$/i.exec(combined);
  return m ? m[1].trim() : (more || 'not judged');
}

function parseLegacyErrorLine(more, attachedStack = '') {
  const raw = String(more ?? '').trim();
  const truncMatch = TRUNC_RE.exec(raw);
  const truncated = Boolean(truncMatch);
  const body = raw.replace(TRUNC_RE, '').trim();
  if (!body) {
    return {
      truncated,
      records: [fingerprintError({ kind: 'logged', message: '', stack: attachedStack, section: WHOLE, phase: 'global', unfingerprinted: true })],
    };
  }
  const parts = body.split(' | ').map((p) => p.trim()).filter(Boolean);
  const records = parts.map((msg, idx) => ({
    kind: 'logged',
    message: msg,
    stack: idx === parts.length - 1 ? attachedStack : '',
    section: WHOLE,
    phase: 'global',
  }));
  return { truncated, records: aggregateErrors(records) };
}

/**
 * Parse a single pass of tools/check.mjs output (structured JSONL records when present, or legacy text lines).
 * Validates internal consistency (footer arithmetic parity, duplicate/missing sections, malformed records,
 * worker completeness, and served build digest parity) and populates `valid` + `invalidReasons`.
 */
export function parseRun(text) {
  const checks = [];
  const sections = [];
  const skips = [];
  const seen = new Map();
  const sectionSet = new Set();
  const invalidReasons = [];

  let section = '';
  let said = '';
  let footer = null;
  let footerCount = 0;

  // Structured records (emitted by G1/G2 tools/check.mjs)
  let plan = null;
  let runMeta = null;
  const sectionRecords = [];
  const seenSectionRecordIds = new Set();
  let sawStructured = false;

  // Track stack lines attached to the most recent FAIL check (for legacy text error fingerprinting)
  let lastFailCheck = null;
  const attachedStacks = new WeakMap();

  const all = String(text || '').split('\n');
  for (let li = 0; li < all.length; li++) {
    const line = all[li].replace(/\r$/, '');
    if (line.startsWith(PLAN_MARKER)) {
      sawStructured = true;
      try {
        const obj = JSON.parse(line.slice(PLAN_MARKER.length));
        if (plan) invalidReasons.push('duplicate run plan record in single pass');
        else plan = obj;
      } catch {
        invalidReasons.push('malformed plan JSON record');
      }
      lastFailCheck = null;
      continue;
    }
    if (line.startsWith(SECTION_MARKER)) {
      sawStructured = true;
      try {
        const obj = JSON.parse(line.slice(SECTION_MARKER.length));
        if (!obj || typeof obj !== 'object' || !obj.sectionId) {
          invalidReasons.push('malformed section JSON record');
        } else if (seenSectionRecordIds.has(obj.sectionId)) {
          invalidReasons.push(`duplicate section record for "${obj.section || obj.sectionId}"`);
        } else {
          seenSectionRecordIds.add(obj.sectionId);
          sectionRecords.push(obj);
        }
      } catch {
        invalidReasons.push('malformed section JSON record');
      }
      lastFailCheck = null;
      continue;
    }
    if (line.startsWith(RUN_MARKER)) {
      sawStructured = true;
      try {
        const obj = JSON.parse(line.slice(RUN_MARKER.length));
        if (runMeta) invalidReasons.push('duplicate run summary record in single pass');
        else runMeta = obj;
      } catch {
        invalidReasons.push('malformed run summary JSON record');
      }
      lastFailCheck = null;
      continue;
    }
    if (line.startsWith(VERDICT_MARKER)) {
      lastFailCheck = null;
      continue;
    }
    if (line.startsWith('# ')) {
      const name = line.slice(2).trim();
      if (/^(check exit|exit|tree) /.test(name)) continue;
      section = name;
      if (sectionSet.has(name)) invalidReasons.push(`duplicate section "${name}" in pass`);
      else { sectionSet.add(name); sections.push(name); }
      lastFailCheck = null;
      continue;
    }
    const m = /^(ok {3}|FAIL |n\/a {2})(.*)$/.exec(line);
    if (!m) {
      const parsedFooter = parseFooter(line);
      if (parsedFooter) {
        footerCount += 1;
        if (footerCount > 1) invalidReasons.push('duplicate footer line in single pass');
        said = line;
        footer = parsedFooter;
        lastFailCheck = null;
        continue;
      }
      if (lastFailCheck && /^\s+at\s+/.test(line)) {
        const prev = attachedStacks.get(lastFailCheck) || '';
        attachedStacks.set(lastFailCheck, prev ? `${prev}\n${line}` : line);
      } else if (line.trim()) {
        lastFailCheck = null;
      }
      continue;
    }
    const status = m[1].trim() === 'ok' ? 'ok' : m[1].trim() === 'FAIL' ? 'FAIL' : 'n/a';
    const cut = m[2].indexOf('  ');
    let what = (cut < 0 ? m[2] : m[2].slice(0, cut)).trim();
    const more = cut < 0 ? '' : m[2].slice(cut + 2).trim();
    let sec = section || WHOLE;
    const threw = /^section "(.*)" (threw|worker exited \(.*\)|missing result)$/.exec(what);
    if (threw) {
      sec = threw[1];
      what = `the section ${threw[2].replace(/ \(.*\)$/, '')}`;
      if (what === 'the section worker exited') invalidReasons.push(`worker exited abnormally during section "${sec}"`);
      if (what === 'the section missing result') invalidReasons.push(`missing result for section "${sec}"`);
    }
    const base = keyOf(sec, what), nth = seen.get(base) || 0;
    seen.set(base, nth + 1);
    const check = { section: sec, sectionId: sec !== WHOLE ? sectionIdOf(sec) : null, what, more, status, key: keyOf(sec, what, nth) };
    if (what === 'the section threw' && status === 'FAIL') {
      const fp = fingerprintError({ kind: 'section.throw', message: more, section: sec, phase: 'run' });
      check.errorFingerprint = fp;
      check.fingerprint = fp.fingerprint;
    }
    if (status === 'n/a') {
      const reason = parseNaReason(what, more);
      check.reason = reason;
      skips.push({ section: sec, what, key: check.key, reason });
    }
    checks.push(check);
    lastFailCheck = status === 'FAIL' ? check : null;
  }

  // The run's own last check ("no error was logged") stands immediately before the footer.
  const last = checks[checks.length - 1];
  let wholeErrorCheck = null;
  if (said && last && last.what === 'no error was logged') {
    last.section = WHOLE;
    last.sectionId = null;
    last.key = keyOf(WHOLE, last.what);
    wholeErrorCheck = last;
  }
  // Attach any legacy stack lines onto threw checks too
  for (const c of checks) {
    if (c.what === 'the section threw' && attachedStacks.has(c)) {
      const fp = fingerprintError({ kind: 'section.throw', message: c.more, stack: attachedStacks.get(c), section: c.section, phase: 'run' });
      c.errorFingerprint = fp;
      c.fingerprint = fp.fingerprint;
    }
  }

  const parsedOk = checks.filter((c) => c.status === 'ok').length;
  const parsedFail = checks.filter((c) => c.status === 'FAIL').length;
  const parsedUnjudged = checks.filter((c) => c.status === 'n/a').length;
  const parsedTotal = parsedOk + parsedFail;

  // Footer arithmetic reconciliation
  if (!footer) {
    invalidReasons.push('missing footer line ("N of M checks passed")');
  } else {
    if (footer.total !== parsedTotal) {
      invalidReasons.push(`footer total mismatch: footer says ${footer.total} checks, parsed ${parsedTotal}`);
    }
    if (footer.passed !== parsedOk) {
      invalidReasons.push(`footer passed mismatch: footer says ${footer.passed} passed, parsed ${parsedOk}`);
    }
    if (footer.total - footer.passed !== parsedFail) {
      invalidReasons.push(`footer failed mismatch: footer says ${footer.total - footer.passed} failed, parsed ${parsedFail}`);
    }
    if ((footer.hasUnjudgedText || parsedUnjudged > 0) && footer.unjudged !== parsedUnjudged) {
      invalidReasons.push(`footer unjudged mismatch: footer says ${footer.unjudged} not judged, parsed ${parsedUnjudged}`);
    }
  }

  // Errors & structured verification
  let errors = [];
  let globalErrors = [];
  let errorsTruncated = false;
  let build = null;
  let workers = null;
  let finalChecks = checks;
  let finalSections = sections;
  let finalSkips = skips;

  if (sawStructured) {
    if (!plan) invalidReasons.push('missing run plan record');
    if (!runMeta) invalidReasons.push('missing run summary record (truncated run)');
    if (plan && runMeta && plan.runId !== runMeta.runId) {
      invalidReasons.push(`runId mismatch between plan (${plan.runId}) and run summary (${runMeta.runId})`);
    }
    const runId = plan?.runId || runMeta?.runId || null;
    if (plan && (!Array.isArray(plan.selectedSections) || plan.selectedSections.length === 0)) {
      invalidReasons.push('empty section selection in run plan');
    }
    for (const sr of sectionRecords) {
      if (runId && sr.runId !== runId) invalidReasons.push(`section "${sr.section}" runId mismatch (${sr.runId} !== ${runId})`);
      if (sr.status === 'worker_exited') invalidReasons.push(`worker exited abnormally in section "${sr.section}"`);
      if (sr.status === 'missing') invalidReasons.push(`missing result for section "${sr.section}"`);
    }
    if (plan && Array.isArray(plan.selectedSections)) {
      const skippedIds = new Set((plan.skippedSections || []).map((s) => s.id));
      for (const s of plan.selectedSections) {
        if (!seenSectionRecordIds.has(s.id) && !skippedIds.has(s.id)) {
          invalidReasons.push(`missing section record for declared section "${s.name}"`);
        }
      }
      if (sectionRecords.length > plan.selectedSections.length) {
        invalidReasons.push(`unexpected extra section records (${sectionRecords.length} > ${plan.selectedSections.length})`);
      }
    }
    if (runMeta) {
      if (runMeta.exitKind === 'invalid') {
        invalidReasons.push(...(runMeta.invalidReasons?.length ? runMeta.invalidReasons : ['run reported invalid exitKind']));
      } else if (Array.isArray(runMeta.invalidReasons) && runMeta.invalidReasons.length) {
        invalidReasons.push(...runMeta.invalidReasons);
      }
      if (runMeta.workers) {
        workers = runMeta.workers;
        if ((workers.crashed || 0) > 0) invalidReasons.push(`${workers.crashed} worker(s) crashed`);
        if (Number.isFinite(workers.spawned) && Number.isFinite(workers.completed) && workers.completed < workers.spawned) {
          invalidReasons.push(`incomplete workers: ${workers.completed} of ${workers.spawned} completed`);
        }
        const expectedSha = plan?.expectedManifest?.indexSha256 || runMeta.servedSha256 || null;
        const expectedBuild = plan?.expectedManifest?.bundleStamp?.build || runMeta.bundleStamp?.build || null;
        const expectedBuildTs = plan?.expectedManifest?.bundleStamp?.buildTs || runMeta.bundleStamp?.buildTs || null;
        const digests = Array.isArray(workers.digests) ? workers.digests : [];
        if (digests.length === 0 && (workers.spawned || 0) > 0) {
          invalidReasons.push('no worker build digest verification records');
        }
        for (const wd of digests) {
          if (wd.ok === false) invalidReasons.push(`worker ${wd.workerId || '?'} failed build verification: ${wd.reason || 'mismatch'}`);
          if (expectedSha && wd.servedSha256 && wd.servedSha256 !== expectedSha) {
            invalidReasons.push(`worker ${wd.workerId || '?'} served digest mismatch (${wd.servedSha256.slice(0, 12)} !== ${expectedSha.slice(0, 12)})`);
          }
          if (expectedBuild && wd.loadedBuild && wd.loadedBuild !== expectedBuild) {
            invalidReasons.push(`worker ${wd.workerId || '?'} loaded build stamp mismatch (${wd.loadedBuild} !== ${expectedBuild})`);
          }
          if (expectedBuildTs && wd.loadedBuildTs && wd.loadedBuildTs !== expectedBuildTs) {
            invalidReasons.push(`worker ${wd.workerId || '?'} loaded buildTs mismatch (${wd.loadedBuildTs} !== ${expectedBuildTs})`);
          }
          if (wd.swControlled) {
            invalidReasons.push(`worker ${wd.workerId || '?'} had active service worker controller`);
          }
        }
      }
      // Verify section-level served digests too
      const expectedSha = plan?.expectedManifest?.indexSha256 || runMeta.servedSha256 || null;
      for (const sr of sectionRecords) {
        if (expectedSha && sr.servedSha256 && sr.servedSha256 !== expectedSha) {
          invalidReasons.push(`section "${sr.section}" served digest mismatch (${sr.servedSha256.slice(0, 12)} !== ${expectedSha.slice(0, 12)})`);
        }
      }
      // Reconcile structured totals against parsed human lines & footer
      if (runMeta.totals) {
        if (runMeta.totals.total !== parsedTotal || runMeta.totals.passed !== parsedOk || runMeta.totals.failed !== parsedFail) {
          invalidReasons.push(
            `structured totals (${runMeta.totals.passed}/${runMeta.totals.total}, ${runMeta.totals.failed} fail) do not match parsed checks (${parsedOk}/${parsedTotal}, ${parsedFail} fail)`,
          );
        }
      }
      // Reconcile section records with checks (prefer structured checks for stable id/params when present)
      if (sectionRecords.length > 0 && sectionRecords.every((sr) => Array.isArray(sr.checks))) {
        const rebuilt = [];
        const rebuiltSkips = [];
        for (const sr of sectionRecords) {
          for (const c of sr.checks) {
            const extra = c.id ? { id: c.id, params: c.params } : (c.params !== undefined && c.params !== null ? { params: c.params } : null);
            const key = c.key || keyOf(c.section || sr.section, c.what, (c.nth || 1) - 1, extra);
            const item = { ...c, section: c.section || sr.section, sectionId: sr.sectionId, key };
            rebuilt.push(item);
            if (item.status === 'n/a') {
              rebuiltSkips.push({ section: item.section, what: item.what, key: item.key, reason: item.reason || parseNaReason(item.what, item.more) });
            }
          }
        }
        if (wholeErrorCheck) rebuilt.push(wholeErrorCheck);
        if (rebuilt.filter((c) => c.status !== 'n/a').length === parsedTotal) {
          finalChecks = rebuilt;
          finalSkips = rebuiltSkips;
        } else {
          invalidReasons.push(`structured check count (${rebuilt.filter((c) => c.status !== 'n/a').length}) differs from parsed check count (${parsedTotal})`);
        }
      }
      // Full non-truncated error fingerprints from structured records
      const secErrs = sectionRecords.flatMap((sr) => (Array.isArray(sr.errors) ? sr.errors : []));
      globalErrors = aggregateErrors(Array.isArray(runMeta.globalErrors) ? runMeta.globalErrors : []);
      errors = Array.isArray(runMeta.allErrorFingerprints)
        ? aggregateErrors(runMeta.allErrorFingerprints)
        : aggregateErrors([...secErrs, ...globalErrors]);
      // Cross-check: if structured errors exist but wholeErrorCheck passed (or vice versa)
      if (wholeErrorCheck && wholeErrorCheck.status === 'ok' && errors.length > 0) {
        invalidReasons.push(`structured records contain ${errors.length} error(s) while whole-run check passed`);
      }
      if (wholeErrorCheck && wholeErrorCheck.status === 'FAIL' && errors.length === 0) {
        invalidReasons.push('whole-run error check failed with zero structured error records');
      }
      build = {
        sourceRev: runMeta.sourceRev ?? plan?.sourceRev ?? null,
        sourceShortRev: runMeta.sourceShortRev ?? plan?.sourceShortRev ?? null,
        sourceDirty: runMeta.sourceDirty ?? plan?.sourceDirty ?? null,
        sourceDigest: runMeta.sourceDigest ?? plan?.sourceDigest ?? null,
        bundleStamp: runMeta.bundleStamp ?? plan?.expectedManifest?.bundleStamp ?? null,
        servedSha256: runMeta.servedSha256 ?? plan?.expectedManifest?.indexSha256 ?? null,
        servedMode: plan?.servedMode ?? null,
      };
      if (plan?.selectedSections?.length) {
        finalSections = sectionRecords.map((sr) => sr.section);
      }
    }
  } else {
    // Legacy text transcript: extract errors from wholeErrorCheck (and detect truncation)
    if (sections.length === 0 && checks.length > 0) {
      invalidReasons.push('no section headers ("# <name>") found in run');
    } else if (sections.length === 0) {
      invalidReasons.push('empty run (no sections or checks)');
    }
    if (wholeErrorCheck && wholeErrorCheck.status === 'FAIL') {
      const parsedErrs = parseLegacyErrorLine(wholeErrorCheck.more, attachedStacks.get(wholeErrorCheck) || '');
      errors = parsedErrs.records;
      globalErrors = parsedErrs.records;
      errorsTruncated = parsedErrs.truncated;
      if (errorsTruncated) {
        invalidReasons.push('legacy error summary was truncated ("+N more") without structured error records');
      }
    }
  }

  return {
    structured: sawStructured,
    legacy: !sawStructured,
    runId: plan?.runId || runMeta?.runId || null,
    plan,
    runMeta,
    checks: finalChecks,
    sections: finalSections,
    sectionRecords,
    skips: finalSkips,
    skippedSections: plan?.skippedSections || [],
    errors,
    globalErrors,
    errorsTruncated,
    total: parsedTotal,
    passed: parsedOk,
    failed: parsedFail,
    unjudged: parsedUnjudged,
    said,
    footer,
    build,
    workers,
    valid: invalidReasons.length === 0,
    invalidReasons,
  };
}

/** Validate a parsed pass independently against expected exit code, sections, runId, and build manifest. */
export function validatePass(run, opts = {}) {
  const reasons = [...(run?.invalidReasons || [])];
  if (!run || typeof run !== 'object') {
    return { valid: false, invalidReasons: ['no run data to validate'] };
  }
  if (!run.said || !run.footer) {
    if (!reasons.some((r) => r.includes('footer'))) reasons.push('missing footer line ("N of M checks passed")');
  }
  if (!run.sections || run.sections.length === 0) {
    if (!reasons.some((r) => r.includes('section'))) reasons.push('empty section selection (0 sections ran)');
  }
  if (opts.signal) {
    reasons.push(`process terminated by signal ${opts.signal}`);
  }
  if (opts.exitCode !== undefined && opts.exitCode !== null) {
    const code = Number(opts.exitCode);
    if (code === 124 || code === 137 || code === 143) {
      reasons.push(`run timed out or was killed (exit ${code})`);
    } else if (code !== 0 && code !== 1) {
      reasons.push(`abnormal exit code ${code}`);
    } else if (code === 0 && run.failed > 0) {
      reasons.push(`exit code 0 contradicts ${run.failed} failed check(s)`);
    } else if (code === 1 && run.failed === 0) {
      reasons.push('exit code 1 contradicts 0 failed checks');
    }
  }
  if (opts.expectedRunId && run.runId && run.runId !== opts.expectedRunId) {
    reasons.push(`runId mismatch: expected ${opts.expectedRunId}, got ${run.runId}`);
  }
  if (Array.isArray(opts.expectedSections) && opts.expectedSections.length > 0) {
    const ran = new Set(run.sections || []);
    const skipped = new Set((run.skippedSections || []).map((s) => s.name));
    for (const sec of opts.expectedSections) {
      if (!ran.has(sec) && !skipped.has(sec)) {
        reasons.push(`missing expected section "${sec}"`);
      }
    }
  }
  const expSha = opts.expectedServedSha256 || opts.expectedManifest?.indexSha256 || null;
  if (expSha && run.build?.servedSha256 && run.build.servedSha256 !== expSha) {
    reasons.push(`served build digest mismatch: expected ${expSha.slice(0, 12)}, got ${run.build.servedSha256.slice(0, 12)}`);
  }
  if (opts.requireManifest && !run.build?.servedSha256) {
    reasons.push('missing served build digest in run output');
  }
  if (opts.expectedManifest?.bundleStamp?.build && run.build?.bundleStamp?.build
      && run.build.bundleStamp.build !== opts.expectedManifest.bundleStamp.build) {
    reasons.push(`loaded build stamp mismatch: expected ${opts.expectedManifest.bundleStamp.build}, got ${run.build.bundleStamp.build}`);
  }
  if (opts.expectedManifest?.bundleStamp?.buildTs && run.build?.bundleStamp?.buildTs
      && run.build.bundleStamp.buildTs !== opts.expectedManifest.bundleStamp.buildTs) {
    reasons.push(`loaded buildTs mismatch: expected ${opts.expectedManifest.bundleStamp.buildTs}, got ${run.build.bundleStamp.buildTs}`);
  }
  const unique = [...new Set(reasons)];
  return { valid: unique.length === 0, invalidReasons: unique };
}

// ------------------------------------------------------------------------------------------------ baseline & compare
/** The baseline's entries as keys. */
export const baselineKeys = (baseline) => new Map(((baseline && baseline.failing) || []).map((e) => [entryKey(e), e]));

/**
 * A run set against the baseline.
 *   fresh    failing now and not matched in the baseline: what the ratchet refuses
 *   known    failing now and matched in the baseline
 *   mended   named, in a section that ran, and explicitly observed passing now
 *   gone     named, in a section that ran, and no such check any more (renamed or removed: NEVER treated as a pass)
 *   quiet    named as flaky and passing now: left in
 *
 * Blanket "(the whole run) no error was logged" entries (without a narrow error fingerprint) NEVER exempt concrete
 * errors: every distinct error fingerprint in `run.errors` is evaluated independently.
 */
export function compare(run, baseline, { whole = true } = {}) {
  const entries = (baseline && Array.isArray(baseline.failing)) ? baseline.failing : [];
  const named = baselineKeys(baseline);
  const narrowErrorEntries = entries.filter(isNarrowErrorEntry);
  const blanketErrorEntries = entries.filter(isBlanketErrorEntry);

  const ran = new Set(run.sections || []);
  const regularChecks = (run.checks || []).filter((c) => !(c.section === WHOLE && c.what === 'no error was logged'));
  const wholeErrCheck = (run.checks || []).find((c) => c.section === WHOLE && c.what === 'no error was logged') || null;
  const now = new Map(regularChecks.map((c) => [c.key, c]));

  const fresh = [], known = [], mended = [], gone = [], quiet = [];
  const matchedErrorEntryKeys = new Set();
  const matchedRegularEntryKeys = new Set();

  // 1. Regular checks (non-whole-run-error)
  for (const c of regularChecks) {
    if (c.status !== 'FAIL') continue;
    // Section-level "no error was logged" must never be masked by a blanket entry either.
    if (c.what === 'no error was logged') {
      const fp = fingerprintError({ kind: 'logged', message: c.more, section: c.section, phase: 'run' });
      const item = { ...c, fingerprint: fp.fingerprint, errorFingerprint: fp };
      const hit = narrowErrorEntries.find((e) => matchesErrorEntry(fp, e));
      if (hit) { matchedErrorEntryKeys.add(entryKey(hit)); known.push(item); }
      else fresh.push(item);
      continue;
    }
    const fpKey = c.fingerprint ? keyOf(c.section, c.what, 0, { fingerprint: c.fingerprint }) : '';
    const baseEntry = (fpKey && named.get(fpKey)) || named.get(c.key);
    if (!baseEntry) {
      fresh.push(c);
      continue;
    }
    // If the baseline entry pins an error fingerprint (e.g. "the section threw"), require the same error fingerprint!
    if (baseEntry.fingerprint || baseEntry.errorFingerprint) {
      const wantFp = entryFingerprintOf(baseEntry);
      const gotFp = c.fingerprint || (c.errorFingerprint ? c.errorFingerprint.fingerprint : '');
      if (wantFp && gotFp && wantFp === gotFp) {
        matchedRegularEntryKeys.add(entryKey(baseEntry));
        known.push(c);
      } else {
        fresh.push(c);
      }
      continue;
    }
    matchedRegularEntryKeys.add(entryKey(baseEntry));
    known.push(c);
  }

  // 2. Complete set of error fingerprints (NEVER truncated to 3; NEVER masked by blanket "no error was logged")
  const observedErrors = Array.isArray(run.errors) ? run.errors : [];
  if (observedErrors.length > 0) {
    for (const ef of observedErrors) {
      const item = errorCheckItem(ef);
      const hit = narrowErrorEntries.find((e) => matchesErrorEntry(ef, e));
      if (hit) {
        matchedErrorEntryKeys.add(entryKey(hit));
        known.push(item);
      } else {
        fresh.push(item);
      }
    }
  } else if (wholeErrCheck && wholeErrCheck.status === 'FAIL') {
    // Fallback if a failing wholeErrCheck arrived without run.errors populated
    const parsed = parseLegacyErrorLine(wholeErrCheck.more);
    for (const ef of parsed.records) {
      const item = errorCheckItem(ef);
      const hit = narrowErrorEntries.find((e) => matchesErrorEntry(ef, e));
      if (hit) {
        matchedErrorEntryKeys.add(entryKey(hit));
        known.push(item);
      } else {
        fresh.push(item);
      }
    }
  }

  // 3. Mended, gone, quiet
  for (const [key, e] of named) {
    if (isBlanketErrorEntry(e)) {
      // Blanket legacy entry: only mended if the whole run explicitly logged 0 errors.
      if (e.section === WHOLE && run.said && whole && wholeErrCheck && wholeErrCheck.status === 'ok' && observedErrors.length === 0) {
        (e.flaky ? quiet : mended).push(e);
      }
      continue;
    }
    if (isNarrowErrorEntry(e)) {
      const scopeRan = e.section === WHOLE ? Boolean(run.said && whole) : ran.has(e.section);
      if (!scopeRan) continue;
      if (matchedErrorEntryKeys.has(key)) continue;
      // Only mark mended when we actually have error observation for that scope (whole run finished or section ran cleanly).
      if (e.section === WHOLE && !wholeErrCheck) continue;
      (e.flaky ? quiet : mended).push(e);
      continue;
    }
    if (!(ran.has(e.section) || (e.section === WHOLE && run.said && whole))) continue;
    if (matchedRegularEntryKeys.has(key)) continue;
    const c = now.get(key);
    if (!c) gone.push(e);
    else if (c.status === 'ok') (e.flaky ? quiet : mended).push(e);
  }

  return { fresh, known, mended, gone, quiet, legacyBlanketEntries: blanketErrorEntries };
}

// ------------------------------------------------------------------------------------------------ unified reconciliation
function briefCheck(c) {
  if (!c) return null;
  return {
    section: c.section,
    what: c.what,
    status: c.status,
    key: c.key,
    ...(c.more ? { more: c.more } : {}),
    ...(c.id ? { id: c.id } : {}),
    ...(c.params !== undefined && c.params !== null ? { params: c.params } : {}),
    ...(c.fingerprint ? { fingerprint: c.fingerprint } : {}),
    ...(c.errorFingerprint ? { errorFingerprint: c.errorFingerprint } : {}),
  };
}

/**
 * Unified multi-pass verdict reconciliation engine.
 * Validates pass 1 and (when present/required) pass 2 independently, compares BOTH against the SAME baseline,
 * keeps any new failure from pass 2, separates pass-1-only flakes after a complete clean retry (recording both
 * attempts), keeps never-retried failures unresolved, and returns Invalid (exit 2) on any harness/integrity fault.
 */
export function reconcileRuns({
  pass1,
  pass2 = null,
  baseline,
  whole = true,
  sectionsListed = null,
  pass1Exit = null,
  pass2Exit = null,
  retrySections = null,
  expectedManifest = null,
  requireManifest = false,
  requireCompleteRetry = false,
} = {}) {
  const v1Check = validatePass(pass1, {
    exitCode: pass1Exit,
    expectedManifest,
    requireManifest,
  });
  const baseCount = Array.isArray(baseline?.failing) ? baseline.failing.length : 0;

  if (!v1Check.valid) {
    const partial = pass1 && baseline ? compare(pass1, baseline, { whole: false }) : null;
    return {
      schema: VERDICT_SCHEMA,
      status: 'invalid',
      exitCode: 2,
      valid: false,
      invalidReasons: v1Check.invalidReasons,
      whole: false,
      sectionsListed,
      sectionsRan: pass1?.sections?.length ?? 0,
      runId: pass1?.runId ?? null,
      retryRunId: pass2?.runId ?? null,
      build: pass1?.build ?? null,
      pass1: {
        valid: false,
        invalidReasons: v1Check.invalidReasons,
        total: pass1?.total ?? 0,
        passed: pass1?.passed ?? 0,
        failed: pass1?.failed ?? 0,
        unjudged: pass1?.unjudged ?? 0,
        sections: pass1?.sections?.length ?? 0,
        footer: pass1?.said ?? '',
        exitCode: pass1Exit,
      },
      pass2: null,
      counts: {
        total: pass1?.total ?? 0,
        failed: pass1?.failed ?? 0,
        known: 0,
        fresh: 0,
        flaky: 0,
        mended: 0,
        gone: 0,
        quiet: 0,
        unjudged: pass1?.unjudged ?? 0,
        baseline: baseCount,
      },
      fresh: [],
      known: [],
      flaky: [],
      mended: [],
      gone: [],
      quiet: [],
      unresolved: [],
      skips: pass1?.skips || [],
      errors: {
        pass1: pass1?.errors || [],
        pass2: [],
        globalPass1: pass1?.globalErrors || [],
        globalPass2: [],
      },
      partialFresh: partial ? partial.fresh.length : null,
      tightenAllowed: false,
    };
  }

  const cmp1 = compare(pass1, baseline, { whole });
  const pass1ByKey = new Map((pass1.checks || []).map((c) => [c.key, c]));

  // No retry performed and none expected
  if (!pass2 && !requireCompleteRetry) {
    const status = cmp1.fresh.length ? 'fresh' : 'pass';
    const exitCode = cmp1.fresh.length ? 1 : 0;
    return {
      schema: VERDICT_SCHEMA,
      status,
      exitCode,
      valid: true,
      invalidReasons: [],
      whole,
      sectionsListed,
      sectionsRan: pass1.sections.length,
      runId: pass1.runId ?? null,
      retryRunId: null,
      build: pass1.build ?? null,
      pass1: {
        valid: true,
        invalidReasons: [],
        total: pass1.total,
        passed: pass1.passed,
        failed: pass1.failed,
        unjudged: pass1.unjudged,
        sections: pass1.sections.length,
        footer: pass1.said,
        exitCode: pass1Exit,
      },
      pass2: null,
      counts: {
        total: pass1.total,
        failed: pass1.failed,
        known: cmp1.known.length,
        fresh: cmp1.fresh.length,
        flaky: 0,
        mended: cmp1.mended.length,
        gone: cmp1.gone.length,
        quiet: cmp1.quiet.length,
        unjudged: pass1.unjudged,
        baseline: baseCount,
      },
      fresh: cmp1.fresh.map((c) => ({ ...c, attempt: 'pass1', pass1: briefCheck(c), pass2: null })),
      known: cmp1.known,
      flaky: [],
      mended: cmp1.mended,
      gone: cmp1.gone,
      quiet: cmp1.quiet,
      unresolved: [],
      skips: pass1.skips || [],
      errors: {
        pass1: pass1.errors || [],
        pass2: [],
        globalPass1: pass1.globalErrors || [],
        globalPass2: [],
      },
      partialFresh: null,
      tightenAllowed: Boolean(whole && cmp1.fresh.length === 0),
    };
  }

  // Pass 2 (isolated retry) was run or required: validate pass 2 independently!
  const expectedRetrySecs = Array.isArray(retrySections)
    ? retrySections
    : [...new Set(cmp1.fresh.map((c) => c.section))].filter((s) => s !== WHOLE);

  const v2Check = validatePass(pass2, {
    exitCode: pass2Exit,
    expectedSections: expectedRetrySecs,
    expectedManifest,
    expectedServedSha256: pass1.build?.servedSha256 || expectedManifest?.indexSha256 || null,
    requireManifest,
  });

  if (!v2Check.valid) {
    // Compute diagnostic upper bound of remaining fresh checks before the cut (for mini-result partialFresh)
    const p2Map = new Map((pass2?.checks || []).map((c) => [c.key, c.status]));
    const passedBeforeCut = cmp1.fresh.filter((c) => !c.isErrorRecord && c.section !== WHOLE && p2Map.get(c.key) === 'ok').length;
    const partialFresh = Math.max(0, cmp1.fresh.length - passedBeforeCut);
    return {
      schema: VERDICT_SCHEMA,
      status: 'invalid',
      exitCode: 2,
      valid: false,
      invalidReasons: v2Check.invalidReasons.map((r) => `retry pass: ${r}`),
      whole: false,
      sectionsListed,
      sectionsRan: pass1.sections.length,
      runId: pass1.runId ?? null,
      retryRunId: pass2?.runId ?? null,
      build: pass1.build ?? null,
      pass1: {
        valid: true,
        invalidReasons: [],
        total: pass1.total,
        passed: pass1.passed,
        failed: pass1.failed,
        unjudged: pass1.unjudged,
        sections: pass1.sections.length,
        footer: pass1.said,
        exitCode: pass1Exit,
      },
      pass2: {
        valid: false,
        invalidReasons: v2Check.invalidReasons,
        total: pass2?.total ?? 0,
        passed: pass2?.passed ?? 0,
        failed: pass2?.failed ?? 0,
        unjudged: pass2?.unjudged ?? 0,
        sections: pass2?.sections || [],
        footer: pass2?.said ?? '',
        exitCode: pass2Exit,
      },
      counts: {
        total: pass1.total,
        failed: pass1.failed,
        known: 0,
        fresh: 0,
        flaky: 0,
        mended: 0,
        gone: 0,
        quiet: 0,
        unjudged: pass1.unjudged,
        baseline: baseCount,
      },
      fresh: [],
      known: [],
      flaky: [],
      mended: [],
      gone: [],
      quiet: [],
      unresolved: [],
      skips: pass1.skips || [],
      errors: {
        pass1: pass1.errors || [],
        pass2: pass2?.errors || [],
        globalPass1: pass1.globalErrors || [],
        globalPass2: pass2?.globalErrors || [],
      },
      partialFresh,
      tightenAllowed: false,
    };
  }

  // Both passes are independently valid and built from identical bytes: compare pass 2 to the SAME baseline!
  const cmp2 = compare(pass2, baseline, { whole: false });
  const pass2ByKey = new Map((pass2.checks || []).map((c) => [c.key, c]));
  const pass2RanSections = new Set(pass2.sections || []);
  const pass2FreshByKey = new Map(cmp2.fresh.map((c) => [c.key, c]));
  const pass2ErrorByKey = new Map((pass2.errors || []).map((ef) => [errorCheckItem(ef).key, errorCheckItem(ef)]));

  const finalFresh = [];
  const finalFlaky = [];
  const unresolved = [];
  const accountedPass2Keys = new Set();

  // Reconcile every pass-1 fresh failure
  for (const c1 of cmp1.fresh) {
    if (c1.section === WHOLE) {
      // Unattributed global error cannot be isolated to a single section retry: stays unresolved & fresh!
      const p2Err = pass2ErrorByKey.get(c1.key) || null;
      if (p2Err) accountedPass2Keys.add(c1.key);
      const rec = { ...c1, attempt: p2Err ? 'both' : 'unresolved', pass1: briefCheck(c1), pass2: briefCheck(p2Err) };
      finalFresh.push(rec);
      if (!p2Err) unresolved.push(rec);
      continue;
    }

    if (!pass2RanSections.has(c1.section)) {
      // Section never reran: stays unresolved & fresh!
      const rec = { ...c1, attempt: 'unresolved', pass1: briefCheck(c1), pass2: null };
      finalFresh.push(rec);
      unresolved.push(rec);
      continue;
    }

    if (c1.isErrorRecord) {
      const p2Err = pass2ErrorByKey.get(c1.key) || pass2FreshByKey.get(c1.key) || null;
      if (p2Err) {
        accountedPass2Keys.add(c1.key);
        finalFresh.push({ ...c1, attempt: 'both', pass1: briefCheck(c1), pass2: briefCheck(p2Err) });
      } else {
        // Section reran cleanly and did NOT emit this error fingerprint
        finalFlaky.push({
          ...c1,
          attempt: 'pass1-only',
          pass1: briefCheck(c1),
          pass2: { section: c1.section, what: c1.what, status: 'ok', key: c1.key, fingerprint: c1.fingerprint },
        });
      }
      continue;
    }

    const c2 = pass2ByKey.get(c1.key);
    if (!c2) {
      // Check disappeared during retry: NEVER treat disappearance as a pass! Stays unresolved & fresh!
      const rec = { ...c1, attempt: 'unresolved', pass1: briefCheck(c1), pass2: null };
      finalFresh.push(rec);
      unresolved.push(rec);
    } else if (c2.status === 'ok') {
      finalFlaky.push({ ...c1, attempt: 'pass1-only', pass1: briefCheck(c1), pass2: briefCheck(c2) });
    } else if (c2.status === 'FAIL') {
      accountedPass2Keys.add(c1.key);
      finalFresh.push({ ...c1, attempt: 'both', pass1: briefCheck(c1), pass2: briefCheck(c2) });
    } else {
      // n/a on retry: not a clean pass!
      const rec = { ...c1, attempt: 'unresolved', pass1: briefCheck(c1), pass2: briefCheck(c2) };
      finalFresh.push(rec);
      unresolved.push(rec);
    }
  }

  // Keep EVERY new failure from pass 2 (e.g., A passed and B failed for the first time in pass 2, or a new error appeared!)
  for (const c2 of cmp2.fresh) {
    if (accountedPass2Keys.has(c2.key)) continue;
    finalFresh.push({
      ...c2,
      attempt: 'retry-only',
      pass1: briefCheck(pass1ByKey.get(c2.key) || null),
      pass2: briefCheck(c2),
    });
  }

  // Preserve the project's explicit flake policy:
  // - fresh > 0 -> Fresh · exit 1
  // - fresh === 0 && flaky > 0 (after valid complete clean retry) -> Flaky · exit 0 (recording both attempts)
  // - fresh === 0 && flaky === 0 -> Pass · exit 0
  const status = finalFresh.length > 0 ? 'fresh' : finalFlaky.length > 0 ? 'flaky' : 'pass';
  const exitCode = finalFresh.length > 0 ? 1 : 0;

  return {
    schema: VERDICT_SCHEMA,
    status,
    exitCode,
    valid: true,
    invalidReasons: [],
    whole,
    sectionsListed,
    sectionsRan: pass1.sections.length,
    runId: pass1.runId ?? null,
    retryRunId: pass2.runId ?? null,
    build: pass1.build ?? null,
    pass1: {
      valid: true,
      invalidReasons: [],
      total: pass1.total,
      passed: pass1.passed,
      failed: pass1.failed,
      unjudged: pass1.unjudged,
      sections: pass1.sections.length,
      footer: pass1.said,
      exitCode: pass1Exit,
    },
    pass2: {
      valid: true,
      invalidReasons: [],
      total: pass2.total,
      passed: pass2.passed,
      failed: pass2.failed,
      unjudged: pass2.unjudged,
      sections: pass2.sections,
      footer: pass2.said,
      exitCode: pass2Exit,
    },
    counts: {
      total: pass1.total,
      failed: pass1.failed,
      known: cmp1.known.length,
      fresh: finalFresh.length,
      flaky: finalFlaky.length,
      mended: cmp1.mended.length,
      gone: cmp1.gone.length,
      quiet: cmp1.quiet.length,
      unjudged: pass1.unjudged,
      baseline: baseCount,
    },
    fresh: finalFresh,
    known: cmp1.known,
    flaky: finalFlaky,
    mended: cmp1.mended,
    gone: cmp1.gone,
    quiet: cmp1.quiet,
    unresolved,
    skips: pass1.skips || [],
    errors: {
      pass1: pass1.errors || [],
      pass2: pass2.errors || [],
      globalPass1: pass1.globalErrors || [],
      globalPass2: pass2.globalErrors || [],
    },
    partialFresh: null,
    tightenAllowed: Boolean(whole && finalFresh.length === 0),
  };
}

// ------------------------------------------------------------------------------------------------ transcript evaluation
/** Split a ratchet stdout transcript into pass 1, retry pass 2 (if any), and report lines (plus embedded verdict). */
export function splitRatchetOutput(text) {
  const lines = String(text ?? '').split('\n').map((l) => l.replace(/\r$/, ''));
  let embeddedVerdict = null;
  let embeddedVerdictMalformed = false;
  for (const l of lines) {
    if (l.startsWith(VERDICT_MARKER)) {
      try { embeddedVerdict = JSON.parse(l.slice(VERDICT_MARKER.length)); }
      catch { embeddedVerdictMalformed = true; }
    }
  }
  const rep = lines.findIndex((l) => HEAD_RE.test(l) || /^ratchet: INVALID/.test(l));
  const end = rep >= 0 ? rep : lines.length;
  const at = lines.slice(0, end).findIndex((l) => RERUN_RE.test(l.trim()));
  const againRaw = at >= 0 ? lines.slice(at + 1, end) : [];
  const again = againRaw.filter((l) => !ONCE_RE.test(l) && !ITEM_RE.test(l) && !l.startsWith(VERDICT_MARKER));
  const first = lines.slice(0, at >= 0 ? at : end).filter((l) => !l.startsWith(VERDICT_MARKER));
  const reportLines = rep >= 0 ? lines.slice(rep).filter((l) => !l.startsWith(VERDICT_MARKER)) : [];
  return {
    first,
    again,
    rerun: at >= 0 ? lines[at].trim() : null,
    report: reportLines,
    embeddedVerdict,
    embeddedVerdictMalformed,
  };
}

/**
 * Evaluate a full ratchet transcript (structured or legacy text) using the ONE unified verdict engine.
 * Consumed by tools/lib/main-check.mjs, tools/main-check.mjs, and tools/jerk-daily/lab/mini-result.mjs.
 */
export function evaluateRatchetTranscript(text, baseline, { whole = true, exitCode = null, sectionsListed = null } = {}) {
  const parts = splitRatchetOutput(text);
  const pass1 = parseRun(parts.first.join('\n'));
  const hasRetry = Boolean(parts.rerun);
  const pass2 = hasRetry ? parseRun(parts.again.join('\n')) : null;

  // Detect "(N of M sections ran: ...)" in report to derive whole when not explicitly forced false
  let inferredWhole = whole;
  let inferredListed = sectionsListed;
  for (const l of parts.report) {
    const m = NOT_WHOLE_RE.exec(l.trim());
    if (m) {
      inferredWhole = false;
      inferredListed = m[2] === '?' ? null : +m[2];
    }
  }
  if (parts.embeddedVerdict && typeof parts.embeddedVerdict.whole === 'boolean' && whole === true) {
    inferredWhole = parts.embeddedVerdict.whole;
  }
  if (parts.embeddedVerdict && Number.isFinite(parts.embeddedVerdict.sectionsListed) && inferredListed == null) {
    inferredListed = parts.embeddedVerdict.sectionsListed;
  }

  // If the embedded verdict itself was malformed, fail invalid immediately.
  if (parts.embeddedVerdictMalformed) {
    return {
      schema: VERDICT_SCHEMA,
      status: 'invalid',
      exitCode: 2,
      valid: false,
      invalidReasons: ['malformed embedded verdict JSON record'],
      whole: false,
      sectionsListed: inferredListed,
      sectionsRan: pass1.sections.length,
      runId: pass1.runId,
      retryRunId: pass2?.runId ?? null,
      build: pass1.build,
      pass1: { valid: pass1.valid, invalidReasons: pass1.invalidReasons, total: pass1.total, passed: pass1.passed, failed: pass1.failed, unjudged: pass1.unjudged, sections: pass1.sections.length, footer: pass1.said, exitCode: null },
      pass2: null,
      counts: { total: pass1.total, failed: pass1.failed, known: 0, fresh: 0, flaky: 0, mended: 0, gone: 0, quiet: 0, unjudged: pass1.unjudged, baseline: baseline?.failing?.length || 0 },
      fresh: [], known: [], flaky: [], mended: [], gone: [], quiet: [], unresolved: [],
      skips: pass1.skips || [],
      errors: { pass1: pass1.errors || [], pass2: pass2?.errors || [], globalPass1: pass1.globalErrors || [], globalPass2: pass2?.globalErrors || [] },
      partialFresh: null,
      tightenAllowed: false,
      parts,
      parsedPass1: pass1,
      parsedPass2: pass2,
    };
  }

  // If the ratchet itself emitted an explicit INVALID verdict (e.g. build mismatch before checks ran)
  if (parts.embeddedVerdict && parts.embeddedVerdict.valid === false) {
    return {
      ...parts.embeddedVerdict,
      status: 'invalid',
      exitCode: 2,
      valid: false,
      tightenAllowed: false,
      parts,
      parsedPass1: pass1,
      parsedPass2: pass2,
    };
  }

  // Also check if overall process exitCode indicates invalid/timeout/crash (2, 124, 137, etc.)
  const fatalExit = exitCode !== null && exitCode !== undefined && exitCode !== 0 && exitCode !== 1;
  const verdict = reconcileRuns({
    pass1,
    pass2,
    baseline,
    whole: inferredWhole,
    sectionsListed: inferredListed,
    requireCompleteRetry: hasRetry,
  });

  const extraReasons = [];
  if (fatalExit) extraReasons.push(`ratchet exited abnormally (exit ${exitCode})`);
  if (!parts.report.length && !parts.embeddedVerdict) extraReasons.push('missing ratchet verdict report');
  if (parts.embeddedVerdict && verdict.valid) {
    if (parts.embeddedVerdict.status !== verdict.status || (parts.embeddedVerdict.counts?.fresh ?? null) !== verdict.counts.fresh) {
      // Only flag contradiction if the transcript's embedded verdict disagrees with re-evaluated verdict on the same baseline
      // (Note: callers evaluating an old log against a different baseline may legitimately differ, so check only structural mismatch.)
      if (parts.embeddedVerdict.valid === false) extraReasons.push('embedded verdict reported invalid');
    }
  }

  if (extraReasons.length && verdict.valid) {
    return {
      ...verdict,
      status: 'invalid',
      exitCode: 2,
      valid: false,
      invalidReasons: [...verdict.invalidReasons, ...extraReasons],
      whole: false,
      partialFresh: verdict.partialFresh ?? verdict.fresh.length,
      fresh: [],
      known: [],
      flaky: [],
      mended: [],
      gone: [],
      quiet: [],
      unresolved: [],
      tightenAllowed: false,
      parts,
      parsedPass1: pass1,
      parsedPass2: pass2,
    };
  }

  return {
    ...verdict,
    invalidReasons: [...new Set([...verdict.invalidReasons, ...extraReasons])],
    parts,
    parsedPass1: pass1,
    parsedPass2: pass2,
  };
}

// ------------------------------------------------------------------------------------------------ baseline editing
/**
 * The baseline after a run: ONLY explicitly mended checks (observed passing in a valid, complete, whole run) are taken
 * out; nothing is put in. Disappeared or renamed checks (`gone`) are NEVER silently treated as passes unless the caller
 * explicitly opts in via `{ includeGone: true }`.
 */
export function tighten(baseline, verdict, { includeGone = false, allowPartial = false } = {}) {
  if (!verdict || verdict.valid === false || verdict.tightenAllowed === false) {
    if (!allowPartial || !verdict || verdict.valid === false) return baseline;
  }
  if (!allowPartial && verdict.whole === false) return baseline;
  const remove = includeGone ? [...(verdict.mended || []), ...(verdict.gone || [])] : [...(verdict.mended || [])];
  if (!remove.length) return baseline;
  const out = new Set(remove.map((e) => entryKey(e)));
  return { ...baseline, failing: (baseline.failing || []).filter((e) => !out.has(entryKey(e))) };
}

/** A first baseline from a whole run: every check that fails in it, with narrow fingerprints for errors. */
export function firstBaseline(run, { at, build, on, also = null } = {}) {
  const secondMap = also ? new Map((also.checks || []).map((c) => [c.key, c.status])) : null;
  const secondErrs = also ? new Set((also.errors || []).map((ef) => errorCheckItem(ef).key)) : null;

  const failing = [];
  const seenKeys = new Set();

  const addRegular = (c, extra = {}) => {
    if (c.section === WHOLE && c.what === 'no error was logged') return;
    if (seenKeys.has(c.key)) return;
    seenKeys.add(c.key);
    failing.push(entryOf(c, at, extra));
  };
  const addError = (ef, extra = {}) => {
    const item = errorCheckItem(ef);
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    failing.push(entryOf(item, at, extra));
  };

  for (const c of run.checks || []) {
    if (c.status !== 'FAIL') continue;
    addRegular(c, secondMap && secondMap.get(c.key) === 'ok' ? { flaky: true } : {});
  }
  for (const ef of run.errors || []) {
    const item = errorCheckItem(ef);
    addError(ef, secondErrs && !secondErrs.has(item.key) ? { flaky: true } : {});
  }

  if (also) {
    for (const c of also.checks || []) {
      if (c.status !== 'FAIL') continue;
      addRegular(c, { flaky: true });
    }
    for (const ef of also.errors || []) {
      addError(ef, { flaky: true });
    }
  }

  return {
    about: 'The checks of tools/check.mjs that fail on main, each by its section and its words (and exact error fingerprint for errors). tools/ratchet.mjs refuses a failure that is not named here. An entry leaves when its check passes (--tighten); one is put in only on purpose, with its reason (--accept). "flaky" marks a check that failed in one of two runs of the same tree.',
    recorded: { at, build, on },
    failing,
  };
}

export function entryOf(check, at, extra = {}) {
  const out = { section: check.section, what: check.what };
  if (check.id) out.id = check.id;
  if (check.params !== undefined && check.params !== null) out.params = check.params;
  if (check.fingerprint || check.errorFingerprint) {
    const fp = check.errorFingerprint || fingerprintError({ message: check.more, section: check.section });
    out.fingerprint = check.fingerprint || fp.fingerprint;
    out.errorFingerprint = {
      kind: fp.kind,
      message: fp.message,
      frame: fp.frame || '',
      ...(fp.section && fp.section !== WHOLE ? { section: fp.section } : {}),
    };
  } else if (!check.id && (check.params === undefined || check.params === null)) {
    const nth = Number((check.key.split(SEP)[2]) || 1);
    if (nth > 1) out.nth = nth;
  }
  out.since = at;
  return { ...out, ...extra };
}

/** The baseline as text: one entry to a line, so that a change to it reads in a diff. */
export function baselineText(b) {
  const head = `{\n "about": ${JSON.stringify(b.about || '')},\n "recorded": ${JSON.stringify(b.recorded || {})},\n "failing": [`;
  const rows = (b.failing || []).map((e) => `  ${JSON.stringify(e)}`).join(',\n');
  return `${head}${rows ? `\n${rows}\n ` : ''}]\n}\n`;
}

// ------------------------------------------------------------------------------------------------ human report
const short = (s, n = 150) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));

/** The verdict in words: the lines a person or an agent reads. */
export function report(run, verdict, { baselinePath = 'test/check-baseline.json' } = {}) {
  const lines = [];
  const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
  if (verdict && verdict.valid === false) {
    lines.push(`ratchet: INVALID (exit 2) — ${(verdict.invalidReasons || ['run could not be validated']).join('; ')}`);
    if (run?.build) {
      const b = run.build;
      lines.push(`build: rev ${b.sourceShortRev || b.sourceRev || '?'}${b.sourceDirty ? ' (dirty)' : ''}; stamp ${b.bundleStamp?.build || '?'} (${b.bundleStamp?.buildTs || '?'}); served sha256 ${b.servedSha256 ? b.servedSha256.slice(0, 16) : '?'}`);
    }
    return lines;
  }
  const head = `ratchet: ${n(run.total, 'check')} in ${n(run.sections.length, 'section')}; ${run.failed} fail`;
  lines.push(
    verdict.fresh.length
      ? `${head}, ${verdict.fresh.length} of them NEW`
      : run.failed
        ? `${head}, each named in ${baselinePath}`
        : head,
  );
  if (run?.build && (run.build.servedSha256 || run.build.sourceShortRev)) {
    const b = run.build;
    lines.push(`build: rev ${b.sourceShortRev || b.sourceRev || '?'}${b.sourceDirty ? ' (dirty)' : ''}; stamp ${b.bundleStamp?.build || '?'} (${b.bundleStamp?.buildTs || '?'}); served sha256 ${b.servedSha256 ? b.servedSha256.slice(0, 16) : '?'}${b.servedMode ? ` [${b.servedMode}]` : ''}`);
  }
  const list = (title, items, more) => {
    if (!items || !items.length) return;
    lines.push(title);
    for (const c of items) {
      const fpTag = c.fingerprint ? ` [${c.fingerprint}]` : '';
      const attemptTag = c.attempt === 'retry-only' ? ' (NEW in retry)' : c.attempt === 'unresolved' ? ' (unresolved: never retried)' : '';
      const detail = more && c.more ? `  ${c.more.startsWith('(') ? short(c.more, 160) : `(${short(c.more, 160)})`}` : '';
      lines.push(`  - [${short(c.section, 70)}] ${short(c.what, 200)}${fpTag}${attemptTag}${detail}`);
    }
  };
  list(`NEW failures (${verdict.fresh.length}): a change may not add one. Mend it, or the change does not ship.`, verdict.fresh, true);
  if (verdict.flaky && verdict.flaky.length) {
    list(`flaky (${verdict.flaky.length}): failed in pass 1 and passed in isolated retry (both attempts recorded)`, verdict.flaky, true);
  }
  list(`mended (${verdict.mended.length}): named in the baseline and passing now; run with --tighten on a whole run to take them out`, verdict.mended);
  list(`gone (${verdict.gone.length}): named in the baseline, and no check says these words any more (renamed or removed — NEVER treated as a pass; inspect before changing the baseline)`, verdict.gone);
  if (verdict.quiet.length) lines.push(`${n(verdict.quiet.length, 'flaky check')} named in the baseline passed this time and stay${verdict.quiet.length === 1 ? 's' : ''} in`);
  return lines;
}
