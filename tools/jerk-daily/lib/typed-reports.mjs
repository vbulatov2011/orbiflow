// Only an explicitly marked report in REQUESTS.md is an input. The quote
// is already public. Never read chat logs, attachments or surrounding prose.
import { dayBounds, pacific } from './day.mjs';
import { classifySignature, parseSignature, sigTextOf } from '../../../src/signature.js';

// A quoted link is a request to inspect that view. It cannot identify a
// recording. Accept only the two public roots and inert view parameters.
// Debug/COI query switches can accompany a shared address but never replay.
const roots = new Set(['https://yaroslavvb.github.io/orbiflow/', 'https://spacesheep.dev/@yaroslavvb/orbiflow']);
const fields = {
  k: /^[0-9iofxc*_.]+$/,
  print: /^(?:jets|fluid|chain|kagome|weave|pebbles|scrolls|clocks|waves|draw|drops|commas|ripples|geodesics|rings|pinwheels)$/,
  chart: /^(?:disc|klein|uhp|plane|proj|logpolar|riemann|ring|stereo|globe|peirce|lambert|projdisc)$/,
  tc: /^[gpct]\d+(?:\.\d+)*(?:_[pct]\d+(?:\.\d+)*)*$/,
  p: /^[A-Za-z0-9.-]+$/, c: /^[\d.oxmhca_/-]*$/, e: /^[\d._-]+$/,
  v: /^-?\d+(?:\.\d+)?(?:_-?\d+(?:\.\d+)?)*(?:_f)?$/,
  z: /^\d+(?:\.\d+)?$/, dec: /^[01]$/, marks: /^[01]$/, jets: /^fill$/, visc: /^\d+(?:\.\d+)?$/,
  tab: /^(?:pattern|surface)$/, sv: /^(?:torus|double|cylinder|figure|boy|roman|bottle|strange|eight)$/,
  eye: /^[\d._-]+$/, unf: /^\d+(?:\.\d+)?$/, coat: /^plane$/,
};

function reportLink(text) {
  if (typeof text !== 'string' || !text.includes('#k=') || text.match(/https?:\/\//gi)?.length !== 1) return;
  const match = /(?:\[([^\[\]\n]*)\]\((https:\/\/[^\s<>"')]+)\)|(https:\/\/[^\s<>"')\]]+))/.exec(text);
  if (!match || (match.index && !/[\s(<]/.test(text[match.index - 1]))) return;
  const raw = match[2] || match[3].replace(/[.,;!?]+$/, '');
  const parts = raw.split('#');
  if (parts.length !== 2 || !parts[1].startsWith('k=') || parts[1].length > 2048) return;
  const [root, query, ...more] = parts[0].split('?');
  if (!roots.has(root) || more.length || (query != null && !/^(?:debug|coi)=[01](?:&(?:debug|coi)=[01])?$/.test(query))) return;
  const tokens = parts[1].replace(/%2a/gi, '*').replace(/%2f/gi, '/');
  const params = new Map();
  for (const pair of tokens.split('&')) {
    const [key, value, ...extra] = pair.split('=');
    if (extra.length || value == null || !Object.hasOwn(fields, key) || params.has(key) || !fields[key].test(value)) return;
    params.set(key, value);
  }
  const parsed = parseSignature(params.get('k'));
  const kind = classifySignature(parsed).kind;
  const initial = { H: 'disc', S: 'globe', E: 'plane' }[kind];
  if (!initial || (params.has('z') && !(Number(params.get('z')) > 0 && Number(params.get('z')) <= 32))) return;
  const hash = '#' + tokens;
  const view = { url: root + hash, hash, sig: sigTextOf(parsed), print: params.get('print') ?? null, chart: params.get('chart') ?? initial };
  return { view, label: match[1] ?? null, start: match.index, end: match.index + (match[2] ? match[0].length : raw.length) };
}

export function requestedView(text) {
  return reportLink(text)?.view ?? null;
}

// Only link repository test sources. Apply the same rule to a saved
// summary as to the path list read directly from Git.
export function reportTestFiles(paths) {
  if (!Array.isArray(paths)) return [];
  const allowed = /^(?:tools\/jerk-daily\/|collector\/)?test\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.test\.m?js$/;
  return [...new Set(paths.filter(p => typeof p === 'string' && p.length <= 240 && allowed.test(p)))];
}

export function replaceRequestedView(text, replace, escapeText = s => s) {
  const link = reportLink(text);
  if (!link) return escapeText(text);
  return escapeText(text.slice(0, link.start)) + replace(link.view, link.label) + escapeText(text.slice(link.end));
}

const tag = /^<!-- orbiflow-report (visual|jerk) (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d)(?: ([1-9]\d*) ([a-f0-9]{7,40}))? -->$/;

export function typedReports(markdown, date, config) {
  const notes = [], warnings = [];
  if (!markdown) return { notes, warnings };
  const { fromMs, toMs } = dayBounds(date, config);
  const seen = new Set();
  // Require the marker at the top of a dated entry and exactly one quoted
  // line. A numeric suffix keeps this ID separate from dictation that second.
  const lines = markdown.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith('<!-- orbiflow-report ')) continue;
    const m = tag.exec(lines[i]);
    const ts = m ? Date.parse(m[2]) : NaN;
    if (Number.isFinite(ts) && (ts < fromMs || ts >= toMs)) continue;
    const heading = lines[i - 1] === '' ? lines[i - 2] : lines[i - 1];
    const id = heading?.match(/^## .*?\b(n-\d{4}-\d{6}-[1-9]\d*)\b/)?.[1];
    const text = /^> (.+)$/.exec(lines[i + 1])?.[1]?.trim();
    const pt = Number.isFinite(ts) ? pacific(ts, config) : null;
    const clock = m && m[2].slice(5, 10).replace('-', '') + '-' + m[2].slice(11, 19).replaceAll(':', '');
    const malformed = !pt || pt !== m[2].slice(0, 16).replace('T', ' ') || !id?.startsWith('n-' + clock + '-') ||
      !text || lines[i + 2]?.startsWith('>') || (m[3] && !Number.isSafeInteger(+m[3]));
    if (malformed || seen.has(id)) {
      warnings.push('Check the typed report in REQUESTS.md at line ' + (i + 1) + (malformed ? ' (format)' : ' (duplicate)'));
      continue;
    }
    seen.add(id);
    const view = requestedView(text);
    notes.push({ id, ts, pt, text, source: 'typed', reportKind: m[1],
      ...(view && { requestedView: view }),
      pin: m[3] ? { id: +m[3], build: m[4] } : null });
  }
  return { notes, warnings };
}
