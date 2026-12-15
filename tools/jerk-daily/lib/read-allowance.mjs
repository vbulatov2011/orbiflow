// Shared by preflight and the daily sync. The current Worker reports a daily
// target and monthly allowance but counts usage for the UTC day only.
function count(value) {
  if (typeof value === 'string' && value.trim()) value = Number(value);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function readAllowance(usage) {
  const u = usage || {};
  const plan = ['paid', 'free'].includes(u.plan) ? u.plan : null;
  const daily = {
    period: 'daily',
    rowsRead: count(u.today?.rowsRead ?? u.rowsRead ?? u.reads),
    limit: count(u.limits?.rowsReadDaily ?? u.dailyLimit ?? u.limit) || null,
    pct: count(u.pct?.rowsRead ?? u.pct),
  };
  const monthly = {
    period: 'monthly',
    rowsRead: count(u.month?.rowsRead ?? u.thisMonth?.rowsRead ?? u.monthly?.rowsRead),
    limit: count(u.limits?.rowsReadMonthly ?? u.limitsMonthly?.rowsRead) || null,
    pct: count(u.pct?.rowsReadMonthly),
  };
  // Use complete counts before rounded percentages. A delayed monthly
  // counter must never be divided by the daily target (or vice versa).
  const periods = [daily, monthly];
  const matched = periods.find(p => p.rowsRead !== null && p.limit !== null);
  const chosen = matched ?? periods.find(p => p.pct !== null);
  const readShare = matched ? matched.rowsRead / matched.limit : chosen ? chosen.pct / 100 : null;
  return {
    plan, monthlyLimit: monthly.limit, period: chosen?.period ?? null,
    rowsRead: chosen?.rowsRead ?? null, limit: chosen?.limit ?? null,
    readShare: Number.isFinite(readShare) ? readShare : null,
  };
}
