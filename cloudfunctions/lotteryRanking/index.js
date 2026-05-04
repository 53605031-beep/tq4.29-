const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const $ = db.command.aggregate;

exports.main = async (event, context) => {
  const venueId = event && event.venueId ? String(event.venueId).trim() : '';
  if (!venueId) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }

  const limit = Math.min(100, Math.max(1, Number(event.limit) || 50));

  try {
    const aggRes = await db.collection('draw-records')
      .aggregate()
      .match({ venueId })
      .group({
        _id: '$userId',
        totalDraws: $.sum(1),
        totalWins: $.sum($.cond({
          if: $.eq(['$isWinner', true]),
          then: 1,
          else: 0
        }))
      })
      .sort({ totalWins: -1, totalDraws: 1 })
      .limit(limit)
      .end();

    const rows = aggRes.list || [];
    const userIds = rows.map((r) => r._id).filter(Boolean);

    let usersById = {};
    if (userIds.length > 0) {
      const usersRes = await db.collection('users')
        .where({ userId: _.in(userIds) })
        .field({ userId: true, nickName: true, avatarUrl: true, totalDraws: true, totalWins: true })
        .get();
      (usersRes.data || []).forEach((u) => {
        usersById[u.userId] = u;
      });
    }

    const ranking = rows.map((r, idx) => {
      const u = usersById[r._id] || {};
      return {
        rank: idx + 1,
        userId: r._id,
        userName: u.nickName || '神秘玩家',
        userAvatar: u.avatarUrl || '',
        totalDraws: r.totalDraws,
        totalWins: r.totalWins
      };
    });

    const avatarCloudIds = [];
    ranking.forEach((row) => {
      if (row.userAvatar && row.userAvatar.startsWith('cloud:')) avatarCloudIds.push(row.userAvatar);
    });

    if (avatarCloudIds.length > 0) {
      try {
        const uniqueIds = [...new Set(avatarCloudIds)];
        const urlRes = await cloud.getTempFileURL({ fileList: uniqueIds });
        if (urlRes && urlRes.fileList) {
          const cloudIdToUrl = {};
          urlRes.fileList.forEach((item) => {
            cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
          });
          ranking.forEach((row) => {
            if (row.userAvatar && cloudIdToUrl[row.userAvatar]) {
              row.userAvatar = cloudIdToUrl[row.userAvatar];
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
  } catch (e) {
    console.error('lotteryRanking error:', e);
    return { success: false, error: e.message || '获取榜单失败' };
  }
};
