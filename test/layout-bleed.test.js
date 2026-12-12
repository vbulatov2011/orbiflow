// The whole-screen layout is an option of the address (opt=layout.bleed), and nothing of it reaches a page that
// does not ask for it. His notes of Fri 11 Dec 2026, 16:38 ("redesign the layout on, horizontal surfaces like iPad
// to use the whole space ... the OrbiFlow, control can be on the top right, maybe with the opacity similar to the
// opacity of the current catalog card") and 18:24 ("this huge empty space underneath the Orbiflow controls on the
// right"). The layout of the page is his to judge: until he has seen this one the page is laid out as it was.
// What is checked here is the wiring; the picture is checked in the browser (tools/check.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const CSS = read('page.css'), JS = read('page.js');

test('the option is off unless the address asks, and puts one class on the page', () => {
  assert.ok(/defineFlag\('layout\.bleed', false,/.test(JS), 'off where it is not asked for');
  assert.ok(JS.includes("document.documentElement.classList.toggle('bleed', !!flag('layout.bleed'))"), 'one class on the root says it is on');
  assert.ok(JS.includes('onFlagsChange(syncBleed)'), 'and follows the option when it changes');
  assert.equal(JS.split("'bleed'").length - 1, 1, 'nothing else in the page reads or sets the class');
});

test('every rule of it is for a wide touch screen with the option on: no rule reaches the page as it is', () => {
  const at = CSS.indexOf('html.bleed');
  assert.ok(at > 0, 'the stylesheet has the layout');
  // (all of it stands in one block of the landscape layout's own media query, at the foot of the file)
  const open = CSS.lastIndexOf('@media (min-width: 640px) and (min-aspect-ratio: 5/4) and (pointer: coarse) {', at);
  assert.ok(open > 0 && !CSS.slice(open, at).includes('\n}\n'), 'inside the query of the landscape layout');
  assert.equal(/html\.bleed|\.bleed[ :.{,]/.test(CSS.slice(0, open)), false, 'no rule of it before that block');
  const block = CSS.slice(open);
  // every selector that names the class names it on the root, away from the compact page and the picture alone
  const selectors = block.split('\n').filter((l) => /^\s+(html|@supports|\})/.test(l) || l.includes('.bleed')).filter((l) => l.includes('{') && !/^\s*@/.test(l));
  assert.ok(selectors.length >= 8, `${selectors.length} rules`);
  for (const line of selectors) {
    for (const sel of line.slice(0, line.indexOf('{')).split(',')) {
      assert.ok(/^\s*html\.bleed:not\(\.toy\):not\(\.full\) /.test(sel), `"${sel.trim().slice(0, 80)}" is only for the option`);
    }
  }
  // the card lets the picture show through, and takes no press; it is there only while the picture has the whole
  // window (with the scissors on the column is full of what is pressed, and stands beside the picture)
  const WHOLE = 'html\\.bleed:not\\(\\.toy\\):not\\(\\.full\\) \\.app:has\\(> \\.work\\[data-dec="0"\\]\\)';
  assert.ok(new RegExp(WHOLE + '::after \\{[^}]*pointer-events: none;').test(block), 'the card behind the controls takes no press');
  assert.ok(new RegExp(WHOLE + ' \\.slot-main \\{ grid-column: 1 / -1; \\}').test(block), 'the picture has both columns while nothing is cut');
  assert.equal(/html\.bleed:not\(\.toy\):not\(\.full\) \.app::after/.test(block), false, 'and no card with the scissors on');
  assert.ok(/color-mix\(in srgb, var\(--ground\) \d+%, transparent\)/.test(block), 'and is the ground\'s colour with the picture showing through');
});
