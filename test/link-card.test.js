// link-card.test.js — a pasted link to the page unfolds with a picture: the tags name a file that is published, at the
// size they say, and the picture stays small enough for the chats that refuse a large one (tools/link-card.mjs makes it).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url));
const SITE = 'https://yaroslavvb.github.io/orbiflow/';

/** Width and height from a JPEG's frame header. */
function sizeOf(jpeg) {
  assert.equal(jpeg.readUInt16BE(0), 0xffd8, 'a JPEG');
  for (let i = 2; i < jpeg.length;) {
    const mark = jpeg[i + 1];
    if (mark >= 0xc0 && mark <= 0xc3) return { width: jpeg.readUInt16BE(i + 7), height: jpeg.readUInt16BE(i + 5) };
    i += 2 + jpeg.readUInt16BE(i + 2);
  }
  throw new Error('no frame header');
}

test('the link preview: a published picture, at the size its tags say', () => {
  const head = String(read('src/page.template.html')).split('</head>')[0];
  const meta = (name) => (head.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`)) || [])[1];
  for (const name of ['og:title', 'og:description', 'og:image:alt']) assert.ok(meta(name), name);
  assert.equal(meta('og:url'), SITE);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  const image = meta('og:image');
  assert.ok(image.startsWith(SITE), 'the address is whole: a preview does not resolve a relative one');
  const jpeg = read(`docs/${image.slice(SITE.length)}`);
  assert.deepEqual(sizeOf(jpeg), { width: Number(meta('og:image:width')), height: Number(meta('og:image:height')) });
  assert.ok(jpeg.length < 300 * 1024, `${jpeg.length} bytes`);
});
