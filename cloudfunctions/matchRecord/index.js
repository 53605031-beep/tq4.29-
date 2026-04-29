const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  try {
    const usersRes = await db.collection('users').where({ userId: OPENID }).get();
    if (usersRes.data.length === 0) {
      return { success: false, error: '用户不存在' };
    }
    const userData = usersRes.data[0];

    const totalMatches = userData.totalMatches || 0;
    const wins = userData.winMatches || 0;
    const losses = totalMatches - wins;
    const winRate = totalMatches > 0 ? ((wins / totalMatches * 100).toFixed(1)) : '0';

    console.log('[matchRecord] ========== 开始查询 ==========');
    console.log('[matchRecord] 当前用户 OPENID:', OPENID);
    console.log('[matchRecord] 用户统计数据:', { totalMatches, wins, losses });

    // 先查询所有 match-results 记录，看看数据库中有没有数据
    const allMatchResults = await db.collection('match-results')
      .orderBy('createdAt', 'desc')
      .limit(10)
      .get();
    console.log('[matchRecord] 数据库中总记录数:', allMatchResults.data.length);
    if (allMatchResults.data.length > 0) {
      console.log('[matchRecord] 最新一条记录的 winnerId:', allMatchResults.data[0].winnerId);
      console.log('[matchRecord] 最新一条记录的 loserId:', allMatchResults.data[0].loserId);
    }

    // 查询当前用户的比赛记录
    const matchResultsRes = await db.collection('match-results')
      .where(_.or([{ winnerId: OPENID }, { loserId: OPENID }]))
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();

    console.log('[matchRecord] 当前用户的比赛结果数量:', matchResultsRes.data.length);

    const matchIds = matchResultsRes.data.map(r => r.matchId);
    const matchDetails = {};
    if (matchIds.length > 0) {
      const matchListRes = await db.collection('matches')
        .where({ _id: _.in(matchIds) })
        .get();
      matchListRes.data.forEach(m => {
        matchDetails[m._id] = m;
      });
    }

    const matchList = await Promise.all(matchResultsRes.data.map(async (result) => {
      const isWinner = result.winnerId === OPENID;
      const opponentId = isWinner ? result.loserId : result.winnerId;
      const match = matchDetails[result.matchId] || {};

      let opponentName = '神秘玩家';
      let opponentAvatar = '';
      let opponentTotalScore = 0;
      let opponentWinCount = 0;
      let opponentLoseCount = 0;
      let opponentTotalMatches = 0;
      let opponentWinRate = '0%';
      let opponentCurrentMonthPoints = 0;
      let opponentHistoricalMaxPoints = 0;
      try {
        const oppRes = await db.collection('users').where({ userId: opponentId }).get();
        if (oppRes.data.length > 0) {
          const u = oppRes.data[0];
          opponentName = u.nickName || '神秘玩家';
          opponentAvatar = u.avatarUrl || '';
          opponentTotalScore = u.totalScore || 0;
          opponentWinCount = u.winMatches || 0;
          opponentLoseCount = (u.totalMatches || 0) - opponentWinCount;
          opponentTotalMatches = u.totalMatches || 0;
          opponentWinRate = opponentTotalMatches > 0 ? ((opponentWinCount / opponentTotalMatches) * 100).toFixed(1) + '%' : '0%';
          opponentCurrentMonthPoints = u.currentMonthPoints || 0;
          opponentHistoricalMaxPoints = u.historicalMaxPoints || 0;
        }
      } catch (e) {
        console.error('获取对手信息失败:', opponentId, e);
      }

      const venueName = match.venueName || '未知球房';
      const matchTime = match.matchTime || result.createdAt;
      const formattedTime = formatMatchTime(matchTime);

      return {
        id: result._id || result.matchId,
        matchId: result.matchId,
        opponentName,
        opponentAvatar,
        opponentTotalScore,
        opponentWinCount,
        opponentLoseCount,
        opponentTotalMatches,
        opponentWinRate,
        opponentCurrentMonthPoints,
        opponentHistoricalMaxPoints,
        venueName,
        result: isWinner ? 'win' : 'lose',
        points: String(isWinner ? (result.winnerPoints || 5) : (result.loserPoints || 2)),
        matchTime: formattedTime,
        score: `${isWinner ? result.winnerScore : result.loserScore}-${isWinner ? result.loserScore : result.winnerScore}`,
        sportType: match.sportType || '台球',
        gameFormat: match.gameFormat || 5
      };
    }));

    const avatarCloudIds = [];
    matchList.forEach(m => {
      if (m.opponentAvatar && m.opponentAvatar.startsWith('cloud:')) avatarCloudIds.push(m.opponentAvatar);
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
          matchList.forEach(m => {
            if (m.opponentAvatar && cloudIdToUrl[m.opponentAvatar]) {
              m.opponentAvatar = cloudIdToUrl[m.opponentAvatar];
            }
          });
        }
      } catch (urlErr) {
        console.error('[matchRecord] 批量转换头像URL失败:', urlErr);
      }
    }

    return {
      success: true,
      data: {
        stats: {
          totalMatches: String(totalMatches),
          winRate,
          wins: String(wins),
          losses: String(losses)
        },
        matchList
      }
    };
  } catch (e) {
    console.error('matchRecord error:', e);
    return { success: false, error: e.message || '获取对战记录失败' };
  }
};

function formatMatchTime(time) {
  if (!time) return '';
  if (typeof time === 'string') {
    if (time.includes('T')) {
      return time.replace('T', ' ').substring(0, 16);
    }
    if (time.includes(' ')) {
      return time.substring(0, 16);
    }
    return time;
  }
  if (time.$date) {
    return new Date(time.$date).toISOString().replace('T', ' ').substring(0, 16);
  }
  return String(time);
}
