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

  // 获取昨日中奖记录
  const winnersRes = await db.collection('draw-records')
    .where({
      date: yesterdayStr,
      isWinner: true
    })
    .orderBy('drawTime', 'asc')
    .get();

  const winners = await Promise.all(winnersRes.data.map(async (w, idx) => {
    // 查询用户信息
    let userName = '神秘玩家';
    let userAvatar = '';
    try {
      const userRes = await db.collection('users').where({ userId: w.userId }).get();
      if (userRes.data.length > 0) {
        userName = userRes.data[0].nickname || '神秘玩家';
        userAvatar = userRes.data[0].avatarUrl || '';
      }
    } catch (e) {}

    return {
      rank: idx + 1,
      userId: w.userId,
      userName: userName,
      userAvatar: userAvatar,
      position: w.position,
      content: w.content,
      drawTime: w.drawTime
    };
  }));

  return {
    success: true,
    data: {
      date: yesterdayStr,
      winners: winners
    }
  };
};
