// test-graph.mjs — which unit files a change reaches, from a graph of the repository made fresh each time (a few
// tenths of a second). tools/test-for.mjs asks it; test/test-areas.test.js holds its rules.
//
// A unit file is a file `node --test` runs when it is given no paths (isUnitFile has its patterns). From it the graph
// follows four kinds of edge, through every chain:
//   import  a module it imports, by a written path ('../src/x.js') or by one put together in the call
//           (`await import(path.join(here, '..', 'src', 'x.js'))`): followed
//   run     a script outside src/ named by a file that starts processes (spawn, execFile, fork, new Worker) or by a
//           test: the script is run, so what it imports and runs is reached too: followed
//   read    any other file named in a string ('src/page.js'; 'src', 'page.js' side by side as path.join takes them;
//           a name beside a folder the same file names): the file is read as text: not followed
//   scan    a folder of the tree that a listing call lists (readdirSync, glob, git ls-files): what the call lists is
//           found in its arguments, in what the file declares them to be, and for a parameter at the calls of its
//           function; a listing whose folder is found nowhere and is not a temporary one counts as the whole tree
// A page module (src/) is only imported from: it reads no file and starts no process.
//
// It errs on the side of more: a string that only looks like a path, or a file a spawning test reads rather than
// runs, selects a unit file that did not need it. What it cannot see: a path made at run time from pieces no string
// holds whole, and a process started by a command line in a string; the folder scanners that always run
// (tools/test-areas.json, "always") and the gate stand behind it.
import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set(['node_modules', '.git', '.claude']);
const CODE = /\.(?:c|m)?js$/;
/** Where nothing is followed or read from: the built page and the reports (their files can still be named). */
const NOT_PARSED = /^docs\//;

/** The files `node --test` runs when it is given no paths (Node 20 and later: "Running tests from the command line"). */
export function isUnitFile(rel) {
  if (!CODE.test(rel)) return false;
  const parts = rel.split('/');
  if (parts.some((p) => p === 'node_modules' || p.startsWith('.'))) return false;
  const base = parts[parts.length - 1];
  return /^test\.[cm]?js$/.test(base) || /^test-.+\.[cm]?js$/.test(base) || /.[.\-_]test\.[cm]?js$/.test(base)
    || parts.slice(0, -1).includes('test');
}

// ------------------------------------------------------------------------------------------------ the tokenizer
// Enough of JavaScript to tell code from strings, templates, comments and regular expressions, which is all the graph
// and the outline of tools/check.mjs need. A '/' after ')', ']', '}', a name or a value divides; anywhere else it
// opens a regular expression.
const WORDS_BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);
const isIdStart = (c) => (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c === 36 || c === 95 || c >= 128;
const isIdPart = (c) => (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c === 36 || c === 95 || c >= 128;
const isDigit = (c) => c >= 48 && c <= 57;

/** A string's text from its source: the escapes made into what they stand for. */
export function cooked(raw) {
  if (raw.indexOf('\\') < 0) return raw;
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|\r\n|[\s\S])/g, (m, e) => {
    if (e.startsWith('u{')) return String.fromCodePoint(parseInt(e.slice(2, -1), 16));
    if (e.length === 5 && e[0] === 'u') return String.fromCharCode(parseInt(e.slice(1), 16));
    if (e.length === 3 && e[0] === 'x') return String.fromCharCode(parseInt(e.slice(1), 16));
    switch (e) {
      case 'n': return '\n'; case 't': return '\t'; case 'r': return '\r'; case 'b': return '\b';
      case 'f': return '\f'; case 'v': return '\v'; case '0': return '\0';
      case '\n': case '\r\n': case ' ': case ' ': return '';
      default: return e;
    }
  });
}

/**
 * The tokens of a script: { t: 'id' | 'str' | 'tpl' | 'num' | 're' | 'p', v, line, nl } (nl: the first token of its
 * line). A template is one 'tpl' token with its text pieces (`parts`, cooked) and `dyn` when it holds an expression;
 * the expression's own tokens come after it.
 */
