// disc-cut.mjs — the old lines of D.draw that the painters' lane P1 (disc-cut) moved out of src/disc.js, as git has
// them at BASE (791c7f8, the spec's: docs/reports/refactor/design/spec-painters.md, section 3), each block between its
// marks cut by `node tools/lib/plan-proof.mjs cut src/disc.js:<lines> --base 791c7f8` and never edited by hand, inside a
// function of the names the lines leave free. The twins set them against what the lane made of them:
// test/disc-uhp-collar.test.js (step 2, seam f), test/pane-report.test.js (step 4, the lets' first values; step 5,
// D.blurInfo and D.lodState). The same text stands at aa7e4bf, the lane's base (test/disc-uhp-collar.test.js sets
// git's two texts side by side).

import { apply, mdot } from '../../src/hyp.js';

/** The commit the blocks are cut from. */
export const BASE = '791c7f8';
/** Each function's lines at BASE, as plan-proof's cutFaults takes them (name -> { from }). */
export const CUTS = Object.freeze({
  seamF: { from: 'src/disc.js:883-946' },
  drewAtFirst: { from: 'src/disc.js:70,73-78,87-88,442-443,456,462' },
  blurInfoOld: { from: 'src/disc.js:1210-1213' },
  lodStateOld: { from: 'src/disc.js:1215-1260' },
});
/** The same lines at the lane's base, aa7e4bf: the lines P1 moved (the test sets git's two texts side by side). */
export const AT_LANE_BASE = Object.freeze({
  commit: 'aa7e4bf',
  seamF: 'src/disc.js:887-950',
  drewAtFirst: 'src/disc.js:70,73-78,86-87,449-450,463,469',
  blurInfoOld: 'src/disc.js:1204-1207',
  lodStateOld: 'src/disc.js:1209-1254',
});

/**
 * Seam f as D.draw had it: the half-plane's collar radii, handed to `setUhpCollarForTiles` (here a stand-in the twin
 * hands, which keeps what it is handed). D.draw's own names come as they were: the options `o`, whether the chart is
 * the half-plane (`isUhp`), whether the pane is over the picture (`over`), the scene, its copies by feature (`byF`),
 * the number of features (`n`), the ribbon (`RIB`), whether a GL painter drew (`usedGL`), and the disc's cache.
 */
export function seamF({ o, isUhp, over, sc, byF, n, RIB, usedGL, uhpCollarInfoCache, setUhpCollarForTiles }) {
  //<<< src/disc.js:883-946
    if (o.kind === 'H' && isUhp && !over && sc && sc.tiles) {
      const hasWeave = !!(o.weave && o.weave.length);
      const cacheKey = (o.collar && o.collar.length ? o.collar : null) || (o.commas && o.commas.polys ? o.commas : null);
      if (cacheKey) {
        let info = uhpCollarInfoCache.get(cacheKey);
        if (!info || !info.complete || info.is2D !== !usedGL || info.hasWeave !== hasWeave) {
          const coneR = new Float64Array(n);
          const originR = new Float64Array(n);
          let maxR = 0.4;
          let complete = true;
          for (let f = 0; f < n; f++) {
            let rO = 0, rP = 0, ribF = RIB;
            const got = o.collar && o.collar[f];
            const strands = got ? (got.strands ? got : [got]) : null;
            let sample = byF[f] && byF[f].length ? byF[f][0] : null;
            if (!sample && sc.rims) {
              for (let ri = 0; ri < sc.rims.length; ri++) {
                if (sc.rims[ri] && sc.rims[ri].f === f) { sample = sc.rims[ri]; break; }
              }
            }
            if (strands && strands.length) {
              let maxZ = 1, maxChP = 1;
              for (let si = 0; si < strands.length; si++) {
                const poly = strands[si];
                if (!poly || !poly.length) continue;
                if (poly.rib > ribF) ribF = poly.rib;
                for (let pi = 0; pi < poly.length; pi++) {
                  const q = poly[pi];
                  if (!q) continue;
                  if (q[2] > maxZ) maxZ = q[2];
                  if (sample && sample.T && sample.p) {
                    const w = apply(sample.T, q);
                    const ch = -mdot(w, sample.p);
                    if (ch > maxChP) maxChP = ch;
                  }
                }
              }
              rO = Math.acosh(Math.max(1, maxZ));
              if (sample && sample.T && sample.p) {
                const dP = Math.acosh(Math.max(1, maxChP));
                rP = sample.port ? Math.max(dP, rO) : dP;
              } else {
                complete = false;
                rP = rO + 1.0;
              }
            }
            if (o.commas && o.commas.size && o.commas.size[f] > 0) {
              const cs = o.commas.size[f];
              if (cs > rP) rP = cs;
              if (cs > rO) rO = cs;
            }
            coneR[f] = rP;
            originR[f] = rO;
            const rUsed = (byF[f] && byF[f].length && !byF[f][0].port) ? rP : Math.max(rP, rO);
            if (rUsed > maxR) maxR = rUsed;
          }
          info = { maxR, coneR, originR, is2D: !usedGL, hasWeave, complete };
          uhpCollarInfoCache.set(cacheKey, info);
        }
        setUhpCollarForTiles(sc.tiles, info);
      } else if (hasWeave) {
        setUhpCollarForTiles(sc.tiles, { maxR: 0.5, coneR: null, originR: null, is2D: !usedGL, hasWeave: true });
      }
    }
  //>>>
}

