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
//   node tools/check-split.mjs --verify <old>     the split tree held to the tools/check.mjs it was made from (<old>: a
//                                                 file, or <commit>:tools/check.mjs read through git): every top-level
//                                                 statement of it, with the comments above it, found byte for byte and
//                                                 once among the split's files, in its order, the sections registering
//                                                 in its order where the entry loads them between its markers, and
//                                                 nowhere else (no file imports a registry that loads them); each name
//                                                 a file uses imported from where it stands now, the split's own (a
//                                                 setter, the registry's list) by its own name; a setter writing the
//                                                 harness's binding (its parameter a name of its own); the harness and
//                                                 every helper loaded by an import; nothing else but the spec's
//                                                 rewrites, each listed by kind. Writes nothing. Exit 0: it holds; 1:
//                                                 it does not, each fault by file and line
//   --place <id or start of a name>=<area>        the home of a section the map does not know (each such section needs
//                                                 one: it is never guessed)
//   --dry                                         say what it would do; write nothing
//   --root <dir>                                  the tree to split, or to verify (default: the repository this file is in)
//
// What it keeps: every name, word and line a section prints, and the order the sections register in, so the listing
// (--list, --list-json), every id and every check's key are what they were. What it changes: only where a statement
// stands, the imports each new file needs, `export` before a declaration another file reads, and the three rewrites of
// (1) and the setters of (2). A stage that is done does nothing: run again on a tree it made, it changes no byte. A stage
// that cannot tell stops and writes nothing (with --all, the stages before it stay made): a section the map does not
// know (--all asks before any stage), a name a section writes that it would import, a name of the entry a section
// uses, a statement that finds a module by its own address in a way it does not know, two statements on one line.
// Exit 0: done, or nothing to do (--verify: the split holds). 1: it stopped, and says why (--verify: a fault, each
// named). 2: a wrong call, or an old file it cannot read.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tokensOf, statementsOf, outlineOfCheck, mapOf, SECTIONS_START, SECTIONS_END, CHECK_DIR, MAP_FILE, factsOf, treeOf } from './lib/test-graph.mjs';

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
// The files of the split, by names made from CHECK_DIR and never written out whole: the selector's graph
// (tools/lib/test-graph.mjs) takes a string that names a file of the tree for one this program runs or reads, and so
// would choose this program's test, which imports it, for every change a section reaches (the text review's N2).
export const ENTRY = `${CHECK_DIR}.mjs`, HARNESS = `${CHECK_DIR}/harness.mjs`, REGISTRY = `${CHECK_DIR}/sections.mjs`, HELPERS = `${CHECK_DIR}/helpers`;
/** The text of a path from one file of tools/ to another, as an import names it: './x.mjs', '../harness.mjs'. */
const specFrom = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = `./${r}`; return r; };
/** What the entry's address of a file of tools/check/ begins with: './check/'. */
const CHECK_FROM_ENTRY = `${specFrom(ENTRY, CHECK_DIR)}/`;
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
  const map = mapOf(read(MAP_FILE));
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
      const okForm = nu > st.a && tpl && tpl.t === 'tpl' && tpl.dyn && tpl.parts.length === 2 && /^\.\.\/src\/$/.test(tpl.parts[0]) && tpl.parts[1] === ''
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
  const importsSrc = (st) => [...factsOf(textOfLines(entry, [st.first, st.to]), ENTRY, allTree).imports].some((f) => /^src\//.test(f));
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
  const after = new Map([[lastImport, importLine([...fromHarness, ...[...Hnames].filter((n) => setters.has(n)).map(setterOf)], specFrom(ENTRY, HARNESS))]]);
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
      return t[k + 5].v.startsWith(CHECK_FROM_ENTRY) ? t[k + 5].v : null;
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
  const hImport = sts.findIndex((st) => st.import && st.import.source === specFrom(ENTRY, HARNESS));
  const ownNames = new Set(stays.flatMap((i) => [...sts[i].names]));
  const fromHarness = [...harnessNames].filter((n) => staysUses.has(n) && !ownNames.has(n));
  if (hImport >= 0) replace.set(hImport, fromHarness.length ? importLine(fromHarness, specFrom(ENTRY, HARNESS)) : null);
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
    if (!load || !t[st.a + 3].v.startsWith(CHECK_FROM_ENTRY)) throw new Stop(`${ENTRY}:${st.first}: between the markers stands more than the loading of files of sections (move every area first)`);
    order.push(t[st.a + 3].v.slice(CHECK_FROM_ENTRY.length));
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

// ------------------------------------------------------------------------------------------------ --verify
// What a split keeps is not seen by running nothing: both listings, `node --check` and this program's own test passed
// a split that dropped a statement, changed a byte of a comment or swapped two statements of a file (the text review
// spoiled the program each way). --verify holds a split tree to the tools/check.mjs it was made from: every top-level
// statement of the old file, with the comments above it, found byte for byte and once among the split's files (the
// entry, the harness, the helpers, the files of sections); in the old file's order within its file, and what stays in
// the entry (a name the options give set by it, too) in the old file's region, before, between or after the markers;
// one statement of sections a file, the sections registering in the old file's order as the entry and the registry load
// them (the registry's list before its loop), and loaded nowhere else: no file imports a registry that holds the loop
// (an import is linked before its file runs a line), and none but the entry imports the list of one that does not; each
// name a file uses imported, from the file that now holds it, and each of the split's own names (a setter, the
// registry's list), which are read by the name a file calls them by, imported by that name from the file that declares
// it; a setter counted as one only where it writes the harness's binding it names (a parameter of that name, which the
// scope reader sees, makes it write the parameter); the harness and every helper reached by an import from the entry or
// a file of sections (a helper nothing loads never runs); and nothing else in them but the rewrites the tests' spec
// allows, each listed by kind. What the split adds (an import, a setter, `here`, the registry and its loop) is judged by
// what it does, not by this program's words for it, so a split made another way is held to the same rules. It reads
// with this program's own reader: the selector's tokens and statements, and the scope reader above. A fault is named by
// file and line: a statement found in no other way is paired by its place (the one statement of the split where it
// stood) and the line where it first differs is said. What it does not see: the order in which the helpers' statements
// run beside the entry's (a statement of the old head that loads with a helper runs when the first file importing it
// loads, as the spec has the head's imports of src/ do); where a file of sections stands among the areas' folders; and
// that the harness imports no module of src/ (test/served-build.test.js holds that, with the unit suite).
const TOOLS = path.posix.dirname(ENTRY);
const MARKERS = [SECTIONS_START, SECTIONS_END];
const isMarkerLine = (line) => MARKERS.some((m) => line.startsWith(m));
const STATEMENT_START = new Set(['const', 'let', 'var', 'function', 'async', 'class']);

/** Each bracket's partner among a file's tokens, both ways (-1 for a token that is no bracket, or closes nothing). */
function partnersOf(toks) {
  const out = new Int32Array(toks.length).fill(-1), stack = [];
  toks.forEach((t, k) => {
    if (t.t !== 'p') return;
    if (OPENERS.has(t.v)) stack.push(k);
    else if (CLOSERS.has(t.v) && stack.length) { const o = stack.pop(); out[o] = k; out[k] = o; }
  });
  return out;
}

/**
 * A file as the proof reads it: its statements (statementsOf), each with `piece` [from, to], the lines a split moves (the
 * comments above it and its code; not the blank lines before it, nor a marker line or what stands above one); `gaps`
 * (the lines outside every piece that are not blank: the markers, and what stands above one), `trailer` (what follows
 * its last statement), `twoOnOne` (the lines where a statement begins on the last line of the one before).
 */
function proofFileOf(text, rel) {
  const toks = tokensOf(text), sts = statementsOf(text, toks), lines = text.split('\n'), at = [0];
  for (const l of lines) at.push(at[at.length - 1] + l.length + 1);
  const f = { rel, dir: path.posix.dirname(rel), text, toks, sts, lines, at, partner: partnersOf(toks), gaps: [], twoOnOne: [] };
  sts.forEach((st, i) => {
    if (i > 0 && st.first <= sts[i - 1].to) f.twoOnOne.push(st.first);
    let from = st.from;
    for (let l = st.from; l < st.first; l++) if (isMarkerLine(f.lines[l - 1])) from = l + 1;
    while (from < st.first && f.lines[from - 1].trim() === '') from++;
    st.piece = [from, st.to];
    for (let l = st.from; l < from; l++) if (f.lines[l - 1].trim()) f.gaps.push({ line: l, text: f.lines[l - 1] });
    st.import = importOf(toks, st.a, st.b);
  });
  f.trailer = lines.slice(sts.length ? sts[sts.length - 1].to : 0).join('\n');
  return f;
}
/** The text of lines a..b of a file, and of a statement's piece with edits ({ at, end, text }, offsets of the file) made in it. */
const linesText = (f, a, b) => (a > b ? '' : f.text.slice(f.at[a - 1], f.at[b] - 1));
function pieceWith(f, st, edits = []) {
  const a = f.at[st.piece[0] - 1], b = f.at[st.piece[1]] - 1;
  return applyEdits(f.text.slice(a, b), edits.filter((e) => e.at >= a && e.end <= b).map((e) => ({ ...e, at: e.at - a, end: e.end - a })));
}
/** Where the code of a statement begins: the start of its first token's line (its comments above it come before). */
const codeAt = (f, st) => f.at[st.first - 1];
const lastEnd = (f, a, b) => { let e = 0; for (let k = a; k <= b; k++) e = Math.max(e, f.toks[k].end); return e; };

/** A template's text as written, each `${name}` kept so; null when it puts in more than a name, or escapes a character. */
function templateText(f, tok) {
  const raw = f.text.slice(tok.at + 1, tok.end - 1);
  let plain = !raw.includes('\\');
  const out = raw.replace(/\$\{([^}]*)\}/g, (m, e) => { if (!/^\s*[A-Za-z_$][\w$]*\s*$/.test(e)) plain = false; return `\${${e.trim()}}`; });
  return plain ? out : null;
}
/** The text tokens a..b hold when they are one string or one template (with its own tokens), else null. */
function oneString(f, a, b) {
  const t = f.toks;
  if (a > b || !t[a]) return null;
  if (t[a].t === 'str') return a === b ? t[a].v : null;
  if (t[a].t !== 'tpl') return null;
  for (let k = a + 1; k <= b; k++) if (t[k].at >= t[a].end) return null;
  return t[a].dyn ? templateText(f, t[a]) : t[a].parts[0];
}
/** The file a path names from a folder: '../src/x.js' from tools/ is src/x.js; a part known when it runs stays ${name}. */
function pathFrom(dir, written) {
  const cut = written.indexOf('${'), head = cut < 0 ? written : written.slice(0, cut);
  const p = path.posix.join(dir, head);
  return cut < 0 ? p : `${p}${p.endsWith('/') || !head.endsWith('/') ? '' : '/'}${written.slice(cut)}`;
}
const fromOwnPlace = (w) => (w !== null && /^\.\.?\//.test(w) ? w : null);
/** A module's path from the top of the tree as a file in `dir` names it ('../lib/x.mjs' from tools/check/ is tools/lib/x.mjs); node's and the packages' as they are. */
const rebasedPath = (source, dir) => (source.startsWith('.') ? path.posix.join(dir, source) : source);

/**
 * What the argument of an import(), tokens s..e, names by a path: { path (from the top of the tree), how }, or null (a
 * module by its name, or a path put together otherwise). A path from the file's own place ('../src/x.js',
 * `../src/${f}`, new URL(..., import.meta.url)), or from `here`, which is tools/ (path.join(here, '..', 'src', f)); in
 * pathToFileURL(...) or with .href, the same file.
 */
function addressOf(f, s, e, dir) {
  const t = f.toks, P = f.partner;
  if (s > e) return null;
  if (e - 2 >= s && isP(t[e - 1], '.') && isId(t[e], 'href')) return addressOf(f, s, e - 2, dir);
  if (isId(t[s], 'pathToFileURL') && isP(t[s + 1], '(') && P[s + 1] === e) return addressOf(f, s + 2, e - 1, dir);
  const own = fromOwnPlace(oneString(f, s, e));
  if (own) return { path: pathFrom(dir, own), how: 'a path from its own place' };
  if (isId(t[s], 'new') && isId(t[s + 1], 'URL') && isP(t[s + 2], '(') && P[s + 2] === e && e - 7 >= s + 3
    && isP(t[e - 6], ',') && isId(t[e - 5], 'import') && isP(t[e - 4], '.') && isId(t[e - 3], 'meta') && isP(t[e - 2], '.') && isId(t[e - 1], 'url')) {
    const w = fromOwnPlace(oneString(f, s + 3, e - 7));
    return w ? { path: pathFrom(dir, w), how: 'new URL(…, import.meta.url)' } : null;
  }
  if (isId(t[s], 'path') && isP(t[s + 1], '.') && isId(t[s + 2], 'join') && isP(t[s + 3], '(') && P[s + 3] === e && isId(t[s + 4], 'here') && isP(t[s + 5], ',')) {
    const parts = [];
    for (let k = s + 6; k < e; k += 2) {
      if (t[k].t === 'str') parts.push(t[k].v); else if (isId(t[k])) parts.push(`\${${t[k].v}}`); else return null;
      if (!(isP(t[k + 1], ',') || k + 1 === e)) return null;
    }
    return parts.length ? { path: pathFrom(TOOLS, parts.join('/')), how: 'path.join(here, …)' } : null;
  }
  return null;
}
/** Each import() of a statement whose argument names a file by a path (addressOf): [{ k, at, end, path, how, written }]. */
function addressesIn(f, st, dir = f.dir) {
  const t = f.toks, out = [];
  for (let k = st.a; k <= st.b; k++) {
    if (!(isId(t[k], 'import') && isP(t[k + 1], '(') && !isMember(t, k))) continue;
    const c = f.partner[k + 1];
    if (c < 0 || c > st.b) continue;
    const got = addressOf(f, k + 2, c - 1, dir);
    if (got) { const at = t[k + 2].at, end = lastEnd(f, k + 2, c - 1); out.push({ k, at, end, ...got, written: f.text.slice(at, end) }); }
  }
  return out;
}
/** A first argument that says an n/a line: a string or a template that begins 'n/a  '. */
const saysNa = (tok) => Boolean(tok) && ((tok.t === 'str' && tok.v.startsWith('n/a  ')) || (tok.t === 'tpl' && tok.parts[0].startsWith('n/a  ')));
/** `unjudged++;` at token k. */
const countsAt = (t, k) => isId(t[k], 'unjudged') && !isMember(t, k) && isP(t[k + 1], '+') && isP(t[k + 2], '+') && isP(t[k + 3], ';');

/**
 * A statement's piece as the old file read, the spec's rewrites undone where they stand, and each path an import()
 * names written as the file it names (⟪src/model.js⟫), each `import.meta` as the file it stands in: { text, did }.
 * The old file's: a section's `unjudged++;` before its emit() of an n/a line out (step 1: emit() counts it; `keepCount`
 * leaves it in). A file of the split's: `export ` off a declaration; emit()'s count of its n/a lines out; in the entry,
 * a setter's call (setters: name -> the name it sets) read as the assignment it stands for. `dir`: the folder its paths
 * are read from (another than its own, to see a path left as it was in tools/check.mjs).
 */
function normalOf(f, st, { old = false, region = '', keepCount = false, setters = null, dir = f.dir } = {}) {
  const t = f.toks, edits = [], did = [];
  const sites = addressesIn(f, st, dir);
  for (const s of sites) edits.push({ at: s.at, end: s.end, text: `⟪${s.path}⟫` });
  for (let k = st.a; k <= st.b; k++) {
    if (isId(t[k], 'import') && isP(t[k + 1], '.') && isId(t[k + 2], 'meta') && !sites.some((s) => s.at <= t[k].at && t[k].at < s.end)) edits.push({ at: t[k].at, end: t[k + 2].end, text: `⟪meta:${f.rel}⟫` });
  }
  if (old) {
    if (region === 'sections' && !keepCount) {
      for (let k = st.a; k <= st.b; k++) if (countsAt(t, k) && isId(t[k + 4], 'emit') && isP(t[k + 5], '(') && saysNa(t[k + 6])) { edits.push({ at: t[k].at, end: t[k + 4].at, text: '' }); did.push({ kind: 'count', line: t[k].line }); }
    }
    return { text: pieceWith(f, st, edits), did, sites };
  }
  if (isId(t[st.a], 'export') && t[st.a + 1] && t[st.a + 1].t === 'id' && STATEMENT_START.has(t[st.a + 1].v)) { edits.push({ at: t[st.a].at, end: t[st.a + 1].at, text: '' }); did.push({ kind: 'export', line: st.first }); }
  if (st.names.has('emit')) {
    // emit()'s branch for an n/a line: `unjudged++;` first in it is the count step (1) puts there
    for (let k = st.a; k <= st.b; k++) {
      if (!(t[k].t === 'str' && t[k].v === 'n/a  ')) continue;
      let j = k + 1;
      while (j <= st.b && !isP(t[j], '{')) j++;
      if (j <= st.b && countsAt(t, j + 1)) { edits.push({ at: t[j + 1].at, end: t[j + 5].at, text: '' }); did.push({ kind: 'emit counts', line: t[j + 1].line }); }
      break;
    }
  }
  if (setters && setters.size) {
    for (let k = st.a; k <= st.b; k++) {
      if (!(isId(t[k]) && setters.has(t[k].v) && !isMember(t, k) && isP(t[k + 1], '('))) continue;
      const c = f.partner[k + 1], p = t[k - 1];
      if (c < 0 || !isP(t[c + 1], ';') || !(k === st.a || isP(p, ';') || isP(p, '{') || isP(p, '}') || isP(p, ')') || isId(p, 'else'))) continue;
      edits.push({ at: t[k].at, end: t[k + 1].end, text: `${setters.get(t[k].v)} = ` }, { at: t[c].at, end: t[c + 1].end, text: ';' });
      did.push({ kind: 'setter call', line: t[k].line, setter: t[k].v, what: `${t[k].v}(...) for ${setters.get(t[k].v)} = ...` });
    }
  }
  return { text: pieceWith(f, st, edits), did, sites };
}

/**
 * A statement of the form of a setter of the harness, `[export] const setX = (v) => { x = v; };` or `[export] function
 * setX(v) { x = v; }`: { name, sets, shadowed }, or null. `shadowed`: the x it assigns is not the harness's binding but
 * a name bound inside the setter (the scope reader above finds no free use of a name at the assignment: in this form
 * the one local is its parameter, so the parameter is named x), and a call of it writes that local, never the
 * harness's x: such a statement is no setter.
 */
function setterIn(f, st) {
  const t = f.toks;
  let k = st.a;
  if (isId(t[k], 'export')) k++;
  const body = (o) => isP(t[o], '{') && isId(t[o + 1]) && isP(t[o + 2], '=') && isId(t[o + 3]) && isP(t[o + 4], ';') && isP(t[o + 5], '}') ? { sets: t[o + 1].v, v: t[o + 3].v, end: o + 5, assigns: o + 1 } : null;
  let s = null;
  if (isId(t[k], 'const') && isId(t[k + 1]) && isP(t[k + 2], '=') && isP(t[k + 3], '(') && isId(t[k + 4]) && isP(t[k + 5], ')') && isP(t[k + 6], '=') && isP(t[k + 7], '>')) {
    const b = body(k + 8);
    if (b && b.v === t[k + 4].v && (b.end === st.b || (b.end + 1 === st.b && isP(t[st.b], ';')))) s = { name: t[k + 1].v, b };
  }
  if (!s && isId(t[k], 'function') && isId(t[k + 1]) && isP(t[k + 2], '(') && isId(t[k + 3]) && isP(t[k + 4], ')')) {
    const b = body(k + 5);
    if (b && b.v === t[k + 3].v && b.end === st.b) s = { name: t[k + 1].v, b };
  }
  if (!s) return null;
  const writesOuter = freeUsesOf(t, st.a, st.b).some((u) => u.k === s.b.assigns);
  return { name: s.name, sets: s.b.sets, shadowed: !writesOuter };
}
/** `here` worked out again: `[export] const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', ...);` naming tools/ from where the file stands. */
function hereIn(f, st) {
  const t = f.toks;
  let k = st.a;
  if (isId(t[k], 'export')) k++;
  if (!(st.names.size === 1 && st.names.has('here') && isId(t[k], 'const'))) return null;
  const m = /^const here = path\.join\(path\.dirname\(([A-Za-z_$][\w$]*)\(import\.meta\.url\)\), ((?:'[^'\\]*', )*'[^'\\]*')\);$/.exec(f.text.slice(t[k].at, t[st.b].end));
  if (!m) return null;
  const parts = m[2].split(', ').map((x) => x.slice(1, -1));
  return path.posix.join(f.dir, ...parts) === TOOLS ? { fileURLToPath: m[1] } : null;
}
/** The registry's list, `[export] const NAME = ['a.mjs', ...];`: { name, files: [{ name, line }] }, or null. */
function listIn(f, st) {
  const t = f.toks;
  let k = st.a;
  if (isId(t[k], 'export')) k++;
  if (!(isId(t[k], 'const') && isId(t[k + 1]) && isP(t[k + 2], '=') && isP(t[k + 3], '['))) return null;
  const c = f.partner[k + 3];
  if (!(c === st.b || (c + 1 === st.b && isP(t[st.b], ';')))) return null;
  const files = [];
  for (let j = k + 4; j < c; j += 2) {
    if (t[j].t !== 'str') return null;
    files.push({ name: t[j].v, line: t[j].line });
    if (!(isP(t[j + 1], ',') || j + 1 === c)) return null;
  }
  return { name: t[k + 1].v, files };
}
/**
 * The loop that loads a list's files one by one, awaiting each: `for (const f of LIST) await import(new URL(f,
 * import.meta.url).href);` (or `${...}` around f in the URL, or the braces of a block): { list, fileOf (a name of the
 * list -> the file it loads, from the top of the tree) }, or null.
 */
function loopIn(f, st) {
  const t = f.toks;
  const a = st.a;
  if (!(isId(t[a], 'for') && isP(t[a + 1], '(') && (isId(t[a + 2], 'const') || isId(t[a + 2], 'let')) && isId(t[a + 3]) && isId(t[a + 4], 'of') && isId(t[a + 5]) && isP(t[a + 6], ')'))) return null;
  const v = t[a + 3].v;
  let s = a + 7, end = st.b;
  if (isP(t[s], '{')) { if (f.partner[s] !== st.b) return null; s++; end = st.b - 1; }
  if (!(isId(t[s], 'await') && isId(t[s + 1], 'import') && isP(t[s + 2], '(') && f.partner[s + 2] === end - 1 && isP(t[end], ';'))) return null;
  let x = s + 3, y = end - 2;
  if (isP(t[y - 1], '.') && isId(t[y], 'href')) y -= 2;
  let written = null;
  if (isId(t[x], 'new') && isId(t[x + 1], 'URL') && isP(t[x + 2], '(') && f.partner[x + 2] === y && isP(t[y - 6], ',') && isId(t[y - 5], 'import') && isId(t[y - 3], 'meta') && isId(t[y - 1], 'url')) {
    const [p, q] = [x + 3, y - 7];
    written = p === q && isId(t[p], v) ? `\${${v}}` : oneString(f, p, q);
    if (written !== null && !written.startsWith('${') && !fromOwnPlace(written)) written = `./${written}`;
  } else written = oneString(f, x, y);
  if (written === null || written.split(`\${${v}}`).length !== 2) return null;
  if (!(written.startsWith(`\${${v}}`) || fromOwnPlace(written))) return null;
  const [pre, post] = written.split(`\${${v}}`);
  return { list: t[a + 5].v, fileOf: (name) => path.posix.join(f.dir, `${pre}${name}${post}`) };
}
/** `await import('./check/x.mjs');` alone (a file loaded where it stood): the file, or null. */
function awaitsIn(f, st) {
  const t = f.toks, a = st.a;
  if (!(isId(t[a], 'await') && isId(t[a + 1], 'import') && isP(t[a + 2], '(') && t[a + 3] && t[a + 3].t === 'str' && isP(t[a + 4], ')') && isP(t[a + 5], ';') && st.b === a + 5)) return null;
  return fromOwnPlace(t[a + 3].v) ? path.posix.join(f.dir, t[a + 3].v) : null;
}
/** `const { a, b } = await import('./check/helpers/x.mjs');` (a helper loaded where it stood): { names, file }, or null. */
function loadIn(f, st) {
  const t = f.toks, a = st.a;
  if (!(isId(t[a], 'const') && isP(t[a + 1], '{'))) return null;
  const c = f.partner[a + 1], names = [];
  for (let j = a + 2; j < c; j += 2) { if (!isId(t[j])) return null; names.push(t[j].v); if (!(isP(t[j + 1], ',') || j + 1 === c)) return null; }
  if (!(isP(t[c + 1], '=') && isId(t[c + 2], 'await') && isId(t[c + 3], 'import') && isP(t[c + 4], '(') && t[c + 5] && t[c + 5].t === 'str' && isP(t[c + 6], ')') && isP(t[c + 7], ';') && c + 7 === st.b)) return null;
  return fromOwnPlace(t[c + 5].v) ? { names, file: path.posix.join(f.dir, t[c + 5].v) } : null;
}

/** Where two texts first differ, for a fault's words: 'its line 3, column 41: was "…x…", is "…y…"'. */
function firstDiff(a, b) {
  const A = a.split('\n'), B = b.split('\n');
  let i = 0;
  while (i < A.length && i < B.length && A[i] === B[i]) i++;
  if (A[i] === undefined || B[i] === undefined) return `its line ${i + 1}: was ${A[i] === undefined ? '(nothing)' : JSON.stringify(A[i].slice(0, 100))}, is ${B[i] === undefined ? '(nothing)' : JSON.stringify(B[i].slice(0, 100))}`;
  let c = 0;
  while (c < A[i].length && A[i][c] === B[i][c]) c++;
  const from = Math.max(0, c - 40);
  const near = (s) => JSON.stringify(`${from ? '…' : ''}${s.slice(from, c + 50)}${s.length > c + 50 ? '…' : ''}`);
  return `its line ${i + 1}, column ${c + 1}: was ${near(A[i])}, is ${near(B[i])}`;
}

/** The old tools/check.mjs for --verify: a file, or `<commit>:<path>` read through git in the tree's repository. */
function oldTextOf(spec, root) {
  if (fs.existsSync(spec) && fs.statSync(spec).isFile()) return fs.readFileSync(spec, 'utf8');
  if (/^[^:\s]+:[^:]+$/.test(spec)) {
    const r = spawnSync('git', ['-C', root, 'show', spec], { encoding: 'utf8', maxBuffer: 1 << 28 });
    if (r.status === 0) return r.stdout;
    throw new Stop(`--verify ${spec}: git could not read it (${(r.stderr || '').trim().split('\n')[0]})`, 2);
  }
  throw new Stop(`--verify ${spec}: no such file (give a file, or <commit>:tools/check.mjs)`, 2);
}

/**
 * The split tree at root, held to the old tools/check.mjs (its text): { faults: [{ where, what }], allowed: Map(kind ->
 * [{ where, what }]), counts }. A fault is anything missing, doubled, out of order or not allowed, by file and line.
 */
export function verifySplit(root, oldText, label = 'the old file') {
  const faults = [], allowed = new Map();
  const fault = (where, what) => faults.push({ where, what });
  const allow = (kind, where, what = '') => { if (!allowed.has(kind)) allowed.set(kind, []); allowed.get(kind).push({ where, what }); };
  const at = (f, line) => `${f.rel}:${line}`, was = (line) => `${label}:${line}`;

  // ---- the old file: its statements, their regions, what it declares and imports
  const old = proofFileOf(oldText, ENTRY);
  const outline = outlineOfCheck(oldText);
  if (!outline) throw new Stop(`--verify: ${label} has not the two markers ("${SECTIONS_START}", "${SECTIONS_END}")`, 2);
  if (old.twoOnOne.length) throw new Stop(`--verify: ${label}:${old.twoOnOne[0]}: two statements on one line: a statement moves by its lines`, 2);
  old.sts.forEach((st, i) => {
    st.i = i; st.region = outline.statements[i].region;
    if (st.import) return;
    const n = normalOf(old, st, { old: true, region: st.region });
    st.norm = n.text; st.counts = n.did; st.sites = n.sites;
    st.keepNorm = n.did.length ? normalOf(old, st, { old: true, region: st.region, keepCount: true }).text : null;
  });
  const oldImports = new Map(), oldDecl = new Map(), oldModules = new Set();
  for (const st of old.sts) {
    if (st.import) { oldModules.add(rebasedPath(st.import.source, TOOLS)); for (const s of st.import.specs) oldImports.set(s.local, { ...s, source: st.import.source, path: rebasedPath(st.import.source, TOOLS), line: st.first }); }
    else for (const n of st.names) oldDecl.set(n, st.i);
  }
  const oldTop = new Set([...oldImports.keys(), ...oldDecl.keys()]);

  // ---- the split's files, by where they stand
  const files = [], byRel = new Map();
  const add = (rel, role) => { const f = proofFileOf(fs.readFileSync(path.join(root, rel), 'utf8'), rel); f.role = role; files.push(f); byRel.set(rel, f); return f; };
  if (!fs.existsSync(path.join(root, ENTRY))) throw new Stop(`--verify: no ${ENTRY} under ${root}`, 2);
  const entry = add(ENTRY, 'entry');
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0))) {
      if (e.name.startsWith('.')) continue;
      const below = `${rel}/${e.name}`;
      const depth = below.split('/').length - CHECK_DIR.split('/').length;
      if (e.isDirectory()) { if (depth === 1) walk(below); else fault(below, 'a folder no split makes (tools/check/ holds the harness, the registry, helpers/ and a folder for each area)'); continue; }
      if (!below.endsWith('.mjs')) { fault(below, 'a file no split makes'); continue; }
      if (below === HARNESS) add(below, 'harness');
      else if (below === REGISTRY) add(below, 'registry');
      else if (depth === 1) fault(below, 'a file no split makes (beside the harness and the registry)');
      else add(below, below.startsWith(`${HELPERS}/`) ? 'helper' : 'section');
    }
  };
  if (fs.existsSync(path.join(root, CHECK_DIR))) walk(CHECK_DIR);
  const harness = byRel.get(HARNESS) || null, registry = byRel.get(REGISTRY) || null;
  for (const f of files) {
    for (const line of f.twoOnOne) fault(at(f, line), 'two statements on one line');
    if (f.role !== 'entry') {
      for (const g of f.gaps) fault(at(f, g.line), isMarkerLine(g.text) ? 'a marker of tools/check.mjs in another file' : 'a line outside every statement');
      if (f.trailer.trim()) fault(at(f, f.lines.length - f.trailer.split('\n').length + 1), 'text after the last statement');
    }
  }
  // the entry keeps the old file's markers, and what stands above each, and what follows its last statement
  const eOutline = outlineOfCheck(entry.text);
  if (!eOutline) fault(ENTRY, `the two markers are not there ("${SECTIONS_START}", "${SECTIONS_END}")`);
  else entry.sts.forEach((st, i) => { st.region = eOutline.statements[i].region; });
  const oldGaps = old.gaps.map((g) => g.text), newGaps = entry.gaps.map((g) => g.text);
  if (oldGaps.join('\n') !== newGaps.join('\n')) {
    let g = 0;
    while (g < oldGaps.length && g < newGaps.length && oldGaps[g] === newGaps[g]) g++;
    const line = entry.gaps.length ? entry.gaps[Math.min(g, entry.gaps.length - 1)].line : 1;
    fault(at(entry, line), `the lines between its statements are not the old file's (its markers, and what stands above each): ${firstDiff(oldGaps.join('\n'), newGaps.join('\n'))}`);
  }
  if (old.trailer !== entry.trailer) fault(`${ENTRY}:${entry.lines.length}`, `what follows its last statement is not the old file's: ${firstDiff(old.trailer, entry.trailer)}`);

  // ---- matching: each statement of the split, its rewrites undone, against the old file's
  const byNorm = new Map();
  for (const st of old.sts) if (!st.import) { if (!byNorm.has(st.norm)) byNorm.set(st.norm, []); byNorm.get(st.norm).push(st); }
  const holder = new Map();           // old index -> { f, st } (its piece in the split)
  const placed = (o, f, st) => { o.at = { f, st }; st.old = o.i; holder.set(o.i, { f, st }); };
  const matchIn = (f, opts) => {
    for (const st of f.sts) {
      if (st.import || st.old !== undefined) continue;
      const n = normalOf(f, st, opts);
      st.norm = n.text; st.did = n.did; st.sites = n.sites;
      const olds = byNorm.get(st.norm);
      if (!olds) continue;
      const o = olds.find((x) => !x.at);
      if (o) placed(o, f, st);
      else st.doubled = olds[0];
    }
  };
  if (harness) matchIn(harness, {});
  // the setters: a statement of the harness of their form that is none of the old file's, and writes the harness's
  // binding it names (one whose parameter has that name writes its parameter: no setter, and its calls are not read
  // back as assignments; it is said below)
  const setters = new Map();
  if (harness) {
    for (const st of harness.sts) {
      if (st.old !== undefined || st.import) continue;
      const s = setterIn(harness, st);
      if (s && s.shadowed) st.shadowed = s;
      else if (s) { setters.set(s.name, s.sets); st.setter = s; }
    }
  }
  matchIn(entry, { setters });
  const sectionFiles = files.filter((f) => f.role === 'section'), helperFiles = files.filter((f) => f.role === 'helper');
  for (const f of [...helperFiles, ...sectionFiles]) matchIn(f, {});
  if (registry) matchIn(registry, {});

  // what was rewritten, said, for each statement found
  const rewrites = (o) => {
    const { f, st } = o.at;
    for (const d of st.did) {
      if (d.kind === 'export') { if (f.role === 'harness' || f.role === 'helper') allow(`export (the ${f.role === 'harness' ? 'harness' : 'helpers'})`, at(f, d.line), [...st.names].join(', ')); else fault(at(f, d.line), `\`export\` added in ${f.role === 'entry' ? 'the entry' : 'a file of sections'}: the spec exports only from the harness and the helpers`); }
      else if (d.kind === 'emit counts') allow('step (1): emit() counts the n/a lines it prints', at(f, d.line), "unjudged++ first in its branch for an 'n/a  ' line");
      else if (d.kind === 'setter call') allow('a setter in place of an assignment of the entry', at(f, d.line), d.what);
    }
    for (const d of o.counts || []) allow('step (1): unjudged++ out of a section (emit() counts it)', at(f, st.first), `the old file's line ${d.line}`);
    (o.sites || []).forEach((s, j) => { const n = st.sites[j]; if (n && n.written !== s.written) allow("step (1): a path of src/ mended for the file's place", at(f, f.toks[n.k].line), `${s.written} -> ${n.written} (both ${s.path})`); });
  };
  for (const o of old.sts) if (o.at) rewrites(o);

  // ---- what was not found: said as near as it can be
  const leftovers = () => files.flatMap((f) => f.sts.filter((st) => !st.import && st.old === undefined && !st.doubled).map((st) => ({ f, st })));
  const commentsOf = (norm, st) => norm.split('\n').slice(0, st.first - st.piece[0]).join('\n');
  const codeOf = (norm, st) => norm.split('\n').slice(st.first - st.piece[0]).join('\n');
  const take = (o, hit, bad) => { hit.st.old = o.i; o.at = hit; o.bad = bad; holder.set(o.i, hit); };
  // `let x = <from the options>;` -> the harness's `let x;` (or a literal) and the entry's setter call where it stood
  for (const o of old.sts) {
    const t = old.toks;
    if (o.at || o.import || o.region !== 'head' || !(isId(t[o.a], 'let') && isId(t[o.a + 1]) && isP(t[o.a + 2], '=') && isP(t[o.b], ';') && o.names.size === 1)) continue;
    const name = t[o.a + 1].v, value = old.text.slice(t[o.a + 3].at, t[o.b - 1].end);
    const before = old.text.slice(codeAt(old, o), t[o.a + 1].end), after = old.text.slice(t[o.b].at, old.at[o.piece[1]] - 1);
    const bare = (code) => code.startsWith(before) && code.endsWith(after) && /^(?:| = (?:'[^'\\\n]*'|"[^"\\\n]*"|-?\d+(?:\.\d+)?|null|undefined|true|false))$/.test(code.slice(before.length, code.length - after.length));
    const left = leftovers();
    const h = left.find(({ f, st }) => f === harness && commentsOf(st.norm, st) === commentsOf(o.norm, o) && bare(codeOf(st.norm, st)));
    const e = left.find(({ f, st }) => f === entry && st.norm === `${name} = ${value};`);
    if (!h || !e) continue;
    take(o, h, false);
    e.st.old = o.i; e.st.pair = true;
    allow('a name the options give: bare in the harness, set by the entry where it stood', `${at(h.f, h.st.first)} + ${at(e.f, e.st.first)}`, `${name} = ${value}`);
    rewrites(o);
    for (const d of e.st.did) if (d.kind === 'setter call') allow('a setter in place of an assignment of the entry', at(e.f, d.line), d.what);
  }
  // the split's own statements: an import is judged below; the rest by what each does
  let hereFile = null;
  for (const { f, st } of leftovers()) {
    if (f === harness && st.setter) { allow('a setter of the harness', at(f, st.first), `${st.setter.name} sets ${st.setter.sets}`); st.own = 'setter'; }
    else if (f === harness && st.shadowed) {
      const { name, sets } = st.shadowed;
      st.own = 'shadowed';
      fault(at(f, st.first), `${name} is no setter: the ${sets} it assigns is bound inside it (its parameter has that name), so a call of it writes its parameter and the harness's ${sets} never changes (a setter's parameter takes a name of its own); its calls are not read back as the entry's assignments`);
    } else if ((f === harness || f.role === 'helper') && hereIn(f, st)) { allow('here worked out again (tools/)', at(f, st.first)); st.own = 'here'; hereFile = hereFile || f; }
    else if (f === registry && listIn(f, st)) { st.own = 'list'; st.list = listIn(f, st); allow('the registry: its list of files', at(f, st.first), `${st.list.name}, ${st.list.files.length} files`); }
    else if ((f === registry || f === entry) && loopIn(f, st)) { st.own = 'loop'; st.loop = loopIn(f, st); allow(`the loop that loads the registry's files one by one (in ${f === entry ? 'the entry' : 'the registry'})`, at(f, st.first)); }
    else if (f === entry && awaitsIn(f, st)) { st.own = 'awaits'; st.awaits = awaitsIn(f, st); allow(st.awaits === REGISTRY ? 'the entry awaits the registry' : 'a file of sections loaded where its statement stood', at(f, st.first), st.awaits); }
    else if (f === entry && loadIn(f, st)) { st.own = 'load'; st.load = loadIn(f, st); allow('a helper loaded where it stood', at(f, st.first), st.load.file); }
    if (st.own && st.first > st.piece[0]) allow("a comment of the split's own, above a statement it adds", at(f, st.piece[0]));
  }
  // each statement of the old file not found: paired with the one most like it, and the difference said
  /** The line of a file where a statement of the split first differs from the old one's (their texts as read): that
   * line when its rewrites kept its lines (they only ever take lines out), else the statement's first. */
  const differsAt = (f, st, oldNorm) => {
    const A = oldNorm.split('\n'), B = st.norm.split('\n');
    let i = 0;
    while (i < A.length && i < B.length && A[i] === B[i]) i++;
    return at(f, B.length === st.piece[1] - st.piece[0] + 1 ? st.piece[0] + Math.min(i, B.length - 1) : st.first);
  };
  const unfound = [];
  for (const o of old.sts) {
    if (o.at || o.import) continue;
    const left = leftovers().filter(({ st }) => !st.own);
    let hit = o.keepNorm !== null ? left.find(({ st }) => st.norm === o.keepNorm) : null;
    if (hit) { take(o, hit, true); fault(at(hit.f, hit.st.first), `step (1) not done: the old file's line ${o.first} still counts its own n/a line (unjudged++ before its emit()); the spec has emit() count them`); continue; }
    hit = left.find(({ f, st }) => normalOf(f, st, { setters: f === entry ? setters : null, dir: TOOLS }).text === o.norm);
    if (hit) {
      take(o, hit, true);
      const s = hit.st.sites.find((x) => !o.sites.some((y) => y.path === x.path));
      fault(at(hit.f, s ? hit.f.toks[s.k].line : hit.st.first), `step (1) not done: ${s ? `${s.written} names ${s.path} from ${hit.f.dir}/: ` : ''}a path written for ${ENTRY} (the old file's line ${o.first})`);
      continue;
    }
    hit = left.find(({ st }) => codeOf(st.norm, st) === codeOf(o.norm, o));
    if (hit) { take(o, hit, true); fault(at(hit.f, hit.st.piece[0]), `the comments above the old file's line ${o.first} are not its own: ${firstDiff(commentsOf(o.norm, o), commentsOf(hit.st.norm, hit.st))}`); continue; }
    hit = left.find(({ st }) => (o.names.size > 0 && [...o.names].join() === [...st.names].join()) || (o.calls.length > 0 && st.calls.length > 0 && 'name' in o.calls[0] && st.calls[0].name === o.calls[0].name));
    if (hit) { take(o, hit, true); fault(differsAt(hit.f, hit.st, o.norm), `differs from the old file's line ${o.first}: ${firstDiff(o.norm, hit.st.norm)}`); continue; }
    unfound.push(o);
  }
  // what is still not found, by its place: in the files of its nearest neighbours found (the old file's statements just
  // before and after it), the statements of the split that stand between that file's statements from before it and
  // from after it; when exactly one there is the old file's in no other way, it is this one changed (a statement that
  // declares nothing and registers nothing, as the runner's `if (isWorker)`, is known by nothing else), and where it
  // first differs is said; else it is missing
  const foundNear = (o, step) => { for (let j = o.i + step; j >= 0 && j < old.sts.length; j += step) if (!old.sts[j].import && old.sts[j].at) return old.sts[j].at.f; return null; };
  const between = (f, o) => {
    let from = 0, to = f.sts.length;
    for (let j = 0; j < f.sts.length; j++) { const x = f.sts[j].old; if (x === undefined) continue; if (x > o.i) { to = j; break; } from = j + 1; }
    return f.sts.slice(from, to).filter((st) => !st.import && st.old === undefined && !st.doubled && !st.own).map((st) => ({ f, st }));
  };
  for (const o of unfound) {
    const near = [...new Set([foundNear(o, -1), foundNear(o, 1)].filter(Boolean))];
    const hits = near.flatMap((f) => between(f, o));
    if (hits.length === 1) {
      const [hit] = hits;
      take(o, hit, true);
      fault(differsAt(hit.f, hit.st, o.norm), `differs from the old file's line ${o.first} (the one statement of the split where it stood): ${firstDiff(o.norm, hit.st.norm)}`);
      continue;
    }
    fault(was(o.first), `missing: ${(codeOf(o.norm, o).split('\n').find((l) => l.trim()) || '').trim().slice(0, 120)}`);
  }
  for (const f of files) {
    for (const st of f.sts) {
      if (st.doubled) fault(at(f, st.first), `doubled: the old file's line ${st.doubled.first} stands here and at ${at(st.doubled.at.f, st.doubled.at.st.first)} (a name declared twice is two bindings: what one keeps, the other does not see)`);
      else if (!st.import && st.old === undefined && !st.own) fault(at(f, st.first), `a statement the old file does not have: ${(linesText(f, st.first, st.piece[1]).split('\n').find((l) => l.trim()) || '').trim().slice(0, 120)}`);
    }
  }
  for (const st of harness ? harness.sts : []) {
    if (st.own === 'setter' && !entry.sts.some((x) => x.did && x.did.some((d) => d.kind === 'setter call' && d.setter === st.setter.name))) fault(at(harness, st.first), `a setter the entry never calls: ${st.setter.name}`);
  }

  // ---- step (1) whole: emit() counts the n/a lines it prints when, and only when, the sections no longer count theirs
  const emitAt = oldDecl.has('emit') ? holder.get(oldDecl.get('emit')) : null;
  const counted = Boolean(emitAt && emitAt.st.did && emitAt.st.did.some((d) => d.kind === 'emit counts'));
  const dropped = old.sts.filter((o) => o.at && !o.bad && o.counts && o.counts.length);
  if (dropped.length && emitAt && !counted) fault(at(emitAt.f, emitAt.st.first), `emit() does not count the n/a lines it prints, and the sections no longer count theirs (the old file's lines ${dropped.flatMap((o) => o.counts.map((d) => d.line)).join(', ')})`);
  if (counted) {
    const t = old.toks;
    for (const o of old.sts) {
      if (o.import || o.names.has('emit')) continue;
      for (let k = o.a; k <= o.b; k++) if (isId(t[k], 'emit') && !isMember(t, k) && isP(t[k + 1], '(') && saysNa(t[k + 2]) && !countsAt(t, k - 4)) fault(was(t[k].line), 'an n/a line the old file printed without counting it, which emit() now counts');
    }
  }

  // ---- where each statement stands: the runner in the entry; sections in a file of sections or between the entry's
  // markers; the registry its list and its loop alone; one statement of sections a file of sections
  const regionWords = (r) => (r === 'head' ? 'before the first marker' : r === 'runner' ? 'after the second marker' : 'between the markers');
  for (const o of old.sts) {
    if (!o.at || o.import) continue;
    const { f, st } = o.at;
    if (f === entry) { if (eOutline && st.region !== o.region) fault(at(f, st.first), `the old file's line ${o.first} stood ${regionWords(o.region)}, and stands ${regionWords(st.region)} here`); }
    else if (f === registry) fault(at(f, st.first), `the old file's line ${o.first} in the registry, which holds its list of files and the loop that loads them, nothing else`);
    else if (o.region === 'runner') fault(at(f, st.first), `a statement of the runner (the old file's line ${o.first}) out of ${ENTRY}: the runner forks the entry's own file`);
    else if (o.region === 'head' && f.role === 'section') fault(at(f, st.first), `a statement of the old file's head (its line ${o.first}) in a file of sections`);
    else if (o.region === 'sections' && f.role === 'harness') fault(at(f, st.first), `a statement between the old file's markers (its line ${o.first}) in the harness`);
    if (o.calls.length && (f.role === 'harness' || f.role === 'helper')) fault(at(f, st.first), `the sections of the old file's line ${o.first} register in ${f.role === 'harness' ? 'the harness' : 'a helper'}, which is loaded as no file of sections`);
  }
  // the entry's half of a name the options give (the setter's call where the old declaration stood) is held to that
  // statement's region too: set before the first marker, as it was declared there, it is set before any section loads
  for (const st of entry.sts) {
    if (st.pair && eOutline && st.region !== old.sts[st.old].region) fault(at(entry, st.first), `the old file's line ${old.sts[st.old].first} stood ${regionWords(old.sts[st.old].region)}, and the entry sets it ${regionWords(st.region)} here`);
  }
  for (const f of sectionFiles) {
    const n = f.sts.filter((st) => st.calls.length).length;
    if (n !== 1) fault(f.rel, `${n} statements that register sections: a file of sections holds one`);
  }

  // ---- the order within each file: the old file's
  for (const f of files) {
    let last = null;
    for (const st of f.sts) {
      if (st.old === undefined) continue;
      if (last && st.old < last.i) fault(at(f, st.first), `the old file's line ${old.sts[st.old].first} stands after its line ${old.sts[last.i].first} (${at(f, last.line)}): what a file does as it loads, it does in the old file's order`);
      if (!last || st.old > last.i) last = { i: st.old, line: st.first };
    }
  }

  // ---- the order the sections register in: the entry's statements in turn, a file of sections loaded where it stood,
  // the registry's files in its order; each once, every file of sections loaded
  const seq = [], loaded = new Set();
  const listOf = (f) => { const st = f && f.sts.find((x) => x.own === 'list'); return st ? st.list : null; };
  const loadFile = (rel, by) => {
    const f = byRel.get(rel);
    if (!f || f.role !== 'section') { fault(by, `loads ${rel}, which is no file of sections of the split`); return; }
    if (loaded.has(rel)) { fault(by, `loads ${rel} again`); return; }
    loaded.add(rel);
    for (const st of f.sts) if (st.calls.length && st.old !== undefined) seq.push({ i: st.old, where: at(f, st.first) });
  };
  const loadList = (loopSt, lf, by) => {
    const list = listOf(registry);
    if (!list) { fault(by, 'loads the registry, which holds no list of files'); return; }
    if (!loopSt) { fault(by, "the registry's files are never loaded: no loop goes over its list"); return; }
    if (loopSt.loop.list !== list.name) { fault(at(lf, loopSt.first), `the loop goes over ${loopSt.loop.list}, not the registry's ${list.name}`); return; }
    for (const x of list.files) loadFile(loopSt.loop.fileOf(x.name), at(registry, x.line));
  };
  const rLoop = registry ? registry.sts.find((x) => x.own === 'loop') : null;
  const rList = registry ? registry.sts.find((x) => x.own === 'list') : null;
  if (rLoop && rList && rLoop.first < rList.first) fault(at(registry, rLoop.first), `the loop stands above the list it goes over (${at(registry, rList.first)}): it reads ${rList.list.name} before its declaration, and the registry throws as it loads`);
  for (const st of entry.sts) {
    if (st.old !== undefined && old.sts[st.old].calls.length) seq.push({ i: st.old, where: at(entry, st.first) });
    if (st.own !== 'awaits' && st.own !== 'loop') continue;
    if (eOutline && st.region !== 'sections') fault(at(entry, st.first), 'it loads sections outside the markers');
    if (st.own === 'awaits' && st.awaits === REGISTRY) loadList(rLoop, registry, at(entry, st.first));
    else if (st.own === 'awaits') loadFile(st.awaits, at(entry, st.first));
    else if (rLoop) fault(at(entry, st.first), 'the registry loads its files itself: they would load twice');
    else loadList(st, entry, at(entry, st.first));
  }
  if (rLoop && !entry.sts.some((st) => st.own === 'awaits' && st.awaits === REGISTRY)) fault(at(registry, rLoop.first), 'the entry does not await the registry: its loop would run when the registry is first imported, out of its place');
  let top = null;
  for (const x of seq) {
    if (top && x.i <= top.i) fault(x.where, `${x.i === top.i ? 'registers again' : `registers the sections of the old file's line ${old.sts[x.i].first} after those of its line ${old.sts[top.i].first} (${top.where})`}: a section's place in the list is the number a worker runs it by`);
    if (!top || x.i > top.i) top = x;
  }
  const unloaded = sectionFiles.filter((f) => !loaded.has(f.rel));
  if (unloaded.length > 3) fault(CHECK_DIR, `${unloaded.length} files of sections nothing loads, neither the registry nor the entry: ${unloaded.slice(0, 3).map((f) => f.rel).join(', ')} ...`);
  else for (const f of unloaded) fault(f.rel, 'a file of sections nothing loads: neither the registry nor the entry');
  // the harness and each helper loaded: reached by an import (or the entry's loading of a helper where it stood) from the
  // entry or from a file of sections, file by file; a helper nothing reaches never runs, and the statements found in it
  // whole and once do nothing (a file of sections nothing loads is said above, and what it imports counts as reached)
  const reached = new Set([entry.rel]), queue = [entry, ...sectionFiles];
  for (const f of sectionFiles) reached.add(f.rel);
  for (let q = 0; q < queue.length; q++) {
    const f = queue[q];
    for (const st of f.sts) {
      const to = st.import ? rebasedPath(st.import.source, f.dir) : st.own === 'load' ? st.load.file : null;
      if (to && byRel.has(to) && !reached.has(to)) { reached.add(to); queue.push(byRel.get(to)); }
    }
  }
  for (const f of [harness, ...helperFiles]) if (f && !reached.has(f.rel)) fault(at(f, f.sts.length ? f.sts[0].first : 1), `${f === harness ? 'the harness' : 'a helper'} nothing loads: no import from ${ENTRY} or from a file of sections reaches it, so its statements never run`);

  // ---- the old file's imports: each in the entry in its order, with the comments above it; or gone with its names
  let lastImport = -1;
  for (const o of old.sts) {
    if (!o.import) continue;
    const e = entry.sts.findIndex((st) => st.import && st.import.source === o.import.source);
    const above = linesText(old, o.piece[0], o.first - 1), code = linesText(old, o.first, o.piece[1]);
    if (e < 0) {
      if (above.trim()) fault(was(o.first), `the comments above the old file's import of ${o.import.source} are in no file: ${firstDiff(above, '')}`);
      else if (!o.import.specs.length) fault(was(o.first), `the old file's import of ${o.import.source}, for what it does as it loads, is not in ${ENTRY}`);
      else allow("an import of the old file left the entry: each of its names imported where it is used", was(o.first), o.import.source);
      continue;
    }
    const st = entry.sts[e], eCode = linesText(entry, st.first, st.piece[1]);
    st.oldImport = o;
    if (linesText(entry, st.piece[0], st.first - 1) !== above) fault(at(entry, st.piece[0]), `the comments above the import of ${o.import.source} are not the old file's (its line ${o.piece[0]}): ${firstDiff(above, linesText(entry, st.piece[0], st.first - 1))}`);
    if (eCode !== code) {
      if (/\/\/|\/\*/.test(code.replace(/'[^'\n]*'|"[^"\n]*"/g, ''))) fault(at(entry, st.first), `the import of ${o.import.source} holds a comment, and is not the old file's (its line ${o.first}) byte for byte`);
      else allow('an import of the old file: the names the entry no longer uses taken out', at(entry, st.first), o.import.source);
    }
    if (e < lastImport) fault(at(entry, st.first), `the import of ${o.import.source} stands before one the old file had before it`);
    lastImport = Math.max(lastImport, e);
  }
  for (const f of files) for (const st of f.sts) if (st.import && !st.oldImport && st.first > st.piece[0]) allow("a comment of the split's own, above a statement it adds", at(f, st.piece[0]));

  // ---- names: each name of the old file's top a file uses, declared there or imported: from the file that holds it
  // now, or from the module the old file had it from; no imported name assigned; no module the old file did not import
  const exported = new Map();
  const exportsOf = (f) => { if (!exported.has(f)) exported.set(f, new Set(f.sts.filter((st) => isId(f.toks[st.a], 'export')).flatMap((st) => [...st.names]))); return exported.get(f); };
  // the split's own names, each read above by the name a file calls it by (a setter's call read back as the assignment
  // its name stands for; the loop known by the list it goes over): so each is imported by its own name, from the file
  // that declares it, or a file could call one setter by another's name, and --verify would read what it does not do
  const ownNames = new Map([...setters.keys()].map((n) => [n, { home: HARNESS, what: 'a setter', why: 'each call of it is read back as the assignment its name stands for' }]));
  for (const f of files) for (const st of f.sts) if (st.own === 'list') ownNames.set(st.list.name, { home: f.rel, what: "the registry's list", why: 'the loop that loads its files is known by the name of the list it goes over' });
  // (a setter whose parameter shadows its binding, said above, is a name of the split's too: its import is no reason
  // for more words)
  const splitNames = new Set([...ownNames.keys(), ...(harness ? harness.sts.filter((st) => st.own === 'shadowed').map((st) => st.shadowed.name) : [])]);
  const roleWords = { entry: 'the entry', harness: 'the harness', registry: 'the registry', helper: 'a helper', section: 'a file of sections' };
  for (const f of files) {
    const imported = new Set(), declared = new Set(), oldReads = new Set(), said = new Set();
    for (const st of f.sts) {
      if (st.import) for (const s of st.import.specs) imported.add(s.local);
      else for (const n of st.names) declared.add(n);
    }
    for (const st of f.sts) {
      if (st.import) continue;
      for (const { k, name } of freeUsesOf(f.toks, st.a, st.b)) {
        if (st.old !== undefined) oldReads.add(name);
        if (declared.has(name)) continue;
        const line = f.toks[k].line;
        if (imported.has(name)) { if (writesAt(f.toks, k) && !said.has(`w ${name}`)) { said.add(`w ${name}`); fault(at(f, line), `writes ${name}, which it imports (an imported name cannot be assigned: a TypeError when the line runs)`); } continue; }
        if ((oldTop.has(name) || splitNames.has(name)) && !said.has(`u ${name}`)) { said.add(`u ${name}`); fault(at(f, line), `uses ${name}, which it neither declares nor imports (a ReferenceError when the line runs)`); }
      }
    }
    for (const st of f.sts) {
      const specs = st.import ? st.import.specs : st.own === 'load' ? st.load.names.map((n) => ({ imported: n, local: n })) : null;
      if (!specs) continue;
      const source = st.import ? st.import.source : `./${path.posix.relative(f.dir, st.load.file)}`;
      const to = rebasedPath(source, f.dir), where = at(f, st.first), target = byRel.get(to);
      if (f === registry) { fault(where, 'the registry imports: it holds its list of files and the loop that loads them, nothing else'); continue; }
      if (to === ENTRY) { fault(where, `imports ${ENTRY}, which waits on the files it loads`); continue; }
      if (target && target.role === 'section') { fault(where, `imports ${to}, a file of sections: its sections would register when ${f.rel} loads, out of their place`); continue; }
      // the registry is loaded one way: where it holds the loop, by the entry's `await import(...)` of it between the
      // markers (the statement of its own, above); where it holds its list alone (the oracle's form), by the entry's
      // import of that list, for the entry's own loop. Any other file's import of it, bare, of its list or as a
      // helper's own, and any import or loading of it by the entry where it holds the loop, loads every section out of
      // its place: an import is linked before its file runs a line (from the entry: before its guard, its options and
      // its setBase(...)), a loading runs where it stands
      if (target && target.role === 'registry' && (rLoop || f !== entry || !st.import)) {
        const verb = st.import ? 'imports' : 'loads';
        if (rLoop) fault(where, `${verb} ${to}, the registry, whose loop loads every file of sections: ${st.import ? `an import is linked before ${f.rel} runs a line, so they would register then` : 'they would register at this line'}, out of their place (the registry is loaded where ${ENTRY} awaits it between its markers, and nowhere else)`);
        else fault(where, `${verb} ${to}, the registry, which holds its list alone: ${ENTRY}, whose loop goes over that list, has it by an import of the list, and nothing else loads it`);
        continue;
      }
      if (!target && !oldModules.has(to)) { fault(where, `imports ${to}, which the old file does not import (what that module runs as it loads would run)`); continue; }
      let ok = true;
      const bad = (what) => { ok = false; fault(where, what); };
      for (const s of specs) {
        if (oldImports.has(s.local)) {
          const w = oldImports.get(s.local);
          if (to !== w.path || s.imported !== w.imported) bad(`imports ${s.local} as ${s.imported} of ${to}; the old file's ${s.local} is ${w.imported} of ${w.path} (its line ${w.line})`);
        } else if (s.local === 'here' || oldDecl.has(s.local)) {
          const h = s.local === 'here' ? (hereFile ? { f: hereFile } : null) : holder.get(oldDecl.get(s.local));
          if (!h) { if (s.local === 'here') bad('imports here, which no file of the split works out again'); continue; }
          if (to !== h.f.rel || s.imported !== s.local) bad(`imports ${s.local}${s.imported !== s.local ? ` as ${s.imported}` : ''} from ${to}; the old file's ${s.local} stands in ${h.f.rel}`);
          else if (!exportsOf(h.f).has(s.local)) bad(`imports ${s.local} from ${to}, which does not export it`);
        } else if (ownNames.has(s.imported) || ownNames.has(s.local)) {
          const own = ownNames.get(s.local) || ownNames.get(s.imported);
          if (s.imported !== s.local || to !== own.home) bad(`imports ${s.imported}${s.imported !== s.local ? ` as ${s.local}` : ''} from ${to}: ${own.what} goes by its own name, from ${own.home} (${own.why})`);
          else if (!exportsOf(target).has(s.imported)) bad(`imports ${s.imported} from ${to}, which does not export it`);
        } else {
          if (target && !exportsOf(target).has(s.imported)) bad(`imports ${s.imported} from ${to}, which does not export it`);
          if (oldReads.has(s.local) && !splitNames.has(s.local)) bad(`imports ${s.local}, which the old file's statements here read as node's or the page's own`);
        }
      }
      if (ok && st.import && !st.oldImport) allow(`an import added (${roleWords[f.role]})`, where, source);
      if (ok && st.own === 'load') allow('a helper loaded where it stood: the names the entry still uses', where, st.load.names.join(', '));
    }
  }

  const good = old.sts.filter((o) => !o.import && o.at && !o.bad);
  const inRegion = (r) => old.sts.filter((o) => o.region === r).length;
  return {
    faults, allowed,
    counts: {
      old: old.sts.length, imports: old.sts.filter((o) => o.import).length, statements: old.sts.filter((o) => !o.import).length,
      head: inRegion('head'), sections: inRegion('sections'), runner: inRegion('runner'), registering: old.sts.filter((o) => o.calls.length).length,
      found: good.length, whole: good.filter((o) => pieceWith(old, o) === pieceWith(o.at.f, o.at.st)).length,
      harness: Boolean(harness), registry: Boolean(registry), helpers: helperFiles.length, sectionFiles: sectionFiles.length,
    },
  };
}

