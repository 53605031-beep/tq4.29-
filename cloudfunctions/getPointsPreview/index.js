const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const WIN_POINTS = 3;
const LOSE_POINTS = 1;
const MULTIPLIER = 2;
const MULTIPLIER_GAMES = 5;

exports.main = async (event, context) => {
  try {
    const { winnerId, loserId } = event;
    if (!winnerId || !loserId) {
      return { success: false, error: '缺少用户ID' };
    }

    const [winnerRes, loserRes] = await Promise.all([
      db.collection('users').where({ userId: winnerId }).field({
        currentMonthWins: true,
        currentMonthLosses: true,
        currentMonthMultipliedGames: true
      }).get(),
      db.collection('users').where({ userId: loserId }).field({
        currentMonthWins: true,
        currentMonthLosses: true,
        currentMonthMultipliedGames: true
      }).get()
    ]);

    const winner = winnerRes.data[0] || {};
    const loser = loserRes.data[0] || {};

    const winnerGames = (winner.currentMonthWins || 0) + (winner.currentMonthLosses || 0);
    const loserGames = (loser.currentMonthWins || 0) + (loser.currentMonthLosses || 0);

    const winnerMultiplier = winnerGames < MULTIPLIER_GAMES ? MULTIPLIER : 1;
    const loserMultiplier = loserGames < MULTIPLIER_GAMES ? MULTIPLIER : 1;

    const winnerPoints = WIN_POINTS * winnerMultiplier;
    const loserPoints = LOSE_POINTS * loserMultiplier;

    return {
      success: true,
      data: {
        winnerPoints,
        loserPoints,
        winnerMultiplier,
        loserMultiplier,
        winnerGames,
        loserGames
      }
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
};
