

/**
 * The share of the picture in which two stills differ. top: the share of their height, from the top, that is read
 * (below it lie a guest's keys, where a check asks of the picture alone); stills are 300 px wide (still.mjs).
 */
export const stillsApart = (page, a, b, top = 1) => page.evaluate(([a, b, top]) => {
  const A = window.__stills[a], B = window.__stills[b];
  if (!A || !B || A.length !== B.length) return 1;
  const end = top >= 1 ? A.length : 4 * 300 * Math.max(1, Math.round((A.length / 1200) * top));
  let n = 0;
  for (let i = 0; i < end; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 36) n++;
  return n / (end / 4);
}, [a, b, top]);
