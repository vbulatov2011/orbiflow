import { section, ok, open, state, inked } from '../harness.mjs';

section('dark', async () => {
  const { ctx, page } = await open({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }, 'k=2345');
  ok((await state(page)).sig === '2345' && (await inked(page, 'c2')) > 12, 'dark: the page opens and paints');
  await ctx.close();
}, 6);
