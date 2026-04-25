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
  // 获取昨天的日期
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDate(yesterday);

  try {
    // 获取昨日击打记录（仅楚秉杰和郑宇伯）
    const winnersRes = await db.collection('draw-records')
      .where({
        date: yesterdayStr,
        content: db.command.in(['楚秉杰', '郑宇伯'])
      })
      .orderBy('drawTime', 'asc')
      .get();

    const winners = await Promise.all(winnersRes.data.map(async (w, idx) => {
      let userName = '神秘玩家';
      let userAvatar = '';
      try {
        const userRes = await db.collection('users').where({ userId: w.userId }).get();
        if (userRes.data.length > 0) {
          userName = userRes.data[0].nickName || '神秘玩家';
          userAvatar = userRes.data[0].avatarUrl || '';
        }
      } catch (e) {
        console.error('获取击打用户信息失败:', e);
      }

      return {
        rank: idx + 1,
        userId: w.userId,
        userName: userName,
        userAvatar: userAvatar,
        position: w.position,
        content: w.content,
        drawTime: w.drawTime,
        prizeLabel: w.content === '楚秉杰' ? '击打楚秉杰' : '击打郑宇伯'
      };
    }));

    return {
      success: true,
      data: {
        date: yesterdayStr,
        winners: winners
      }
    };

  } catch (e) {
    console.error('lotteryYesterdayWinners error:', e);
    return { success: false, error: e.message || '获取中奖名单失败' };
  }
};
