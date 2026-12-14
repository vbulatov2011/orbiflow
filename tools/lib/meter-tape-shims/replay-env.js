// replay-env.js — the logger's globals in a replay (tools/lib/meter-tape.mjs): each is the replay's, and answers what the
// page's answered on the tape. The replay gives the tree's three logger files this module as the recording gave them
// meter-tape-env.js, by the same one line before their first.
export let navigator, location, document, window, screen, localStorage, sessionStorage, crypto, setTimeout, clearTimeout,
  setInterval, clearInterval, fetch, ResizeObserver, MutationObserver, PerformanceObserver;

/** Each name as the recording had it: undefined where the page had none, else the replay's reference of that name. */
export function configure(session) {
  const g = (k) => session.global(k);
  navigator = g('navigator'); location = g('location'); document = g('document'); window = g('window'); screen = g('screen');
  localStorage = g('localStorage'); sessionStorage = g('sessionStorage'); crypto = g('crypto');
  setTimeout = g('setTimeout'); clearTimeout = g('clearTimeout'); setInterval = g('setInterval'); clearInterval = g('clearInterval');
  fetch = g('fetch'); ResizeObserver = g('ResizeObserver'); MutationObserver = g('MutationObserver'); PerformanceObserver = g('PerformanceObserver');
}
