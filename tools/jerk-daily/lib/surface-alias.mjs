// Only completed GPU reads provide evidence. The counters travel together
// through the collector and the daily export. A missing triple stays unknown.
export function surfaceAliasCounts({ surfaceAliasQueued, surfaceAliasChecks, surfaceAliasRisks }) {
  if (![surfaceAliasQueued, surfaceAliasChecks, surfaceAliasRisks].every(Number.isSafeInteger) ||
      surfaceAliasQueued > 1000000 || surfaceAliasChecks > surfaceAliasQueued ||
      surfaceAliasRisks > surfaceAliasChecks || surfaceAliasRisks < 0) return {};
  return { surfaceAliasQueued, surfaceAliasChecks, surfaceAliasRisks };
}

export function describeAliasCrops({ surfaceAliasQueued: queued, surfaceAliasChecks: checks, surfaceAliasRisks: risks }) {
  if (!queued) return 'no crops queued';
  if (!checks) return `0/${queued} crops read`;
  return `${checks}/${queued} crops read · ${risks} with aliasing risk`;
}
