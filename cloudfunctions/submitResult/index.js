const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

/**
 * 提交比赛结果并更新积分
 *
 * 积分规则（参考前端）：
 * - 胜者积分 = 基础分 + 对手积分差补偿
 * - 输家积分 = 基础分 - 分差惩罚（最低 100）
 * - 天梯积分随胜率持续累积
 */

// 基础积分常量
const BASE_WIN_POINTS = 400;
const BASE_LOSE_POINTS = 100;
const POINTS_PER_SCORE_GAP = 5; // 每差1分补偿/惩罚的积分

// 天梯升级所需积分阈值
const LADDER_UPGRADE_THRESHOLD = 200;
const LADDER_DOWNGRADE_THRESHOLD = -50;

/**
 * 计算一场比赛的积分变动
 */
function calcPoints(winnerScore, loserScore) {
  const gap = winnerScore - loserScore;
  const gapCompensation = gap * POINTS_PER_SCORE_GAP;
  const winnerPoints = BASE_WIN_POINTS + gapCompensation;
  const loserPoints = Math.max(BASE_LOSE_POINTS, BASE_LOSE_POINTS - gap * POINTS_PER_SCORE_GAP);
  return { winnerPoints, loserPoints };
}

/**
 * 计算天梯积分变动
 */
function calcLadderPointsChange(winnerScore, loserScore, currentLadderPoints) {
  const gap = winnerScore - loserScore;
  // 大比分胜利额外奖励天梯积分
  if (gap >= 3) {
    return LADDER_UPGRADE_THRESHOLD;
  } else if (gap >= 1) {
    return Math.floor(gap * 10);
  }
  return 0;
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

    // 计算积分
    const { winnerPoints, loserPoints } = calcPoints(winnerScore, loserScore);
    const ladderChange = calcLadderPointsChange(winnerScore, loserScore, 0);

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
        createdAt: db.serverDate()
      }
    });

    // 更新胜者用户统计
    await db.collection('users').where({ userId: winnerId }).update({
      data: {
        totalMatches: _.inc(1),
        winMatches: _.inc(1),
        totalScore: _.inc(winnerPoints),
        ladderPoints: _.inc(ladderChange),
        updatedAt: db.serverDate()
      }
    });

    // 更新败者用户统计
    await db.collection('users').where({ userId: loserId }).update({
      data: {
        totalMatches: _.inc(1),
        winMatches: _.inc(0),
        totalScore: _.inc(loserPoints),
        updatedAt: db.serverDate()
      }
    });

    // 查询双方最新积分返回给前端
    const [winnerRes, loserRes] = await Promise.all([
      db.collection('users').where({ userId: winnerId }).get(),
      db.collection('users').where({ userId: loserId }).get()
    ]);

    const winnerInfo = winnerRes.data[0] || {};
    const loserInfo = loserRes.data[0] || {};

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
          winnerTotalScore: winnerInfo.totalScore || 0,
          loserTotalScore: loserInfo.totalScore || 0,
          ladderPointsChange: ladderChange
        }
      }
    };

  } catch (e) {
    console.error('submitResult error:', e);
    return { success: false, error: e.message || '提交结果失败' };
  }
};
