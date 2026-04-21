/**
 * 用户相关接口封装 - 云开发版本
 * 一张一张来 用户系统
 */

/**
 * 调用云函数
 */
let _cloudReady = false;

function callCloudFunction(name, data = {}) {
  if (!_cloudReady) {
    wx.cloud.init({ env: 'cloud1-8g68z6qh2f1ad65e', traceUser: true });
    _cloudReady = true;
  }
  return wx.cloud.callFunction({
    name: name,
    data: data
  });
}

/**
 * 用户登录（自动创建/更新用户）
 * @param {Object} userInfo - 用户信息 { nickName, avatarUrl, gender }
 */
async function login(userInfo = {}) {
  try {
    // 先获取微信登录凭证
    const loginRes = await new Promise((resolve, reject) => {
      wx.login({
        success: resolve,
        fail: reject
      });
    });

    if (!loginRes.code) {
      return { success: false, error: '获取登录凭证失败' };
    }

    const res = await callCloudFunction('userLogin', {
      code: loginRes.code,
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
 * 更新用户信息（头像、昵称）
 * @param {Object} userInfo - 用户信息 { nickName, avatarUrl, gender }
 */
async function updateUserInfo(userInfo) {
  try {
    const res = await callCloudFunction('userInfo', {
      action: 'update',
      nickName: userInfo.nickName || '',
      avatarUrl: userInfo.avatarUrl || '',
      gender: userInfo.gender || 0
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '更新失败' };
  } catch (e) {
    console.error('updateUserInfo error:', e);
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

/**
 * 提交商家入驻申请
 * @param {Object} data - { hallName, address, contactName, phone, location, photoUrls, licenseUrl }
 */
async function submitMerchantApplication(data = {}) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await callCloudFunction('submitMerchantApplication', data);
      if (res.errMsg && res.errMsg.includes('ok')) {
        return { success: true, data: res.result.data };
      }
      // -504002 云函数未找到/未部署，停止重试
      if (res.err && res.err.errCode === -504002) {
        return { success: false, error: '云函数未部署，请确认已上传 submitMerchantApplication' };
      }
      lastError = res.errMsg || '提交失败';
    } catch (e) {
      console.error(`submitMerchantApplication attempt ${attempt + 1} error:`, e);
      lastError = e.message || '网络错误';
      if (e.errCode === -504002) {
        return { success: false, error: '云函数未部署，请确认已上传 submitMerchantApplication' };
      }
    }
    if (attempt < 2) await new Promise(r => setTimeout(r, 1000));
  }
  return { success: false, error: lastError };
}

/**
 * 获取商家申请列表
 * @param {Object} options - { type, status, page, pageSize, myOnly }
 */
async function getMerchantApplications(options = {}) {
  try {
    const res = await callCloudFunction('getMerchantApplications', options);
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取失败' };
  } catch (e) {
    console.error('getMerchantApplications error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 审核申请（通过/拒绝）
 * @param {string} applicationId - 申请ID
 * @param {boolean} approved - 是否通过
 * @param {string} type - 申请类型 'merchant' 或 'venue'
 */
async function approveVenue(applicationId, approved, type = 'merchant') {
  try {
    const res = await callCloudFunction('approveVenue', {
      applicationId,
      approved,
      type
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '操作失败' };
  } catch (e) {
    console.error('approveVenue error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 添加球房
 * @param {Object} data - { name, address, phone, openTime, closeTime, sportType, longitude, latitude }
 */
async function addVenue(data = {}) {
  try {
    const res = await callCloudFunction('addVenue', data);
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '添加失败' };
  } catch (e) {
    console.error('addVenue error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取管理员数据统计
 */
async function getAdminMetrics() {
  try {
    const res = await callCloudFunction('adminMetrics', {});
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取统计数据失败' };
  } catch (e) {
    console.error('getAdminMetrics error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 记录应用启动
 */
async function recordAppLaunch() {
  try {
    const res = await callCloudFunction('recordLaunch', {});
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '记录启动失败' };
  } catch (e) {
    console.error('recordAppLaunch error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取用户启动次数统计
 */
async function getUserLaunches() {
  try {
    const res = await callCloudFunction('getUserLaunches', {});
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取用户启动次数失败' };
  } catch (e) {
    console.error('getUserLaunches error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  login,
  getMyInfo,
  updateUserInfo,
  updateMyInfo,
  getOtherInfo,
  getVenueList,
  submitMerchantApplication,
  getMerchantApplications,
  approveVenue,
  addVenue,
  getAdminMetrics,
  recordAppLaunch,
  getUserLaunches
};
