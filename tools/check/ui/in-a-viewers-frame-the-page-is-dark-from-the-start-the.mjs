import { base, section, browser, errors, ok, openBare, rest } from '../harness.mjs';

section('his note of Mon 7 Dec 2026, 21:16: in a viewer\'s frame the page is dark from the start ("the spaceship version is deployed in light mode, but it should be dark mode. Make this in dark mode by default")', async () => {
  const says = () => ({ theme: document.documentElement.dataset.theme || '', ground: getComputedStyle(document.body).backgroundColor, scheme: getComputedStyle(document.documentElement).colorScheme, dark: !!window.orbiflow.state().dark,
    kept: (() => { try { return localStorage.getItem('fn_theme_v1'); } catch { return 'no store'; } })(), store: (() => { try { localStorage.setItem('orbiflow_probe', '1'); localStorage.removeItem('orbiflow_probe'); return 'works'; } catch { return 'refused'; } })() });
  const lum = (rgb) => { const m = /(\d+)[^\d]+(\d+)[^\d]+(\d+)/.exec(String(rgb)); return m ? (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255 : NaN; };
  const VIEW = { viewport: { width: 1000, height: 760 } };
  const started = (f) => f.waitForFunction(() => window.orbiflow && window.orbiflow.state && !window.orbiflow.state().moving);
  // (the page by itself defaults to dark on both light and dark devices; #theme=light opens the light look explicitly)
  const alone = async (scheme, hash = 'k=333') => { const { ctx, page } = await openBare({ ...VIEW, colorScheme: scheme }, hash); await rest(page); const s = await page.evaluate(says); await ctx.close(); return s; };
  const lightDev = await alone('light'), dark = await alone('dark'), explicitLight = await alone('light', 'k=333&theme=light');
  ok(lightDev.theme === 'dark' && dark.theme === 'dark' && lightDev.dark && dark.dark && lum(lightDev.ground) < 0.15 && lum(dark.ground) < 0.15 && explicitLight.theme === 'light' && !explicitLight.dark && lum(explicitLight.ground) > 0.8, 'by itself the page defaults to dark on both light and dark devices, while #theme=light opens the light look explicitly', `(light-dev ${lightDev.ground}, dark-dev ${dark.ground}, explicit-light ${explicitLight.ground})`);
  // In a frame. "another site": a page of another site round it, as Spacesheep's viewer is (here the page's own
  // server under its other name, localhost, or, against a live address, a page of a made-up site). "no site": a page
  // of no address, where Chrome refuses the framed page its store. "own": a page of the page's own site.
  const framedBy = async (scheme, host) => {
    const ctx = await browser.newContext({ ...VIEW, colorScheme: scheme }), page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    const src = base + '#k=333', frame = `<iframe id="content" src="${src}" style="border:0;display:block;position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:99999"></iframe>`;
    const local = /^http:\/\/127\.0\.0\.1[:/]/.test(base);
    if (host === 'no site') await page.setContent(`<!doctype html><title>a viewer</title><body style="margin:0;background:#fff">${frame}`, { waitUntil: 'load' });
    else if (host === 'another site' && !local) {
      const at = 'https://a-viewer.invalid/';
      await page.route(at, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><title>a viewer</title><body style="margin:0;background:#fff">${frame}` }));
      await page.goto(at, { waitUntil: 'load' });
    } else {
      // (the page itself is the host, and the frame is laid over it)
      await page.goto(host === 'own' ? base : base.replace('127.0.0.1', 'localhost'), { waitUntil: 'load' });
      await started(page);
      await page.evaluate((html) => document.body.insertAdjacentHTML('beforeend', html), frame);
    }
    const fr = await (await page.waitForSelector('#content')).contentFrame();
    let up = true;
    await started(fr).catch(() => { up = false; });
    await page.waitForTimeout(300);
    const s = up ? await fr.evaluate(says) : { theme: '', ground: '', scheme: '', dark: false, kept: '', store: '' };
    const inFrame = await fr.evaluate(() => window.parent !== window), apart = await fr.evaluate(() => { try { void window.parent.location.href; return false; } catch { return true; } });
    await ctx.close();
    return { ...s, up, inFrame, apart };
  };
  const a = await framedBy('light', 'another site');
  ok(a.up && a.inFrame && a.apart && a.theme === 'dark' && a.dark && a.ground === dark.ground && a.scheme === 'dark', 'in the frame of another site\'s page, on a device set to light, the page is dark from the start: its ground is the dark look\'s, and it draws as dark (it followed the device there, and was light)', `(the page says ${a.theme || 'nothing'}; its ground ${a.ground}, the dark look's ${dark.ground}; its store ${a.store})`);
  ok(a.up && (a.kept === null || a.kept === 'no store'), 'nothing is kept for it: it is so at every start', `(kept: ${a.kept})`);
  const b = await framedBy('dark', 'another site');
  ok(b.up && b.apart && b.theme === 'dark' && b.dark && b.ground === dark.ground, 'and on a device set to dark it is dark there as it was', `(its ground ${b.ground})`);
  const c = await framedBy('light', 'own');
  ok(c.up && c.inFrame && !c.apart && c.theme === 'dark' && c.dark && c.ground === dark.ground, 'in a frame of a page of its own site it also defaults to dark', `(the page says ${c.theme || 'nothing'}; its ground ${c.ground})`);
  // (found on the way: where the browser refuses a framed page its store, the page did not start at all)
  const d = await framedBy('light', 'no site');
  ok(d.up && d.apart && d.theme === 'dark' && d.dark && d.ground === dark.ground, 'in the frame of a page of no site, where Chrome refuses the page its store, the page starts all the same, and dark (two reads of the store there stopped it: "Failed to read the \'localStorage\' property from \'Window\': Access is denied for this document")', `(started: ${d.up ? 'yes' : 'NO'}; its store ${d.store}; its ground ${d.ground})`);
  {
    // (the same refusal made by hand, in a page by itself: every read of either store throws)
    const ctx = await browser.newContext({ ...VIEW }), page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.addInitScript(() => { for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { configurable: true, get() { throw new DOMException(`Failed to read the '${name}' property from 'Window': Access is denied for this document.`, 'SecurityError'); } }); });
    await page.goto(base + '#k=333', { waitUntil: 'load' });
    let up = true;
    await started(page).catch(() => { up = false; });
    const st = up ? await page.evaluate(() => { const s = window.orbiflow.state(); return { sig: s.sig, kind: s.kind }; }) : { sig: '', kind: '' };
    ok(up && st.sig === '333' && errs.length === 0, 'a page that is refused every read of its two stores starts all the same, with its surface up and no error', `(started: ${up ? 'yes' : 'NO'}; ${st.sig}; errors: ${errs.length ? errs[0].slice(0, 120) : 'none'})`);
    await ctx.close();
  }
});
