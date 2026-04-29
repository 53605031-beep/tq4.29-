/**
 * 天梯相关接口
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
 * 获取天梯排名
 * @param {string} type - 排序类型: score(积分)/winRate(胜率)/matchCount(参赛次数)
 */
async function getLadderRanking(type = "score") {
  try {
    const res = await callCloudFunction('getLadderRanking', { type });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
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
