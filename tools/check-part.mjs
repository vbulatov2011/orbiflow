#!/usr/bin/env node
// check-part.mjs — run one or more sections of tools/check.mjs by substring match.
//   node tools/check-part.mjs <substring> [more substrings...] [--url <url>]
// Thin wrapper around `node tools/check.mjs --filter ...`.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const inArgs = process.argv.slice(2);
if (inArgs.length === 0) {
  console.error('usage: node tools/check-part.mjs <section-substring> [...] [--url <url>]');
  process.exit(2);
}

const outArgs = [];
for (let i = 0; i < inArgs.length; i++) {
  const a = inArgs[i];
  if (a.startsWith('-')) {
    outArgs.push(a);
    if ((a === '--url' || a === '--simple-url' || a === '--jobs' || a === '-j' || a === '--filter') && i + 1 < inArgs.length) {
      outArgs.push(inArgs[++i]);
    }
  } else {
    outArgs.push('--filter', a);
  }
}

const r = spawnSync(process.execPath, [path.join(here, 'check.mjs'), ...outArgs], { stdio: 'inherit' });
process.exit(r.status ?? 1);
