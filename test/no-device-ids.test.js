// No identifier of a device, and no address of his private network, in this public repository (AGENTS.md, "No private
// value in the repository"), by shape. tools/jerk-daily/test/no-private.test.mjs looks for the real values, and can do
// it only on the machine that holds the private file; this looks for what such a value looks like, on every machine.
// Two bench tools held the UDIDs of his two iPads until Sat 12 Dec 2026: they read the device list now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, lstatSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// An Apple chip's UDID is 0000, the chip's number (8027, 8103, 8132 …), a dash and 16 hexadecimal digits; the made-up ids
// of the tests keep the shape the tools read and no chip's number. Tailscale names a network tail + hexadecimal digits,
// or two words, and gives out addresses whose first two numbers are 100 and 64 to 127.
const SHAPES = {
  'the UDID of an Apple device': /\b0000[89][0-9A-F]{3}-[0-9A-F]{16}\b/gi,
  'a name on a tailnet': /\b[a-z0-9-]+\.(?:tail[0-9a-f]{4,}|[a-z]{3,}-[a-z]{3,})\.ts\.net\b/gi,
  'an address on a tailnet': /\b100\.(?:6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]{1,3}\.[0-9]{1,3}\b/g,
};

const found = (text) => {
  const out = [];
  text.split('\n').forEach((line, i) => {
    for (const [what, re] of Object.entries(SHAPES)) if (line.match(re)) out.push(`:${i + 1} ${what}`);
  });
  return out;
};

test('the shapes are found, and the made-up ones of the tests are not', () => {
  const chip = ['0000', '8103', '-', '0'.repeat(15), 'E'].join('');          // (put together here, so this file holds none)
  assert.deepEqual(found(`a\nconst id = '${chip}';`), [':2 the UDID of an Apple device']);
  assert.deepEqual(found(`http://box.${'tail' + '0a1b2c'}.ts.net:8000`), [':1 a name on a tailnet']);
  assert.deepEqual(found(`http://box.${'some' + '-' + 'words'}.ts.net`), [':1 a name on a tailnet']);
  assert.deepEqual(found(`http://${['100', '101', '2', '3'].join('.')}/`), [':1 an address on a tailnet']);
  assert.deepEqual(found("0000AAAA-00000000000000A1 00000000-0000000000000000 mini.tail123.ts.net *.ts.net 100.0.0.1"), []);
});

test('no file of the repository holds one', (t) => {
  const r = spawnSync('git', ['-C', ROOT, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) { t.skip('not a git checkout'); return; }
  const files = r.stdout.split('\0').filter(Boolean);
  assert.ok(files.length > 300, `${files.length} files`);
  const hits = [];
  let read = 0;
  for (const f of files) {
    let st;
    try { st = lstatSync(join(ROOT, f)); } catch { continue; }            // (gone from the tree, not yet from the index)
    if (!st.isFile()) continue;
    const buf = readFileSync(join(ROOT, f));
    if (buf.subarray(0, 8192).includes(0)) continue;                       // (a picture, a film)
    read++;
    for (const h of found(buf.toString('utf8'))) hits.push(f + h);         // (the place, never the value)
  }
  assert.ok(read > 250, `${read} text files read`);
  assert.deepEqual(hits, []);
});
