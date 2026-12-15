import path from 'node:path';
import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { here, section, errors, ok, waitFrames, openBare, state, rest } from '../harness.mjs';

// ---- Draw with the scissors on (Sun 13 Dec 2026) ----
// A surface with a cut that was made opens with the scissors on (page-address.js, decByDefault): fourteen of the
// catalogue's, read here from the catalogue by that rule. Until Sun 13 Dec Draw's bar was hidden there and its hand
// off: the print had been tried on surfaces that open without (LESSONS.md, 5). His words, Sat 12 Dec 2026, 19:51:
// "It should support both, iPad, the, phone, and the MacBook ... the drawing should just work." The lists: his nine
// screens on the first of those surfaces, with the hand each has and every tool the bar holds; and every one of the
// surfaces at the two layouts that differ most, the laptop's (the bar on the picture's corner) and a phone's (the bar
// a row of the window). Since Mon 14 Dec 2026 a tap on a thing of the tool in hand is the thing's, a mark under it or
// not (his note of 16:26 that day: a placed wheel chosen and dragged): on ∗2222's opening view a mark of the cut view
// is within a tap's reach of about a quarter of the picture, and of up to a sixth of a thing. So the tap on a mark is
// made off the things of the tool in hand, and a tap on a thing that lies on a mark is a check of its own.
section('Draw with the scissors on (his note of Sat 12 Dec 2026, 19:51: "the drawing should just work"; a surface with a cut of its own opens in the cut view): at each of his screens the bar is under the hand, it covers neither Cut nor a key of the page, a line by the device\'s hand is kept, and a tap on a mark chooses the mark and draws nothing', async () => {
  const err0 = errors.length;
  const MODEL = await import(path.join(here, '..', 'src', 'model.js')), { decByDefault } = await import(path.join(here, '..', 'src', 'page-address.js'));
  const FAM = (await import(path.join(here, '..', 'src', 'famous-data.js'))).FAMOUS;
  const sigs = FAM.entries.filter((e) => e.kind !== 'bad').map((e) => e.ascii).filter((sig) => { try { return decByDefault(MODEL.makeModel(MODEL.parseSignature(sig)), false); } catch { return false; } });
  const look = (pg) => pg.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const up = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const top = (e) => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), lab = h && h.closest('label'); return !!h && (h === e || e.contains(h) || (!!lab && lab.contains(e))); };
    const inWin = (a) => a.l >= -0.5 && a.t >= -0.5 && a.r <= innerWidth + 0.5 && a.b <= innerHeight + 0.5;
    const over = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    const name = (e) => e.id || e.getAttribute('aria-label') || e.textContent.trim() || String(e.className);
    const bar = document.getElementById('draw-bar'), d = window.orbiflow.draw(), s = window.orbiflow.state(), shown = up(bar), bb = box(bar);
    const keys = shown ? [...bar.querySelectorAll('button, input')].filter(up).map((e) => ({ name: name(e), ...box(e), hit: top(e), in: inWin(box(e)), button: e.tagName === 'BUTTON' })) : [];
    const own = [...document.querySelectorAll('.win button, .win input, .win select, .win [role="tab"]')].filter((e) => !bar.contains(e) && up(e)).map((e) => ({ name: name(e), ...box(e), hit: top(e), in: inWin(box(e)), under: shown && over(box(e), bb) }));
    const cut = document.getElementById('cut'), ui = d.ui || {};
    return { address: s.address, print: s.print, dec: !!s.dec, sel: (s.sel || []).join(), shown, bar: bb, keys, own, cut: cut && up(cut) ? { ...box(cut), hit: top(cut), in: inWin(box(cut)), under: shown && over(box(cut), bb) } : null, stage: box(document.getElementById('stage2')), c2: box(document.getElementById('c2')), docH: document.documentElement.scrollHeight, docW: document.documentElement.scrollWidth, winH: innerHeight, winW: innerWidth, uiOn: !!ui.on, tool: ui.tool, items: ui.items || 0, strokes: ui.strokes || 0, canRedo: !!ui.canRedo, picked: ui.picked == null ? null : String(ui.picked), on: !!d.on, drawn: d.drawn || 0 };
  });
  // (a place of the picture where a tap chooses a mark of the cut view, by the page's own hit test: one the hand
  // reaches the picture at, with the same mark for 6 px round it, the nearest to the picture's middle; and at how many
  // places of the picture there is a mark at all: a surface of crosscaps alone has none on its pattern)
  // (with `free`, a place off the things of the tool in hand, by Draw's own hit test, for 6 px round it too)
  const markAt = (pg, free = false) => pg.evaluate((free) => {
    const r = document.getElementById('c2').getBoundingClientRect(), hit = window.orbiflow.hit;
    const thing = (x, y) => window.orbiflow.drawDo('hit', [r.left + x, r.top + y]).length > 0;
    let best = null, seen = 0;
    for (let y = 24; y < r.height - 24; y += 6) for (let x = 24; x < r.width - 24; x += 6) {
      const key = hit(x, y);
      if (key) seen++;
      if (!key || hit(x - 6, y) !== key || hit(x + 6, y) !== key || hit(x, y - 6) !== key || hit(x, y + 6) !== key) continue;
      if (free && (thing(x, y) || thing(x - 6, y) || thing(x + 6, y) || thing(x, y - 6) || thing(x, y + 6))) continue;
      const e = document.elementFromPoint(r.left + x, r.top + y);
      if (!e || e.closest('button, input, select, label, #draw-bar, .hint')) continue;
      const off = Math.hypot(x - r.width / 2, y - r.height / 2);
      if (!best || off < best.off) best = { off, key, x: r.left + x, y: r.top + y };
    }
    return { seen, at: best };
  }, free);
  // (a place where a thing of the tool in hand lies on a mark of the cut view: the same mark and the same thing for
  // 6 px round it, the nearest to the picture's middle; or null)
  const onMark = (pg) => pg.evaluate(() => {
    const r = document.getElementById('c2').getBoundingClientRect(), hit = window.orbiflow.hit;
    const thing = (x, y) => { const ids = window.orbiflow.drawDo('hit', [r.left + x, r.top + y]); return ids.length ? String(ids[0]) : null; };
    let best = null;
    for (let y = 24; y < r.height - 24; y += 6) for (let x = 24; x < r.width - 24; x += 6) {
      const key = hit(x, y), id = key && thing(x, y);
      if (!id || hit(x - 6, y) !== key || hit(x + 6, y) !== key || hit(x, y - 6) !== key || hit(x, y + 6) !== key) continue;
      if (thing(x - 6, y) !== id || thing(x + 6, y) !== id || thing(x, y - 6) !== id || thing(x, y + 6) !== id) continue;
      const e = document.elementFromPoint(r.left + x, r.top + y);
      if (!e || e.closest('button, input, select, label, #draw-bar, .hint')) continue;
      const off = Math.hypot(x - r.width / 2, y - r.height / 2);
      if (!best || off < best.off) best = { off, key, id, x: r.left + x, y: r.top + y };
    }
    return best;
  });
  const named = (list) => { const m = new Map(), n = {}; for (const k of list) { n[k.name] = (n[k.name] || 0) + 1; m.set(`${k.name}#${n[k.name]}`, k); } return m; };
  const handOf = (ctx, P, device, bad) => {
    let cdp = null;
    const finger = async (type, pts) => { cdp = cdp || await ctx.newCDPSession(P); return cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x: Math.round(x), y: Math.round(y), id: 1 })) }); };
    const tap = async (x, y) => { if (device.touch) await P.touchscreen.tap(x, y); else await P.mouse.click(x, y); await waitFrames(P, 4); };
    const press = async (sel, what) => {
      const at = await P.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > 0 && h && (h === e || e.contains(h)) ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, sel);
      if (!at) { bad.push(`${what}: the key ${sel} is not under the hand`); return false; }
      await tap(at[0], at[1]);
      return true;
    };
    const line = async (g) => {
      const m = Math.min(g.c2.w, g.c2.h), cx = g.c2.l + g.c2.w / 2, cy = g.c2.t + g.c2.h / 2;
      const pts = Array.from({ length: 15 }, (_, i) => [cx - 0.14 * m + (0.26 * m * i) / 14, cy - 0.05 * m + 0.05 * m * Math.sin(i / 3)]);
      if (device.touch) {
        await finger('touchStart', [pts[0]]); await waitFrames(P, 2);
        for (const p of pts.slice(1)) { await finger('touchMove', [p]); await waitFrames(P, 1); }
        await finger('touchEnd', []); await waitFrames(P, 3);
      } else {
        await P.mouse.move(pts[0][0], pts[0][1]); await P.mouse.down(); await waitFrames(P, 2);
        for (const p of pts.slice(1)) { await P.mouse.move(p[0], p[1]); await waitFrames(P, 1); }
        await P.mouse.up(); await waitFrames(P, 3);
      }
    };
    return { tap, press, line };
  };
  const drawUp = async (P) => { await P.waitForFunction(() => { const s = window.orbiflow.state(), d = window.orbiflow.draw(); return s.print === 'draw' && d.on && d.drawn > 0 && !s.moving; }, null, { timeout: 20000 }).catch(() => null); await waitFrames(P, 4); };
  const first = '*2222';
  ok(sigs.includes(first) && sigs.length >= 10, 'the catalogue has surfaces that open with the scissors on, the flat ∗2222 among them', `(${sigs.length}: ${sigs.join(' ')})`);

  // ---- his nine screens, on the first of them ----
  const bad = [], covered = [], small = [], moved = [], lines = [], taps = [], overs = [], covers = [], toggles = [], said = [];
  let screens = 0, tapped = 0, over = 0;
  for (const device of pickDevices('all')) {
    const { ctx, page: P } = await openBare(contextOf(device), `k=${encodeURIComponent(first)}&print=clocks`);
    await rest(P);
    const faults = [], hand = handOf(ctx, P, device, faults);
    const under = await look(P);                       // under the Clocks, with the scissors on: where the page's keys stand
    await P.evaluate(() => window.orbiflow.setPrint('draw'));
    await drawUp(P);
    const g = await look(P);
    screens++;
    if (!(under.dec && g.dec && g.print === 'draw' && g.shown && g.uiOn)) faults.push(`the scissors are ${g.dec ? 'on' : 'off'} (${under.dec ? 'on' : 'off'} under the Clocks), the print is ${g.print}, the bar is ${g.shown ? 'shown' : 'not shown'} and Draw's hand ${g.uiOn ? 'on' : 'off'}`);
    for (const k of g.keys) {
      if (!k.in || !k.hit) faults.push(`"${k.name}" ${k.in ? '' : `outside the window (${Math.round(k.l)}, ${Math.round(k.t)} to ${Math.round(k.r)}, ${Math.round(k.b)} of ${g.winW} by ${g.winH})`}${k.hit ? '' : ' not under the hand'}`);
      if (k.button && device.touch && Math.min(k.w, k.h) < 33.5) small.push(`${device.id}: "${k.name}" ${Math.round(k.w)} by ${Math.round(k.h)} px`);
    }
    // (Cut, and every key of the page that was in the window and under the hand under the Clocks: still so, and clear of the bar)
    if (!(g.cut && g.cut.in && g.cut.hit && !g.cut.under)) covered.push(`${device.id}: Cut is ${g.cut ? `${g.cut.in ? '' : 'outside the window, '}${g.cut.hit ? '' : 'not under the hand, '}${g.cut.under ? 'under the bar' : ''}` : 'not shown'}`);
    const was = named(under.own), now = named(g.own);
    let both = 0;
    for (const [id, a] of was) {
      const b = now.get(id);
      if (!b || !(a.in && a.hit)) continue;
      both++;
      if (!(b.in && b.hit) || b.under) covered.push(`${device.id}: the page's key ${id} is ${b.under ? 'under the bar' : b.in ? 'covered' : 'outside the window'}`);
    }
    if (both < 6) covered.push(`${device.id}: only ${both} of the page's keys stand under both prints`);
    // (the page is no wider than its window and no taller than under the Clocks, or than the window; the picture is as
    // wide, and gives the bar no more than the bar's own height, never under 200 px)
    if (g.docW > g.winW || g.docH > Math.max(under.docH, g.winH) + 1) moved.push(`${device.id}: the page is ${g.docW} by ${g.docH} in a window of ${g.winW} by ${g.winH} (under the Clocks ${under.docW} by ${under.docH})`);
    if (Math.abs(g.stage.w - under.stage.w) > 0.6 || g.stage.h < under.stage.h - g.bar.h - 1 || g.stage.h < Math.min(under.stage.h, 200)) moved.push(`${device.id}: the picture is ${Math.round(g.stage.w)} by ${Math.round(g.stage.h)}; under the Clocks ${Math.round(under.stage.w)} by ${Math.round(under.stage.h)}; the bar is ${Math.round(g.bar.h)} tall`);
    said.push(`${device.id} ${Math.round(g.stage.w)}×${Math.round(g.stage.h)}${g.stage.h < under.stage.h - 0.6 ? ` (${Math.round(under.stage.h)} under the Clocks)` : ''}`);
    // A tap on a mark, with each tool of the bar, off the things of that tool: the mark is chosen, a second tap lets
    // it go, and nothing is drawn. And a tap on a thing of the tool in hand that lies on a mark: the thing is chosen,
    // a second tap lets it go, and the mark is not chosen.
    const tools = await P.evaluate(() => [...document.querySelectorAll('#draw-bar [data-tool]')].map((b) => b.dataset.tool));
    for (const tool of tools) {
      if (!(await hand.press(`#draw-bar [data-tool="${tool}"]`, tool))) continue;
      const { at } = await markAt(P, true);
      // (where the things of the tool in hand lie over every mark of the picture, as the opening wheel's copies do on a
      // phone's small picture, a tap on a mark is a tap on a thing, which the next check asks; no mark at all is a fault)
      if (!at) { if ((await markAt(P)).at) covers.push(`${device.id} with the ${tool}`); else taps.push(`${device.id} with the ${tool}: no mark of the cut view is under the hand on the picture`); continue; }
      const a = await look(P);
      await hand.tap(at.x, at.y);
      const b = await look(P);
      await hand.tap(at.x, at.y);
      const c = await look(P);
      tapped++;
      if (!(a.tool === tool && a.sel === '' && b.sel === at.key && c.sel === '' && b.items === a.items && c.items === a.items && b.strokes === a.strokes && c.strokes === a.strokes && c.canRedo === a.canRedo && c.dec)) {
        taps.push(`${device.id} with the ${tool} (${a.tool}), a tap at ${Math.round(at.x)}, ${Math.round(at.y)} on ${at.key}: chosen "${a.sel}", then "${b.sel}", then "${c.sel}"; things ${a.items}, ${b.items}, ${c.items}; lines ${a.strokes}, ${b.strokes}, ${c.strokes}`);
      }
      const on = ['wheel', 'cannon', 'pulse'].includes(tool) ? await onMark(P) : null;
      if (on) {
        const a2 = await look(P);
        await hand.tap(on.x, on.y);
        const b2 = await look(P);
        await hand.tap(on.x, on.y);
        const c2 = await look(P);
        over++;
        if (!(a2.picked === null && a2.sel === '' && b2.picked === on.id && b2.sel === '' && c2.picked === null && c2.sel === '' && b2.items === a2.items && c2.items === a2.items && b2.strokes === a2.strokes && c2.strokes === a2.strokes && c2.canRedo === a2.canRedo && c2.dec)) {
          overs.push(`${device.id} with the ${tool}, a tap at ${Math.round(on.x)}, ${Math.round(on.y)} on thing ${on.id} over ${on.key}: Draw's chosen ${a2.picked}, then ${b2.picked}, then ${c2.picked}; the cut view's "${a2.sel}", then "${b2.sel}", then "${c2.sel}"; things ${a2.items}, ${b2.items}, ${c2.items}; lines ${a2.strokes}, ${b2.strokes}, ${c2.strokes}`);
        }
      }
    }
    // A line by this device's hand, across the middle of the picture; Undo takes it back.
    await hand.press('#draw-bar [data-tool="pen"]', 'the pen');
    const g0 = await look(P);
    await hand.line(g0);
    const g1 = await look(P);
    await hand.press('#draw-bar [aria-label="Undo"]', 'Undo');
    const g2 = await look(P);
    await hand.press('#draw-bar [aria-label="Redo"]', 'Redo');
    const g3 = await look(P);
    if (!(g1.strokes === g0.strokes + 1 && g1.drawn > 1 && g2.strokes === g0.strokes && g3.strokes === g1.strokes && g3.dec && g1.sel === '')) lines.push(`${device.id} by ${device.touch ? 'a finger' : 'the mouse'}: ${g0.strokes} lines, then ${g1.strokes}, after Undo ${g2.strokes}, after Redo ${g3.strokes}; ${g1.drawn} copies drawn; chosen "${g1.sel}"`);
    // The scissors put down by the hand, with Draw up, and taken up again (on the pattern their key is there only
    // while they are on, so the page takes them up): the bar stays, under the hand, each time.
    if (await hand.press('#dec', 'the scissors')) {
      await waitFrames(P, 6);
      const o = await look(P);
      await P.evaluate(() => window.orbiflow.setDecompose(true));
      await waitFrames(P, 6);
      const n = await look(P);
      const well = (q) => q.print === 'draw' && q.shown && q.uiOn && q.keys.length >= 9 && q.keys.every((k) => k.in && k.hit) && q.docW <= q.winW;
      if (!(o.dec === false && well(o) && n.dec === true && well(n) && n.cut && n.cut.hit && !n.cut.under && n.strokes === g3.strokes)) {
        toggles.push(`${device.id}: with the scissors down they are ${o.dec ? 'on' : 'off'}, the bar ${o.shown ? 'shown' : 'not shown'}, ${o.keys.filter((k) => !k.in || !k.hit).length} of its ${o.keys.length} keys out of reach; taken up again ${n.dec ? 'on' : 'off'}, the bar ${n.shown ? 'shown' : 'not shown'}, ${n.keys.filter((k) => !k.in || !k.hit).length} of ${n.keys.length} out of reach, Cut ${n.cut ? (n.cut.under ? 'under the bar' : n.cut.hit ? 'clear' : 'covered') : 'not shown'}; ${n.strokes} lines (${g3.strokes})`);
      }
    }
    for (const h of faults) bad.push(`${device.id}: ${h}`);
    await ctx.close();
  }
  ok(bad.length === 0 && screens >= 9, `on ${first}, which opens with the scissors on, Draw's bar is shown and its hand is on, with every key of the bar inside the window and under the hand: on the laptop, the iPad and both phones, in their own windows and in Spacesheep's frame`,
    bad.length ? bad.slice(0, 6).join('; ') : `(${screens} screens)`);
  ok(small.length === 0, 'and on a screen that is touched no key of the bar is under 34 px either way', small.slice(0, 6).join('; '));
  ok(covered.length === 0, 'the bar covers nothing of the cut view: Cut, and every key of the page that is in the window and under the hand under the Clocks, is so under Draw, clear of the bar', covered.slice(0, 6).join('; '));
  ok(moved.length === 0, 'the page is no wider than its window and no taller than under the Clocks; the picture is as wide, gives the bar no more than the bar\'s height, and is never under 200 px tall',
    moved.length ? moved.slice(0, 6).join('; ') : `(the picture under Draw: ${said.join('; ')})`);
  ok(taps.length === 0 && tapped >= 45, 'a tap on a mark of the cut view, off the things of the tool in hand, chooses the mark with whichever tool is up, a second tap lets it go, and neither draws, stands or rubs out anything',
    taps.length ? taps.slice(0, 6).join('; ') : `(${tapped} tools tapped at ${screens} screens${covers.length ? `; the things of the tool lie over every mark at ${covers.join(', ')}` : ''})`);
  ok(overs.length === 0 && over >= 6, 'a tap on a thing of the tool in hand that lies on a mark of the cut view is the thing\'s: it chooses the thing, a second tap lets it go, and neither chooses the mark nor draws, stands or rubs out anything',
    overs.length ? overs.slice(0, 6).join('; ') : `(${over} taps on a thing over a mark, at ${screens} screens)`);
  ok(lines.length === 0, 'a line drawn across the picture by the device\'s own hand is one line more, in every copy, and chooses nothing; Undo takes it back and Redo brings it again', lines.slice(0, 6).join('; '));
  ok(toggles.length === 0, 'the scissors put down by the hand, and taken up again, leave the bar under the hand each time, with the drawing as it was, and Cut clear of the bar', toggles.slice(0, 6).join('; '));

  // ---- every surface that opens so, at the laptop and at a phone ----
  {
    const out = [];
    let ran = 0, least = Infinity, leastAt = '', marked = 0;
    for (const device of pickDevices('laptop,pixel-10')) {
      const { ctx, page: P } = await openBare(contextOf(device), `k=${encodeURIComponent(first)}&print=clocks`);
      await rest(P);
      const faults = [], hand = handOf(ctx, P, device, faults);
      for (const sig of sigs) {
        const was = (await state(P)).address;
        await P.evaluate((sig) => { location.hash = `k=${encodeURIComponent(sig)}&print=draw`; }, sig);
        await P.waitForFunction((was) => window.orbiflow.state().address !== was, was, { timeout: 15000 }).catch(() => null);
        await drawUp(P);
        const g = await look(P);
        ran++;
        const why = [];
        if (!(g.dec && g.print === 'draw' && g.shown && g.uiOn)) why.push(`the scissors ${g.dec ? 'on' : 'off'}, the print ${g.print}, the bar ${g.shown ? 'shown' : 'not shown'}, Draw's hand ${g.uiOn ? 'on' : 'off'}`);
        const out2 = g.keys.filter((k) => !k.in || !k.hit);
        if (out2.length || g.keys.length < 9) why.push(`${out2.length} of the bar's ${g.keys.length} keys out of reach (${out2.slice(0, 3).map((k) => k.name).join(', ')})`);
        if (!(g.cut && g.cut.in && g.cut.hit && !g.cut.under)) why.push(`Cut ${g.cut ? (g.cut.under ? 'under the bar' : g.cut.hit ? 'outside the window' : 'covered') : 'not shown'}`);
        const hid = g.own.filter((k) => k.under);
        if (hid.length) why.push(`the bar lies over ${hid.slice(0, 3).map((k) => k.name).join(', ')}`);
        if (g.docW > g.winW) why.push(`the page is ${g.docW} wide in a window of ${g.winW}`);
        if (g.stage.h < least) { least = g.stage.h; leastAt = `${sig} at ${device.id}`; }
        await hand.press('#draw-bar [data-tool="pen"]', 'the pen');
        const { seen, at } = await markAt(P);
        if (seen && !at) why.push('none of its marks is under the hand');
        if (at) {
          marked++;
          await hand.tap(at.x, at.y);
          const b = await look(P);
          await hand.tap(at.x, at.y);
          const c = await look(P);
          if (!(b.sel === at.key && c.sel === '' && b.items === g.items && c.items === g.items)) why.push(`a tap on ${at.key}: chosen "${b.sel}", then "${c.sel}"; things ${g.items}, ${b.items}, ${c.items}`);
        }
        const c = await look(P);
        await hand.line(c);
        const d = await look(P);
        if (!(d.strokes === c.strokes + 1 && d.dec && d.sel === '')) why.push(`a line by the hand: ${c.strokes} lines, then ${d.strokes}; chosen "${d.sel}"`);
        for (const h of faults.splice(0)) why.push(h);
        if (why.length) out.push(`${sig} at ${device.id}: ${why.join(', ')}`);
      }
      await ctx.close();
    }
    ok(out.length === 0 && ran >= 2 * sigs.length && marked >= 1.5 * sigs.length, `and so on every surface that opens with the scissors on (${sigs.join(' ')}), at the laptop and at a phone: the bar under the hand, Cut clear of it, a tap on a mark chooses the mark where the pattern has marks, and a line by the hand is one more`,
      out.length ? out.slice(0, 6).join('; ') : `(${ran} views, ${marked} with a mark on the pattern)`);
    ok(least >= 180, 'the picture is at least 180 px tall on each of them, on the phone too, where the bar is a row of the window', `(the least: ${Math.round(least)} px, ${leastAt})`);
  }
  ok(errors.length === err0, 'and nothing is logged', errors.slice(err0, err0 + 3).join(' | '));
}, 26);
