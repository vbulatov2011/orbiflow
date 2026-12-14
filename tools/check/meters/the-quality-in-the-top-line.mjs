import { section, ok, waitFrames, open, rest } from '../harness.mjs';

// ---- the quality in the top line (his note of Sat 5 Dec 2026, 08:56: "the top bar should also indicate which
// quality level I'm running currently"). The page draws at one of three levels (governor.js: tiers 0, 1, 2), which
// the line names high, medium and low; its note says who chose the level.
section('the quality in the top line', async () => {
  const { ctx: qc, page: Q } = await open({ viewport: { width: 1280, height: 860 } }, 'k=3333', true, true);
  await rest(Q);
  const read = () => Q.evaluate(() => { const b = document.getElementById('fps-meter'); b.dispatchEvent(new Event('pointerenter')); return { face: window.orbiflow.sync.get().mark.face, q: window.orbiflow.state().quality, snap: window.orbiflow.perf.tier(), title: b.title }; });
  const noteOf = (r) => (/Quality:[^.]*\./.exec(r.title) || [''])[0];
  // (since his note of Sun 6 Dec 2026, 15:54, "shorten the quality indicator. Right now it says high, low, medium
  // quality, and just writes it out in words", the line has two letters for the level; the note has the word)
  const MARK = { high: 'HQ', medium: 'MQ', low: 'LQ' };
  const q0 = await read();
  ok(/ · (HQ|MQ|LQ)$/.test(q0.face) && q0.face.endsWith(` · ${MARK[q0.q]}`) && q0.q === ['high', 'medium', 'low'][q0.snap.tier] && new RegExp(`Quality: ${q0.q} \\(level ${q0.snap.tier + 1} of 3; .*?\\); the line says ${MARK[q0.q]}\\.`).test(q0.title), 'the line at the top ends with the quality the page draws at, in two letters (HQ, MQ or LQ), and its note says in words which of the three levels that is, who chose it, and which letters the line has for it', `("${q0.face}"; "${noteOf(q0)}")`);
  const seen = [];
  for (const tier of [1, 2, 0]) {
    await Q.evaluate((t) => window.orbiflow.perf.tier(t), tier); await waitFrames(Q, 3);
    const r = await read();
    seen.push(`${tier}: ${r.q}${r.face.endsWith(` · ${MARK[r.q]}`) ? '' : ' (not on the line)'}${/held there by the address \(tier=\)/.test(r.title) ? '' : ' (the note does not say who holds it)'}`);
  }
  ok(seen.join(', ') === '1: medium, 2: low, 0: high', 'the three levels read MQ, LQ and HQ on the line, medium, low and high in its note: held at each in turn, as tier= in an address holds it, the line says so at once and the note says the address holds it', `(${seen.join(', ')})`);
  await Q.evaluate(() => window.orbiflow.perf.tier('auto')); await waitFrames(Q, 3);
  const q1 = await read();
  ok(q1.snap.mode !== 'manual' && !/held there by the address/.test(q1.title) && / · (HQ|MQ|LQ)$/.test(q1.face), 'given back to the page, the note no longer says the address holds it', `(${q1.snap.mode}: "${noteOf(q1)}")`);
  await qc.close();
  // a phone: the line is longer by two letters, and still inside the screen
  const { ctx: pc, page: P } = await open({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=3333&tier=2', true, true);
  await rest(P);
  const p = await P.evaluate(() => {
    const c = document.getElementById('fps-c'), r = c.getBoundingClientRect(), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data;
    let last = -1;
    for (let i = 0; i < c.width; i++) for (let j = 0; j < c.height; j++) if (d[4 * (j * c.width + i) + 3] > 40) { last = i; break; }
    return { face: window.orbiflow.sync.get().mark.face, q: window.orbiflow.state().quality, fit: window.orbiflow.state().meterFit, left: r.left, right: r.right, w: r.width, vw: window.innerWidth, wide: document.documentElement.scrollWidth - window.innerWidth, inkTo: last / c.width };
  });
  ok(/ · LQ$/.test(p.face) && p.q === 'low' && p.left >= 0 && p.right <= p.vw && p.wide <= 0 && p.inkTo > 0.3 && p.inkTo < 0.97 && p.fit && p.fit.px === 11 && p.fit.showGrade === true && p.fit.slots === true, 'a phone 360 px wide, held at the lowest level by tier=2 in its address: the line ends in LQ, all of it is inside the screen, every part of it there with the counts in their slots, and it is set at its full size (where a count of the screen\'s own skips makes it too long, the word of the sharpness goes first while all is well, then the counts\' slots, and then the line is set smaller)', `("${p.face}"; ink to ${(100 * p.inkTo).toFixed(0)} % of the line's ${Math.round(p.w)} px, at ${p.fit ? p.fit.px : '?'} px${p.fit && !p.fit.showGrade ? ', without the word of the sharpness' : ''})`);
  // (the line at its longest: a count of the screen's own skips beside the page's, which a helper on the computer
  // gives. The sync mark's check of it at 360 px is one of frame timing and judged on few machines; here the line is
  // painted once as it would stand, and read.)
  const longest = (as) => P.evaluate((as) => {
    const fit = window.orbiflow.sync.paintAs(as);
    const c = document.getElementById('fps-c'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data;
    let last = -1;
    for (let i = 0; i < c.width; i++) for (let j = 0; j < c.height; j++) if (d[4 * (j * c.width + i) + 3] > 40) { last = i; break; }
    return { fit, inkTo: last / c.width };
  }, as);
  const l1 = await longest({ fps: '56', hz: '60', skips: '16 skips', screens: "1 the screen's", quality: 'high', sm: { ring: true } });
  ok(l1.fit.px === 11 && l1.fit.showGrade === false && l1.fit.slots === false && l1.inkTo > 0.6 && l1.inkTo < 0.97, 'with a count of the screen\'s own skips in it ("56 fps · 60 Hz · 16 skips, 1 the screen\'s · 0 pops · sharp · HQ") the line is too long for a phone: the word "sharp", which says that all is well, goes, then the counts give up the room kept for them, the numbers keep their full size, and the ink stops short of the line\'s end', `(set at ${l1.fit.px} px${l1.fit.showGrade ? ' with the word of the sharpness' : ' without it'}, the counts ${l1.fit.slots ? 'in their slots' : 'as wide as they are'}; ink to ${(100 * l1.inkTo).toFixed(0)} %)`);
  const l2 = await longest({ fps: '56', hz: '120', skips: '1234 skips', screens: "567 the screen's", quality: 'medium', sm: { ring: true } });
  ok(l2.fit.px < 11 && l2.fit.px >= 7 && l2.fit.showGrade === false && l2.inkTo > 0.6 && l2.inkTo < 0.97, 'counts in the hundreds make it too long even so: then it is set smaller, all of it, and still stops short of the line\'s end', `(set at ${l2.fit.px} px; ink to ${(100 * l2.inkTo).toFixed(0)} %)`);
  const l3 = await longest({ fps: '56', hz: '120', skips: '1234 skips', screens: '', quality: 'medium' });
  ok(l3.fit.px === 11 && l3.fit.showGrade === true && l3.fit.slots === true && l3.inkTo < 0.97, 'and without the screen\'s count every part of the line stays, at the full size and with the counts\' slots, whatever the page\'s own count', `(set at ${l3.fit.px} px${l3.fit.showGrade ? ' with the word of the sharpness' : ' without it'}; ink to ${(100 * l3.inkTo).toFixed(0)} %)`);
  await pc.close();
}, 8);
