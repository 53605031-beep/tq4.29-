'use strict';

/**
 * 与 manageVenue/venueMetrics.js 保持内容一致（云函数按目录独立上传，故复制一份）。
 * 修改默认 stats 字段时请同步两份文件。
 */

function cloneDefaultVenueStats() {
  return {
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
