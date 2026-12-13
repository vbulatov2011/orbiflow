// drum-gl.js — the Drum print's skin: solved on the fluid's own ground, and painted into the fluid's ink, so the
// fluid's display shows it in every chart. Shaders: drum-shaders.js. The programme (where it is struck and bowed,
// at which pitch, how fast its time goes): drum.js.
//   createDrumGL(ctx)            flat and hyperbolic pieces, on a grid of the skin's own over the fluid's box
//   createSphereDrumGL(deps)     a ball, on a cube of the skin's own
//   drumStiffness, drumSteps     pure: how long a step the skin's grid bears (test/drum.test.js)
//
// The skin's grid is its own because its step is tied to its cell: the fluid's grids change size with the picture.
// Its fold table is baked by the fluid's own program at that size. A frame is `steps` steps of the skin, one look
// at its mean swing (a picture of four texels, which every later pass reads: nothing is read back to the page), one
// pass that says what is shown of each cell, and one that paints the fluid's ink from that.

import { QUAD_VS, compileProgram, createFbo, createDoubleFbo, deleteFbo, deleteDoubleFbo } from './gl-utils.js';
import { MAX_FLUID_WALLS } from './domain-capacity.js';
import { buildFaceShader, SPHERE_CUBE_GLSL } from './fluid-sphere-shaders.js';
import {
  DRUM_BOW_FS, DRUM_STEP_FS, DRUM_MEAN_FS, DRUM_SHOWN_FS, DRUM_PAINT_FS,
  DRUM_BOW_S_SPEC, DRUM_STEP_S_SPEC, DRUM_SHOWN_S_SPEC, DRUM_PAINT_S_SPEC, drumMeanSphereFs,
  MAX_DRUM_SPOTS, MAX_DRUM_SPOTS_S, MAX_DRUM_TIPS,
} from './drum-shaders.js';

const TAU = 2 * Math.PI;

/** Of the 4 at which a step of the skin stops being stable, how much one step may use. */
export const DRUM_STEP_ROOM = 2.4;

/**
 * How stiff the skin's grid is on a piece of ground: `kap`, the most the grid's own −Δ can give (so a step dt is
 * stable while dt²·(c²·kap + κ²) + 2·dt·ν·kap ≤ 4), and `h`, its finest cell's length in the geometry's own measure.
 * `box` is the fluid's box of a hyperbolic piece ({ cx, cy, hx, hy }); a ball's grid is the cube's face of `res`.
 */
export function drumStiffness(domain, box, res) {
  const n = Math.max(2, res | 0);
  if (domain.kind === 'S') {
    // (a face's cell is narrowest at a corner of the cube; the step's neighbours stand one such width off)
    const d = (2 / n) * 0.5773502691896258;
    return { kap: 8 / (d * d), h: d, nu: 1, cell: [0, 0], G: [0, 0, 0] };
  }
  if (domain.kind === 'E') {
    const [ia, ib, ic, id] = domain.inv;
    const g11 = ia * ia + ib * ib, g12 = ia * ic + ib * id, g22 = ic * ic + id * id, r2 = n * n;
    const h = Math.min(Math.hypot(domain.e1[0], domain.e1[1]), Math.hypot(domain.e2[0], domain.e2[1])) / n;
    return { kap: (4 * g11 + 4 * g22 + 2 * Math.abs(g12)) * r2, h, nu: h, cell: [0, 0], G: [g11 * r2, g22 * r2, 0.5 * g12 * r2] };
  }
  const dzx = (2 * box.hx) / n, dzy = (2 * box.hy) / n, dz = Math.min(dzx, dzy);
  // (the disc's measure is least where the box comes nearest to the middle)
  const dx = Math.max(0, Math.abs(box.cx) - box.hx), dy = Math.max(0, Math.abs(box.cy) - box.hy);
  const lam = 2 / (1 - Math.min(dx * dx + dy * dy, 0.985));
  return { kap: (4 / (dzx * dzx) + 4 / (dzy * dzy)) / (lam * lam), h: dz * lam, nu: dz, cell: [1 / (dzx * dzx), 1 / (dzy * dzy)], G: [0, 0, 0] };
}

/**
 * The steps that carry the skin through `span` seconds of its own time: as few as are stable, at most `cap`. Where
 * the cap is too few, the steps are as long as is stable and the skin's time goes slower: { n, dt }.
 */
