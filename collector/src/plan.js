// plan.js — what the Cloudflare plan gives this collector, so the meter and the shedding speak of the right budget.
//
// The account is on Workers Paid ($5 a month), on his word of Sun 13 Dec 2026, and Cloudflare's counts agree: 6.93 M
// rows read on Fri 11 Dec and 12.95 M on Sat 12 Dec (past 5 M from the 05:00 UTC hour on), with nothing refused, where
// the Free plan refuses every query past 5 M rows read in a UTC day (as on Tue 8 Dec, from 06:35 to about 17:20 UTC).
// (No login here has the billing scope to read the plan.) Until this collector the meter compared every day with the
// Free plan's daily caps, so the dashboard's strip and jerk-daily's 90 % rule read 173 % on Sat 12 Dec, a day well
// inside the paid plan. env.CF_PLAN chooses the figures: 'paid' (the default) or 'free'.

// Cloudflare bills storage in GB; a GB is taken here as 10^9 bytes, so a pause that depends on the size comes early,
// not late.
const GB = 1_000_000_000;

// The paid plan's monthly allowances over 30 days: the daily pace that keeps a 30-day month inside them (a 31-day
// month read at this pace every day goes about 3 % past them).
export const DAYS_PER_MONTH_PACE = 30;

/** The Free plan's figures, kept for reference (they were the meter's only figures until this collector). */
export const CF_FREE_LIMITS = Object.freeze({
  rowsReadDaily: 5_000_000,
  rowsWrittenDaily: 100_000,
  workerReqsDaily: 100_000,
  storageBytes: 5 * GB, // the account's storage
  dbMaxBytes: 500_000_000, // one database's size
  cpuMsPerRequest: 10,
});

/** The Workers Paid plan: what a month includes, and the one hard wall, a database's size. */
export const CF_PAID_MONTHLY = Object.freeze({
  workerReqs: 10_000_000,
  cpuMs: 30_000_000,
  rowsRead: 25_000_000_000,
  rowsWritten: 50_000_000,
  storageBytes: 5 * GB, // included; more is billed, nothing stops
});
export const CF_PAID_DB_MAX_BYTES = 10 * GB; // past this a write fails ("Exceeded maximum DB size")

/** Where the database's size changes what is kept from other people's devices (the owner's are always kept). */
export const STORAGE_STAGES = Object.freeze({ sampleAt: 0.6, pauseOthersAt: 0.9 });

export function resolvePlan(env) {
  const v = String(env?.CF_PLAN || '').trim().toLowerCase();
  return v === 'free' ? 'free' : 'paid';
}

/**
 * The figures of one plan: `limits` keeps the keys the meter always had (rowsReadDaily, rowsWrittenDaily,
 * workerReqsDaily, storageBytes), as a daily pace on the paid plan, so a reader of `today / limits` (the dashboard,
 * jerk-daily's 90 % rule) follows the plan with no change of its own.
 */
export function planLimits(plan = 'paid') {
  if (plan === 'free') {
    return {
      plan: 'free',
      period: 'day',
      limits: {
        rowsReadDaily: CF_FREE_LIMITS.rowsReadDaily,
        rowsWrittenDaily: CF_FREE_LIMITS.rowsWrittenDaily,
        workerReqsDaily: CF_FREE_LIMITS.workerReqsDaily,
        cpuMsDaily: null, // the Free plan caps each request at 10 ms instead
        storageBytes: CF_FREE_LIMITS.storageBytes,
        dbMaxBytes: CF_FREE_LIMITS.dbMaxBytes,
      },
      limitsMonthly: null, // the Free plan's caps are daily
      includedBytes: CF_FREE_LIMITS.storageBytes,
      maxBytes: CF_FREE_LIMITS.dbMaxBytes,
    };
  }
  const m = CF_PAID_MONTHLY;
  return {
    plan: 'paid',
    period: 'month',
    limits: {
      rowsReadDaily: Math.round(m.rowsRead / DAYS_PER_MONTH_PACE),
      rowsWrittenDaily: Math.round(m.rowsWritten / DAYS_PER_MONTH_PACE),
      workerReqsDaily: Math.round(m.workerReqs / DAYS_PER_MONTH_PACE),
      cpuMsDaily: Math.round(m.cpuMs / DAYS_PER_MONTH_PACE),
      storageBytes: m.storageBytes,
      dbMaxBytes: CF_PAID_DB_MAX_BYTES,
    },
    limitsMonthly: { ...m },
    includedBytes: m.storageBytes,
    maxBytes: CF_PAID_DB_MAX_BYTES,
  };
}

/** 'unknown' (no size reported yet), 'ok', 'sampling' (60 %: others at 1 in 10), 'others-paused' (90 %), 'full'. */
export function storageStage(dbSizeBytes, maxBytes) {
  const size = Number(dbSizeBytes);
  if (!(size > 0) || !(maxBytes > 0)) return 'unknown';
  const frac = size / maxBytes;
  if (frac >= 1) return 'full';
  if (frac >= STORAGE_STAGES.pauseOthersAt) return 'others-paused';
  if (frac >= STORAGE_STAGES.sampleAt) return 'sampling';
  return 'ok';
}

/** The calendar month (UTC) of a time: its key, its first day and the next month's, and how much of it has gone. */
export function utcMonthInfo(ts) {
  const d = new Date(Number.isFinite(ts) ? ts : Date.now());
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const startMs = Date.UTC(y, m, 1);
  const endMs = Date.UTC(y, m + 1, 1);
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  return {
    monthUtc: iso(startMs).slice(0, 7),
    firstDayUtc: iso(startMs),
    nextFirstDayUtc: iso(endMs),
    startsAtUtc: new Date(startMs).toISOString(),
    resetsAtUtc: new Date(endMs).toISOString(),
    daysInMonth: Math.round((endMs - startMs) / 86400_000),
    elapsedFrac: Math.min(1, Math.max(0, (d.getTime() - startMs) / (endMs - startMs))),
  };
}

/**
 * Where the month's count is headed at its pace so far. The first days are noisy (one busy hour on the 1st would
 * read as a month of them), so at least a tenth of the month is taken as gone.
 */
export function projectMonthTotal(sumSoFar, elapsedFrac, minFrac = 0.1) {
  const s = Number(sumSoFar);
  if (!(s > 0)) return 0;
  return s / Math.max(minFrac, Math.min(1, Number(elapsedFrac) || 0));
}
