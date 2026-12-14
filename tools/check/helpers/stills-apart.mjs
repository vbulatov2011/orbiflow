

export const stillsApart = (page, a, b) => page.evaluate(([a, b]) => {
  const A = window.__stills[a], B = window.__stills[b];
  if (!A || !B || A.length !== B.length) return 1;
  let n = 0;
  for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 36) n++;
  return n / (A.length / 4);
}, [a, b]);
