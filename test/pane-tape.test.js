// The pane's tape (tools/pane-tape.mjs, tools/lib/pane-tape.mjs, tools/lib/pane-cells.mjs), in three parts, one for
// each file as it came: the recorder (its canonical form; a short script of its own, played twice to one tape, that
// passes every setVisible of D.draw, each of which turned round it sees); the script (the same steps for a seed;
// two recordings of the quick runs are one tape); the command (the Clocks' block and D.draw found; what the spec asks
// to be written down is on the tape; each setVisible of D.draw turned round, and one put after the anchor's drop it
// came before, seen by the runs; D.draw cut into its four worlds by S/design/ps2_cut.mjs the same tape, and the five
// spoilings of that cut seen). Node only, each run in a thread of its own; about a minute on a busy machine.
// Since Mon 14 Dec 2026 (the review of plan/pane-tape, its musts M1 to M3) also: the probes after each run's tour, the
// same for a pane whatever the seed; a value a painter draws seen through the stand-ins (an argument of a call, a
// property's value, a point of a Path2D: spoiled copies of disc.js and disc-paint-2d.js on a script of the test's
// own); canUseChainGL's calls on the tape; and the command run as a lane runs it, whose exit code is the proof the
// painters' lanes give (a spoiled copy through --disc ends 1, the tree's own disc.js 0). Each of these was seen to
// fail on a copy of the tool blinded in the way it guards against (the review's TS1 to TS5).
// Since the second look of Mon 14 Dec 2026 (R2-M2), for five more ways of blinding the tool (TS8 to TS12): a value
// seen only in a try's arguments (the globe's phone rule) and one only in a pool's digest (the print under the pattern
// painted after it); page.js's block without what it writes on `o` for the Clocks, seen only at their sync line; the
// command's --disc of a value drawn and nothing else, and its --base, the painters' lanes' proof, against HEAD's own
// src/ with one value drawn otherwise, each ending 1 at a 2D digest line. And a tree named through a link (macOS's
// /tmp and /var) played through the hooks, as the tree is: it was not, and that --base test found it.
//
// CHANGES_NOTHING: the spoilings of D.draw (node tools/pane-tape.mjs --spoil) that leave the tape as it is, each with
// the reason it changes nothing the page does, or why no cell can tell it. The command reads this list from this
// file's text; a spoiling that lives and is not named here fails it.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { feed, createHasher, digestOf, textOf, label, countCanUse, CAN_USE_DEF } from '../tools/lib/pane-tape.mjs';
import { paneScript, probeSteps, RUNS, QUICK, PANES } from '../tools/lib/pane-cells.mjs';
import { runsOf, clocksBlockOf, drawSpanOf, spoilingsOfSpan, recordTree, playAll, firstDifference, textDigest } from '../tools/pane-tape.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(ROOT, 'tools', 'lib', 'pane-tape.mjs');
const CMD = path.join(ROOT, 'tools', 'pane-tape.mjs');
const DISC = fs.readFileSync(path.join(ROOT, 'src', 'disc.js'), 'utf8');
const PAINT2D = fs.readFileSync(path.join(ROOT, 'src', 'disc-paint-2d.js'), 'utf8');
/** A text with `from` put as `to`, where `from` is there exactly `times` times (else the test's spoiling is lost). */
function spoilText(text, from, to, times = 1) {
  assert.equal(text.split(from).length - 1, times, `the text to spoil is not where it was (${times} times): ${from}`);
  return text.split(from).join(to);
}
/**
 * The same by a pattern (`to` as String.replace takes it): for a text inside D.draw's worlds, which the painters'
 * lane P1 moves into functions of their own two spaces in (step 1) and whose thirteen lets it makes one record,
 * `drew` (step 4: lastPatScale is drew.patScale): the patterns take any indentation and either name, so that those
 * steps leave the spoilings where they find them. Asserts the pattern is there `times` times.
 */
function spoilAt(text, re, to, times = 1) {
  const all = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  assert.equal((text.match(all) || []).length, times, `the text to spoil is not where it was (${times} times): ${re}`);
  return text.replace(all, to);
}
/** The thirteen lets' names, as they are and as P1 step 4 names them in `drew`. */
const LET = (name) => `(?:last${name[0].toUpperCase()}${name.slice(1)}|drew\\.${name})`;