export function drumSteps(span, speed, mass, thick, stiff, cap) {
  const a = speed * speed * stiff.kap + mass * mass, b = 2 * thick * speed * stiff.h * stiff.kap;
  const longest = (-b + Math.sqrt(b * b + 4 * a * DRUM_STEP_ROOM)) / (2 * a);
  if (!(span > 0) || !(longest > 0)) return { n: 0, dt: 0 };
  const n = Math.max(1, Math.min(Math.max(1, cap | 0), Math.ceil(span / longest)));
  return { n, dt: Math.min(span / n, longest) };
}

const expKeep = (dt, tau) => Math.exp(-Math.max(0, dt) / Math.max(1e-3, tau));

/** The texels of the picture of the skin's means (drum-shaders.js, DRUM_MEAN_FS). */
const MEANS = 4;

// (the picture of the means, read back: for a check, never for the page's own work)
function readMeans(gl, fbo) {
  const px = new Float32Array(4 * MEANS);
  try {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.readPixels(0, 0, MEANS, 1, gl.RGBA, gl.FLOAT, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  } catch { return null; }
  return { bowed: [px[0], px[1], px[2]], moving: [px[4], px[5], px[6]], turn: [px[8], px[9]], one: px[10], bob: [px[12], px[13]] };
}

/** The rows that give a cusp's height at a place (l·p = 1 / y; fluid-veil.js), for every cusp of the piece. */
function tipRows(domain, out) {
  let n = 0;
  if (!domain || domain.kind !== 'H') return 0;
  if (Array.isArray(domain.tips) && domain.tips.length) {
    for (const l of domain.tips) { if (n >= MAX_DRUM_TIPS) break; out[3 * n] = l[0]; out[3 * n + 1] = l[1]; out[3 * n + 2] = l[2]; n++; }
    return n;
  }
  const cusps = Array.isArray(domain.allCusps) && domain.allCusps.length ? domain.allCusps : (domain.cusps || []);
  for (const c of cusps) {
    const F = c && c.Finv;
    if (!F || n >= MAX_DRUM_TIPS) continue;
    out[3 * n] = F[3] + F[6]; out[3 * n + 1] = F[4] + F[7]; out[3 * n + 2] = F[5] + F[8];
    n++;
  }
  return n;
}

// (what both skins hand the paint: the two tones, the sand, how much of the picture is the bowed figure)
function setInk(gl, u, tune, fr) {
  const set1 = (loc, x) => { if (loc != null) gl.uniform1f(loc, x); };
  const set3 = (loc, c) => { if (loc != null) gl.uniform3f(loc, c[0], c[1], c[2]); };
  if (u.uSlow != null) gl.uniform2f(u.uSlow, Math.cos(fr.slow || 0), Math.sin(fr.slow || 0));
  set1(u.uLockShow, Math.max(0, Math.min(1, fr.lock || 0)));
  set1(u.uShow, Math.max(0, Math.min(1, fr.show === undefined ? 1 : fr.show)));
  set1(u.uGain, tune.gain);
  set1(u.uBase, tune.base);
  set1(u.uSwing, tune.swing);
  set3(u.uInkA, fr.inkA);
  set3(u.uInkB, fr.inkB);
  set3(u.uSandCol, fr.sand);
  set1(u.uSand, tune.sand);
  set1(u.uSandK, tune.sandK);
  set1(u.uFloor, tune.floor);
}

/** The Drum on a flat or hyperbolic piece, beside the fluid's own grids. `ctx` is fluid-gl.js's. */
export function createDrumGL(ctx) {
  let progs = null, failed = false;
  let skin = null, fold = null, bow = null, shown = null, mean = null;
  let res = 0, shape = '', seq = -1, bowKey = '', phase = 0, blank = true, fresh = [1, 1];
  const spotBuf = new Float32Array(MAX_DRUM_SPOTS * 3), tipBuf = new Float32Array(MAX_DRUM_TIPS * 3);
  const last = { ready: false, res: 0, steps: 0, dt: 0, span: 0, slowed: false, frames: 0 };

  function free(gl) {
    if (skin) deleteDoubleFbo(gl, skin);
    for (const f of [fold, bow, shown]) if (f) deleteFbo(gl, f);
    skin = fold = bow = shown = null;
    res = 0;
  }

  function formatOf(gl) {
    // (a float picture to draw into: 32 bits where the fluid's fold tables have them, else 16; and 16 that can be
    // read between its cells, for what is shown)
    const lut = ctx.lutFmt;
    if (!ctx.simIsFloat || !lut) return null;
    return lut.internal === gl.RGBA32F
      ? { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT }
      : { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT };
  }

  function ensure(gl, d, want) {
    if (failed) return false;
    if (!progs) {
      try {
        const mk = (fs, label) => compileProgram(gl, QUAD_VS, fs, { label });
        progs = { bow: mk(DRUM_BOW_FS, 'drum bow'), step: mk(DRUM_STEP_FS, 'drum step'), mean: mk(DRUM_MEAN_FS, 'drum mean'), shown: mk(DRUM_SHOWN_FS, 'drum shown'), paint: mk(DRUM_PAINT_FS, 'drum paint') };
      } catch (err) {
        failed = true;
        last.error = String(err && err.message ? err.message : err);
        return false;
      }
    }
    const fmt = formatOf(gl), lut = ctx.lutFmt;
    if (!fmt) { failed = true; last.error = 'no float picture to draw into'; return false; }
    const sh = `${d.kind}${d.kind === 'E' && d.frieze ? 'f' : ''}`;
    if (!skin || res !== want || shape !== sh) {
      free(gl);
      const wrap = d.kind === 'E' ? [gl.REPEAT, d.frieze ? gl.CLAMP_TO_EDGE : gl.REPEAT] : gl.CLAMP_TO_EDGE;
      skin = createDoubleFbo(gl, want, want, fmt.internal, fmt.format, fmt.type, gl.NEAREST);
      bow = createFbo(gl, want, want, fmt.internal, fmt.format, fmt.type, gl.NEAREST);
      fold = createFbo(gl, want, want, lut.internal, lut.format, lut.type, gl.NEAREST);
      shown = createFbo(gl, want, want, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, wrap);
      if (!mean) mean = createDoubleFbo(gl, MEANS, 1, fmt.internal, fmt.format, fmt.type, gl.NEAREST);
      res = want; shape = sh; seq = -1; blank = true;
      ctx.setVp(0, 0);
    }
    if (seq !== ctx.domainSeq) {
      // (the skin's own fold table, by the fluid's program, at the skin's size)
      const p = ctx.bakeFoldP;
      if (!p) return false;
      gl.useProgram(p.prog);
      ctx.setDomainModeUniforms(p.u);
      gl.uniform1i(p.u.uWallCount, d.kind === 'E' ? 0 : Math.min(MAX_FLUID_WALLS, d.walls ? d.walls.length : 0));
      gl.uniform1i(p.u.uMaxFoldSteps, ctx.MAX_FOLD_STEPS);
      if (p.u.uInradiusCosh != null) gl.uniform1f(p.u.uInradiusCosh, ctx.inradiusCosh);
      gl.uniform1i(p.u.uRes, res);
      gl.uniform1i(p.u.uIsVel, 1);
      ctx.blit(fold.fbo, res, res);
      seq = ctx.domainSeq;
      bowKey = '';
    }
    if (blank) {
      gl.clearColor(0, 0, 0, 0);
      for (const t of [skin.read, skin.write, mean.read, mean.write]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.viewport(0, 0, t.w, t.h);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      ctx.setVp(0, 0);
      phase = 0; fresh = [1, 1]; blank = false;
    }
    return true;
  }

  function setGround(gl, u, d) {
    ctx.setDomainModeUniforms(u);
    if (u.uFrieze != null && d.kind !== 'E') gl.uniform1i(u.uFrieze, 0);
    if (u.uTipCount != null) {
      const n = tipRows(d, tipBuf);
      gl.uniform1i(u.uTipCount, n);
      if (n > 0 && u.uTip != null) gl.uniform3fv(u.uTip, tipBuf);
    }
  }

  function layBow(gl, d, fr) {
    const p = progs.bow, u = p.u;
    let n = 0;
    spotBuf.fill(0);
    for (const sp of fr.spots || []) {
      if (sp.kind === 'E') {
        if (n < MAX_DRUM_SPOTS) { spotBuf[3 * n] = sp.uv[0]; spotBuf[3 * n + 1] = sp.uv[1]; n++; }
      } else {
        for (const c of sp.copies || []) {
          const q = c.q || c;
          if (n >= MAX_DRUM_SPOTS) break;
          spotBuf[3 * n] = q[0]; spotBuf[3 * n + 1] = q[1]; spotBuf[3 * n + 2] = q[2]; n++;
        }
      }
    }
    gl.useProgram(p.prog);
    gl.uniform1i(u.uRes, res);
    setGround(gl, u, d);
    gl.uniform1i(u.uSpotCount, n);
    gl.uniform3fv(u.uSpot, spotBuf);
    gl.uniform1f(u.uRad2, Math.max(1e-8, fr.radius * fr.radius));
    ctx.blit(bow.fbo, res, res);
    last.spots = n;
  }

  /**
   * One picture's worth of the skin: `dt` seconds on the screen, `tune` the skin's numbers (drumEngine), `fr` what
   * the programme asks of it now (drumFrame). False where nothing was painted.
   */
  function frame(dt, tune, fr) {
    const gl = ctx.gl, d = ctx.currentDomain;
    if (!gl || !d || d.kind === 'S' || !tune || !fr) return false;
    if (fr.wipe) blank = true;                                // (a strike falls on a level skin)
    if (!ensure(gl, d, Math.max(32, Math.min(512, Math.round(tune.grid) || 192)))) return false;
    ctx.setPassState();
    const key = `${seq}|${fr.voice}|${fr.radius}`;
    if (key !== bowKey) { layBow(gl, d, fr); bowKey = key; }

    const stiff = drumStiffness(d, ctx.domainBox(d), res);
    const span = Math.max(0, dt) * Math.max(0, fr.haste);
    const plan = drumSteps(span, tune.speed, tune.mass, tune.thick, stiff, fr.steps > 0 ? fr.steps : tune.steps);
    const om = Math.max(1e-6, fr.omega);
    if (plan.n > 0) {
      const p = progs.step, u = p.u;
      gl.useProgram(p.prog);
      gl.uniform1i(u.uRes, res);
      setGround(gl, u, d);
      gl.uniform2f(u.uCell, stiff.cell[0], stiff.cell[1]);
      gl.uniform3f(u.uG, stiff.G[0], stiff.G[1], stiff.G[2]);
      gl.uniform1f(u.uDt, plan.dt);
      gl.uniform1f(u.uC2, tune.speed * tune.speed);
      gl.uniform1f(u.uK2, tune.mass * tune.mass);
      gl.uniform1f(u.uNu, tune.thick * tune.speed * stiff.nu);
      gl.uniform1f(u.uGamma, Math.max(0, fr.gamma));
      gl.uniform1f(u.uTakes, tune.takes);
      gl.uniform1f(u.uLock, Math.min(0.25, (plan.dt * om) / (TAU * Math.max(0.25, tune.lockSwings))));
      gl.uniform1i(u.uFold, fold.attach(1));
      gl.uniform1i(u.uBow, bow.attach(2));
      for (let i = 0; i < plan.n; i++) {
        gl.uniform1f(u.uForce, (fr.force || 0) * Math.sin(phase + 0.5 * om * plan.dt));
        gl.uniform1f(u.uKick, i === 0 ? (fr.kick || 0) : 0);
        phase = (phase + om * plan.dt) % TAU;
        gl.uniform2f(u.uPhase, Math.cos(phase), Math.sin(phase));
        gl.uniform1i(u.uSkin, skin.read.attach(0));
        ctx.blit(skin.write.fbo, res, res);
        skin.swap();
      }
    }
    if (fr.fresh) { if (fr.fresh[0]) fresh[0] = 1; if (fr.fresh[1]) fresh[1] = 1; }
    {
      const p = progs.mean, u = p.u;
      gl.useProgram(p.prog);
      gl.uniform1i(u.uRes, res);
      setGround(gl, u, d);
      gl.uniform1i(u.uSkin, skin.read.attach(0));
      gl.uniform1i(u.uFold, fold.attach(1));
      gl.uniform1i(u.uPrev, mean.read.attach(2));
      gl.uniform1f(u.uInvOm2, 1 / Math.max(1e-12, tune.omegaRef * tune.omegaRef));
      gl.uniform2f(u.uFresh, fresh[0], fresh[1]);
      gl.uniform3f(u.uKeep, expKeep(dt, tune.smooth), expKeep(dt, tune.release), expKeep(dt, tune.memory));
      ctx.blit(mean.write.fbo, MEANS, 1);
      mean.swap();
      fresh[0] = fresh[1] = 0;
    }
    {
      const p = progs.shown, u = p.u;
      gl.useProgram(p.prog);
      gl.uniform1i(u.uSkin, skin.read.attach(0));
      gl.uniform1i(u.uMean, mean.read.attach(1));
      gl.uniform1f(u.uFloor, tune.floor);
      gl.uniform1f(u.uHold, tune.hold);
      ctx.blit(shown.fbo, res, res);
    }
    {
      const p = progs.paint, u = p.u, R = ctx.DYE_RES;
      gl.useProgram(p.prog);
      gl.uniform1i(u.uRes, R);
      setGround(gl, u, d);
      gl.uniform1f(u.uSkinRes, res);
      gl.uniform1i(u.uShown, shown.attach(0));
      gl.uniform1i(u.uFoldDye, ctx.foldDyeFbo.attach(1));
      gl.uniform1i(u.uMean, mean.read.attach(2));
      setInk(gl, u, tune, fr);
      ctx.blit(ctx.dyeFbo.write.fbo, R, R);
      ctx.dyeFbo.swap();
    }
    last.ready = true; last.res = res; last.steps = plan.n; last.dt = plan.dt; last.span = span;
    last.slowed = plan.n * plan.dt < span * 0.999; last.frames++;
    return true;
  }

  /**
   * The skin's means as the passes have them: [mean, peak, peak of the last minute] of the bowed swing and of all
   * motion, the bowed swing's own phase with the part of the swing that is one standing wave, and the skin's bob.
   */
  function probe() {
    const gl = ctx.gl;
    if (!gl || !mean || !skin) return null;
    return readMeans(gl, mean.read.fbo);
  }

  return {
    frame,
    probe,
    /** The skin is level again at its next frame. */
    reset() { blank = true; bowKey = ''; },
    /** The context is gone, and every picture with it. */
    lost() { progs = null; skin = fold = bow = shown = mean = null; res = 0; seq = -1; bowKey = ''; blank = true; failed = false; last.ready = false; },
    stats: () => ({ ...last, failed }),
  };
}

// ---- a ball

function makeCube(gl, res, fmt, filter, width) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  for (let face = 0; face < 6; face++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, 0, fmt.internal, res, res, 0, fmt.format, fmt.type, null);
  const fbos = [];
  let whole = true;
  for (let p = 0; p < 6 / width; p++) {
    const fbo = gl.createFramebuffer(), bufs = [];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (let k = 0; k < width; k++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_CUBE_MAP_POSITIVE_X + p * width + k, tex, 0);
      bufs.push(gl.COLOR_ATTACHMENT0 + k);
    }
    gl.drawBuffers(bufs);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) whole = false;
    fbos.push(fbo);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
  return {
    tex, fbos, res, width, whole,
    attach(unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex); return unit; },
  };
}

