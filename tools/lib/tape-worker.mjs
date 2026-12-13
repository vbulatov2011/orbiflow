// tape-worker.mjs — one cell of the GL tape in a thread of its own (tools/plan-tape.mjs starts one for each cell).
// A thread has its own modules and its own globals: the page's modules keep state from the moment they are loaded,
// and the stand-in page is put on globalThis, so a cell never sees what another left behind.
//
// workerData: { cell, root, keep, coverage }. Posts { ok, id, digest, stats, facts, ms, lines?, cover? } or
// { ok: false, id, error }.

import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const { cell, root, keep = false, coverage = false } = workerData;
let session = null;

/** V8's precise coverage, begun before the page's modules load: every function of src/ is counted from its first run. */
async function startCoverage() {
  const inspector = await import('node:inspector');
  session = new inspector.Session();
  session.connect();
  const post = (m, p) => new Promise((res, rej) => session.post(m, p || {}, (e, r) => (e ? rej(e) : res(r))));
  await post('Profiler.enable');
  await post('Profiler.startPreciseCoverage', { callCount: false, detailed: true });
  return post;
}

/**
 * What ran of each file under root/src: for a file, the ranges of its text that no call reached, as [from, to)
 * offsets, after the ranges inside ranges are settled (V8 gives a function's range, then the blocks in it that ran
 * another number of times).
 */
function unrunRanges(result, rootDir) {
  // (the loader names a module by its real path: a tree in a temporary folder is reached through a link on macOS)
  const prefix = pathToFileURL(fs.realpathSync(path.join(rootDir, 'src'))).href + '/';
  const out = {};
  for (const script of result) {
    if (!script.url.startsWith(prefix)) continue;
    const rel = 'src/' + script.url.slice(prefix.length);
    // paint the text: every range in the order V8 gives them (outer first), a later one over an earlier
    let size = 0;
    for (const fn of script.functions) for (const r of fn.ranges) if (r.endOffset > size) size = r.endOffset;
    const ran = new Uint8Array(size);
    const ranges = [];
    for (const fn of script.functions) for (const r of fn.ranges) ranges.push(r);
    ranges.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
    for (const r of ranges) ran.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset);
    const un = [];
    for (let i = 0; i < size;) {
      if (ran[i]) { i++; continue; }
      let j = i;
      while (j < size && !ran[j]) j++;
      un.push([i, j]);
      i = j;
    }
    out[rel] = { size, un };
  }
  return out;
}

try {
  const post = coverage ? await startCoverage() : null;
  const t0 = process.hrtime.bigint();
  const { playCell } = await import('./tape-play.mjs');
  const out = await playCell(cell, { root, keep });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  let cover = null;
  if (post) {
    const { result } = await post('Profiler.takePreciseCoverage');
    cover = unrunRanges(result, root);
    await post('Profiler.stopPreciseCoverage');
  }
  parentPort.postMessage({ ok: true, id: out.id, digest: out.digest, stats: out.stats, facts: out.facts, ms, lines: keep ? out.lines : null, cover });
} catch (err) {
  parentPort.postMessage({ ok: false, id: cell && cell.id, error: String((err && err.stack) || err) });
}