// (the text of D.draw the list is of: the first sixteen hex digits of its SHA-256, tools/pane-tape.mjs textDigest)
export const CHANGES_NOTHING_FOR = '6d1c044766cf61a9';
export const CHANGES_NOTHING = {
  "D.draw: || -> ?? #96": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #95": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 0 -> (-1) #69": "prep2DPool takes level 0 for every lod under 0.25 and every tier under 1 (disc.js:157): -1 is level 0 as 0 is",
  "D.draw: 0 -> (-1) #68": "prep2DPool takes level 0 for every lod under 0.25 and every tier under 1 (disc.js:157): -1 is level 0 as 0 is",
  "D.draw: 2 -> 3 #5": "the picture is hundreds of pixels wide and high: Math.max with 1, 2 or 3 never takes the floor",
  "D.draw: 2 -> 1 #5": "the picture is hundreds of pixels wide and high: Math.max with 1, 2 or 3 never takes the floor",
  "D.draw: 2 -> 3 #4": "the picture is hundreds of pixels wide and high: Math.max with 1, 2 or 3 never takes the floor",
  "D.draw: 2 -> 1 #4": "the picture is hundreds of pixels wide and high: Math.max with 1, 2 or 3 never takes the floor",
  "D.draw: >= -> > #7": "differs only at a travel of exactly 1.5 px, which no frame of the tape has (its motions stand 0.05 px on either side of it): a tie at the onset",
  "D.draw: >= -> > #6": "differs only at a travel of exactly 1.5 px, which no frame of the tape has (its motions stand 0.05 px on either side of it): a tie at the onset",
  "D.draw: 0 -> (-1) #65": "a motion with no exposure (open 0) travels 0 px, so the 1.5 px onset is never passed either way",
  "D.draw: > -> >= #25": "a motion with no exposure (open 0) travels 0 px, so the 1.5 px onset is never passed either way",
  "D.draw: '' -> '~' #7": "no rim key is '~' or '': the next draw's key differs from either, and a key is only ever compared with one made the same way",
  "D.draw: 1 -> 2 #9": "the plane's rim is kept only when GL drew (usedGL), which the pane never tries with the pane over it (`!over`): `over ? 1 : 0` is always 0 there",
  "D.draw: 1 -> 0 #9": "the plane's rim is kept only when GL drew (usedGL), which the pane never tries with the pane over it (`!over`): `over ? 1 : 0` is always 0 there",
  "D.draw: || -> ?? #93": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #91": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #90": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #89": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #88": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: > -> >= #20": "a tie changes no maximum: > and >= keep the same largest radius",
  "D.draw: 0 -> 1 #55": "NOT TOLD: differs where a feature has one copy in the half-plane (byF[f][1] is undefined: reading its port throws) or copies of two kinds: in the tape each feature with a copy there has more than one, none with a port; the page's scenes (page-scene.js) have cones with ports. P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: && -> || #173": "NOT TOLD: differs for a feature with no copy in the half-plane, sampled by a rim nearer than its strands reach (rP < rO): in the tape such a feature has no sample (pattern.js's scenes have no rims), so rP = rO + 1 and the two agree; on the page a rim (page-scene.js) can make them differ. P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: > -> >= #19": "a tie changes no maximum: > and >= keep the same largest radius",
  "D.draw: > -> >= #18": "a tie changes no maximum: > and >= keep the same largest radius",
  "D.draw: 0 -> (-1) #54": "a comma of size 0 (or more than -1) raises neither radius: `if (cs > rP)` holds for no size at or under the radii already found",
  "D.draw: > -> >= #17": "a comma of size 0 (or more than -1) raises neither radius: `if (cs > rP)` holds for no size at or under the radii already found",
  "D.draw: && -> || #172": "the page always hands commas (EMPTY_COMMAS at least) with a list of sizes: where the test now passes for a feature with no size, its size is undefined or 0 and raises neither radius",
  "D.draw: && -> || #171": "the page always hands commas (EMPTY_COMMAS at least) with a list of sizes: where the test now passes for a feature with no size, its size is undefined or 0 and raises neither radius",
  "D.draw: Math.max -> Math.min #4": "NOT TOLD: the branch of a feature sampled by a copy with a port: pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) adds the rows, cusps and corners as cones with `port`. P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: 1 -> 0 #8": "acosh is taken of Math.max(1, ...): a start or a floor of 0 for the largest z or chord is lifted to 1, as every point of the hyperboloid has z >= 1 and every chord >= 1",
  "D.draw: 1 -> 0 #7": "acosh is taken of Math.max(1, ...): a start or a floor of 0 for the largest z or chord is lifted to 1, as every point of the hyperboloid has z >= 1 and every chord >= 1",
  "D.draw: > -> >= #16": "a tie changes no maximum: > and >= keep the same largest radius",
  "D.draw: > -> >= #15": "a tie changes no maximum: > and >= keep the same largest radius",
  "D.draw: < -> <= #4": "a strand or a point past the last is undefined and skipped (`if (!poly || !poly.length) continue`, `if (!q) continue`)",
  "D.draw: 0 -> 1 #53": "NOT TOLD: differs only where a strand's first point lies farther out than all its others, from the origin or from the copy the feature is sampled by; in the collars and scenes of the tape no first point does. P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: 0 -> (-1) #53": "an index of -1 reads nothing: the strand, the point or the rim is undefined there and skipped, and Float64Array keeps no entry at -1",
  "D.draw: > -> >= #14": "ribF is never read: seam f computes it and hands nothing of it on (disc.js:894, :908): seen, left as it is",
  "D.draw: > -> < #14": "ribF is never read: seam f computes it and hands nothing of it on (disc.js:894, :908): seen, left as it is",
  "D.draw: if turned round #64": "ribF is never read: seam f computes it and hands nothing of it on (disc.js:894, :908): seen, left as it is",
  "D.draw: || -> ?? #87": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> && #105": "no strand of a collar is null or empty, so the test is false either way and the loop goes on as before",
  "D.draw: < -> <= #3": "a strand or a point past the last is undefined and skipped (`if (!poly || !poly.length) continue`, `if (!q) continue`)",
  "D.draw: 0 -> (-1) #52": "an index of -1 reads nothing: the strand, the point or the rim is undefined there and skipped, and Float64Array keeps no entry at -1",
  "D.draw: 1 -> 0 #6": "acosh is taken of Math.max(1, ...): a start or a floor of 0 for the largest z or chord is lifted to 1, as every point of the hyperboloid has z >= 1 and every chord >= 1",
  "D.draw: 1 -> 0 #5": "acosh is taken of Math.max(1, ...): a start or a floor of 0 for the largest z or chord is lifted to 1, as every point of the hyperboloid has z >= 1 and every chord >= 1",
  "D.draw: === -> !== #44": "NOT TOLD: seam f samples a feature with no cone in the half-plane by its rim (sc.rims): pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) makes rims from the scene's edges (f* and the surfaces with funnels or boundaries). P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: && -> || #165": "NOT TOLD: seam f samples a feature with no cone in the half-plane by its rim (sc.rims): pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) makes rims from the scene's edges (f* and the surfaces with funnels or boundaries). P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: if turned round #61": "NOT TOLD: seam f samples a feature with no cone in the half-plane by its rim (sc.rims): pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) makes rims from the scene's edges (f* and the surfaces with funnels or boundaries). P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: < -> > #2": "NOT TOLD: seam f samples a feature with no cone in the half-plane by its rim (sc.rims): pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) makes rims from the scene's edges (f* and the surfaces with funnels or boundaries). P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: < -> <= #2": "NOT TOLD: seam f samples a feature with no cone in the half-plane by its rim (sc.rims): pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) makes rims from the scene's edges (f* and the surfaces with funnels or boundaries). P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: 0 -> 1 #51": "NOT TOLD: seam f samples a feature with no cone in the half-plane by its rim (sc.rims): pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) makes rims from the scene's edges (f* and the surfaces with funnels or boundaries). P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: 0 -> (-1) #51": "an index of -1 reads nothing: the strand, the point or the rim is undefined there and skipped, and Float64Array keeps no entry at -1",
  "D.draw: ! dropped #148": "NOT TOLD: seam f samples a feature with no cone in the half-plane by its rim (sc.rims): pattern.js's hyperbolic scenes, which the tape hands the pane, have none; the page's own (page-scene.js buildSceneForCurrent) makes rims from the scene's edges (f* and the surfaces with funnels or boundaries). P1 step 2's twin is its proof, over scenes made as page-scene.js makes them",
  "D.draw: && -> || #163": "byF[f] is always a list: a feature with no copy gives undefined in the place of null, which every later test takes alike",
  "D.draw: < -> <= #1": "a feature past the last (f = n) adds nothing: its strands, cones and commas are undefined, its radius 0, and coneR and originR (Float64Array(n)) keep no entry at n",
  "D.draw: 0 -> (-1) #47": "an index of -1 reads nothing: the strand, the point or the rim is undefined there and skipped, and Float64Array keeps no entry at -1",
  "D.draw: || -> ?? #86": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: && -> || #150": "where GL drew by the folding pass lastDomainInfo is set and the right side is not read; where chain-gl drew, chainGL is there",
  "D.draw: || -> ?? #82": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #81": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #80": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #79": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #78": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #77": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #76": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: >= -> > #5": "differs only at a travel of exactly 1.5 px, which no frame of the tape has (its motions stand 0.05 px on either side of it): a tie at the onset",
  "D.draw: >= -> > #4": "differs only at a travel of exactly 1.5 px, which no frame of the tape has (its motions stand 0.05 px on either side of it): a tie at the onset",
  "D.draw: 1.5 -> 1.4 #2": "withZoomStep gives a zoom's travel only when it is 1.5 px or more (disc.js:484): it is never between 1.4 and 1.5",
  "D.draw: >= -> > #3": "differs only at a zoom step of exactly 1.5 px (withZoomStep gives none under it), which no frame of the tape has: a tie at the onset",
  "D.draw: 0 -> 1 #40": "withZoomStep gives a zoom's travel only when it is 1.5 px or more: where there is none, 1 or -1 is under the onset as 0 is",
  "D.draw: 0 -> (-1) #40": "withZoomStep gives a zoom's travel only when it is 1.5 px or more: where there is none, 1 or -1 is under the onset as 0 is",
  "D.draw: || -> ?? #69": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 0 -> (-1) #39": "a motion with no exposure (open 0) travels 0 px, so the 1.5 px onset is never passed either way",
  "D.draw: > -> >= #8": "a motion with no exposure (open 0) travels 0 px, so the 1.5 px onset is never passed either way",
  "D.draw: || -> ?? #64": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #63": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #62": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #61": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #60": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #59": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #58": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #57": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: false -> true #25": "the 2D painter reads glWeave and glCommas only beside usedGL (disc-paint-2d.js:478, :582), and they keep their first value only where GL drew nothing (usedGL false) or the folding pass drew, which takes no weave and sets glCommas itself",
  "D.draw: false -> true #24": "the 2D painter reads glWeave and glCommas only beside usedGL (disc-paint-2d.js:478, :582), and they keep their first value only where GL drew nothing (usedGL false) or the folding pass drew, which takes no weave and sets glCommas itself",
  "D.draw: 0 -> (-1) #33": "prep2DPool takes level 0 for every lod under 0.25 and every tier under 1 (disc.js:157): -1 is level 0 as 0 is",
  "D.draw: 0 -> (-1) #32": "prep2DPool takes level 0 for every lod under 0.25 and every tier under 1 (disc.js:157): -1 is level 0 as 0 is",
  "D.draw: >= -> > #2": "differs only at a travel of exactly 1.5 px, which no frame of the tape has (its motions stand 0.05 px on either side of it): a tie at the onset",
  "D.draw: 0 -> 1 #31": "the ring's travel is 0 where it cannot blur; 1 or -1 there is under the 1.5 px onset too",
  "D.draw: 0 -> (-1) #31": "the ring's travel is 0 where it cannot blur; 1 or -1 there is under the 1.5 px onset too",
  "D.draw: 0 -> (-1) #30": "a motion with no exposure (open 0) travels 0 px, so the 1.5 px onset is never passed either way",
  "D.draw: > -> >= #7": "a motion with no exposure (open 0) travels 0 px, so the 1.5 px onset is never passed either way",
  "D.draw: 1.0 -> 1.1 #6": "patScale is read only after the ring's shutter sets it from the pool (disc.js:757): its first value is never read",
  "D.draw: 1.0 -> 0.9 #6": "patScale is read only after the ring's shutter sets it from the pool (disc.js:757): its first value is never read",
  "D.draw: '' -> '~' #6": "no rim key is '~' or '': the next draw's key differs from either, and a key is only ever compared with one made the same way",
  "D.draw: '' -> '~' #5": "no rim key is '~' or '': the next draw's key differs from either, and a key is only ever compared with one made the same way",
  "D.draw: false -> true #17": "the folded flat chart drops the sharp anchor (disc.js:714), so canReprojectGL is false either way, and the page reprojects only the hyperbolic plane",
  "D.draw: && -> || #78": "the page always hands commas (EMPTY_COMMAS at least), so o.commas is there and the polys are read the same; a draw with none at all on a folded flat chart would throw",
  "D.draw: && -> || #64": "on the page the folding pass exists only beside chain-gl (ensureDomainGLPass makes it from chain-gl's context; D.setDomainGLPass has no caller): chainGL is never null where the folded chart is drawn",
  "D.draw: && -> || #63": "on the page the folding pass exists only beside chain-gl (ensureDomainGLPass makes it from chain-gl's context; D.setDomainGLPass has no caller): chainGL is never null where the folded chart is drawn",
  "D.draw: true -> false #4": "both ways on from here return before drewProjGL is read (disc.js:736, :742)",
  "D.draw: || -> ?? #50": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #49": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #48": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #47": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #46": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #45": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #44": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #43": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 0 -> (-1) #18": "euclid-draw.js reads the level gap only where it is more than 0 (`levelGap > 0`, :1003): -1 is no gap, as 0 is",
  "D.draw: || -> ?? #41": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #40": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #39": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #38": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #37": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #36": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #35": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #34": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #33": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> && #42": "the projected painter reads the mark units only through unitOf (euclid-draw.js), and a flat surface's units are MARK_UNIT (marks.js markUnits; so for every flat surface of the tape: *632, 2222, the friezes, 4*2, the rosettes; and every flat surface at its own shape, 28 computed by the second look), its copies standing far enough apart: the units or none give the same marks. NOT TOLD: a flat surface stretched by a slider until its copies stand within 0.64 units would tell them apart; no cell plays one",
  "D.draw: || -> ?? #32": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #31": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> && #40": "the page hands no mirrorInk to a flat chart's draw: the painter is handed nothing either way (undefined or null) and asks only whether there is one",
  "D.draw: || -> && #39": "draw2 always hands the model, whose st has a view: the scene's view and null after it are never reached",
  "D.draw: && -> || #54": "draw2 always hands the model, whose st has a view: the scene's view and null after it are never reached",
  "D.draw: || -> ?? #30": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #29": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #28": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #27": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #26": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #25": "a scene always has its lines (pattern.js scene, page-loop.js makeEmptyScene): with the marks off the right side is false either way",
  "D.draw: || -> ?? #23": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #22": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #21": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: && -> || #42": "the colours are empty only in the Fluid's bare draw (page-loop.js:577-585), whose names and collar are empty too: n is 0 either way",
  "D.draw: '' -> '~' #4": "no rim key is '~' or '': the next draw's key differs from either, and a key is only ever compared with one made the same way",
  "D.draw: '' -> '~' #2": "no rim key is '~' or '': the next draw's key differs from either, and a key is only ever compared with one made the same way",
  "D.draw: 'globe' -> 'globe~' #1": "the sphere's painter does not read G for the globe (disc-paint-sphere.js computeSphereGLMarkStats projects the globe by its view): G or none, the same marks",
  "D.draw: || -> ?? #18": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #17": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> && #19": "the page keeps its zoom within the disc's own clamp (page.js clampPatZoom: 0.35 to 8, 32 on the hyperbolic plane), so the head's D.setZoom(o.zoom) has just made D.zoom equal o.zoom",
  "D.draw: || -> ?? #16": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #15": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 9999 -> 9998 #4": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: 9999 -> 10000 #4": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: || -> ?? #14": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> && #16": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: 9999 -> 9998 #3": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: 9999 -> 10000 #3": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: || -> ?? #13": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 9999 -> 9998 #2": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: 9999 -> 10000 #2": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: || -> ?? #11": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> && #13": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: 9999 -> 9998 #1": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: 9999 -> 10000 #1": "a screen and a window always have a size: the fallback 9999 is never taken",
  "D.draw: || -> ?? #10": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 'projdisc' -> 'projdisc~' #1": "normSphereChart keeps 'projdisc' and 'lambert' as they are (sphere-chart.js): the special case and the normalising give the same chart for every name the page hands",
  "D.draw: || -> ?? #2": "normSphereChart keeps 'projdisc' and 'lambert' as they are (sphere-chart.js), so the chart is the same whichever way the test goes",
  "D.draw: if turned round #1": "the flat subtype is read only when a flat surface is drawn, and the page sets it at each load of one (page.js load: D.setEuclidSubtype) and hands the same in each of its draws: a draw that sets it again, or one of another kind that sets it to 'wallpaper' (the next load sets it back), changes no picture",
  "D.draw: !== -> === #1": "the flat subtype is read only when a flat surface is drawn, and the page sets it at each load of one (page.js load: D.setEuclidSubtype) and hands the same in each of its draws: a draw that sets it again, or one of another kind that sets it to 'wallpaper' (the next load sets it back), changes no picture",
  "D.draw: && -> || #2": "only a flat surface's draw hands a flat chart's name in `chart` (draw2 hands a hyperbolic chart's for H, none for S and B)",
  "D.draw: === -> !== #4": "normSphereChart keeps 'projdisc' and 'lambert' as they are (sphere-chart.js): the special case and the normalising give the same chart for every name the page hands",
  "D.draw: || -> && #2": "normSphereChart keeps 'projdisc' and 'lambert' as they are (sphere-chart.js): the special case and the normalising give the same chart for every name the page hands",
  "D.draw: === -> !== #5": "normSphereChart keeps 'projdisc' and 'lambert' as they are (sphere-chart.js): the special case and the normalising give the same chart for every name the page hands",
  "D.draw: 'lambert' -> 'lambert~' #1": "normSphereChart keeps 'projdisc' and 'lambert' as they are (sphere-chart.js): the special case and the normalising give the same chart for every name the page hands",
  "D.draw: ?: turned round #3": "normSphereChart keeps 'projdisc' and 'lambert' as they are (sphere-chart.js): the special case and the normalising give the same chart for every name the page hands",
  "D.draw: 0 -> (-1) #4": "draw2 and the Fluid's bare draw hand a finite uhpAngle always (chart.js defaultUhpAngle): Number.isFinite never fails",
  "D.draw: 0 -> 1 #4": "draw2 and the Fluid's bare draw hand a finite uhpAngle always (chart.js defaultUhpAngle): Number.isFinite never fails",
  "D.draw: 0 -> (-1) #5": "draw2 hands a level of detail from 0 to 1 (the governor's lod): the clamps at -1, 2 and the default -1 (clamped to 0) give the same level",
  "D.draw: 1 -> 2 #1": "draw2 hands a level of detail from 0 to 1 (the governor's lod): the clamps at -1, 2 and the default -1 (clamped to 0) give the same level",
  "D.draw: || -> ?? #3": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 0 -> (-1) #6": "draw2 hands a level of detail from 0 to 1 (the governor's lod): the clamps at -1, 2 and the default -1 (clamped to 0) give the same level",
  "D.draw: || -> ?? #4": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #5": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: 'S' -> 'S~' #1": "activeChartKey only names the chart for withZoomStep, which never gives a sphere a step (zoomShuts is false) and also compares the frame's model, never one of another kind",
  "D.draw: && -> || #10": "a zoom's step is read only on the plane (effMotion, disc.js:796, :834-837): a projected chart, the sphere and the bad orbifold never read it, and withZoomStep keeps the frame alike either way",
  "D.draw: || -> ?? #8": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: || -> ?? #9": "`x || d` and `x ?? d` differ only where x is 0, '', false or NaN; here x is a list, an object, a positive number or nothing whenever the page hands it",
  "D.draw: false -> true #4": "the bad orbifold and the sphere read no tags, and set them again at every draw; the next draw of another kind follows a load, which sets the names afresh (D.resetNames)",
  "D.draw: '' -> '~' #1": "no rim key is '~' or '': the next draw's key differs from either, and a key is only ever compared with one made the same way",
  "D.draw: false -> true #7": "the bad orbifold and the sphere read no tags, and set them again at every draw; the next draw of another kind follows a load, which sets the names afresh (D.resetNames)",
  "D.draw: && -> || #11": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: || -> && #11": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 1 -> 0 #2": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 1 -> 2 #2": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> (-1) #8": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> 1 #8": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> (-1) #9": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> 1 #9": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> (-1) #10": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> 1 #10": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 1 -> 0 #3": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 1 -> 2 #3": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> (-1) #11": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> 1 #11": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> (-1) #12": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> 1 #12": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> (-1) #13": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 0 -> 1 #13": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 1 -> 0 #4": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: 1 -> 2 #4": "the sphere's draws always hand sphereView (m.st.view): the fallbacks are never taken",
  "D.draw: && -> || #12": "the sphere is always handed its colours, one a feature (draw2, the Fluid's bare draw): `o.colors.length` is never 0, so the test goes the same way",
  "D.draw: 'undefined' -> 'undefined~' #1": "the window and the screen are there in every page: typeof never answers undefined, nor its spoiled word",
  "D.draw: 'undefined' -> 'undefined~' #2": "the window and the screen are there in every page: typeof never answers undefined, nor its spoiled word",
};

