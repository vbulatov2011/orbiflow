#!/usr/bin/env node
// check-split.mjs — the split of the browser checks, as a program (the tests' spec, lane split). The sections of
// tools/check.mjs leave it, each moved byte for byte into a file of its own, tools/check/<area>/<name>.mjs, whose folder
// is its home (tools/test-areas.json); what every section stands on goes to tools/check/harness.mjs, what some share to
// tools/check/helpers/, their order to the registry, tools/check/sections.mjs; tools/check.mjs keeps its usage, the
// options, the two markers and the runner. His word, Sun 13 Dec 2026, 13:13: "I want testing to be more modular so that
// I can do more work while running a smaller part of the test suite."
//
//   node tools/check-split.mjs --all              every stage below, in its order: the whole split (the way a paused
//                                                 branch, rebased onto the split's parent, comes onto the split)
//   node tools/check-split.mjs --stage inplace    (1) in place: emit() counts the n/a lines it prints, so no section
//                                                 writes `unjudged`; a section's import of src/ by its own address
//                                                 (import.meta.url, or a path from tools/: '../src/model.js') goes
//                                                 through `here`, as the others' do
//   node tools/check-split.mjs --stage harness    (2) the head after the options to tools/check/harness.mjs, each name
//                                                 exported, a setter for each name the entry sets; the head's imports
//                                                 of src/, and what is made from them, to tools/check/helpers/
//   node tools/check-split.mjs --area <a>[,<b>]   (4) the sections whose home is that area, each to its file, in place
//                                                 of which tools/check.mjs loads it; a helper between sections that
//                                                 only that section uses goes with it, one that others use too to
//                                                 tools/check/helpers/
//   node tools/check-split.mjs --stage registry   (5) the loadings in place to the registry, tools/check/sections.mjs
//   --place <id or start of a name>=<area>        the home of a section the map does not know (each such section needs
//                                                 one: it is never guessed)
//   --dry                                         say what it would do; write nothing
//   --root <dir>                                  the tree to split (default: the repository this file is in)
//
// What it keeps: every name, word and line a section prints, and the order the sections register in, so the listing
// (--list, --list-json), every id and every check's key are what they were. What it changes: only where a statement
// stands, the imports each new file needs, `export` before a declaration another file reads, and the three rewrites of
// (1) and the setters of (2). A stage that is done does nothing: run again on a tree it made, it changes no byte. A stage
// that cannot tell stops and writes nothing (with --all, the stages before it stay made): a section the map does not
// know (--all asks before any stage), a name a section writes that it would import, a name of the entry a section
// uses, a statement that finds a module by its own address in a way it does not know, two statements on one line.
// Exit 0: done, or nothing to do. 1: it stopped, and says why. 2: a wrong call.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tokensOf, statementsOf, outlineOfCheck, mapOf, SECTIONS_START, SECTIONS_END, CHECK_DIR, factsOf, treeOf } from './lib/test-graph.mjs';

// ------------------------------------------------------------------------------------------------ names and scopes
// Which names a statement uses that it does not declare itself (its free names), read from its tokens: what a file
// made of it must import. A name is bound where a declaration, a parameter or a catch makes it, over the block, the
// function or the loop it is made for; a name after a dot, an object's key, a label is no use of a name. Where it
// cannot tell where a scope ends it ends it early: a name is then taken as free, and imported when the file has it to
// import (more, never less).
// (the words of the language that never name a binding; `async`, `of`, `get`, `set` and `static` can, and are read as
// names: a use of one where it is a word is no name a top level declares, so it costs nothing)
const KEYWORDS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'export',
  'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'null', 'return',
  'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'arguments',
]);
const OPENERS = new Set(['(', '[', '{']), CLOSERS = new Set([')', ']', '}']);
const isP = (t, v) => Boolean(t) && t.t === 'p' && t.v === v;
const isId = (t, v) => Boolean(t) && t.t === 'id' && (v === undefined || t.v === v);

/**
 * The brackets among tokens a..b: `partner` (Map(index -> index), both ways) and `brace` (Map(index -> the innermost '{'
 * open around that token, for every token inside one)).
 */
function bracketsOf(toks, a, b) {
  const partner = new Map(), brace = new Map(), stack = [];
  for (let k = a; k <= b; k++) {
    const t = toks[k];
    for (let q = stack.length - 1; q >= 0; q--) if (toks[stack[q]].v === '{') { brace.set(k, stack[q]); break; }
    if (t.t !== 'p') continue;
    if (OPENERS.has(t.v)) stack.push(k);
    else if (CLOSERS.has(t.v) && stack.length) { const o = stack.pop(); partner.set(o, k); partner.set(k, o); }
  }
  return { partner, brace };
}

/** A name after '.' is a member, unless the dot is the last of a spread's three. */
const isMember = (toks, k) => isP(toks[k - 1], '.') && !(isP(toks[k - 2], '.') && isP(toks[k - 3], '.'));

/** The names tokens a..b use and do not bind (freeUsesOf). */
export const freeNamesOf = (toks, a, b) => new Set(freeUsesOf(toks, a, b).map((u) => u.name));

/**
 * Each use, among tokens a..b, of a name they do not bind: [{ k (its token), name }]. `toks` from tokensOf. Each
 * binding is a scope: { from, to, names }, from and to token indices; the scopes nest, as the brackets do.
 */
