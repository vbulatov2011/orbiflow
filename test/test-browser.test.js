// The checks drive Chrome for Testing where it is installed, never his Google Chrome (tools/lib/playwright.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { testBrowserBin } from '../tools/lib/playwright.mjs';

test('the newest Chrome for Testing in the cache is the checks\' browser, and none is undefined', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'orbi-browser-'));
  try {
    assert.equal(testBrowserBin(home), undefined);
    const bin = (build) => path.join(home, 'Library', 'Caches', 'chrome-for-testing', build, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
    for (const build of ['99.0.1.2', '158.0.8127.107']) { fs.mkdirSync(path.dirname(bin(build)), { recursive: true }); fs.writeFileSync(bin(build), ''); }
    fs.mkdirSync(path.join(home, 'Library', 'Caches', 'chrome-for-testing', '159.0.1.1'));   // (a download that did not finish)
    assert.equal(testBrowserBin(home), bin('158.0.8127.107'));
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});
