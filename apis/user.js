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
 * 处理登录态过期：自动重新登录
 * @returns {Promise<boolean>} 重新登录是否成功
 */
async function handleLoginExpiration() {
  try {
    const app = getApp();
    if (app && typeof app.autoLogin === 'function') {
      await app.autoLogin();
      // 检查重新登录是否成功
      const userInfo = wx.getStorageSync('userInfo');
      return !!(userInfo && userInfo.userId);
    }
    return false;
  } catch (e) {
    console.error('handleLoginExpiration error:', e);
    return false;
  }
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

    // 检查云函数调用是否成功
    if (!res.errMsg || !res.errMsg.includes('ok')) {
      return { success: false, error: res.errMsg || '云函数调用失败' };
    }

    // 检查云函数业务层是否成功
    if (!res.result || res.result.success === false) {
      return { success: false, error: (res.result && res.result.error) || '登录业务失败' };
    }

    const data = res.result.data;
    // 防御性检查：确保必要字段存在
    if (!data || !data.userId) {
      return { success: false, error: '用户数据异常' };
    }

    // 保存到本地
    wx.setStorageSync('userInfo', {
      userId: data.userId,
      nickName: data.nickName || '',
      avatarUrl: data.avatarUrl || '',
      totalMatches: data.totalMatches || 0,
      winMatches: data.winMatches || 0,
      totalScore: data.totalScore || 0,
      mintBeans: data.mintBeans || 0,
      totalMintBeans: data.totalMintBeans || 0,
      ladderLevel: data.ladderLevel || 0,
      ladderPoints: data.ladderPoints || 0,
      isNew: data.isNew || false
    });
    return { success: true, data };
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
      updateData: {
        nickName: userInfo.nickName || '',
        avatarUrl: userInfo.avatarUrl || '',
        gender: userInfo.gender || 0
      }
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

/** 换店弹层等与规格对齐：单页 100 条；无 keyword 时自动翻页合并（上限 40 页） */
const VENUE_LIST_PICKER_PAGE_SIZE = 100;
const VENUE_LIST_MAX_FETCH_PAGES = 40;

async function getVenueListMerged(options = {}) {
  const kw =
    options && options.keyword != null ? String(options.keyword).trim() : '';
  if (kw) {
    return getVenueList({
      ...options,
      page: 1,
      pageSize: VENUE_LIST_PICKER_PAGE_SIZE,
      keyword: kw
    });
  }

  const merged = [];
  const seen = new Set();
  let page = 1;
  let hasMore = true;
  while (hasMore && page <= VENUE_LIST_MAX_FETCH_PAGES) {
    const res = await getVenueList({
      ...options,
      page,
      pageSize: VENUE_LIST_PICKER_PAGE_SIZE
    });
    if (!res.success) return res;
    const list = (res.data && res.data.list) || [];
    for (const v of list) {
      const id = v.id || v._id;
      if (id && !seen.has(id)) {
        seen.add(id);
        merged.push(v);
      }
    }
    hasMore = !!(res.data && res.data.hasMore);
    page += 1;
  }
  return {
    success: true,
    data: {
      list: merged,
      page: 1,
      pageSize: merged.length,
      hasMore: false
    }
  };
}

/**
 * 换店弹层 / 选店页统一加载（产品规则 B）：
 * - 有关键字：云 `venueList`，page=1、pageSize=100，keyword 原样透传；
 * - 无关键字：`getVenueListMerged`（多页合并至上限）。
 * 可选 `longitude` + `latitude`（与 `venueList` 一致，用于距离排序）。
 * @param {{ keyword?: string, longitude?: number, latitude?: number }} [options]
 */
async function loadVenuePickerList(options = {}) {
  const opt = options && typeof options === 'object' ? options : {};
  const kw = opt.keyword != null ? String(opt.keyword).trim() : '';
  const extra = {};
  if (opt.longitude != null && opt.latitude != null) {
    extra.longitude = opt.longitude;
    extra.latitude = opt.latitude;
  }
  if (kw) {
    return getVenueList({
      ...extra,
      page: 1,
      pageSize: VENUE_LIST_PICKER_PAGE_SIZE,
      keyword: kw
    });
  }
  return getVenueListMerged(extra);
}

/**
 * 提交商家入驻申请
 * @param {Object} data - { hallName, address, contactName, phone, location, photoUrls, licenseUrl, agreementVersion, agreementAcceptedAt }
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

/**
 * 搜索用户
 * @param {Object} options - { keyword, page, pageSize }
 */
async function searchUsers(options = {}) {
  try {
    const res = await callCloudFunction('userSearch', options);
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '搜索失败' };
  } catch (e) {
    console.error('searchUsers error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 发送好友请求
 * @param {string} targetUserId - 目标用户ID
 */
async function sendFriendRequest(targetUserId) {
  try {
    const res = await callCloudFunction('friendRequest', {
      action: 'send',
      targetUserId
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      if (res.result.success) {
        return { success: true, data: res.result.data };
      }
      return { success: false, error: res.result.error || '发送失败' };
    }
    return { success: false, error: res.errMsg || '发送好友请求失败' };
  } catch (e) {
    console.error('sendFriendRequest error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 检查好友状态
 * @param {string} targetUserId - 目标用户ID
 */
async function checkFriendStatus(targetUserId) {
  try {
    const res = await callCloudFunction('friendRequest', {
      action: 'check',
      targetUserId
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '查询好友状态失败' };
  } catch (e) {
    console.error('checkFriendStatus error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取推荐球友列表
 */
async function getRecommendedPlayers() {
  try {
    const res = await callCloudFunction('friendRequest', {
      action: 'getRecommended'
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取推荐失败' };
  } catch (e) {
    console.error('getRecommendedPlayers error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 每日签到（+1薄荷豆）
 */
async function dailyCheckIn() {
  try {
    const res = await callCloudFunction('dailyCheckIn', {});

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '签到失败' };
  } catch (e) {
    console.error('dailyCheckIn error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  login,
  getMyInfo,
  updateUserInfo,
  updateMyInfo,
  getOtherInfo,
  dailyCheckIn,
  getVenueList,
  getVenueListMerged,
  loadVenuePickerList,
  submitMerchantApplication,
  getMerchantApplications,
  approveVenue,
  addVenue,
  getAdminMetrics,
  recordAppLaunch,
  getUserLaunches,
  handleLoginExpiration,
  searchUsers,
  sendFriendRequest,
  checkFriendStatus,
  getRecommendedPlayers
};
