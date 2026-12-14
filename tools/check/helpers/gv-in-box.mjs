

/** The view is a layer of the Surface's box: nothing over the screen, nothing of the old view's head, the page not held. */
export const gvInBox = (g) => !g.hidden && g.inStage && !g.over && !g.held && g.gone.length === 0 && ['left', 'top', 'right', 'bottom'].every((k) => Math.abs(g.root[k] - g.stage[k]) <= 1);