export function freeUsesOf(toks, a, b) {
  const { partner, brace } = bracketsOf(toks, a, b);
  const scopes = [{ from: a, to: b, names: new Set() }], sites = new Set(), blocks = new Map([[-1, scopes[0]]]);
  const close = (k) => (partner.has(k) ? partner.get(k) : b);
  // the scope of the innermost '{' around k (a block or a body), or of the whole of a..b
  const blockAround = (k) => {
    const o = brace.has(k) ? brace.get(k) : -1;
    let s = blocks.get(o);
    if (!s) { s = { from: o, to: close(o), names: new Set() }; blocks.set(o, s); scopes.push(s); }
    return s;
  };
  const bind = (scope, k) => { scope.names.add(toks[k].v); sites.add(k); };
  // the names a binding target holds: a name, or an object's or a list's pattern (their defaults are uses, not names)
  const target = (s, e, into) => {
    if (s > e) return;
    if (isP(toks[s], '.') && isP(toks[s + 1], '.') && isP(toks[s + 2], '.')) { target(s + 3, e, into); return; }
    if (isId(toks[s]) && !KEYWORDS.has(toks[s].v)) { bind(into, s); return; }
    if (isP(toks[s], '{') || isP(toks[s], '[')) pattern(s, into);
  };
  const elements = (o, c) => {          // the parts of a bracket o..c split at its own commas: [[s, e], ...]
    const out = [];
    let s = o + 1, depth = 0;
    for (let j = o + 1; j < c; j++) {
      const t = toks[j];
      if (t.t !== 'p') continue;
      if (OPENERS.has(t.v)) depth++;
      else if (CLOSERS.has(t.v)) depth--;
      else if (t.v === ',' && depth === 0) { out.push([s, j - 1]); s = j + 1; }
    }
    if (s <= c - 1) out.push([s, c - 1]);
    return out;
  };
  const pattern = (o, into) => {
    const c = close(o);
    for (const [s, e] of elements(o, c)) {
      if (toks[o].v === '[') { target(s, e, into); continue; }
      if (isP(toks[s], '.')) { target(s, e, into); continue; }              // ...rest
      // key: target, or a shorthand (key, key = default); a computed key [x]: target
      let colon = -1, depth = 0;
      for (let j = s; j <= e; j++) {
        const t = toks[j];
        if (t.t !== 'p') continue;
        if (OPENERS.has(t.v)) depth++;
        else if (CLOSERS.has(t.v)) depth--;
        else if (t.v === ':' && depth === 0) { colon = j; break; }
      }
      if (colon >= 0) target(colon + 1, e, into);
      else if (isId(toks[s])) bind(into, s);
    }
  };
  const params = (o, into) => { for (const [s, e] of elements(o, close(o))) target(s, e, into); };
  // where a body that is not a block ends: at its own comma, semicolon or closing bracket, or the first new line
  // (early rather than late: a name after the end is taken as free)
  const exprEnd = (s) => {
    let depth = 0;
    for (let j = s; j <= b; j++) {
      const t = toks[j];
      if (j > s && depth === 0 && t.nl) return j - 1;
      if (t.t !== 'p') continue;
      if (OPENERS.has(t.v)) depth++;
      else if (CLOSERS.has(t.v)) { if (depth === 0) return j - 1; depth--; }
      else if (depth === 0 && (t.v === ',' || t.v === ';')) return j - 1;
    }
    return b;
  };
  // the statement a loop or a branch runs: its block, or up to its semicolon
  const bodyEnd = (s) => {
    if (isP(toks[s], '{')) return close(s);
    let depth = 0;
    for (let j = s; j <= b; j++) {
      const t = toks[j];
      if (t.t !== 'p') continue;
      if (OPENERS.has(t.v)) depth++;
      else if (CLOSERS.has(t.v)) { if (depth === 0) return j - 1; depth--; }
      else if (depth === 0 && t.v === ';') return j;
    }
    return b;
  };
  const declStart = (k) => { const p = toks[k - 1]; return k === a || isP(p, ';') || isP(p, '{') || isP(p, '}') || isId(p, 'export') || isId(p, 'default'); };
  for (let k = a; k <= b; k++) {
    const t = toks[k];
    if (t.t === 'p' && t.v === '=' && isP(toks[k + 1], '>')) {              // an arrow: (params) => body, name => body
      const p = toks[k - 1];
      let from = -1;
      const scope = { from: 0, to: 0, names: new Set() };
      if (isP(p, ')') && partner.has(k - 1)) { from = partner.get(k - 1); params(from, scope); }
      else if (isId(p) && !KEYWORDS.has(p.v)) { from = k - 1; bind(scope, k - 1); }
      if (from < 0) continue;
      const body = k + 2;
      scope.from = from;
      scope.to = isP(toks[body], '{') ? close(body) : exprEnd(body);
      scopes.push(scope);
      continue;
    }
    if (t.t !== 'id' || isMember(toks, k)) continue;
    const next = toks[k + 1];
    if (t.v === 'const' || t.v === 'let' || t.v === 'var') {
      if (!(isId(next) || isP(next, '{') || isP(next, '['))) continue;
      // a loop's head: the loop is its scope; else the block it stands in
      let scope;
      if (isP(toks[k - 1], '(') && (isId(toks[k - 2], 'for') || (isId(toks[k - 2], 'await') && isId(toks[k - 3], 'for')))) {
        const o = k - 1, c = close(o);
        scope = { from: o, to: bodyEnd(c + 1), names: new Set() };
        scopes.push(scope);
      } else scope = blockAround(k);
      // each declarator: a target, then perhaps = and its value, up to its own comma
      let j = k + 1;
      for (;;) {
        const s = j;
        if (isP(toks[j], '{') || isP(toks[j], '[')) j = close(j) + 1; else j++;
        target(s, j - 1, scope);
        if (!isP(toks[j], '=')) break;
        let depth = 0, more = false;
        for (j++; j <= b; j++) {
          const u = toks[j];
          if (depth === 0 && u.nl && !(u.t === 'p' && ['.', ',', ')', ']', '}', '?', ':', '+', '-', '*', '/', '%', '&', '|', '=', '<', '>'].includes(u.v)) && !(toks[j - 1].t === 'p' && ['=', ',', '(', '[', '{', '?', ':', '+', '-', '*', '/', '&', '|', '<', '>'].includes(toks[j - 1].v))) break;
          if (u.t !== 'p') continue;
          if (OPENERS.has(u.v)) depth++;
          else if (CLOSERS.has(u.v)) { if (depth === 0) break; depth--; }
          else if (depth === 0 && u.v === ';') break;
          else if (depth === 0 && u.v === ',') { more = true; j++; break; }
        }
        if (!more) break;
      }
      continue;
    }
    if (t.v === 'function') {
      let j = k + 1;
      if (isP(toks[j], '*')) j++;
      const named = isId(toks[j]) && !isP(toks[j], '(') ? j : -1;
      if (named >= 0) j++;
      if (!isP(toks[j], '(')) continue;
      const c = close(j), body = c + 1;
      if (!isP(toks[body], '{')) continue;
      const scope = { from: j, to: close(body), names: new Set(['arguments']) };
      params(j, scope);
      scopes.push(scope);
      if (named >= 0) {
        // a declaration binds its name in the block it stands in; an expression only in itself
        const at = isId(toks[k - 1], 'async') ? k - 1 : k;
        bind(declStart(at) ? blockAround(at) : scope, named);
      }
      continue;
    }
    if (t.v === 'class') {
      const named = isId(next) && next.v !== 'extends' ? k + 1 : -1;
      let o = k + 1;
      while (o <= b && !isP(toks[o], '{')) o++;
      if (o > b) continue;
      const scope = { from: o, to: close(o), names: new Set() };
      scopes.push(scope);
      if (named >= 0) {
        bind(declStart(k) ? blockAround(k) : scope, named);
      }
      continue;
    }
    if (t.v === 'catch' && isP(next, '(')) {
      const c = close(k + 1);
      const scope = { from: k + 1, to: isP(toks[c + 1], '{') ? close(c + 1) : c, names: new Set() };
      params(k + 1, scope);
      scopes.push(scope);
      continue;
    }
    // a method: name(params) { body } in an object or a class, its brace on the line of its brackets
    if (!KEYWORDS.has(t.v) && isP(next, '(') && partner.has(k + 1)) {
      const c = partner.get(k + 1), body = toks[c + 1], p = toks[k - 1];
      if (isP(body, '{') && !body.nl && (isP(p, '{') || isP(p, ',') || isP(p, '}') || isP(p, ';') || isP(p, '*') || isId(p, 'async') || isId(p, 'get') || isId(p, 'set') || isId(p, 'static'))) {
        const scope = { from: k + 1, to: close(c + 1), names: new Set() };
        params(k + 1, scope);
        scopes.push(scope);
        sites.add(k);                                                       // (its name is a key, not a use)
      }
    }
  }
  // the uses: every name not a member, a key, a label, a site of a binding or a word of the language, bound by no
  // scope around it
  scopes.sort((x, y) => x.from - y.from || y.to - x.to);
  const out = [], open = [];
  let next = 0;
  for (let k = a; k <= b; k++) {
    while (open.length && open[open.length - 1].to < k) open.pop();
    while (next < scopes.length && scopes[next].from <= k) { const s = scopes[next++]; while (open.length && open[open.length - 1].to < s.from) open.pop(); open.push(s); }
    const t = toks[k];
    if (t.t !== 'id' || KEYWORDS.has(t.v) || sites.has(k) || isMember(toks, k)) continue;
    const p = toks[k - 1], n = toks[k + 1];
    if (isP(n, ':') && (isP(p, '{') || isP(p, ',') || k === a || isP(p, ';') || isP(p, '}'))) continue;   // a key, a label
    if (isId(p, 'break') || isId(p, 'continue')) continue;
    if (open.some((s) => s.from <= k && k <= s.to && s.names.has(t.v))) continue;
    out.push({ k, name: t.v });
  }
  return out;
}

/** Whether the use of a name at token k writes it: k = (not ==, =>), k op= , k++ / ++k, k-- / --k. */
export function writesAt(toks, k) {
  const n = toks[k + 1], n2 = toks[k + 2], p = toks[k - 1], p2 = toks[k - 2];
  if (isP(n, '=') && !isP(n2, '=') && !isP(n2, '>')) return true;
  if (n && n.t === 'p' && ['+', '-', '*', '/', '%', '&', '|', '^'].includes(n.v) && isP(n2, '=')) return true;
  if ((isP(n, '+') && isP(n2, '+')) || (isP(n, '-') && isP(n2, '-'))) return true;
  if ((isP(p, '+') && isP(p2, '+')) || (isP(p, '-') && isP(p2, '-'))) return true;
  return false;
}

