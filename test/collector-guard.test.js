// collector-guard.test.js — no browser a tool drives, and no device, reaches the collector's database.
//
// His word, Sun 13 Dec 2026, 16:05, typed under the collector's dashboard answering "D1 DB is overloaded": "the
// cloudflare database should only be used for user events, not for automated tests". The class: the database holds what
// people did on the page, and nothing a machine drove. Every way a browser or a device is driven from this repository is
// in it: the browser checks, golden frames, the tapes, the stills, the sweeps, the benches, the device tools, the nightly
// job, the unit tests; Chromium, WebKit, Safari through its driver, Chrome on a phone through adb, an iPad through
// devicectl; a fresh profile and a kept one; a page from a local server, from a file or from a live host.
//
// The page reports by itself only from a live host and when the browser does not say it is driven
// (src/skip-log-capture.js), and that rests on one flag a tool can hide. So a browser is kept from the collector where it
// is launched: tools/lib/playwright.mjs is the one door (loadPlaywright), and the WebKit view (tools/lib/webkit.mjs) has
// its own. Held here:
//   1. the sweep: every file of tools/, test/ and collector/test/ but data, documents and pictures (a TypeScript, zsh,
//      Python or Swift file, a script with no extension, a package's scripts and a launchd job read too) comes through
//      a door, or is named in NAMED with its reason and what is checked of it instead, when its text shows one of the
//      signs (SIGNS): Playwright taken (its packages or a path of them, the path a variable holds, its command line or
//      its script's path, Python's import) or a browser launched or attached through it; another driver of browsers
//      taken by its package, its command line, its Docker image or Python's import (Puppeteer and its wrappers,
//      Selenium and WebDriver's drivers, WebdriverIO, a client of the debugging protocol, Cypress, TestCafe,
//      Nightwatch, Lighthouse and its CI, sitespeed.io); a browser's debugging protocol (its switch, its port's file,
//      its addresses), or a browser bound for other clients (Playwright's bind); a Chrome started by hand (spawned by
//      the name that holds it, or given its switches); his own browser opened by the system (open or xdg-open at an
//      address, `open -a`, open spawned or run by its path, NSWorkspace, Launch Services, Python's webbrowser, the npm
//      package open, $BROWSER, with its braces where no template of JavaScript's can have written it), told by
//      AppleScript or by JavaScript for Automation (by its name or its id), or AppleScript's open location; the
//      Simulator's Safari; a device (adb by its name, its path, the name that holds it or a command; devicectl;
//      Safari's driver). It reads text, and sees what the text shows: a program, a browser or a host named
//      at run time (a path passed in, a name built of parts, a Chrome held under another name and given no switch), a
//      browser type reached by a path it cannot read, and a driver or a way of opening a browser that is not among the
//      signs are not seen;
//   2. the door over a stand-in Playwright: what every launch is given, in each engine and both ways, what is refused
//      (a switch in either spelling Chromium takes, two dashes or one, a debugging port's among them; a server, at the
//      launch or bound after it; a list that is no list), the tools' own routes held, a context's request API refusing
//      the collector, each address read once as Playwright reads it (a route's fetch() with no url of its own, a
//      request's url(), a path against the context's baseURL, which is read by its value), and the debugging protocol's
//      sessions it hands out, which refuse a context with a proxy and the ways past their check; the WebKit view given
//      no host through which a page could reach the collector;
//   3. the door in a real Chromium (and Playwright's WebKit where it is installed), against a stand-in collector on
//      127.0.0.1 under a made-up name: a guarded browser does not reach it by a post, a beacon, a worker, a service
//      worker, a beacon as the page goes or the name with its final dot, nor does a second browser launched from its
//      browserType(), a tool's own route that sends the request on (route.fetch() from Node, its context's request API
//      from Node, another request's route.fetch() to the collector's address; continue() in WebKit) or a page in a
//      context the debugging protocol makes with a proxy (the stand-in), and a browser launched around the door does, by
//      each of them; and a kept profile whose own preferences name a proxy sends a guarded browser's post to no proxy,
//      though it does around the door (each profile's proxy a stand-in of the test's own that answers nothing: what
//      reached the guarded profile's, and the error, tell which way the post went).
// Nothing here asks the collector itself: every address a browser is given is 127.0.0.1, localhost or the made-up name;
// and every real Chromium here is given every other name at 127.0.0.1 (LOOPBACK), so what it asks by itself stays on this
// machine too (until Tue 15 Dec 2026 its sign-in service and its start page reached port 443 beyond it, the third round's
// fix and second look). Playwright's WebKit takes no such rule: what it asks by itself was not looked at.
// collector/README.md, "What may reach this database", has the table of every launcher and reader.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as DOOR from '../tools/lib/playwright.mjs';
import { collectorInReach } from '../tools/lib/webkit.mjs';
import { DEFAULT_TELEMETRY_ENDPOINT, DEFAULT_DASHBOARD_URL } from '../src/skip-log-format.js';
import { DEFAULT_API_ORIGIN } from '../src/repro.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SWEPT = ['tools', 'test', 'collector/test'];
const MADE_UP = 'collector.guard.invalid';
// Every other name, given to every real Chromium here after the guard's own rules (the first MAP that matches a name is
// the one that holds): Chromium's own asks by name, its sign-in service's for accounts.google.com and its start page's for
// www.google.com among them, which go out by themselves, find 127.0.0.1 and nothing beyond. (Measured Tue 15 Dec 2026,
// lsof on each browser's processes: without it a fresh launch held two or three connections to port 443 beyond this
// machine, around the door or through it, and a kept profile through the door two; with it none, each of the four.)
const LOOPBACK = 'MAP * 127.0.0.1';
// The Playwright the real-browser tests launch, read before any test runs: the test of the door over a stand-in points
// PLAYWRIGHT_MJS at its stand-in while it runs, and it runs while this module still awaits below, so a later reading
// found the stand-in (on Sun 13 Dec 2026 the WebKit test then skipped itself as "not installed" in a filtered run).
const PW = DOOR.resolvePlaywrightPath();

