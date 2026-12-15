// _dom.js — the page's side of the unit tests that make an engine in Node: the globals it reads (document, window,
// Path2D, performance) put in place for a test and put back after it, and the canvases it is handed or makes for itself
// (the tests' lane stand-ins, docs/reports/refactor/tests/spec-tests.md, wave 2).
//
// The test files each held their own copies of these, which differed only where nothing reads them. What a canvas has
// is what the engines ask of it: its size (read: chain-gl.js keeps a pass only while its canvas holds the pass's size),
// a style and attributes (written), a parent to put the engine's own canvas in before it, a context of a kind (WebGL2
// for the engines, 2D for the disc), listeners (added) and remove() (called when an engine gives up its canvas). A test
// that needs more of one lays it over (`own`); what a test reads of the window is its own choice, handed in whole.
//
//   const canvas = fakeCanvas({ gl });                  // the engine's own: document.createElement hands it out
//   const overlay = fakeCanvas();                        // the page's: the engine's canvas goes in before it
//   const page = swapGlobals({ document: { createElement: () => canvas }, window: { devicePixelRatio: 2 } });
//   page.set({ Path2D: class {} });                      // more globals, put back with the rest
//   page.restore();                                      // each name as it was before the first set; undefined: deleted

/**
 * Put these globals in place. set() puts more in place, restore() puts back what each name held before it was first
 * set here, and deletes a name that held undefined (so `typeof document` reads 'undefined' again, as in Node).
 */
export function swapGlobals(values = {}) {
  const before = new Map();
  const set = (more) => {
    for (const [name, value] of Object.entries(more)) {
      if (!before.has(name)) before.set(name, globalThis[name]);
      globalThis[name] = value;
    }
    return page;
  };
  const restore = () => {
    for (const [name, value] of before) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
    before.clear();
    return page;
  };
  const page = { set, restore };
  return set(values);
}

/**
 * A canvas: getContext gives `gl` for 'webgl2' and `ctx2d` for '2d' (a function makes one at each ask), any other kind
 * null; `width` and `height` as given (0 unless given); a style to write to; attributes and listeners taken and
 * dropped; a parent whose insertBefore puts nothing anywhere; remove() doing nothing. `own`: what a test's own copy had
 * besides, laid over the rest.
 */
export function fakeCanvas({ gl = null, ctx2d = null, width = 0, height = 0, ...own } = {}) {
  return Object.assign({
    width,
    height,
    style: {},
    parentElement: { insertBefore() {} },
    getContext: (kind) => (kind === 'webgl2' ? gl : kind === '2d' ? (typeof ctx2d === 'function' ? ctx2d() : ctx2d) : null),
    setAttribute() {},
    addEventListener() {},
    remove() {},
  }, own);
}
