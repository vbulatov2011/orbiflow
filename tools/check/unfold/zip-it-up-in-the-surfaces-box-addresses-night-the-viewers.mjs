import { section, errors, ok, waitFrames, open, mainTab, rest, pick, layOf } from '../harness.mjs';
import { gvInBox } from '../helpers/gv-in-box.mjs';
import { gvLay } from '../helpers/gv-lay.mjs';
import { gvPressZip } from '../helpers/gv-press.mjs';
import { GV_PHONE } from '../helpers/gv-phone.mjs';
import { gvStrip } from '../helpers/gv-strip.mjs';

section('Zip it up in the Surface\'s box: addresses, night, the viewer\'s band, and 20 surfaces', async () => {
  const phone = GV_PHONE, err0 = errors.length;
  let { ctx: xc, page: P } = await open({ ...phone, colorScheme: 'dark' }, 'k=333*&tab=surface&zip=4', true, true);
  const zs = () => P.evaluate(() => window.orbiflow.zip.state());
  const landed = async () => { await P.waitForFunction(() => !window.orbiflow.zip.state().busy, null, { timeout: 30000 }); await waitFrames(P, 2); };
  const labs = () => P.evaluate(() => { const c = document.getElementById('zipc').getBoundingClientRect(); return [...document.getElementById('zip-labels').children].filter((x) => x.textContent && getComputedStyle(x).display !== 'none').map((x) => { const r = x.getBoundingClientRect(); return { t: x.textContent, x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top }; }); });
  const box = () => P.evaluate(() => { const r = document.getElementById('zipc').getBoundingClientRect(); return [r.width, r.height]; });
  await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }); await waitFrames(P, 2);
  let z = await zs();
  ok(z.open && z.pos === 4 && z.steps === 6 && z.pre === 2 && z.word === 'P P- Q Q- R R- h m! h-' && z.looks.join() === 'ball', 'a page opened on an address that names a step opens the view there (333∗: its pieces together, and two zips on)', `(${z.word})`);
  await P.tap('#zip-next'); await landed(); await P.tap('#zip-next'); await landed();
  z = await zs();
  ok(z.done && z.counts[0].o === 0 && z.counts[0].star === 1 && /its rim is the mirror\./.test(z.cap), 'zipped up it is a disc: the seam leaves a hole whose rim is the mirror', `(${z.cap.slice(0, 80)}…)`);
  let g = await P.evaluate(() => {
    // (a colour as the browser gives it: rgb(...) in 0 .. 255, or color(srgb ...) in 0 .. 1; its fourth number is how solid it is)
    const read = (b) => { const n = (String(b).match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number), k = /^color\(/.test(b) ? 255 : 1; return { rgb: n.slice(0, 3).map((v) => Math.round(v * k)), a: n.length > 3 ? n[3] : 1 }; };
    const c = document.getElementById('zipc');
    let e = c, ground = null;
    while (e && !ground) { const b = read(getComputedStyle(e).backgroundColor); if (b.rgb.length === 3 && b.a > 0.5) ground = b.rgb; e = e.parentElement; }
    return { ground: ground || [255, 255, 255], own: read(getComputedStyle(document.getElementById('zipview')).backgroundColor).a, ink: read(getComputedStyle(document.getElementById('zip-kind')).color).rgb, w: c.width };
  });
  ok(g.ground.every((v) => v < 80) && g.own === 0 && g.ink.every((v) => v > 150) && g.w > 100, 'by night the view is dark too: it has no ground of its own (the Surface\'s box shows through), and the keys of the strip are the page\'s night keys', `(the ground behind the patch ${g.ground.join(' ')}; a key's ink ${g.ink.join(' ')})`);
  await P.evaluate(() => { location.hash = 'k=333*&tab=surface&zip=1'; }); await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.pos === 1 && z.drawn && !z.busy; }); await waitFrames(P, 2);
  z = await zs(); let lb = await labs(); let wh = await box(); let lay = layOf(z.shapes, wh);
  ok(z.open && z.pos === 1 && z.phase === 'pieces' && z.pieces === 5 && z.apart === 1 && z.pieceWords.join(' | ') === 'P P- c1 | Q Q- c2 | R R- c3 | h m! h- c4 | c1- c2- c3- c4-' && lb.map((l) => l.t).join(' ') === '3 3 3 ∗' && lay.inside && /^The wedges are zipped to the middle\./.test(z.cap), 'and an address may name a step of the putting together: 333∗ with its three wedges on the middle and the mirror\'s band still apart', `(${z.pieceWords.join(' | ')})`);
  await xc.close();
  ({ ctx: xc, page: P } = await open(phone, 'k=oo&tab=surface&zip=0', true, true));
  await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }); await waitFrames(P, 2);
  z = await zs(); lb = await labs(); wh = await box(); lay = layOf(z.shapes, wh);
  ok(z.open && z.phase === 'pieces' && z.pieces === 2 && z.pre === 1 && z.steps === 5 && z.shapes.map((q) => q.length).join() === '5,5' && lay.overlaps === 0 && lay.inside && lb.map((l) => l.t).join(' ') === 'o₁ o₂' && /^Two pieces: two five-sided pieces for the handles\. First the two are zipped together, gray edge to gray edge\.$/.test(z.cap), 'two pieces alone have no middle (oo): two five-sided pieces, side by side', `(${z.pieceWords.join(' | ')})`);
  await P.tap('#zip-next'); await landed(); z = await zs();
  ok(z.pos === 1 && z.phase === 'patch' && z.looks.join() === 'poly' && z.picks === 8 && /^The two pieces are zipped together: one seam, and it is gone\. Now it is one patch, a polygon with eight edges/.test(z.cap), 'one press zips the two together, and it is the one patch of oo', `(${z.word})`);
  await xc.close();
  for (const tall of [900, 700]) {
    ({ ctx: xc, page: P } = await open({ ...phone, viewport: { width: 448, height: tall } }, 'k=o33&tab=surface&gk=zip', true, true));
    await rest(P);
    await P.evaluate(() => { const d = document.createElement('div'); d.setAttribute('data-ss-chrome', '1'); d.setAttribute('data-ss-colophon', ''); d.style.cssText = 'position:sticky;bottom:0;z-index:2147483000;pointer-events:none;height:50px;line-height:50px;text-align:center;font-size:13px'; d.textContent = 'Made by asking an agent'; document.body.appendChild(d); });
    await P.tap('#unf-open'); await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }); await waitFrames(P, 2);
    z = await zs();
    g = await P.evaluate(() => { const r = (el) => el.getBoundingClientRect(), band = r(document.querySelector('[data-ss-colophon]')), ids = ['zip-next', 'zip-kind', 'unf-open']; return { band: [band.top, band.bottom].map(Math.round), low: Math.round(Math.max(...ids.map((id) => r(document.getElementById(id)).bottom))), stage: Math.round(r(document.getElementById('zip-stage')).height), ih: innerHeight, foot: getComputedStyle(document.documentElement).getPropertyValue('--host-foot').trim() }; });
    ok(z.open && z.drawn && g.band[0] < g.ih && g.low <= g.band[0] + 1 && g.stage > 200, `the strip is clear of the band Spacesheep's viewer lays over the foot of a framed page: the view is in the Surface's box, above it (a screen ${tall} px tall)`, `(the row ends at ${g.low}, the band begins at ${g.band[0]}; the picture is ${g.stage} px tall; --host-foot ${g.foot})`);
    await xc.close();
  }
  ({ ctx: xc, page: P } = await open({ viewport: { width: 1280, height: 800 } }, 'k=3333', true, true));
  // (the twenty surfaces that were the page's row of presets until Fri 4 Dec 2026; each is typed into the field now)
  const row = '3333 2222 2223 2345 22222 33333 222222 234567 23∞ ∞∞∞∞ o33 oo o2222 333* o* 33*23 22*∞ 22f of 222f'.split(' ');
  const bad = [], badLay = [], kinds = new Set();
  let many = 0;
  for (const sig of row) {
    await pick(P, sig);
    await P.waitForFunction((sig) => window.orbiflow.state().sig === sig && !window.orbiflow.state().moving, sig);
    const r = await P.evaluate(() => { window.orbiflow.zip.open(0); const a = window.orbiflow.zip.state(); const c = document.getElementById('zipc').getBoundingClientRect(); window.orbiflow.zip.to(a.steps); const b = window.orbiflow.zip.state(); window.orbiflow.zip.close(); return { steps: a.steps, done: b.done, tooBig: b.tooBig, pos: b.pos, pre: a.pre, pieces: a.pieces, shapes: a.shapes, names: a.names, cap: a.cap, wh: [c.width, c.height] }; });
    if (!r.done || r.tooBig || r.pos !== r.steps || !r.steps) bad.push(sig + ' ' + JSON.stringify({ steps: r.steps, done: r.done, tooBig: r.tooBig, pos: r.pos }));
    if (r.pieces) { const l = layOf(r.shapes, r.wh); many++; if (r.shapes.length !== r.pieces || l.overlaps || !l.inside || l.gap < 8 || r.pre < 1 || !/^\w+ pieces: /.test(r.cap)) badLay.push(`${sig}: ${r.pieces} pieces, ${l.overlaps} overlap, ${l.inside ? 'in' : 'out of'} the picture, the nearest two ${l.gap.toFixed(0)} px apart`); kinds.add(r.pre); }
    else if (r.pre !== 0 || !/^One patch: /.test(r.cap)) badLay.push(`${sig}: no pieces, but ${r.pre} steps before the patch`);
  }
  ok(row.length === 20 && bad.length === 0, 'every one of the twenty surfaces that were the row of presets has its patch, and zipped up pair by pair it is that surface', bad.join('; '));
  ok(many >= 15 && badLay.length === 0, 'and every one of them with two features or more opens on its pieces: none overlaps another, all are in the picture', `(${many} of the ${row.length} open on pieces, put together in ${[...kinds].sort().join(' or ')} presses${badLay.length ? '; ' + badLay.join('; ') : ''})`);
  await mainTab(P, 'surface'); await rest(P);
  await gvPressZip(P); await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }); await waitFrames(P, 2);
  g = await gvLay(P, 'zip');
  ok(gvInBox(g) && gvStrip(g) && g.root.h > 400 && Math.abs(g.root.w - 1280) < 1 && g.hits.field && g.hits.tab && g.hits.reset && g.pressed === 'true' && g.keyKind === 'zip', 'on a wide screen it is in the Surface\'s box too, which is the whole window there (his notes of Fri 11 Dec 2026, 16:38 and 18:24), with the same strip at its foot, and the keys on the card over it are pressed as before', `(the box ${Math.round(g.root.w)} by ${Math.round(g.root.h)} px of a screen 1280 wide)`);
  await xc.close();
  ok(errors.length === err0, 'no error on the page through all of it', errors.slice(err0, err0 + 4).join(' | '));
}, 22);
