import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkipLogger, summarizeSkipReports } from '../src/skip-log.js';
import { compactReportForStorage } from '../src/skip-log-format.js';
import { describeRingWrap, readRingWrap, ringWrapConflict, ringWrapJump } from '../src/ring-wrap.js';

const view = {sig:'∞*', print:'jets', chart:'ring', mode:'pattern'};
const conflict = {v:1, copies:8, period:15, colors:3, moved:3, steps:5, shift:3, probes:0, rows:0, jumps:0, hits:0};
const jump = {...conflict, probes:3, rows:88, jumps:19, hits:2};
const closed = {...jump, period:4, colors:4, moved:0, steps:1, shift:0};

test('ring reading rejects impossible counts, invalid permutations and partial samples', () => {
  for (const patch of [{v:2}, {period:0}, {period:4}, {moved:1}, {colors:2}, {shift:5}, {steps:3},
    {copies:0}, {period:25}, {hits:4}, {rows:14}, {rows:97}, {jumps:89}, {jumps:7}, {hits:NaN}, {rows:12.1}]) {
    const invalid = {...jump,...patch};
    assert.equal(readRingWrap(invalid), null);
    assert.equal(describeRingWrap(invalid), '');
    assert.equal(ringWrapJump(invalid), false);
    assert.equal(ringWrapConflict(invalid), false);
  }
  assert.deepEqual(readRingWrap({...jump, junk: 'ignored'}), jump);
  assert.match(describeRingWrap(conflict), /3\/5.*No pre-bloom samples/);
  assert.match(describeRingWrap({...conflict, probes:3}), /No usable ink/);
  assert.equal(ringWrapConflict(closed), false);
  assert.equal(ringWrapJump(closed), true);
  assert.equal(ringWrapJump({...jump,hits:1}), false);
});

test('short ring visits retain geometry independently of a local history warning, including tab changes', () => {
  for (const print of ['jets','fluid']) for (const reading of [conflict,jump,closed]) {
    let sample, pane = print === 'jets' ? 'pattern' : 'both';
    const sync = {frames:0, skips:0};
    const logger = createSkipLogger({
      storage:null, search:'?skiplog=off', attachLifecycle:false,
      getView: () => ({...view, print, mode:pane === 'surface' ? 'surface' : 'pattern'}),
      getSync: () => sync, getVisiblePanes: () => pane,
      ringWrap: {snapshot: () => sample, reset: () => {sample = null;} },
    });
    try {
      logger.onViewChange('init');
      sample = reading;
      sync.frames += 3;
      logger.noteFrameRendered('pattern');
      if (print === 'jets') logger.flush('periodic');
      else { pane = 'surface'; logger.onViewChange('tab'); }
      const [ep] = logger.list();
      assert.deepEqual(ep.diagnostics.ringWrap, reading);
      assert.equal(ep.anomalyCount,0);
      const saved = compactReportForStorage(compactReportForStorage(ep));
      assert.deepEqual(saved.ringWrap, reading);
      for (const r of [ep, saved]) {
        assert.equal(summarizeSkipReports([r]).byView.length, reading === conflict ? 0 : 1);
      }
      assert.equal(sample,null);
      sync.frames++;
      assert.equal(logger.flush('marker').diagnostics.ringWrap,undefined);
    } finally { logger.close(); }
  }
});

test('no wrap evidence for the strip, unrelated prints, invisible Pattern, missing draws or invalid counts', () => {
  for (const [pane,frames,patch,reading = jump] of [
    ['pattern',0,{}], ['both',2,{chart:'plane'}], ['pattern',2,{print:'clocks'}], ['pattern',2,{}, {...jump,hits:5}],
    ...['surface','mixed','covered','unknown'].map(p => [p,2,{}])
  ]) {
    const logger = createSkipLogger({
      storage:null, search:'?skiplog=off', attachLifecycle:false,
      getView: () => ({...view,...patch}), getSync: () => ({frames,skips:0}), getVisiblePanes: () => pane,
      ringWrap: {snapshot: () => reading, reset() {}},
    });
    try {
      assert.equal(logger.flush('periodic'), null);
      assert.equal(logger.flush('marker').diagnostics.ringWrap, undefined);
      const saved = compactReportForStorage({...view,...patch,frames,diagnostics:{visiblePanes:pane,ringWrap:reading}});
      assert.equal(saved.ringWrap,undefined);
      assert.equal(summarizeSkipReports([saved]).byView.length,0);
    } finally {logger.close();}
  }
});