// ------------------------------------------------------------------------------------------------ a file, read
/** `import ... from 'm'` at tokens a..b: { source, specs: [{ imported ('default', '*' or a name), local }] }, or null. */
function importOf(toks, a, b) {
  if (!isId(toks[a], 'import') || isP(toks[a + 1], '(') || isP(toks[a + 1], '.')) return null;
  const specs = [];
  let j = a + 1, source = null;
  if (toks[j].t === 'str') return { source: toks[j].v, specs };
  for (; j <= b; j++) {
    const t = toks[j];
    if (isId(t, 'from') && toks[j + 1] && toks[j + 1].t === 'str') { source = toks[j + 1].v; break; }
    if (isP(t, '*') && isId(toks[j + 1], 'as')) { specs.push({ imported: '*', local: toks[j + 2].v }); j += 2; continue; }
    if (isP(t, '{')) {
      for (j++; j <= b && !isP(toks[j], '}'); j++) {
        if (!isId(toks[j])) continue;
        if (isId(toks[j + 1], 'as')) { specs.push({ imported: toks[j].v, local: toks[j + 2].v }); j += 2; } else specs.push({ imported: toks[j].v, local: toks[j].v });
      }
      continue;
    }
    if (isId(t) && !isId(t, 'from')) specs.push({ imported: 'default', local: t.v });
  }
  return source === null ? null : { source, specs };
}

/**
 * A file by its top-level statements, each with { first, from, to, a, b, names, calls }, and: `import` (importOf) for
 * an import; `uses`, the names it uses and does not declare; `writes`, those of them it assigns. Two statements on one
 * line are refused: a statement moves by its lines.
 */
function readFile(text, rel) {
  const toks = tokensOf(text), sts = statementsOf(text, toks), lines = text.split('\n');
  sts.forEach((st, i) => {
    if (i > 0 && st.from <= sts[i - 1].to) throw new Stop(`${rel}:${st.first}: two statements on one line (${sts[i - 1].first} and ${st.first}): a statement moves by its lines`);
    st.import = importOf(toks, st.a, st.b);
    st.uses = new Set(); st.writes = new Set();
    if (st.import) return;
    for (const { k, name } of freeUsesOf(toks, st.a, st.b)) {
      if (st.names.has(name)) continue;
      st.uses.add(name);
      if (writesAt(toks, k)) st.writes.add(name);
    }
  });
  return { rel, text, toks, sts, lines };
}

/** A statement's lines: its comments and its code (the blank lines before it and a marker stay where they are). */
function linesOf(file, st) {
  let from = st.from;
  const at = file.lines.slice(st.from - 1, st.to).findIndex((l) => l.startsWith(SECTIONS_START));
  if (at >= 0) from = st.from + at + 1;
  while (from < st.first && file.lines[from - 1].trim() === '') from++;
  return { keep: [st.from, from - 1], move: [from, st.to] };
}
const textOfLines = (file, [from, to]) => file.lines.slice(from - 1, to).join('\n');

/** The text of a statement's own lines (linesOf's move) with `export ` before its first token. */
function exported(file, st) {
  const { move } = linesOf(file, st), start = file.lines.slice(0, move[0] - 1).join('\n').length + (move[0] > 1 ? 1 : 0);
  const text = textOfLines(file, move), at = file.toks[st.a].at - start;
  return st.names.size && !isId(file.toks[st.a], 'export') ? `${text.slice(0, at)}export ${text.slice(at)}` : text;
}

// ------------------------------------------------------------------------------------------------ names of files
/** Words for a file's name: what a name says after the note it answers ("his note of ..., 17:31: dashed mirror ..."). */
export function slugOf(name, max = 60) {
  let depth = 0, quoted = false, cut = -1;
  for (let i = 0; i < name.length - 1; i++) {
    const c = name[i];
    if (c === '"') quoted = !quoted;
    else if ('([{“'.includes(c)) depth++;
    else if (')]}”'.includes(c)) depth = Math.max(0, depth - 1);
    else if (c === ':' && name[i + 1] === ' ' && depth === 0 && !quoted) { cut = i; break; }
  }
  const subject = cut > 0 && /\b(?:19|20)\d\d\b|\b\d\d:\d\d\b/.test(name.slice(0, cut)) ? name.slice(cut + 2) : name;
  const words = subject.replace(/∞/g, ' infinity ').replace(/[∗*]/g, ' star ').replace(/×/g, ' x ').replace(/²/g, '2').replace(/ⓘ/g, 'info')
    .replace(/&/g, ' and ').replace(/['’]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  let out = '';
  for (const w of words) { if (out && out.length + 1 + w.length > max) break; out = out ? `${out}-${w}` : w; }
  return out || 'section';
}
/** A helper's file name, from the first name it declares: secondNoteHelpers -> second-note-helpers. */
export const kebabOf = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/_/g, '-').toLowerCase();

// ------------------------------------------------------------------------------------------------ the tree
/** Why it stops: `code` 1 (it cannot tell) or 2 (a wrong call). */
class Stop extends Error { constructor(message, code = 1) { super(message); this.code = code; } }
const ENTRY = 'tools/check.mjs', HARNESS = `${CHECK_DIR}/harness.mjs`, REGISTRY = `${CHECK_DIR}/sections.mjs`, HELPERS = `${CHECK_DIR}/helpers`;
/** The text of a path from one file of tools/ to another, as an import names it: './x.mjs', '../harness.mjs'. */
const specFrom = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = `./${r}`; return r; };
/** An import's source as seen from another file: a relative one moved, node's and the packages' as they are. */
const rebase = (source, fromFile, toFile) => (source.startsWith('.') ? specFrom(toFile, path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), source))) : source);

/** The tree as the split finds it: the entry, the harness and the helpers there are, the files of sections. */
function readTree(root) {
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const has = (rel) => fs.existsSync(path.join(root, rel));
  const entry = readFile(read(ENTRY), ENTRY);
  const outline = outlineOfCheck(entry.text);
  if (!outline) throw new Stop(`${ENTRY}: the two markers are not there ("${SECTIONS_START}", "${SECTIONS_END}")`);
  entry.sts.forEach((st, i) => { st.region = outline.statements[i].region; });
  const exportsOf = (rel) => { const f = readFile(read(rel), rel); return new Set(f.sts.filter((st) => isId(f.toks[st.a], 'export')).flatMap((st) => [...st.names])); };
  const harness = has(HARNESS) ? exportsOf(HARNESS) : null;
  const helpers = new Map();
  if (has(HELPERS)) for (const f of fs.readdirSync(path.join(root, HELPERS)).filter((x) => x.endsWith('.mjs')).sort()) helpers.set(`${HELPERS}/${f}`, exportsOf(`${HELPERS}/${f}`));
  const map = mapOf(read('tools/test-areas.json'));
  return { root, read, has, entry, outline, harness, helpers, map };
}

