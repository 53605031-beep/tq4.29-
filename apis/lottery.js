/**
 * 抽奖相关接口封装 - 云开发版本
 * 一张一张 抽奖系统
 * 
 * 核心规则：
 * - 每天36张卡片，2张中奖（楚秉杰、郑宇伯）
 * - 业务日按北京时间（Asia/Shanghai）每天 0:00 切换奖池
 * - 每天最多抽取1次（以云函数 lotteryDraw 实际配置为准）
 * - 每次抽奖后冷却时间以云函数 lotteryDraw 为准
 * - 昨日中奖名单按北京日历日的「昨天」统计
 * - 天梯榜按历史累计中奖次数排名
 */

// ========== 工具函数 ==========

/**
 * 调用云函数
 */
function callCloudFunction(name, data = {}) {
  return wx.cloud.callFunction({
    name: name,
    data: data
  });
}

// ========== 接口定义 ==========

/**
 * 获取今日卡片池状态
 */
async function fetchTodayCards() {
  try {
    const res = await callCloudFunction('lotteryToday', {});
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取卡片失败' };
  } catch (e) {
    console.error('fetchTodayCards error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 用户抽奖
 * @param {number} position - 卡片位置（1-36）
 */
async function drawCard(position) {
  try {
    const res = await callCloudFunction('lotteryDraw', { position });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return res.result;
    }
    return { success: false, error: res.result?.error || res.errMsg || '抽奖失败' };
  } catch (e) {
    console.error('drawCard error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取我的中奖记录
 */
async function fetchMyWins() {
  try {
    const res = await callCloudFunction('lotteryMyWins');
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取记录失败' };
  } catch (e) {
    console.error('fetchMyWins error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取昨日中奖名单
 */
async function fetchYesterdayWinners() {
  try {
    const res = await callCloudFunction('lotteryYesterdayWinners');
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取名单失败' };
  } catch (e) {
    console.error('fetchYesterdayWinners error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取天梯榜单
 * @param {number} limit - 返回数量限制
 */
async function fetchRanking(limit = 50) {
  try {
    const res = await callCloudFunction('lotteryRanking', { limit });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取榜单失败' };
  } catch (e) {
    console.error('fetchRanking error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取个人抽奖统计
 */
async function fetchMyStats() {
  try {
    const res = await callCloudFunction('lotteryMyWins');
    if (res.errMsg && res.errMsg.includes('ok')) {
      const data = res.result.data;
      return {
        success: true,
        data: {
          todayDraws: data.today.length,
          totalDraws: 0,
          totalWins: data.today.filter(r => r.isWinner).length,
          rank: null
        }
      };
    }
    return { success: false, error: res.errMsg || '获取统计失败' };
  } catch (e) {
    console.error('fetchMyStats error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  fetchTodayCards,
  drawCard,
  fetchMyWins,
  fetchYesterdayWinners,
  fetchRanking,
  fetchMyStats
};