// (a deep comparison of tapes or scripts is asked through isDeepStrictEqual, with a message of its own: assert's own
// message for a failure would set two scripts of a thousand steps side by side, which took the process past the
// memory it had and it was killed (SIGKILL) when the probes were dropped, the review's TS7, on Mon 14 Dec 2026)

// ---------------------------------------------------------------------------------------------------- the recorder

/** One recording in a thread of its own (the recorder's worker body): { ok, lines, throws, seen, error }. */
function play(job) {
  return new Promise((resolve) => {
    const w = new Worker(LIB, { workerData: { paneTape: job } });
    w.once('message', (m) => { w.terminate(); resolve(m); });
    w.once('error', (e) => resolve({ ok: false, error: String((e && e.stack) || e) }));
  });
}

test('the canonical form: keys sorted, numbers exact, -0 kept, an object met again by where it was first met, labels', () => {
  const h = (v) => { const x = createHasher(); feed(x, v); return x.hex(); };
  assert.equal(h({ a: 1, b: 2 }), h({ b: 2, a: 1 }));
  assert.notEqual(h({ a: 0 }), h({ a: -0 }));
  assert.notEqual(h(0.1 + 0.2), h(0.3));
  assert.notEqual(h([1, 2]), h([2, 1]));
  const strands = Object.assign([[0, 0, 1]], { look: 'mail' }), other = Object.assign([[0, 0, 1]], { look: 'fill' });
  assert.notEqual(h(strands), h(other), 'an array\'s other keys are part of it');
  const loop = { x: 1 }; loop.self = loop;
  assert.match(digestOf(loop), /^#[0-9a-f]{16}$/);
  const shared = { p: [1, 2] };
  assert.notEqual(h({ a: shared, b: shared }), h({ a: shared, b: { p: [1, 2] } }), 'the same object twice is told from two alike');
  const named = label({ big: new Array(1000).fill(0) }, 'model:x');
  assert.equal(textOf({ m: named }), '{m:@model:x}');
  assert.equal(textOf(new Set([1])), digestOf(new Set([1])));
  assert.notEqual(digestOf(new Set([1, 2])), digestOf(new Set([2, 1])), 'a Set in its order');
  assert.notEqual(digestOf(new Float64Array([0.1])), digestOf(new Float64Array([0.1 + 1e-16])));
  assert.equal(textOf({ b: [1, 'x', null, undefined, true], a: -0 }), '{a:-0,b:[1,"x",null,undefined,true]}');
});

// A script of the recorder's own: each world of D.draw and each painter's answer in turn, so that every setVisible
// of D.draw is passed (lines of 791c7f8: 550 the bad orbifold, 615 the globe in 2D, 646 the Fluid, 715 the projected
// chart folded, 762 the ring's shutter, 768 the ring's refused shutter with a print under it, 775 the projected chart
// in 2D, 818 the plane folded, 1023 the plane in 2D, 1058 the plane's refused shutter).
const OK = { ready: true, strands: { draw: true, anchor: true, cones: true, lines: true, segs: true, ideal: true }, blur: { reach: true, draw: true }, mesh: { reach: true, draw: true, marks: {} }, sphere: { draw: true }, reproj: { draw: true }, pass: { ready: true, can: true, draw: true, info: { cones: true, lines: true, segs: true } }, clocks: {} };
const NO = { ready: true, strands: { draw: false }, blur: { reach: true, draw: false }, mesh: { reach: true, draw: false }, sphere: { draw: false }, reproj: { draw: false }, pass: { ready: true, can: false, draw: false, reason: 'bake-failed' }, clocks: {} };
const step = (op, v, a, dt = 16.667) => ({ op, v, a, dt, label: `${op} ${v.sig} ${v.chart}`, readMarks: true });
export const RECORDER_SCRIPT = Object.freeze({
  seed: 7,
  pane: { W: 900, H: 700, dpr: 2, screen: [1440, 900], inner: [1440, 860], coarse: false },
  steps: [
    step('load', { sig: '3333', chart: 'disc' }, OK, 300),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, OK),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, OK),
    step('reproject', { sig: '3333', chart: 'disc', motion: 'none' }, OK),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true, motion: 'big' }, { ...OK, pass: NO.pass }),
    step('draw', { sig: '3333', chart: 'disc', print: 'odd', marks: true, motion: 'big' }, NO),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, { ...NO, ready: false }),
    step('draw', { sig: '3333', chart: 'uhp', print: 'chain', fluid: true }, OK),
    step('load', { sig: '532', chart: 'globe' }, OK, 300),
    step('draw', { sig: '532', chart: 'globe', canon: true, marks: false }, OK),
    step('draw', { sig: '532', chart: 'globe', canon: true }, NO),
    step('load', { sig: '*632', chart: 'proj' }, OK, 300),
    step('draw', { sig: '*632', chart: 'proj', print: 'none', marks: true }, OK),
    step('draw', { sig: '*632', chart: 'proj', print: 'none' }, NO),
    step('load', { sig: '*22∞', chart: 'ring' }, OK, 300),
    step('draw', { sig: '*22∞', chart: 'ring', print: 'none', motion: 'turn' }, { ...OK, pass: NO.pass }),
    step('draw', { sig: '*22∞', chart: 'ring', fluid: true, under: 'paint', motion: 'turn' }, NO),
    step('load', { sig: '23', chart: 'disc' }, OK, 300),
    step('draw', { sig: '23', chart: 'disc' }, OK),
  ],
});

