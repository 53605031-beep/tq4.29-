const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const LOTTERY_TZ = 'Asia/Shanghai';

function formatLotteryDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LOTTERY_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year').value;
  const m = parts.find((p) => p.type === 'month').value;
  const d = parts.find((p) => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

function shanghaiMonthDateRange() {
  const todayStr = formatLotteryDate(new Date());
  const [y, mo] = todayStr.split('-').map(Number);
  const start = `${y}-${String(mo).padStart(2, '0')}-01`;
  const lastDay = new Date(y, mo, 0).getDate();
  const end = `${y}-${String(mo).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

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

function ladderPointsFromDraw(prizeType) {
  const pt = prizeType || 'point';
  if (pt === 'point' || pt === 'grand' || pt === 'mid') return 1;
  return 0;
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const { type = 'score' } = event;
  const venueId = event && event.venueId ? String(event.venueId).trim() : '';
  if (!venueId) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }

  try {
    const { start: monthStart, end: monthEnd } = shanghaiMonthDateRange();
    const recRes = await db
      .collection('draw-records')
      .where({
        venueId,
        date: _.gte(monthStart).and(_.lte(monthEnd))
      })
      .limit(2000)
      .get();

    const stats = {};
    for (const r of recRes.data) {
      const uid = r.userId;
      if (!uid) continue;
      if (!stats[uid]) {
        stats[uid] = { draws: 0, wins: 0, ladderPts: 0 };
      }
      stats[uid].draws += 1;
      if (r.isWinner) stats[uid].wins += 1;
      stats[uid].ladderPts += ladderPointsFromDraw(r.prizeType);
    }

    const rows = Object.keys(stats).map((userId) => ({
      userId,
      draws: stats[userId].draws,
      wins: stats[userId].wins,
      ladderPts: stats[userId].ladderPts,
      winRateValue: stats[userId].draws > 0 ? stats[userId].wins / stats[userId].draws : 0
    }));

    let sorted = rows.slice();
    if (type === 'winRate') {
      sorted = sorted
        .filter((s) => s.draws >= 10)
        .sort((a, b) => b.winRateValue - a.winRateValue || b.draws - a.draws);
    } else if (type === 'matchCount') {
      sorted.sort((a, b) => b.draws - a.draws || b.ladderPts - a.ladderPts);
    } else {
      sorted.sort((a, b) => b.ladderPts - a.ladderPts || b.draws - a.draws);
    }

    const fullOrder = sorted.map((s) => s.userId);
    const myIdx = fullOrder.indexOf(OPENID);
    const currentUserRank = myIdx >= 0 ? myIdx + 1 : fullOrder.length + 1;

    const topIds = sorted.slice(0, 50).map((s) => s.userId);
    if (topIds.length === 0) {
      const currentUserRes = await db.collection('users').where({ userId: OPENID }).get();
      let currentUser = null;
      if (currentUserRes.data.length > 0) {
        const u = currentUserRes.data[0];
        currentUser = {
          rank: currentUserRank,
          nickName: u.nickName || '未知用户',
          avatarUrl: u.avatarUrl || '',
          totalScore: 0,
          currentMonthPoints: 0,
          currentLevel: calcLevel(0),
          historicalMaxPoints: u.historicalMaxPoints || 0,
          historicalMaxMonth: u.historicalMaxMonth || '',
          winRate: '0%'
        };
      }
      return {
        success: true,
        data: {
          users: [],
          currentUser,
          venueId,
          ladderSource: 'draw-records'
        }
      };
    }

    const userMap = {};
    const chunkSize = 10;
    for (let i = 0; i < topIds.length; i += chunkSize) {
      const slice = topIds.slice(i, i + chunkSize);
      const userRes = await db
        .collection('users')
        .where({
          userId: _.in(slice)
        })
        .get();
      userRes.data.forEach((u) => {
        userMap[u.userId] = u;
      });
    }

    const users = sorted.slice(0, 50).map((s) => {
      const u = userMap[s.userId] || {};
      const totalMatches = s.draws;
      const winMatches = s.wins;
      const loseMatches = Math.max(0, totalMatches - winMatches);
      const winRate = totalMatches > 0 ? ((winMatches / totalMatches) * 100).toFixed(1) + '%' : '0%';
      const currentMonthPoints = s.ladderPts;
      return {
        userId: s.userId,
        nickName: u.nickName || '未知用户',
        avatarUrl: u.avatarUrl || '',
        totalScore: currentMonthPoints,
        winCount: winMatches,
        loseCount: loseMatches,
        matchCount: totalMatches,
        winRate
      };
    });

    const usersCollection = db.collection('users');
    const currentUserRes = await usersCollection.where({ userId: OPENID }).get();
    let currentUser = null;
    if (currentUserRes.data.length > 0) {
      const u = currentUserRes.data[0];
      const mine = stats[OPENID] || { draws: 0, wins: 0, ladderPts: 0 };
      const wr = mine.draws > 0 ? ((mine.wins / mine.draws) * 100).toFixed(1) + '%' : '0%';
      currentUser = {
        rank: currentUserRank,
        nickName: u.nickName || '未知用户',
        avatarUrl: u.avatarUrl || '',
        totalScore: mine.ladderPts,
        currentMonthPoints: mine.ladderPts,
        currentLevel: calcLevel(mine.ladderPts || 0),
        historicalMaxPoints: u.historicalMaxPoints || 0,
        historicalMaxMonth: u.historicalMaxMonth || '',
        winRate: wr
      };
    }

    const avatarCloudIds = [];
    users.forEach((u) => {
      if (u.avatarUrl && u.avatarUrl.startsWith('cloud:')) avatarCloudIds.push(u.avatarUrl);
    });
    if (currentUser && currentUser.avatarUrl && currentUser.avatarUrl.startsWith('cloud:')) {
      avatarCloudIds.push(currentUser.avatarUrl);
    }

    let cloudIdToUrl = {};
    if (avatarCloudIds.length > 0) {
      try {
        const uniqueIds = [...new Set(avatarCloudIds)];
        const urlRes = await cloud.getTempFileURL({ fileList: uniqueIds });
        if (urlRes && urlRes.fileList) {
          urlRes.fileList.forEach((item) => {
            cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
          });
        }
      } catch (urlErr) {
        console.error('[getLadderRanking] 头像 URL 转换失败:', urlErr);
      }
    }

    users.forEach((u) => {
      if (u.avatarUrl && cloudIdToUrl[u.avatarUrl]) {
        u.avatarUrl = cloudIdToUrl[u.avatarUrl];
      }
    });
    if (currentUser && currentUser.avatarUrl && cloudIdToUrl[currentUser.avatarUrl]) {
      currentUser.avatarUrl = cloudIdToUrl[currentUser.avatarUrl];
    }

    return {
      success: true,
      data: {
        users,
        currentUser,
        venueId,
        ladderSource: 'draw-records'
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