export function tokensOf(text) {
  const out = [], n = text.length, open = [], templates = [];
  let i = 0, line = 1, fresh = true, prev = null;
  const emit = (t, v) => { const tok = { t, v, line, nl: fresh }; fresh = false; out.push(tok); prev = tok; return tok; };
  const regexMayStart = () => !prev || (prev.t === 'p' ? !(prev.v === ')' || prev.v === ']' || prev.v === '}') : prev.t === 'id' && WORDS_BEFORE_REGEX.has(prev.v));
  // A template's text from i to its end or to its next ${ (then the expression is read as code, up to its })
  const templateText = (tok) => {
    let start = i;
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === 96) { tok.parts.push(cooked(text.slice(start, i))); i++; return; }
      if (c === 36 && text.charCodeAt(i + 1) === 123) {
        tok.parts.push(cooked(text.slice(start, i))); i += 2;
        tok.dyn = true; open.push('${'); templates.push(tok); prev = { t: 'p', v: '{' };
        return;
      }
      if (c === 92) { if (text.charCodeAt(i + 1) === 10) line++; i += 2; continue; }
      if (c === 10) line++;
      i++;
    }
    tok.parts.push(cooked(text.slice(start, i)));
  };
  while (i < n) {
    const c = text.charCodeAt(i);
    if (c === 10) { line++; fresh = true; i++; continue; }
    if (c === 32 || c === 9 || c === 13 || c === 11 || c === 12 || c === 0xfeff || c === 0xa0 || c === 0x2028 || c === 0x2029) { i++; continue; }
    if (c === 47) {
      const d = text.charCodeAt(i + 1);
      if (d === 47) { const e = text.indexOf('\n', i); i = e < 0 ? n : e; continue; }
      if (d === 42) {
        const e = text.indexOf('*/', i + 2), end = e < 0 ? n : e + 2;
        for (let k = text.indexOf('\n', i); k >= 0 && k < end; k = text.indexOf('\n', k + 1)) { line++; fresh = true; }
        i = end; continue;
      }
      if (regexMayStart()) {
        const start = i++;
        let inClass = false;
        while (i < n) {
          const r = text.charCodeAt(i);
          if (r === 10) break;
          if (r === 92) { i += 2; continue; }
          if (r === 91) inClass = true;
          else if (r === 93) inClass = false;
          else if (r === 47 && !inClass) break;
          i++;
        }
        i++;
        while (i < n && isIdPart(text.charCodeAt(i))) i++;
        emit('re', text.slice(start, i)); continue;
      }
    }
    if (c === 35 && i === 0 && text.charCodeAt(1) === 33) { const e = text.indexOf('\n'); i = e < 0 ? n : e; continue; }
    if (c === 34 || c === 39) {
      const start = ++i;
      while (i < n) {
        const d = text.charCodeAt(i);
        if (d === c || d === 10) break;
        if (d === 92) { if (text.charCodeAt(i + 1) === 10) line++; i += 2; } else i++;
      }
      emit('str', cooked(text.slice(start, i)));
      i++; continue;
    }
    if (c === 96) { i++; const tok = emit('tpl', ''); tok.parts = []; tok.dyn = false; templateText(tok); continue; }
    if (isIdStart(c)) { const start = i++; while (i < n && isIdPart(text.charCodeAt(i))) i++; emit('id', text.slice(start, i)); continue; }
    if (isDigit(c) || (c === 46 && isDigit(text.charCodeAt(i + 1)))) {
      const start = i++;
      while (i < n && (isIdPart(text.charCodeAt(i)) || text.charCodeAt(i) === 46)) i++;
      emit('num', text.slice(start, i)); continue;
    }
    if (c === 125 && open.length && open[open.length - 1] === '${') {
      open.pop(); i++;
      const tok = templates.pop();
      templateText(tok);
      prev = tok;
      continue;
    }
    const ch = text[i];
    if (c === 123 || c === 40 || c === 91) open.push(ch);
    else if (c === 125 || c === 41 || c === 93) open.pop();
    emit('p', ch); i++;
  }
  return out;
}

/** The index of the token that closes the bracket at k (its partner), or the last token. */
export function closerOf(toks, k) {
  let depth = 0;
  for (let j = k; j < toks.length; j++) {
    const t = toks[j];
    if (t.t !== 'p') continue;
    const v = t.v;
    if (v === '(' || v === '[' || v === '{') depth++;
    else if (v === ')' || v === ']' || v === '}') { depth--; if (depth === 0) return j; }
  }
  return toks.length - 1;
}