/** The thirteen lets of createDisc as a disc began with them, under the names P1 step 4 gives them in `drew`. */
export function drewAtFirst() {
  //<<< src/disc.js:70
  let lastPatScale = 1.0;
  //>>>
  //<<< src/disc.js:73-78
  let lastUsedRimOnly = false;
  let lastRenderPath = '2d';
  let lastUnblurredMarks = false;
  let lastLod = 0;
  let lastDrsTier = 0;
  let lastCoarseCollar = false;
  //>>>
  //<<< src/disc.js:87-88
  let lastDomainOpts = null;
  let lastDomainInfo = null;
  //>>>
  //<<< src/disc.js:442-443
  let markStats = { n: {}, big: {}, dots: 0 };
  let pendingMarkStats = null;
  //>>>
  //<<< src/disc.js:456
  let shownRef = null;
  //>>>
  //<<< src/disc.js:462
  let commaStats = { round: 0, plain: 0, sizes: [], maxSpanFrac: 0 };
  //>>>
  return { renderPath: lastRenderPath, patScale: lastPatScale, usedRimOnly: lastUsedRimOnly, unblurredMarks: lastUnblurredMarks, lod: lastLod, drsTier: lastDrsTier, coarseCollar: lastCoarseCollar, domainOpts: lastDomainOpts, domainInfo: lastDomainInfo, markStats, pendingMarkStats, shownRef, commaStats };
}

/**
 * D.blurInfo as the disc had it, asked once: made of the folding pass's last answer (`lastDomainInfo`), whether the
 * globe's marks were drawn sharp over its shutter (`lastUnblurredMarks`), and chain-gl (a stand-in the twin hands).
 */
export function blurInfoOld({ lastDomainInfo, lastUnblurredMarks, chainGL }) {
  const D = {};
  //<<< src/disc.js:1210-1213
  D.blurInfo = () => {
    const base = lastDomainInfo || (chainGL && chainGL.isActive && chainGL.isActive() && chainGL.blurInfo ? chainGL.blurInfo() : { blurActive: false, blurTaps: 0, blurPasses: 0, drewCones: false, drsScale: 1.0, pxPerCss: 0 });
    return lastUnblurredMarks ? { ...base, unblurredMarks: true } : base;
  };
  //>>>
  return D.blurInfo();
}

/**
 * D.lodState as the disc had it, asked once: of what D.blurInfo answers (`blurInfo`, the twin's stand-in, asked
 * through D as the disc asked it) and the five lets it reads.
 */
export function lodStateOld({ blurInfo, lastRenderPath, lastPatScale, lastDrsTier, lastLod, lastCoarseCollar }) {
  const D = { blurInfo };
  //<<< src/disc.js:1215-1260
  D.lodState = () => {
    const bi = D.blurInfo() || {};
    const path = lastRenderPath || '2d';
    const reprojected = path === 'reproj';
    let drsScale = Number.isFinite(bi.drsScale) && bi.drsScale > 0 ? bi.drsScale : 1.0;
    if (path === '2d-blur' || path === '2d') {
      drsScale = Math.min(drsScale, Number.isFinite(lastPatScale) && lastPatScale > 0 ? lastPatScale : 1.0);
    }
    let ppt = +(1 / Math.max(0.1, drsScale)).toFixed(3);
    if (path === 'sphere-gl' && Number.isFinite(bi.ppt) && bi.ppt > 0) {
      ppt = +bi.ppt.toFixed(3);
    } else if (path === 'domain-gl') {
      if (Number.isFinite(bi.ppt) && bi.ppt > 0) {
        ppt = +Math.max(bi.ppt, 1 / Math.max(0.1, drsScale)).toFixed(3);
      } else if (Number.isFinite(bi.atlasPpt) && bi.atlasPpt > 0) {
        ppt = +Math.max(1 / bi.atlasPpt, 1 / Math.max(0.1, drsScale)).toFixed(3);
      }
    }
    const scale = +Math.min(1, Math.max(0.05, Math.min(drsScale, ppt > 1 ? 1 / ppt : 1))).toFixed(3);
    const domainStretched = path === 'domain-gl' && ppt > 1.15;
    const sphereStretched = path === 'sphere-gl' && ppt > 1.15;
    // The domain painter bakes the original curves once. A speed hint
    // alone changes neither its sampling nor the resolution of its target.
    const drsActive = drsScale < 0.985 || (path !== 'domain-gl' && (lastDrsTier > 0 || lastLod >= 0.25));
    const poolReduced = (path === '2d-blur' || path === '2d') && lastPatScale < 0.985;
    const causes = [];
    if (drsActive && !poolReduced) causes.push('drs');
    if (poolReduced) causes.push('2d-pool');
    const coarseCollar = lastCoarseCollar || (path !== 'domain-gl' && lastLod >= 0.25);
    if (coarseCollar) causes.push('coarse-collar');
    if (domainStretched) causes.push('domain-stretch');
    if (sphereStretched) causes.push('sphere-tex');
    if (reprojected) causes.push('reproj');
    const reduced = causes.length > 0;
    return {
      reduced,
      scale,
      ppt,
      drsTier: lastDrsTier | 0,
      coarseCollar,
      domainStretched,
      reprojected,
      renderPath: path,
      source: reduced ? causes.join(',') : 'full',
    };
  };
  //>>>
  return D.lodState();
}
