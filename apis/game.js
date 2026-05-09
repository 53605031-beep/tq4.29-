/**
 * 约局相关接口封装 - 云开发版本
 * 一张一张来 约局系统
 */

const userApi = require('./user.js');

// ========== 工具函数 ==========

function callCloudFunction(name, data = {}) {
  return wx.cloud.callFunction({
    name: name,
    data: data
  });
}

// ========== 约局列表 ==========

/**
 * 获取附近约局列表
 * @param {Object} options - { longitude, latitude, statuses: ['recruiting', 'playing'], includeJoined }
 */
async function fetchNearbyGames(options = {}) {
  try {
    const res = await callCloudFunction('matchList', {
      ...options,
      statuses: options.statuses || ['recruiting', 'playing'], // 默认查招募中+进行中
      includeJoined: options.includeJoined !== undefined ? options.includeJoined : false // 默认返回所有公开球局
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取约局列表失败' };
  } catch (e) {
    console.error('fetchNearbyGames error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取我参与的约局列表（包括所有状态）
 */
async function fetchMyJoinedMatches(options = {}) {
  try {
    const res = await callCloudFunction('matchList', {
      ...options,
      includeJoined: true
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取约局列表失败' };
  } catch (e) {
    console.error('fetchMyJoinedMatches error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取我的进行中球局
 */
async function fetchOngoingMatch() {
  try {
    const res = await callCloudFunction('myMatch', {
      action: 'getOngoing'
    });
    console.log('fetchOngoingMatch 响应:', res);

    if (res.errMsg && res.errMsg.includes('ok')) {
      // 云函数返回 { success: true, data: {...} }
      return res.result;
    }
    return { success: false, data: null };
  } catch (e) {
    console.error('fetchOngoingMatch error:', e);
    return { success: false, data: null };
  }
}

// ========== 球局详情 ==========

/**
 * 获取球局详情
 * @param {string} matchId - 球局ID
 */
async function getMatchDetail(matchId) {
  try {
    const res = await callCloudFunction('matchDetail', { matchId });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      if (result && result.success === false) {
        return { success: false, error: result.error || '获取详情失败' };
      }
      return { success: true, data: result.data };
    }
    return { success: false, error: res.errMsg || '获取详情失败' };
  } catch (e) {
    console.error('getMatchDetail error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

// ========== 创建球局 ==========

/**
 * 创建新球局
 * @param {Object} matchData - 球局数据
 */
async function createMatch(matchData) {
  try {
    const res = await callCloudFunction('createMatch', {
      venueId: matchData.venueId,
      venueName: matchData.venueName,
      venueAddress: matchData.venueAddress,
      venueLocation: matchData.venueLocation || null,
      sportType: matchData.sportType || '台球',
      gameFormat: matchData.gameFormat || 5, // 抢5局
      matchTime: matchData.matchTime,
      payType: matchData.payType || 'aa', // aa / host / split
      notes: matchData.notes || ''
    });

    // 云函数调用成功，但需检查业务返回
    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      // 业务层返回失败
      if (result && result.success === false) {
        return { success: false, error: result.error || '创建失败' };
      }
      // 业务层返回成功
      if (result && result.data && result.data.matchId) {
        return { success: true, data: result.data };
      }
      return { success: false, error: '返回数据异常' };
    }
    return { success: false, error: res.errMsg || '创建失败' };
  } catch (e) {
    console.error('createMatch error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

// ========== 加入/退出球局 ==========

/**
 * 加入球局
 * @param {string} matchId - 球局ID
 * @param {{ acknowledgeHostInOtherMatch?: boolean }} [options]
 */
async function joinMatch(matchId, options = {}) {
  try {
    const payload = { matchId };
    if (options.acknowledgeHostInOtherMatch) {
      payload.acknowledgeHostInOtherMatch = true;
    }
    const res = await callCloudFunction('joinMatch', payload);
    console.log('joinMatch 响应:', res);

    // 云函数调用成功，但需检查业务返回
    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      // 业务层返回失败
      if (result && result.success === false) {
        return {
          success: false,
          error: result.error || '加入失败',
          code: result.code,
          tipTitle: result.tipTitle,
          tipContent: result.tipContent
        };
      }
      // 业务层返回成功
      if (result && result.success === true) {
        return { success: true, data: result.data || result };
      }
      return { success: false, error: '返回数据异常' };
    }
    return { success: false, error: res.errMsg || '加入失败' };
  } catch (e) {
    console.error('joinMatch error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 加入球局：若云函数返回「房主正在其他局」，弹出确认后再带 acknowledge 重试
 * @param {string} matchId
 */
async function joinMatchWithHostBusyAck(matchId) {
  const first = await joinMatch(matchId);
  if (first.code !== 'HOST_IN_OTHER_MATCH') {
    return first;
  }
  const confirmed = await new Promise((resolve) => {
    wx.showModal({
      title: first.tipTitle || '温馨提示',
      content: first.tipContent || first.error || '',
      confirmText: '仍要加入',
      cancelText: '取消',
      success: (modalRes) => {
        resolve(!!modalRes.confirm);
      },
      fail: () => resolve(false)
    });
  });
  if (!confirmed) {
    return { success: false, error: '已取消', cancelled: true };
  }
  return joinMatch(matchId, { acknowledgeHostInOtherMatch: true });
}

async function cancelMatch(matchId) {
  try {
    const res = await callCloudFunction('cancelMatch', { matchId });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      if (result && result.success === false) {
        return { success: false, error: result.error || '取消失败' };
      }
      return { success: true };
    }
    return { success: false, error: (res.result && res.result.error) || res.errMsg || '取消失败' };
  } catch (e) {
    console.error('cancelMatch error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 退出球局
 * @param {string} matchId - 球局ID
 */
async function leaveMatch(matchId) {
  try {
    const res = await callCloudFunction('leaveMatch', { matchId });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      if (result && result.success === false) {
        return { success: false, error: result.error || '退出失败' };
      }
      return { success: true };
    }
    return { success: false, error: (res.result && res.result.error) || res.errMsg || '退出失败' };
  } catch (e) {
    console.error('leaveMatch error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

// ========== 球局状态管理 ==========

/**
 * 更新球局状态
 * @param {string} matchId - 球局ID
 * @param {string} status - 状态 waiting/playing/completed/cancelled
 */
async function updateMatchStatus(matchId, status) {
  try {
    const res = await callCloudFunction('updateMatchStatus', {
      matchId,
      status
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      if (result && result.success === false) {
        return { success: false, error: result.error || '更新失败' };
      }
      return { success: true };
    }
    return { success: false, error: res.errMsg || '更新失败' };
  } catch (e) {
    console.error('updateMatchStatus error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 确认到场
 * @param {string} matchId - 球局ID
 */
async function confirmArrival(matchId) {
  try {
    const res = await callCloudFunction('confirmArrival', { matchId });

    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true };
    }
    return { success: false, error: res.errMsg || '确认失败' };
  } catch (e) {
    console.error('confirmArrival error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

// ========== 比赛结算 ==========

/**
 * 提交比赛结果
 * @param {string} matchId - 球局ID
 * @param {Object} result - 比赛结果 { winnerId, loserId, winnerScore, loserScore }
 */
async function submitResult(matchId, result) {
  try {
    const res = await callCloudFunction('submitResult', {
      matchId,
      ...result
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const cloudResult = res.result;
      if (!cloudResult) {
        return { success: false, error: '云函数无返回，请稍后重试' };
      }
      if (cloudResult.success === false) {
        return { success: false, error: cloudResult.error || '提交失败' };
      }
      if (!cloudResult.data || !cloudResult.data.result) {
        return { success: false, error: '返回数据异常，请重试' };
      }
      return { success: true, data: cloudResult.data };
    }
    return { success: false, error: res.errMsg || '提交失败' };
  } catch (e) {
    console.error('submitResult error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

// ========== 聊天相关 ==========

/**
 * 获取聊天记录
 * @param {string} matchId - 球局ID
 */
async function getChatHistory(matchId) {
  try {
    const res = await callCloudFunction('getChatHistory', { matchId });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      // 业务层返回失败
      if (result && result.success === false) {
        return { success: false, error: result.error || '获取聊天记录失败', data: [] };
      }
      return { success: true, data: result.data || [] };
    }
    return { success: false, error: res.errMsg || '获取聊天记录失败', data: [] };
  } catch (e) {
    console.error('getChatHistory error:', e);
    return { success: false, error: e.message || '网络错误', data: [] };
  }
}

/**
 * 发送消息
 * @param {string} matchId - 球局ID
 * @param {string} content - 消息内容
 */
async function sendMessage(matchId, content) {
  try {
    const res = await callCloudFunction('sendMessage', {
      matchId,
      content
    });

    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      // 检查业务层 success 字段
      if (result && result.success === false) {
        return { success: false, error: result.error || '发送失败' };
      }
      // 检查业务层 data 是否存在
      if (result && result.data) {
        return { success: true, data: result.data };
      }
      return { success: false, error: '返回数据异常' };
    }
    return { success: false, error: res.errMsg || '发送失败' };
  } catch (e) {
    console.error('sendMessage error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取积分预览（考虑前5场双倍）
 * @param {string} winnerId - 胜者ID
 * @param {string} loserId - 负者ID
 */
async function getPointsPreview(winnerId, loserId) {
  try {
    const res = await callCloudFunction('getPointsPreview', { winnerId, loserId });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return res.result;
    }
    return { success: false, error: res.errMsg || '获取积分预览失败' };
  } catch (e) {
    console.error('getPointsPreview error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  fetchNearbyGames,
  fetchMyJoinedMatches,
  fetchOngoingMatch,
  getMatchDetail,
  createMatch,
  joinMatch,
  joinMatchWithHostBusyAck,
  leaveMatch,
  cancelMatch,
  updateMatchStatus,
  confirmArrival,
  submitResult,
  getChatHistory,
  sendMessage,
  getPointsPreview
};
