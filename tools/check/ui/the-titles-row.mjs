import { section, ok, waitFrames, open, state, rest } from '../harness.mjs';
import { gvPressZip } from '../helpers/gv-press.mjs';

// ---- the title's row. His note of Thu 3 Dec 2026 put the keys of that row at its right end; that evening the
// scissors and the "?" left it; and his notes of Fri 4 Dec 2026, 20:13, took the last two away: "I don't need the
// light dark ... it can go away", "toy does nothing, so you can remove that". What is left is the title. On a wide
// window the picture stands in the middle while the scissors are off, two thirds of the page wide; the title, the
// field under it and the line above it begin where the picture begins (his note of Sat 5 Dec 2026, with a picture of
// the title standing far to the left of the picture: "currently, the heading is offset, which is a little
// displeasing on the browser").
// (Sun 6 Dec 2026: at the row's far end stand the two faint arrows through the famous orbifolds, his note of 12:54:
// "a very faint user interface to go to next previous ... in a non-obtrusive fashion". The row is no taller.)
// (Sat 12 Dec 2026: on a wide window the picture is the window itself since his notes of Fri 11 Dec, 16:38 and 18:24,
// and the three stand on the card over its top right corner: there it is the card's own edge they begin at, all of
// them and the row of keys under them, and no heading is offset.)
section("the title's row", async () => {
  const titleRow = (pg) => pg.evaluate(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect();
    const row = r('.title-row'), h = r('.title-row h1'), win = r('#win'), field = r('.custom-field'), line = r('#fps-meter');
    const slot = document.getElementById('slot-main'), s = slot.getBoundingClientRect(), tabs = r('.win-bar .tabs');
    return {
      whole: getComputedStyle(slot).position === 'fixed', slot: [s.left, s.top, s.right, s.bottom], tabs: tabs.left, vh: window.innerHeight,
      order: [...document.querySelector('.title-row').children].filter((c) => c.getClientRects().length).map((c) => c.id || c.tagName.toLowerCase()).join(' '),
      keys: ['toy', 'theme'].filter((id) => document.getElementById(id)).join(' '),
      rowH: row.height, wide: document.documentElement.scrollWidth - window.innerWidth, inScreen: h.left >= 0 && h.right <= window.innerWidth,
      title: h.left, field: field.left, line: line.left, picture: win.left, vw: window.innerWidth, dec: window.orbiflow.state().dec,
    };
  });
  const off = (t) => Math.max(Math.abs(t.title - t.picture), Math.abs(t.field - t.picture), Math.abs(t.line - t.picture));
  const says = (t) => `(the title at ${Math.round(t.title)} px, the field at ${Math.round(t.field)}, the line at ${Math.round(t.line)}, the picture at ${Math.round(t.picture)}; the row ${Math.round(t.rowH)} px tall)`;
  const phone = { viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

  const { ctx: xc, page: P } = await open(phone, 'k=234567', true, true);
  await rest(P);
  const t = await titleRow(P);
  ok(t.order === 'h1' && t.keys === '' && t.rowH <= 37 && t.inScreen && t.wide <= 0, 'the title\'s row on his phone: the title on one line, and no more; no arrows (they went at his word of Fri 11 Dec 2026, 18:10), no word toy, no night mode, no scissors and no "?" in it', says(t));
  ok(off(t) < 1.5, 'and the title, the field and the line begin where the picture begins', says(t));
  await xc.close();

  for (const w of [412, 390, 360]) {
    const { ctx: nc, page: N } = await open({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=234567', true, true);
    const n = await titleRow(N);
    ok(n.order === 'h1' && n.rowH <= 37 && n.inScreen && n.wide <= 0 && off(n) < 1.5, `a phone ${w} px wide: one line still, beginning at the picture's left edge`, says(n));
    await nc.close();
  }

  {
    const { ctx: dc, page: D } = await open({ viewport: { width: 700, height: 800 } }, 'k=of', true, true);
    await rest(D);
    const d = await titleRow(D);
    ok(d.order === 'h1' && !d.dec && !d.whole && off(d) < 1.5 && d.wide <= 0, 'a window 700 px wide, the scissors off: the title, the field and the line stand over the picture, each beginning where it begins', says(d));
    await D.evaluate(() => window.orbiflow.setDecompose(true)); await rest(D); await waitFrames(D, 3);
    const e = await titleRow(D);
    ok(e.dec && off(e) < 1.5 && e.wide <= 0, '700 px, the scissors on: they begin where the main picture begins there too', says(e));
    await dc.close();
  }
  for (const w of [1280, 1600]) {
    const { ctx: dc, page: D } = await open({ viewport: { width: w, height: 800 } }, 'k=of', true, true);
    await rest(D);
    const apart = (x) => Math.max(x.title, x.field, x.line, x.tabs) - Math.min(x.title, x.field, x.line, x.tabs);
    const tells = (x) => `(the title at ${Math.round(x.title)} px, the field at ${Math.round(x.field)}, the line at ${Math.round(x.line)}, the tabs at ${Math.round(x.tabs)}; the picture from ${x.slot.slice(0, 2).map(Math.round)} to ${x.slot.slice(2).map(Math.round)} of ${x.vw} by ${x.vh})`;
    const d = await titleRow(D);
    ok(d.order === 'h1' && !d.dec && d.whole && apart(d) < 1.5 && Math.abs(d.slot[0]) + Math.abs(d.slot[1]) < 1 && d.slot[2] >= d.vw - 0.5 && d.slot[3] >= d.vh - 0.5 && d.wide <= 0, `a window ${w} px wide, the scissors off: the picture is the window, and on the card over it the title, the field, the line and the keys under them begin at one edge (a heading that is offset was "a little displeasing on the browser", his note of Sat 5 Dec 2026)`, tells(d));
    await D.evaluate(() => window.orbiflow.setDecompose(true)); await rest(D); await waitFrames(D, 3);
    const e = await titleRow(D);
    ok(e.dec && e.whole && apart(e) < 1.5 && Math.abs(e.title - d.title) < 1.5 && e.slot[2] <= e.title && e.slot[2] > e.title - 24 && e.wide <= 0, `${w} px, the scissors on (the other picture and the cuts are in the column at its side): they stand where they stood, and the picture ends where the column begins`, tells(e));
    await dc.close();
  }

  {
    const { ctx: zc, page: Z } = await open({ viewport: { width: 1280, height: 800 } }, 'k=o33&tab=surface', true, true);
    await rest(Z);
    await gvPressZip(Z); await Z.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }); await waitFrames(Z, 2);
    const z = await Z.evaluate(() => { const l = document.getElementById('fps-meter').getBoundingClientRect(); return { left: l.left, right: l.right, vw: window.innerWidth }; });
    ok(z.left >= 0 && z.right <= z.vw, 'with Zip it up open over the page the line stays inside the window', `(from ${Math.round(z.left)} to ${Math.round(z.right)} px of ${z.vw})`);
    await zc.close();
  }

  {
    const { ctx: tc, page: T } = await open(phone, 'k=234567&toy=1', true, true);
    await rest(T);
    const y = await titleRow(T);
    ok((await state(T)).toy && y.order === 'h1' && y.inScreen && y.wide <= 0, 'the toy, which an address still opens, has the same row', says(y));
    await tc.close();
    const { ctx: wc, page: W } = await open({ viewport: { width: 1280, height: 800 } }, 'k=234567&toy=1', true, true);
    await rest(W);
    const yw = await titleRow(W);
    ok((await state(W)).toy && yw.order === 'h1' && yw.inScreen && yw.wide <= 0 && yw.title >= 0 && yw.line >= 0, 'and on a wide window the toy\'s title and line are inside it', says(yw));
    await wc.close();
  }
}, 12);
