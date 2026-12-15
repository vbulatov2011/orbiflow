import { contextOf } from '../../lib/devices.mjs';
import { section, errors, ok, openBare, rest } from '../harness.mjs';
import { standHelpers } from '../helpers/stand-helpers.mjs';

section('no press is lost (principle 6) where what it shuts stands in the page: on his phones with a list up under the bar, on his iPad with a list, a card or the pad of signs up, a finger on any key in sight does what the key does', async () => {
  const err0 = errors.length, { phones, wide, addLine, still, up } = standHelpers();
  // (the prints' list on a phone, a drawer of the page since the survey of Sat 12 Dec 2026, item 5, shut as the finger
  // came down, and in Spacesheep's frame the page went 100 px down from under it: the key pressed got nothing. The pad
  // of signs on the iPad shut as the finger lifted, before the click, and the bar under it went up by 142 px)
  const KEYS = [['#tab-surface', () => window.orbiflow.state().main === 'surface'], ['#print-tc', () => !document.getElementById('tc-pop').hidden], ['#print-pick', () => !document.getElementById('print-menu').hidden], ['#views-key', () => window.orbiflow.views().open],
    // (Play, or its card where a slow machine held the finger down for longer than a press is: the key was pressed)
    ['#info-btn', () => !!window.orbiflow.state().info], ['#go2', () => !!window.orbiflow.play() || !document.getElementById('path-pop').hidden], ['#full-btn', () => !!window.orbiflow.state().full]];
  const UPS = [['the prints', '#print-pick', '#print-menu'], ['the views', '#views-key', '#views-note'], ['Time + Color', '#print-tc', '#tc-pop'], ['the pad of signs', '#custom-in', '#sig-pad']];
  const lost = [], stays = [], forms = [], turns = [], leaps = [], stranded = [];
  let n = 0;
  for (const device of [...phones(), ...wide('all').filter((d) => d.touch)]) {
    const { ctx: xc, page: P } = await openBare({ ...contextOf(device), colorScheme: 'dark' }, 'k=3333&chart=uhp&print=jets');
    const phone = device.viewport.width < 600, cdp = await P.context().newCDPSession(P), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    if (device.host === 'frame') await addLine(P);
    // (a finger is on the glass for a tenth of a second, as a hand's is)
    const finger = async (sel) => { const b = await P.locator(sel).boundingBox(), p = [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }]; await touch('touchStart', p); await P.waitForTimeout(110); await touch('touchEnd', []); };
    // (the page goes up under a list that has opened, when the list stands: a finger waits for that)
    const landed = () => P.evaluate(() => new Promise((done) => { let y = window.scrollY, n = 0, k = 0; const f = () => { n = window.scrollY === y ? n + 1 : 0; y = window.scrollY; if (n >= 8 || ++k > 150) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    const calm = async () => { await P.waitForTimeout(260); await still(P); await landed(); if (!(await P.evaluate(() => !!window.orbiflow.play()))) await rest(P); };
    const inSight = (sel) => P.evaluate((s) => { const e = document.querySelector(s); if (!e || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > 3 && !!h && (h === e || e.contains(h)); }, sel);
    for (const [what, opener, sel] of UPS) {
      if (phone && (what === 'the pad of signs' || what === 'Time + Color')) continue;   // (over the page's foot there, and fixed to the window: nothing moves)
      for (const [key, did] of KEYS) {
        if (key === opener) continue;
        await P.tap(opener); await P.waitForFunction((s) => !document.querySelector(s).hidden, sel, { timeout: 5000 }).catch(() => null); await calm();
        if (!(await up(P, sel))) { lost.push(`${device.id}: ${what} did not open`); continue; }
        if (await inSight(key)) {
          n++;
          await finger(key);
          const acted = await P.waitForFunction(did, null, { timeout: 2500 }).then(() => true, () => false);
          if (!acted) lost.push(`${device.id}, ${what} up: ${key}`);
          await calm();
          if (await up(P, sel)) stays.push(`${device.id}, ${what} after ${key}`);
          if (!phone && what === 'the pad of signs' && key === '#print-tc') {
            const g = await P.evaluate(() => { const b = document.querySelector('.win-foot').getBoundingClientRect(), p = document.getElementById('tc-pop').getBoundingClientRect(); return +(p.top - b.bottom).toFixed(1); });
            if (!(g >= 8 && g <= 22)) stranded.push(`${device.id} #tc-pop gap ${g} px`);
          }
          if (key === '#views-key' && phone) forms.push([`${device.id} after ${what}`, await P.evaluate(() => window.orbiflow.views().form || 'strip')]);
        }
        // (the page as it was opened)
        for (const s of ['#info-btn', '#full-btn', '#views-key', '#print-pick']) if (await P.evaluate(KEYS.find((k) => k[0] === s)[1])) { await P.keyboard.press('Escape'); await calm(); }
        for (const s of ['#path-pop', '#tc-pop']) if (await up(P, s)) { await P.keyboard.press('Escape'); await calm(); }
        await P.evaluate(() => { if (window.orbiflow.play()) document.getElementById('go2').click(); window.orbiflow.setMain('pattern'); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); window.scrollTo(0, 0); });
        await calm();
      }
    }
    if (phone) {
      await P.tap('#views-key'); await calm(); forms.push([`${device.id} alone`, await P.evaluate(() => window.orbiflow.views().form || 'strip')]); await P.tap('#views-key'); await calm();
      // (its key pressed again while the list is on its way: it turns back from where it stands)
      const turn = (first) => P.evaluate((first) => new Promise((done) => {
        const key = document.getElementById('print-pick'), list = document.getElementById('print-menu'), tall = () => (list.hidden ? 0 : list.getBoundingClientRect().height);
        key.click();
        let at = -1, whole = 0, far = 0, n = 0;
        const look = () => {
          const h = tall(); n++;
          if (at < 0) { whole = Math.max(whole, h); if (first === 'open' ? h > 40 : h < 130) { at = h; key.click(); far = tall(); } } else far = first === 'open' ? Math.max(far, h) : Math.min(far, h);
          if (n < 60) requestAnimationFrame(look); else done({ at, far });
        };
        requestAnimationFrame(look);
      }), first);
      const a = await turn('open'); await calm();
      const shut = await P.evaluate(() => document.getElementById('print-menu').hidden);
      await P.tap('#print-pick'); await calm();
      const b = await turn('shut'); await calm();
      const open = await P.evaluate(() => !document.getElementById('print-menu').hidden);
      turns.push(`${device.id}: at ${Math.round(a.at)} px it went on to ${Math.round(a.far)} and shut, at ${Math.round(b.at)} back to ${Math.round(b.far)} and open`);
      if (!(shut && open && a.at > 0 && a.far <= a.at + 4 && b.at > 0 && b.far >= b.at - 4)) leaps.push(turns[turns.length - 1] + (shut ? '' : ' (it stayed open)') + (open ? '' : ' (it stayed shut)'));
    }
    await xc.close();
  }
  ok(lost.length === 0 && n >= 70, 'each key in sight beside each of them does what it does when it is pressed alone', lost.length ? `${lost.length} of ${n} lost: ${lost.slice(0, 8).join('; ')}` : `(${n} presses)`);
  ok(stays.length === 0, 'and what was up is put away by the press', stays.slice(0, 6).join('; '));
  ok(stranded.length === 0, 'on his iPad, when the pad of signs shuts after opening Time + Color, the card moves up under the bar (his note of Mon 14 Dec, 16:11)', stranded.join('; '));
  ok(leaps.length === 0 && turns.length === phones().length, 'the key of the prints pressed twice quickly on a phone turns the list back from where it stands, with no leap to its whole height or to none', leaps.length ? leaps.join('; ') : `(${turns.join('; ')})`);
  ok(forms.length === 2 * phones().length && forms.every((f) => f[1] === 'list'), 'the views are one under another at each of his phones\' sizes ("I think they can all fit vertically", his note of Tue 8 Dec 2026, 14:53), in Spacesheep\'s frame too, and so after the prints\' list as by themselves', `(${forms.map((f) => `${f[0]}: ${f[1]}`).join('; ')})`);
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 60);
