const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const today = formatDate(new Date());

  try {
    // 获取用户信息（碎片数量、券包、积分）
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    let lotteryFragments = 0;
    let vouchers = [];
    let totalScore = 0;

    if (userRes.data.length > 0) {
      const user = userRes.data[0];
      lotteryFragments = user.lotteryFragments || 0;
      vouchers = user.vouchers || [];
      totalScore = user.totalScore || 0;
    }

    // 获取今日抽奖记录（最多10条）
    const recordsRes = await db.collection('draw-records')
      .where({
        userId: OPENID,
        date: today
      })
      .orderBy('drawTime', 'desc')
      .limit(10)
      .get();

    const records = recordsRes.data;
    const lastDrawTime = records.length > 0 ? records[0].drawTime : null;

    // 计算下次可抽时间（2秒后 - 测试用）
    let nextDrawTime = null;
    if (lastDrawTime) {
      nextDrawTime = new Date(new Date(lastDrawTime).getTime() + 2 * 1000).toISOString();
    }

    return {
      success: true,
      data: {
        today: records.map(r => ({
          position: r.position,
          content: r.content,
          prizeType: r.prizeType || 'point',
          prizeLabel: r.prizeLabel || '+1积分',
          isWinner: r.isWinner,
          drawTime: r.drawTime
        })),
        lastDrawTime,
        nextDrawTime,
        lotteryFragments,
        vouchers,
        totalScore
      }
    };

  } catch (e) {
    console.error('lotteryMyWins error:', e);
    return { success: false, error: e.message || '获取抽奖记录失败' };
  }
};
