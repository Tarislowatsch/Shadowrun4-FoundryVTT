/**
 * @param {Record<string, number> | undefined} sheetStats
 * @returns {Record<string, number> | undefined}
 */
export function withoutCurrentEdge(sheetStats) {
  if (!sheetStats) return sheetStats;
  const stats = { ...sheetStats };
  delete stats.CURRENTEDGE;
  return stats;
}
