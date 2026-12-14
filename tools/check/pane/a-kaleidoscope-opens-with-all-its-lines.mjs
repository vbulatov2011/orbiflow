import { section, ok, open, rest } from '../harness.mjs';

// ---- a kaleidoscope opens with all its lines (his note of Fri 4 Dec 2026, of *732: "there are some uncomfortably
// bright white lines on the corners, on the sides of the disc ... And the rest is gray. But when I move once,
// everything becomes white. So there's a bug in the original placement coloring of those geodesics, which goes away
// once, once I start scrolling"). The renderer's buffer of lines lost what was in it whenever it grew (chain-gl.js,
// ensureLineCap), so the frame in which it grew drew only the last lines put in, those by the rim; where that frame
// was the last one of the opening, the picture stood so until it was moved. Read from the screen, as he saw it: the
// page's own picture (fn.shot) draws the pattern anew, and so shows nothing of this.
section('his note of Fri 4 Dec 2026: a kaleidoscope opens with all its lines', async () => {
  const { ctx, page: K } = await open({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' }, 'k=*732', true, true);
  await rest(K);
  await K.waitForTimeout(900);
  // (the mirrors' lines are a gray on the night ground, lighter than it: pixels with no colour in them, and light.
  // They were near white, and this looked for more than 110 of 255, until his note of Sat 5 Dec 2026, 12:12: "The
  // white lines ... they're a little too bright ... should be more subdued gray type"; marks.js, MIRROR_INK)
  const lineInk = async () => {
    const b64 = (await K.locator('#stage2').screenshot()).toString('base64');
    return K.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data, w = cv.width, h = cv.height, cx = w / 2, cy = h / 2, R = 0.3 * Math.min(w, h);
      let mid = 0, all = 0;
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = 4 * (y * w + x), mn = Math.min(d[i], d[i + 1], d[i + 2]), mx = Math.max(d[i], d[i + 1], d[i + 2]); if (mx - mn < 22 && mn > 78) { all++; if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < R * R) mid++; } }
      return { mid, all };
    }, b64);
  };
  const opened = await lineInk(), marks = await K.evaluate(() => window.orbiflow.marksShown());
  const box = await K.locator('#c2').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await K.mouse.move(cx, cy); await K.mouse.down();
  for (let i = 1; i <= 6; i++) { await K.mouse.move(cx + 2 * i, cy + i); await K.waitForTimeout(16); }
  await K.waitForTimeout(200); await K.mouse.up();
  await rest(K);
  await K.waitForTimeout(900);
  const moved = await lineInk();
  ok(marks.segs > 5000 && opened.mid > 2000 && opened.mid > 0.85 * moved.mid && opened.mid < 1.15 * moved.mid && opened.all > 0.85 * moved.all, '∗732 opens with its mirrors\' lines drawn all over the disc, as many in its middle as after the first move: none are missing until the picture is touched', `(${marks.segs} stretches of mirror; light pixels in the middle of the disc: ${opened.mid} as it opens, ${moved.mid} after a move; in the whole picture ${opened.all} and ${moved.all})`);
  await ctx.close();
}, 8);