test('the recorder: its own script played twice in two threads is one tape, and it writes the tries, the clears and the readers', async () => {
  const one = await play({ root: ROOT, script: RECORDER_SCRIPT });
  const two = await play({ root: ROOT, script: RECORDER_SCRIPT });
  assert.ok(one.ok, one.error);
  assert.equal(one.throws, 0, 'a step threw on the unspoiled tree');
  assert.ok(isDeepStrictEqual(two.lines, one.lines), `two recordings of the recorder's script differ: ${JSON.stringify(firstDifference(one.lines, two.lines, 2))}`);
  const has = (re) => one.lines.some((l) => re.test(l));
  for (const re of [/^try folding #/, /^try strands-gl #/, /^try 2d-blur #/, /^try sphere-gl #/, /^try reproj #/, /^-> drew$/, /^-> no/, /^make folding pass$/,
    /^vis 0$/, /^vis 1$/, /^anchor drop$/, /^clear c2 /, /^clear pool\d /, /^image pool\d -> c2 /, /^under paint ctx:pool0$/, /^now$/, /^read path /, /^read marks #/]) assert.ok(has(re), `no line ${re}`);
});

/** D.draw's text in disc.js, by its first and last lines (the command finds it by its braces: drawSpanOf). */
function drawSpanOfText(text) {
  const from = text.indexOf('\n  D.draw = (o) => {\n') + 1, to = text.indexOf('\n  };\n', from) + 5;
  return { from, to };
}

test('the recorder sees each setVisible of D.draw turned round, on its own script', async () => {
  const clean = (await play({ root: ROOT, script: RECORDER_SCRIPT })).lines;
  const span = drawSpanOfText(DISC);
  const sites = [...DISC.slice(span.from, span.to).matchAll(/setVisible\((true|false)\)/g)].map((m) => span.from + m.index);
  assert.equal(sites.length, 10, `${sites.length} setVisible in D.draw`);
  const res = await Promise.all(sites.map((at) => {
    const was = /setVisible\((true|false)\)/.exec(DISC.slice(at))[1];
    return play({ root: ROOT, script: RECORDER_SCRIPT, discText: DISC.slice(0, at) + `setVisible(${was === 'true' ? 'false' : 'true'})` + DISC.slice(at + `setVisible(${was})`.length), against: clean });
  }));
  res.forEach((r, i) => assert.ok(r.seen, `setVisible at line ${DISC.slice(0, sites[i]).split('\n').length} turned round: the tape did not see it (${r.error || 'the same tape'})`));
});

// A script of the test's own for the values a painter draws: the hyperbolic plane's rim laid in the light theme and
// then in the dark (the pane keeps it: disc.js, the plane's kept rim), then the chain print drawn in 2D, every GL
// painter refusing, whose strands the 2D painter lays into paths (disc-paint-2d.js, the collar's buckets). Since the
// second look of Mon 14 Dec 2026 (R2-M2) also: the globe drawn in GL (the sphere painter's try and its arguments), and
// the chain under the Fluid with a print of its own under it, the hand moving (the plane's 2D shutter: the print under
// it and the pattern painted into the pool, every GL painter refusing).
export const DRAWN_SCRIPT = Object.freeze({
  seed: 9,
  pane: { W: 900, H: 700, dpr: 2, screen: [1440, 900], inner: [1440, 860], coarse: false },
  steps: [
    step('load', { sig: '3333', chart: 'disc' }, OK, 300),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, OK),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, OK),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true, dark: true }, OK),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, NO),
    step('load', { sig: '532', chart: 'globe' }, OK, 300),
    step('draw', { sig: '532', chart: 'globe', canon: true, marks: false }, OK),
    step('load', { sig: '3333', chart: 'disc' }, OK, 300),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true, fluid: true, under: 'paint', motion: 'big' }, NO),
  ],
});

