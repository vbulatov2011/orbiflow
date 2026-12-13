// stage.js — the one 3D pane: The Folding's renderer plus the current Scene.
//
//   const stage = createStage(canvas, labelLayer);
//   stage.setScene(scene, frame)     a new surface (its topology), framed
//   stage.refresh()                  the scene's state changed: new positions, lines and markers, one draw
//   stage.R                          the renderer (render3d.js)

import { createRenderer } from './render3d.js';
import { THEME, setDark } from './theme.js';
import { createTurning } from './turning.js';

export function createStage(canvas, labelLayer) {
  const R = createRenderer(canvas, { labelLayer });
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const stage = { R, scene: null, extraLines: null, extraMarkers: null };
  // A scene may ask for one colour on both of its sides (scene.sameBothSides: the Symmetries tab's flat plates, which otherwise turn
  // from teal to sand as a drag tips them over; his note, Mon 16 Nov 2026: "colors flip which is distracting").
  const sides = () => ({ front: THEME.front, back: stage.scene && stage.scene.sameBothSides ? THEME.front : THEME.back });
  function applyTheme() {
    setDark(!!(mq && mq.matches));
    R.setStyle({ ...sides(), opacity: THEME.opacity, background: null });
  }
  // ---- a label in its marker's colour. The renderer writes every label in the page's ink; a marker may ask for
  // another colour (labelColor: a CSS colour) or a fainter label (labelFaint: true). The renderer's labels are the
  // layer's children, one a labelled marker, in the markers' order (render3d.js placeLabels), so they are styled from
  // here by position after each render of ours. Colour and opacity only: a label is measured once, by its text.
  let labelLooks = [];
  function styleLabels() {
    if (!labelLayer) return;
    const els = labelLayer.children;
    for (let i = 0; i < els.length; i++) { const look = labelLooks[i]; els[i].style.color = (look && look.color) || ''; els[i].style.opacity = look && look.faint ? '0.5' : ''; }
  }
  const render0 = R.render;
  R.render = () => { render0.call(R); styleLabels(); };
  stage.decorate = () => {
    if (!stage.scene) return;
    const lines = stage.scene.lines(), marks = stage.scene.markers();
    if (stage.extraLines) lines.push(...stage.extraLines());
    if (stage.extraMarkers) marks.push(...stage.extraMarkers());
    R.setLines(lines); R.setMarkers(marks);
    // as the renderer lists them: a marker with a place, and a label that is not empty
    labelLooks = marks.filter((m) => m && m.p && Number.isFinite(m.p[0] + m.p[1] + m.p[2]) && m.label != null && m.label !== '').map((m) => ({ color: m.labelColor, faint: !!m.labelFaint }));
  };
  stage.setScene = (scene, frame, immediate = true) => {
    stage.scene = scene;
    R.setStyle(sides());
    const { positions, indices, round } = scene.finish();
    R.setSurface({ positions, indices, round, tint: scene.tint ? scene.tint() : undefined });
    if (frame) R.setFrame(frame, immediate);
    stage.decorate();
    R.render();
  };
  stage.refresh = () => {
    if (!stage.scene) return;
    R.updatePositions(stage.scene.update());
    stage.decorate();
    R.render();
  };
  let anims = new Set();
  // how a drag turns the view: a turntable (turning.js)
  stage.turning = createTurning(R, canvas.parentElement, canvas);
  stage.stopAll = () => { for (const a of anims) { a.stop = true; cancelAnimationFrame(a.id); } anims = new Set(); };
  if (mq) { const on = () => { applyTheme(); stage.refresh(); }; if (mq.addEventListener) mq.addEventListener('change', on); else if (mq.addListener) mq.addListener(on); }
  applyTheme();
  return stage;
}
