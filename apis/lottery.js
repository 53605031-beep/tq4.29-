/**
 * 抽奖相关接口封装 - 云开发版本
 * 一张一张 抽奖系统
 * 
 * 核心规则：
 * - 每天36张卡片，2张中奖（楚秉杰、郑宇伯）
 * - 业务日按北京时间（Asia/Shanghai）每天 0:00 切换奖池
 * - 每天最多抽取1次（以云函数 lotteryDraw 实际配置为准）
 * - 每次抽奖后冷却时间以云函数 lotteryDraw 为准（当前为按店 **8 小时**）
 * - 昨日中奖名单按北京日历日的「昨天」统计
 * - 抽奖排行（lotteryRanking）按当前店 `draw-records` 聚合，不传 `venueId` 时由 `withVenue` 从全局/缓存补全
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

function withVenue(payload = {}) {
  return { ...payload, venueId: getVenueIdOrEmpty() };
}

// ========== 接口定义 ==========

/**
 * 获取今日卡片池状态
 */
async function fetchTodayCards() {
  try {
    const res = await callCloudFunction('lotteryToday', withVenue({}));
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取卡片失败', code: r.code };
      }
      return { success: true, data: r.data };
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
    const res = await callCloudFunction('lotteryDraw', withVenue({ position }));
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
 * @param {{ voucherScope?: 'venue' | 'all' }} [opts] voucherScope=all 时券包为全部门店；仍须已选店用于今日记录等
 */
async function fetchMyWins(opts = {}) {
  const voucherScope = opts.voucherScope === 'all' ? 'all' : 'venue';
  try {
    const res = await callCloudFunction('lotteryMyWins', withVenue({ voucherScope }));
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取记录失败', code: r.code };
      }
      return { success: true, data: r.data };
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
    const res = await callCloudFunction('lotteryYesterdayWinners', withVenue({}));
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取名单失败', code: r.code };
      }
      return { success: true, data: r.data };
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
    const res = await callCloudFunction('lotteryRanking', withVenue({ limit }));
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取榜单失败', code: r.code };
      }
      return { success: true, data: r.data };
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
    const res = await callCloudFunction('lotteryMyWins', withVenue({}));
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取统计失败', code: r.code };
      }
      const data = r.data || { today: [] };
      const todayList = data.today || [];
      return {
        success: true,
        data: {
          todayDraws: todayList.length,
          totalDraws: 0,
          totalWins: todayList.filter((row) => row.isWinner).length,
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
