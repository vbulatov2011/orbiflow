// His day, the data folder and the config: shared by every part (see CONTRACT.md).
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

// The dashboard's name: the page's <title> and h1, sheep's --title, and the fix queue's prompts (DESIGN-v3 §1).
export const TITLE = 'Orbiflow: the state of jerk, daily';

export function expandHome(p) {
  if (typeof p !== 'string') return p;
  return p === '~' ? homedir() : p.startsWith('~/') ? join(homedir(), p.slice(2)) : p;
}

// The zone's offset from UTC, in minutes, at the instant `ms` (negative west of Greenwich: -480 for PST, -420 for PDT).
export function zoneOffsetMin(ms, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms)).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

// The instant of a wall-clock time in the zone (date 'YYYY-MM-DD', hour, minute), found by correcting a first guess
// with the offset at that guess, twice (enough across a DST change, where the wall time may not exist or exist twice).
export function zonedMs(date, hour, minute, tz) {
  const [y, m, d] = date.split('-').map(Number);
  let guess = Date.UTC(y, m - 1, d, hour, minute);
  for (let i = 0; i < 2; i++) guess = Date.UTC(y, m - 1, d, hour, minute) - zoneOffsetMin(guess, tz) * 60000;
  return guess;
}

function addDays(date, k) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + k)).toISOString().slice(0, 10);
}
export { addDays };

// His day: startHour (03:00) on `date` to startHour on the next date, in the zone.
export function dayBounds(date, config) {
  const { tz, startHour } = config.day;
  return { fromMs: zonedMs(date, startHour, 0, tz), toMs: zonedMs(addDays(date, 1), startHour, 0, tz) };
}

function wall(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(ms)).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
  return p;
}

// The day an instant belongs to: before startHour it is still the day before.
export function dayOf(ms, config) {
  const p = wall(ms, config.day.tz);
  const date = `${p.year}-${p.month}-${p.day}`;
  return +p.hour < config.day.startHour ? addDays(date, -1) : date;
}

export function pacific(ms, config) {
  const p = wall(ms, config.day.tz);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

// config.json beside this folder (tools/jerk-daily/config.json), with private values merged from
// ~/.config/jerk-daily.json when it exists ({"hosts": {...}, "devices": {...}, ...}: never committed; README).
export function loadConfig(path = join(HERE, '..', 'config.json'), privatePath = expandHome('~/.config/jerk-daily.json')) {
  const config = JSON.parse(readFileSync(path, 'utf8'));
  // privatePath null: no private file at all (tests, and run.mjs main when its dependencies are injected)
  config.private = privatePath && existsSync(privatePath) ? parsePrivate(privatePath) : {};
  config.dataDir = expandHome(config.data);
  return config;
}

// The private file, parsed. One that does not parse stops the run with its name and the line of the fault, never V8's
// message, which quotes the text near the fault (a serial or a host name would reach run.log or the page).
export function parsePrivate(file) {
  const text = readFileSync(file, 'utf8');
  try {
    return JSON.parse(text);
  } catch (e) {
    const msg = String(e?.message ?? '');
    const said = /\(line (\d+)/.exec(msg), at = /position (\d+)/.exec(msg);
    const line = said ? Number(said[1]) : at ? text.slice(0, Number(at[1])).split('\n').length : null;
    const h = homedir();
    const name = h && h !== '/' ? String(file).split(h).join('~') : String(file);
    throw new Error(`${name} does not parse${line ? ` (line ${line})` : ''}: fix it by hand (its text is not repeated here)`);
  }
}
