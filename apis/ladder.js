/**
 * 天梯相关接口（按店：须传 venueId，与 globalData / 缓存一致）
 */

function callCloudFunction(name, data = {}) {
  return wx.cloud.callFunction({
    name,
    data
  });
}

function getVenueIdOrEmpty() {
  try {
    const app = getApp();
    const fromGlobal = app && app.globalData && app.globalData.currentVenueId;
    const fromStorage = wx.getStorageSync('currentVenueId');
    const raw = fromGlobal || fromStorage || '';
    return raw ? String(raw).trim() : '';
  } catch (e) {
    console.warn('getVenueIdOrEmpty', e);
    try {
      const s = wx.getStorageSync('currentVenueId');
      return s ? String(s).trim() : '';
    } catch (e2) {
      return '';
    }
  }
}

/**
 * @param {string} type - score | winRate | matchCount
 * @param {string} [venueId] - 缺省取当前店
 */
async function getLadderRanking(type = 'score', venueId) {
  const vid = venueId != null && String(venueId).trim() !== '' ? String(venueId).trim() : getVenueIdOrEmpty();
  if (!vid) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }
  try {
    const res = await callCloudFunction('getLadderRanking', { type, venueId: vid });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取天梯排名失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '获取天梯排名失败' };
  } catch (e) {
    console.error('getLadderRanking error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  getLadderRanking
};