test('a value a painter draws is on the tape: an argument of a call, a property set, a point of a path', async () => {
  const clean = await play({ root: ROOT, script: DRAWN_SCRIPT });
  assert.ok(clean.ok, clean.error);
  assert.equal(clean.throws, 0, 'a step threw on the unspoiled tree');
  const at = (r) => { let k = r.seen.at; while (k > 0 && !clean.lines[k].startsWith('# ')) k--; return clean.lines[k]; };
  // (an argument: the plane's kept rim drawn one pixel wider, an argument of arc; the review's H51, disc.js:999 at 791c7f8)
  const wider = await play({ root: ROOT, script: DRAWN_SCRIPT, against: clean.lines, discText: spoilText(DISC, '} else baseCtx.arc(cx, cy, Rpx, 0, TAU);', '} else baseCtx.arc(cx, cy, Rpx + 1, 0, TAU);') });
  assert.ok(wider.seen, 'the rim one pixel wider: the tape did not see it');
  assert.match(wider.seen.line, /^2d c2 /);
  assert.match(at(wider), /^# 2 /, 'seen where the rim is laid');
  // (a property's value: the rim's ink in the dark theme one shade off; H50, disc.js:1000)
  const ink = /(else baseCtx\.arc\(cx, cy, Rpx, 0, TAU\);\n[ \t]*baseCtx\.lineWidth = 1\.2; baseCtx\.strokeStyle = dark \? )'#5d6b68'/;
  const shade = await play({ root: ROOT, script: DRAWN_SCRIPT, against: clean.lines, discText: spoilAt(DISC, ink, "$1'#5d6b69'") });
  assert.ok(shade.seen, 'the dark rim one shade off: the tape did not see it');
  assert.match(shade.seen.line, /^2d c2 /);
  assert.match(at(shade), /^# 3 /, 'seen where the rim is laid in the dark');
  // (a point of a path: a strand of the chain laid half a pixel aside into the 2D painter's path for its width)
  const aside = await play({ root: ROOT, script: DRAWN_SCRIPT, against: clean.lines, srcTexts: { 'disc-paint-2d.js': spoilText(PAINT2D, 'entry.d.moveTo(X2[a], Y2[a]);', 'entry.d.moveTo(X2[a] + 0.5, Y2[a]);') } });
  assert.ok(aside.seen, 'a point of a path half a pixel aside: the tape did not see it');
  assert.match(aside.seen.line, /^2d c2 /);
  assert.match(at(aside), /^# 4 /, 'seen where the chain is drawn in 2D');
  // (an argument of a try, and nothing else: the globe's phone rule turned round, which the sphere painter's stand-in
  // does not read: seen only by the try's line, `try sphere-gl #<its arguments>`; the review's H22 is of this kind)
  const phone = await play({ root: ROOT, script: DRAWN_SCRIPT, against: clean.lines, discText: spoilText(DISC, 'motion: o.motion || null, isPhone: isPhoneS,', 'motion: o.motion || null, isPhone: !isPhoneS,') });
  assert.ok(phone.seen, 'the globe\'s phone rule turned round: the tape did not see it');
  assert.match(phone.seen.line, /^try sphere-gl #/);
  assert.match(at(phone), /^# 6 /, 'seen where the globe is drawn in GL');
  // (what is painted into a pool, and nothing else: the print under the pattern painted after it, into the plane's
  // 2D shutter, the review's H02; seen only by the pool's digest line, `2d pool<n> <calls> #<digest>`)
  const under = new RegExp(`\\n[ \\t]*if \\(underPaint\\) underPaint\\(ctx\\);(\\n[ \\t]*\\}\\n[ \\t]*${LET('patScale')} = patScale;)`);
  const swapped = spoilAt(spoilAt(DISC, under, '$1'), /(\n([ \t]*)const funnelArt = painter2D\.paintPattern\(ctx, p2d\);)/, '$1\n$2if (wants2DBlur && underPaint) underPaint(ctx);');
  const late = await play({ root: ROOT, script: DRAWN_SCRIPT, against: clean.lines, discText: swapped });
  assert.ok(late.seen, 'the print under the pattern painted after it: the tape did not see it');
  assert.match(late.seen.line, /^2d pool\d /);
  assert.match(at(late), /^# 8 /, 'seen where the chain is drawn under the Fluid');
});

test('canUseChainGL is asked where it stands: each call on the tape, one more call seen, a tree without it named', async () => {
  const c = countCanUse(DISC);
  assert.ok(c.counted, `src/disc.js: no "${CAN_USE_DEF}"`);
  assert.equal(countCanUse('const x = 1;').counted, false);
  const clean = await play({ root: ROOT, script: RECORDER_SCRIPT });
  assert.equal(clean.lines[0], 'canUseChainGL counted');
  assert.ok(clean.lines.some((l) => /^ask canUseChainGL [#@].* -> (yes|no)$/.test(l)), 'no call of canUseChainGL on the tape');
  // (one more call a draw, of no effect: the review's H32)
  const more = spoilText(DISC, '    const effMotion = withZoomStep(', '    canUseChainGL(o.collar); const effMotion = withZoomStep(');
  const r = await play({ root: ROOT, script: RECORDER_SCRIPT, discText: more, against: clean.lines });
  assert.ok(r.seen, 'one more call of canUseChainGL: the tape did not see it');
  assert.match(r.seen.line, /^ask canUseChainGL /);
  // (a tree where it is not found, under another name: the first line says so)
  const renamed = await play({ root: ROOT, script: RECORDER_SCRIPT, discText: DISC.split('canUseChainGL').join('canUseChainGLx'), against: clean.lines });
  assert.ok(r.seen && renamed.seen && renamed.seen.at === 0, 'a tree without canUseChainGL does not part from one with it at the first line');
});

test('a tree named through a link is played as the tree is: the same tape, and a text handed for its disc.js played', async () => {
  // (Node loads a module by its file's real path; until Mon 14 Dec 2026 the hooks knew the tree by the path they were
  // given, so that a tree named through a link, as /tmp and /var are on macOS, was played with no hook: one tape for a
  // spoiled copy and the tree. Found by this file's --base test, whose tree was taken out under the system's /tmp)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pane-tape-link-'));
  try {
    const link = path.join(dir, 'tree');
    fs.symlinkSync(ROOT, link, 'dir');
    const clean = await play({ root: ROOT, script: RECORDER_SCRIPT });
    const through = await play({ root: link, script: RECORDER_SCRIPT });
    assert.ok(through.ok, through.error);
    assert.ok(isDeepStrictEqual(through.lines, clean.lines), `the tree through a link is another tape: ${JSON.stringify(firstDifference(clean.lines, through.lines, 2))}`);
    const more = spoilText(DISC, '    const effMotion = withZoomStep(', '    canUseChainGL(o.collar); const effMotion = withZoomStep(');
    const r = await play({ root: link, script: RECORDER_SCRIPT, discText: more, against: clean.lines });
    assert.ok(r.seen, 'a spoiled copy handed for the disc.js of a tree named through a link: the tape did not see it');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------------------------- the script

test('the script: the same steps for a seed, on every tree; the runs and the panes; the probes after the tour', () => {
  const a = paneScript(QUICK[0]), b = paneScript(QUICK[0]);
  assert.ok(isDeepStrictEqual(a, b), 'the script of one seed made twice is not the same');
  // (the tour is the run's count of steps, made by the seed; the probes come after it, the same for a pane whatever the seed)
  assert.equal(a.probesAt, QUICK[0].steps);
  assert.ok(isDeepStrictEqual(a.steps.slice(a.probesAt), probeSteps(PANES[QUICK[0].pane])), `the steps after the tour (${a.steps.length - a.probesAt}) are not the probes of the pane (${probeSteps(PANES[QUICK[0].pane]).length})`);
  assert.ok(a.steps.length - a.probesAt > 100, `${a.steps.length - a.probesAt} probes`);
  const other = paneScript({ ...QUICK[0], seed: QUICK[0].seed + 1 });
  assert.ok(!isDeepStrictEqual(other.steps.slice(0, other.probesAt), a.steps.slice(0, a.probesAt)), 'another seed made the same tour');
  assert.ok(isDeepStrictEqual(other.steps.slice(other.probesAt), a.steps.slice(a.probesAt)), 'the probes are not the same for two seeds of one pane');
  for (const r of [...RUNS, ...QUICK]) assert.ok(PANES[r.pane], r.id);
  assert.equal(new Set([...RUNS, ...QUICK].map((r) => r.id)).size, RUNS.length + QUICK.length);
  // (every kind of step, the surfaces the spec names, and the screen both ways, in the whole script)
  const all = RUNS.flatMap((r) => paneScript(r).steps);
  const ops = new Set(all.map((s) => s.op));
  for (const op of ['load', 'draw', 'chart', 'redraw', 'reproject', 'pass', 'env', 'resize', 'restored', 'flags', 'warm', 'drop', 'names']) assert.ok(ops.has(op), op);
  const sigs = new Set(all.filter((s) => s.v && s.v.sig).map((s) => s.v.sig));
  for (const sig of ['3333', '*632', '2222', '*22∞', '532']) assert.ok(sigs.has(sig), sig);
  const envs = all.filter((s) => s.op === 'env');
  assert.ok(envs.some((s) => Math.min(...s.screen) <= 500) && envs.some((s) => Math.min(...s.screen) > 500), 'the screen both ways');
  assert.ok(envs.some((s) => s.coarse) && envs.some((s) => !s.coarse), 'matchMedia both ways');
  assert.ok(all.some((s) => s.op === 'draw' && s.v.fallback), 'draw2\'s second draw');
});

test('two recordings of the quick runs are one tape, each run in a thread of its own', async () => {
  for (const run of QUICK) {
    const [one, two] = await Promise.all([play({ root: ROOT, run }), play({ root: ROOT, run })]);
    assert.ok(one.ok, `${run.id}: ${one.error}`);
    assert.equal(one.throws, 0, `${run.id}: a step threw`);
    assert.ok(isDeepStrictEqual(two.lines, one.lines), `${run.id}: two recordings differ: ${JSON.stringify(firstDifference(one.lines, two.lines, 2))}`);
  }
});

// ---------------------------------------------------------------------------------------------------- the command

test('the Clocks\' block is cut from this tree\'s page.js, and D.draw is found where it stands', () => {
  assert.throws(() => runsOf('no-such-run'), /no run/);
  const block = clocksBlockOf(ROOT);
  assert.match(block, /const paneDraw = disc\.draw/);
  assert.match(block, /disc\.renderPath = \(\) =>/);
  assert.doesNotThrow(() => new Function('disc', 'clocksView', 'clocksSync', '$', block));
  const span = drawSpanOf(DISC);
  assert.ok(span.last - span.first > 100, `D.draw at ${span.first}-${span.last}`);
  assert.match(DISC.slice(span.from, span.to), /^ {2}D\.draw = \(o\) => \{[\s\S]*\n {2}\};$/);
  const s = spoilingsOfSpan(DISC, span);
  assert.ok(s.length > 500);
  assert.ok(s.every((x) => x.from >= span.from && x.to <= span.to && /^D\.draw: .+ #\d+$/.test(x.id)));
  assert.equal(new Set(s.map((x) => x.id)).size, s.length, 'ids are unique');
});

// A script of the test's own for page.js's block around the pane (spec-painters.md, risk 6: "the Clocks' calls
// reordered, or `o` no longer written"): the Clocks on, under the Fluid, the globe drawn in GL with its marks, and the
// flat plane with the hand moving. What the block writes on `o` that the pane does not read is told by the Clocks'
// sync line alone (`clocks sync under=… mesh=… overlay=…`), since draw2's second draw spreads it (page-loop.js).
const CLOCKS_ON = { ...OK, clocks: { on: true, mesh: true, shuttered: 0, exposed: false, steps: 0, passes: 2, layout: true, scrolls: false } };
export const CLOCKS_SCRIPT = Object.freeze({
  seed: 11,
  pane: { W: 900, H: 700, dpr: 2, screen: [1440, 900], inner: [1440, 860], coarse: false },
  steps: [
    step('load', { sig: '532', chart: 'globe' }, CLOCKS_ON, 300),
    step('draw', { sig: '532', chart: 'globe', canon: true, marks: true, fluid: true }, CLOCKS_ON),
    step('load', { sig: '*632', chart: 'plane' }, CLOCKS_ON, 300),
    step('draw', { sig: '*632', chart: 'plane', print: 'none', marks: true, fluid: true, motion: 'big' }, CLOCKS_ON),
  ],
});

test('what page.js\'s block writes on o for the Clocks is on their sync line: the block without the sphere\'s overlay, or the mesh, is seen there', async () => {
  const block = clocksBlockOf(ROOT);
  const clean = await play({ root: ROOT, script: CLOCKS_SCRIPT, clocksBlock: block });
  assert.ok(clean.ok, clean.error);
  assert.equal(clean.throws, 0, 'a step threw on the unspoiled tree');
  assert.ok(clean.lines.includes('clocks sync under=under mesh=clocks.paintMesh overlay=canvas:c2'), 'the globe\'s sync line, with what the block wrote on o');
  for (const [what, from] of [
    ['the sphere\'s overlay', "    if (o?.kind === 'S' && o.underPaint && (o.marks || o.names?.some(Boolean))) o.sphereOverlay = $('c2');\n"],
    ['the mesh', '      o.underMesh = clocksView.paintMesh;\n'],
  ]) {
    const r = await play({ root: ROOT, script: CLOCKS_SCRIPT, clocksBlock: spoilText(block, from, ''), against: clean.lines });
    assert.ok(r.seen, `the block without ${what}: the tape did not see it`);
    assert.match(r.seen.line, /^clocks sync /, `the block without ${what}: seen at another line than the Clocks' sync`);
  }
});

test('CHANGES_NOTHING is of this text of D.draw, and names only spoilings the command makes of it, each with a reason', (t) => {
  const span = drawSpanOf(DISC);
  if (textDigest(DISC.slice(span.from, span.to)) !== CHANGES_NOTHING_FOR) { t.skip('D.draw is another text than the list was made for: --spoil makes its list anew'); return; }
  const ids = new Set(spoilingsOfSpan(DISC, span).map((x) => x.id));
  for (const [id, why] of Object.entries(CHANGES_NOTHING)) {
    assert.ok(ids.has(id), `${id}: no such spoiling of D.draw`);
    assert.ok(typeof why === 'string' && why.trim().length >= 12, `${id}: no reason`);
  }
});

// (the clean tapes of this tree, recorded once a run and kept for the spoiled copies; the quick runs first)
const clean = new Map();
const quick = runsOf('quick'), whole = runsOf('all');
async function cleanTapes(runs = quick) {
  const want = runs.filter((r) => !clean.has(r.id));
  if (want.length) for (const r of (await recordTree(ROOT, { runs: want, jobs: 4, quiet: true })).runs) clean.set(r.id, r);
  return { runs: runs.map((r) => clean.get(r.id)) };
}

test('two recordings of this tree are one tape, byte for byte, each run in a thread of its own', async () => {
  const one = await cleanTapes(quick);
  const two = await recordTree(ROOT, { runs: quick, jobs: 4, quiet: true });
  for (const [i, r] of one.runs.entries()) {
    assert.ok(r.ok, `${r.id}: ${r.error}`);
    assert.equal(r.throws, 0, `${r.id}: a step threw on the unspoiled tree`);
    assert.equal(two.runs[i].sha, r.sha, `${r.id}: ${JSON.stringify(firstDifference(r.lines, two.runs[i].lines))}`);
  }
});

test('what the spec asks to be written down is on the tape: the tries, the questions, setVisible, the clears, the Clocks, the readers', async () => {
  const lines = (await cleanTapes(quick)).runs.flatMap((r) => r.lines);
  const has = (re) => lines.some((l) => re.test(l));
  for (const re of [
    /^try strands-gl #/, /^try folding #/, /^try sphere-gl #/, /^try 2d-blur #/, /^-> drew$/, /^-> no/, /^ask folding\.can #/, /^ask blurInfo$/,
    /^make folding pass$/, /^vis 0$/, /^vis 1$/, /^anchor drop$/, /^clear c2 /, /^clear pool\d /, /^image pool\d -> c2 /, /^2d c2 \d+ #/,
    /^size c2\.w /, /^prep2D #/, /^now$/, /^uhp viewport #/, /^uhp collar /, /^clocks isOn\? -> 1$/, /^clocks paintInto /, /^clocks setOn 1 /, /^clocks sync /,
    /^under paint /, /^draw2 draws again$/, /^reprojectGL -> /, /^read path /, /^read blur \{/, /^read lodState \{/, /^read chainGL (true|false) rimOnly (true|false)$/,
    /^read shown /, /^read commas \{/, /^read names \d+ #/, /^read marks #/, /^# \d+ /,
    /^canUseChainGL counted$/, /^ask canUseChainGL [#@].* -> yes$/, /^ask canUseChainGL [#@].* -> no$/, /^# \d+ probe \d+: /,
  ]) assert.ok(has(re), `no line ${re}`);
  assert.ok(!has(/^throw/), 'no step throws on the unspoiled tree');
});

/**
 * The tapes of this tree with src/disc.js served as `discText`, each run against its clean tape until one differs:
 * the quick runs, then (if none of them saw it) the whole runs; or `only` these. Gives where it was seen ([] where
 * nothing differed).
 */
async function playAgainst(discText, { quickOnly = false, only = null } = {}) {
  const clocksBlock = clocksBlockOf(ROOT);
  for (const runs of only ? [only] : quickOnly ? [quick] : [quick, whole]) {
    const c = await cleanTapes(runs);
    const res = await playAll(runs.map((run, i) => ({ root: ROOT, run, clocksBlock, discText, against: c.runs[i].lines, limitMs: 180000 })), { jobs: 4 });
    const seen = res.map((r, i) => (r.seen ? `${runs[i].id}:${r.seen.at + 1} ${r.seen.line}` : r.ok ? null : `${runs[i].id}: ${r.hung ? 'hung' : 'failed ' + String(r.error).split('\n')[0]}`)).filter(Boolean);
    if (seen.length) return seen;
  }
  return [];
}

test('each setVisible of D.draw turned round is seen, and so is setVisible put after the anchor\'s drop it came before', async () => {
  const span = drawSpanOf(DISC);
  const sites = [...DISC.slice(span.from, span.to).matchAll(/setVisible\((true|false)\)/g)].map((m) => span.from + m.index);
  assert.ok(sites.length >= 8, `${sites.length} setVisible in D.draw`);
  for (const at of sites) {
    const was = /setVisible\((true|false)\)/.exec(DISC.slice(at))[1];
    const text = DISC.slice(0, at) + `setVisible(${was === 'true' ? 'false' : 'true'})` + DISC.slice(at + `setVisible(${was})`.length);
    const seen = await playAgainst(text);
    assert.ok(seen.length > 0, `setVisible(${was}) at line ${DISC.slice(0, at).split('\n').length} turned round: the tape did not see it`);
  }
  // the folding painter drew: the anchor is dropped, then the canvas shown (disc.js:714-715 at 791c7f8); the other way round
  const pair = /( +)if \(chainGL && chainGL\.invalidateSharpAnchor\) chainGL\.invalidateSharpAnchor\(\);\n( +)if \(chainGL && chainGL\.setVisible\) chainGL\.setVisible\(true\);\n/;
  const m = pair.exec(DISC);
  assert.ok(m, 'the folding painter\'s anchor and setVisible are where 791c7f8 had them');
  const [first, second] = m[0].split('\n');
  const swapped = DISC.replace(m[0], `${second}\n${first}\n`);
  assert.notEqual(swapped, DISC);
  assert.ok((await playAgainst(swapped)).length > 0, 'setVisible(true) before the anchor\'s drop: the tape did not see it');
});

/**
 * S/design/ps2_cut.mjs, as it was run on 791c7f8: D.draw's four worlds (B 548-557, S 562-637, the projected charts
 * 672-781, the plane 784-1067) moved as they stand into inner functions of createDisc, each opening with the names of
 * D.draw's it uses, and D.draw returning their call. Null where D.draw is not where 791c7f8 had it.
 */
function cutWorlds(src) {
  const L = src.split('\n'), at = (n) => L[n - 1];
  if (at(509) !== '  D.draw = (o) => {' || at(1068) !== '  };' || at(547) !== "    if (o.kind === 'B') {" || at(558) !== '    }'
    || at(561) !== "    if (o.kind === 'S') {" || at(638) !== '    }' || at(671) !== "    if (o.kind === 'E' && D.euclidChart !== 'plane') {" || at(782) !== '    }') return null;
  const decl = [];
  for (let n = 510; n <= 1067; n++) {
    const m = /^ {4}(?:const|let) (.+)$/.exec(at(n));
    if (!m) continue;
    let depth = 0, cur = '';
    const names = [];
    for (const ch of m[1]) {
      if ('([{'.includes(ch)) depth++;
      if (')]}'.includes(ch)) depth--;
      if (ch === ',' && depth === 0) { names.push(cur); cur = ''; } else cur += ch;
    }
    names.push(cur);
    for (const p of names) {
      const d = /^\s*\{([^}]*)\}\s*=/.exec(p);
      if (d) d[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((x) => decl.push([x, n]));
      else { const q = /^\s*([A-Za-z_$][\w$]*)/.exec(p); if (q) decl.push([q[1], n]); }
    }
  }
  const before = (n) => decl.filter(([, d]) => d < n).map(([x]) => x);
  const fnOf = (name, [a, b], avail) => {
    const t = L.slice(a - 1, b).join('\n');
    const used = avail.filter((x) => new RegExp('(?<![\\w$.])' + x.replace('$', '\\$') + '(?![\\w$])').test(t));
    return { name, used, text: [`  function ${name}(o, { ${used.join(', ')} }) {`, ...L.slice(a - 1, b).map((s) => s.replace(/^ {2}/, '')), '  }'] };
  };
  const fB = fnOf('drawBad', [548, 557], before(547)), fS = fnOf('drawSphere', [562, 637], before(561));
  const fE = fnOf('drawProjected', [672, 781], before(671)), fP = fnOf('drawPlane', [784, 1067], before(784));
  const call = (f) => `return ${f.name}(o, { ${f.used.join(', ')} });`;
  const out = [
    ...L.slice(0, 508), ...fB.text, ...fS.text, ...fE.text, ...fP.text, ...L.slice(508, 546),
    `    if (o.kind === 'B') { ${call(fB)} }`, ...L.slice(558, 560),
    `    if (o.kind === 'S') { ${call(fS)} }`, ...L.slice(638, 670),
    `    if (o.kind === 'E' && D.euclidChart !== 'plane') { ${call(fE)} }`, `    ${call(fP)}`, ...L.slice(1067),
  ];
  const SPOIL = [
    ['drawBad', "lastRenderPath = '2d';", "lastRenderPath = 'chain-gl';"],
    ['drawSphere', "lastRenderPath = 'sphere-gl';", "lastRenderPath = '2d';"],
    ['drawProjected', "lastRenderPath = 'domain-gl';", "lastRenderPath = '2d';"],
    ['drawPlane', "lastRenderPath = '2d-blur';", "lastRenderPath = '2d';"],
    ['drawPlane', 'lastUsedRimOnly = true;', 'lastUsedRimOnly = false;'],
  ];
  const spoils = SPOIL.map(([fn, from, to]) => {
    const i = out.findIndex((s) => s.startsWith(`  function ${fn}(`)), j = out.findIndex((s, k) => k > i && s.includes(from));
    const o2 = out.slice();
    o2[j] = o2[j].replace(from, to);
    return { what: `${fn}: ${from} -> ${to} (cut line ${j + 1})`, text: o2.join('\n') };
  });
  return { text: out.join('\n'), spoils, drawLines: out.indexOf('  };', out.indexOf('  D.draw = (o) => {')) - out.indexOf('  D.draw = (o) => {') + 1 };
}

test('D.draw cut into its four worlds (ps2_cut.mjs) is the same tape; each of ps2_cut\'s five spoilings of the cut is seen', async (t) => {
  const cut = cutWorlds(DISC);
  if (!cut) { t.skip('D.draw is no longer where 791c7f8 had it: the cut of that text is a proof of that text'); return; }
  assert.ok(cut.drawLines < 100, `D.draw cut to ${cut.drawLines} lines`);
  // (on the quick runs here; on every run by `node tools/pane-tape.mjs --disc <the cut>`, in the lane's report)
  assert.deepEqual(await playAgainst(cut.text, { quickOnly: true }), [], 'the cut, a refactor that changes nothing, writes the same tape');
  for (const s of cut.spoils) assert.ok((await playAgainst(s.text)).length > 0, `${s.what}: the tape did not see it`);
});


// Writes dropped, which plan-mutate's kinds (a value changed, never a statement dropped) do not make, so that --spoil
// cannot tell whether the probes made for them still see them: the second look's J27, J29, J54 (R2-M1), J49 (R2-S1)
// and J37 (R2-S2), each lived through the eight runs until its probe group came (tools/lib/pane-cells.mjs probeSteps).
// By pattern (spoilAt), so that P1's moving and renaming of these lines leaves them found.
const DROPPED = [
  ['the sphere drawn in GL keeps the 2D pool\'s scale of the frame before', new RegExp(`(\\n[ \\t]*${LET('renderPath')} = 'sphere-gl';)\\n[ \\t]*${LET('patScale')} = 1\\.0;`), '$1'],
  ['the bad orbifold keeps the 2D pool\'s scale of the frame before', new RegExp(`\\n[ \\t]*${LET('patScale')} = 1\\.0;(\\n[ \\t]*resetBaseCtx\\(\\);\\n[ \\t]*ctx = baseCtx;\\n[ \\t]*spherePainter\\.paintBad\\()`), '$1'],
  ['the sphere drawn in 2D keeps the 2D pool\'s scale of the frame before', new RegExp(`\\n[ \\t]*${LET('patScale')} = 1\\.0;(\\n[ \\t]*// The globe \\(or projective/Lambert disc\\) turns under a fixed rim\\.)`), '$1'],
  ['reprojectGL refused keeps the zoom\'s step it took (its undo dropped)', /if \(!ok\) \{ \[prevDrawZoom, prevDrawKind, prevDrawChart, prevDrawModel, prevDrawAt\] = was; return false; \}/, 'if (!ok) { return false; }'],
  ['the Kagome weave refused by the strands\' painter when weave.gl is off', /(const glKagome = !glChain && hasAnyWeave && !!o\.woven && !hasAnyCollar && !hasAnyCommas);/, "$1 && !!flag('weave.gl');"],
  // (and the same class, the round-2 fixer's: the bad orbifold's path, and its folding result, the second look's J30,
  // which the tour told only by chance in one run of eight)
  ['the bad orbifold keeps the path of the frame before', new RegExp(`(\\n[ \\t]*if \\(chainGL\\) chainGL\\.setVisible\\(false\\);)\\n[ \\t]*${LET('renderPath')} = '2d';(\\n[ \\t]*c2RimKey = '';)`), '$1$2'],
  ['the bad orbifold keeps the folding pass\'s result of the frame before', new RegExp(`(\\n[ \\t]*tags\\.list = \\[\\]; tags\\.fresh = false; tags\\.picked = true; tags\\.force = false;)\\n[ \\t]*${LET('domainOpts')} = null; ${LET('domainInfo')} = null;(\\n[ \\t]*if \\(chainGL\\) chainGL\\.setVisible\\(false\\);)`), '$1$2'],
];

test('a write dropped that only another surface, another zoom or a flag tells is seen by the probes: the pool\'s scale, the bad orbifold\'s path and folding result, reprojectGL\'s undo, the Kagome weave\'s flag', async () => {
  // (desk-q alone: the probes are the same in every run, and nogl-q, with no WebGL2, has no GL path to tell from 2D;
  // the spoilings at once, a thread each)
  await cleanTapes(runsOf('desk-q'));
  const seen = await Promise.all(DROPPED.map(([, re, to]) => playAgainst(spoilAt(DISC, re, to), { only: runsOf('desk-q') })));
  DROPPED.forEach(([what], i) => assert.ok(seen[i].length > 0, `${what}: the tape did not see it`));
});

/** The command run as a lane runs it: its exit code and what it printed. */
function command(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CMD, ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (b) => { out += b; });
    child.stderr.on('data', (b) => { out += b; });
    child.on('close', (code) => resolve({ code, out }));
  });
}

test('the command, as a lane runs it: --disc of a spoiled copy ends 1 at the first difference, of the tree\'s own disc.js 0; --base against another tree ends 1; --twice of a tree that does not repeat itself ends 1; --compare of two records of them ends 1', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pane-tape-test-'));
  try {
    // (the theme dropped from the plane's kept-rim key and from reprojectGL's alike: the review's H35, seen only by the probes)
    const spoiledFile = path.join(dir, 'disc.js');
    fs.writeFileSync(spoiledFile, spoilText(DISC, "dpr + '|' + dark + '|' + uhpAngle", "dpr + '|' + uhpAngle", 2));
    const bad = await command(['--disc', spoiledFile, '--runs', 'desk-q', '--jobs', '2']);
    assert.equal(bad.code, 1, bad.out);
    assert.match(bad.out, /desk-q: the tapes part at line \d+, in the step\n {2}# \d+ probe \d+: theme: /);
    assert.match(bad.out, /1 runs \(\d+ lines on src\/disc\.js\): 0 the same, 1 differ/);
    const good = await command(['--disc', path.join(ROOT, 'src', 'disc.js'), '--runs', 'desk-q', '--jobs', '2']);
    assert.equal(good.code, 0, good.out);
    assert.match(good.out, /1 runs \(\d+ lines on src\/disc\.js\): 1 the same, 0 differ/);
    // (a value drawn and nothing else, through the command: the plane's kept rim one pixel wider, the review's H51,
    // seen only at a 2D digest line, which the command's first difference must not pass over)
    const wider = path.join(dir, 'disc-wider.js');
    fs.writeFileSync(wider, spoilText(DISC, '} else baseCtx.arc(cx, cy, Rpx, 0, TAU);', '} else baseCtx.arc(cx, cy, Rpx + 1, 0, TAU);'));
    const drawn = await command(['--disc', wider, '--runs', 'desk-q', '--jobs', '2']);
    assert.equal(drawn.code, 1, drawn.out);
    assert.match(drawn.out, /≠ 2d c2 \d+ #[0-9a-f]{16}/, 'the first difference is a 2D digest line');
    // (--base, the painters' lanes' proof: the commit this tree stands on against another tree of src/, here that
    // commit's own src/ taken out as the command takes a base, with the rim one pixel wider (--root): the two sides
    // must be the two trees, and part at that line)
    const other = path.join(dir, 'tree');
    fs.mkdirSync(other);
    execFileSync('tar', ['-x', '-C', other], { input: execFileSync('git', ['-C', ROOT, 'archive', '--format=tar', 'HEAD', 'src', 'package.json'], { maxBuffer: 1 << 30 }) });
    const headDisc = fs.readFileSync(path.join(other, 'src', 'disc.js'), 'utf8');
    fs.writeFileSync(path.join(other, 'src', 'disc.js'), spoilText(headDisc, '} else baseCtx.arc(cx, cy, Rpx, 0, TAU);', '} else baseCtx.arc(cx, cy, Rpx + 1, 0, TAU);'));
    const base = await command(['--base', 'HEAD', '--root', other, '--runs', 'desk-q', '--jobs', '2']);
    assert.equal(base.code, 1, base.out);
    assert.match(base.out, /1 runs \(\d+ lines on HEAD\): 0 the same, 1 differ/);
    assert.match(base.out, /≠ 2d c2 \d+ #[0-9a-f]{16}/);
    // (--twice, the proof that two recordings of one tree are one tape: of a tree whose rim is drawn by a clock that
    // runs on (process.hrtime, which no stand-in holds), the two recordings must differ)
    fs.writeFileSync(path.join(other, 'src', 'disc.js'), spoilText(headDisc, '} else baseCtx.arc(cx, cy, Rpx, 0, TAU);', '} else baseCtx.arc(cx, cy, Rpx + Number(process.hrtime.bigint() % 1000003n) / 1e9, 0, TAU);'));
    const twice = await command(['--twice', '--root', other, '--runs', 'desk-q', '--jobs', '2']);
    assert.equal(twice.code, 1, twice.out);
    assert.match(twice.out, /THE TWO RECORDINGS DIFFER/);
    // (--record and --compare, records kept on the disk: HEAD's tree, taken out as a base is, and the other tree with
    // the rim one pixel wider part at that line; a record set against itself is the same)
    fs.writeFileSync(path.join(other, 'src', 'disc.js'), spoilText(headDisc, '} else baseCtx.arc(cx, cy, Rpx, 0, TAU);', '} else baseCtx.arc(cx, cy, Rpx + 1, 0, TAU);'));
    const recA = path.join(dir, 'rec-head'), recB = path.join(dir, 'rec-wider');
    const ra = await command(['--record', recA, '--base', 'HEAD', '--runs', 'desk-q', '--jobs', '2']);
    const rb = await command(['--record', recB, '--root', other, '--runs', 'desk-q', '--jobs', '2']);
    assert.equal(ra.code, 0, ra.out);
    assert.equal(rb.code, 0, rb.out);
    const cmp = await command(['--compare', recA, recB]);
    assert.equal(cmp.code, 1, cmp.out);
    assert.match(cmp.out, /1 runs \(\d+ lines on .*rec-head\): 0 the same, 1 differ/);
    assert.match(cmp.out, /≠ 2d c2 \d+ #[0-9a-f]{16}/);
    const self = await command(['--compare', recA, recA]);
    assert.equal(self.code, 0, self.out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
