// _dom.js — the page's side of the unit tests that make an engine in Node: the globals it reads (document, window,
// Path2D, performance) put in place for a test and put back after it, and the canvases it is handed or makes for itself
// (the tests' lane stand-ins, docs/reports/refactor/tests/spec-tests.md, wave 2).
//
// The test files each held their own copies of the canvases, and what a copy lacks is part of what its test checks. The
// page's canvas an engine is handed had, in most copies, only what the engine may touch of it (a parent to put its own
// canvas in before it, attributes), and the engine's own canvas had in some no parent (a fresh element in a page has
// none): an engine that shows, listens on or reaches through the wrong canvas throws there, and its test fails. So the
// copies are kept member for member, as test/_gl-mock.js keeps the GL's: fakeCanvas makes the fullest copy's canvas, and
// a file names the members its own copy did not have (`without`) and lays over what its copy had of its own (a class
// name, getAttribute, a parent shared with the other canvas, getBoundingClientRect). What a test reads of the window is
// its own choice, handed to swapGlobals whole.
//
//   const canvas = fakeCanvas({ gl, className: 'fluid-gl', without: ['remove'] });  // the engine's own: createElement hands it out
//   const overlay = fakeCanvas({ parentElement: canvas.parentElement, without: ['width', 'height', 'style', 'remove'] });  // the page's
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
 * A canvas as the fullest copy had it: getContext gives `gl` for 'webgl2' and `ctx2d` for '2d' (a function makes one at
 * each ask), any other kind null; `width` and `height` as given (0 unless given); a style to write to; a parent whose
 * insertBefore puts nothing anywhere; attributes and listeners taken and dropped; remove() doing nothing. `without`: the
 * members a test's own copy did not have, each one of these; `own`: what its copy had besides, or had its own way, laid
 * over the rest.
 */
export function fakeCanvas({ gl = null, ctx2d = null, width = 0, height = 0, without = [], ...own } = {}) {
  const canvas = {
    width,
    height,
    style: {},
    parentElement: { insertBefore() {} },
    getContext: (kind) => (kind === 'webgl2' ? gl : kind === '2d' ? (typeof ctx2d === 'function' ? ctx2d() : ctx2d) : null),
    setAttribute() {},
    addEventListener() {},
    remove() {},
  };
  for (const name of without) {
    if (!Object.hasOwn(canvas, name)) throw new Error(`_dom: no member ${name} to leave out`);
    delete canvas[name];
  }
  return Object.assign(canvas, own);
}
