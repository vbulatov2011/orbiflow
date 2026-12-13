// sqlite-d1.mjs — a D1-shaped database over Node's built-in node:sqlite, for the load probe and the guard tests:
// prepare / bind / run / first / all / batch, with the `meta` D1 returns (rows_written, size_after, last_row_id,
// changes) so the collector's own meter sees numbers, and hooks to make a write fail as D1 fails.
//
// rows_written is estimated as D1 bills it: each row inserted, updated or deleted, plus one for each index of its
// table (an episode with its four indexes is 5 rows; a swipe with two is 3). rows_read is not known here (SQLite
// keeps no count of the rows a query visits): a read reports the rows it returned, or what `opts.rowsRead` says, so a
// test or the probe can give a read the cost D1 bills on the live store.

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const COLLECTOR_ROOT = path.resolve(HERE, '..', '..');

/** A fresh in-memory database with the collector's schema. */
export function openCollectorDb(schemaPath = path.join(COLLECTOR_ROOT, 'schema.sql')) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(schemaPath, 'utf8'));
  return sqlite;
}

const WRITE_RE = /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i;
const TABLE_RE = /^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE|DELETE\s+FROM)\s+([A-Za-z_][A-Za-z0-9_]*)/i;

/**
 * @param sqliteDb a DatabaseSync
 * @param opts.sizeBytes   a number or () => number: the database size meta reports (default: SQLite's own pages)
 * @param opts.failWrite   (sql) => Error | null: throw this from a write (a batch fails whole, as a D1 batch does)
 * @param opts.failRead    (sql) => Error | null: throw this from a read
 * @param opts.delayReadMs a number or (sql) => number: wait this long before a read answers (for single-flight)
 * @param opts.rowsRead    a number or (sql, returned) => number: the rows_read an `all()` reports (default: returned)
 */
export function createD1Adapter(sqliteDb, opts = {}) {
  const stats = { reads: 0, writes: 0, rowsWritten: 0, rowsRead: 0, sqlMs: 0, bySql: new Map() };
  const indexCount = new Map();
  const indexesOf = (table) => {
    if (!indexCount.has(table)) {
      let n = 0;
      try { n = sqliteDb.prepare(`PRAGMA index_list(${table})`).all().length; } catch { n = 0; }
      indexCount.set(table, n);
    }
    return indexCount.get(table);
  };
  const sizeNow = () => {
    if (typeof opts.sizeBytes === 'function') return opts.sizeBytes();
    if (Number.isFinite(opts.sizeBytes)) return opts.sizeBytes;
    const pc = sqliteDb.prepare('PRAGMA page_count').get();
    const ps = sqliteDb.prepare('PRAGMA page_size').get();
    return Number(Object.values(pc)[0]) * Number(Object.values(ps)[0]);
  };
  const note = (sql, ms) => {
    stats.sqlMs += ms;
    const key = sql.replace(/\s+/g, ' ').trim().slice(0, 80);
    stats.bySql.set(key, (stats.bySql.get(key) || 0) + 1);
  };
  const delayFor = (sql) => (typeof opts.delayReadMs === 'function' ? opts.delayReadMs(sql) : Number(opts.delayReadMs) || 0);
  const rowsReadFor = (sql, returned) => {
    if (typeof opts.rowsRead === 'function') return opts.rowsRead(sql, returned);
    return Number.isFinite(opts.rowsRead) ? opts.rowsRead : returned;
  };

  const runWrite = (sql, bound) => {
    const err = typeof opts.failWrite === 'function' ? opts.failWrite(sql) : null;
    if (err) throw err;
    const t0 = performance.now();
    const info = sqliteDb.prepare(sql).run(...bound);
    note(sql, performance.now() - t0);
    const changes = Number(info.changes || 0);
    const table = (TABLE_RE.exec(sql) || [])[1] || '';
    const written = changes * (1 + (table ? indexesOf(table) : 0));
    stats.writes += 1;
    stats.rowsWritten += written;
    return {
      success: true,
      meta: { last_row_id: Number(info.lastInsertRowid || 0), changes, rows_read: 0, rows_written: written, size_after: sizeNow() },
    };
  };

  const wrapStmt = (sql, bound = []) => {
    // Synchronous, so a batch runs whole between two turns of the event loop: D1 runs one statement at a time, and two
    // requests' batches awaited in one SQLite connection would meet inside one transaction ("cannot start a
    // transaction within a transaction"), which concurrent requests in a test would otherwise find.
    const runSync = () => {
      if (WRITE_RE.test(sql)) return runWrite(sql, bound);
      const t0 = performance.now();
      sqliteDb.prepare(sql).run(...bound);
      note(sql, performance.now() - t0);
      return { success: true, meta: { changes: 0, rows_read: 0, rows_written: 0, size_after: sizeNow() } };
    };
    return {
      runSync,
      bind(...args) {
        return wrapStmt(sql, args.map((v) => (v === undefined ? null : v)));
      },
      async run() {
        return runSync();
      },
      async first(col) {
        const err = typeof opts.failRead === 'function' ? opts.failRead(sql) : null;
        if (err) throw err;
        const wait = delayFor(sql);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        const t0 = performance.now();
        const row = sqliteDb.prepare(sql).get(...bound);
        note(sql, performance.now() - t0);
        stats.reads += 1;
        if (!row) return null;
        return col ? row[col] : { ...row };
      },
      async all() {
        const err = typeof opts.failRead === 'function' ? opts.failRead(sql) : null;
        if (err) throw err;
        const wait = delayFor(sql);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        const t0 = performance.now();
        const rows = sqliteDb.prepare(sql).all(...bound);
        note(sql, performance.now() - t0);
        stats.reads += 1;
        const rowsRead = rowsReadFor(sql, rows.length);
        stats.rowsRead += rowsRead;
        return { success: true, results: rows.map((r) => ({ ...r })), meta: { rows_read: rowsRead, rows_written: 0, size_after: sizeNow() } };
      },
    };
  };

  return {
    stats,
    prepare(sql) {
      return wrapStmt(sql);
    },
    async batch(stmts) {
      // A D1 batch is one transaction: if a statement fails, none of it is written, and none of it is counted. It runs
      // with no await inside it (runSync), so another request's batch or write never lands in the middle of it.
      const before = { writes: stats.writes, rowsWritten: stats.rowsWritten };
      sqliteDb.exec('BEGIN');
      try {
        const out = stmts.map((s) => s.runSync());
        sqliteDb.exec('COMMIT');
        return out;
      } catch (err) {
        sqliteDb.exec('ROLLBACK');
        stats.writes = before.writes;
        stats.rowsWritten = before.rowsWritten;
        throw err;
      }
    },
    async exec(sql) {
      sqliteDb.exec(sql);
      return { count: 1, duration: 0 };
    },
  };
}
