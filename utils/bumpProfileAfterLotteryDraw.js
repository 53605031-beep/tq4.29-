/**
 * 抽奖获得积分后，同步本地 userInfo 缓存，便于「我的」页立即展示积分余额。
 * @param {number} pointsEarned 云函数 lotteryDraw 返回的 pointsEarned（0 或 1）
 */
function bumpProfileAfterLotteryDraw(pointsEarned) {
  const delta = Number(pointsEarned) || 0;
  if (delta <= 0) return;
  try {
    const cached = wx.getStorageSync('userInfo') || {};
    const nextMonth = (Number(cached.currentMonthPoints) || 0) + delta;
    const nextTotal = (Number(cached.totalScore) || 0) + delta;
    wx.setStorageSync('userInfo', {
      ...cached,
      currentMonthPoints: nextMonth,
      totalScore: nextTotal
    });
  } catch (e) {
    console.warn('bumpProfileAfterLotteryDraw', e);
  }
}

module.exports = { bumpProfileAfterLotteryDraw };
