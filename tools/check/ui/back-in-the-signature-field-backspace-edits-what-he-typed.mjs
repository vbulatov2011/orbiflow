import { section, ok, waitFrames, openBare, state, rest } from '../harness.mjs';

// His note of Sat 12 Dec 2026, 17:28 (n-1212-172844): "In the edit box, I can type 22222 and click away. But then when
// I click back and press backspace, it deletes the whole thing. Instead, it should, let me edit the thing I've
// entered." The class (principle 0): every way into the field that offers its text (a tap with the pad, a tap with a
// keyboard plugged in, a click on a desk, the Tab key on a desk) times every key that deletes (the pad's Delete,
// Backspace, the forward Delete). His own selection still goes whole, and a sign typed still takes the offer's place.
section('his note of Sat 12 Dec 2026, 17:28: back in the signature field, Backspace edits what he typed, one sign from its end, and never erases it whole', async () => {
  const field = (pg) => pg.evaluate(() => { const f = document.getElementById('custom-in'); return { value: f.value, sel: [f.selectionStart, f.selectionEnd], focus: document.activeElement === f, armed: f.dataset.armed === '1' }; });
  const leave = async (pg) => { await pg.evaluate(() => document.getElementById('custom-in').blur()); await waitFrames(pg, 2); await rest(pg); };
  const typeIn = async (pg, text, how) => {
    if (how === 'pad') { await pg.tap('#custom-in'); await waitFrames(pg, 3); await pg.evaluate(() => { const f = document.getElementById('custom-in'); f.setSelectionRange(0, f.value.length); }); for (const c of text) { await pg.tap(`#sig-pad [data-pad="${c}"]`); await waitFrames(pg, 2); } await pg.tap('#sig-pad [data-pad="done"]'); await waitFrames(pg, 2); await rest(pg); return; }
    await pg.click('#custom-in'); await waitFrames(pg, 3); await pg.keyboard.type(text);
    await rest(pg); await leave(pg);
  };

  // Touch: the pad's Delete, and Backspace of a keyboard plugged into the tablet. (The Pencil taps the pad as a finger does.)
  for (const [name, dev] of [['a phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['a tablet upright', { viewport: { width: 820, height: 1180 }, hasTouch: true }]]) {
    const { page: P } = await openBare(dev, 'k=3333');
    await rest(P);
    await typeIn(P, '22222', 'pad');
    ok((await state(P)).sig === '22222', `${name}: 22222 typed on the pad is up`);
    await P.tap('#custom-in'); await waitFrames(P, 3);
    const a0 = await field(P);
    await P.tap('#sig-pad [data-pad="back"]'); await waitFrames(P, 2); await rest(P);
    const a1 = await field(P), s1 = await state(P);
    ok(a0.armed && a1.value === '2222' && a1.sel.join() === '4,4' && !a1.armed && s1.sig === '2222', `${name}: tapped back into the field, the pad's Delete takes one sign from the end, 2222, and the page shows it`, `("${a0.value}" to "${a1.value}", caret ${a1.sel.join()}, the page ${s1.sig})`);
    await P.tap('#sig-pad [data-pad="3"]'); await waitFrames(P, 2); await rest(P);
    const a2 = await field(P);
    ok(a2.value === '22223', `${name}: and the next sign is added to what stands, 22223`, `("${a2.value}")`);
    await P.tap('#sig-pad [data-pad="done"]'); await waitFrames(P, 2); await rest(P);
    // a keyboard plugged in: the field is entered by Tab (no pad), the text armed
    await P.focus('#custom-in'); await waitFrames(P, 2);
    const b0 = await field(P);
    await P.keyboard.press('Backspace'); await waitFrames(P, 2); await rest(P);
    const b1 = await field(P);
    await P.keyboard.press('Delete'); await waitFrames(P, 2);
    const b2 = await field(P);
    await P.keyboard.type('5'); await rest(P);
    const b3 = await field(P);
    ok(b0.armed && b1.value === b0.value.slice(0, -1) && !b1.armed && b2.value === b1.value && b3.value === b1.value + '5', `${name}, a keyboard plugged in: Backspace takes one sign from the end, then the forward Delete at the end takes nothing, and a 5 is added after`, `("${b0.value}" to "${b1.value}", "${b2.value}", "${b3.value}")`);
    await leave(P);
    // a sign first still takes the armed text's place (his note of Sun 6 Dec, 16:48: the offer stays)
    await P.tap('#custom-in'); await waitFrames(P, 3);
    await P.tap('#sig-pad [data-pad="7"]'); await waitFrames(P, 2);
    ok((await field(P)).value === '7', `${name}: a sign pressed first still takes the whole text's place`);
    await P.context().close();
  }

  // A desk: a click and the Tab key offer the whole text by a selection; Backspace on that offer edits from the end.
  {
    const { page: D } = await openBare({ viewport: { width: 1280, height: 800 } }, 'k=3333');
    await rest(D);
    await typeIn(D, '22222', 'keys');
    ok((await state(D)).sig === '22222', 'a desk: 22222 typed is up');
    await D.click('#custom-in'); await waitFrames(D, 3);
    const c0 = await field(D);
    await D.keyboard.press('Backspace'); await waitFrames(D, 2); await rest(D);
    const c1 = await field(D), s1 = await state(D);
    ok(c0.sel.join() === '0,5' && c1.value === '2222' && c1.sel.join() === '4,4' && s1.sig === '2222', 'a desk, clicked back into the field (his case): the click offers the whole text, and Backspace takes one sign from its end, 2222, on the page too', `(selection ${c0.sel.join('–')}, then "${c1.value}", caret ${c1.sel.join()}, the page ${s1.sig})`);
    await D.keyboard.press('Backspace'); await D.keyboard.type('3'); await rest(D);
    const c2 = await field(D);
    ok(c2.value === '2223', 'and he goes on editing it: Backspace once more, then 3, makes 2223', `("${c2.value}")`);
    await leave(D);
    // the Tab key
    await D.focus('#custom-in'); await waitFrames(D, 2);
    const t0 = await field(D);
    await D.keyboard.press('Backspace'); await waitFrames(D, 2);
    const t1 = await field(D);
    ok(t0.sel.join() === `0,${t0.value.length}` && t1.value === t0.value.slice(0, -1), 'a desk, the field entered by the Tab key: Backspace on the offered text takes one sign from its end', `("${t0.value}" to "${t1.value}")`);
    await leave(D);
    // the forward Delete on the offer is as it was (his words name Backspace; a helper's fill presses it to empty the field)
    await D.click('#custom-in'); await waitFrames(D, 3);
    const f0 = await field(D);
    await D.keyboard.press('Delete'); await waitFrames(D, 2);
    const f1 = await field(D);
    ok(f0.sel.join() === `0,${f0.value.length}` && f1.value === '', 'a desk: the forward Delete on the offered text takes it whole, as it did (his words name Backspace)', `("${f0.value}" to "${f1.value}")`);
    await leave(D);
    await D.click('#custom-in'); await waitFrames(D, 3);
    await D.keyboard.type('237'); await rest(D);
    const g1 = await field(D);
    ok(g1.value === '237', 'a desk: what is typed first still takes the offered text\'s place, 237', `("${g1.value}")`);
    // his own selection (a double click on the word) is his: Backspace takes it whole
    await D.dblclick('#custom-in'); await waitFrames(D, 2);
    const h0 = await field(D);
    await D.keyboard.press('Backspace'); await waitFrames(D, 2);
    const h1 = await field(D);
    ok(h0.sel.join() === '0,3' && h1.value === '', 'a desk: a selection of his own (a double click on the signature) goes whole under Backspace, as anywhere', `(selection ${h0.sel.join('–')}, then "${h1.value}")`);
    await D.keyboard.type('2345'); await rest(D); await leave(D);
    await D.click('#custom-in'); await waitFrames(D, 3);
    const box = await D.evaluate(() => { const r = document.getElementById('custom-in').getBoundingClientRect(); return { x: r.left, y: r.top, h: r.height }; });
    await D.mouse.click(box.x + 6, box.y + box.h / 2); await waitFrames(D, 2);
    const k0 = await field(D);
    await D.keyboard.press('Delete'); await waitFrames(D, 2);
    const k1 = await field(D);
    ok(k0.sel[0] === k0.sel[1] && k0.sel[0] <= 1 && k1.value === (k0.sel[0] === 0 ? '345' : '245'), 'a desk: a second click puts his caret where he clicked, and the keys edit there', `(caret ${k0.sel.join()}, then "${k1.value}")`);
    await D.context().close();
  }
}, 4);
