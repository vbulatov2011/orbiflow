// mem-cache.js — the answers an isolate keeps (worker.js, serveCachedGet), bounded by their number and by their bytes.
//
// Why a byte budget (the audit of Sat 12 Dec 2026): the cache held 64 answers of up to 2,000,000 characters each, and a
// JavaScript string holds two bytes a character, so 64 large answers (exports, swipe corpora) could ask for 256 MB of an
// isolate that has 128 MB. Now every answer is weighed, and the oldest are let go until the newest fits in the budget.

export const MEM_CACHE_LIMITS = Object.freeze({
  maxEntries: 64,
  budgetBytes: 24 * 1024 * 1024, // about a fifth of an isolate's 128 MB
  entryMaxChars: 2_000_000, // a bigger answer is kept only into room the budget has free (`set`)
});

/** What an answer weighs in the isolate: two bytes a character of its body and of its headers, and a little more. */
export function memEntryBytes(entry) {
  let n = 64;
  const body = entry?.body;
  if (typeof body === 'string') n += body.length * 2;
  else if (body && typeof body.byteLength === 'number') n += body.byteLength;
  const headers = entry?.headers;
  if (Array.isArray(headers)) {
    for (const h of headers) if (Array.isArray(h)) n += 2 * (String(h[0] ?? '').length + String(h[1] ?? '').length);
  }
  return n;
}

/**
 * A Map in order of keeping (the oldest first) with a count and a byte budget. `set` keeps an answer up to
 * `entryMaxChars` long, letting the oldest go until it fits; a longer answer is kept only if the budget has room for it
 * as it stands (it never pushes another out), and an answer that is not kept leaves the one kept before under its key.
 */
export function createMemCache({
  maxEntries = MEM_CACHE_LIMITS.maxEntries,
  budgetBytes = MEM_CACHE_LIMITS.budgetBytes,
  entryMaxChars = MEM_CACHE_LIMITS.entryMaxChars,
} = {}) {
  const map = new Map(); // key -> { entry, bytes }
  let bytes = 0;

  const drop = (key) => {
    const it = map.get(key);
    if (!it) return;
    bytes -= it.bytes;
    map.delete(key);
  };
  const dropOldest = () => {
    const oldest = map.keys().next().value;
    if (oldest === undefined) return false;
    drop(oldest);
    return true;
  };

  return {
    get: (key) => map.get(key)?.entry,
    has: (key) => map.has(key),
    /** Keeps `entry` under `key` as the newest; whether it was kept. */
    set(key, entry) {
      const size = memEntryBytes(entry);
      if (size > budgetBytes) return false;
      const long = typeof entry?.body === 'string' && entry.body.length > entryMaxChars;
      const prev = map.get(key);
      const freed = prev ? prev.bytes : 0;
      if (long && (bytes - freed + size > budgetBytes || map.size - (prev ? 1 : 0) >= maxEntries)) return false;
      drop(key);
      while (map.size >= maxEntries || bytes + size > budgetBytes) {
        if (!dropOldest()) break;
      }
      map.set(key, { entry, bytes: size });
      bytes += size;
      return true;
    },
    delete(key) {
      const had = map.has(key);
      drop(key);
      return had;
    },
    clear() {
      map.clear();
      bytes = 0;
    },
    *values() {
      for (const it of map.values()) yield it.entry;
    },
    keys: () => map.keys(),
    get size() {
      return map.size;
    },
    get bytes() {
      return bytes;
    },
    stats: () => ({ entries: map.size, bytes, budgetBytes, maxEntries }),
  };
}