/** The words --verify prints: what was found, each kind allowed (the steps (1) in full), and each fault by file and line. */
function verifyWords(r, label) {
  const c = r.counts, out = [];
  out.push(`check-split --verify: ${label}: ${c.old} top-level statements (${c.head} before the first marker, ${c.sections} between the markers, ${c.registering} of them registering sections, ${c.runner} in the runner; ${c.imports} imports)`);
  out.push(`  the split: ${ENTRY}, ${c.harness ? 'the harness' : 'no harness'}, ${c.registry ? 'the registry' : 'no registry'}, ${c.helpers} helpers, ${c.sectionFiles} files of sections`);
  out.push(`  found whole and once: ${c.found} of ${c.statements} statements (imports apart): ${c.whole} byte for byte, ${c.found - c.whole} through a rewrite the spec allows`);
  out.push('  allowed, by kind:');
  for (const [kind, xs] of r.allowed) {
    out.push(`    ${String(xs.length).padStart(4)}  ${kind}${xs.length > 3 && !/step \(1\)|base|options|here|registry|loop|setter of/.test(kind) ? `   e.g. ${xs[0].where}${xs[0].what ? `  ${xs[0].what}` : ''}` : ''}`);
    if (xs.length <= 3 || /step \(1\)|options|here|registry|loop|setter of/.test(kind)) for (const x of xs) out.push(`            ${x.where}${x.what ? `  ${x.what}` : ''}`);
  }
  if (r.faults.length) { out.push(`  FAULTS (${r.faults.length}):`); for (const x of r.faults) out.push(`    ${x.where}  ${x.what}`); }
  out.push(r.faults.length ? `check-split --verify: FAIL: ${r.faults.length} fault${r.faults.length === 1 ? '' : 's'}` : `check-split --verify: PASS: every statement of ${label} whole and once, in its order; nothing else but the rewrites the spec allows`);
  return out.join('\n');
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
  const opt = { all: false, stage: '', areas: [], place: [], dry: false, verify: '', root: path.dirname(path.dirname(fileURLToPath(import.meta.url))), help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) throw new Stop(`${a} needs a value`, 2); return v; };
    if (a === '--all') opt.all = true;
    else if (a === '--stage') opt.stage = value();
    else if (a === '--area') opt.areas.push(...value().split(',').map((x) => x.trim()).filter(Boolean));
    else if (a === '--place') opt.place.push(value());
    else if (a === '--dry') opt.dry = true;
    else if (a === '--verify') opt.verify = value();
    else if (a === '--root') opt.root = path.resolve(value());
    else if (a === '-h' || a === '--help') opt.help = true;
    else throw new Stop(`unknown argument ${a} (node tools/check-split.mjs --help)`, 2);
  }
  if (opt.stage && !['inplace', 'harness', 'registry'].includes(opt.stage)) throw new Stop(`--stage ${opt.stage}: inplace, harness or registry`, 2);
  if ([opt.all, Boolean(opt.stage), opt.areas.length > 0, Boolean(opt.verify)].filter(Boolean).length !== 1 && !opt.help) throw new Stop('give one of --all, --stage <inplace|harness|registry>, --area <a>, --verify <old tools/check.mjs>', 2);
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
  if (opt.verify) {
    const r = verifySplit(opt.root, oldTextOf(opt.verify, opt.root), opt.verify);
    console.log(verifyWords(r, opt.verify));
    return r.faults.length ? 1 : 0;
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
