// ratchet.mjs — what tools/ratchet.mjs works out apart from running the checks: a run's lines read into checks,
// and a run set against the list of checks known to fail on main (test/check-baseline.json).
//
// Why (docs/reports/why-you-find-problems-first, section 5): on the page this one came from, main's own code went
// from 2 failing browser checks to 85 in four days, and a new break was then one name among dozens. The rule here:
// a change may not add a failing check. A check is told by its section and its words.

export const WHOLE = '(the whole run)';
const SEP = '\u0001';

/** One key for a check: its section, its words, and which of them it is when a section says the same words twice. */
export const keyOf = (section, what, nth = 0) => `${section}${SEP}${what}${nth ? `${SEP}${nth + 1}` : ''}`;

/**
 * A run of tools/check.mjs, read. Its lines: "# <section>", then for each check "ok   <words>[  <measured>]",
 * "FAIL <words>[  <measured>]" or "n/a  <words>…" (not judged on that machine), and at the end the count.
 * Returns { checks: [{ section, what, more, status, key }], sections: [names], total, failed, said }.
 */
export function parseRun(text) {
  const checks = [], sections = [], seen = new Map();
  let section = '', said = '';
  const all = String(text || '').split('\n');
  for (let li = 0; li < all.length; li++) {
    const line = all[li].replace(/\r$/, '');
    if (line.startsWith('# ')) {
      const name = line.slice(2).trim();
      // (a line of a tool around the run, such as "# check exit 1", is not a section: sections come before checks)
      if (/^(check exit|exit|tree) /.test(name)) continue;
      section = name; if (!sections.includes(name)) sections.push(name);
      continue;
    }
    const m = /^(ok {3}|FAIL |n\/a {2})(.*)$/.exec(line);
    if (!m) { if (/^\d+ of \d+ checks passed/.test(line)) said = line; continue; }
    const status = m[1].trim() === 'ok' ? 'ok' : m[1].trim() === 'FAIL' ? 'FAIL' : 'n/a';
    const cut = m[2].indexOf('  ');
    let what = (cut < 0 ? m[2] : m[2].slice(0, cut)).trim();
    const more = cut < 0 ? '' : m[2].slice(cut + 2).trim();
    let sec = section || WHOLE;
    const threw = /^section "(.*)" (threw|worker exited \(.*\)|missing result)$/.exec(what);
    if (threw) { sec = threw[1]; what = `the section ${threw[2].replace(/ \(.*\)$/, '')}`; }
    const base = keyOf(sec, what), nth = seen.get(base) || 0;
    seen.set(base, nth + 1);
    checks.push({ section: sec, what, more, status, key: keyOf(sec, what, nth) });
  }
  // (the run's own last check, "no error was logged", is the last line of checks before the count, with the
  //  lines of an error's stack between them when it fails; a section may say the same words of itself)
  const last = checks[checks.length - 1];
  if (said && last && last.what === 'no error was logged') { last.section = WHOLE; last.key = keyOf(WHOLE, last.what); }
  return { checks, sections, total: checks.filter((c) => c.status !== 'n/a').length, failed: checks.filter((c) => c.status === 'FAIL').length, said };
}

/** The baseline's entries as keys. An entry: { section, what, nth?, since, flaky?, why? }. */
export const baselineKeys = (baseline) => new Map(((baseline && baseline.failing) || []).map((e) => [keyOf(e.section, e.what, (e.nth || 1) - 1), e]));

/**
 * A run set against the baseline.
 *   fresh    failing now and not named in the baseline: what the ratchet refuses
 *   known    failing now and named
 *   mended   named, in a section that ran, and passing now: to be taken out of the baseline
 *   gone     named, in a section that ran, and no such check any more (renamed or removed): to be looked at
 *   quiet    named as flaky and passing now: left in
 * `whole` says that every section ran: only then is the run's own last check ("no error was logged") judged as
 * mended, since a few sections that log no error say nothing of the rest.
 */
