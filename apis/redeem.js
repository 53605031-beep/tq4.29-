/**
 * 核销凭证（宝库「去使用」→ issueRedeemToken；店员侧 verifyAndRedeem 见阶段 4）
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
    const g = app && app.globalData && app.globalData.currentVenueId;
    const s = wx.getStorageSync('currentVenueId');
    const raw = g || s || '';
    return raw ? String(raw).trim() : '';
  } catch (e) {
    console.warn('redeem getVenueIdOrEmpty', e);
    return '';
  }
}

/**
 * @param {string} voucherId
 * @param {string} [venueId] 历史券无 sourceVenueId 时须传当前主场，供云侧兜底
 */
async function issueRedeemToken(voucherId, venueId) {
  if (!voucherId || !String(voucherId).trim()) {
    return { success: false, error: '缺少券标识' };
  }
  const vid = venueId != null && String(venueId).trim() !== '' ? String(venueId).trim() : getVenueIdOrEmpty();
  const payload = { voucherId: String(voucherId).trim() };
  if (vid) payload.venueId = vid;
  try {
    const res = await callCloudFunction('issueRedeemToken', payload);
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '签发失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '签发失败' };
  } catch (e) {
    console.error('issueRedeemToken error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  issueRedeemToken
};