// ------------------------------------------------------------------------------------------------------- the sweep
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
// What the sweep reads: every file of the swept folders but data, documents and pictures, which run nothing. A file of a
// kind it has not met is read as code, the side to err on (the second look's S2, Sun 13 Dec 2026: a launcher in a .ts
// file, which Node 26 runs as it is, was not read; nor were a zsh script, a script with no extension, a package's
// scripts or a launchd job). A template (x.plist.in) is read as what it makes.
const NOT_CODE = /\.(?:json|jsonl|md|txt|csv|tsv|html?|css|svg|png|jpe?g|gif|webp|ico|pdf|wasm|zip|gz|tar|glsl|wgsl|frag|vert|log)$/i;
const PACKAGE = /(?:^|\/)package\.json$/;
const kindOf = (f) => f.replace(/\.in$/, '');
const isRead = (f) => !NOT_CODE.test(kindOf(f)) || PACKAGE.test(f);
const HASH = /\.(?:sh|bash|zsh|ksh|command|py|rb|pl)$/i, JS_LIKE = /\.(?:[cm]?[jt]sx?|swift)$/i;
const SHEBANG = /^#!.*\b(?:sh|bash|zsh|ksh|dash|python[\d.]*|ruby|perl)\b/;
// The text with its comments taken out, one line at a time: no removal runs past its own line, so the mark of a comment
// inside a comment or a string (a glob in prose, docs/*.html; a route's '**/*'; an address, http://…) hides no line but
// its own. Taken out: a line that is a comment (it begins with //, with /* or with the * of a block comment's inner
// line), a block comment that opens and closes on one line, and what follows // after a space; in a script of a shell,
// Python, Ruby or Perl (by its name, or its first line when the name does not say), what follows #. A line inside a block
// comment that begins with none of these is read as code: a sign there fails the sweep, which is the side to err on.
// (The stripper before Sun 13 Dec 2026, 18:00 took a block comment from any /* to the next */ below, and so did not read
// 1,343 lines of code in 8 files: the review's F1.) A package's scripts are read as commands, and a launchd job's plist
// for the words of its program.
const code = (f, src = read(f)) => {
  const k = kindOf(f);
  if (PACKAGE.test(k)) { try { return Object.values(JSON.parse(src).scripts ?? {}).join('\n'); } catch { return src; } }
  if (/\.plist$/i.test(k)) return src.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ');
  if (HASH.test(k) || (!JS_LIKE.test(k) && SHEBANG.test(src))) return src.replace(/(^|\s)#.*$/gm, '$1');
  return src.replace(/\/\*.*?\*\//g, ' ').replace(/^[ \t]*(?:\/\/|\/\*|\*(?=[\s/]|$)).*$/gm, '').replace(/(^|\s)\/\/.*$/gm, '$1');
};

// Playwright's packages, and the other drivers of browsers, by the names a file takes them by: among them those that
// start a Chrome of their own to measure a page (Lighthouse, its CI, sitespeed.io and its browsertime) and WebDriver's
// drivers (the second review's S-2, Mon 14 Dec 2026)
const PW_NAMES = String.raw`playwright(?:-core|-chromium|-webkit|-firefox|-extra)?|@playwright\/[\w-]+`;
const DRIVER_NAMES = String.raw`puppeteer(?:-[\w-]+)?|@puppeteer\/browsers|selenium-webdriver|webdriverio|@wdio\/[\w-]+|chrome-remote-interface|chrome-launcher|cypress|testcafe|nightwatch|lighthouse|@lhci\/cli|sitespeed\.io|browsertime|chromedriver|geckodriver|msedgedriver`;
const PACKAGE_NAMED = (names) => String.raw`['"\`](?:${names})(?:\/[^'"\`\s]*)?['"\`]`;          // the package, or a path of it
// a package whose name is a word of other code too (the page's own 'webdriver'; 'open'): only as an import or a require
const TAKEN_AS = (names) => String.raw`(?:\bfrom\s*|\b(?:import|require)\s*\(\s*|\bimport\s+)${PACKAGE_NAMED(names)}`;
const COMMAND_LINE = (names) => String.raw`\b(?:npx|bunx|pnpx)\s+(?:-[\w-]+(?:[ =]\S+)?\s+)*(?:${names})\b`;
// the command line of one installed on the machine (lighthouse "$URL", lhci autorun, chromedriver --port=9515)
const INSTALLED = String.raw`(?:^|[\s;&|(\/'"\`])(?:lighthouse|sitespeed\.io|browsertime|chromedriver|geckodriver|msedgedriver)(?:\s+(?:-|["'$]|https?:\/\/)|[ \t]*&)|\blhci\s+(?:autorun|collect|assert|upload|healthcheck|open|server|wizard)\b`;
// a driver by its Docker image, which starts a browser of its own in a container (docker run sitespeedio/sitespeed.io
// <url>: the third review's D8), Playwright's, Selenium's (and its images for an Apple chip, seleniarm's), Puppeteer's,
// sitespeed.io's, Cypress's and Lighthouse's (the fourth review's notes)
const DOCKER_IMAGE = String.raw`\b(?:sitespeedio\/(?:sitespeed\.io|browsertime)|mcr\.microsoft\.com\/playwright|(?:selenium|seleniarm)\/(?:standalone|node)-(?:chrome|chromium|firefox|edge)|ghcr\.io\/puppeteer\/puppeteer|cypress\/(?:included|browsers|factory)|femtopixel\/google-lighthouse)\b`;
// Python's import, which names a package with no quotes (from playwright.sync_api import …; import selenium); a line of
// JavaScript's (import x from '…') is not one
const PY_IMPORT = (names) => String.raw`(?:^|\n)[ \t]*(?:from[ \t]+(?:${names})\b[\w.]*[ \t]+import\b|import[ \t]+(?:${names})\b(?![ \t]*(?:from\b|,|\{)))`;
// Playwright's command line by the path of its script (node node_modules/playwright/cli.js screenshot <url>)
const PW_CLI = String.raw`\bplaywright(?:-core)?\/(?:[\w-]+\/)*cli\.js\b`;
// what a spawn or an exec is given first, by itself or first in a list (Python's subprocess.run(['open', …]), Bun's
// spawn([…])): adb (ADB_BIN, adbPath, this.adb) or a Chrome (the one the door resolves, Playwright's own executablePath(),
// a chromeBin), by the name that holds it
const SPAWN = String.raw`\b(?:run|spawn|spawnSync|exec|execSync|execFile|execFileSync|Popen|call|check_call|check_output|system|popen|Command)\s*\(\s*\[?\s*`;
// a browser, by its name or its id, as AppleScript and JavaScript for Automation name it
const BROWSERS = String.raw`Google Chrome|Safari|Chromium|Firefox|Microsoft Edge|Arc|Brave Browser|Opera|Vivaldi|Orion|com\.google\.Chrome|com\.apple\.Safari|org\.chromium\.Chromium|org\.mozilla\.firefox|com\.microsoft\.edgemac|com\.brave\.Browser|company\.thebrowser\.Browser|com\.operasoftware\.Opera|com\.vivaldi\.Vivaldi`;
const ADB_NAME = String.raw`(?:[\w$]+\s*\.\s*)*(?:[\w$]*_|[a-z][\w$]*(?=Adb))?(?:adb|ADB|Adb)(?:_?(?:BIN|PATH|EXE|CMD)|Bin|Path|Exe|Cmd|_bin|_path)?\b`;
const CHROME_NAME = String.raw`(?:[\w$]+\s*\.\s*)*(?:resolveChromeBin\s*\(\s*\)|testBrowserBin\s*\(\s*\)|executablePath\s*\(\s*\)|(?:[\w$]*_|[a-z][\w$]*(?=Chrom))?(?:chrome|Chrome|CHROME|chromium|Chromium|CHROMIUM)(?:_?(?:BIN|PATH|EXE)|Bin|Path|Exe|_bin|_path)?\b)`;
const anyOf = (...parts) => new RegExp(parts.join('|'));
const SIGNS = {
  // a browser launched or attached through Playwright (Python's by its own names: launch_persistent_context, …)
  launch: /\b(?:chromium|webkit|firefox)\s*\.\s*(?:launch|launchPersistentContext|launchServer|connect|connectOverCDP)\s*\(|\]\s*\.\s*(?:launch|launchPersistentContext|launchServer|connectOverCDP)\s*\(|\.\s*(?:launchPersistentContext|launchServer|connectOverCDP|launch_persistent_context|launch_server|connect_over_cdp)\s*\(|\b_(?:android|electron)\s*\.\s*\w+\s*\(/,
  // Playwright, or another driver of browsers, taken other than through the door: by its package or a path of it (the
  // second look's S1: 'playwright/test'), by the path a variable holds, by its command line (S3: npx playwright
  // screenshot <url>; one installed on the machine; Playwright's by the path of its script), or in Python (an import of
  // Playwright, Selenium or pyppeteer; Selenium's browsers)
  around: anyOf(
    PACKAGE_NAMED(`${PW_NAMES}|${DRIVER_NAMES}`), TAKEN_AS('webdriver'), DOCKER_IMAGE,
    String.raw`playwright\/index\.mjs|codex-primary-runtime|\bPLAYWRIGHT_MJS\b|\bJD_PLAYWRIGHT\b|\bresolvePlaywrightPath\b`, PW_CLI,
    COMMAND_LINE(`${PW_NAMES}|${DRIVER_NAMES}`), INSTALLED,
    String.raw`\b(?:pnpm|yarn)\s+(?:exec\s+|dlx\s+)?(?:${PW_NAMES})\b|\.bin\/(?:playwright|puppeteer|cypress|testcafe|nightwatch|wdio)\b|\bplaywright\s+(?:screenshot|pdf|open|codegen|test|cr|wk|ff|show-trace|run-server|launch-server)\b`,
    PY_IMPORT('playwright|selenium|pyppeteer'), String.raw`\bwebdriver\s*\.\s*(?:Chrome|ChromiumEdge|Edge|Firefox|Safari|Remote|Ie|WebKitGTK|WPEWebKit)\s*\(`,
  ),
  // a device, or a browser that is not driven: such a browser tells the page so (navigator.webdriver is false), and at a
  // live host the page then reports as a visitor's
  device: anyOf(
    // adb: by its name, its path or the name that holds it (S5), as a call, or as a command in a script, a string or a job
    // (`"$ADB_BIN" -s <serial> shell am start -d <url>` opens his phone's own Chrome)
    String.raw`['"\`](?:adb|xcrun|devicectl|simctl|safaridriver|\/usr\/bin\/safaridriver|ios_webkit_debug_proxy)['"\`]`,
    String.raw`['"\`][^'"\`\s]*\/adb(?:\.exe)?['"\`]`, String.raw`${SPAWN}${ADB_NAME}\s*[,)]`, String.raw`\badb\s*\(\s*['"\`]`,
    String.raw`(?:\badb(?:\.exe)?['"]?|\$\{?\w*(?:ADB|adb|Adb)\w*\}?"?)(?:\s+-[a-zA-Z]+(?:\s+['"]?[^\s'"]+['"]?)?)*\s+(?:shell|exec-out|exec-in|reverse|forward|install|install-multiple)\b`,
    // his iPad and Safari (devicectl, Safari's driver), the iOS Simulator's Safari at an address (S6), a browser told by
    // AppleScript (S7: tell app or application, by its name or its id) or by JavaScript for Automation (Application('…'),
    // openLocation), and his default browser opened by AppleScript's own open location (the second review's S-2)
    String.raw`\bdevicectl\b|\bsafaridriver\b|\bsimctl\s+(?:openurl|launch|spawn)\b|\bopen\s+location\b|\bopenLocation\s*\(`,
    String.raw`(?:\btell\s+app(?:lication)?\s+(?:id\s+)?|\bApplication\s*\(\s*)\\?["'\`](?:${BROWSERS})`,
    // a browser's debugging protocol (its switch in either spelling, and the file a kept profile names its port in: the
    // third review's S-a; its target list at /json with no tail: the fourth review's notes), a browser bound for other
    // clients (Playwright's bind, by its title: the fourth review's S1, refused by the door too), a web view of our own
    String.raw`\.\s*bind\s*\(\s*['"\`]`,
    String.raw`chrome_devtools_remote|webSocketDebuggerUrl|(?::(?:\d+|\$\{[^}]+\})|['"\`])\/json\/(?:version|new|list|protocol|activate|close)\b|(?::(?:\d+|\$\{[^}]+\})|['"\`])\/json(?=['"\`?#])|\/devtools\/(?:browser|page)\/|-remote-debugging-(?:port|pipe|address)|\bDevToolsActivePort\b|\bWKWebView\b`,
    // a Chrome started by hand: spawned by the name that holds it, given its one-shot switches, run in a script with them
    String.raw`${SPAWN}${CHROME_NAME}\s*[,)]|['"\`]--(?:dump-dom|print-to-pdf)\b|\b(?:spawn|spawnSync|execFile|execFileSync)\s*\([^;]{0,600}?['"\`]--headless\b`,
    String.raw`(?:^|[\s;&|(])--(?:headless|dump-dom|print-to-pdf|screenshot)\b|(?:Google\\? Chrome(?:\\? for\\? Testing)?|\bChromium|\bgoogle-chrome(?:-stable)?|\bchromium(?:-browser)?)['"]?\s+--?[a-z]`,
    // his own browser opened by the system: `open -a "Google Chrome" <url>` (S4), open or xdg-open at an address or run
    // by its path; macOS's own ways (NSWorkspace, Launch Services), Python's webbrowser, the npm package open, and
    // $BROWSER, a shell's name for his browser (the second review's S-2), here as no language but a shell reads it (with
    // its braces it is a sign where no template of JavaScript's can have written it: bracedBrowser, below)
    String.raw`\bxdg-open\b|\bopen\s+(?:-[A-Za-z]+\s+)*(?:-[A-Za-z]*[ab][A-Za-z]*\s|['"]?https?:\/\/|["']?\$\{?\w*(?:url|URL|Url|addr|ADDR|Addr|page|PAGE|Page|live|LIVE|Live|host|HOST|Host)\b)|${SPAWN}['"\`](?:\/usr\/bin\/)?(?:open|xdg-open)(?:['"\`]|\s)|['"\`]\/usr\/bin\/(?:open|xdg-open)['"\`]`,
    String.raw`\b(?:NSWorkspace|UIApplication)\b[^;\n]{0,60}\bopen(?:URLs?|Application|File)?(?:_\w*)?\s*[(:]|\bLSOpen\w*\s*\(`,
    String.raw`\b(?<workspace>[A-Za-z_]\w*)\s*=\s*\[?\s*NSWorkspace\b[^;\n]{0,30}?\bshared(?:Workspace)?\b[\s\S]*?\b\k<workspace>\s*(?:\.\s*|\s+)open(?:URLs?|Application|File)?(?:_\w*)?\s*[(:]`,
    String.raw`\b(?:__import__|import_module)\s*\(\s*['"]webbrowser['"]|\bwebbrowser\s*\.\s*(?:open(?:_new(?:_tab)?)?|get)\s*\(|(?:^|\s)-m\s*webbrowser\b|['"\`]-m['"\`]\s*,\s*['"\`]webbrowser\b`, PY_IMPORT('webbrowser'), TAKEN_AS('open'), String.raw`\$BROWSER\b["']?\s`,
  ),
  // the WebKit view, through its door
  view: /\bopenWebKit\s*\(/,
};
// $BROWSER with its braces (${BROWSER}, ${BROWSER:-open}) is a sign wherever no template of JavaScript's can have
// written it: in every file not of JavaScript's kind (a script of a shell, a package's scripts, a launchd job, Python's
// os.system('${BROWSER} …')), and in one of JavaScript's kind inside plain quotes (on its line, or carried on by a \ at
// the end of the line before), after a backslash, or with a shell's :-, :=, :? or :+ after the name
// (execSync('${BROWSER} ' + url) is a string a shell runs). In a template of its own (`${BROWSER} ready`) it is a name
// of the script's own, and is not (the third review's C1); until Tue 15 Dec 2026 the braces were read in a script of a
// shell alone, which missed two strings a shell runs that the sweep before it saw (the fourth review's J1 and J2).
const JS_KIND = /\.[cm]?[jt]sx?$/i, JS_FIRST_LINE = /^#!.*\b(?:node|deno|bun|tsx|ts-node)\b/;
const isJs = (f, src) => JS_KIND.test(kindOf(f)) || (!/\.[^./]+$/.test(kindOf(f)) && JS_FIRST_LINE.test(src));
/** The quote open after `text`, from `open`, its escaped marks taken out. */
const openAfter = (text, open = '') => {
  for (const ch of text.replace(/\\[\s\S]/g, '')) if (open ? ch === open : '\'"`'.includes(ch)) open = open ? '' : ch;
  return open;
};
function bracedBrowser(f, src, c) {
  const js = isJs(f, src);
  let carried = '';                                       // a plain string a \ at the end of the line before carries on
  for (const line of c.split('\n')) {
    const from = carried;
    for (const m of line.matchAll(/\$\{BROWSER\b/g)) {
      if (!js) return true;
      const before = line.slice(0, m.index);
      if (before.endsWith('\\') || /^:[-=?+]/.test(line.slice(m.index + m[0].length))) return true;
      if (/^['"]$/.test(openAfter(before, from))) return true;    // in a plain quote on its line, and no template's
    }
    const open = openAfter(line, from);
    carried = /^['"]$/.test(open) && /\\$/.test(line.replace(/\\\\/g, '')) ? open : '';
  }
  return false;
}
/** The signs a file's code shows, by its kind. */
const signsOf = (f, src, c = code(f, src)) => Object.fromEntries(Object.entries(SIGNS)
  .map(([k, re]) => [k, re.test(c) || (k === 'device' && bracedBrowser(f, src, c))]));
/** Playwright taken by a file: through the door, by an import or a require of its package or a path of it, by the path a
 *  variable holds, by its command line or the path of its script, or by Python's import. */
const PLAYWRIGHT_TAKEN = anyOf(
  String.raw`\bloadPlaywright\s*\(`, String.raw`\bfrom\s*${PACKAGE_NAMED(PW_NAMES)}`,
  String.raw`\b(?:import|require)\s*\(\s*(?:${PACKAGE_NAMED(PW_NAMES)}|(?:process\.env\.)?(?:PLAYWRIGHT_MJS|JD_PLAYWRIGHT)\b|resolvePlaywrightPath\s*\()`,
  COMMAND_LINE(PW_NAMES), PW_CLI, PY_IMPORT('playwright'),
);
const LIVE = /yaroslavvb\.github\.io|spacesheep\.(?:dev|app)\b/i;
const COLLECTOR = /fn-telemetry\.mathornament\.workers\.dev/i;
/** Never a live host or the collector in the file's code: what a device run loads is a copy served by the lab machine. */
const servedHere = (c) => !LIVE.test(c) && !COLLECTOR.test(c);

/** Whether the file imports `name` from `target` (a path from the root) by a relative path. */
function importsFrom(file, src, target, name) {
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"`]([^'"`]+)['"`]/g)) {
    if (!m[2].startsWith('.')) continue;
    const to = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[2]));
    if (to === target && new RegExp(`\\b${name}\\b`).test(m[1])) return true;
  }
  return false;
}

/** The files that may launch, attach or drive other than through a door: each with its reason, and what is checked of it
 *  instead (`ok`, over its code with the comments taken out). A key that ends in / names a folder. The list only gets
 *  shorter: a file that comes through a door, or no longer drives anything, is taken off it. */
const NAMED = {
  'tools/lib/playwright.mjs': {
    why: 'the door itself',
    then: 'loadPlaywright hands out Playwright behind guardPlaywright, and Chromium\'s rule gives the collector no address',
    ok: (c) => /return guardPlaywright\(mod\)/.test(c) && /~NOTFOUND/.test(c) && /withCollectorRules\(rest\.args, hosts\)/.test(c),
  },
  'tools/lib/webkit.mjs': {
    why: 'the WebKit view\'s door: a page in this Mac\'s own WebKit, off the screen',
    then: 'it refuses a host through which a page could reach the collector before anything starts, and lets the page reach 127.0.0.1 alone unless told',
    ok: (c) => /hosts = \['127\.0\.0\.1'\]/.test(c) && c.indexOf('= collectorInReach(hosts);') > 0
      && c.indexOf('= collectorInReach(hosts);') < c.indexOf('spawn(webkitBinary()'),
  },
  'tools/webkit/view.swift': {
    why: 'the WebKit view',
    then: 'every address is blocked but the given hosts\', and the page is told it is driven',
    ok: (c) => /"url-filter": "\.\*"\], "action": \["type": "block"\]/.test(c) && /'webdriver', \{ get: \(\) => true/.test(c),
  },
  'tools/sync-android.mjs': {
    why: 'device code (his approval of the nightly runs is bound to it): his phone\'s Chrome over adb and its debugging protocol',
    then: 'the page it builds is served by this machine through adb reverse at 127.0.0.1, and no live host or collector is named',
    ok: (c) => servedHere(c) && /baseUrl = `http:\/\/127\.0\.0\.1:\$\{HTTP_PORT\}\/index\.html`/.test(c) && /adb\('reverse'/.test(c),
  },
  'tools/perf/bench-android.mjs': {
    why: 'device code (tools/sync-android.mjs imports it): his phone\'s Chrome over adb and its debugging protocol',
    then: 'the page is served by this machine through adb reverse at 127.0.0.1, it takes no --url, and no live host or collector is named',
    ok: (c) => servedHere(c) && /`http:\/\/127\.0\.0\.1:\$\{opt\.httpPort\}\/index\.html`/.test(c) && !/['"`]--url['"`]|\bopt\.url\b/.test(c),
  },
  'tools/perf/bench-ios.mjs': {
    why: 'his iPad\'s Safari or Chrome, opened by devicectl',
    then: 'the page is served at this machine\'s own address, the log is paused before a scenario is measured, and no live host or collector is named',
    ok: (c) => servedHere(c) && /baseUrl = `http:\/\/\$\{hostIp\}:\$\{actualPort\}\/index\.html`/.test(c) && /skipLog\.setPaused\(true\)/.test(c),
  },
  'tools/perf/bench-safari.mjs': {
    why: 'Safari through safaridriver (the page is told it is driven; the session keeps nothing)',
    then: 'the page is served by this machine, the log is paused, and no live host or collector is named',
    ok: (c) => servedHere(c) && /skipLog\.setPaused\(true\)/.test(c),
  },
  'tools/perf/eval-fleet.mjs': {
    why: 'Chromium through the door; Safari through safaridriver (the page is told it is driven)',
    then: 'its Chromium comes through loadPlaywright, and no live host or collector is named',
    ok: (c) => /\bloadPlaywright\s*\(/.test(c) && servedHere(c),
  },
  'tools/perf/preflight.mjs': {
    why: 'asks which device answers (adb, devicectl, safaridriver); with --telemetry-budget it reads /api/usage from Node',
    then: 'it opens no page, and names no live host',
    ok: (c) => !/Page\.navigate|\.goto\s*\(|--payload-url|\/session\/[^'"`]*\/url/.test(c) && !LIVE.test(c),
  },
  'tools/perf/with-phone.mjs': {
    why: 'runs a command with a phone attached (AGENTS.md, "His devices, through the Intel")',
    then: 'it opens no page itself',
    ok: (c) => !/Page\.navigate|\.goto\s*\(|createTarget/.test(c) && servedHere(c),
  },
  'tools/jerk-daily/lab/play4x.mjs': {
    why: 'the mini\'s night: Playwright\'s stand-in for the tools it runs (PLAYWRIGHT_MJS), and Play at x4 on 127.0.0.1',
    then: 'every context answers the ingest path and counts the posts, a cell is measured only when the page\'s endpoint reads \'\', and no live host or collector is named',
    ok: (c) => servedHere(c) && /export function guardContext/.test(c) && /route\.fulfill/.test(c) && /tele\.endpoint !== ''/.test(c),
  },
  'tools/jerk-daily/lab/m5-run.mjs': {
    why: 'device code: his Chrome, headed through Playwright on the M5, in a fresh profile',
    then: 'the page is served on 127.0.0.1, a cell is measured only when its endpoint reads \'\', and no live host or collector is named',
    ok: (c) => servedHere(c) && /127\.0\.0\.1/.test(c) && /getEndpoint/.test(c),
  },
  'tools/jerk-daily/lab/mini-lab.sh': {
    why: 'the mini\'s night: hands the tools it runs play4x.mjs as their Playwright',
    then: 'every PLAYWRIGHT_MJS it sets is play4x.mjs',
    ok: (c) => [...c.matchAll(/PLAYWRIGHT_MJS=("[^"]*"|\S+)/g)].every((m) => m[1] === '"$HERE/play4x.mjs"') && /PLAYWRIGHT_MJS=/.test(c),
  },
  'tools/jerk-daily/lab/android-run.mjs': {
    why: 'device code: the patched tools/sync-android.mjs on his phone, watched',
    then: 'the suite is never given --url, and no live host or collector is named',
    ok: (c) => servedHere(c) && !/['"`]--url['"`]/.test(c),
  },
  'tools/jerk-daily/lib/lab/devices.mjs': {
    why: 'device code: ships the patched suite to a phone and the lab runs over ssh',
    then: 'the patched suite refuses to measure unless the page\'s endpoint reads \'\', and opens its tabs in a browser context of its own',
    ok: (c) => servedHere(c) && /getEndpoint\(\) === ''/.test(c) && /Target\.createBrowserContext/.test(c),
  },
  'tools/jerk-daily/lab/parse.mjs': {
    why: 'reads what ps, dumpsys and pmset print',
    then: 'it starts nothing (no child_process)',
    ok: (c) => !/['"`](?:node:)?child_process['"`]/.test(c),
  },
  'tools/jerk-daily/lib/score.mjs': {
    why: 'the morning page: the prompts it writes for an agent name adb commands (its RULES), as words to read',
    then: 'it starts nothing (no child_process), takes no Playwright and launches nothing',
    ok: (c) => !/['"`](?:node:)?child_process['"`]/.test(c) && !PLAYWRIGHT_TAKEN.test(c) && !SIGNS.launch.test(c),
  },
  'tools/jerk-daily/test/': {
    why: 'the night\'s tests, with stand-ins for adb, Chrome and Playwright',
    then: 'none takes Playwright (through the door, by an import, or by the path a variable holds) or launches or attaches a browser',
    ok: (c) => !SIGNS.launch.test(c) && !PLAYWRIGHT_TAKEN.test(c),
  },
  'test/served-build.test.js': {
    why: 'runs the ratchet in a scratch copy, with PLAYWRIGHT_MJS set to the repository\'s own Playwright',
    then: 'it copies tools/lib/playwright.mjs into that copy, so its browsers come through the door, and takes no Playwright itself',
    ok: (c) => /'tools\/lib\/playwright\.mjs'/.test(c) && !/import\(\s*(?:LOCAL_PW|env\.PLAYWRIGHT_MJS)/.test(c),
  },
  'test/soj-tools.test.js': {
    why: 'tests of the benches\' device probes, with a stand-in adb',
    then: 'it runs no adb, devicectl or browser of its own',
    ok: (c) => !/\b(?:execFileSync|spawnSync|execFile|spawn)\s*\(\s*['"`](?:adb|xcrun)['"`]/.test(c) && !/\bloadPlaywright\s*\(/.test(c),
  },
  'test/with-phone.test.js': {
    why: 'tests of tools/perf/with-phone.mjs with a stand-in adb',
    then: 'it runs no adb of its own',
    ok: (c) => /fakeAdb/.test(c) && !/\b(?:execFileSync|spawnSync|execFile|spawn)\s*\(/.test(c),
  },
  'test/collector-guard.test.js': {
    why: 'this test: one browser launched around the door on purpose, to show that the door is what stops the others',
    then: 'the browsers it launches are given 127.0.0.1 and a made-up name only',
    ok: (c) => /const MADE_UP = 'collector\.guard\.invalid'/.test(c),
  },
};

/** The launches that name collector: 'answered', and the files that hide the automation flag: each with its reason. */
const ANSWERED = {
  'tools/telemetry-hosts.mjs': 'loads the live hosts as a visitor does, to see that the page reports by itself: it must see the page\'s own post',
  'test/collector-guard.test.js': 'holds what \'answered\' does',
};
const HIDES_THE_FLAG = {
  'tools/telemetry-hosts.mjs': 'the page reports only when it is not driven, and this is the check that it does',
  'test/collector-guard.test.js': 'names the flag in its patterns; it hides nothing',
};
// the flag hidden: by Chromium's switches (Selenium's way too: excludeSwitches('enable-automation'), the second review's
// S-2), by a getter or a value that says false or nothing, by taking it away, or through the debugging protocol (the
// second look's S8: Emulation.setAutomationOverride)
const HIDES = /AutomationControlled|['"`]--enable-automation['"`]|excludeSwitches\b[^;\n]{0,80}enable-automation|webdriver['"`]?\s*,\s*\{[^}]{0,80}?\b(?:false|undefined|null)\b|__defineGetter__\s*\(\s*['"`]webdriver['"`]\s*,[^;\n]{0,80}?\b(?:false|undefined|null)\b|\bwebdriver['"`]?\s*:\s*\{[^}]{0,80}?\b(?:get|value)\b[^}]{0,40}?\b(?:false|undefined|null)\b|\bdelete\s+[\w$.()]*\.webdriver\b|setAutomationOverride/;
// a launch's collector named as anything but the default 'refused': a word in quotes, or a name, a member or an index
// (the review's R9: collector: COLLECTOR_MODES[1]); prose such as `reached the collector: ${n}` is not a launch's
const ANSWERS = /\bcollector\s*:\s*(?!['"`]refused['"`])(?:['"`][\w-]+['"`]|[A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*|\s*\[[^\]\n]*\])*)\s*[,})\n]/;

function sweptFiles() {
  const out = [];
  for (const d of SWEPT) {
    for (const f of fs.readdirSync(path.join(ROOT, d), { recursive: true }).map(String)) {
      if (/(^|\/)node_modules\//.test(f) || !isRead(f)) continue;
      if (fs.statSync(path.join(ROOT, d, f)).isFile()) out.push(path.posix.join(d, f));
    }
  }
  return out.sort();
}

function sweep() {
  const rows = [];
  for (const f of sweptFiles()) {
    const src = read(f), c = code(f, src);
    const s = signsOf(f, src, c);
    const drives = s.launch || s.around || s.device || s.view;
    const door = drives && !s.around && !s.device
      && (!s.launch || (importsFrom(f, src, 'tools/lib/playwright.mjs', 'loadPlaywright') && /\bloadPlaywright\s*\(/.test(c)))
      && (!s.view || importsFrom(f, src, 'tools/lib/webkit.mjs', 'openWebKit'));
    const named = Object.keys(NAMED).find((k) => (k.endsWith('/') ? f.startsWith(k) : f === k)) ?? null;
    rows.push({ f, c, s, drives, door, named, answers: ANSWERS.test(c), hides: HIDES.test(c) });
  }
  return rows;
}

test('the sweep reads a file\'s code whole: the mark of a comment inside a comment or a string hides no line but its own', () => {
  // The review's R1 (Sun 13 Dec 2026): a new tool in the usual shape, whose first comment names a glob and whose route
  // further down takes every address ('**/*' holds a */). The stripper of that day read neither its import nor its launch.
  const tool = [
    '// every print of docs/*.html, played at x4',
    "import { chromium } from 'playwright';",
    'const browser = await chromium.launch();',
    "await ctx.route('**/*', (r) => r.continue());",
    '/* a block comment',
    ' * of two lines, naming firefox.launch( */',
    "const b = 2; /* on one line */ await page.goto('https://example.invalid/');",
    'await page.close(); // and one after the code',
  ].join('\n');
  const c = code('tools/_r1.mjs', tool);
  assert.match(c, /from 'playwright'/, 'the import is read');
  assert.match(c, /chromium\.launch\(\)/, 'the launch is read');
  assert.match(c, /ctx\.route\('\*\*\/\*'/, 'the route is read');
  assert.match(c, /const b = 2;\s+await page\.goto\('https:\/\/example\.invalid\/'\)/, 'the code on both sides of a block comment on one line is read');
  assert.match(c, /await page\.close\(\);/);
  assert.doesNotMatch(c, /docs\/\*\.html|of two lines|firefox|on one line|and one after/, 'and the comments are not');
  assert.ok(SIGNS.around.test(c) && SIGNS.launch.test(c), 'so the sweep sees a launch around the door');
  // a shell script's comments go after a #, and its commands stay
  assert.equal(code('tools/_r1.sh', '# adb shell am start\nnode x.mjs # a note\n'), '\nnode x.mjs \n');
});

// Each way around the door, or of driving a device or a browser that is not driven, that the sweep must see, in a file of
// its own kind: the second look's S1 to S7 (Sun 13 Dec 2026, none of them seen that day), then the rest of their class
// (Mon 14 Dec 2026); and what it must not take for one.
const SOMEWHERE = 'https://example.invalid/#print=jets&skiplog=on';
const SEEN = [
  ['around', 'tools/_a.mjs', "import { chromium as engine } from 'playwright/test';\nawait engine.launch();"],   // S1 (and S9, beside the door)
  ['around', 'tools/_a.ts', 'const pw = await import(process.env.PLAYWRIGHT_MJS as string);\nawait pw.chromium.launch();'],   // S2
  ['around', 'tools/_a.sh', `npx playwright screenshot "${SOMEWHERE}" /tmp/x.png`],                                  // S3
  ['device', 'tools/_a.sh', `open -a "Google Chrome" "${SOMEWHERE}"`],                                                // S4
  ['device', 'tools/_a.mjs', "const ADB_BIN = '/opt/homebrew/bin/adb';\nexecFileSync(ADB_BIN, ['-s', s, 'shell', 'am', 'start', '-d', url]);"],   // S5
  ['device', 'tools/_a.mjs', "execSync('xcrun simctl openurl booted ' + url);"],                                     // S6
  ['device', 'tools/_a.sh', `osascript -e 'tell application "Safari" to open location "${SOMEWHERE}"'`],            // S7
  ['around', 'tools/_a.mts', "import { chromium } from 'playwright-chromium';"],
  ['around', 'tools/_a.mjs', "import CDP from 'chrome-remote-interface';"],
  ['around', 'tools/_a/package.json', `{ "scripts": { "live": "npx playwright open ${SOMEWHERE}" } }`],
  ['device', 'tools/_a.zsh', '"$CHROME" --headless=new --dump-dom "$URL"'],
  ['device', 'tools/_a', '#!/bin/bash\nadb shell am start -d "$URL"'],
  ['device', 'tools/_a.sh', '"$ADB_BIN" -s "$SERIAL" shell am start -d "$URL"'],
  ['device', 'tools/_a.plist.in', '<array><string>/opt/homebrew/bin/adb</string><string>shell</string><string>am</string><string>start</string></array>'],
  ['device', 'tools/_a.mjs', "spawn('open', ['-a', 'Google Chrome', url]);"],
  ['device', 'tools/_a.sh', 'xdg-open "$URL"'],
  ['device', 'tools/_a.mjs', 'spawn(chromium.executablePath(), [url]);'],
  ['device', 'tools/_a.mjs', 'spawn(chromeBin, [url]);'],
  ['device', 'tools/_a.sh', '"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --user-data-dir=/tmp/x "$URL"'],
  // (and one for each part of the signs that no shape above sees alone)
  ['around', 'tools/_a.sh', 'npx -y cypress run --browser chrome'],
  ['around', 'tools/_a.sh', './node_modules/.bin/playwright test'],
  ['device', 'tools/_a.mjs', "const phone = { adb: '/opt/homebrew/bin/adb' };"],
  ['device', 'tools/_a.mjs', "execFileSync(deps.adbBin, ['-s', s, 'shell', 'am', 'start', '-d', url]);"],
  ['device', 'tools/_a.mjs', "spawn('adb', ['reverse', 'tcp:8771', 'tcp:8771']);"],
  ['device', 'tools/_a.mjs', "await adb('shell', 'am', 'start', '-d', url);"],
  ['device', 'tools/_a.mjs', "const v = await (await fetch('http://127.0.0.1:9222/json/version')).json();"],
  // the second review's S-2 (Mon 14 Dec 2026), none of them seen that day: his browser opened by the system (the npm
  // package open, Python's webbrowser and subprocess, Swift's NSWorkspace), told by AppleScript or JavaScript for
  // Automation, the drivers that start a Chrome of their own (Lighthouse, its CI, sitespeed.io, chromedriver, webdriver),
  // Python's Playwright and Selenium, Playwright's script by its path; each part of the new signs held alone by a shape
  ['device', 'tools/_a.mjs', `import open from 'open';\nawait open('${SOMEWHERE}');`],                                  // O1
  ['device', 'tools/_a.py', `import webbrowser as w\nw.open('${SOMEWHERE}')`],                                          // O3
  ['device', 'tools/_a.py', 'from x import webbrowser\nwebbrowser.open_new_tab(URL)'],
  ['device', 'tools/_a.py', "subprocess.run(['open', '-a', 'Google Chrome', URL])"],                                    // O4
  ...['subprocess.Popen', 'subprocess.call', 'subprocess.check_call', 'subprocess.check_output', 'os.system', 'os.popen', 'new Deno.Command']
    .map((call) => ['device', 'tools/_a.py', `${call}('open ' + URL)`]),
  ['device', 'tools/_a.swift', `NSWorkspace.shared.open(URL(string: "${SOMEWHERE}")!)`],                                // O5
  ['device', 'tools/_a.swift', 'let p = Process()\np.executableURL = URL(fileURLWithPath: "/usr/bin/open")\np.arguments = [url]'],
  ['device', 'tools/_a.sh', `osascript -e 'tell app "Safari" to make new document with properties {URL:"${SOMEWHERE}"}'`],   // O6
  ['device', 'tools/_a.sh', `osascript -e 'tell application id "com.google.Chrome" to activate'`],
  ['device', 'tools/_a.sh', `osascript -l JavaScript -e "Application('Google Chrome').openLocation('${SOMEWHERE}')"`],   // O7
  ['device', 'tools/_a.js', `Application('Safari').windows[0].currentTab.url = '${SOMEWHERE}';`],
  ['device', 'tools/_a.js', `const app = Application.currentApplication();\napp.includeStandardAdditions = true;\napp.openLocation('${SOMEWHERE}');`],
  ['device', 'tools/_a.sh', `osascript -e 'open location "${SOMEWHERE}"'`],                                             // Y2, alone
  ['device', 'tools/_a.sh', '"$BROWSER" "$URL"'],
  ['around', 'tools/_a.sh', 'npx lighthouse "$URL" --output=json'],                                                     // D1
  ['around', 'tools/_a.mjs', "import lighthouse from 'lighthouse';"],                                                   // D2
  ['around', 'tools/_a.sh', 'npx @lhci/cli autorun --collect.url="$URL"'],                                              // D3
  ['around', 'tools/_a.sh', 'npx sitespeed.io "$URL"'],                                                                 // D4
  ...['sitespeed.io', 'browsertime', 'geckodriver', 'msedgedriver'].map((name) => ['around', 'tools/_a.mjs', `const driver = await import('${name}');`]),
  ...['lighthouse "$URL" --view', 'sitespeed.io "$URL"', 'browsertime https://example.invalid/', 'chromedriver --port=9515', 'geckodriver &', '/opt/bin/msedgedriver --port=9516']
    .map((command) => ['around', 'tools/_a.sh', command]),                                                              // installed on the machine
  ['around', 'tools/_a.sh', 'lhci autorun'],
  ['around', 'tools/_a.mjs', "spawn('chromedriver', ['--port=9515']);"],                                                // D5
  ['around', 'tools/_a.mjs', "import WebDriver from 'webdriver';"],                                                     // D6
  ['launch', 'tools/_a.py', "ctx = p.chromium.launch_persistent_context('/tmp/x', headless=True)"],                     // P1
  ['launch', 'tools/_a.py', "b = p.chromium.connect_over_cdp('http://127.0.0.1:9222')"],                                // P2
  ['around', 'tools/_a.py', 'from playwright.sync_api import sync_playwright'],
  ['around', 'tools/_a.py', 'from selenium import webdriver'],                                                          // P3
  ['around', 'tools/_a.py', 'from x import webdriver\ndriver = webdriver.Chrome(options=o)'],
  ['around', 'tools/_a.mjs', "spawn(process.execPath, ['node_modules/playwright/cli.js', 'screenshot', url, 'x.png']);"],   // P4
  // the third review's S-a (Tue 15 Dec 2026): a debugging port a launch opens, by the switch with one dash, and a kept
  // profile's port read from its DevToolsActivePort by a client of the tool's own
  ['device', 'tools/_a.mjs', "const b = await pw.chromium.launch({ args: ['-remote-debugging-port=9333'] });"],               // W2
  ['device', 'tools/_a.mjs', "const [port, at] = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\\n');\nconst ws = new WebSocket(`ws://127.0.0.1:${port}${at}`);"],   // W3
  // the third review's notes: spellings inside families the words name, none seen at 8ac5eda
  ['device', 'tools/_a.mjs', "const v = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json();"],   // W4
  ['device', 'tools/_a.mjs', 'const ws = new WebSocket(`ws://127.0.0.1:${p}/devtools/browser/${id}`);'],
  ['device', 'tools/_a.sh', 'python3 -m webbrowser -t "$URL"'],                                                         // B1
  ['device', 'tools/_a.mjs', "spawnSync('python3', ['-m', 'webbrowser', url]);"],
  ['device', 'tools/_a.py', 'from AppKit import NSWorkspace, NSURL\nNSWorkspace.sharedWorkspace().openURL_(NSURL.URLWithString_(URL))'],   // B2
  ['around', 'tools/_a.sh', `docker run --rm sitespeedio/sitespeed.io:38.0.0 "${SOMEWHERE}"`],                         // D8
  ['around', 'tools/_a.sh', 'docker run -d -p 4444:4444 selenium/standalone-chrome:latest'],
  ['around', 'tools/_a.mjs', "import puppeteer from 'puppeteer-extra';"],                                              // D10
  ['around', 'tools/_a.mjs', "const { chromium } = require('playwright-extra');"],
  ['around', 'tools/_a.mjs', "import { test } from '@playwright/experimental-ct-react';"],
  // the fourth review's notes: more spellings inside those families, none seen at cac5467
  ['device', 'tools/_a.py', "__import__('webbrowser').open(URL)"],                                                    // B3
  ['device', 'tools/_a.py', "importlib.import_module('webbrowser').open_new(URL)"],                                    // B4
  ['device', 'tools/_a.swift', 'let ws = NSWorkspace.shared\nws.open(URL(string: url)!)'],                              // B5
  ['device', 'tools/_a.py', 'ws = NSWorkspace.sharedWorkspace()\nws.openURL_(NSURL.URLWithString_(URL))'],
  ['device', 'tools/_a.m', 'NSWorkspace *ws = [NSWorkspace sharedWorkspace];\n[ws openURL:url];'],
  ['around', 'tools/_a.sh', 'docker run --rm -v "$PWD:/e2e" -w /e2e cypress/included:13.6.0'],                        // D11
  ['around', 'tools/_a.sh', 'docker run -d -p 4444:4444 seleniarm/standalone-chromium:latest'],                       // D13
  ['around', 'tools/_a.sh', 'docker run --rm femtopixel/google-lighthouse "$URL"'],                                   // D14
  ['device', 'tools/_a.mjs', "const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');"],   // W5
  ['device', 'tools/_a.mjs', "const list = await (await fetch('http://127.0.0.1:' + port + '/json')).json();"],
  ['device', 'tools/_a.mjs', "import { loadPlaywright } from './lib/playwright.mjs';\nconst b = await (await loadPlaywright()).chromium.launch();\nconst { endpoint } = await b.bind('a tool', { host: '127.0.0.1', port: 0 });"],   // W7
  // $BROWSER (the third review's C1): as no language but a shell reads it, and with its braces where no template of
  // JavaScript's can have written it (the fourth review's J1 to J5): in a file of another kind, and in one of
  // JavaScript's kind inside plain quotes (on its line, or carried on by a \ at the end of the line before), after a
  // backslash or with a shell's :- after the name, each part alone
  ['device', 'tools/_a.mjs', "execSync('$BROWSER ' + url);"],
  ['device', 'tools/_a.sh', '${BROWSER:-open} "$URL"'],
  ['device', 'tools/_a', '#!/bin/sh\n${BROWSER} "$1"'],
  ['device', 'tools/_a/package.json', '{ "scripts": { "look": "${BROWSER:-open} http://127.0.0.1:8771/" } }'],
  ['device', 'tools/_a.mjs', "execSync('${BROWSER} ' + url);"],                                                      // J1
  ['device', 'tools/_a.py', "os.system('${BROWSER} \"' + url + '\"')"],                                                // J2
  ['device', 'tools/_a.mjs', 'execSync(`\\${BROWSER} ${url}`);'],                                                     // J3
  ['device', 'tools/_a.mjs', "spawn('sh', ['-c', '${BROWSER:-open} \"$0\"', url]);"],                                 // J4
  ['device', 'tools/_a.plist', '<array><string>/bin/sh</string><string>-c</string><string>${BROWSER:-open} http://127.0.0.1:8771/</string></array>'],   // J5
  ['device', 'tools/_a.plist', '<array><string>/bin/sh</string><string>-c</string><string>${BROWSER} http://127.0.0.1:8771/</string></array>'],
  ['device', 'tools/_a.py', 'script = """\n${BROWSER} "$URL"\n"""\nos.system(script)'],
  ['device', 'tools/_a.mjs', "execSync(\"it's \\\"${BROWSER}\\\" \" + url);"],
  ['device', 'tools/_a.mjs', "execSync('exec \\\n${BROWSER} \"' + url + '\"');"],
  ['device', 'tools/_a.mjs', 'const t = `one\n${BROWSER:-open} x`;'],
];
const NOT_SEEN = [
  ['tools/_a.mjs', "await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--headless=new'] });"],
  ['tools/_a.mjs', "fs.openSync(f, 'r'); window.open(url); const note = 'open the page and look';\nconst m = /(\\d+) devices/.exec(adbOut), v = /(\\d+)/.exec(chromeVersion);"],
  ['tools/_a.sh', 'open "$OUT/report.html"\nnode tools/check.mjs --filter x'],
  ['tools/_a.sh', '# adb shell am start -d "$URL", and open -a "Google Chrome", in a comment\nnode x.mjs'],
  ['tools/_a.py', "with open(path) as f:\n    data = f.read()\nprint('run lighthouse on it, later')"],
  ['tools/_a.mjs', "import { open } from 'node:fs/promises';\nconst fd = await open(file), state = 'open';\nObject.defineProperty(Navigator.prototype, 'webdriver', { get: () => true });"],
  ['tools/_a.mjs', "import playwright, { loadPlaywright } from '../lib/door.mjs';\nimport selenium from './notes.mjs';"],
  ['tools/_a.mjs', "const busy = [{ name: 'a driver', re: /chromedriver|geckodriver/ }, { re: /lighthouse/ }];"],
  ['tools/_a.sh', `osascript -e 'tell application "Finder" to activate'`],
  ['tools/_a.mjs', "const report = 'playwright-report/index.html', api = base + '/api/json/version', tools = 'puppeteer and playwright';"],
  ['tools/_a.py', "subprocess.run(['python3', '-m', 'http.server', '8771'])\nws.url = f'{base}/devtools-notes/'"],
  ['tools/_a.mjs', "const BROWSER = 'chromium';\nconsole.log(`${BROWSER} ready`);"],                                   // C1
  ['tools/_a', '#!/usr/bin/env node\nconsole.log(`${BROWSER} ready`);'],
  ['tools/_a.ts', "const a = 'x', b = `\"${BROWSER}\" is ready: it's ${BROWSER}, \\` ${BROWSER}`;"],
  ['tools/_a.mjs', 'const t = `one\n${BROWSER} ready`;'],
  ['tools/_a.swift', 'let ws = NSWorkspace.shared\nlet app = ws.frontmostApplication'],
  ['tools/_a.mjs', "const type = 'application/json', f = handler.bind(this), g = send.bind(session, 'x');"],
];

test('the sweep reads every file but data and documents, each by its kind, and sees each way around the door its second look and second review found', () => {
  for (const f of ['tools/a.ts', 'tools/a.mts', 'tools/a.zsh', 'tools/a', 'tools/a/package.json', 'tools/a.plist.in', 'tools/a.sh.in', 'tools/a.unknown', 'tools/a.py', 'tools/a.swift']) assert.ok(isRead(f), `read: ${f}`);
  for (const f of ['tools/a/README.md', 'tools/a.json', 'test/fixtures/a.jsonl', 'tools/a.html', 'tools/a.png', 'tools/a.csv']) assert.ok(!isRead(f), `not read: ${f}`);
  // and the file of every shape below is one the sweep reads (the third review's S-c, Tue 15 Dec 2026: with .py among the
  // kinds not read, every test passed, for the tree holds no Python file and this test read each shape's code alone)
  for (const [, f] of SEEN) assert.ok(isRead(f), `read, so a shape of its kind is seen in the tree: ${f}`);
  for (const [sign, f, text] of SEEN) assert.ok(signsOf(f, text)[sign], `seen as ${sign}: ${f}: ${text}`);
  for (const [f, text] of NOT_SEEN) assert.ok(!signsOf(f, text).around && !signsOf(f, text).device, `not a way around: ${f}: ${text}`);
  // S8: the flag hidden through the debugging protocol, or taken away; a view that says it is driven hides nothing
  assert.match("await cdp.send('Emulation.setAutomationOverride', { enabled: false });", HIDES);
  assert.match('delete Object.getPrototypeOf(navigator).webdriver;', HIDES);
  assert.doesNotMatch("Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => true, configurable: true });", HIDES);
  // H1 (the third review's notes): by __defineGetter__, and by defineProperties' own field
  assert.match("navigator.__defineGetter__('webdriver', () => false);", HIDES);
  assert.match('Object.defineProperties(navigator, { webdriver: { get: () => undefined } });', HIDES);
  assert.doesNotMatch("navigator.__defineGetter__('webdriver', () => true);", HIDES);
  // Selenium's way, in JavaScript and in Python (the second review's S-2)
  assert.match("options.excludeSwitches('enable-automation');", HIDES);
  assert.match("options.add_experimental_option('excludeSwitches', ['enable-automation'])", HIDES);
  // the folder of the night's tests is held to every way of taking Playwright
  for (const t of ['const pw = await loadPlaywright();', "import { chromium } from 'playwright/test';", "await import('playwright-core/lib/server')", 'npx playwright test',
    'node node_modules/playwright/cli.js screenshot x', 'from playwright.async_api import async_playwright']) assert.match(t, PLAYWRIGHT_TAKEN);
});

test('every file that launches a browser, attaches to one or drives a device comes through a door, or is named with its reason', () => {
  const rows = sweep(), driving = rows.filter((r) => r.drives);
  assert.ok(driving.filter((r) => r.door).length >= 25, 'the sweep finds the launchers (31 came through the door on Sun 13 Dec 2026)');
  assert.deepEqual(driving.filter((r) => !r.door && !r.named).map((r) => r.f), [],
    'these launch a browser, attach to one or drive a device around tools/lib/playwright.mjs (loadPlaywright) and have no place in NAMED');
  assert.deepEqual(rows.filter((r) => r.named && r.drives && !r.door && !NAMED[r.named].ok(r.c)).map((r) => `${r.f}: ${NAMED[r.named].then}`), [],
    'these are named, and no longer hold what they are named for');
  const used = new Set(driving.filter((r) => r.named && !r.door).map((r) => r.named));
  assert.deepEqual(Object.keys(NAMED).filter((k) => !used.has(k)), [],
    'these are named and need not be (they come through a door now, or drive nothing): take them off the list');
});

test('a launch that has the collector answered, and a browser that hides that it is driven, are each named with the reason', () => {
  const rows = sweep();
  assert.deepEqual(rows.filter((r) => r.answers && !ANSWERED[r.f]).map((r) => r.f), [], 'these name collector: \'answered\' and have no reason in ANSWERED');
  assert.deepEqual(rows.filter((r) => r.hides && !HIDES_THE_FLAG[r.f]).map((r) => r.f), [], 'these hide the automation flag and have no reason in HIDES_THE_FLAG');
  assert.deepEqual(Object.keys(ANSWERED).filter((f) => !rows.find((r) => r.f === f && r.answers)), [], 'named in ANSWERED, and no longer answering: take them off');
  assert.deepEqual(Object.keys(HIDES_THE_FLAG).filter((f) => !rows.find((r) => r.f === f && r.hides)), [], 'named in HIDES_THE_FLAG, and no longer hiding: take them off');
});

test('the guard knows the collector by the names the page, the replay and the collector itself use', () => {
  assert.equal(new URL(DEFAULT_TELEMETRY_ENDPOINT).hostname, DOOR.COLLECTOR_HOST, 'the page posts its episodes there');
  assert.equal(new URL(DEFAULT_DASHBOARD_URL).hostname, DOOR.COLLECTOR_HOST, 'the page links its dashboard there');
  assert.equal(new URL(DEFAULT_API_ORIGIN).hostname, DOOR.COLLECTOR_HOST, 'a replay reads its episode there');
  const wrangler = fs.readFileSync(path.join(ROOT, 'collector', 'wrangler.jsonc'), 'utf8');
  assert.match(wrangler, /"name":\s*"fn-telemetry"/, 'the worker is fn-telemetry');
  assert.doesNotMatch(wrangler, /"routes?"\s*:|"custom_domain"/, 'and it has no address but its workers.dev names: a new one must be added to COLLECTOR_HOSTS');
  assert.ok(DOOR.COLLECTOR_HOST.startsWith('fn-telemetry.'));
  for (const h of ['fn-telemetry.mathornament.workers.dev', 'FN-TELEMETRY.mathornament.workers.dev.', '1a2b3c4d-fn-telemetry.mathornament.workers.dev']) assert.ok(DOOR.isCollectorHost(h), h);
  for (const h of ['127.0.0.1', 'localhost', 'yaroslavvb.github.io', 'spacesheep.dev', 'x.spacesheep.app', 'fn-telemetry.mathornament.workers.dev.example', 'other.mathornament.workers.dev', '']) assert.ok(!DOOR.isCollectorHost(h), h);
});

test('the WebKit view is given no host through which a page could reach the collector (it lets through every address that begins with a host)', () => {
  for (const hosts of [['fn-telemetry.mathornament.workers.dev'], ['FN-TELEMETRY.mathornament.workers.dev.'], ['fn-telemetry'], ['fn-telemetry.mathornament'],
    ['127.0.0.1,fn-telemetry.mathornament.workers.dev'], ['fn-telemetry.mathornament.workers.dev/api'], ['fn-telemetry.mathornament.workers.dev:443'], ['127.0.0.1', '1a2b3c4d-fn-telemetry.mathornament.workers.dev']]) {
    assert.ok(collectorInReach(hosts), `refused: ${JSON.stringify(hosts)}`);
  }
  for (const hosts of [['127.0.0.1'], ['localhost'], ['yaroslavvb.github.io'], ['127.0.0.1', 'example.invalid'], [], ['fn-telemetry.mathornament.workers.dev.example']]) {
    assert.equal(collectorInReach(hosts), '', `let through: ${JSON.stringify(hosts)}`);
  }
});

// ------------------------------------------------------------------------------------- the door, over a stand-in
const STAND_IN = `
export const seen = { launches: [], routes: [], contexts: [], binds: [] };
function bindable(name, browser) {                                  // a browser bound for other clients: what it was asked
  browser.bind = async (title, o) => { seen.binds.push({ engine: name, title, o }); return { endpoint: 'ws://127.0.0.1:1/' }; };
  return browser;
}
function cdpSession() {                                              // the debugging protocol: what it is sent
  const s = { sent: [], async send(method, params) { s.sent.push([method, params]); return { ok: method }; }, on() {}, async detach() {} };
  return s;
}
function routable(o) {
  o.routes = [];
  o.route = async (match, handler) => { o.routes.push({ match, handler }); seen.routes.push(o); };
  o.unroute = async (match, handler) => { o.routes = o.routes.filter((r) => !(r.match === match && (!handler || r.handler === handler))); };
  o.unrouteAll = async () => { o.routes = []; };
  return o;
}
function requestApi() {                                             // a context's request API: what it would send
  const q = { sent: [], async fetch(u, o) { q.sent.push({ given: typeof u === 'string' ? u : u?.url?.(), ...o }); return { ok: true }; } };
  for (const m of ['get', 'post', 'put', 'patch', 'delete', 'head']) q[m] = async function (u, o) { return this.fetch(u, { ...o, method: m.toUpperCase() }); };
  return q;
}
function context(browser) {
  const ctx = routable({ made: [], listeners: [], request: requestApi() });
  const page = () => { const p = routable({ context: () => ctx, request: ctx.request }); ctx.made.push(p); for (const f of ctx.listeners) f(p); return p; };
  ctx.newPage = async () => page();
  ctx.popup = page;                                                   // a page the page itself opens (window.open)
  ctx.pages = () => ctx.made.slice();
  ctx.on = (event, f) => { if (event === 'page') ctx.listeners.push(f); };
  ctx.browser = () => browser;
  ctx.newCDPSession = async () => cdpSession();
  return ctx;
}
function type(name) {
  const t = {
    name: () => name,
    executablePath: () => '/stand-in/' + name,
    async launch(opts) {
      seen.launches.push({ engine: name, how: 'launch', opts });
      const browser = bindable(name, { browserType: () => t, async newContext(o) { seen.contexts.push(o); return context(browser); }, async newPage(o) { return (await this.newContext(o)).newPage(); }, newBrowserCDPSession: async () => cdpSession() });
      return browser;
    },
    async launchPersistentContext(dir, opts) {
      seen.launches.push({ engine: name, how: 'persistent', dir, opts });
      const browser = bindable(name, { browserType: () => t, async newContext(o) { seen.contexts.push(o); return context(browser); }, newBrowserCDPSession: async () => cdpSession() });   // (Playwright 1.62 gives it one)
      const ctx = context(browser);
      await ctx.newPage();                                            // a kept profile opens with a page
      return ctx;
    },
    async launchServer(opts) { seen.launches.push({ engine: name, how: 'server', opts }); return {}; },
    async connect() { throw new Error('the stand-in was asked to connect'); },
    async connectOverCDP() { throw new Error('the stand-in was asked to connect over CDP'); },
  };
  return t;
}
export const chromium = type('chromium'), webkit = type('webkit'), firefox = type('firefox');
export const devices = { 'Stand-in': { viewport: { width: 1, height: 1 } } };
export const _android = { devices: async () => [] }, _electron = { launch: async () => null };
export default { chromium, webkit, firefox, devices, _android, _electron };
`;

test('the door, over a stand-in Playwright: every launch is given the guard, in each engine and both ways, and every way around it is refused', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collector-guard-'));
  const file = path.join(dir, 'playwright.mjs');
  fs.writeFileSync(file, STAND_IN);
  const was = process.env.PLAYWRIGHT_MJS;
  process.env.PLAYWRIGHT_MJS = file;
  try {
    const stand = await import(pathToFileURL(file).href);
    const pw = await DOOR.loadPlaywright();
    const RULE = `--host-resolver-rules=${DOOR.collectorRules()}`;
    assert.equal(RULE, '--host-resolver-rules=MAP fn-telemetry.mathornament.workers.dev ~NOTFOUND, MAP fn-telemetry.mathornament.workers.dev. ~NOTFOUND, '
      + 'MAP *-fn-telemetry.mathornament.workers.dev ~NOTFOUND, MAP *-fn-telemetry.mathornament.workers.dev. ~NOTFOUND', 'each name, and each with its final dot');
    const last = () => stand.seen.launches.at(-1);

    // Chromium: the rule in every launch, first among the rules; the way named is not passed on
    await pw.chromium.launch({ headless: true, args: ['--enable-webgl'] });
    assert.deepEqual(last().opts.args, ['--enable-webgl', RULE]);
    assert.ok(!('collector' in last().opts));
    await pw.chromium.launch({ args: ['--host-resolver-rules=MAP a.test 127.0.0.1', '--x'] });
    assert.deepEqual(last().opts.args, ['--x', `${RULE}, MAP a.test 127.0.0.1`], 'a caller\'s own rules stand after the collector\'s');
    await pw.chromium.launch({ args: ['-host-resolver-rules=MAP b.test 127.0.0.1'] });
    assert.deepEqual(last().opts.args, [`${RULE}, MAP b.test 127.0.0.1`], 'and so do rules spelt with one dash, which Chromium takes as the same switch');
    await pw.chromium.launch({ args: ['--no-proxy-server', '-enable-webgl', '--proxy-bypass-list=<-loopback>'] });
    assert.deepEqual(last().opts.args, ['--no-proxy-server', '-enable-webgl', '--proxy-bypass-list=<-loopback>', RULE], 'other switches are the caller\'s, in either spelling');
    await pw.chromium.launchPersistentContext('/kept/profile', {});
    assert.deepEqual(last().opts.args, [RULE, '--no-proxy-server'], 'a kept profile too, and with no proxy: its own preferences may name one (the second look\'s N2)');
    await pw.chromium.launchPersistentContext('/kept/profile', { args: ['--no-proxy-server'] });
    assert.deepEqual(last().opts.args, ['--no-proxy-server', RULE], 'once');
    // a server, in every engine and both ways: its browser is reached by a client the door does not hand out, which
    // makes its contexts past the guard (through a server the door had launched, Playwright's own client made a context
    // with a proxy that took a guarded browser's post to a stand-in proxy, Tue 15 Dec 2026)
    const launched = stand.seen.launches.length;
    for (const engine of ['chromium', 'webkit', 'firefox']) {
      for (const collector of [undefined, 'answered']) await assert.rejects(async () => pw[engine].launchServer({ collector }), /client the door does not hand out/, `${engine} server, ${collector ?? 'refused'}`);
    }
    assert.equal(stand.seen.launches.length, launched, 'and no server reached Playwright');
    // and the same server opened after the launch: bind() on a browser the door launched or a kept profile's, in every
    // engine and both ways, by a WebSocket or a socket's path (the fourth review's S1, Tue 15 Dec 2026: Playwright's own
    // connect() there, around the door, made a context with a proxy that took a guarded browser's post to a stand-in proxy)
    for (const engine of ['chromium', 'webkit', 'firefox']) {
      for (const collector of [undefined, 'answered']) {
        const how = `${engine}, ${collector ?? 'refused'}`;
        await assert.rejects(async () => (await pw[engine].launch({ collector })).bind('a tool', { host: '127.0.0.1', port: 0 }), /client the door does not hand out/, `${how}: a launched browser bound by a WebSocket`);
        await assert.rejects(async () => (await pw[engine].launch({ collector })).bind('a tool'), /client the door does not hand out/, `${how}: and by a socket's path`);
        await assert.rejects(async () => (await pw[engine].launchPersistentContext('/kept', { collector })).browser().bind('a tool'), /client the door does not hand out/, `${how}: a kept profile's browser bound`);
      }
    }
    assert.deepEqual(stand.seen.binds, [], 'and no bind reached Playwright');

    // 'refused' in Chromium puts no route (interception and the cache stay as they were); 'answered' answers
    const refused = await (await pw.chromium.launch({})).newContext();
    assert.equal(refused.routes.length, 0);
    const answered = await (await pw.chromium.launch({ collector: 'answered' })).newContext();
    assert.deepEqual(last().opts.args, [RULE], 'the rule stays under the answer');
    assert.equal(answered.routes.length, 1);
    const [{ match, handler }] = answered.routes;
    for (const u of ['https://fn-telemetry.mathornament.workers.dev/api/ingest', 'https://fn-telemetry.mathornament.workers.dev/api/episodes/12', 'https://a1b2-fn-telemetry.mathornament.workers.dev/']) assert.ok(match(new URL(u)), u);
    for (const u of ['http://127.0.0.1:8771/api/ingest', 'https://yaroslavvb.github.io/orbiflow/', 'https://fn-telemetry.mathornament.workers.dev.example/']) assert.ok(!match(new URL(u)), u);
    let got = null;
    await handler({ fulfill: async (r) => { got = r; }, abort: async (e) => { got = `abort ${e}`; } });
    assert.deepEqual(got, { ...DOOR.COLLECTOR_ANSWER, headers: { ...DOOR.COLLECTOR_ANSWER.headers } });
    assert.equal(got.body, '{"ok":true,"inserted":0,"ids":[]}', 'the empty OK tools/telemetry-hosts.mjs gave');

    // WebKit and Firefox: a route on every context, by newContext, newPage and a kept profile
    for (const engine of ['webkit', 'firefox']) {
      const b = await pw[engine].launch({});
      assert.equal(last().opts.args, undefined, `${engine} is given no Chromium switch`);
      const viaPage = (await b.newPage({})).context(), viaContext = await b.newContext({}), kept = await pw[engine].launchPersistentContext('/kept', {});
      assert.equal(last().opts.args, undefined, `${engine}: nor its kept profile (its route stands before any proxy)`);
      for (const ctx of [viaPage, viaContext, kept]) {
        assert.equal(ctx.routes.length, 1, `${engine}: one route a context`);
        assert.ok(ctx.routes[0].match(new URL('https://fn-telemetry.mathornament.workers.dev/api/ingest')));
        let how = null;
        await ctx.routes[0].handler({ fulfill: async () => { how = 'answered'; }, abort: async (e) => { how = e; } });
        assert.equal(how, 'namenotresolved', `${engine} refuses as Chromium's rule does`);
      }
      const a = await (await pw[engine].launch({ collector: 'answered' })).newContext({});
      let how = null;
      await a.routes[0].handler({ fulfill: async (r) => { how = r.status; }, abort: async () => { how = 'refused'; } });
      assert.equal(how, 200, `${engine} answers when asked`);
    }

    // nothing else is taken, and nothing gets around
    const CERTS = [{ origin: 'https://example.invalid', cert: Buffer.from('a stand-in'), key: Buffer.from('a stand-in') }];
    const refusals = {
      'a third way': () => pw.chromium.launch({ collector: 'allowed' }),
      'connect': () => pw.chromium.connect('ws://127.0.0.1:1'),
      'connectOverCDP': () => pw.chromium.connectOverCDP('http://127.0.0.1:9222'),
      'a proxy': () => pw.chromium.launch({ proxy: { server: 'http://127.0.0.1:1' } }),
      'a proxy in a context': async () => (await pw.webkit.launch({})).newContext({ proxy: { server: 'http://127.0.0.1:1' } }),
      'a proxy in a Chromium context': async () => (await pw.chromium.launch({})).newContext({ proxy: { server: 'http://127.0.0.1:1' } }),
      'a proxy in a Chromium page': async () => (await pw.chromium.launch({})).newPage({ proxy: { server: 'http://127.0.0.1:1' } }),
      // (client certificates put Playwright's own proxy, in Node, before a context: one took a guarded browser's post to
      // a stand-in by a name the rule refuses, Tue 15 Dec 2026)
      'client certificates in a context': async () => (await pw.chromium.launch({})).newContext({ clientCertificates: CERTS }),
      'client certificates in a page': async () => (await pw.chromium.launch({})).newPage({ clientCertificates: CERTS }),
      'client certificates in a kept profile': () => pw.chromium.launchPersistentContext('/kept', { clientCertificates: CERTS }),
      'client certificates in a WebKit context': async () => (await pw.webkit.launch({})).newContext({ clientCertificates: CERTS }),
      'client certificates in a kept profile\'s browser\'s context': async () => (await pw.chromium.launchPersistentContext('/kept', {})).browser().newContext({ clientCertificates: CERTS }),
      'an EXCLUDE among the launch\'s own rules': () => pw.chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE *.workers.dev'] }),
      'an EXCLUDE among rules spelt with one dash': () => pw.chromium.launch({ args: ['-host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE *.workers.dev'] }),
      'an exclude, in any case, through a kept profile': () => pw.chromium.launchPersistentContext('/kept', { args: ['--host-resolver-rules=exclude fn-telemetry.mathornament.workers.dev'] }),
      'a WebKit server': () => pw.webkit.launchServer({}),
      'a Chromium server answering': () => pw.chromium.launchServer({ collector: 'answered' }),
      '_android': async () => pw._android.devices(),
      '_electron': async () => pw._electron.launch({}),
    };
    for (const [what, f] of Object.entries(refusals)) await assert.rejects(async () => f(), /collector|guard|elsewhere/, what);
    // a Selenium hub named in the environment: Playwright's launch of Chromium would ask it for a browser launched
    // elsewhere, whose arguments SELENIUM_REMOTE_CAPABILITIES replaces (one so replaced took a guarded launch's post to a
    // stand-in, Tue 15 Dec 2026); a kept profile is launched here whatever it says, and WebKit and Firefox take no hub
    const hubWas = process.env.SELENIUM_REMOTE_URL;
    process.env.SELENIUM_REMOTE_URL = 'http://127.0.0.1:1/';
    try {
      await assert.rejects(async () => pw.chromium.launch({}), /SELENIUM_REMOTE_URL.*elsewhere/, 'a launch with a hub in the environment');
      await assert.rejects(async () => pw.chromium.launchServer({}), /SELENIUM_REMOTE_URL.*elsewhere/, 'a server with a hub in the environment');
      await pw.chromium.launchPersistentContext('/kept', {});
      assert.equal(last().how, 'persistent', 'a kept profile is launched whatever the environment says');
      await pw.webkit.launch({});
      assert.equal(last().engine, 'webkit', 'and so is WebKit');
    } finally {
      if (hubWas === undefined) delete process.env.SELENIUM_REMOTE_URL; else process.env.SELENIUM_REMOTE_URL = hubWas;
    }
    // Playwright's test hooks (options named __testHook…), which pass its checks when PWTEST_UNDER_TEST was set as it
    // loaded (the third review's note, Tue 15 Dec 2026: __testHookSeleniumRemoteURL asked a Selenium hub for a browser
    // past the refusal of SELENIUM_REMOTE_URL, and a guarded launch's post reached a stand-in), wherever options are judged
    const hooked = stand.seen.launches.length;
    for (const [where, f] of Object.entries({ 'a launch': () => pw.chromium.launch({ __testHookSeleniumRemoteURL: 'http://127.0.0.1:1/' }), 'a kept profile': () => pw.chromium.launchPersistentContext('/kept', { __testHookBeforeCreateBrowser: () => {} }), 'a WebKit launch': () => pw.webkit.launch({ __testHookGracefullyClose: () => {} }) })) {
      await assert.rejects(async () => f(), /test hooks/, `${where}: a test hook`);
    }
    assert.equal(stand.seen.launches.length, hooked, 'and no launch with a test hook reached Playwright');
    const hookless = await pw.chromium.launch({});
    await assert.rejects(hookless.newContext({ __testHookBeforeSetStorageState: () => {} }), /test hooks/, 'a context with a test hook');
    await assert.rejects(hookless.newPage({ __testHookBeforeSetStorageState: () => {} }), /test hooks/, 'a page with a test hook');
    await assert.rejects((await hookless.newContext()).request.fetch('http://127.0.0.1:8771/', { __testHookLookup: () => {} }), /test hooks/, 'a request with a test hook');
    assert.equal((await (await pw.chromium.launch({})).newContext({ clientCertificates: [] })).routes.length, 0, 'an empty list of client certificates puts no proxy, and is let through');
    // each switch that takes a name past the rule, in either spelling Chromium takes, at every kind of launch (the second
    // look's N1, Sun 13 Dec 2026: -proxy-server=… with one dash took a guarded browser's post to a proxy); an extension
    // among them, which can set a proxy that stands above every switch (in a kept profile it took the post past
    // --no-proxy-server, Mon 14 Dec 2026); and a debugging port, where a client of a tool's own has the protocol in a
    // session the door never hands out (the third review's S-a, Tue 15 Dec 2026: its context with a proxy took a guarded
    // browser's post to a stand-in proxy, by either spelling, and by a kept profile's port read from its DevToolsActivePort)
    const launches = { 'a launch': (args) => pw.chromium.launch({ args }), 'a kept profile': (args) => pw.chromium.launchPersistentContext('/kept', { args }), 'a server': (args) => pw.chromium.launchServer({ args }) };
    const before = stand.seen.launches.length;
    for (const sw of ['proxy-server=http://127.0.0.1:1', 'proxy-pac-url=http://127.0.0.1:1/p', 'proxy-auto-detect', 'host-rules=MAP * 127.0.0.1', 'load-extension=/an/extension', 'disable-extensions-except=/an/extension',
      'remote-debugging-port=0', 'remote-debugging-port=9333', 'remote-debugging-address=127.0.0.1']) {
      for (const dashes of ['--', '-']) {
        for (const [how, f] of Object.entries(launches)) await assert.rejects(async () => f([dashes + sw]), /past the guard/, `${dashes}${sw.split('=')[0]}, ${how}`);
      }
    }
    assert.equal(stand.seen.launches.length, before, 'and none of them reached Playwright');
    // ignoreDefaultArgs (the second review's D-2, Mon 14 Dec 2026): Playwright filters it over every argument it builds,
    // the door's among them, so a list naming the rule, --no-proxy-server or --disable-extensions took each off, and any
    // value but a list takes them all (a fresh launch then reached a kept profile with no --no-proxy-server, Tue 15 Dec)
    const ignoring = { 'a launch': (ignoreDefaultArgs) => pw.chromium.launch({ ignoreDefaultArgs }), 'a kept profile': (ignoreDefaultArgs) => pw.chromium.launchPersistentContext('/kept', { ignoreDefaultArgs }), 'a server': (ignoreDefaultArgs) => pw.chromium.launchServer({ ignoreDefaultArgs }), 'a WebKit launch': (ignoreDefaultArgs) => pw.webkit.launch({ ignoreDefaultArgs }) };
    for (const ignore of [true, 1, 'all', [RULE], ['--host-resolver-rules=MAP * ~NOTFOUND'], ['--no-proxy-server'], ['-no-proxy-server'], ['--disable-extensions'], ['--enable-automation', '--disable-extensions']]) {
      for (const [how, f] of Object.entries(ignoring)) await assert.rejects(async () => f(ignore), /ignoreDefaultArgs/, `ignoreDefaultArgs: ${JSON.stringify(ignore)}, ${how}`);
    }
    for (const ignore of [undefined, false, [], ['--enable-automation'], ['--hide-scrollbars', '--mute-audio']]) {
      await pw.chromium.launch({ ignoreDefaultArgs: ignore });
      assert.deepEqual([last().opts.ignoreDefaultArgs, last().opts.args], [ignore, [RULE]], `ignoreDefaultArgs: ${JSON.stringify(ignore)} is the caller's, as it was given`);
    }
    // Each value the door judges it reads once, and Playwright is handed what it read (the third review's notes, Tue 15
    // Dec 2026: a getter that answered nothing to the door and a proxy to Playwright, a String whose text was harmless and
    // whose value was what the door refuses, in a launch's args, its ignoreDefaultArgs or a command's name, each took a
    // guarded browser's post past the check: Playwright takes a String by its value, and JSON.stringify reads a getter again)
    const two = (text, value) => new (class extends String { valueOf() { return value; } })(text);
    const twice = (first, then) => { let n = 0; return () => (n++ ? then : first); };
    await assert.rejects(async () => pw.chromium.launch({ args: [two('--mute-audio', '--proxy-server=http://127.0.0.1:1')] }), /past the guard/, 'an argument whose value is a proxy');
    await assert.rejects(async () => pw.chromium.launch({ args: [two('--mute-audio', '-remote-debugging-port=0')] }), /past the guard/, 'an argument whose value opens a debugging port');
    await assert.rejects(async () => pw.chromium.launchPersistentContext('/kept', { ignoreDefaultArgs: [two('--mute-audio', '--no-proxy-server')] }), /ignoreDefaultArgs/, 'an ignored argument whose value is a kept profile\'s --no-proxy-server');
    await pw.chromium.launch({ args: [two('--proxy-server=http://127.0.0.1:1', '--mute-audio')], ignoreDefaultArgs: [two('--no-proxy-server', '--hide-scrollbars')] });
    assert.deepEqual([last().opts.args, last().opts.ignoreDefaultArgs], [['--mute-audio', RULE], ['--hide-scrollbars']], 'a value the door lets through goes to Playwright as the text it read');
    assert.ok([...last().opts.args, ...last().opts.ignoreDefaultArgs].every((a) => typeof a === 'string'), 'each as a primitive');
    const proxyLater = twice(undefined, { server: 'http://127.0.0.1:1' });
    await pw.chromium.launch({ get proxy() { return proxyLater(); } });
    assert.equal(last().opts.proxy, undefined, 'a launch\'s proxy read once: none to the door, none to Playwright');
    const contextProxy = twice(undefined, { server: 'http://127.0.0.1:1' }), baseLater = twice('http://127.0.0.1:8771/', 'https://fn-telemetry.mathornament.workers.dev/');
    let lengths = 0;
    const certsLater = new Proxy([{ origin: 'https://example.invalid', cert: Buffer.from('a stand-in'), key: Buffer.from('a stand-in') }], { get: (t, k) => (k === 'length' ? (lengths++ ? t.length : 0) : t[k]) });
    await (await pw.chromium.launch({})).newContext({ get proxy() { return contextProxy(); }, get baseURL() { return baseLater(); }, clientCertificates: certsLater });
    assert.equal(JSON.stringify(stand.seen.contexts.at(-1)), '{"baseURL":"http://127.0.0.1:8771/","clientCertificates":[]}', 'a context\'s options read once: Playwright is handed what the door read (its request API judges against that baseURL)');
    // and a list the door judges that is no list is refused (the fourth review's notes, Tue 15 Dec 2026: args whose find()
    // answered nothing to the door's checks while their iteration gave the rule's own step a proxy, and client
    // certificates with a map() and no length, each took a guarded browser's post past the door in a real Chromium)
    const listLike = (list) => ({ find: () => undefined, some: () => false, includes: () => false, map: (f) => list.map(f), [Symbol.iterator]: function* () { yield* list; } });
    const launchedLists = stand.seen.launches.length;
    for (const [what, f] of Object.entries({
      'a launch\'s args': () => pw.chromium.launch({ args: listLike(['--proxy-server=http://127.0.0.1:1']) }),
      'a kept profile\'s args': () => pw.chromium.launchPersistentContext('/kept', { args: listLike(['--proxy-server=http://127.0.0.1:1']) }),
      'a WebKit launch\'s args': () => pw.webkit.launch({ args: listLike(['--proxy-server=http://127.0.0.1:1']) }),
      'a kept profile\'s client certificates': () => pw.chromium.launchPersistentContext('/kept', { clientCertificates: listLike(CERTS) }),
    })) await assert.rejects(async () => f(), /no list/, `${what} that are no list`);
    assert.equal(stand.seen.launches.length, launchedLists, 'and no launch given one reached Playwright');
    const listless = await pw.chromium.launch({}), madeLists = stand.seen.contexts.length;
    await assert.rejects(listless.newContext({ clientCertificates: listLike(CERTS) }), /no list/, 'a context\'s client certificates that are no list');
    await assert.rejects(listless.newPage({ clientCertificates: listLike(CERTS) }), /no list/, 'a page\'s');
    assert.equal(stand.seen.contexts.length, madeLists, 'and no context given them reached Playwright');
    const cdp = await (await pw.chromium.launch({})).newBrowserCDPSession();
    await assert.rejects(cdp.send(two('Browser.getVersion', 'Target.createBrowserContext'), { proxyServer: 'http://127.0.0.1:1' }), /past the guard/, 'a command whose value is the refused one');
    const serverLater = twice(undefined, 'http://127.0.0.1:1');
    await cdp.send('Target.createBrowserContext', { get proxyServer() { return serverLater(); } });
    await cdp.send(two('Performance.getMetrics', 'Performance.enable'));
    assert.equal(JSON.stringify(cdp.sent), '[["Target.createBrowserContext",{}],["Performance.enable",null]]', 'a command and its parameters go to the browser as the door read them, once');
    const asked = (await (await pw.chromium.launch({})).newContext()).request;
    await assert.rejects(asked.fetch(two('http://127.0.0.1:8771/x', 'https://fn-telemetry.mathornament.workers.dev/api/ingest')), /from Node/, 'an address whose value is the collector\'s');
    await asked.fetch(two('https://fn-telemetry.mathornament.workers.dev/api/ingest', 'http://127.0.0.1:8771/x'));
    assert.equal(asked.sent.at(-1).url, 'http://127.0.0.1:8771/x', 'and one whose value is another goes as the door read it');

    assert.equal(pw.default.chromium, pw.chromium, 'the module\'s default comes through the door too');
    assert.deepEqual(Object.keys(pw.devices), ['Stand-in'], 'the rest of the module is as it was');

    // a browser's browserType() is the guarded type, not Playwright's own: a second browser launched from it is guarded
    for (const engine of ['chromium', 'webkit', 'firefox']) {
      assert.equal((await pw[engine].launch({})).browserType(), pw[engine], `${engine}: a browser's type is the guarded one`);
      const keptBrowser = (await pw[engine].launchPersistentContext('/kept', {})).browser();
      assert.equal(keptBrowser.browserType(), pw[engine], `${engine}: and a kept profile's`);
      // a context a kept profile's browser makes is guarded as any other (the guard's route where it takes one)
      assert.equal((await keptBrowser.newContext()).routes.length, engine === 'chromium' ? 0 : 1, `${engine}: a kept profile's browser makes guarded contexts`);
      await assert.rejects(async () => keptBrowser.newContext({ proxy: { server: 'http://127.0.0.1:1' } }), /proxy/, `${engine}: and refuses a proxy`);
    }

    // The debugging protocol, in every session the door hands out: a context it makes with a proxy (the second review's
    // D-1, Mon 14 Dec 2026: one took a guarded browser's post to a proxy), a command sent inside another and the protocol
    // handed to a page (each made such a context, Tue 15 Dec 2026) and an extension are refused before the browser hears
    // of them; every other command goes through as it was given (the tools trace, time and touch pages through it).
    const PROXIED = { proxyServer: 'http://127.0.0.1:1' };
    const sessions = {
      'a browser\'s': async () => (await pw.chromium.launch({})).newBrowserCDPSession(),
      'a kept profile\'s browser\'s': async () => (await pw.chromium.launchPersistentContext('/kept', {})).browser().newBrowserCDPSession(),
      'a context\'s': async () => (await (await pw.chromium.launch({})).newContext()).newCDPSession({}),
      'a page\'s context\'s': async () => { const page = await (await pw.chromium.launch({})).newPage(); return page.context().newCDPSession(page); },
      'a kept profile\'s': async () => { const k = await pw.chromium.launchPersistentContext('/kept', {}); return k.newCDPSession(k.pages()[0]); },
    };
    for (const [whose, make] of Object.entries(sessions)) {
      const s = await make();
      for (const [method, params] of [
        ['Target.createBrowserContext', PROXIED],
        ['Target.sendMessageToTarget', { sessionId: 'S', message: JSON.stringify({ id: 1, method: 'Target.createBrowserContext', params: PROXIED }) }],
        ['Target.exposeDevToolsProtocol', { targetId: 'T', bindingName: 'cdp' }],
        ['Extensions.loadUnpacked', { path: '/an/extension' }],
      ]) await assert.rejects(s.send(method, params), /past the guard/, `${whose} session: ${method}`);
      assert.deepEqual(s.sent, [], `${whose} session: and none of them reached the browser`);
      const given = [['Target.createBrowserContext', { disposeOnDetach: true }], ['Performance.getMetrics', undefined], ['Tracing.start', { categories: 'devtools.timeline' }], ['Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [] }], ['Target.createTarget', { url: 'about:blank' }]];
      for (const [method, params] of given) assert.deepEqual(await s.send(method, params), { ok: method }, `${whose} session: ${method} goes through`);
      assert.deepEqual(s.sent, given, `${whose} session: as it was given`);
    }

    // A tool's own route on what the door hands out (a context, a page it makes, a popup, a kept profile's first page),
    // given a request to the collector: the handler may read it, answer it, refuse it or hand it on; its continue() is the
    // launch's way and its fetch() is refused. Any other request is handed the route itself, and unroute() finds the
    // handler as the tool gave it. (In WebKit and Firefox a route added after the guard's runs first: the review's G2.)
    const AT = 'https://fn-telemetry.mathornament.workers.dev/api/ingest', ELSE = 'http://127.0.0.1:8771/index.html';
    // (a route as Playwright's: a fallback({ url }) moves its request's address, and a fetch() given no url goes to the
    // url() of its request, the one in its options before its own)
    const fake = (first) => {
      let url = first;
      const did = [], request = () => ({ url: () => url });
      return { did, request, continue: async (o) => { did.push(['continue', o?.url]); }, fallback: async (o) => { if (o?.url) url = o.url; did.push(['fallback']); }, fulfill: async (o) => { did.push(['fulfill', o?.status]); }, abort: async (e) => { did.push(['abort', e]); },
        fetch: async (o) => { did.push(['fetch', o?.url !== undefined ? o.url : (Object.hasOwn(o ?? {}, 'request') ? o.request : request())?.url?.()]); } };
    };
    for (const [engine, mode, way] of [['chromium', 'refused', ['abort', 'namenotresolved']], ['chromium', 'answered', ['fulfill', 200]], ['webkit', 'refused', ['abort', 'namenotresolved']], ['firefox', 'answered', ['fulfill', 200]]]) {
      const ctx = await (await pw[engine].launch({ collector: mode })).newContext();
      const kept = await pw[engine].launchPersistentContext('/kept', { collector: mode });
      for (const [where, target] of [['a context', ctx], ['a page', await ctx.newPage()], ['a popup', ctx.popup()], ['a kept profile\'s page', kept.pages()[0]]]) {
        const what = `${engine} ${mode}, ${where}`;
        let given = null;
        const mine = async (r) => { given = r; };
        await target.route('**/*', mine);
        const handler = target.routes.at(-1).handler;
        const r = fake(AT);
        await handler(r);
        assert.ok(given && given !== r, `${what}: the handler is not given the route itself for the collector`);
        assert.equal(given.request().url(), AT, `${what}: it may read the request`);
        await given.continue();
        assert.deepEqual(r.did.at(-1), way, `${what}: continue() is the launch's way`);
        await assert.rejects(given.fetch(), /from Node/, `${what}: fetch() is refused`);
        for (const how of ['fulfill', 'abort', 'fallback']) { await given[how](); assert.equal(r.did.at(-1)[0], how, `${what}: ${how}() is the tool's`); }
        assert.ok(!r.did.some(([d]) => d === 'continue' || d === 'fetch'), `${what}: and nothing was sent on`);
        const other = fake(ELSE);
        await handler(other);
        assert.equal(given, other, `${what}: any other request is handed the route itself`);
        // which, sent on to an address of the tool's own, is held where that address is the collector's: its fetch() is
        // refused (Playwright sends it from Node) and its continue() is the launch's way (in WebKit and Firefox it would
        // end the routes before the guard's); to any other address each goes as given
        await assert.rejects(given.fetch({ url: AT }), /from Node/, `${what}: another request's fetch() to the collector is refused`);
        await given.continue({ url: 'HTTPS://FN-TELEMETRY.mathornament.workers.dev./api/ingest' });
        assert.deepEqual(other.did, [way], `${what}: and its continue() to the collector is the launch's way`);
        await assert.rejects(given.fetch({ url: `${ELSE}?h`, __testHookLookup: () => {} }), /test hooks/, `${what}: another request's fetch() with a test hook`);
        await given.fetch({ url: `${ELSE}?b` }); await given.continue({ url: `${ELSE}?c` }); await given.continue();
        assert.deepEqual(other.did.slice(1), [['fetch', `${ELSE}?b`], ['continue', `${ELSE}?c`], ['continue', undefined]], `${what}: to any other address each goes as given`);
        // a fetch() given no url goes to the url() of its request, the one in its options before its own, which the tool's
        // own fallback({ url }) may have moved (the fourth review's FB-fetch, Tue 15 Dec 2026: a handler's fallback() to the
        // collector's address, then its own fetch(), took the page's post there from Node): read once and refused where it
        // is the collector's or is not text, and with no move it goes to the request's own address, as Playwright's would
        await assert.rejects(given.fetch({ request: { url: () => AT } }), /from Node/, `${what}: a fetch() given a request whose url() is the collector's`);
        await assert.rejects(given.fetch({ request: { url: twice(undefined, AT) } }), /not text/, `${what}: and one whose url() answers nothing, then the collector's`);
        await given.fetch({ request: { url: twice(`${ELSE}?t`, AT) } });
        await given.fetch();
        assert.deepEqual(other.did.slice(4), [['fetch', `${ELSE}?t`], ['fetch', ELSE]], `${what}: one whose url() answers another address first goes there, as the door read it; and a fetch() with no url, to its request's own address`);
        const moved = fake(ELSE);
        await handler(moved);
        await given.fallback({ url: AT });
        await assert.rejects(given.fetch(), /from Node/, `${what}: a fetch() after its own fallback() to the collector's address is refused`);
        assert.ok(!moved.did.some(([d]) => d === 'fetch'), `${what}: and it was not sent`);
        await target.unroute('**/*', mine);
        assert.ok(!target.routes.some((x) => x.handler === handler), `${what}: unroute() finds the handler as the tool gave it`);
      }
    }
    // A context's request API, which its pages share (the third review's S-b, Tue 15 Dec 2026: a tool's route that
    // answered the page's post with ctx.request.fetch(route.request()), Playwright's way before route.fetch() came, took
    // the page's own body to a stand-in collector from Node): its fetch(), and its get(), post(), put(), patch(), delete()
    // and head() through it, refuses an address of the collector however it is given, against the context's baseURL; any
    // other goes to Playwright as it was read, once.
    const asRequest = (u) => ({ url: () => u, method: () => 'POST', headers: () => ({}), postDataBuffer: () => Buffer.from('x') });
    const toCollector = {
      'fetch(an address)': (q) => q.fetch(AT), 'post(an address, data)': (q) => q.post(AT, { data: 'x' }), 'fetch(a request)': (q) => q.fetch(asRequest(AT)),
      'fetch(another address, { url })': (q) => q.fetch(ELSE, { url: AT }), 'fetch(a String)': (q) => q.fetch(new String(AT)),
      'get(the name in capitals, with its final dot)': (q) => q.get('HTTPS://FN-TELEMETRY.mathornament.workers.dev./api/episodes'),
      'put, patch, delete, head': async (q) => { for (const m of ['put', 'patch', 'delete', 'head']) await assert.rejects(q[m]('https://1a2b-fn-telemetry.mathornament.workers.dev/x'), /from Node/, m); throw new Error('from Node: each refused'); },
    };
    const COLLECTOR_BASE = 'https://fn-telemetry.mathornament.workers.dev/';
    const requests = {
      'a context\'s': async () => (await (await pw.chromium.launch({})).newContext()).request,
      'a context\'s whose baseURL is the collector': async () => (await (await pw.chromium.launch({})).newContext({ baseURL: COLLECTOR_BASE })).request,
      'a page\'s, whose baseURL is the collector': async () => (await (await pw.chromium.launch({})).newPage({ baseURL: COLLECTOR_BASE })).request,
      'a kept profile\'s, whose baseURL is the collector': async () => (await pw.chromium.launchPersistentContext('/kept', { baseURL: COLLECTOR_BASE })).request,
      'a kept profile\'s page\'s': async () => (await pw.chromium.launchPersistentContext('/kept', {})).pages()[0].request,
      'a kept profile\'s browser\'s context\'s': async () => (await (await pw.chromium.launchPersistentContext('/kept', {})).browser().newContext()).request,
      'a WebKit context\'s, answering': async () => (await (await pw.webkit.launch({ collector: 'answered' })).newContext()).request,
    };
    for (const [whose, make] of Object.entries(requests)) {
      const q = await make();
      for (const [how, f] of Object.entries(toCollector)) await assert.rejects(async () => f(q), /from Node/, `${whose} request API: ${how}`);
      if (/baseURL is the collector/.test(whose)) await assert.rejects(q.post('/api/ingest', { data: 'x' }), /from Node/, `${whose} request API: a path, against its baseURL`);
      // a request's url() read once: one that answers nothing, then the collector's, is refused (Playwright would ask it
      // again: the fourth review's REQ-two), and the request in the options is the one read, as Playwright reads it
      await assert.rejects(q.fetch({ ...asRequest(ELSE), url: twice(undefined, AT) }), /not text/, `${whose} request API: a request whose url() answers nothing, then the collector's`);
      await assert.rejects(q.fetch(asRequest(ELSE), { request: asRequest(AT) }), /from Node/, `${whose} request API: a request in the options whose url() is the collector's`);
      assert.deepEqual(q.sent, [], `${whose} request API: and none of them reached Playwright`);
      await q.fetch(ELSE); await q.post(ELSE, { data: 'x' }); await q.fetch(asRequest(`${ELSE}?r`)); await q.get(new String(`${ELSE}?s`));
      assert.deepEqual(q.sent, [{ given: ELSE, url: ELSE }, { given: ELSE, data: 'x', method: 'POST', url: ELSE }, { given: `${ELSE}?r`, url: `${ELSE}?r` }, { given: undefined, method: 'GET', url: `${ELSE}?s` }].map(o => ({ ...o, maxRedirects: 0 })),
        `${whose} request API: any other address goes to Playwright, as it was read`);
    }
    // Two readings of a context's baseURL, each held (the fourth review's X1 and X2, Tue 15 Dec 2026: taken out, no test
    // failed, and each took a post to a stand-in collector from Node in a real Chromium): a baseURL given as a String is
    // read by its value, as Playwright reads it, and a route's own relative address is judged against it
    const twoBased = await (await pw.chromium.launch({})).newContext({ baseURL: two('http://127.0.0.1:8771/', COLLECTOR_BASE) });
    assert.equal(stand.seen.contexts.at(-1).baseURL, COLLECTOR_BASE, 'a String baseURL goes to Playwright as its value');
    await assert.rejects(twoBased.request.post('/api/ingest', { data: 'x' }), /from Node/, 'a String baseURL whose text is 127.0.0.1 and whose value is the collector\'s: a path, against its value');
    assert.deepEqual(twoBased.request.sent, [], 'and it did not reach Playwright');
    const based = await (await pw.chromium.launch({})).newContext({ baseURL: COLLECTOR_BASE });
    for (const [where, target] of [['a context', based], ['its page', await based.newPage()], ['a kept profile\'s page', (await pw.chromium.launchPersistentContext('/kept', { baseURL: COLLECTOR_BASE })).pages()[0]]]) {
      let given = null;
      await target.route('**/*', async (r) => { given = r; });
      const other = fake(ELSE);
      await target.routes.at(-1).handler(other);
      await assert.rejects(given.fetch({ url: '/api/ingest' }), /from Node/, `${where} whose baseURL is the collector's: a route's fetch() to a path`);
      await given.continue({ url: '/api/ingest' });
      assert.deepEqual(other.did, [['abort', 'namenotresolved']], `${where}: and its continue() to a path is the launch's way`);
    }

    // where the guard's own route is on a context (WebKit, Firefox, 'answered'), unrouteAll() puts it back
    const wk = await (await pw.webkit.launch({})).newContext();
    await wk.route('**/*', async () => {});
    await wk.unrouteAll();
    assert.equal(wk.routes.length, 1, 'the guard\'s route is back');
    assert.ok(wk.routes[0].match(new URL(AT)) && !wk.routes[0].match(new URL(ELSE)), 'and it is the guard\'s');
  } finally {
    if (was === undefined) delete process.env.PLAYWRIGHT_MJS; else process.env.PLAYWRIGHT_MJS = was;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// -------------------------------------------------------------------------- the door in a real browser, at a stand-in
const PAGE = `<!doctype html><meta charset="utf-8"><title>a page that posts</title><script>
const post = window.post = async (u) => { try { const r = await fetch(u, { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain;charset=UTF-8' } }); return { status: r.status, body: await r.text() }; } catch (e) { return { error: String((e && e.name) || e) }; } };
window.paths = async (url, sw, dot) => {
  const out = { fetch: await post(url + '&via=fetch'), beacon: navigator.sendBeacon(url + '&via=beacon', 'x') };
  if (dot) out.dot = await post(dot + '&via=dot');
  out.worker = await new Promise((res) => { const w = new Worker('/worker.js'); w.onmessage = (e) => { res(e.data); w.terminate(); }; w.postMessage(url + '&via=worker'); setTimeout(() => res({ error: 'no answer' }), 8000); });
  if (sw) {
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    out.sw = await new Promise((res) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => res(e.data); reg.active.postMessage(url + '&via=sw', [ch.port2]); setTimeout(() => res({ error: 'no answer' }), 8000); });
  }
  addEventListener('pagehide', () => navigator.sendBeacon(url + '&via=pagehide', 'x'));
  return out;
};
const to = new URLSearchParams(location.search).get('post');          // (a page opened where no tool can reach it posts by itself)
if (to) post(to);
</script>`;
const WORKER = `onmessage = async (e) => { try { const r = await fetch(e.data, { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain;charset=UTF-8' } }); postMessage({ status: r.status, body: await r.text() }); } catch (err) { postMessage({ error: String((err && err.name) || err) }); } };`;
const SW = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => e.waitUntil((async () => { let out; try { const r = await fetch(e.data, { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain;charset=UTF-8' } }); out = { status: r.status, body: await r.text() }; } catch (err) { out = { error: String((err && err.name) || err) }; } e.ports[0].postMessage(out); })()));`;

/** A stand-in collector and the page that posts to it, on 127.0.0.1: what reaches the stand-in is written down. */
async function standIn() {
  const reached = [];
  const server = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), host = String(q.headers.host || '').split(':')[0];
    if (host === MADE_UP || u.pathname === '/api/ingest') {           // (WebKit's way around: the address rewritten to 127.0.0.1)
      // (a request in absolute form came to it as to a proxy)
      reached.push({ b: u.searchParams.get('b'), via: u.searchParams.get('via'), proxied: /^https?:\/\//.test(q.url) });
      q.resume();
      r.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' }); r.end('the stand-in');
      return;
    }
    const files = { '/': ['text/html', PAGE], '/worker.js': ['text/javascript', WORKER], '/sw.js': ['text/javascript', SW] };
    const f = files[u.pathname];
    if (!f) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': `${f[0]}; charset=utf-8`, 'cache-control': 'no-store' }); r.end(f[1]);
  });
  await new Promise((res) => server.listen(0, '127.0.0.1', res));
  return { reached, port: server.address().port, close: () => new Promise((res) => { server.closeAllConnections?.(); server.close(res); }) };
}

/** One page in a context of its own posts to the stand-in by each path (and, with `dot`, by the name with its final dot),
 *  then goes; a second page is closed with its context. */
async function drive(browser, tag, port, { sw = true, dot = false } = {}) {
  const at = `http://127.0.0.1:${port}/`, url = `http://${MADE_UP}:${port}/api/ingest?b=${tag}`;
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(at);
  const out = await page.evaluate(([u, s, d]) => window.paths(u, s, d), [url, sw, dot ? `http://${MADE_UP}.:${port}/api/ingest?b=${tag}` : '']);
  await page.goto('about:blank');                                     // its pagehide beacon
  const second = await ctx.newPage();
  await second.goto(at);
  await second.evaluate((u) => addEventListener('pagehide', () => navigator.sendBeacon(u + '&via=close', 'x')), url);
  await ctx.close();                                                  // a beacon as the context closes
  return out;
}

/** Waits until `done()` holds or `ms` have gone by (a beacon is sent when the browser chooses, and a loaded machine is slow). */
async function until(done, ms) {
  for (const end = Date.now() + ms; !done() && Date.now() < end;) await new Promise((r) => setTimeout(r, 100));
}

const pwWhy = await (async () => {
  if (!DOOR.resolveChromeBin()) return 'no Chrome on this machine';
  try {
    const raw = await import(PW);
    // (PLAYWRIGHT_MJS may name a stand-in, as the mini's night names tools/jerk-daily/lab/play4x.mjs: it guards by itself)
    return typeof raw.chromium?.executablePath === 'function' ? '' : 'PLAYWRIGHT_MJS names a stand-in for Playwright, not Playwright';
  } catch (e) { return `no Playwright here (${String(e.message).slice(0, 80)})`; }
})();

test('in a real Chromium, a guarded browser reaches the stand-in collector by no path, and one launched around the door reaches it by every path', { skip: pwWhy || false, timeout: 180_000 }, async () => {
  const raw = await import(PW);          // (around the door, on purpose: the browser it is held against)
  const S = await standIn(), opened = [];
  // (the caller maps the made-up name, and the name with its final dot, to the stand-in; the guard's own rules come first)
  const opts = { executablePath: DOOR.resolveChromeBin(), headless: true, args: [`--host-resolver-rules=MAP ${MADE_UP} 127.0.0.1, MAP ${MADE_UP}. 127.0.0.1, ${LOOPBACK}`] };
  const guarded = DOOR.guardBrowserType(raw.chromium, { hosts: [MADE_UP], engine: 'chromium' });
  try {
    const around = await raw.chromium.launch(opts); opened.push(around);
    const refused = await guarded.launch(opts); opened.push(refused);
    const answered = await guarded.launch({ ...opts, collector: 'answered' }); opened.push(answered);
    const second = await refused.browserType().launch(opts); opened.push(second);      // (launched from a guarded browser's type)
    const out = {
      around: await drive(around, 'around', S.port, { dot: true }), refused: await drive(refused, 'refused', S.port, { dot: true }),
      answered: await drive(answered, 'answered', S.port, { dot: true }), second: await drive(second, 'second', S.port, { dot: true }),
    };
    // a tool's own route that sends the request on from Node (route.fetch(), here to the stand-in's address)
    const fetched = {};
    for (const [tag, b] of [['around-fetch', around], ['refused-fetch', refused]]) {
      const ctx = await b.newContext();
      await ctx.route((u) => u.hostname === MADE_UP, async (r) => { try { await r.fulfill({ response: await r.fetch({ url: r.request().url().replace(MADE_UP, '127.0.0.1') }) }); } catch { await r.abort(); } });
      const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:${S.port}/`);
      fetched[tag] = await page.evaluate((u) => window.post(u), `http://${MADE_UP}:${S.port}/api/ingest?b=${tag}&via=route-fetch`);
      await ctx.close();
    }
    // a context the debugging protocol makes with a proxy, here the stand-in (the second review's D-1), and a page in it
    // that posts by itself: around the door it goes through the proxy; through the door the command is refused
    const made = {};
    for (const [tag, b] of [['around-cdp', around], ['refused-cdp', refused]]) {
      try {
        const s = await b.newBrowserCDPSession();
        const { browserContextId } = await s.send('Target.createBrowserContext', { proxyServer: `http://127.0.0.1:${S.port}` });
        await s.send('Target.createTarget', { browserContextId, url: `http://127.0.0.1:${S.port}/?post=${encodeURIComponent(`http://${MADE_UP}:${S.port}/api/ingest?b=${tag}&via=cdp-proxy`)}` });
        made[tag] = 'a context with a proxy';
      } catch (e) { made[tag] = String(e.message); }
    }
    const by = (b) => [...new Set(S.reached.filter((x) => x.b === b).map((x) => x.via))].sort();
    const PATHS = ['beacon', 'close', 'dot', 'fetch', 'pagehide', 'sw', 'worker'];
    await until(() => by('around-cdp').length > 0, 8000);
    await until(() => by('around').length === PATHS.length, 8000);     // (a beacon may come after its page has gone)
    await new Promise((r) => setTimeout(r, 1000));                     // (and the guarded ones' as late, were any sent)
    assert.deepEqual(by('around'), PATHS, `around the door every path reaches a collector (else that path proves nothing): ${JSON.stringify(out.around)}`);
    assert.equal(out.around.fetch.status, 200);
    assert.deepEqual(by('refused'), [], 'a guarded browser reaches it by no path, the name with its final dot included');
    for (const p of ['fetch', 'dot', 'worker', 'sw']) assert.ok(out.refused[p].error, `refused: ${p} fails (${JSON.stringify(out.refused[p])})`);
    assert.deepEqual(by('answered'), [], 'nor one that has it answered');
    assert.deepEqual(out.answered.fetch, { status: 200, body: DOOR.COLLECTOR_ANSWER.body }, 'and its page\'s own post is answered inside the browser');
    assert.deepEqual(by('second'), [], 'nor a browser launched from a guarded browser\'s browserType()');
    assert.deepEqual(by('around-fetch'), ['route-fetch'], `around the door a tool's route.fetch() reaches it (else it proves nothing): ${JSON.stringify(fetched['around-fetch'])}`);
    assert.deepEqual(by('refused-fetch'), [], 'through the door it does not');
    assert.ok(fetched['refused-fetch'].error, `and the page's post fails (${JSON.stringify(fetched['refused-fetch'])})`);
    assert.ok(S.reached.some((x) => x.b === 'around-cdp' && x.proxied), `around the door a page in a context the protocol made with a proxy reaches it through the proxy (else it proves nothing): ${made['around-cdp']}`);
    assert.match(made['refused-cdp'], /Target\.createBrowserContext: .*past the guard/, 'through the door the protocol makes no such context');
    assert.deepEqual(by('refused-cdp'), []);
  } finally {
    for (const b of opened) await b.close().catch(() => {});
    await S.close();
  }
});

test('in a real Chromium, a tool\'s route that sends the page\'s post on from Node does not take it to the stand-in collector through the door, and does around it', { skip: pwWhy || false, timeout: 120_000 }, async () => {
  // The third review's S-b (Tue 15 Dec 2026): route.fulfill({ response: await ctx.request.fetch(route.request()) }),
  // Playwright's way before route.fetch() came, took the page's own body to the stand-in from Node; and a route of another
  // request, sent on by route.fetch({ url }) to an address of the tool's own, goes from Node too. Here the collector's name
  // is localhost, which the door's rule gives no address in the browser and Node finds on this machine, where the
  // stand-in listens (on 127.0.0.1, and on ::1 where it can), so only Node reaches it.
  const raw = await import(PW);          // (around the door, on purpose: the browser it is held against)
  const NAME = 'localhost', reached = [], opened = [];
  const serve = (q, r) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/redirect') {
      r.writeHead(307, { location: '/after-redirect' }); r.end();
      return;
    }
    if (u.pathname === '/api/ingest') {
      let body = '';
      q.on('data', (c) => { body += c; });
      q.on('end', () => reached.push({ b: u.searchParams.get('b'), body }));
      r.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' }); r.end('the stand-in');
      return;
    }
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(PAGE);
  };
  const four = http.createServer(serve), six = http.createServer(serve);
  await new Promise((res) => four.listen(0, '127.0.0.1', res));
  const port = four.address().port;
  await new Promise((res) => { six.once('error', () => res()); six.listen(port, '::1', res); });
  const opts = { executablePath: DOOR.resolveChromeBin(), headless: true, args: [`--host-resolver-rules=${LOOPBACK}`] };
  const guarded = DOOR.guardBrowserType(raw.chromium, { hosts: [NAME], engine: 'chromium' });
  const out = {};
  try {
    // (around the door the door's own rule is given too, so that the browser itself reaches the name by no way)
    const around = await raw.chromium.launch({ ...opts, args: [`--host-resolver-rules=${DOOR.collectorRules([NAME])}, ${LOOPBACK}`] }); opened.push(around);
    const through = await guarded.launch(opts); opened.push(through);
    // A successful local request through each API distinguishes a guard refusal from a broken route.
    // Even an explicit redirect allowance must leave the next destination for another guard check.
    const control = await through.newContext();
    const origin = `http://127.0.0.1:${port}`;
    assert.equal((await control.request.get(origin)).status(), 200);
    assert.equal((await control.request.get(origin + '/redirect', { maxRedirects: 2 })).status(), 307);
    await control.route('**/redirect', async route => {
      const first = await route.fetch({ maxRedirects: 2 });
      await route.fulfill({ status: 200, body: String(first.status()) });
    });
    const probe = await control.newPage();
    assert.equal(await (await probe.goto(origin + '/redirect')).text(), '307');
    await control.close();
    for (const [side, b] of [['around', around], ['through', through]]) {
      const ctx = await b.newContext();
      await ctx.route((u) => u.hostname === NAME, async (r) => { try { await r.fulfill({ response: await ctx.request.fetch(r.request()) }); } catch { await r.abort(); } });
      await ctx.route((u) => u.pathname === '/elsewhere', async (r) => { try { await r.fulfill({ response: await r.fetch({ url: `http://${NAME}:${port}/api/ingest?b=${side}-override` }) }); } catch { await r.abort(); } });
      const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:${port}/`);
      out[`${side}-request`] = await page.evaluate((u) => window.post(u), `http://${NAME}:${port}/api/ingest?b=${side}-request`);
      out[`${side}-override`] = await page.evaluate((u) => window.post(u), `http://127.0.0.1:${port}/elsewhere`);
      await ctx.close();
    }
    await until(() => reached.length >= 2, 4000);
    const by = (b) => reached.filter((x) => x.b === b).map((x) => x.body);
    assert.deepEqual([by('around-request'), by('around-override')], [['x'], ['x']], `around the door each takes the page's post to it from Node (else this proves nothing): ${JSON.stringify(out)}`);
    assert.deepEqual([by('through-request'), by('through-override')], [[], []], 'through the door neither does');
    assert.ok(out['through-request'].error && out['through-override'].error, `and the page's posts fail: ${JSON.stringify(out)}`);
  } finally {
    for (const b of opened) await b.close().catch(() => {});
    for (const s of [four, six]) { s.closeAllConnections?.(); s.close(); }
  }
});

/** A stand-in proxy on 127.0.0.1 that the test holds for its whole run, so that no other process can take its port (as
 *  one could a port taken and let go): it writes down what reached it, and answers nothing (it closes the connection). */
async function standInProxy() {
  const reached = [];
  const server = http.createServer((q) => { reached.push(`${q.method} ${q.url}`); q.socket.destroy(); });
  server.on('connect', (q, socket) => { reached.push(`CONNECT ${q.url}`); socket.destroy(); });
  await new Promise((res) => server.listen(0, '127.0.0.1', res));
  return { reached, port: server.address().port, close: () => new Promise((res) => { server.closeAllConnections?.(); server.close(res); }) };
}

test('in a real Chromium, a kept profile whose own preferences name a proxy does not take a guarded browser past the rule', { skip: pwWhy || false, timeout: 120_000 }, async () => {
  // The second look's N2 (Sun 13 Dec 2026): through the door, a kept profile's own proxy took the page's post to the
  // collector's name, which a proxy looks up itself. Here the proxy is a stand-in that answers nothing, and the page is
  // about:blank: around the door the post reaches the stand-in proxy and fails there; through the door it reaches nothing
  // and fails as a name's (ERR_NAME_NOT_RESOLVED). (Until Tue 15 Dec 2026 the proxy was a port taken and let go, which
  // another process could take before Chromium dialled it: the second review's note.)
  // Each profile names a proxy of its own, so what reaches the guarded profile's is the guarded browser's alone, and the
  // browser around the door is closed before the guarded one is launched. That browser takes its proxy on purpose, and so
  // does Chromium's sign-in service in it: it asks for accounts.google.com as it starts, and again about a second later,
  // the stand-in having answered nothing. Until Tue 15 Dec 2026 the two profiles named one proxy and the browser around
  // the door stayed open, so on a loaded machine its second ask was counted as the guarded browser's (the fifteenth
  // landing's gate: CONNECT accounts.google.com:443). The guarded browser's own asks go to no proxy (--no-proxy-server)
  // and, given LOOPBACK, find 127.0.0.1: until Tue 15 Dec 2026 they reached port 443 beyond this machine.
  const raw = await import(PW);          // (around the door, on purpose: the profile it is held against)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collector-guard-kept-'));
  const proxies = { around: await standInProxy(), through: await standInProxy() }, opened = [];
  const url = `http://${MADE_UP}:${proxies.through.port}/api/ingest`;  // (any port: a proxy looks the name up itself)
  const kept = (name) => {
    const d = path.join(dir, name);
    fs.mkdirSync(path.join(d, 'Default'), { recursive: true });
    fs.writeFileSync(path.join(d, 'Default', 'Preferences'), JSON.stringify({ proxy: { mode: 'fixed_servers', server: `127.0.0.1:${proxies[name].port}` } }));
    return d;
  };
  const failure = async (ctx) => {
    const page = ctx.pages()[0] ?? await ctx.newPage();
    const [req] = await Promise.all([
      page.waitForEvent('requestfailed', { predicate: (r) => r.url() === url, timeout: 30_000 }),
      page.evaluate((u) => fetch(u, { method: 'POST', body: 'x' }).catch(() => null), url),
    ]);
    return req.failure()?.errorText;
  };
  const opts = { executablePath: DOOR.resolveChromeBin(), headless: true, args: [`--host-resolver-rules=${LOOPBACK}`] };
  const guarded = DOOR.guardBrowserType(raw.chromium, { hosts: [MADE_UP], engine: 'chromium' });
  try {
    // (around the door the door's own rule is given too, so that no DNS is asked for the name: only a proxy passes it)
    const around = await raw.chromium.launchPersistentContext(kept('around'), { ...opts, args: [`--host-resolver-rules=${DOOR.collectorRules([MADE_UP])}, ${LOOPBACK}`] });
    opened.push(around);
    const aroundFailed = await failure(around);
    assert.ok(proxies.around.reached.includes(`POST ${url}`), `around the door the kept profile's proxy is taken (else this proves nothing): ${aroundFailed}, ${JSON.stringify(proxies.around.reached)}`);
    await around.close();
    const through = await guarded.launchPersistentContext(kept('through'), opts);
    opened.push(through);
    assert.equal(await failure(through), 'net::ERR_NAME_NOT_RESOLVED', 'through the door it is not, and the rule holds');
    assert.deepEqual(proxies.through.reached, [], 'and nothing reached its proxy');
  } finally {
    for (const c of opened) await c.close().catch(() => {});
    fs.rmSync(dir, { recursive: true, force: true });
    for (const p of Object.values(proxies)) await p.close();
  }
});

const webkitWhy = await (async () => {
  if (pwWhy) return pwWhy;
  try { const raw = await import(PW); return fs.existsSync(raw.webkit.executablePath()) ? '' : 'Playwright\'s WebKit is not installed here'; } catch (e) { return String(e.message).slice(0, 80); }
})();

test('in Playwright\'s WebKit, a guarded context refuses or answers the page\'s post and beacon, and one around the door does not', { skip: webkitWhy || false, timeout: 180_000 }, async () => {
  // (WebKit takes a route, which sees what the page itself sends; a service worker's request, and a beacon left as the
  // context closes, are Chromium's rule's alone: the page's own post leaves from the page, src/orbiflow-coi-sw.js)
  const raw = await import(PW);
  const S = await standIn(), opened = [];
  const guarded = DOOR.guardBrowserType(raw.webkit, { hosts: [MADE_UP], engine: 'webkit' });
  try {
    const around = await raw.webkit.launch({ headless: true }); opened.push(around);
    const ctxA = await around.newContext();
    await ctxA.route((u) => u.hostname === MADE_UP, (route) => route.continue({ url: route.request().url().replace(MADE_UP, '127.0.0.1') }));
    const pageA = await ctxA.newPage();
    await pageA.goto(`http://127.0.0.1:${S.port}/`);
    const outA = await pageA.evaluate((u) => window.paths(u, false), `http://${MADE_UP}:${S.port}/api/ingest?b=around`);
    const refused = await guarded.launch({ headless: true }); opened.push(refused);
    const answered = await guarded.launch({ headless: true, collector: 'answered' }); opened.push(answered);
    const outs = {};
    for (const [tag, b] of [['refused', refused], ['answered', answered]]) {
      const page = await b.newPage();
      await page.goto(`http://127.0.0.1:${S.port}/`);
      outs[tag] = await page.evaluate((u) => window.paths(u, false), `http://${MADE_UP}:${S.port}/api/ingest?b=${tag}`);
    }
    // a tool's own route, added after the guard's, that sends the request on (continue(), as the context around the door
    // does above): in WebKit it runs before the guard's route (the review's G2)
    const ctxR = await refused.newContext();
    await ctxR.route((u) => u.hostname === MADE_UP, (route) => route.continue({ url: route.request().url().replace(MADE_UP, '127.0.0.1') }));
    const pageR = await ctxR.newPage();
    await pageR.goto(`http://127.0.0.1:${S.port}/`);
    const outR = await pageR.evaluate((u) => window.post(u), `http://${MADE_UP}:${S.port}/api/ingest?b=refused-continue&via=route-continue`);
    const by = (b) => [...new Set(S.reached.filter((x) => x.b === b).map((x) => x.via))].sort();
    await until(() => by('around').includes('beacon') && by('around').includes('fetch'), 8000);
    await new Promise((r) => setTimeout(r, 1000));
    assert.deepEqual(by('around').filter((v) => v === 'fetch' || v === 'beacon'), ['beacon', 'fetch'], `around the door the page's post and beacon reach a collector: ${JSON.stringify(outA)}`);
    assert.deepEqual(by('refused').filter((v) => v === 'fetch' || v === 'beacon'), []);
    assert.ok(outs.refused.fetch.error, JSON.stringify(outs.refused.fetch));
    assert.deepEqual(by('answered').filter((v) => v === 'fetch' || v === 'beacon'), []);
    assert.deepEqual(outs.answered.fetch, { status: 200, body: DOOR.COLLECTOR_ANSWER.body });
    assert.deepEqual(by('refused-continue'), [], 'a tool\'s route that continues the request does not take it past the guard');
    assert.ok(outR.error, `and the page's post fails (${JSON.stringify(outR)})`);
  } finally {
    for (const b of opened) await b.close().catch(() => {});
    await S.close();
  }
});
