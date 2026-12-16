// Live drawings with cuts of their own. A different pants decomposition
// can join two waist mouths on different pants. Keep Figure in that case.
export function printedShape(m) {
  if (m?.kind === 'E') return m.st.key === 'o' ? 'torus' : m.st.key === '**' ? 'cylinder' : '';
  if (m?.kind !== 'H' || m.st.H !== 2 || m.st.pants?.length !== 2) return '';
  const [a,b] = m.st.pants;
  return a[0].c === a[1].c && b[1].c === b[2].c && a[2].c === b[0].c ? 'double' : '';
}

export const movingShapes = { double: 'Double torus', cylinder: 'Cylinder' };

// A small side view of the two holes, or of a cylinder and its open rim.
export function drawMovingShape(g, id, px, ink) {
  g.clearRect(0, 0, px, px);
  g.save();
  g.scale(px, px);
  const color = amount => 'rgb(' + ink.map(x => Math.round(x * amount)).join(',') + ')';
  const paint = g.createLinearGradient(0, 0.2, 0, 0.8);
  paint.addColorStop(0, color(305)); paint.addColorStop(1, color(154));
  g.fillStyle = paint;
  g.beginPath();
  if (id === 'double') {
    for (const x of [0.30, 0.70]) {
      g.moveTo(x + 0.25, 0.5);
      g.ellipse(x, 0.5, 0.25, 0.26, 0, 0, 2*Math.PI);
      g.moveTo(x + 0.09, 0.5);
      g.arc(x, 0.5, 0.09, 0, 2*Math.PI, true);
    }
    g.fill();
  } else {
    g.ellipse(0.5, 0.24, 0.29, 0.13, 0, Math.PI, 2*Math.PI);
    g.ellipse(0.5, 0.76, 0.29, 0.13, 0, 0, Math.PI);
    g.fill();
    g.beginPath();
    g.ellipse(0.5, 0.24, 0.235, 0.09, 0, 0, 2*Math.PI);
    g.fillStyle = color(90); g.fill();
  }
  g.restore();
}
