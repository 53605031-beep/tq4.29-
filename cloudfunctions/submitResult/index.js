const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

/**
 * 提交比赛结果并更新积分
 *
 * 积分规则：
 * - 胜者得 3 积分
 * - 败者得 1 积分
 * - 每月前 5 场 2 倍积分
 * 
 * 薄荷豆规则：
 * - 胜者得 15 薄荷豆
 * - 败者得 5 薄荷豆
 */

// 基础积分常量
const WIN_POINTS = 3;
const LOSE_POINTS = 1;
const MULTIPLIER_GAMES = 5;
const MULTIPLIER = 2;

// 薄荷豆常量
const WIN_BEANS = 15;
const LOSE_BEANS = 5;

/**
 * 计算本月积分（考虑 2 倍积分）
 */
function calcPoints(winnerCurrentMonthGames, loserCurrentMonthGames) {
  const winnerMultiplier = winnerCurrentMonthGames < MULTIPLIER_GAMES ? MULTIPLIER : 1;
  const loserMultiplier = loserCurrentMonthGames < MULTIPLIER_GAMES ? MULTIPLIER : 1;
  
  return {
    winnerPoints: WIN_POINTS * winnerMultiplier,
    loserPoints: LOSE_POINTS * loserMultiplier,
    winnerBeans: WIN_BEANS,
    loserBeans: LOSE_BEANS
  };
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId, winnerId, loserId, winnerScore, loserScore } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }
  if (!winnerId || !loserId) {
    return { success: false, error: '缺少胜者或败者ID' };
  }
  if (winnerScore == null || loserScore == null) {
    return { success: false, error: '缺少比分信息' };
  }

  try {
    // 验证当前用户是参与者之一
    const matchRes = await db.collection('matches').doc(matchId).get();
    if (!matchRes.data) {
      return { success: false, error: '球局不存在' };
    }

    const match = matchRes.data;
    const players = match.players || [];
    const playerIds = players.map(p => p.userId);

    if (!playerIds.includes(OPENID)) {
      return { success: false, error: '您不是该球局参与者' };
    }
    if (match.status !== 'playing') {
      return { success: false, error: `球局不在进行中状态(${match.status})，无法提交` };
    }

    // 防止并发结算：检查是否已有结果
    if (match.result && match.result.winnerId) {
      return { success: false, error: '该球局已结算' };
    }

    // 查询双方当前本月已打场次
    const [winnerUser, loserUser] = await Promise.all([
      db.collection('users').where({ userId: winnerId }).get(),
      db.collection('users').where({ userId: loserId }).get()
    ]);

    const winnerData = winnerUser.data[0] || {};
    const loserData = loserUser.data[0] || {};

    const winnerCurrentMonthGames = (winnerData.currentMonthWins || 0) + (winnerData.currentMonthLosses || 0);
    const loserCurrentMonthGames = (loserData.currentMonthWins || 0) + (loserData.currentMonthLosses || 0);

    // 计算积分和薄荷豆
    const { winnerPoints, loserPoints, winnerBeans, loserBeans } = calcPoints(
      winnerCurrentMonthGames, loserCurrentMonthGames
    );

    // 更新球局状态和结果
    console.log('submitResult: 更新球局状态为 completed, matchId:', matchId);
    
    await db.collection('matches').doc(matchId).update({
      data: {
        status: 'completed',
        result: {
          winnerId,
          loserId,
          winnerScore,
          loserScore
        },
        endTime: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });

    // 记录比赛结果（独立集合，方便历史查询）
    await db.collection('match-results').add({
      data: {
        matchId,
        winnerId,
        loserId,
        winnerScore,
        loserScore,
        winnerPoints,
        loserPoints,
        winnerBeans,
        loserBeans,
        createdAt: db.serverDate()
      }
    });

    const venueId = match.venueId || '';

    // 更新胜者用户统计
    const newWinnerMonthPoints = (winnerData.currentMonthPoints || 0) + winnerPoints;
    const newWinnerMonthWins = (winnerData.currentMonthWins || 0) + 1;
    const winnerVenueBeans = (winnerData.mintBeansByVenue && winnerData.mintBeansByVenue[venueId]) || 0;
    const winnerUpdateData = {
      totalMatches: _.inc(1),
      winMatches: _.inc(1),
      totalScore: _.inc(winnerPoints),
      currentMonthPoints: newWinnerMonthPoints,
      currentMonthWins: newWinnerMonthWins,
      updatedAt: db.serverDate()
    };
    if (venueId) {
      winnerUpdateData['mintBeansByVenue.' + venueId] = (winnerVenueBeans + winnerBeans);
    }

    await db.collection('users').where({ userId: winnerId }).update({
      data: winnerUpdateData
    });

    // 更新败者用户统计
    const newLoserMonthPoints = (loserData.currentMonthPoints || 0) + loserPoints;
    const newLoserMonthLosses = (loserData.currentMonthLosses || 0) + 1;
    const loserVenueBeans = (loserData.mintBeansByVenue && loserData.mintBeansByVenue[venueId]) || 0;
    const loserUpdateData = {
      totalMatches: _.inc(1),
      winMatches: _.inc(0),
      totalScore: _.inc(loserPoints),
      currentMonthPoints: newLoserMonthPoints,
      currentMonthLosses: newLoserMonthLosses,
      updatedAt: db.serverDate()
    };
    if (venueId) {
      loserUpdateData['mintBeansByVenue.' + venueId] = (loserVenueBeans + loserBeans);
    }

    await db.collection('users').where({ userId: loserId }).update({
      data: loserUpdateData
    });

    // 查询双方最新积分返回给前端
    const [winnerRes, loserRes] = await Promise.all([
      db.collection('users').where({ userId: winnerId }).get(),
      db.collection('users').where({ userId: loserId }).get()
    ]);

    const winnerInfo = winnerRes.data[0] || {};
    const loserInfo = loserRes.data[0] || {};

    const winnerVenueBeansFinal = (winnerInfo.mintBeansByVenue && winnerInfo.mintBeansByVenue[venueId]) || 0;
    const loserVenueBeansFinal = (loserInfo.mintBeansByVenue && loserInfo.mintBeansByVenue[venueId]) || 0;

    return {
      success: true,
      data: {
        matchId,
        result: {
          winnerId,
          loserId,
          winnerScore,
          loserScore,
          winnerPoints,
          loserPoints,
          winnerBeans,
          loserBeans,
          winnerTotalScore: winnerInfo.totalScore || 0,
          loserTotalScore: loserInfo.totalScore || 0,
          winnerMintBeans: winnerVenueBeansFinal,
          loserMintBeans: loserVenueBeansFinal,
          winnerGlobalBeans: winnerInfo.mintBeans || 0,
          loserGlobalBeans: loserInfo.mintBeans || 0
        }
      }
    };

  } catch (e) {
    console.error('submitResult error:', e);
    return { success: false, error: e.message || '提交结果失败' };
  }
};
