'use strict';

/**
 * 新建球房默认 stats 与 approveVenue/venueMetrics.js 内容需保持同步（云函数分包独立上传）。
 * 运营指标回写请只更新 venues.stats.*，避免再写根级 matchCount/completionRate。
 */
function cloneDefaultVenueStats() {
  return {
    /** 在该球房进入过 playing 的约局次数（用于完赛率分母） */
    matchesPlayed: 0,
    matchTotal: 0,
    matchTotalGrowth: 0,
    completionRate: 0,
    matchFrequency: 0,
    avgWaitTime: 0,
    responseRate: 0,
    mintBeanRate: 0,
    avgReputation: 0,
    weeklyRetention: [0, 0, 0, 0]
  };
}

/**
 * 球房「场次 / 完赛率」统一读取入口。
 * 优先级：stats.* → 根级历史字段 → 0
 * @returns {{ matchCount: number, completionRate: number }} matchCount 与列表「场次」一致；completionRate 0–100 整数
 */
function readVenueOperationalMetrics(venue) {
  function nz(a, b) {
    return a !== undefined && a !== null ? a : b;
  }
  if (!venue || typeof venue !== 'object') {
    return { matchCount: 0, completionRate: 0 };
  }
  const stats = venue.stats && typeof venue.stats === 'object' ? venue.stats : {};
  const rawTotal = nz(stats.matchTotal, nz(venue.matchTotal, nz(venue.matchCount, 0)));
  const nTotal = Number(rawTotal);
  const matchCount = Number.isFinite(nTotal) ? Math.max(0, Math.floor(nTotal)) : 0;

  const rawRate = nz(stats.completionRate, nz(venue.completionRate, 0));
  const nRate = typeof rawRate === 'number' ? rawRate : parseFloat(String(rawRate).replace(/%/g, ''));
  const completionRate = Number.isFinite(nRate)
    ? Math.max(0, Math.min(100, Math.round(nRate)))
    : 0;

  return { matchCount, completionRate };
}

module.exports = {
  cloneDefaultVenueStats,
  readVenueOperationalMetrics
};
