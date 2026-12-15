// Compare the two real 60 Hz movies to a common 240 Hz reference.
// Never infer a displayed ghost from shutter settings alone.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GHOST_COUNT_JND } from '../../src/ghost-model.js';
import { captureView, analyzeCapture, makeLedger } from '../perf/motion-naturalness.mjs';

export function judgeExposure(row, off) {
  const problems = [];
  if (!row.aligned) problems.push('unmatched Play or reference');
  if (!(row.windows > 0 && Number.isFinite(row.jnd) && row.jnd >= 0)) problems.push('no pixel reading');
  else {
    const visible = row.jnd >= GHOST_COUNT_JND;
    if (visible !== off) problems.push('pixel control');
    if (visible !== (row.ghosts > 0)) problems.push('pixel and meter disagree');
  }
  if (!row.shutterSet) problems.push('shutter setting');
  if (!(row.captured > 0 && row.samples >= row.captured) || row.lostDetail) problems.push('missing ghost samples');
  if (!Number.isSafeInteger(row.ghosts) || row.ghosts < 0 || row.ghosts > row.frames ||
      row.ghosts !== row.reported || row.frames !== row.captured) problems.push('ghost report');
  return problems;
}

export async function checkExposure(browser, origin, device, cell) {
  const made = makeLedger();
  const dir = mkdtempSync(join(tmpdir(), 'orbiflow-exposure-'));
  made.made(dir);
  try {
    const view = { id: cell.id, hash: cell.hash + '&play=1' };
    const manifest = await captureView(browser, origin + '/', { view, device, dir, made, recordGhosts: true });
    const { build, passes, K } = manifest;
    const checks = [false, true].map(off => {
      const pass = off ? passes.sharp : passes.display;
      const { counts, info } = pass;
      if (counts.sig !== cell.displaySig || counts.print !== cell.print || counts.chart !== cell.chart ||
          counts.pane !== cell.pane || build !== pass.build || build !== passes.reference.build) {
        throw new Error('Unexpected view or build in exposure comparison');
      }
      const { sync, reference, analysis, pageErrors } = analyzeCapture(dir, manifest,
        { sharpDisplay: off, ghostsOnly: true, ideals: [] });
      if (pageErrors.length) throw new Error(pageErrors[0]);
      const row = {
        ...counts, captured: info.length, windows: analysis.ghost?.windows.length ?? 0,
        jnd: analysis.ghost?.page ?? null, threshold: GHOST_COUNT_JND,
        aligned: sync.by === 'play' && reference.checked.draws && reference.checked.drawHz &&
          info.every((x, i) => x.motion?.draws === info[0].motion?.draws + i) &&
          sync.slots.every((s, i) => Math.abs(s - sync.clockSlot0 - i * K) < 0.25),
        shutterSet: info.every(x => off ? x.motion?.shutter === 0 : x.motion?.shutter > 0),
      };
      return { name: off ? 'unexposed' : 'exposed', ...row, problems: judgeExposure(row, off) };
    });
    return { build, checks };
  } finally { made.clear(); }
}
