const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const limit = event.limit || 50;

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

  const avatarCloudIds = [];
  ranking.forEach(r => {
    if (r.userAvatar && r.userAvatar.startsWith('cloud:')) avatarCloudIds.push(r.userAvatar);
  });

  if (avatarCloudIds.length > 0) {
    try {
      const uniqueIds = [...new Set(avatarCloudIds)];
      const urlRes = await cloud.getTempFileURL({ fileList: uniqueIds });
      if (urlRes && urlRes.fileList) {
        const cloudIdToUrl = {};
        urlRes.fileList.forEach(item => {
          cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
        });
        ranking.forEach(r => {
          if (r.userAvatar && cloudIdToUrl[r.userAvatar]) {
            r.userAvatar = cloudIdToUrl[r.userAvatar];
          }
        });
      }
    } catch (urlErr) {
      console.error('[lotteryRanking] 批量转换头像URL失败:', urlErr);
    }
  }

  return {
    success: true,
    data: ranking
  };
};