/** The sections tools/check.mjs registers (node tools/check.mjs --list-json), run in the tree. */
function listedIn(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [path.join(root, ENTRY), '--list-json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Stop(`node ${ENTRY} --list-json failed: ${(r.stderr || '').split('\n').slice(0, 6).join('\n')}`);
  return JSON.parse(r.stdout);
}

// ------------------------------------------------------------------------------------------------ (1) in place
/**
 * The rewrites in place: { text, done: [what was changed] }. emit() counts the n/a lines it prints (it recognised them
 * already, to record them), so the two sections that counted their own before calling it no longer write `unjudged`; a
 * section's import of a page module by its own address, `import(new URL(`../src/${f}`, import.meta.url).href)` or
 * `import('../src/model.js')`, goes through `here` as the others' do (moved to tools/check/<area>/, that address would
 * be tools/check/src/). Anything else of the kind it cannot rewrite stops it: a section writing a name of the head, a
 * section using import.meta.
 */
function inPlace(tree) {
  const { entry } = tree, edits = [], done = [];
  if (tree.harness) return { text: entry.text, done };          // (the harness stage made sure of it)
  // emit(): its branch for an n/a line counts it, first thing
  const emitSt = entry.sts.find((st) => st.region === 'head' && st.names.has('emit'));
  if (!emitSt) throw new Stop(`${ENTRY}: no emit() in the head`);
  let brace = -1;
  for (let k = emitSt.a; k <= emitSt.b; k++) if (entry.toks[k].t === 'str' && entry.toks[k].v === 'n/a  ') { for (let j = k; j <= emitSt.b; j++) if (isP(entry.toks[j], '{')) { brace = j; break; } break; }
  if (brace < 0) throw new Stop(`${ENTRY}:${emitSt.first}: emit() has no branch for an 'n/a  ' line`);
  const first = entry.toks[brace + 1];
  if (!(isId(first, 'unjudged') && isP(entry.toks[brace + 2], '+') && isP(entry.toks[brace + 3], '+'))) {
    const lineStart = entry.text.lastIndexOf('\n', first.at) + 1, indent = entry.text.slice(lineStart, first.at);
    edits.push({ at: first.at, end: first.at, text: `unjudged++;\n${indent}` });
    done.push(`${ENTRY}:${emitSt.first}: emit() counts the n/a lines it prints`);
  }
  for (const st of entry.sts.filter((x) => x.region === 'sections')) {
    const toks = entry.toks;
    for (const { k, name } of freeUsesOf(toks, st.a, st.b)) {
      if (name === 'unjudged' && writesAt(toks, k)) {
        // unjudged++; emit('n/a  ...') -> emit('n/a  ...')
        const e = toks[k + 4], arg = toks[k + 6];
        const said = arg && ((arg.t === 'str' && arg.v.startsWith('n/a  ')) || (arg.t === 'tpl' && arg.parts[0].startsWith('n/a  ')));
        if (!(isP(toks[k + 1], '+') && isP(toks[k + 2], '+') && isP(toks[k + 3], ';') && isId(e, 'emit') && isP(toks[k + 5], '(') && said)) {
          throw new Stop(`${ENTRY}:${toks[k].line}: a section writes unjudged other than before its emit() of an n/a line: it cannot move`);
        }
        edits.push({ at: toks[k].at, end: e.at, text: '' });
        done.push(`${ENTRY}:${toks[k].line}: unjudged++ before emit() of an n/a line left out (emit() counts it)`);
      }
    }
    for (let k = st.a; k <= st.b; k++) {
      // import('../src/x.js'), by a path from tools/  ->  import(path.join(here, '..', 'src', 'x.js'))
      if (isId(toks[k], 'import') && isP(toks[k + 1], '(') && toks[k + 2] && toks[k + 2].t === 'str' && isP(toks[k + 3], ')') && /^\.\.?\//.test(toks[k + 2].v) && !isMember(toks, k)) {
        const parts = toks[k + 2].v.split('/').filter((x) => x !== '.' && x !== '');
        edits.push({ at: toks[k + 2].at, end: toks[k + 2].end, text: `path.join(here, ${parts.map((x) => `'${x}'`).join(', ')})` });
        done.push(`${ENTRY}:${toks[k].line}: an import of ${toks[k + 2].v} by a path from tools/ goes through here`);
        continue;
      }
      if (!(isId(toks[k], 'import') && isP(toks[k + 1], '.') && isId(toks[k + 2], 'meta'))) continue;
      // new URL(`../src/${f}`, import.meta.url).href  ->  path.join(here, '..', 'src', f)
      let nu = k - 1;
      while (nu > st.a && !(isId(toks[nu], 'new') && isId(toks[nu + 1], 'URL') && isP(toks[nu + 2], '('))) nu--;
      const tpl = toks[nu + 3], comma = k - 1;
      const okForm = nu > st.a && tpl && tpl.t === 'tpl' && tpl.dyn && tpl.parts.length === 2 && tpl.parts[0] === '../src/' && tpl.parts[1] === ''
        && nu + 4 < comma && isP(toks[comma], ',') && isP(toks[k + 3], '.') && isId(toks[k + 4], 'url') && isP(toks[k + 5], ')') && isP(toks[k + 6], '.') && isId(toks[k + 7], 'href');
      if (!okForm) throw new Stop(`${ENTRY}:${toks[k].line}: a section makes a path from its own address (import.meta): moved, the address would change`);
      const expr = entry.text.slice(toks[nu + 4].at, toks[comma - 1].end);
      edits.push({ at: toks[nu].at, end: toks[k + 7].end, text: `path.join(here, '..', 'src', ${expr})` });
      done.push(`${ENTRY}:${toks[k].line}: an import of src/ by the section's own address goes through here`);
    }
  }
  return { text: rebuild(entry, { edits }), done };
}

/** Edits of a text, { at, end, text } each, none overlapping. */
function applyEdits(text, edits) {
  let out = text;
  for (const e of [...edits].sort((x, y) => y.at - x.at)) out = out.slice(0, e.at) + e.text + out.slice(e.end);
  return out;
}

/**
 * A file made again statement by statement: `replace` (index -> the text of its own lines, or null to take it out with
 * its comments), `edits` (within statements kept: { at, end, text }), `after` (index -> a line put after it). The
 * blank lines and the marker before a statement stay where they are; a statement taken out leaves one blank line where
 * the next had none of its own.
 */
function rebuild(file, { replace = new Map(), edits = [], after = new Map() } = {}) {
  const out = [];
  let blank = false;
  file.sts.forEach((st, i) => {
    const { keep } = linesOf(file, st);
    const keepText = keep[1] >= keep[0] ? textOfLines(file, keep) : null;
    if (replace.has(i) && replace.get(i) === null) {
      const lines = keepText === null ? [] : keepText.split('\n'), marker = lines.findIndex((l) => l.startsWith(SECTIONS_START));
      if (marker >= 0) { out.push(lines.slice(0, marker + 1).join('\n')); blank = marker + 1 < lines.length; } else if (lines.length) blank = true;
    } else {
      let text;
      if (replace.has(i)) text = `${keepText === null ? '' : `${keepText}\n`}${replace.get(i)}`;
      else {
        const at = lineAt(file, st.from), end = lineAt(file, st.to + 1) - 1;
        text = applyEdits(file.text.slice(at, end), edits.filter((e) => e.at >= at && e.end <= end).map((e) => ({ ...e, at: e.at - at, end: e.end - at })));
      }
      out.push(blank && keepText === null ? `\n${text}` : text);
      blank = false;
    }
    if (after.has(i)) out.push(after.get(i));
  });
  const last = file.sts[file.sts.length - 1];
  return `${out.join('\n')}\n${file.lines.slice(last.to).join('\n')}`;
}

// ------------------------------------------------------------------------------------------------ text by lines
const lineAt = (file, n) => { let at = 0; for (let i = 1; i < n; i++) at += file.lines[i - 1].length + 1; return at; };
/** An import line: on one line, or wrapped as tools/check.mjs wraps its long ones. */
function importLine(names, source) {
  const one = `import { ${names.join(', ')} } from '${source}';`;
  if (one.length <= 120) return one;
  const rows = [];
  let row = '';
  for (const n of names) { const piece = `${n},`; if (row && row.length + 1 + piece.length > 116) { rows.push(row); row = piece; } else row = row ? `${row} ${piece}` : piece; }
  if (row) rows.push(row);
  return `import {\n${rows.map((r) => `  ${r}`).join('\n')}\n} from '${source}';`;
}
/**
 * The import lines a file needs for names it uses: need = { name -> { source, imported, rank } }; the sources in their
 * order, the names of each in theirs (as the head imported them, as the harness declares them).
 */
function importLines(need, order) {
  const by = new Map();
  for (const [name, { source, imported, rank = 0 }] of need) { if (!by.has(source)) by.set(source, []); by.get(source).push({ name, imported, rank }); }
  for (const specs of by.values()) specs.sort((x, y) => x.rank - y.rank || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
  const sources = [...by.keys()].sort((x, y) => order(x) - order(y) || (x < y ? -1 : x > y ? 1 : 0));
  return sources.map((source) => {
    const specs = by.get(source);
    const def = specs.find((s) => s.imported === 'default'), ns = specs.find((s) => s.imported === '*');
    const named = specs.filter((s) => s.imported !== 'default' && s.imported !== '*').map((s) => (s.imported === s.name ? s.name : `${s.imported} as ${s.name}`));
    const out = [];
    if (ns) out.push(`import * as ${ns.name} from '${source}';`);
    if (def && !named.length) out.push(`import ${def.name} from '${source}';`);
    else if (named.length) out.push(def ? `import ${def.name}, { ${named.join(', ')} } from '${source}';` : importLine(named, source));
    return out.join('\n');
  });
}
const setterOf = (name) => `set${name[0].toUpperCase()}${name.slice(1)}`;

/**
 * Where the names a statement of the entry uses come from, for a file at `toFile` that will hold it: { name -> { source,
 * imported } }. The head's imports (their sources moved), the harness's names, the helpers' (those there are and those
 * made now, `made`: name -> file), `here` from the harness. A name that no top-level statement declares is node's or the
 * browser's (Math, window): it needs none. A name only the entry has (an option, the runner's, a section's) stops it.
 */
function sourcesFor(tree, uses, toFile, made, own, harnessNames) {
  const { entry } = tree, out = new Map();
  const imports = new Map(), declared = new Set(entry.sts.flatMap((st) => [...st.names]));
  for (const st of entry.sts) if (st.import) st.import.specs.forEach((s, rank) => imports.set(s.local, { source: st.import.source, imported: s.imported, rank }));
  const hRank = new Map([...harnessNames].map((n, rank) => [n, rank]));
  for (const name of uses) {
    if (own.has(name)) continue;
    if (!declared.has(name) && !harnessNames.has(name) && !made.has(name) && ![...tree.helpers.values()].some((names) => names.has(name))) continue;
    if (imports.has(name) && !harnessNames.has(name)) { const i = imports.get(name); out.set(name, { source: rebase(i.source, ENTRY, toFile), imported: i.imported, rank: i.rank }); continue; }
    if (harnessNames.has(name)) { out.set(name, { source: specFrom(toFile, HARNESS), imported: name, rank: hRank.get(name) }); continue; }
    if (made.has(name)) { if (made.get(name) !== toFile) out.set(name, { source: specFrom(toFile, made.get(name)), imported: name }); continue; }
    const helper = [...tree.helpers].find(([, names]) => names.has(name));
    if (helper) { out.set(name, { source: specFrom(toFile, helper[0]), imported: name }); continue; }
    throw new Stop(`${toFile}: it would use ${name}, which only tools/check.mjs has (an option, the runner's, a section's): it cannot move`);
  }
  return out;
}
/** The order of import lines: node's, then tools/ by the order the entry imports them, then the harness, then the helpers. */
function sourceOrder(tree, toFile) {
  const rank = new Map();
  tree.entry.sts.filter((st) => st.import).forEach((st, i) => rank.set(rebase(st.import.source, ENTRY, toFile), i));
  return (source) => (source.startsWith('node:') ? -1 : rank.has(source) ? rank.get(source) : source.endsWith('/harness.mjs') || source === './harness.mjs' ? 1000 : 2000);
}

// ------------------------------------------------------------------------------------------------ (2) the harness
const HARNESS_HEAD = [
  '// harness.mjs — what every section of the browser checks stands on: the list of sections and section(), ok() and',
  "// emit() with the run's counts, the browser and the page's address, and the helpers that open and read the page",
  '// (open, rest, state ...). tools/check.mjs loads it; each file of sections imports from it. Made by tools/check-split.mjs',
  "// from the head of tools/check.mjs, its statements moved whole and exported; what the entry sets goes through the",
  '// setters at the foot (an imported name cannot be assigned). It imports no module of src/: what is made from one',
  '// stands in tools/check/helpers/.',
];

/**
 * The head after the options to the harness: { files: Map(rel -> text), text (the entry's), done }. A statement that
 * imports a module of src/, and any made from one, goes to a helper of its own; the rest to the harness, exported, with a
 * setter for each name the entry assigns (and for one whose value the options give: the harness declares it bare, and
 * the entry sets it where it stood).
 */
function harnessStage(tree) {
  const { entry } = tree;
  if (tree.harness) return null;
  const files = new Map(), done = [], edits = [];
  const head = entry.sts.map((st, i) => ({ st, i })).filter(({ st }) => st.region === 'head');
  const optEnd = Math.max(-1, ...head.filter(({ st }) => st.uses.has('args')).map(({ i }) => i));
  if (optEnd < 0) throw new Stop(`${ENTRY}: no statement of the head reads the arguments (args): where the options end is not known`);
  const cands = head.filter(({ st, i }) => i > optEnd && !st.import);
  const declares = new Map();
  entry.sts.forEach((st, i) => { for (const n of st.names) declares.set(n, i); });
  const allTree = treeOf(tree.root);
  const importsSrc = (st) => [...factsOf(textOfLines(entry, [st.first, st.to]), ENTRY, allTree).imports].some((f) => f.startsWith('src/'));
  const D = new Set(cands.filter(({ st }) => importsSrc(st)).map(({ i }) => i));
  for (let grew = true; grew;) {
    grew = false;
    for (const { st, i } of cands) if (!D.has(i) && [...st.uses].some((n) => D.has(declares.get(n)))) { D.add(i); grew = true; }
  }
  const H = cands.filter(({ i }) => !D.has(i)), Hnames = new Set(H.flatMap(({ st }) => [...st.names]));
  const optionNames = new Set(entry.sts.slice(0, optEnd + 1).filter((st) => !st.import).flatMap((st) => [...st.names]));
  // a statement of the harness that reads an option: `let x = <from the options>;` alone
  const fromOptions = new Map();
  for (const { st, i } of H) {
    const bad = [...st.uses].filter((n) => (optionNames.has(n) && n !== 'here') || (declares.has(n) && entry.sts[declares.get(n)].region !== 'head'));
    if (!bad.length) continue;
    const t = entry.toks;
    const simple = isId(t[st.a], 'let') && isId(t[st.a + 1]) && isP(t[st.a + 2], '=') && isP(t[st.b], ';') && st.names.size === 1 && bad.every((n) => optionNames.has(n));
    if (!simple) throw new Stop(`${ENTRY}:${st.first}: a statement of the head uses ${bad.join(', ')}, which stay in tools/check.mjs: it cannot go to the harness`);
    fromOptions.set(i, { name: t[st.a + 1].v, value: entry.text.slice(t[st.a + 3].at, t[st.b - 1].end) });
  }
  // the entry's writes of the harness's names: the runner's `name = value;`, each through a setter
  const setters = new Set([...fromOptions.values()].map((x) => x.name));
  for (const st of entry.sts) {
    if (H.some(({ st: h }) => h === st) || st.import) continue;
    const t = entry.toks;
    for (const { k, name } of freeUsesOf(t, st.a, st.b)) {
      if (!Hnames.has(name) || !writesAt(t, k)) continue;
      if (st.region === 'sections') throw new Stop(`${ENTRY}:${t[k].line}: a section writes ${name}, a name of the harness (run --stage inplace first)`);
      if (!(isP(t[k + 1], '=') && !isP(t[k + 2], '=') && !isP(t[k + 2], '>'))) throw new Stop(`${ENTRY}:${t[k].line}: ${name} is written other than by name = value;`);
      let depth = 0, end = -1;
      for (let j = k + 2; j <= st.b; j++) {
        const u = t[j];
        if (u.t !== 'p') continue;
        if ('([{'.includes(u.v)) depth++;
        else if (')]}'.includes(u.v)) { if (depth === 0) break; depth--; }
        else if (depth === 0 && u.v === ';') { end = j; break; }
      }
      const p = t[k - 1];
      if (end < 0 || !(p.t === 'p' && ';{})'.includes(p.v)) && !isId(p, 'else')) throw new Stop(`${ENTRY}:${t[k].line}: ${name} = ... is not a statement of its own`);
      edits.push({ at: t[k].at, end: t[end].end, text: `${setterOf(name)}(${entry.text.slice(t[k + 2].at, t[end - 1].end)});` });
      setters.add(name);
    }
  }
  if (setters.size) done.push(`the entry sets ${[...setters].join(', ')} through ${[...setters].map(setterOf).join(', ')}`);
  // the helpers: one file each, named by its first name
  const made = new Map(), helperFiles = new Map();
  for (const i of [...D].sort((x, y) => x - y)) {
    const st = entry.sts[i], file = `${HELPERS}/${kebabOf([...st.names][0])}.mjs`;
    if ([...helperFiles.values()].includes(file)) throw new Stop(`${ENTRY}:${st.first}: two helpers would share ${file}`);
    helperFiles.set(i, file);
    for (const n of st.names) made.set(n, file);
  }
  const harnessNames = new Set([...Hnames, 'here']);
  for (const [i, file] of helperFiles) {
    const st = entry.sts[i];
    const need = sourcesFor(tree, st.uses, file, made, st.names, harnessNames);
    files.set(file, `${importLines(need, sourceOrder(tree, file)).join('\n')}\n\n${exported(entry, st)}\n`);
  }
  // the harness
  const hUses = new Set(H.flatMap(({ st, i }) => [...st.uses].filter((n) => !(fromOptions.has(i) && optionNames.has(n)))));
  hUses.add('path'); hUses.add('fileURLToPath');
  const need = sourcesFor(tree, hUses, HARNESS, new Map(), Hnames, new Set());
  if (!need.has('path') || !need.has('fileURLToPath')) throw new Stop(`${ENTRY}: path and fileURLToPath are not imported by the head`);
  const body = H.map(({ st, i }, n) => {
    const { keep } = linesOf(entry, st);
    const blank = n === 0 ? '' : textOfLines(entry, keep).replace(/[^\n]/g, '');
    let text = exported(entry, st);
    // (`let base = <from the options>;` -> `let base;`: the entry sets it where it stood)
    if (fromOptions.has(i)) { const t = entry.toks; text = text.replace(`${entry.text.slice(t[st.a + 1].end, t[st.b].at)};`, ';'); }
    return `${blank ? `${blank}\n` : ''}${text}`;
  });
  const setterLines = [...Hnames].filter((n) => setters.has(n)).map((n) => `export const ${setterOf(n)} = (v) => { ${n} = v; };`);
  files.set(HARNESS, [
    ...HARNESS_HEAD, ...importLines(need, sourceOrder(tree, HARNESS)), '',
    "/** tools/, as `here` was in tools/check.mjs: a path a section makes from it is the path it made. */",
    "export const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');",
    '', body.join('\n'), '',
    '// ---- what the entry sets (an imported name cannot be assigned)', ...setterLines, '',
  ].join('\n'));
  // the entry: the harness's statements out, the helpers loaded where they stood (where the entry still uses them),
  // the options' value set where it stood, the harness imported after the head's imports
  const rest = entry.sts.filter((st, i) => !st.import && !H.some((h) => h.i === i) && !D.has(i));
  const restUses = new Set(rest.flatMap((st) => [...st.uses]));
  const replace = new Map();
  for (const { i } of H) replace.set(i, fromOptions.has(i) ? `${setterOf(fromOptions.get(i).name)}(${fromOptions.get(i).value});` : null);
  for (const [i, file] of helperFiles) {
    const st = entry.sts[i], names = [...st.names].filter((n) => restUses.has(n));
    replace.set(i, names.length ? `const { ${names.join(', ')} } = await import('${specFrom(ENTRY, file)}');` : null);
    done.push(`${file}: ${[...st.names].join(', ')}${names.length ? ' (tools/check.mjs loads it where it stood)' : ''}`);
  }
  const fromHarness = [...Hnames].filter((n) => restUses.has(n));
  const lastImport = entry.sts.map((st, i) => i).filter((i) => entry.sts[i].import).pop();
  const after = new Map([[lastImport, importLine([...fromHarness, ...[...Hnames].filter((n) => setters.has(n)).map(setterOf)], './check/harness.mjs')]]);
  done.push(`${HARNESS}: ${H.length} statements of the head, ${Hnames.size} names`);
  return { files, text: rebuild(entry, { replace, edits, after }), done };
}

// ------------------------------------------------------------------------------------------------ (4) an area
/** A statement of the entry that loads a helper where it stood: `const { a, b } = await import('./check/helpers/x.mjs');`. */
function loadOf(file, st) {
  const t = file.toks;
  if (!(isId(t[st.a], 'const') && isP(t[st.a + 1], '{'))) return null;
  for (let k = st.a + 2; k < st.b; k++) {
    if (isP(t[k], '}') && isP(t[k + 1], '=') && isId(t[k + 2], 'await') && isId(t[k + 3], 'import') && isP(t[k + 4], '(') && t[k + 5].t === 'str' && isP(t[k + 6], ')')) {
      return t[k + 5].v.startsWith('./check/') ? t[k + 5].v : null;
    }
  }
  return null;
}

/** The name of a statement's file of sections: its first section's words (a template's, up to where it varies). */
const sectionSlugOf = (st) => slugOf(st.calls[0].name ?? `${st.calls[0].head}`);

/**
 * The sections of an area out of the entry, each to tools/check/<area>/<slug>.mjs: { files, text, done }, or null when
 * the entry holds none of them. A helper between sections goes with the one file that uses it, or to a helper file
 * of its own when more than one place does (the entry loads it where it stood while it still uses it).
 */
function areaStage(tree, area, homeOfStatement) {
  const { entry } = tree;
  if (!tree.harness) throw new Stop('the harness is not there yet: run --stage harness first');
  const sts = entry.sts;
  const moving = sts.map((st, i) => ({ st, i })).filter(({ st, i }) => st.region === 'sections' && st.calls.length && homeOfStatement(i) === area);
  if (!moving.length) return null;
  // (a statement that finds a module by its own address could not move: the in-place stage takes them through here)
  const ownAddress = (st) => { const t = entry.toks; for (let k = st.a; k <= st.b; k++) if (isId(t[k], 'import') && !isMember(t, k) && ((isP(t[k + 1], '.') && isId(t[k + 2], 'meta')) || (isP(t[k + 1], '(') && t[k + 2] && t[k + 2].t === 'str' && /^\.\.?\//.test(t[k + 2].v)))) return t[k].line; return 0; };
  const files = new Map(), done = [];
  // the file of each section: its words, made one of a kind in its folder (in the order they register)
  const taken = new Set(tree.has(`${CHECK_DIR}/${area}`) ? fs.readdirSync(path.join(tree.root, CHECK_DIR, area)).map((f) => f.replace(/\.mjs$/, '')) : []);
  const fileOf = new Map();
  for (const { st, i } of moving) {
    const base = sectionSlugOf(st);
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    fileOf.set(i, `${CHECK_DIR}/${area}/${slug}.mjs`);
  }
  // where each helper between sections goes: with the one file that uses it, to a helper file, or nowhere (it stays)
  const declares = new Map();
  sts.forEach((st, i) => { for (const n of st.names) declares.set(n, i); });
  const isHelper = (i) => sts[i].region === 'sections' && !sts[i].calls.length && sts[i].names.size && !loadOf(entry, sts[i]);
  const users = new Map();
  sts.forEach((st, j) => { if (st.import) return; for (const n of st.uses) { const h = declares.get(n); if (h !== undefined && h !== j && isHelper(h)) { if (!users.has(h)) users.set(h, new Set()); users.get(h).add(j); } } });
  const place = new Map();
  const placeOfUser = (j) => (fileOf.has(j) ? fileOf.get(j) : isHelper(j) ? place.get(j) : 'entry');
  for (let changed = true; changed;) {
    changed = false;
    for (const [h, us] of users) {
      const P = new Set([...us].map(placeOfUser).filter((x) => x !== undefined));
      const now = !P.size ? undefined : P.has('helper') || P.size > 1 ? 'helper' : [...P][0];
      if (now !== place.get(h)) { place.set(h, now); changed = true; }
    }
  }
  for (const j of [...moving.map(({ i }) => i), ...[...place].filter(([, p]) => p && p !== 'entry').map(([h]) => h)]) {
    const line = ownAddress(sts[j]);
    if (line) throw new Stop(`${ENTRY}:${line}: a statement to move finds a module by its own address (run --stage inplace first)`);
  }
  const helperFile = new Map(), made = new Map();
  for (const [h, p] of place) {
    if (p !== 'helper') continue;
    const file = `${HELPERS}/${kebabOf([...sts[h].names][0])}.mjs`;
    if (tree.helpers.has(file) || [...helperFile.values()].includes(file)) throw new Stop(`${ENTRY}:${sts[h].first}: ${file} is there already, or two helpers would share it`);
    helperFile.set(h, file);
    for (const n of sts[h].names) made.set(n, file);
  }
  const harnessNames = tree.harness;
  // the files of sections, each with the helpers that only it uses, in their order
  for (const { i } of moving) {
    const file = fileOf.get(i), own = [...place].filter(([, p]) => p === file).map(([h]) => h);
    const parts = [...own, i].sort((x, y) => x - y);
    const uses = new Set(parts.flatMap((j) => [...sts[j].uses])), names = new Set(parts.flatMap((j) => [...sts[j].names]));
    const need = sourcesFor(tree, uses, file, made, names, harnessNames);
    const body = parts.map((j, n) => { const { keep } = linesOf(entry, sts[j]); const blank = n === 0 ? '' : textOfLines(entry, keep).replace(/[^\n]/g, ''); return `${blank ? `${blank}\n` : ''}${textOfLines(entry, linesOf(entry, sts[j]).move)}`; });
    files.set(file, `${importLines(need, sourceOrder(tree, file)).join('\n')}\n\n${body.join('\n')}\n`);
    done.push(`${file}: ${sts[i].calls.length > 1 || !('name' in sts[i].calls[0]) ? 'sections' : 'a section'} of line ${sts[i].first}${own.length ? `, with ${own.map((h) => [...sts[h].names].join(', ')).join('; ')}` : ''}`);
  }
  for (const [h, file] of helperFile) {
    const st = sts[h], need = sourcesFor(tree, st.uses, file, made, st.names, harnessNames);
    files.set(file, `${importLines(need, sourceOrder(tree, file)).join('\n')}\n\n${exported(entry, st)}\n`);
  }
  // the entry: each section loaded where it stood; a helper that went with its file out; one of a helper file loaded
  // where it stood while the entry uses it; the loads and the harness's names it no longer uses out
  const gone = new Set([...fileOf.keys(), ...[...place].filter(([, p]) => p && p !== 'entry').map(([h]) => h)]);
  const stays = sts.map((st, i) => i).filter((i) => !gone.has(i) && !sts[i].import);
  const staysUses = new Set(stays.flatMap((i) => [...sts[i].uses]));
  const replace = new Map();
  for (const [i, file] of fileOf) replace.set(i, `await import('${specFrom(ENTRY, file)}');`);
  for (const [h, p] of place) {
    if (!p || p === 'entry') continue;
    if (p !== 'helper') { replace.set(h, null); continue; }
    const names = [...sts[h].names].filter((n) => staysUses.has(n));
    replace.set(h, names.length ? `const { ${names.join(', ')} } = await import('${specFrom(ENTRY, helperFile.get(h))}');` : null);
    done.push(`${helperFile.get(h)}: ${[...sts[h].names].join(', ')}${names.length ? ' (tools/check.mjs loads it where it stood)' : ''}`);
  }
  for (const i of stays) {
    const source = loadOf(entry, sts[i]);
    if (!source) continue;
    const names = [...sts[i].names].filter((n) => staysUses.has(n));
    if (names.length === sts[i].names.size) continue;
    replace.set(i, names.length ? `const { ${names.join(', ')} } = await import('${source}');` : null);
  }
  const hImport = sts.findIndex((st) => st.import && st.import.source === './check/harness.mjs');
  const ownNames = new Set(stays.flatMap((i) => [...sts[i].names]));
  const fromHarness = [...harnessNames].filter((n) => staysUses.has(n) && !ownNames.has(n));
  if (hImport >= 0) replace.set(hImport, fromHarness.length ? importLine(fromHarness, './check/harness.mjs') : null);
  return { files, text: rebuild(entry, { replace }), done };
}

// ------------------------------------------------------------------------------------------------ (5) the registry
const REGISTRY_HEAD = [
  '// sections.mjs — the registry of the browser checks: each file of sections under tools/check/<area>/, in the order its',
  "// sections register in. tools/check.mjs loads it between its markers. That order is the order of --list, of the workers'",
  '// numbers and of the output (each worker takes sections by their number), so a file is loaded only once the one before',
  '// it has registered: one with an await of its own before its section would otherwise register late. A new file of',
  '// sections goes in here, in its place. Written by tools/check-split.mjs.',
];
const LOAD_REGISTRY = [
  '// The sections stand in files of their own, tools/check/<area>/<name>.mjs, loaded in their order by the registry,',
  '// tools/check/sections.mjs: the order they register in is the order of --list, of the workers\' numbers and of the output.',
  "await import('./check/sections.mjs');",
];

/** The loadings in place to the registry: { files, text, done }, or null when it is there already. */
function registryStage(tree) {
  const { entry } = tree;
  const between = entry.sts.filter((st) => st.region === 'sections');
  if (tree.has(REGISTRY) && between.length === 1 && isId(entry.toks[between[0].a], 'await')) return null;
  const order = [];
  for (const st of between) {
    const t = entry.toks;
    const load = isId(t[st.a], 'await') && isId(t[st.a + 1], 'import') && isP(t[st.a + 2], '(') && t[st.a + 3].t === 'str' && isP(t[st.a + 4], ')') && st.b === st.a + 5;
    if (!load || !t[st.a + 3].v.startsWith('./check/')) throw new Stop(`${ENTRY}:${st.first}: between the markers stands more than the loading of files of sections (move every area first)`);
    order.push(t[st.a + 3].v.slice('./check/'.length));
  }
  if (!order.length) throw new Stop(`${ENTRY}: no file of sections is loaded between the markers`);
  const files = new Map([[REGISTRY, `${[...REGISTRY_HEAD, 'export const FILES = [', ...order.map((f) => `  '${f}',`), '];', 'for (const f of FILES) await import(new URL(f, import.meta.url).href);'].join('\n')}\n`]]);
  // the entry: between the markers the loading of the registry; the head's imports only what is used
  const replace = new Map();
  entry.sts.forEach((st, i) => { if (st.region === 'sections') replace.set(i, replace.size ? null : LOAD_REGISTRY.join('\n')); });
  const rest = entry.sts.filter((st) => st.region !== 'sections' && !st.import);
  const uses = new Set(rest.flatMap((st) => [...st.uses]));
  for (const [i, st] of entry.sts.entries()) {
    if (!st.import || !st.import.specs.length) continue;
    const kept = st.import.specs.filter((s) => uses.has(s.local));
    if (kept.length === st.import.specs.length) continue;
    const def = kept.find((s) => s.imported === 'default'), ns = kept.find((s) => s.imported === '*'), named = kept.filter((s) => s !== def && s !== ns).map((s) => (s.imported === s.local ? s.local : `${s.imported} as ${s.local}`));
    const text = !kept.length ? '' : ns ? `import * as ${ns.local} from '${st.import.source}';` : def && !named.length ? `import ${def.local} from '${st.import.source}';` : def ? `import ${def.local}, { ${named.join(', ')} } from '${st.import.source}';` : importLine(named, st.import.source);
    replace.set(i, text || null);
  }
  return { files, text: rebuild(entry, { replace }), done: [`${REGISTRY}: ${order.length} files of sections, in their order`, `${ENTRY}: loads the registry between its markers`] };
}

// ------------------------------------------------------------------------------------------------ the run
/** The home of each statement of sections still in the entry: by the map's first area for its ids, or by --place. */
function homesIn(tree, places) {
  const listed = listedIn(tree.root);
  const units = [];
  tree.entry.sts.forEach((st, i) => { if (st.region === 'sections' && st.calls.length) units.push({ key: i, calls: st.calls }); });
  // (the files of sections there are already register theirs too: the ids of the entry's are found among the rest)
  const fileUnits = [];
  for (const f of [...treeOf(tree.root).files].filter((x) => /^tools\/check\/[\w-]+\/[^/]+\.mjs$/.test(x) && !x.startsWith(`${HELPERS}/`)).sort()) {
    fileUnits.push({ key: f, calls: statementsOf(tree.read(f)).flatMap((st) => st.calls) });
  }
  const byName = new Map(listed.map((s) => [s.name, s]));
  const written = new Set([...units, ...fileUnits].flatMap((u) => u.calls.filter((c) => 'name' in c).map((c) => c.name)));
  const idsOf = new Map();
  for (const u of units) {
    const got = [];
    for (const c of u.calls) {
      if ('name' in c) { if (!byName.has(c.name)) throw new Stop(`${ENTRY}:${tree.entry.sts[u.key].first}: "${c.name.slice(0, 60)}" is not listed by --list-json`); got.push(byName.get(c.name)); }
      else got.push(...listed.filter((s) => !written.has(s.name) && s.name.startsWith(c.head) && s.name.endsWith(c.tail)));
    }
    idsOf.set(u.key, got);
  }
  const placed = new Map();
  for (const p of places) {
    const at = p.lastIndexOf('=');
    const key = p.slice(0, at), area = p.slice(at + 1);
    if (at <= 0 || !tree.map.areas.includes(area)) throw new Stop(`--place ${p}: give <id or start of a name>=<area>, an area of the map (${tree.map.areas.join(', ')})`);
    const hit = listed.filter((s) => s.id === key || s.name.startsWith(key));
    if (!hit.length) throw new Stop(`--place ${p}: no section has that id or begins so`);
    for (const s of hit) placed.set(s.id, area);
  }
  const lists = tree.map.also ? null : tree.map.sections;
  const unknown = [];
  const home = new Map();
  for (const [i, got] of idsOf) {
    const areas = new Set(got.map((s) => placed.get(s.id) || (lists && lists[s.id] && lists[s.id][0])));
    if (areas.has(undefined) || areas.has(null)) { unknown.push(...got.filter((s) => !placed.has(s.id) && !(lists && lists[s.id])).map((s) => `${s.id} (line ${tree.entry.sts[i].first}) ${s.name.slice(0, 90)}`)); continue; }
    if (areas.size !== 1) throw new Stop(`${ENTRY}:${tree.entry.sts[i].first}: its sections have homes in ${[...areas].join(' and ')}: one statement, one file`);
    home.set(i, [...areas][0]);
  }
  return { home: (i) => home.get(i), unknown };
}

function write(root, result, dry) {
  if (!result) return;
  for (const [rel, text] of result.files || []) {
    if (dry) continue;
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  if (!dry && result.text !== undefined) fs.writeFileSync(path.join(root, ENTRY), result.text);
}

function optionsOf(argv) {
  const opt = { all: false, stage: '', areas: [], place: [], dry: false, root: path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) throw new Stop(`${a} needs a value`, 2); return v; };
    if (a === '--all') opt.all = true;
    else if (a === '--stage') opt.stage = value();
    else if (a === '--area') opt.areas.push(...value().split(',').map((x) => x.trim()).filter(Boolean));
    else if (a === '--place') opt.place.push(value());
    else if (a === '--dry') opt.dry = true;
    else if (a === '--root') opt.root = path.resolve(value());
    else if (a === '-h' || a === '--help') opt.help = true;
    else throw new Stop(`unknown argument ${a} (node tools/check-split.mjs --help)`, 2);
  }
  if (opt.stage && !['inplace', 'harness', 'registry'].includes(opt.stage)) throw new Stop(`--stage ${opt.stage}: inplace, harness or registry`, 2);
  if ([opt.all, Boolean(opt.stage), opt.areas.length > 0].filter(Boolean).length !== 1 && !opt.help) throw new Stop('give one of --all, --stage <inplace|harness|registry>, --area <a>', 2);
  return opt;
}

/** One stage on the tree as it is on disk: what it did (or that it had nothing to do). */
function runStage(root, stage, opt) {
  const tree = readTree(root);
  let result;
  if (stage === 'inplace') { const r = inPlace(tree); result = r.done.length ? { files: new Map(), text: r.text, done: r.done } : null; }
  else if (stage === 'harness') result = harnessStage(tree);
  else if (stage === 'registry') result = registryStage(tree);
  else {
    const { home, unknown } = homesIn(tree, opt.place);
    const mine = tree.entry.sts.map((st, i) => i).filter((i) => tree.entry.sts[i].region === 'sections' && tree.entry.sts[i].calls.length && home(i) === undefined);
    if (unknown.length) throw new Stop(`sections the map does not know (give each its home with --place <id>=<area>):\n  ${unknown.join('\n  ')}`);
    if (mine.length) throw new Stop(`${mine.length} statements of sections have no home`);
    result = areaStage(tree, stage.slice('area:'.length), home);
  }
  write(root, result, opt.dry);
  return result;
}

function main() {
  const opt = optionsOf(process.argv.slice(2));
  if (opt.help) {
    const head = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1);
    console.log(head.slice(0, head.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return 0;
  }
  let stages;
  if (opt.stage) stages = [opt.stage];
  else if (opt.areas.length) stages = opt.areas.map((a) => `area:${a}`);
  else {
    // every stage: in place, the harness, each area (smallest first, by its count of sections), the registry
    stages = ['inplace', 'harness'];
    const tree = readTree(opt.root);
    const { home, unknown } = homesIn(tree, opt.place);
    if (unknown.length) throw new Stop(`sections the map does not know (give each its home with --place <id>=<area>):\n  ${unknown.join('\n  ')}`);
    const count = new Map();
    tree.entry.sts.forEach((st, i) => { if (st.region === 'sections' && st.calls.length) count.set(home(i), (count.get(home(i)) || 0) + 1); });
    const order = tree.map.areas.filter((a) => count.has(a)).sort((x, y) => count.get(x) - count.get(y) || tree.map.areas.indexOf(x) - tree.map.areas.indexOf(y));
    stages.push(...order.map((a) => `area:${a}`), 'registry');
    if (opt.dry) console.log(`check-split: the stages, in their order: ${stages.join(', ')}`);
  }
  for (const stage of stages) {
    if (stage.startsWith('area:') && !readTree(opt.root).map.areas.includes(stage.slice(5))) throw new Stop(`--area ${stage.slice(5)}: not an area of the map`, 2);
    const r = runStage(opt.root, stage, opt);
    console.log(`check-split ${stage}: ${r ? `${opt.dry ? 'would do' : 'did'}:\n  ${r.done.join('\n  ')}` : 'nothing to do'}`);
    if (r && opt.dry && stages.length > 1) { console.log('check-split: (--dry: the stages after it stand on it, and are shown once it is made)'); break; }
  }
  return 0;
}

// (run, not imported: its test imports the reader; a temporary folder may be reached through a link, so by real paths)
const isMain = () => { try { return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (isMain()) {
  try { process.exitCode = main(); } catch (err) {
    if (err instanceof Stop) { process.stderr.write(`check-split: ${err.message}\n`); process.exitCode = err.code; }
    else throw err;
  }
}
