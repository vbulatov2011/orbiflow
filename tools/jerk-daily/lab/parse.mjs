// lab/parse.mjs — the read-only gates' commands and their readers. Shared by lib/lab/devices.mjs (on the Intel) and
// the runners it copies to the laptop beside this file (m5-run.mjs, android-run.mjs). Pure functions, no I/O.
//
// Every command here only reads: ioreg, pmset -g, system_profiler, pgrep, netstat, ps, adb get-state, adb mdns
// services, dumpsys, settings get, getevent. None wakes a screen or a phone, none changes a setting, none lists his
// browser's tabs. What leaves this file as `facts` holds no serial, host name or user name: numbers, yes/no, and the
// names of programs (never a path).
//
// DESIGN-v3 §4: every gate fails closed, so an answer that cannot be read is a no, in words.

/** POSIX single-quoting for a remote shell. */
export function shq(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

const minutes = (sec) => (sec < 90 ? `${Math.round(sec)} s` : `${Math.round(sec / 60)} min`);
const lines = (text) => String(text ?? '').split('\n');
const uniq = (list) => [...new Set(list.filter((x) => x != null && x !== ''))];

// ------------------------------------------------------------------------------------------------ the laptop (macOS)

/** One remote command (bash or zsh) that prints each reading under an `@name` line. The names of the processes an
 *  audio assertion was made for (pmset's "Created for PID: N") are read with ps -o comm= under @assertpids. */
export const MAC_GATE_CMD = [
  'echo @idle', 'ioreg -r -c IOHIDSystem -d 1 -k HIDIdleTime | grep HIDIdleTime | head -1',
  'echo @console', `ioreg -n Root -d1 -k IOConsoleUsers | grep -oE '"(kCGSSessionOnConsoleKey|kCGSessionLoginDoneKey|CGSSessionScreenIsLocked)"=[A-Za-z]+'`,
  'echo @batt', 'pmset -g batt | head -1',
  'echo @display', `system_profiler SPDisplaysDataType 2>/dev/null | grep -E 'Display Asleep|Online:|Main Display:'`,
  'echo @fb', `ioreg -r -c IOMobileFramebuffer -d1 -k IOPowerManagement | grep -oE '"CurrentPowerState"=[0-9]+'`,
  'echo @sharing', `pgrep -x screensharingd | sed 's/^/sharing /'; pgrep -x ScreenSaverEngine | sed 's/^/saver /'; netstat -an -p tcp | grep -cE '[.]5900 .*ESTABLISHED' | sed 's/^/vnc /'`,
  'echo @lid', `ioreg -r -k AppleClamshellState -d 4 | grep -oE '"AppleClamshellState" = (Yes|No)' | head -1`,
  'echo @assert', 'pmset -g assertions 2>&1 | head -300',
  'echo @assertpids', `for p in $(pmset -g assertions 2>/dev/null | grep -oE 'Created for PID: [0-9]+' | grep -oE '[0-9]+$' | sort -u | head -12); do echo "$p $(ps -o comm= -p "$p" 2>/dev/null)"; done`,
  'echo @custom', `pmset -g custom 2>&1 | grep -E 'Power:|powermode|lowpowermode|displaysleep'`,
  'echo @end',
].join('; ');

/** Splits `@name` sections: {name: text}. */
export function sections(text) {
  const out = {};
  let cur = null;
  for (const line of lines(text)) {
    const m = /^@([a-z]+)\s*$/.exec(line.trim());
    if (m) { cur = m[1]; out[cur] ??= ''; continue; }
    if (cur) out[cur] += `${line}\n`;
  }
  return out;
}

/** `"HIDIdleTime" = 6241599515083` (nanoseconds) -> seconds, else null. */
export function parseHidIdle(text) {
  const m = /"HIDIdleTime"\s*=\s*(\d+)/.exec(String(text ?? ''));
  return m ? Math.round(Number(m[1]) / 1e7) / 100 : null;
}

/** The console session: on console, login done, screen locked (the key is there only while locked). */
export function parseConsole(text) {
  const t = String(text ?? '');
  const yes = (k) => { const m = new RegExp(`"${k}"\\s*=\\s*([A-Za-z]+)`).exec(t); return m ? /^(yes|true|1)$/i.test(m[1]) : null; };
  return { onConsole: yes('kCGSSessionOnConsoleKey'), loginDone: yes('kCGSessionLoginDoneKey'), screenLocked: yes('CGSSessionScreenIsLocked') === true };
}

/** `"AppleClamshellState" = Yes` -> true (the lid is shut), `= No` -> false, anything else -> null (unread). */
export function parseClamshell(text) {
  const m = /"AppleClamshellState"\s*=\s*(Yes|No)\b/.exec(String(text ?? ''));
  return m ? m[1] === 'Yes' : null;
}

/** `pmset -g batt`'s first line -> true on AC, false on battery, null unread. */
export function parseBatt(text) {
  const t = String(text ?? '');
  return /AC Power/.test(t) ? true : /Battery Power/.test(t) ? false : null;
}

// The assertion types that keep the display awake, and the programs allowed to hold them: a `caffeinate` (the orphan
// of Sat 5 Dec is what bridges the laptop's 10-minute display sleep; DESIGN-v3 decision 2). Never run here.
export const DISPLAY_TYPES = new Set(['PreventUserIdleDisplaySleep', 'NoDisplaySleepAssertion']);
export const DISPLAY_OK_HOLDERS = new Set(['caffeinate']);
const AUDIO_DAEMON = 'coreaudiod';

/**
 * `pmset -g assertions` -> {complete, system: {type: count}, holders: [{pid, process, type, name, createdFor}]}.
 * A holder line: `   pid 24671(caffeinate): [0x0000a8f3...] 140:12:33 PreventUserIdleDisplaySleep named: "…"`, then
 * tab-indented details, of which `Created for PID: 4567.` names the process an audio assertion is for. A process
 * name may hold parentheses ("Google Chrome Helper (Renderer)"), so it is read up to "): [0x". `complete` only when
 * both the system-wide block and the per-process list are there.
 */
export function parseAssertions(text) {
  const t = String(text ?? '');
  const system = {};
  const holders = [];
  let inSystem = false, cur = null, sawList = false;
  for (const raw of lines(t)) {
    const line = raw.replace(/\s+$/, '');
    if (/^Assertion status system-wide:/.test(line.trim())) { inSystem = true; continue; }
    if (/^Listed by owning process:/.test(line.trim())) { inSystem = false; sawList = true; continue; }
    if (/^(Kernel Assertions|Idle sleep preventers)\b/.test(line.trim())) { inSystem = false; cur = null; continue; }
    if (inSystem) {
      const m = /^\s+([A-Za-z]+)\s+(\d+)\s*$/.exec(line);
      if (m) system[m[1]] = Number(m[2]);
      continue;
    }
    const h = /^\s*pid (\d+)\((.+?)\):\s+\[0x[0-9a-fA-F]+\]\s+(?:[\d:]+\s+)?([A-Za-z]+)\s+named:\s+"(.*)"\s*$/.exec(line)
      ?? /^\s*pid (\d+)\((.+?)\):\s+\[0x[0-9a-fA-F]+\]\s+(?:[\d:]+\s+)?([A-Za-z]+)\b(.*)$/.exec(line);
    if (h) {
      cur = { pid: Number(h[1]), process: h[2], type: h[3], name: String(h[4] ?? '').replace(/^\s*named:\s*/, '').replace(/^"|"$/g, '').slice(0, 120), createdFor: null };
      holders.push(cur);
      continue;
    }
    const c = /Created for PID:\s*(\d+)/.exec(line);
    if (c && cur) cur.createdFor = Number(c[1]);
  }
  return { complete: Object.keys(system).length > 0 && sawList, system, holders };
}

/** `"<pid> <path or name>"` lines (@assertpids) -> {pid: program name}. */
export function parsePidNames(text) {
  const out = {};
  for (const line of lines(text)) {
    const m = /^\s*(\d+)\s+(.+?)\s*$/.exec(line);
    if (m) out[Number(m[1])] = programName(m[2]);
  }
  return out;
}

/**
 * The laptop's display and audio gate (DESIGN-v3 §4, the Critique's finding 2): it refuses while a process other than
 * a caffeinate holds the display awake ("<process> is keeping the display awake": a video, a call, a presentation),
 * while coreaudiod holds any assertion ("something is playing on the laptop", with the program it was made for when
 * pmset names its pid), and on an answer it cannot read. The lab's own Chrome is left out by its pids (`ownPids`).
 * -> {pass, why, facts: {displayHolders, caffeinateHoldsDisplay, audioFor, audio}}.
 */
export function judgeAssertions(a, { ownPids = [], pidNames = {} } = {}) {
  if (!a || !a.complete) return { pass: false, why: "the laptop's power assertions could not be read (pmset -g assertions)", facts: {} };
  const own = new Set([...ownPids].map(Number));
  const display = a.holders.filter((h) => DISPLAY_TYPES.has(h.type));
  const others = display.filter((h) => !own.has(h.pid) && !DISPLAY_OK_HOLDERS.has(h.process));
  const audio = a.holders.filter((h) => h.process === AUDIO_DAEMON && !own.has(h.createdFor));
  const audioFor = uniq(audio.map((h) => (h.createdFor != null ? pidNames[h.createdFor] ?? null : null)));
  const facts = {
    displayHolders: uniq(display.filter((h) => !own.has(h.pid)).map((h) => h.process)),
    caffeinateHoldsDisplay: display.some((h) => DISPLAY_OK_HOLDERS.has(h.process)),
    audio: audio.length,
    audioFor,
  };
  const no = [];
  for (const p of uniq(others.map((h) => h.process))) no.push(`${p} is keeping the display awake`);
  const sysDisplay = [...DISPLAY_TYPES].reduce((s, k) => s + (Number(a.system[k]) || 0), 0);
  if (sysDisplay > 0 && display.length === 0) no.push('something is keeping the display awake, and pmset does not say what');
  if (audio.length) no.push(`something is playing on the laptop${audioFor.length ? ` (coreaudiod holds an assertion for ${audioFor.join(', ')})` : ' (coreaudiod holds an audio assertion)'}`);
  return { pass: no.length === 0, why: no.length ? no.join('; ') : null, facts };
}

/** `pmset -g custom` -> the AC section's {powermode, lowpowermode, displaysleep} (recorded, not gating). */
export function parseCustom(text) {
  const out = { powermode: null, lowpowermode: null, displaysleep: null };
  let ac = false;
  for (const line of lines(text)) {
    if (/Power:\s*$/.test(line.trim())) { ac = /^AC Power:/.test(line.trim()); continue; }
    if (!ac) continue;
    const m = /^\s*(powermode|lowpowermode|displaysleep)\s+(\d+)/.exec(line);
    if (m) out[m[1]] = Number(m[2]);
  }
  return out;
}

/** MAC_GATE_CMD's output -> facts. */
export function parseMacGates(text) {
  const s = sections(text);
  const con = parseConsole(s.console);
  const disp = s.display ?? '';
  const fb = [...String(s.fb ?? '').matchAll(/"CurrentPowerState"=(\d+)/g)].map((m) => Number(m[1]));
  const sharingText = s.sharing ?? '';
  const vnc = /^vnc (\d+)/m.exec(sharingText);
  return {
    complete: 'end' in s,
    idleSec: parseHidIdle(s.idle),
    onConsole: con.onConsole,
    loginDone: con.loginDone,
    screenLocked: con.screenLocked,
    ac: parseBatt(s.batt),
    displayAsleep: /Display Asleep:\s*Yes/i.test(disp),
    displaysOnline: (disp.match(/Online:\s*Yes/gi) ?? []).length,
    framebufferOn: fb.length ? fb.some((v) => v > 0) : null,
    sharing: /^sharing \d+/m.test(sharingText),
    screenSaver: /^saver \d+/m.test(sharingText),
    vncConnections: vnc ? Number(vnc[1]) : null,
    lidShut: parseClamshell(s.lid),
    assertions: 'assert' in s ? parseAssertions(s.assert) : null,
    pidNames: parsePidNames(s.assertpids),
    custom: parseCustom(s.custom),
  };
}

/**
 * The laptop's gates: idle at least idleMinSec, unlocked, the display awake, on AC, the lid open, nothing but a
 * caffeinate holding the display awake and nothing playing, no screen sharing. -> {pass, why, assertions}.
 */
export function judgeMacGates(f, { idleMinSec = 15 * 60, ownPids = [] } = {}) {
  const no = [];
  if (!f || !f.complete) return { pass: false, why: 'the laptop did not answer the gate checks in full' };
  if (f.idleSec == null) no.push('its idle time could not be read');
  else if (f.idleSec < idleMinSec) no.push(`in use: the keyboard or mouse was touched ${minutes(f.idleSec)} ago (needs ${Math.round(idleMinSec / 60)} min idle)`);
  if (f.screenLocked) no.push('the screen is locked');
  else if (f.onConsole !== true || f.loginDone !== true) no.push('no one is logged in at the screen');
  if (f.displayAsleep || f.displaysOnline === 0 || f.framebufferOn === false) no.push('the display is asleep (never woken)');
  if (f.ac !== true) no.push(f.ac === false ? 'on battery' : 'the power source is unknown');
  if (f.lidShut === true) no.push('the lid is shut');
  else if (f.lidShut !== false) no.push("the lid's state could not be read");
  const a = judgeAssertions(f.assertions, { ownPids, pidNames: f.pidNames ?? {} });
  if (!a.pass) no.push(a.why);
  if (f.sharing || (f.vncConnections ?? 0) > 0) no.push('a screen-sharing session is on');
  if (f.screenSaver) no.push('the screen saver is running');
  return { pass: no.length === 0, why: no.length ? no.join('; ') : null, assertions: a.facts };
}

/**
 * One pass of m5-run's watcher (every 2 s): {idleSec, console, lidShut, ac, assertions, pidNames} as read on the
 * laptop -> {stop: {by, why} | null, unread: [names]}. Each stop here is a sign of him (`stoppedBy: 'you'`): he came
 * back, the screen locked, the lid closed, AC power was lost, or a display or audio assertion appeared that is not
 * the lab's own Chrome's. A reading that could not be taken is listed in `unread` (the runner stops after three
 * passes in a row with one).
 */
export function macWatchVerdict(r, { idleStopS = 10, ownPids = [] } = {}) {
  const unread = [];
  const you = (why) => ({ stop: { by: 'you', why: `stopped: ${why}` }, unread });
  if (r?.idleSec == null) unread.push('idle');
  else if (r.idleSec < idleStopS) return you('you came back');
  if (r?.console == null) unread.push('console');
  else if (r.console.screenLocked || r.console.onConsole === false) return you('the screen locked');
  if (r?.lidShut == null) unread.push('lid');
  else if (r.lidShut) return you('the lid was closed');
  if (r?.ac == null) unread.push('power');
  else if (r.ac === false) return you('the laptop went on battery (AC power lost)');
  if (!r?.assertions?.complete) unread.push('assertions');
  else {
    const a = judgeAssertions(r.assertions, { ownPids, pidNames: r.pidNames ?? {} });
    if (!a.pass) return you(a.why);
  }
  // screen sharing, read each pass as the gate reads it (m5-run readWatch): he may be watching from another machine
  if (r?.sharing) {
    if (r.sharing.screensharingd === true || (r.sharing.vnc ?? 0) > 0) return you('a screen-sharing session started (you may be watching)');
    if (r.sharing.vnc == null) unread.push('sharing');
  }
  return { stop: null, unread };
}

// ------------------------------------------------------------------------------------------------ the phones (adb)

// What a phone is asked, in one `adb shell` script (both the gate, through the laptop, and android-run's 2 s loop).
// Each line only reads; the greps keep the answer short.
const PHONE_PARTS = {
  power: `dumpsys power | grep -E 'mWakefulness=|mLastWakeTime=|mLastSleepTime=|mLastUserActivityTime'`,
  trust: `dumpsys trust | grep -oE 'deviceLocked=[01]'`,
  focus: `dumpsys window | grep -E 'mCurrentFocus='`,
  battery: `dumpsys battery | grep -E 'powered:|UPDATES STOPPED|level:|status:'`,
  stay: 'settings get global stay_on_while_plugged_in',
  media: `dumpsys media_session | grep -E 'MEDIA SESSION SERVICE|Sessions Stack|package=|state=PlaybackState'`,
  audio: `dumpsys audio | grep -E 'players:|PlaybackActivityMonitor|AudioPlaybackConfiguration piid'`,
};
const phoneScript = (names) => [...names.flatMap((n) => [`echo @${n}`, `${PHONE_PARTS[n]} 2>&1`]), 'echo @phoneend'].join('; ');
/** The gate's reads (on the phone's own shell). */
export const PHONE_GATE_SCRIPT = phoneScript(['power', 'trust', 'focus', 'battery', 'stay', 'media', 'audio']);
/** The 2 s loop's reads: the same, but the setting, which a run does not change. */
export const PHONE_LOOP_SCRIPT = phoneScript(['power', 'trust', 'focus', 'battery', 'media', 'audio']);
/** The newest package update on the phone and the phone's own clock, read at a focus change only (dumpsys package is
 *  large): an install that just finished may raise a dialog (android-autoupdate runs `adb install -r` every 120 s). */
export const PHONE_INSTALL_SCRIPT = `echo NOW=$(date '+%Y-%m-%d %H:%M:%S'); dumpsys package packages | grep -oE 'lastUpdateTime=[0-9-]+ [0-9:]+' | sort | tail -1`;

/** Whether the laptop's adb server is running, read with pgrep. A gate asks adb nothing when it is not: any adb call
 *  would start the server, and a started server connects the phones paired for wireless debugging (the Pixel 10). */
export const ADB_SERVER_UP = 'pgrep -x adb >/dev/null 2>&1';
export const ADB_SERVER_WHY = "adb's server is not running on the laptop: the lab never starts it (a started server would connect the phones paired for wireless debugging)";

/** One remote command that reads the phone through the laptop's adb, always `-s <serial>`, and only when adb's server
 *  is already running (ADB_SERVER_UP). When the phone is not attached, `adb mdns services` tells whether it
 *  advertises wireless debugging. */
export function androidGateCmd(adb, serial) {
  const a = `${shq(adb)} -s ${shq(serial)}`;
  return [
    'echo @server', `if ${ADB_SERVER_UP}; then echo up; else echo down; fi`,
    `if ${ADB_SERVER_UP}; then echo @state; ${a} get-state 2>&1 | head -1; ${a} shell ${shq(PHONE_GATE_SCRIPT)} 2>&1; echo @mdns; if [ "$(${a} get-state 2>/dev/null)" != "device" ]; then ${shq(adb)} mdns services 2>&1 | head -60; fi; fi`,
    'echo @end',
  ].join('; ');
}

/** The readings as argv lists (for execFile on the laptop, no shell). */
export const ANDROID_READS = {
  state: ['get-state'],
  phone: ['shell', PHONE_GATE_SCRIPT],
};

/** dumpsys power -> {wakefulness, activityAgeMs}. The phone's clock is uptimeMillis; "now" on it is a stamp plus its
 *  own "(n ms ago)" (mLastWakeTime and mLastSleepTime carry one). The most recent of the user-activity stamps counts. */
export function parsePower(text) {
  const t = String(text ?? '');
  const w = /mWakefulness=([A-Za-z]+)/.exec(t);
  let nowUp = null;
  for (const m of t.matchAll(/=(\d+) \((\d+) ms ago\)/g)) nowUp = Math.max(nowUp ?? 0, Number(m[1]) + Number(m[2]));
  let age = null;
  for (const m of t.matchAll(/mLastUserActivityTime[A-Za-z()]*=(-?\d+)(?: \((\d+) ms ago\))?/g)) {
    const a = m[2] != null ? Number(m[2]) : nowUp != null && Number(m[1]) > 0 ? nowUp - Number(m[1]) : null;
    if (a != null && a >= 0) age = age == null ? a : Math.min(age, a);
  }
  return { wakefulness: w ? w[1] : null, activityAgeMs: age };
}

/** dumpsys trust's `deviceLocked=` lines (one per user) -> {lines, locked}: unlocked only when there is exactly one line
 *  and it says 0; locked when any says 1; null when none was read or several say 0 (which user is in front cannot be
 *  told). */
export function parseTrust(text) {
  const vals = [...String(text ?? '').matchAll(/deviceLocked=([01])/g)].map((m) => m[1]);
  const locked = vals.includes('1') ? true : vals.length === 1 && vals[0] === '0' ? false : null;
  return { lines: vals.length, locked };
}

/** dumpsys battery -> {read, plugged, sources, updatesStopped, level}. Plugged when any source (AC, USB, wireless,
 *  dock) says true. `UPDATES STOPPED` means a tool has frozen the values: they cannot be trusted (plugged null). */
export function parseBattery(text) {
  const t = String(text ?? '');
  const sources = [];
  let seen = 0;
  for (const m of t.matchAll(/^\s*(AC|USB|Wireless|Dock) powered:\s*(true|false)\s*$/gim)) {
    seen++;
    if (m[2].toLowerCase() === 'true') sources.push(m[1].toUpperCase() === 'AC' ? 'AC' : m[1][0].toUpperCase() + m[1].slice(1).toLowerCase());
  }
  const stopped = /UPDATES STOPPED/i.test(t);
  const level = /^\s*level:\s*(\d+)/m.exec(t);
  return { read: seen > 0, plugged: !seen || stopped ? null : sources.length > 0, sources, updatesStopped: stopped, level: level ? Number(level[1]) : null };
}

/** `settings get global stay_on_while_plugged_in` -> the bit mask (1 AC, 2 USB, 4 wireless, 8 dock), or null. */
export function parseStayOn(text) {
  const m = /^\s*(\d+)\s*$/m.exec(String(text ?? ''));
  return m ? Number(m[1]) : null;
}
export const STAY_BITS = { AC: 1, USB: 2, Wireless: 4, Dock: 8 };

// PlaybackState values that mean something is playing or about to (3 playing, 4 fast-forwarding, 5 rewinding, 6
// buffering, 8 connecting, 9-11 skipping); 0 none, 1 stopped, 2 paused and 7 error do not.
const PLAYING_STATES = new Set([3, 4, 5, 6, 8, 9, 10, 11]);

/** dumpsys media_session -> {read, sessions, playing: [package]}. A session line `state=PlaybackState {state=3, …}`
 *  (or `state=PLAYING(3)`) is paired with the `package=` before it. Read only when the service's header is there. */
export function parseMediaSessions(text) {
  const t = String(text ?? '');
  const read = /MEDIA SESSION SERVICE|Sessions Stack/.test(t);
  const playing = [];
  let pkg = null, sessions = 0;
  for (const line of lines(t)) {
    const p = /\bpackage=([A-Za-z0-9_.]+)/.exec(line);
    if (p) pkg = p[1];
    const s = /state=PlaybackState \{state=(?:[A-Z_]+\()?(\d+)/.exec(line);
    if (s) {
      sessions++;
      if (PLAYING_STATES.has(Number(s[1]))) playing.push(pkg ?? 'an app');
    }
  }
  return { read, sessions, playing: uniq(playing) };
}

// Players that sound by themselves and are no sign of him: notification chimes and the system's own sounds.
const QUIET_USAGES = /^USAGE_(NOTIFICATION(_[A-Z_]+)?|ASSISTANCE_SONIFICATION)$/;

/** dumpsys audio's players -> {read, started: [usage]}: an `AudioPlaybackConfiguration piid:… state:started` line is a
 *  player playing, unless its usage is a notification's or the system's own sound (a usage it cannot read counts). Read
 *  only when the players section is there. */
export function parseAudioPlayers(text) {
  const t = String(text ?? '');
  const read = /players:|PlaybackActivityMonitor/.test(t);
  const started = [];
  for (const line of lines(t)) {
    if (!/^\s*AudioPlaybackConfiguration piid/.test(line) || !/\bstate:started\b/.test(line)) continue;
    const u = /\busage=(USAGE_[A-Z_]+)/.exec(line);
    if (u && QUIET_USAGES.test(u[1])) continue;
    started.push(u ? u[1] : 'USAGE_UNKNOWN');
  }
  return { read, started };
}

/** The phone script's sections -> what the gate and the loop judge. */
export function parsePhoneReads(text) {
  const s = sections(text);
  const p = parsePower(s.power);
  const trust = parseTrust(s.trust);
  const fo = parseFocus(s.focus);
  return {
    complete: 'phoneend' in s,
    wakefulness: p.wakefulness,
    activityAgeMs: p.activityAgeMs,
    trust,
    focus: fo,
    battery: parseBattery(s.battery),
    stayOn: 'stay' in s ? parseStayOn(s.stay) : undefined,
    media: parseMediaSessions(s.media),
    audio: parseAudioPlayers(s.audio),
  };
}

/** An adb serial's mDNS instance name ("adb-<serialno>-<id>" of "adb-<serialno>-<id>._adb-tls-connect._tcp"), and whether
 *  `adb mdns services` lists it: the phone advertises wireless debugging but is not attached. */
export function mdnsAdvertised(text, serial) {
  const inst = String(serial ?? '').replace(/\._adb-tls-(connect|pairing)\._tcp\.?$/, '').trim();
  if (!inst || inst.length < 4) return false;
  return lines(text).some((l) => l.split(/\s+/)[0] === inst || l.includes(`${inst}._adb-tls-connect`) || l.includes(`${inst}\t_adb-tls-connect`));
}

/** androidGateCmd's output -> facts. */
export function parseAndroidGates(text, { serial = null } = {}) {
  const s = sections(text);
  const sv = String(s.server ?? '').trim().split('\n')[0].trim();
  const server = sv === 'up' ? true : sv === 'down' ? false : null;
  const st = String(s.state ?? '').trim().split('\n')[0].trim();
  const state = st === 'device' ? 'device' : /offline/.test(st) ? 'offline' : /unauthorized/.test(st) ? 'unauthorized'
    : /not found|no devices|no emulators/.test(st) ? 'absent' : st ? 'unknown' : null;
  const ph = parsePhoneReads(text);
  return {
    complete: 'end' in s && server !== null && (server === false || state !== 'device' || ph.complete),
    server,
    state,
    advertised: serial ? mdnsAdvertised(s.mdns, serial) : false,
    locked: ph.trust.locked,
    trustLines: ph.trust.lines,
    wakefulness: ph.wakefulness,
    activityAgeMin: ph.activityAgeMs == null ? null : Math.round(ph.activityAgeMs / 6000) / 10,
    focusApp: ph.focus.app,
    chromeInFront: ph.focus.app === 'com.android.chrome',
    plugged: ph.battery.plugged,
    power: ph.battery.sources,
    batteryUpdatesStopped: ph.battery.updatesStopped,
    batteryRead: ph.battery.read,
    stayOn: ph.stayOn ?? null,
    mediaRead: ph.media.read,
    mediaPlaying: ph.media.playing,
    audioRead: ph.audio.read,
    audioStarted: ph.audio.started,
  };
}

/** Something playing on a phone, in words, or null; an unread dump is a no too. */
export function playingWhy(media, audio) {
  if (!media?.read || !audio?.read) return `whether something is playing on it could not be read (${[!media?.read && 'dumpsys media_session', !audio?.read && 'dumpsys audio'].filter(Boolean).join(', ')})`;
  const what = [...(media.playing ?? []), ...(audio.started ?? []).map((u) => `a player (${u.replace(/^USAGE_/, '').toLowerCase()})`)];
  return what.length ? `something is playing on it (${uniq(what).slice(0, 4).join(', ')})` : null;
}

/** The phone's gates: attached, unlocked (one user, unlocked), awake (never woken), untouched for activityMinMin,
 *  Chrome already in front (so no app is switched), on a charger with Stay awake on for it, and nothing playing. */
export function judgeAndroidGates(f, { activityMinMin = 10, name = 'the phone' } = {}) {
  if (!f || !f.complete) return { pass: false, why: 'the laptop did not answer the gate checks in full' };
  if (f.server === false) return { pass: false, why: ADB_SERVER_WHY };
  if (f.state !== 'device') {
    const how = f.state === 'absent'
      ? (f.advertised ? "advertising wireless debugging but not attached to the laptop's adb" : "not attached to the laptop's adb")
      : f.state ? `${f.state} in adb` : 'not answering adb';
    return { pass: false, why: `${name} is ${how}` };
  }
  const no = [];
  if (f.locked === true) no.push('locked (never unlocked by the lab)');
  else if (f.trustLines > 1) no.push(`its lock state cannot be told: dumpsys trust lists ${f.trustLines} users`);
  else if (f.locked !== false) no.push('its lock state is unknown');
  if (f.wakefulness !== 'Awake') no.push(`its screen is off (${f.wakefulness ?? 'unknown'}): it is never woken`);
  if (f.activityAgeMin == null) no.push('its last touch could not be read');
  else if (f.activityAgeMin < activityMinMin) no.push(`in use: touched ${f.activityAgeMin < 1.5 ? `${Math.round(f.activityAgeMin * 60)} s` : `${Math.round(f.activityAgeMin)} min`} ago (needs ${activityMinMin} min)`);
  if (!f.chromeInFront) no.push(f.focusApp ? 'another app in front (never switched)' : 'Chrome is not in front (never switched)');
  if (f.batteryUpdatesStopped) no.push("its power source cannot be told (dumpsys battery's updates are stopped)");
  else if (f.plugged === false) no.push('on battery');
  else if (f.plugged !== true) no.push('its power source could not be read');
  if (f.stayOn == null) no.push('Stay awake could not be read (stay_on_while_plugged_in)');
  else if (f.stayOn === 0) no.push('Stay awake is off (stay_on_while_plugged_in=0): its screen could go off during a run');
  else if (f.plugged && f.power?.length && !f.power.some((src) => (f.stayOn & (STAY_BITS[src] ?? 0)) !== 0)) {
    no.push(`Stay awake is off for its charger (stay_on_while_plugged_in=${f.stayOn}, powered by ${f.power.join(', ')})`);
  }
  const play = playingWhy({ read: f.mediaRead, playing: f.mediaPlaying }, { read: f.audioRead, started: f.audioStarted });
  if (play) no.push(play);
  return { pass: no.length === 0, why: no.length ? no.join('; ') : null };
}

/** A `mCurrentFocus=` line of dumpsys window -> {read, none, app}: app is the focused window's package
 *  ("com.android.chrome"), or its bare name when it names none ("NotificationShade"); none when the focus is null. */
export function parseFocus(text) {
  const m = /mCurrentFocus=(.*)/.exec(String(text ?? ''));
  if (!m) return { read: false, none: false, app: null };
  const v = m[1].trim();
  if (!v || /^null\b/.test(v)) return { read: true, none: true, app: null };
  const w = /^Window\{\S+\s+u\d+\s+([^\s}/]+)/.exec(v);
  const bare = /^([A-Za-z0-9_.]+)\/[A-Za-z0-9_.$]+/.exec(v);
  return { read: true, none: false, app: w ? w[1] : bare ? bare[1] : v.slice(0, 60) };
}

/** One line of `getevent -q` ("/dev/input/event3: 0003 0035 0000021c") -> 'key' (EV_KEY), 'pointer' (EV_REL) or
 *  'touch' (EV_ABS): the kinds a hand makes on the phone's own input devices; else null (EV_SYN, EV_MSC, a switch, any
 *  other line). adb's `input swipe` and DevTools' touches are injected above the kernel and never show here. */
export function inputEventKind(line) {
  const m = /^\/dev\/input\/event\d+:\s+([0-9a-f]{4})\s+[0-9a-f]{4}\s+[0-9a-f]{8}$/.exec(String(line ?? '').trim());
  if (!m) return null;
  return m[1] === '0001' ? 'key' : m[1] === '0002' ? 'pointer' : m[1] === '0003' ? 'touch' : null;
}

/** PHONE_INSTALL_SCRIPT's answer -> seconds since the newest package update on the phone's own clock, or null. */
export function installAgeSec(text) {
  const t = String(text ?? '');
  const now = /NOW=(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(t);
  const last = /lastUpdateTime=(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(t);
  if (!now || !last) return null;
  const ms = (s) => Date.parse(`${s.replace(' ', 'T')}Z`);
  const d = (ms(now[1]) - ms(last[1])) / 1000;
  return Number.isFinite(d) ? Math.max(0, d) : null;
}

/** adb's lists, an entry a line: `forward --list` gives every phone's ("<serial> tcp:9333 localabstract:…"), `reverse
 *  --list` this phone's only ("<transport> tcp:8771 tcp:8771"). */
export const adbEntries = (text) => lines(text).map((l) => l.trim()).filter((l) => l && !/^\* daemon|^adb server|^error:/.test(l));
export const entryPort = (line) => line.split(/\s+/)[1];

/** The entries that are not the run's own: this phone's forwards whose local port is not one of `ownForward`, and
 *  reverses whose port is not one of `ownReverse` (another phone's forwards are another tool's business, not this
 *  device's). */
export function foreignEntries({ forward = '', reverse = '', serial, ownForward = [], ownReverse = [] }) {
  const fw = new Set(ownForward.map((p) => `tcp:${p}`));
  const rv = new Set(ownReverse.map((p) => `tcp:${p}`));
  const f = adbEntries(forward).filter((l) => l.split(/\s+/)[0] === serial && !fw.has(entryPort(l)));
  const r = adbEntries(reverse).filter((l) => !rv.has(entryPort(l)));
  return { forward: f.length, reverse: r.length };
}

/**
 * One pass of android-run's 2 s loop -> {stop: {by, why} | null, needInstallAge, installSeen, state}.
 *  pass: {phone (parsePhoneReads), busy: [names] (busyNames of ps, the run's own processes left out), install: bool
 *        (an `adb … install` among them), foreign: {forward, reverse} (foreignEntries), installAgeSec (optional: read
 *        only when this pass asks for it)}
 *  ctx:  {now (ms), state: {installSeenAt, unread, unfocused}, chrome ('com.android.chrome')}
 * Another tool (a busy rule, an `adb install`, an adb entry that is not the run's own, or the package installer in
 * front) stops it as `another-tool`, which ends that device's night only. A sign of him stops it as `you`: the phone
 * asleep or locked, unplugged, something playing, another app or the notification shade in front. A focus change while
 * an install runs or within 60 s of one is the install's (android-autoupdate's dialog), not his: `another-tool`.
 */
export function androidLoopVerdict(pass, { now = Date.now(), state = {}, chrome = 'com.android.chrome', installWindowS = 60 } = {}) {
  const st = { installSeenAt: state.installSeenAt ?? null, unread: state.unread ?? 0, unfocused: state.unfocused ?? 0 };
  const out = (stop, extra = {}) => ({ stop, needInstallAge: false, state: st, ...extra });
  const tool = (why) => out({ by: 'another-tool', why: `stopped: another tool was using it (${why})` });
  const you = (why) => out({ by: 'you', why: `stopped: ${why}` });
  if (pass?.install) st.installSeenAt = now;
  if (pass?.busy?.length) return tool(pass.busy.slice(0, 4).join(', '));
  const fo = pass?.foreign ?? {};
  if (fo.forward || fo.reverse) return tool([fo.forward && `${fo.forward} adb forward ${fo.forward === 1 ? 'entry' : 'entries'}`, fo.reverse && `${fo.reverse} adb reverse ${fo.reverse === 1 ? 'entry' : 'entries'}`].filter(Boolean).join(' and ') + ' not the run\'s own');
  const ph = pass?.phone;
  if (!ph?.complete) {
    st.unread++;
    return st.unread >= 3 ? you('the phone could not be read three times in a row') : out(null);
  }
  st.unread = 0;
  if (ph.wakefulness && ph.wakefulness !== 'Awake') return you('the phone went to sleep (never woken)');
  if (ph.trust?.locked === true) return you('the phone locked');
  if (ph.trust?.locked !== false) return you(ph.trust?.lines > 1 ? `the phone's lock state cannot be told (${ph.trust.lines} users)` : "the phone's lock state could not be read");
  if (ph.battery?.updatesStopped) return you("its power source cannot be told (dumpsys battery's updates are stopped)");
  if (ph.battery?.plugged === false) return you('the phone was unplugged (AC power lost)');
  const play = playingWhy(ph.media, ph.audio);
  if (play) return you(play.replace(/^something is playing/, 'something started playing'));
  const app = ph.focus?.app;
  if (app === chrome || (app && app.startsWith(`${chrome}/`))) { st.unfocused = 0; return out(null); }
  if (!app) {
    st.unfocused++;
    return st.unfocused >= 3 ? you('what is in front on the phone could not be read') : out(null);
  }
  if (/packageinstaller/i.test(app)) return tool('the package installer came to the front');
  const recent = Number.isFinite(st.installSeenAt) && now - st.installSeenAt <= installWindowS * 1000;
  if (recent) return tool(`a window came to the front ${Math.round((now - st.installSeenAt) / 1000)} s after an adb install`);
  if (pass.installAgeSec === undefined) return out(null, { needInstallAge: true });
  if (Number.isFinite(pass.installAgeSec) && pass.installAgeSec <= installWindowS) return tool(`a window came to the front ${Math.round(pass.installAgeSec)} s after a package was installed`);
  return you(app === 'NotificationShade' ? 'the notification shade came down' : 'another app came to the front');
}

// ------------------------------------------------------------------------------------------------ busy
// Another run using the device, from `ps -axo pid,etime,command` (read-only). Read by lib/lab/devices.mjs's gates over
// ssh, and on the spot by m5-run.mjs and android-run.mjs (at their start, and in their loops with ppid, so that the
// run's own processes are left out). The gate's own ssh shell names the marker and is left out.
export const BUSY_MARK = '@jdbusy';
export const BUSY_PS = 'ps -axo pid,etime,command';
export const BUSY_PS_TREE = ['-axo', 'pid,ppid,etime,command'];
export const M5_BUSY_RULES = [
  { name: 'Playwright', re: /playwright/i },
  { name: 'chrome-headless-shell', re: /chrome-headless-shell|headless_shell/i },
  { name: 'Google Chrome for Testing', re: /Google Chrome for Testing/ },
  { name: 'safaridriver', re: /safaridriver/ },
  { name: 'chromedriver', re: /chromedriver/ },
  { name: 'geckodriver', re: /geckodriver/ },
  { name: 'msedgedriver', re: /msedgedriver/ },
  { name: 'Appium', re: /\bappium\b/i },
  { name: 'with --remote-debugging-port', re: /--remote-debugging-port\b/, browser: true },
  { name: 'with a temporary profile', re: /--user-data-dir[= ]["']?(\/tmp\/|\/private\/tmp\/|\/var\/folders\/|\/private\/var\/folders\/|[^ "']*\/T\/)/, browser: true },
  { name: 'node', re: /\bnode\b.*?\b(eval-fleet|bench-[\w-]+|stepped-cost|sync-android|frame-truth|clocks-sweep|play4x)\b/, tool: true },
  // another lab run (another data root's, or a run started by hand): its runner, and a Chrome left with a run's profile
  { name: 'node', re: /\bnode\b.*?\b(m5-run|android-run)\.mjs\b/, tool: true },
  { name: "with a lab run's profile", re: /--user-data-dir[= ]["']?[^ "']*\/\d{4}-\d{2}-\d{2}\/m5(?:-[a-z0-9]+)?\/profile\b/, browser: true },
];
// The phones: their suites, scrcpy, Appium, and an `adb … install` (android-autoupdate installs on the Pixel 9 at any
// of its 120 s passes, siblings.md:302-306).
export const PIXEL_BUSY_RULES = [
  { name: 'node', re: /\b(sync-android|bench-android)\b/, tool: true },
  { name: 'node', re: /\bnode\b.*?\b(m5-run|android-run)\.mjs\b/, tool: true },
  { name: 'scrcpy', re: /\bscrcpy\b/ },
  { name: 'Appium', re: /\bappium\b/i },
  { name: 'adb install', re: /(?:^|\/)adb\b.*\s(?:install|install-multiple|install-multi-package)\b/, install: true },
];

// The program's name from a ps command line, with no path: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome
// --remote-debugging-port=9222" -> "Google Chrome"; "/usr/local/bin/node tools/eval-fleet.mjs" -> "node".
export function programName(command) {
  const exe = String(command ?? '').trim().split(/\s+-{1,2}[A-Za-z]/)[0].trim();
  const parts = exe.split(/\s+/);
  const first = /\//.test(exe) && /\.app\//.test(exe) ? exe : parts[0];
  return (first.split('/').pop() || first).trim() || 'a process';
}

/** ps lines -> [{pid, ppid, command}] (`ppid: true` for `ps -axo pid,ppid,etime,command`). */
export function psRows(psText, { ppid = false } = {}) {
  const rows = [];
  for (const raw of lines(psText)) {
    const line = raw.trim();
    if (!line || /^PID\b/.test(line)) continue;
    const m = ppid ? /^(\d+)\s+(\d+)\s+([\d:-]+)\s+(.*)$/.exec(line) : /^(\d+)\s+([\d:-]+)\s+(.*)$/.exec(line);
    if (m) rows.push(ppid ? { pid: Number(m[1]), ppid: Number(m[2]), command: m[4], line } : { pid: Number(m[1]), ppid: null, command: m[3], line });
    else rows.push({ pid: null, ppid: null, command: line, line });
  }
  return rows;
}

/** The pids of `roots` and of every process under them (by ppid). */
export function processTree(rows, roots) {
  const kids = new Map();
  for (const r of rows) if (r.pid != null && r.ppid != null) (kids.get(r.ppid) ?? kids.set(r.ppid, []).get(r.ppid)).push(r.pid);
  const out = new Set();
  const queue = [...roots].map(Number).filter(Number.isFinite);
  while (queue.length) {
    const p = queue.shift();
    if (out.has(p)) continue;
    out.add(p);
    for (const k of kids.get(p) ?? []) queue.push(k);
  }
  return out;
}

/** ps output -> the names of the processes that hit a rule, no paths ("node eval-fleet", "Google Chrome with
 *  --remote-debugging-port", "adb install"), each once. `serial`: also any process naming it ("adb names the Pixel 9",
 *  with `name`). `skipPids`: processes left out (a runner's own and its parent's). `ppid`: the ps has a ppid column.
 *  `hits` (an array) receives the rules that hit, for a caller that tells an install from the rest. */
export function busyNames(psText, rules, { serial = null, skipPids = [], name = 'the Pixel 9', ppid = false, hits = null } = {}) {
  const names = [];
  const skip = new Set([...skipPids].map(String));
  const add = (n) => { if (n && !names.includes(n)) names.push(n); };
  for (const row of psRows(psText, { ppid })) {
    if (row.line.includes(BUSY_MARK)) continue;
    if (row.pid != null && skip.has(String(row.pid))) continue;
    const command = row.command;
    if (/^(?:\/bin\/)?ps -axo\b/.test(command)) continue;
    for (const r of rules) {
      const m = command.match(r.re);
      if (!m) continue;
      hits?.push(r);
      if (r.tool) add(`node ${m[1]}`);
      else if (r.browser) add(`${programName(command).replace(/ Helper.*$/, '')} ${r.name}`);
      else add(r.name);
    }
    if (serial && command.includes(serial)) add(`${programName(command)} names ${name}`);
  }
  return names;
}

// ------------------------------------------------------------------------------------------------ masking
const WORDY = /[A-Za-z0-9_-]/;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Text with every secret (serial, host, a private path) replaced by <private>, for anything that is kept or printed.
 * A secret is matched as a whole word (an alias "m5" is masked in "host m5 port 22", never inside "m5-run.mjs" or
 * "lab-m5.json"); the longest first, two characters at least.
 */
export function mask(text, secrets = []) {
  let t = String(text ?? '');
  const list = [...new Set((secrets ?? []).filter((x) => x != null && x !== '').map(String).filter((x) => x.length >= 2))].sort((a, b) => b.length - a.length);
  for (const sec of list) {
    const pre = WORDY.test(sec[0]) ? '(?<![A-Za-z0-9_-])' : '';
    const post = WORDY.test(sec[sec.length - 1]) ? '(?![A-Za-z0-9_-])' : '';
    t = t.replace(new RegExp(`${pre}${escapeRe(sec)}${post}`, 'g'), '<private>');
  }
  return t;
}

/** The host aliases worth masking. An alias that is a word of a device's public label ("mini" of "M4 mini", "m5" of
 *  "M5 Max laptop") says nothing private, and masking it would garble the lab's own words ("only 900 MB free on the
 *  mini"); any other alias is masked as a whole word. */
export function hostSecrets(hosts, labels = []) {
  const words = new Set((labels ?? []).flatMap((l) => String(l ?? '').toLowerCase().split(/[^a-z0-9]+/)).filter(Boolean));
  return (hosts ?? []).filter((h) => h != null && h !== '' && !words.has(String(h).toLowerCase()));
}

/** A private path's forms as they show in a remote's text: as configured ("~/x/y") and after any home folder ("x/y"). */
export function pathForms(p) {
  const s = String(p ?? '').trim();
  if (!s) return [];
  const bare = s.replace(/^(?:~|\$HOME|\/(?:Users|home)\/[^/]+)\//, '');
  return [...new Set([s, bare].filter((x) => x && x !== '/' && x.length >= 2))];
}

/** Every string inside a value (a lab result) masked, and any user's home folder (a Mac's or Linux's) said as ~. */
export function maskDeep(value, secrets = []) {
  const walk = (x) => {
    if (typeof x === 'string') return mask(x, secrets).replace(/\/(?:Users|home)\/[^/\s'"`<>]+/g, '~');
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v)]));
    return x;
  };
  return walk(value);
}
