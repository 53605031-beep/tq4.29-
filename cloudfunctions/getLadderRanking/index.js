const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const MAX_LEVEL = 30;
const MAX_POINTS = 70;

function calcLevel(points) {
  if (points <= 0) return 1;
  if (points >= MAX_POINTS) return MAX_LEVEL;
  if (points >= 66) return 29;
  if (points >= 62) return 28;
  if (points >= 58) return 27;
  if (points >= 54) return 26;
  if (points >= 50) return 25;
  if (points >= 46) return 24;
  if (points >= 42) return 23;
  if (points >= 38) return 22;
  if (points >= 34) return 21;
  if (points >= 32) return 20;
  if (points >= 30) return 19;
  if (points >= 28) return 18;
  if (points >= 26) return 17;
  if (points >= 24) return 16;
  if (points >= 22) return 15;
  if (points >= 20) return 14;
  if (points >= 18) return 13;
  if (points >= 16) return 12;
  if (points >= 14) return 11;
  if (points >= 13) return 10;
  if (points >= 12) return 9;
  if (points >= 11) return 8;
  if (points >= 10) return 7;
  if (points >= 9) return 6;
  if (points >= 8) return 5;
  if (points >= 7) return 4;
  if (points >= 6) return 3;
  if (points >= 5) return 2;
  return 1;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { type = 'score' } = event;

  try {
    const usersCollection = db.collection('users');

    const query = usersCollection.where({
      currentMonthPoints: _.gt(0)
    });

    let orderByField = 'currentMonthPoints';
    if (type === 'winRate') {
      orderByField = 'totalMatches';
    } else if (type === 'matchCount') {
      orderByField = 'totalMatches';
    }

    const res = await query.orderBy(orderByField, 'desc').limit(50).get();

    const allUsers = res.data;

    let currentUserData = null;
    let currentUserRank = null;

    const currentUserRes = await usersCollection.where({ userId: OPENID }).get();
    if (currentUserRes.data.length > 0) {
      currentUserData = currentUserRes.data[0];

      const rankWithWinRate = allUsers
        .map(user => {
          const totalMatches = user.totalMatches || 0;
          const winMatches = user.winMatches || 0;
          return {
            ...user,
            winRateValue: totalMatches > 0 ? (winMatches / totalMatches) : 0
          };
        })
        .sort((a, b) => b.winRateValue - a.winRateValue);

      const foundUser = rankWithWinRate.find(u => u.userId === OPENID);
      currentUserRank = foundUser ? rankWithWinRate.indexOf(foundUser) + 1 : (rankWithWinRate.length + 1);
    }

    let sortedUsers = allUsers;
    if (type === 'winRate') {
      sortedUsers = allUsers
        .map(user => {
          const totalMatches = user.totalMatches || 0;
          const winMatches = user.winMatches || 0;
          return {
            ...user,
            winRateValue: totalMatches > 0 ? (winMatches / totalMatches) : 0
          };
        })
        .filter(u => u.totalMatches >= 10)
        .sort((a, b) => b.winRateValue - a.winRateValue)
        .slice(0, 20);
    }

    const users = sortedUsers.map((user, index) => {
      const totalMatches = user.totalMatches || 0;
      const winMatches = user.winMatches || 0;
      const loseMatches = totalMatches - winMatches;
      const winRate = totalMatches > 0 ? ((winMatches / totalMatches * 100)).toFixed(1) + '%' : '0%';
      const currentMonthPoints = user.currentMonthPoints || 0;

      return {
        userId: user.userId,
        nickName: user.nickName || '未知用户',
        avatarUrl: user.avatarUrl || '',
        totalScore: currentMonthPoints,
        winCount: winMatches,
        loseCount: loseMatches,
        matchCount: totalMatches,
        winRate: winRate
      };
    });

    const currentUser = currentUserData ? {
      rank: currentUserRank,
      nickName: currentUserData.nickName || '未知用户',
      avatarUrl: currentUserData.avatarUrl || '',
      totalScore: currentUserData.currentMonthPoints || 0,
      currentMonthPoints: currentUserData.currentMonthPoints || 0,
      currentLevel: calcLevel(currentUserData.currentMonthPoints || 0),
      historicalMaxPoints: currentUserData.historicalMaxPoints || 0,
      historicalMaxMonth: currentUserData.historicalMaxMonth || '',
      winRate: currentUserData.totalMatches > 0 ? ((currentUserData.winMatches / currentUserData.totalMatches * 100)).toFixed(1) + '%' : '0%'
    } : null;

    const avatarCloudIds = [];
    users.forEach(u => {
      if (u.avatarUrl && u.avatarUrl.startsWith('cloud:')) avatarCloudIds.push(u.avatarUrl);
    });
    if (currentUser && currentUser.avatarUrl && currentUser.avatarUrl.startsWith('cloud:')) {
      avatarCloudIds.push(currentUser.avatarUrl);
    }

    let cloudIdToUrl = {};
    if (avatarCloudIds.length > 0) {
      try {
        const uniqueIds = [...new Set(avatarCloudIds)];
        console.log('[getLadderRanking] 开始转换头像URL，数量:', uniqueIds.length);
        const urlRes = await cloud.getTempFileURL({ fileList: uniqueIds });
        if (urlRes && urlRes.fileList) {
          urlRes.fileList.forEach(item => {
            cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
          });
          console.log('[getLadderRanking] 转换成功:', Object.keys(cloudIdToUrl).length, '个');
        }
      } catch (urlErr) {
        console.error('[getLadderRanking] 批量转换头像URL失败:', urlErr);
      }
    }

    users.forEach(u => {
      if (u.avatarUrl && cloudIdToUrl[u.avatarUrl]) {
        u.avatarUrl = cloudIdToUrl[u.avatarUrl];
      }
    });

    if (currentUser && currentUser.avatarUrl && cloudIdToUrl[currentUser.avatarUrl]) {
      currentUser.avatarUrl = cloudIdToUrl[currentUser.avatarUrl];
    }

    // 计算排名变化
    const usersWithTrend = users.map((user, index) => {
      const currentRank = index + 1;
      const lastRank = user.lastRank || null;
      
      let rankTrend = 'new';
      if (lastRank !== null && lastRank !== undefined) {
        const change = lastRank - currentRank;
        if (change > 0) {
          rankTrend = { type: 'up', value: change };
        } else if (change < 0) {
          rankTrend = { type: 'down', value: Math.abs(change) };
        } else {
          rankTrend = { type: 'same', value: 0 };
        }
      }
      
      return {
        ...user,
        rankTrend
      };
    });
    
    // 更新所有上榜用户的 lastRank 为当前排名
    const updatePromises = usersWithTrend.map((user, index) => {
      const newRank = index + 1;
      return usersCollection.where({ userId: user.userId }).update({
        data: {
          lastRank: newRank
        }
      });
    });
    
    await Promise.all(updatePromises);
    
    return {
      success: true,
      data: {
        users: usersWithTrend,
        currentUser
      }
    };
  } catch (error) {
    console.error('[getLadderRanking] error:', error);
    return {
      success: false,
      error: error.message || '获取天梯排名失败'
    };
  }
};
