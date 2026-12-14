import { contextOf } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';
import { standHelpers } from '../helpers/stand-helpers.mjs';

section('his notes of Fri 11 Dec 2026, 16:38 and 18:24: on a wide window why a name is refused is said beside the field, over the picture, and no key moves under the hand that types', async () => {
  const err0 = errors.length, { wide, look, near, px, pressWith } = standHelpers();
  const bad = [];
  let n = 0;
  for (const device of wide('all')) {
    const { ctx: xc, page: P } = await openBare({ ...contextOf(device), colorScheme: 'dark' }, 'k=3333&chart=uhp&print=jets');
    const press = pressWith(P, device.touch);
    await rest(P); await P.waitForFunction(() => performance.now() > 1200);   // (in its first 0.6 s the page takes a field that is left for a press on the pad of signs)
    const tabs0 = (await look(P)).tabs;
    for (const [name, go, there] of [['the pattern', null, null], ['the Surface', () => press('#tab-surface'), () => window.orbiflow.state().main === 'surface'], ['the scissors', () => press('#dec'), () => window.orbiflow.state().dec]]) {
      if (go) { await go(); await P.waitForFunction(there, null, { timeout: 8000 }); }
      await rest(P);
      // (the field empty and in hand, the pad of signs up where there is one; then a letter that no name has)
      await press('#custom-in'); await P.fill('#custom-in', ''); await waitFrames(P, 4);
      const a = await look(P);
      await P.keyboard.type('q'); await waitFrames(P, 4);
      const b = await look(P), f = b.floats.find((x) => x.name === 'custom-pop'), gap = f ? b.field.l - f.r : NaN;
      n++;
      if (!(f && !f.out && f.covers.length === 0 && gap >= 0 && gap <= 40 && f.t < b.field.b && f.b > b.field.t && b.under.length === a.under.length && ['pic', 'full', 'field', 'tabs'].every((k) => near(a[k], b[k])))) bad.push(`${device.id}, ${name}: ${f ? `${px(f)}${f.out ? ', out of the window' : ''}${f.covers.length ? ', on ' + f.covers.join(', ') : ''}; the field ${px(b.field)}; the tabs ${px(a.tabs)}, then ${px(b.tabs)}; ${b.under.slice(0, 2).join(', ')}` : 'nothing said'}`);
      await P.fill('#custom-in', '3333'); await P.keyboard.press('Enter'); await rest(P);
      for (let i = 0; i < 40 && !near((await look(P)).tabs, tabs0); i++) await P.waitForTimeout(50);   // (the pad of signs is put away)
    }
    await xc.close();
  }
  ok(bad.length === 0 && n === 3 * wide('all').length, 'over the pattern, over the Surface and with the scissors on, at each of his wide screens, the line stands at the field\'s left, over the picture, whole and on no key, and the field, the tabs and the full-screen key stay where they are', bad.length ? `${bad.length}: ${bad.slice(0, 4).join('; ')}` : `(${n} times)`);
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 24);
