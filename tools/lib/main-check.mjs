// main-check.mjs — what tools/main-check.mjs works out apart from running anything: which failures are new, which
// commit brought each, and the words of the result.
import { parseRun, compare } from './ratchet.mjs';
import { splitRatchet } from '../jerk-daily/lab/mini-result.mjs';

/**
 * tools/ratchet.mjs's output judged: { finished, total, failed, sections, known, mended, gone, fresh: [check] }.
 * `fresh` are the checks that fail, are not named in the baseline, and failed again when the ratchet ran them alone.
 */
export function judgeRun(text, baseline, { whole = true } = {}) {
  const parts = splitRatchet(text), run = parseRun(parts.first.join('\n'));
  const v = compare(run, baseline, { whole });
  const again = new Map(parseRun(parts.again.join('\n')).checks.map((c) => [c.key, c.status]));
  return {
    finished: !!run.said && parts.report.length > 0,
    total: run.total, failed: run.failed, sections: run.sections.length,
    known: v.known.length, mended: v.mended, gone: v.gone,
    fresh: v.fresh.filter((c) => again.get(c.key) !== 'ok'),
    byTurns: v.fresh.filter((c) => again.get(c.key) === 'ok'),
  };
}

/**
 * The commit that brought a failure, out of `commits` (oldest first): the failure was not there before the first of
 * them and is there after the last. `bad(commit)` answers true, false, or null where it cannot be judged (a commit that
 * does not build). Halving: about log2 of their number of questions. Returns { by: [commits], asked }: one commit, or
 * the several it cannot tell apart because those between cannot be judged.
 */
export async function firstBad(commits, bad) {
  let lo = -1, hi = commits.length - 1, asked = 0;   // (good at lo, bad at hi)
  const dark = new Set();
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2);
    // the nearest to the middle that can be judged
    const order = Array.from({ length: hi - lo - 1 }, (_, k) => lo + 1 + k).filter((i) => !dark.has(i)).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
    if (!order.length) break;
    const i = order[0];
    asked += 1;
    const is = await bad(commits[i]);
    if (is === null || is === undefined) dark.add(i);
    else if (is) hi = i; else lo = i;
  }
  return { by: commits.slice(lo + 1, hi + 1), asked };
}

/** `git log --format=%H%x1f%h%x1f%an%x1f%cI%x1f%s`, read. */
export const commitsOf = (text) => String(text || '').split('\n').filter(Boolean).map((l) => {
  const [sha, short, author, at, subject] = l.split('\u001f');
  return { sha, short, author, at, subject };
});

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const plural = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
const commitWords = (c) => `\`${c.short}\` ${cut(c.subject, 100)} (${c.author}, ${c.at.slice(0, 16).replace('T', ' ')})`;

/** Who brought it, in words. */
export function byWords(f) {
  if (!f.by || !f.by.length) return f.why || 'not looked for';
  if (f.by.length === 1) return `brought by ${commitWords(f.by[0])}`;
  return `brought by one of ${f.by.length} commits that could not be judged apart: ${f.by.map((c) => `\`${c.short}\``).join(', ')}`;
}

/** The result as text: what the next agent reads first. */
export function resultText(r) {
  const fresh = r.fresh || [], lines = [];
  const what = r.judged === false ? 'not judged' : fresh.length ? plural(fresh.length, 'new failure') : 'nothing new fails';
  lines.push(`# Main at ${r.commit.short}: ${what}`, '', `${r.commit.subject} (${r.commit.author}). Checked ${r.at} on ${r.on}${r.filter && r.filter.length ? `; only the sections named ${r.filter.map((s) => `"${s}"`).join(', ')}` : ''}.`, '');
  for (const p of r.parts) lines.push(`- **${p.name}:** ${p.words}`);
  if (fresh.length) {
    lines.push('', '## New', '');
    for (const f of fresh) lines.push(`- [${cut(f.section, 90)}] ${cut(f.what, 260)}${f.more ? ` (${cut(f.more, 160)})` : ''}`, `  ${byWords(f)}`);
  }
  if (r.mended && r.mended.length) {
    lines.push('', `## Named in test/check-baseline.json and passing now (${r.mended.length}; \`node tools/ratchet.mjs --filter '<section>' --tighten\`)`, '');
    for (const e of r.mended) lines.push(`- [${cut(e.section, 90)}] ${cut(e.what, 200)}`);
  }
  return `${lines.join('\n')}\n`;
}
