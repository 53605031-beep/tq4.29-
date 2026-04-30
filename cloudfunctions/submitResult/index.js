const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

const WIN_POINTS = 3;
const LOSE_POINTS = 1;
const MULTIPLIER_GAMES = 5;
const MULTIPLIER = 2;

const WIN_BEANS = 15;
const LOSE_BEANS = 5;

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

  const transaction = await db.startTransaction();
  try {
    const matchRes = await transaction.collection('matches').doc(matchId).get();
    if (!matchRes.data) {
      await transaction.rollback();
      return { success: false, error: '球局不存在' };
    }

    const match = matchRes.data;
    const players = match.players || [];
    const playerIds = players.map(p => p.userId);

    if (!playerIds.includes(OPENID)) {
      await transaction.rollback();
      return { success: false, error: '您不是该球局参与者' };
    }
    if (match.status !== 'playing') {
      await transaction.rollback();
      return { success: false, error: `球局不在进行中状态(${match.status})，无法提交` };
    }

    if (match.result && match.result.winnerId) {
      await transaction.rollback();
      return { success: false, error: '该球局已结算' };
    }

    const [winnerUserRes, loserUserRes] = await Promise.all([
      transaction.collection('users').where({ userId: winnerId }).get(),
      transaction.collection('users').where({ userId: loserId }).get()
    ]);

    const winnerData = winnerUserRes.data[0] || {};
    const loserData = loserUserRes.data[0] || {};

    const winnerCurrentMonthGames = (winnerData.currentMonthWins || 0) + (winnerData.currentMonthLosses || 0);
    const loserCurrentMonthGames = (loserData.currentMonthWins || 0) + (loserData.currentMonthLosses || 0);

    const { winnerPoints, loserPoints, winnerBeans, loserBeans } = calcPoints(
      winnerCurrentMonthGames, loserCurrentMonthGames
    );

    const venueId = match.venueId || '';

    await transaction.collection('matches').doc(matchId).update({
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

    await transaction.collection('match-results').add({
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

    const newWinnerMonthPoints = (winnerData.currentMonthPoints || 0) + winnerPoints;
    const newWinnerMonthWins = (winnerData.currentMonthWins || 0) + 1;
    const winnerUpdateData = {
      totalMatches: _.inc(1),
      winMatches: _.inc(1),
      totalScore: _.inc(winnerPoints),
      currentMonthPoints: newWinnerMonthPoints,
      currentMonthWins: newWinnerMonthWins,
      mintBeans: _.inc(winnerBeans),
      updatedAt: db.serverDate()
    };
    if (venueId) {
      winnerUpdateData['mintBeansByVenue.' + venueId] = _.inc(winnerBeans);
    }

    await transaction.collection('users').where({ userId: winnerId }).update({
      data: winnerUpdateData
    });

    const newLoserMonthPoints = (loserData.currentMonthPoints || 0) + loserPoints;
    const newLoserMonthLosses = (loserData.currentMonthLosses || 0) + 1;
    const loserUpdateData = {
      totalMatches: _.inc(1),
      winMatches: _.inc(0),
      totalScore: _.inc(loserPoints),
      currentMonthPoints: newLoserMonthPoints,
      currentMonthLosses: newLoserMonthLosses,
      mintBeans: _.inc(loserBeans),
      updatedAt: db.serverDate()
    };
    if (venueId) {
      loserUpdateData['mintBeansByVenue.' + venueId] = _.inc(loserBeans);
    }

    await transaction.collection('users').where({ userId: loserId }).update({
      data: loserUpdateData
    });

    await transaction.commit();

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
    await transaction.rollback();
    console.error('submitResult error:', e);
    return { success: false, error: e.message || '提交结果失败' };
  }
};