export function compare(run, baseline, { whole = true } = {}) {
  const named = baselineKeys(baseline), ran = new Set(run.sections), now = new Map(run.checks.map((c) => [c.key, c]));
  const fresh = [], known = [], mended = [], gone = [], quiet = [];
  for (const c of run.checks) {
    if (c.status !== 'FAIL') continue;
    (named.has(c.key) ? known : fresh).push(c);
  }
  for (const [key, e] of named) {
    if (!(ran.has(e.section) || (e.section === WHOLE && run.said && whole))) continue;
    const c = now.get(key);
    if (!c) gone.push(e);
    else if (c.status === 'ok') (e.flaky ? quiet : mended).push(e);
  }
  return { fresh, known, mended, gone, quiet };
}

/** The baseline after a run: the mended and the gone taken out, nothing put in. */
export function tighten(baseline, verdict) {
  const out = new Set([...verdict.mended, ...verdict.gone].map((e) => keyOf(e.section, e.what, (e.nth || 1) - 1)));
  return { ...baseline, failing: (baseline.failing || []).filter((e) => !out.has(keyOf(e.section, e.what, (e.nth || 1) - 1))) };
}

/** A first baseline from a whole run: every check that fails in it. `also` is a second run of the same tree. */
export function firstBaseline(run, { at, build, on, also = null } = {}) {
  const second = also ? new Map(also.checks.map((c) => [c.key, c.status])) : null;
  const failing = run.checks.filter((c) => c.status === 'FAIL').map((c) => entryOf(c, at, second && second.get(c.key) === 'ok' ? { flaky: true } : {}));
  if (also) {
    const first = new Set(run.checks.filter((c) => c.status === 'FAIL').map((c) => c.key));
    for (const c of also.checks) if (c.status === 'FAIL' && !first.has(c.key)) failing.push(entryOf(c, at, { flaky: true }));
  }
  return {
    about: 'The checks of tools/check.mjs that fail on main, each by its section and its words. tools/ratchet.mjs refuses a failure that is not named here. An entry leaves when its check passes (--tighten); one is put in only on purpose, with its reason (--accept). "flaky" marks a check that failed in one of two runs of the same tree.',
    recorded: { at, build, on },
    failing,
  };
}

export function entryOf(check, at, extra = {}) {
  const nth = Number((check.key.split(SEP)[2]) || 1);
  return { section: check.section, what: check.what, ...(nth > 1 ? { nth } : {}), since: at, ...extra };
}

/** The baseline as text: one entry to a line, so that a change to it reads in a diff. */
export function baselineText(b) {
  const head = `{\n "about": ${JSON.stringify(b.about || '')},\n "recorded": ${JSON.stringify(b.recorded || {})},\n "failing": [`;
  const rows = (b.failing || []).map((e) => `  ${JSON.stringify(e)}`).join(',\n');
  return `${head}${rows ? `\n${rows}\n ` : ''}]\n}\n`;
}

const short = (s, n = 150) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The verdict in words: the lines a person or an agent reads. */
export function report(run, verdict, { baselinePath = 'test/check-baseline.json' } = {}) {
  const lines = [];
  const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
  const head = `ratchet: ${n(run.total, 'check')} in ${n(run.sections.length, 'section')}; ${run.failed} fail`;
  lines.push(verdict.fresh.length ? `${head}, ${verdict.fresh.length} of them NEW` : run.failed ? `${head}, each named in ${baselinePath}` : head);
  const list = (title, items, more) => {
    if (!items.length) return;
    lines.push(title);
    for (const c of items) lines.push(`  - [${short(c.section, 70)}] ${short(c.what, 200)}${more && c.more ? `  ${c.more.startsWith('(') ? short(c.more, 160) : `(${short(c.more, 160)})`}` : ''}`);
  };
  list(`NEW failures (${verdict.fresh.length}): a change may not add one. Mend it, or the change does not ship.`, verdict.fresh, true);
  list(`mended (${verdict.mended.length}): named in the baseline and passing now; run with --tighten to take them out`, verdict.mended);
  list(`gone (${verdict.gone.length}): named in the baseline, and no check says these words any more (renamed? see that it still checks the thing); --tighten takes them out`, verdict.gone);
  if (verdict.quiet.length) lines.push(`${n(verdict.quiet.length, 'flaky check')} named in the baseline passed this time and stay${verdict.quiet.length === 1 ? 's' : ''} in`);
  return lines;
}
