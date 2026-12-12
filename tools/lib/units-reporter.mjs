// units-reporter.mjs — node --test's events as lines another program reads: {"fail": {file, name}} for each test that
// fails, and a last {"counts": {tests, pass, fail, skipped}}. Used by tools/main-check.mjs:
//   node --test --test-reporter=<this file> --test-reporter-destination=<a file>
import path from 'node:path';

export default async function* report(source) {
  const counts = { tests: 0, pass: 0, fail: 0, skipped: 0 };
  for await (const { type, data } of source) {
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.details && data.details.type === 'suite') continue;
    counts.tests += 1;
    if (data.skip !== undefined && data.skip !== false) { counts.skipped += 1; continue; }
    if (type === 'test:pass') { counts.pass += 1; continue; }
    counts.fail += 1;
    yield `${JSON.stringify({ fail: { file: data.file ? path.relative(process.cwd(), data.file) : '', name: data.name } })}\n`;
  }
  yield `${JSON.stringify({ counts })}\n`;
}
