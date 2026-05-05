/**
 * 抽奖相关接口封装 - 云开发版本
 * 一张一张 抽奖系统
 * 
 * 核心规则：
 * - 卡片张数由商家奖池模板决定（20～100）；无模板时沿用内置 36 张经典配置
 * - 业务日按北京时间（Asia/Shanghai）每天 0:00 切换奖池
 * - 每用户每店每日可抽次数与冷却以云函数 lotteryDraw / 运行时配置为准（常见为 **8 小时** 冷却）
 * - 昨日击打榜按北京日历日「昨天」与本店 `draw-records`（中奖档 / 兼容历史牌面）统计
 * - 抽奖相关请求不传 `venueId` 时由 `withVenue` 从全局/缓存补全当前店
 * - 云侧 effectType 白名单与等价类型见 `cloudfunctions/lotteryDraw/prizeEffectMap.js`，须与
 *   `manageLotteryTemplate/prizeEffectMap.js` 同步修改并分别部署（详见该文件头注释）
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

/** 将云调用底层英文失败信息转成用户可读中文 */
function friendlyCloudCallError(errMsg, fallback) {
  const raw = errMsg != null ? String(errMsg) : '';
  if (raw.includes('-404012') || raw.toLowerCase().includes('polling exceed')) {
    return '网络不稳定或请求超时，请检查网络后重试';
  }
  if (raw.includes('-504002') || raw.includes('functions execute fail')) {
    return '服务暂时不可用，请稍后再试';
  }
  return raw || fallback || '操作失败';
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
    const bizErr = res.result && res.result.error;
    const raw = bizErr || res.errMsg || '';
    return { success: false, error: friendlyCloudCallError(raw, '抽奖失败') };
  } catch (e) {
    console.error('drawCard error:', e);
    return { success: false, error: friendlyCloudCallError(e.message, '网络错误') };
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
