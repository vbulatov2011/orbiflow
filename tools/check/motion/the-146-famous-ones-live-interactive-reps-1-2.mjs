import { section, open } from '../harness.mjs';
import { FAMOUS_LIVE_REPS } from '../helpers/famous-live-reps.mjs';
import { runFamousInteractiveReps } from '../helpers/run-famous-interactive-reps.mjs';

section('the 146 famous ones live: interactive reps 1/2', async () => {
  const { ctx: ac, page: A } = await open({ viewport: { width: 1280, height: 860 } }, '', true, false);
  await runFamousInteractiveReps(A, FAMOUS_LIVE_REPS.filter((_, i) => i % 2 === 0), '1/2');
  await ac.close();
}, 22);