function dropCube(gl, c) {
  if (!c) return;
  for (const f of c.fbos) gl.deleteFramebuffer(f);
  gl.deleteTexture(c.tex);
}

/**
 * The Drum on a ball, inside the ball's own engine (fluid-sphere-gl.js). `setPassState` and `blitCube` are that
 * engine's; the ink it paints into is the engine's cube `dye`, at the engine's own count of faces to a pass.
 */
export function createSphereDrumGL({ gl, setPassState, blitCube }) {
  let failed = false, kit = null, paints = new Map();
  let skinA = null, skinB = null, bow = null, shown = null, mean = null;
  let res = 0, bowKey = '', domKey = null, phase = 0, blank = true, fresh = [1, 1];
  const spotBuf = new Float32Array(MAX_DRUM_SPOTS_S * 3);
  const last = { ready: false, res: 0, steps: 0, dt: 0, span: 0, slowed: false, frames: 0 };

  // (the widest float picture the skin can have: 32 bits read between cells where the browser allows, at most three
  // faces to a pass (Apple's tiles hold 64 bytes a pixel); else 16 bits)
  function chooseKit() {
    const lin32 = !!gl.getExtension('OES_texture_float_linear') && !!gl.getExtension('EXT_color_buffer_float');
    const tries = [];
    if (lin32) for (const w of [3, 1]) tries.push({ fmt: { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT }, width: w });
    for (const w of [6, 3, 1]) tries.push({ fmt: { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }, width: w });
    const most = Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS) || 1, gl.getParameter(gl.MAX_COLOR_ATTACHMENTS) || 1);
    for (const t of tries) {
      if (t.width > most) continue;
      const c = makeCube(gl, 4, t.fmt, gl.LINEAR, t.width), ok = c.whole;
      dropCube(gl, c);
      if (ok) return t;
    }
    return null;
  }

  function ensure(want) {
    if (failed) return false;
    if (!kit) {
      try {
        const k = chooseKit();
        if (!k) throw new Error('no float cube to draw into');
        const mk = (spec) => compileProgram(gl, QUAD_VS, buildFaceShader(spec, k.width), { label: 'drum ball' });
        kit = { ...k, bowP: mk(DRUM_BOW_S_SPEC), stepP: mk(DRUM_STEP_S_SPEC), shownP: mk(DRUM_SHOWN_S_SPEC), meanP: compileProgram(gl, QUAD_VS, drumMeanSphereFs(SPHERE_CUBE_GLSL), { label: 'drum ball mean' }) };
      } catch (err) {
        failed = true;
        last.error = String(err && err.message ? err.message : err);
        return false;
      }
    }
    if (!skinA || res !== want) {
      for (const c of [skinA, skinB, bow, shown]) dropCube(gl, c);
      skinA = makeCube(gl, want, kit.fmt, gl.LINEAR, kit.width);
      skinB = makeCube(gl, want, kit.fmt, gl.LINEAR, kit.width);
      bow = makeCube(gl, want, kit.fmt, gl.LINEAR, kit.width);
      shown = makeCube(gl, want, { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }, gl.LINEAR, kit.width);
      if (!mean) mean = createDoubleFbo(gl, MEANS, 1, kit.fmt.internal, kit.fmt.format, kit.fmt.type, gl.NEAREST);
      res = want; blank = true; bowKey = '';
    }
    if (blank) {
      gl.clearColor(0, 0, 0, 0);
      for (const c of [skinA, skinB]) {
        gl.viewport(0, 0, c.res, c.res);
        for (const f of c.fbos) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clear(gl.COLOR_BUFFER_BIT); }
      }
      for (const t of [mean.read, mean.write]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, MEANS, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      phase = 0; fresh = [1, 1]; blank = false;
    }
    return true;
  }

  function draw(cube, prog) {
    gl.viewport(0, 0, cube.res, cube.res);
    for (let p = 0; p < cube.fbos.length; p++) {
      if (cube.width === 1) gl.uniform1i(prog.u.uFace, p);
      else if (cube.width === 3 && prog.u.uFaceBase != null) gl.uniform1i(prog.u.uFaceBase, p * 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cube.fbos[p]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /** One picture's worth of a ball's skin (see createDrumGL's frame). `dye`: the cube to paint, `dyeWidth` its faces to a pass. */
  function frame({ dt, tune, frame: fr, domain, dye, dyeWidth }) {
    if (!domain || !tune || !fr || !dye) return false;
    if (fr.wipe) blank = true;
    if (!ensure(Math.max(24, Math.min(256, Math.round(tune.grid) || 96)))) return false;
    setPassState();
    if (domKey !== (domain.key || '')) { domKey = domain.key || ''; bowKey = ''; }
    const key = `${domKey}|${fr.voice}|${fr.radius}`;
    if (key !== bowKey) {
      let n = 0;
      spotBuf.fill(0);
      for (const sp of fr.spots || []) {
        for (const c of sp.copies || []) {
          const q = c.q || c;
          if (n >= MAX_DRUM_SPOTS_S) break;
          spotBuf[3 * n] = q[0]; spotBuf[3 * n + 1] = q[1]; spotBuf[3 * n + 2] = q[2]; n++;
        }
      }
      const u = kit.bowP.u;
      gl.useProgram(kit.bowP.prog);
      gl.uniform1i(u.uRes, res);
      gl.uniform1i(u.uSpotCount, n);
      gl.uniform3fv(u.uSpot, spotBuf);
      gl.uniform1f(u.uRad2, Math.max(1e-8, fr.radius * fr.radius));
      draw(bow, kit.bowP);
      bowKey = key;
      last.spots = n;
    }
    const stiff = drumStiffness(domain, null, res);
    const span = Math.max(0, dt) * Math.max(0, fr.haste);
    const plan = drumSteps(span, tune.speed, tune.mass, tune.thick, stiff, fr.steps > 0 ? fr.steps : tune.steps);
    const om = Math.max(1e-6, fr.omega);
    if (plan.n > 0) {
      const u = kit.stepP.u;
      gl.useProgram(kit.stepP.prog);
      gl.uniform1i(u.uRes, res);
      gl.uniform1f(u.uDt, plan.dt);
      gl.uniform1f(u.uC2, tune.speed * tune.speed);
      gl.uniform1f(u.uK2, tune.mass * tune.mass);
      gl.uniform1f(u.uNu, tune.thick * tune.speed);
      gl.uniform1f(u.uGamma, Math.max(0, fr.gamma));
      gl.uniform1f(u.uLock, Math.min(0.25, (plan.dt * om) / (TAU * Math.max(0.25, tune.lockSwings))));
      gl.uniform1i(u.uBow, bow.attach(1));
      for (let i = 0; i < plan.n; i++) {
        gl.uniform1f(u.uForce, (fr.force || 0) * Math.sin(phase + 0.5 * om * plan.dt));
        gl.uniform1f(u.uKick, i === 0 ? (fr.kick || 0) : 0);
        phase = (phase + om * plan.dt) % TAU;
        gl.uniform2f(u.uPhase, Math.cos(phase), Math.sin(phase));
        gl.uniform1i(u.uSkin, skinA.attach(0));
        draw(skinB, kit.stepP);
        const t = skinA; skinA = skinB; skinB = t;
      }
    }
    if (fr.fresh) { if (fr.fresh[0]) fresh[0] = 1; if (fr.fresh[1]) fresh[1] = 1; }
    {
      const u = kit.meanP.u;
      gl.useProgram(kit.meanP.prog);
      gl.uniform1i(u.uSkin, skinA.attach(0));
      gl.uniform1i(u.uPrev, mean.read.attach(2));
      gl.uniform1f(u.uInvOm2, 1 / Math.max(1e-12, tune.omegaRef * tune.omegaRef));
      gl.uniform2f(u.uFresh, fresh[0], fresh[1]);
      gl.uniform3f(u.uKeep, expKeep(dt, tune.smooth), expKeep(dt, tune.release), expKeep(dt, tune.memory));
      gl.bindFramebuffer(gl.FRAMEBUFFER, mean.write.fbo);
      gl.viewport(0, 0, MEANS, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      mean.swap();
      fresh[0] = fresh[1] = 0;
    }
    {
      const p = kit.shownP, u = p.u;
      gl.useProgram(p.prog);
      gl.uniform1i(u.uRes, res);
      gl.uniform1i(u.uSkin, skinA.attach(0));
      gl.uniform1i(u.uMean, mean.read.attach(1));
      gl.uniform1f(u.uFloor, tune.floor);
      gl.uniform1f(u.uHold, tune.hold);
      draw(shown, p);
    }
    {
      let p = paints.get(dyeWidth);
      if (!p) { p = compileProgram(gl, QUAD_VS, buildFaceShader(DRUM_PAINT_S_SPEC, dyeWidth), { label: 'drum ball paint' }); paints.set(dyeWidth, p); }
      const u = p.u;
      gl.useProgram(p.prog);
      gl.uniform1i(u.uRes, dye.res);
      gl.uniform1f(u.uSkinRes, res);
      gl.uniform1i(u.uShown, shown.attach(0));
      gl.uniform1i(u.uMean, mean.read.attach(2));
      setInk(gl, u, tune, fr);
      blitCube(dye, p, dyeWidth);
    }
    last.ready = true; last.res = res; last.steps = plan.n; last.dt = plan.dt; last.span = span;
    last.slowed = plan.n * plan.dt < span * 0.999; last.frames++;
    return true;
  }

  function probe() {
    if (!mean || !skinA) return null;
    return readMeans(gl, mean.read.fbo);
  }

  return {
    frame,
    probe,
    reset() { blank = true; bowKey = ''; },
    dispose() {
      for (const c of [skinA, skinB, bow, shown]) dropCube(gl, c);
      if (mean) deleteDoubleFbo(gl, mean);
      skinA = skinB = bow = shown = mean = null;
      res = 0;
    },
    stats: () => ({ ...last, failed }),
  };
}
