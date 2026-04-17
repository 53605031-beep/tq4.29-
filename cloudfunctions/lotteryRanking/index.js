const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const limit = event.limit || 50;

  // 获取用户排行榜
  const usersRes = await db.collection('users')
    .where({
      totalDraws: db.command.gt(0)
    })
    .orderBy('totalWins', 'desc')
    .orderBy('totalDraws', 'asc')
    .limit(limit)
    .get();

  const ranking = usersRes.data.map((u, idx) => ({
    rank: idx + 1,
    userId: u.userId,
    userName: u.nickName || '神秘玩家',
    userAvatar: u.avatarUrl || '',
    totalDraws: u.totalDraws,
    totalWins: u.totalWins
  }));

  return {
    success: true,
    data: ranking
  };
};