// ------------------------------------------------------------------------------------------------ one file's facts
const SPAWNERS = new Set(['spawn', 'spawnSync', 'execFile', 'execFileSync', 'execSync', 'fork']);
const LISTERS = new Set(['readdirSync', 'readdir', 'opendirSync', 'opendir', 'globSync', 'glob']);
/** Names in a listing's argument that say it lists no folder of the tree. */
const ELSEWHERE = new Set(['tmpdir', 'mkdtempSync', 'mkdtemp', 'homedir', 'HOME', 'TMPDIR']);
const posix = path.posix;

/** Every path a string may name from a file in `dir`: beside the file, from the top of the tree, and beside a folder the file names. */
function placesOf(s, dir, bases) {
  if (!s || s.length > 300 || /[\s*?<>|"]/.test(s) || /^[a-z][\w+.-]*:/i.test(s) || s.startsWith('/') || s.startsWith('#')) return [];
  const out = [posix.normalize(posix.join(dir, s)), posix.normalize(s)];
  for (const b of bases) out.push(posix.normalize(posix.join(b, s)));
  return out.map((p) => (p === '.' ? '' : p.replace(/\/$/, ''))).filter((p) => !p.startsWith('..'));
}

/**
 * The strings of tokens a..b: each string, each text piece of a template that looks like a path, and each run of
 * strings side by side joined ('a', 'b', 'c.js'). With `joinedFirst`, the joined runs alone when there are any.
 */
function stringsIn(toks, a, b, joinedFirst = false) {
  const got = [], joined = [];
  let run = [];
  const end = () => { if (run.length > 1) joined.push(run.join('/')); run = []; };
  for (let j = a; j <= b; j++) {
    const t = toks[j];
    const s = t.t === 'str' ? t.v : t.t === 'tpl' && !t.dyn ? t.parts[0] : null;
    if (s !== null) { run.push(s); got.push(s); continue; }
    if (t.t === 'tpl' && t.dyn) for (const part of t.parts) if (/[/.]/.test(part)) got.push(part.replace(/^\//, ''));
    if (t.t === 'p' && t.v === ',' && run.length) continue;
    end();
  }
  end();
  return joinedFirst && joined.length ? joined : got.concat(joined);
}

/** The imports of a page module, read fast: they stand at the head of files that can be megabytes of data. */
const PAGE_IMPORT = /(?:\bimport\s+(?:[^'"();]*?\s+from\s+)?|\bimport\s*\(\s*|\bexport\s+(?:\*|\{[^'"}]*\})\s*(?:as\s+[\w$]+\s+)?from\s+)['"]([^'"\n]+)['"]/g;

/**
 * What one file holds of the graph: { imports, runs, reads, scans }. Imports keep a path that is not there (a module
 * taken away still selects the unit files that import it); a named file or folder counts only when it is there.
 */
export function factsOf(text, rel, tree) {
  const dir = posix.dirname(rel) === '.' ? '' : posix.dirname(rel);
  const imports = new Set();
  const importOf = (spec) => {
    if (typeof spec !== 'string' || !(spec.startsWith('./') || spec.startsWith('../'))) return;
    const q = posix.normalize(posix.join(dir, spec));
    if (!q.startsWith('..')) imports.add(q);
  };
  if (rel.startsWith('src/')) {
    for (const m of text.matchAll(PAGE_IMPORT)) importOf(m[1]);
    return { imports, runs: new Set(), reads: new Set(), scans: new Set() };
  }
  const toks = tokensOf(text);
  const memo = new Map();
  const where = (s, bases = []) => {
    const key = `${s}\u0000${bases.join('\u0000')}`;
    let got = memo.get(key);
    if (!got) { got = placesOf(s, dir, bases); memo.set(key, got); }
    return got;
  };
  let spawns = false;
  const listings = [];          // [from, to]: the arguments of a listing call
  const decls = new Map();      // name -> [from, to] of what it is set to (every `const|let|var name = ...`)
  const fns = [];               // { name, params, body: [from, to] }
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.t === 'str' && t.v === 'ls-files') {
      // the call around it: git ls-files lists the folder its -C or cwd names
      let depth = 0, j = k - 1;
      for (; j >= 0; j--) {
        const p = toks[j];
        if (p.t !== 'p') continue;
        if (p.v === ')' || p.v === ']' || p.v === '}') depth++;
        else if (p.v === '(' || p.v === '[' || p.v === '{') { if (depth > 0) depth--; else if (p.v === '(') break; }
      }
      if (j >= 0) listings.push([j + 1, closerOf(toks, j) - 1]);
      continue;
    }
    if (t.t !== 'id') continue;
    const before = toks[k - 1], after = toks[k + 1];
    const dotted = before && before.t === 'p' && before.v === '.';
    const call = after && after.t === 'p' && after.v === '(';
    if (t.v === 'import' && !dotted && after) {
      if (call) {                                                  // import(...)
        const end = closerOf(toks, k + 1);
        if (toks[k + 2] && toks[k + 2].t === 'str' && k + 3 === end) importOf(toks[k + 2].v);
        else for (const s of stringsIn(toks, k + 2, end - 1)) for (const p of where(s)) if (tree.files.has(p) && CODE.test(p)) imports.add(p);
      } else if (after.t === 'str') importOf(after.v);             // import 'x'
      else if (!(after.t === 'p' && after.v === '.')) {            // import ... from 'x'
        for (let j = k + 1; j < toks.length && j < k + 400; j++) {
          if (toks[j].t === 'id' && toks[j].v === 'from' && toks[j + 1] && toks[j + 1].t === 'str') { importOf(toks[j + 1].v); break; }
          if (toks[j].t === 'p' && toks[j].v === ';') break;
        }
      }
    } else if (t.v === 'export' && !dotted && after && after.t === 'p' && (after.v === '*' || after.v === '{')) {
      for (let j = k + 1; j < toks.length && j < k + 400; j++) {
        if (toks[j].t === 'id' && toks[j].v === 'from' && toks[j + 1] && toks[j + 1].t === 'str') { importOf(toks[j + 1].v); break; }
        if (toks[j].t === 'p' && (toks[j].v === ';' || (toks[j].v === '}' && !(toks[j + 1] && toks[j + 1].t === 'id' && toks[j + 1].v === 'from')))) break;
      }
    } else if (t.v === 'require' && !dotted && call && toks[k + 2] && toks[k + 2].t === 'str') {
      importOf(toks[k + 2].v);
    } else if (call && (SPAWNERS.has(t.v) || (t.v === 'exec' && !dotted))) spawns = true;
    else if (t.v === 'Worker' && before && before.t === 'id' && before.v === 'new') spawns = true;
    else if (call && LISTERS.has(t.v)) listings.push([k + 2, closerOf(toks, k + 1) - 1]);
    else if ((t.v === 'const' || t.v === 'let' || t.v === 'var') && after && after.t === 'id' && toks[k + 2] && toks[k + 2].t === 'p' && toks[k + 2].v === '=') {
      // what the name is set to: up to the ',' or ';' at its own depth, or the line's end at that depth
      let depth = 0, j = k + 3;
      for (; j < toks.length; j++) {
        const p = toks[j];
        if (depth === 0 && j > k + 3 && p.nl && !(p.t === 'p' && '.?:+-*/&|,)]}'.includes(p.v))) break;
        if (p.t !== 'p') continue;
        if (p.v === '(' || p.v === '[' || p.v === '{') depth++;
        else if (p.v === ')' || p.v === ']' || p.v === '}') { if (depth === 0) break; depth--; }
        else if (depth === 0 && (p.v === ',' || p.v === ';')) break;
      }
      const list = decls.get(after.v) || [];
      list.push([k + 3, j - 1]);
      decls.set(after.v, list);
    }
    if (t.v === 'function' && after) {                             // function name(params) { body }
      const named = after.t === 'id' ? after.v : null, open = named ? k + 2 : k + 1;
      if (toks[open] && toks[open].t === 'p' && toks[open].v === '(') {
        const close = closerOf(toks, open), body = toks[close + 1];
        if (named && body && body.t === 'p' && body.v === '{') fns.push({ name: named, params: paramsOf(toks, open, close), body: [close + 1, closerOf(toks, close + 1)] });
      }
    } else if (after && after.t === 'p' && after.v === '=' && before && before.t === 'id' && (before.v === 'const' || before.v === 'let')) {
      // const name = (params) => { body }   (or async (params) =>, or one parameter without brackets)
      let j = k + 2;
      if (toks[j] && toks[j].t === 'id' && toks[j].v === 'async') j++;
      let params = null, arrow = -1;
      if (toks[j] && toks[j].t === 'p' && toks[j].v === '(') { const close = closerOf(toks, j); if (toks[close + 1] && toks[close + 1].v === '=' && toks[close + 2] && toks[close + 2].v === '>') { params = paramsOf(toks, j, close); arrow = close + 3; } }
      else if (toks[j] && toks[j].t === 'id' && toks[j + 1] && toks[j + 1].v === '=' && toks[j + 2] && toks[j + 2].v === '>') { params = { names: [toks[j].v], defaults: new Map() }; arrow = j + 3; }
      if (params && toks[arrow] && toks[arrow].t === 'p' && toks[arrow].v === '{') fns.push({ name: t.v, params, body: [arrow, closerOf(toks, arrow)] });
    }
  }
  const strings = stringsIn(toks, 0, toks.length - 1);
  const dirs = new Set();
  for (const s of strings) for (const p of where(s)) if (tree.dirs.has(p)) dirs.add(p);
  const bases = [...dirs].filter((d) => d !== '' && d !== dir);
  const runs = new Set(), reads = new Set();
  // (a test may start its tool through a helper of another file: a script a test names is taken as run)
  const starts = spawns || rel.startsWith('test/') || isUnitFile(rel);
  for (const s of strings) {
    for (const p of where(s, /\.\w{1,5}$/.test(s) ? bases : [])) {
      if (p === rel || !tree.files.has(p) || imports.has(p)) continue;
      if (starts && CODE.test(p) && !p.startsWith('src/')) runs.add(p); else reads.add(p);
    }
  }
  // what each listing lists; one whose folder is found nowhere (handed in from another file) is taken to list each
  // folder of the tree the file names, other than the top
  const scans = new Set();
  const ctx = { toks, decls, fns, tree, where };
  for (const [a, b] of listings) {
    const got = foldersIn(ctx, a, b, new Set(), 0);
    if (got.dirs.size) for (const d of got.dirs) scans.add(d);
    else if (!got.elsewhere) for (const d of dirs) if (d !== '') scans.add(d);
  }
  return { imports, runs, reads, scans };
}

/**
 * The parameters of a function, between the brackets at a and b: their names (patterns taken apart roughly) and, for
 * those that have one, where their default value stands ([from, to]).
 */
function paramsOf(toks, a, b) {
  const names = [], defaults = new Map();
  let depth = 0, fresh = true, current = null, defFrom = -1;
  const close = (j) => { if (current && defFrom >= 0 && defFrom <= j) defaults.set(current, [defFrom, j]); current = null; defFrom = -1; };
  for (let j = a + 1; j < b; j++) {
    const t = toks[j];
    if (t.t === 'p') {
      if (t.v === '(' || t.v === '[' || t.v === '{') depth++;
      else if (t.v === ')' || t.v === ']' || t.v === '}') depth--;
      else if (t.v === ',' && depth === 0) { close(j - 1); fresh = true; continue; }
      else if (t.v === '=' && depth === 0 && current && defFrom < 0) { defFrom = j + 1; continue; }
    }
    if (fresh && depth === 0 && t.t === 'id') { names.push(t.v); current = t.v; fresh = false; }
  }
  close(b - 1);
  return { names, defaults };
}

/** The arguments of a call whose '(' is at a: [from, to] of each, split at the commas of its own depth. */
function argsOf(toks, a) {
  const close = closerOf(toks, a), out = [];
  let depth = 0, from = a + 1;
  for (let j = a + 1; j < close; j++) {
    const t = toks[j];
    if (t.t !== 'p') continue;
    if (t.v === '(' || t.v === '[' || t.v === '{') depth++;
    else if (t.v === ')' || t.v === ']' || t.v === '}') depth--;
    else if (t.v === ',' && depth === 0) { out.push([from, j - 1]); from = j + 1; }
  }
  if (from <= close - 1) out.push([from, close - 1]);
  return out;
}

/**
 * The folders of the tree that tokens a..b name: by a string; failing that, through a name the file sets (`const SRC
 * = new URL('../src/', import.meta.url)`), or, for a parameter of the function they stand in, by its default and at
 * that function's calls. A string is the nearer answer: in `path.join(root, 'src')` the folder is src, not root.
 * `elsewhere`: they name a temporary or home folder, so the listing lists nothing of the tree.
 */
function foldersIn(ctx, a, b, seen, depth) {
  const { toks, decls, fns, tree, where } = ctx;
  const out = { dirs: new Set(), elsewhere: false };
  if (depth > 6) return out;
  for (const joinedFirst of [true, false]) {
    for (const s of stringsIn(toks, a, b, joinedFirst)) for (const p of where(s)) if (tree.dirs.has(p)) out.dirs.add(p);
    if (out.dirs.size) return out;
  }
  for (let j = a; j <= b; j++) {
    const t = toks[j];
    if (t.t !== 'id') continue;
    const before = toks[j - 1], after = toks[j + 1];
    if ((before && before.t === 'p' && before.v === '.') || (after && after.t === 'p' && after.v === ':')) {
      if (ELSEWHERE.has(t.v)) out.elsewhere = true;
      continue;
    }
    if (ELSEWHERE.has(t.v)) { out.elsewhere = true; continue; }
    if (seen.has(t.v)) continue;
    seen.add(t.v);
    const set = decls.get(t.v);
    if (set) for (const [c, d] of set) merge(out, foldersIn(ctx, c, d, seen, depth + 1));
    // a parameter: its default, and what the calls of its function hand it
    const fn = fns.filter((f) => f.body[0] < j && j < f.body[1] && f.params.names.includes(t.v)).sort((x, y) => (y.body[0] - x.body[0]))[0];
    if (fn) {
      const at = fn.params.names.indexOf(t.v), def = fn.params.defaults.get(t.v);
      if (def) merge(out, foldersIn(ctx, def[0], def[1], new Set(seen), depth + 1));
      for (let k = 0; k < toks.length; k++) {
        const c = toks[k];
        if (c.t !== 'id' || c.v !== fn.name || !toks[k + 1] || toks[k + 1].v !== '(') continue;
        const prev = toks[k - 1];
        if (prev && ((prev.t === 'p' && prev.v === '.') || (prev.t === 'id' && prev.v === 'function'))) continue;
        const arg = argsOf(toks, k + 1)[at];
        if (arg) merge(out, foldersIn(ctx, arg[0], arg[1], new Set(seen), depth + 1));
      }
    }
  }
  return out;
}
const merge = (into, got) => { for (const d of got.dirs) into.dirs.add(d); if (got.elsewhere) into.elsewhere = true; };

// ------------------------------------------------------------------------------------------------ the tree's graph
/** The files of the tree (relative, with '/'), without node_modules, .git and .claude; and its folders ('' is the top). */
export function treeOf(root) {
  const files = new Set(), dirs = new Set(['']);
  (function walk(rel) {
    let entries;
    try { entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (SKIP_DIRS.has(e.name)) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { dirs.add(r); walk(r); }
      else if (e.isFile()) files.add(r);
    }
  })('');
  return { files, dirs };
}

/** The graph of a tree: every code file's facts, and the unit files. `read(rel)` may stand in for the disk (a test). */
export function graphOf(root, { tree = treeOf(root), read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8') } = {}) {
  const facts = new Map();
  for (const f of tree.files) {
    if (!CODE.test(f) || NOT_PARSED.test(f)) continue;
    let text;
    try { text = read(f); } catch { continue; }
    facts.set(f, factsOf(text, f, tree));
  }
  const units = [...tree.files].filter(isUnitFile).sort();
  return { root, tree, facts, units, reach: new Map() };
}

/**
 * What a unit file's run reaches: `via` (each file imported or run on the way, with the file and edge it came by),
 * `reads` (file -> the file that reads it) and `scans` (folder -> the file that lists it). Kept on the graph.
 */
export function reachOf(graph, unit) {
  if (graph.reach.has(unit)) return graph.reach.get(unit);
  const via = new Map([[unit, null]]), reads = new Map(), scans = new Map(), todo = [unit];
  while (todo.length) {
    const f = todo.pop(), fx = graph.facts.get(f);
    if (!fx) continue;
    for (const [kind, set] of [['imports', fx.imports], ['runs', fx.runs]]) {
      for (const q of set) if (!via.has(q)) { via.set(q, { from: f, kind }); todo.push(q); }
    }
    for (const q of fx.reads) if (!reads.has(q)) reads.set(q, f);
    for (const d of fx.scans) if (!scans.has(d)) scans.set(d, f);
  }
  const r = { via, reads, scans };
  graph.reach.set(unit, r);
  return r;
}

/** The chain by which a unit file reaches a file it imports or runs, in words: "runs tools/check.mjs, which imports src/turn.js". */
function chainOf(r, file) {
  const steps = [];
  for (let f = file, guard = 0; r.via.get(f) && guard < 50; guard++) { const e = r.via.get(f); steps.unshift(`${e.kind} ${f}`); f = e.from; }
  return steps.map((s, i) => (i === 0 ? s : `which ${s}`)).join(', ');
}

const under = (file, d) => d === '' || file === d || file.startsWith(`${d}/`);

/** Why a unit file is reached by a changed file, in words, or '' when it is not. */
export function whyReached(graph, unit, changed) {
  if (unit === changed) return 'is the changed file';
  const r = reachOf(graph, unit);
  if (r.via.has(changed)) return chainOf(r, changed);
  if (r.reads.has(changed)) { const by = r.reads.get(changed); return by === unit ? `reads ${changed}` : `${chainOf(r, by)}, which reads ${changed}`; }
  for (const [d, by] of r.scans) {
    if (under(changed, d)) return `${by === unit ? '' : `${chainOf(r, by)}, which `}lists ${d === '' ? 'the whole tree' : `${d}/`}`;
  }
  return '';
}

/** The unit files that changed files reach: unit file -> the first reason, in words. */
export function unitsFor(graph, changed) {
  const out = new Map();
  for (const u of graph.units) {
    for (const c of changed) { const why = whyReached(graph, u, c); if (why) { out.set(u, why); break; } }
  }
  for (const c of changed) if (isUnitFile(c) && graph.tree.files.has(c) && !out.has(c)) out.set(c, 'is the changed file');
  return out;
}

// ------------------------------------------------------------------------------------------------ the map
// tools/test-areas.json, kept by hand: its "about" says what each part is.
export const MAP_FILE = 'tools/test-areas.json';

/** A glob of the map as an expression: '*' within a folder, '**' across folders (or none), '?' one character. */
export function globRe(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** The map, read, with its globs made into expressions. */
export function mapOf(json) {
  const m = typeof json === 'string' ? JSON.parse(json) : json;
  const each = (list) => (list || []).map((g) => [g, globRe(g)]);
  return {
    ...m,
    spineRe: each(m.spine),
    noPageRe: each(m.noPage),
    srcRe: Object.entries(m.src || {}).map(([g, area]) => [g, globRe(g), area]),
  };
}
export const readMap = (root) => mapOf(fs.readFileSync(path.join(root, MAP_FILE), 'utf8'));

/** The lines of the map's src that name a file: [glob, area] each. A file the map knows has one. */
export const srcLinesOf = (map, file) => map.srcRe.filter(([, re]) => re.test(file)).map(([g, , area]) => [g, area]);

/**
 * What a changed file is to the selector, by the map:
 *   noPage    the unit files the graph reaches, no section (tests, the collector, jerk-daily, tools/perf, documents)
 *   spine     everything
 *   check     tools/check.mjs: the sections its changed lines stand in (its head and runner are the harness: everything)
 *   sections  a file of tools/check/<area>/ (after the split): that area's sections
 *   page      a file the page is built from, of one area: that area's sections
 *   tool      another file of tools/: the smoke
 *   unknown   anything else, or a page file the map names not once: everything
 */
export function kindOf(map, file) {
  if (map.noPageRe.some(([, re]) => re.test(file))) return { kind: 'noPage' };
  if (map.spineRe.some(([, re]) => re.test(file))) return { kind: 'spine' };
  if (file === 'tools/check.mjs') return { kind: 'check' };
  const home = /^tools\/check\/([\w-]+)\/[^/]+$/.exec(file);
  if (home && map.areas.includes(home[1])) return { kind: 'sections', area: home[1] };
  const lines = srcLinesOf(map, file);
  if (lines.length === 1) return { kind: 'page', area: lines[0][1] };
  if (lines.length > 1) return { kind: 'unknown', why: `${lines.length} lines of the map's src name it` };
  if (/^(src|cards|data)\//.test(file)) return { kind: 'unknown', why: "no line of the map's src names it" };
  if (file.startsWith('tools/')) return { kind: 'tool' };
  return { kind: 'unknown', why: 'the map does not say what it is' };
}
