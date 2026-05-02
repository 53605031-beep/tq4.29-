/**
 * 管理员相关接口
 */

function callCloud(name, data = {}) {
  return wx.cloud.callFunction({ name, data });
}

/**
 * 获取所有场地列表（管理员）
 */
async function getAllVenues() {
  try {
    const res = await callCloud('manageVenue', { action: 'getAllVenues' });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.result.error || '获取失败' };
  } catch (e) {
    console.error('getAllVenues error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 更新场地状态（管理员）
 * @param {string} venueId - 场地ID
 * @param {string} status - 状态：active/inactive/closed
 */
async function updateVenueStatus(venueId, status) {
  try {
    const res = await callCloud('manageVenue', {
      action: 'updateVenueStatus',
      venueId,
      status
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.result.error || '更新失败' };
  } catch (e) {
    console.error('updateVenueStatus error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  getAllVenues,
  updateVenueStatus
};
