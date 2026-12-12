// png.mjs: a picture written as a PNG, with node's zlib and nothing else. Pure: it returns the file's bytes.
// (To read one, the tools use decodePng of tools/perf/stepped-cost.mjs.)
import zlib from 'node:zlib';

const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4), sum = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  len.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, sum]);
}

/** The bytes of an 8-bit grey PNG of `w` by `h` pixels: `bytes` holds one byte a pixel, row by row. */
export function encodeGreyPng(bytes, w, h) {
  if (bytes.length !== w * h) throw new Error(`encodeGreyPng: ${bytes.length} bytes for ${w} x ${h} pixels`);
  const raw = Buffer.alloc((w + 1) * h);   // each row after a byte that names its filter: 0, none
  for (let y = 0; y < h; y++) raw.set(bytes.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;   // bits a sample
  head[9] = 0;   // colour type: grey
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
