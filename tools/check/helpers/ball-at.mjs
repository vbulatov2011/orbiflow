

// ---- Riemann's sphere, the Clocks and the Scrolls (clocks-ball-gl.js). The whole plane is in the picture there, and its
// copies crowd without end towards the far point. The address turns the ball: `ballAt(a)` has the far point at the angle a
// from the middle of the picture (the chart opens it at 148 degrees, behind the limb).
export const ballAt = (a) => [Math.sin((Math.PI - a) / 2), 0, 0, Math.cos((Math.PI - a) / 2)].map((v) => Number(v.toFixed(6))).join('_');
