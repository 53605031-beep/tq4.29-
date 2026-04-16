/**
 * 用户相关接口封装 - 云开发版本
 * 一张一张来 用户系统
 */

/**
 * 调用云函数
 */
function callCloudFunction(name, data = {}) {
  return wx.cloud.callFunction({
    name: name,
    data: data
  });
}

/**
 * 用户登录（自动创建/更新用户）
 * @param {Object} userInfo - 微信用户信息
 */
async function login(userInfo = {}) {
  try {
    const res = await callCloudFunction('userLogin', {
      nickName: userInfo.nickName || '',
      avatarUrl: userInfo.avatarUrl || '',
      gender: userInfo.gender || 0
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const data = res.result.data;
      // 保存到本地
      wx.setStorageSync('userInfo', {
        userId: data.userId,
        nickName: data.nickName,
        avatarUrl: data.avatarUrl,
        totalMatches: data.totalMatches,
        winMatches: data.winMatches,
        totalScore: data.totalScore,
        ladderLevel: data.ladderLevel,
        ladderPoints: data.ladderPoints,
        isNew: data.isNew
      });
      return { success: true, data };
    }
    return { success: false, error: res.errMsg || '登录失败' };
  } catch (e) {
    console.error('login error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取当前用户信息
 */
async function getMyInfo() {
  try {
    const res = await callCloudFunction('userInfo', { action: 'get' });

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取用户信息失败' };
  } catch (e) {
    console.error('getMyInfo error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 更新当前用户信息
 * @param {Object} data - 需要更新的字段
 */
async function updateMyInfo(data = {}) {
  try {
    const res = await callCloudFunction('userInfo', {
      action: 'update',
      updateData: data
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      // 更新本地存储
      const localInfo = wx.getStorageSync('userInfo') || {};
      wx.setStorageSync('userInfo', { ...localInfo, ...data });
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '更新失败' };
  } catch (e) {
    console.error('updateMyInfo error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取他人用户信息
 * @param {string} userId - 用户ID
 */
async function getOtherInfo(userId) {
  try {
    const res = await callCloudFunction('userInfo', {
      action: 'getOther',
      userId: userId
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取用户信息失败' };
  } catch (e) {
    console.error('getOtherInfo error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取场馆列表
 * @param {Object} options - 参数 { longitude, latitude, page, pageSize }
 */
async function getVenueList(options = {}) {
  try {
    const res = await callCloudFunction('venueList', options);

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取场馆列表失败' };
  } catch (e) {
    console.error('getVenueList error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  login,
  getMyInfo,
  updateMyInfo,
  getOtherInfo,
  getVenueList
};
