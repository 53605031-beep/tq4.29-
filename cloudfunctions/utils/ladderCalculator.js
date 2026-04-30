/**
 * ELO 段位评分计算工具
 * 基于标准 ELO 算法，用于计算对战后的段位分变化
 */

// ===== 常量定义 =====

const INITIAL_LADDER_SCORE = 1200;
const MIN_LADDER_SCORE = 800;
const PLACEMENT_GAMES_COUNT = 10;

// K 值配置
const K_FACTOR = {
  PLACEMENT: 60,       // 定级赛（前 10 场）
  POST_PROMOTION: 40,  // 新段位前 5 场
  NORMAL: 25,          // 普通对局
  HIGH_TIER: 15        // 钻石及以上段位
};

// 段位定义
const RANKS = [
  { big: 'bronze',   name: '青铜', small: 4, minScore: 800,  maxScore: 899  },
  { big: 'bronze',   name: '青铜', small: 3, minScore: 900,  maxScore: 999  },
  { big: 'bronze',   name: '青铜', small: 2, minScore: 1000, maxScore: 1099 },
  { big: 'bronze',   name: '青铜', small: 1, minScore: 1100, maxScore: 1199 },
  { big: 'silver',   name: '白银', small: 4, minScore: 1200, maxScore: 1299 },
  { big: 'silver',   name: '白银', small: 3, minScore: 1300, maxScore: 1399 },
  { big: 'silver',   name: '白银', small: 2, minScore: 1400, maxScore: 1499 },
  { big: 'silver',   name: '白银', small: 1, minScore: 1500, maxScore: 1599 },
  { big: 'gold',     name: '黄金', small: 4, minScore: 1600, maxScore: 1699 },
  { big: 'gold',     name: '黄金', small: 3, minScore: 1700, maxScore: 1799 },
  { big: 'gold',     name: '黄金', small: 2, minScore: 1800, maxScore: 1899 },
  { big: 'gold',     name: '黄金', small: 1, minScore: 1900, maxScore: 1999 },
  { big: 'platinum', name: '铂金', small: 4, minScore: 2000, maxScore: 2099 },
  { big: 'platinum', name: '铂金', small: 3, minScore: 2100, maxScore: 2199 },
  { big: 'platinum', name: '铂金', small: 2, minScore: 2200, maxScore: 2299 },
  { big: 'platinum', name: '铂金', small: 1, minScore: 2300, maxScore: 2399 },
  { big: 'diamond',  name: '钻石', small: 4, minScore: 2400, maxScore: 2499 },
  { big: 'diamond',  name: '钻石', small: 3, minScore: 2500, maxScore: 2599 },
  { big: 'diamond',  name: '钻石', small: 2, minScore: 2600, maxScore: 2699 },
  { big: 'diamond',  name: '钻石', small: 1, minScore: 2700, maxScore: 2799 },
  { big: 'master',   name: '大师', small: 4, minScore: 2800, maxScore: 2999 },
  { big: 'master',   name: '大师', small: 3, minScore: 3000, maxScore: 3199 },
  { big: 'master',   name: '大师', small: 2, minScore: 3200, maxScore: 3399 },
  { big: 'master',   name: '大师', small: 1, minScore: 3400, maxScore: Infinity }
];

const SMALL_RANK_NAMES = { 4: 'IV', 3: 'III', 2: 'II', 1: 'I' };

const RANK_CONFIG = {
  bronze:   { color: '#cd7f32', bgGradient: ['#f5e6d3', '#d4a574'], icon: 'medal-bronze' },
  silver:   { color: '#c0c0c0', bgGradient: ['#f0f0f0', '#c0c0c0'], icon: 'medal-silver' },
  gold:     { color: '#ffd700', bgGradient: ['#fff9e6', '#ffd700'], icon: 'medal-gold' },
  platinum: { color: '#667eea', bgGradient: ['#e8ecff', '#667eea'], icon: 'medal-platinum' },
  diamond:  { color: '#a855f7', bgGradient: ['#f3e8ff', '#a855f7'], icon: 'medal-diamond' },
  master:   { color: '#ffaa00', bgGradient: ['#fff3e0', '#ffaa00'], icon: 'medal-master' }
};

/**
 * 根据段位分获取段位信息
 */
function getRankInfo(score) {
  if (score < MIN_LADDER_SCORE) score = MIN_LADDER_SCORE;
  
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (score >= RANKS[i].minScore) {
      const rank = RANKS[i];
      const smallName = SMALL_RANK_NAMES[rank.small];
      return {
        score,
        bigRank: rank.big,
        smallRank: rank.small,
        rankName: `${rank.name} ${smallName}`,
        rankDisplayName: `${rank.name}`,
        smallRankName: smallName,
        minScore: rank.minScore,
        maxScore: rank.maxScore,
        config: RANK_CONFIG[rank.big]
      };
    }
  }
  
  // Fallback to lowest rank
  const lowest = RANKS[0];
  return {
    score,
    bigRank: lowest.big,
    smallRank: lowest.small,
    rankName: `${lowest.name} ${SMALL_RANK_NAMES[lowest.small]}`,
    rankDisplayName: `${lowest.name}`,
    smallRankName: SMALL_RANK_NAMES[lowest.small],
    minScore: lowest.minScore,
    maxScore: lowest.maxScore,
    config: RANK_CONFIG[lowest.big]
  };
}

/**
 * 计算 K 值
 */
function calcKFactor(playerScore, isPlacement, isNewPromotion) {
  if (isPlacement) return K_FACTOR.PLACEMENT;
  if (isNewPromotion) return K_FACTOR.POST_PROMOTION;
  
  const rankInfo = getRankInfo(playerScore);
  if (rankInfo.bigRank === 'diamond' || rankInfo.bigRank === 'master') {
    return K_FACTOR.HIGH_TIER;
  }
  
  return K_FACTOR.NORMAL;
}

/**
 * 计算预期胜率（ELO 核心公式）
 */
function calcExpectedScore(myScore, opponentScore) {
  return 1 / (1 + Math.pow(10, (opponentScore - myScore) / 400));
}

/**
 * 计算段位分变化
 * @param {number} myScore - 我当前段位分
 * @param {number} opponentScore - 对手段位分
 * @param {boolean} isWinner - 我是否获胜
 * @param {object} myUserInfo - 我的用户数据（用于判断定级赛、晋升状态等）
 * @returns {object} { scoreChange, newScore, expectedWinRate, kFactor }
 */
function calcLadderScoreChange(myScore, opponentScore, isWinner, myUserInfo) {
  const isPlacement = !myUserInfo.isPlacementComplete || (myUserInfo.ladderPlacementGames || 0) > 0;
  const isNewPromotion = (myUserInfo.postPromotionGames || 0) > 0;
  
  const kFactor = calcKFactor(myScore, isPlacement, isNewPromotion);
  const expectedWinRate = calcExpectedScore(myScore, opponentScore);
  
  const actualScore = isWinner ? 1 : 0;
  let scoreChange = Math.round(kFactor * (actualScore - expectedWinRate));
  
  const newScore = Math.max(MIN_LADDER_SCORE, myScore + scoreChange);
  
  return {
    scoreChange,
    newScore,
    expectedWinRate: Math.round(expectedWinRate * 100) / 100,
    kFactor
  };
}

/**
 * 计算段位保护状态
 */
function calcProtectionStatus(oldScore, newScore, isWinner, oldRankInfo) {
  const oldBigRank = oldRankInfo.bigRank;
  const newRankInfo = getRankInfo(newScore);
  const newBigRank = newRankInfo.bigRank;
  
  const bigRanks = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master'];
  const oldBigIndex = bigRanks.indexOf(oldBigRank);
  const newBigIndex = bigRanks.indexOf(newBigRank);
  
  const result = {
    isBigRankUp: false,
    isBigRankDown: false,
    isSmallRankUp: false,
    isSmallRankDown: false,
    protectionGamesLeft: 0,
    isProtected: false,
    oldRankName: oldRankInfo.rankName,
    newRankName: newRankInfo.rankName
  };
  
  // 大段位提升
  if (newBigIndex > oldBigIndex) {
    result.isBigRankUp = true;
    result.protectionGamesLeft = 5; // 晋升后 5 场 K 值调整
    result.isProtected = true;
  }
  // 大段位下降
  else if (newBigIndex < oldBigIndex) {
    result.isBigRankDown = true;
    result.isProtected = false;
  }
  // 同大段位内小段位变化
  else {
    if (newRankInfo.smallRank > oldRankInfo.smallRank) {
      result.isSmallRankUp = true;
    } else if (newRankInfo.smallRank < oldRankInfo.smallRank) {
      result.isSmallRankDown = true;
      // 小段位下降不触发保护
    }
  }
  
  // 检查是否进入大段位最低小段位的保护状态
  if (newBigIndex > 0 && newRankInfo.smallRank === 4) {
    // 处于大段位的最低小段位（IV），检查是否需要保护
    result.isProtected = true;
    result.protectionGamesLeft = Math.max(result.protectionGamesLeft, 3);
  }
  
  return result;
}

/**
 * 生成完整的段位结算结果
 */
function generateLadderResult(winnerInfo, loserInfo, winnerScore, loserScore) {
  const {
    scoreChange: winnerChange,
    newScore: winnerNewScore,
    expectedWinRate: winnerExpected,
    kFactor: winnerKFactor
  } = calcLadderScoreChange(winnerScore, loserScore, true, winnerInfo);
  
  const {
    scoreChange: loserChange,
    newScore: loserNewScore,
    expectedWinRate: loserExpected,
    kFactor: loserKFactor
  } = calcLadderScoreChange(loserScore, winnerScore, false, loserInfo);
  
  const winnerOldRank = getRankInfo(winnerScore);
  const loserOldRank = getRankInfo(loserScore);
  
  const winnerProtection = calcProtectionStatus(winnerScore, winnerNewScore, true, winnerOldRank);
  const loserProtection = calcProtectionStatus(loserScore, loserNewScore, false, loserOldRank);
  
  return {
    winner: {
      scoreBefore: winnerScore,
      scoreAfter: winnerNewScore,
      scoreChange: winnerChange,
      oldRank: winnerOldRank.rankName,
      newRank: winnerProtection.newRankName,
      rankUp: winnerProtection.isBigRankUp || winnerProtection.isSmallRankUp,
      bigRankUp: winnerProtection.isBigRankUp,
      smallRankUp: winnerProtection.isSmallRankUp,
      kFactor: winnerKFactor,
      expectedWinRate: winnerExpected,
      protectionGamesLeft: winnerProtection.protectionGamesLeft,
      isProtected: winnerProtection.isProtected
    },
    loser: {
      scoreBefore: loserScore,
      scoreAfter: loserNewScore,
      scoreChange: loserChange,
      oldRank: loserOldRank.rankName,
      newRank: loserProtection.newRankName,
      rankDown: loserProtection.isBigRankDown || loserProtection.isSmallRankDown,
      bigRankDown: loserProtection.isBigRankDown,
      smallRankDown: loserProtection.isSmallRankDown,
      kFactor: loserKFactor,
      expectedWinRate: loserExpected,
      protectionGamesLeft: loserProtection.protectionGamesLeft,
      isProtected: loserProtection.isProtected
    }
  };
}

/**
 * 防刷分检查
 */
function checkAntiCheat(matchesToday, matchesThisHour, sameOpponentToday) {
  const limits = {
    perHour: 1,
    perDay: 5,
    sameOpponentPerDay: 2
  };
  
  if (matchesThisHour >= limits.perHour) {
    return { isBlocked: true, reason: '单小时最多 1 场比赛' };
  }
  
  if (matchesToday >= limits.perDay) {
    return { isBlocked: true, reason: '单日最多 5 场比赛' };
  }
  
  if (sameOpponentToday >= limits.sameOpponentPerDay) {
    return { isBlocked: true, reason: '同一对手单日最多 2 场' };
  }
  
  return { isBlocked: false };
}

/**
 * 计算近期表现系数
 */
function calcPerformanceCoefficient(recentMatches) {
  if (!recentMatches || recentMatches.length === 0) return 1.0;
  
  const recent10 = recentMatches.slice(-10);
  const winCount = recent10.filter(m => m.result === 'win').length;
  const winRate = winCount / recent10.length;
  
  if (winRate >= 0.8) return 1.05;
  if (winRate >= 0.6) return 1.0;
  if (winRate <= 0.2) return 0.90;
  if (winRate <= 0.4) return 0.95;
  
  return 1.0;
}

/**
 * 获取用于展示的段位信息（含表现系数调整）
 */
function getDisplayRankInfo(score, recentMatches) {
  const baseInfo = getRankInfo(score);
  const coefficient = calcPerformanceCoefficient(recentMatches);
  const displayScore = Math.round(score * coefficient);
  const displayInfo = getRankInfo(displayScore);
  
  return {
    ...baseInfo,
    displayScore,
    displayRankName: displayInfo.rankName,
    displayBigRank: displayInfo.bigRank,
    performanceCoefficient: coefficient
  };
}

module.exports = {
  INITIAL_LADDER_SCORE,
  MIN_LADDER_SCORE,
  PLACEMENT_GAMES_COUNT,
  K_FACTOR,
  RANKS,
  RANK_CONFIG,
  SMALL_RANK_NAMES,
  getRankInfo,
  calcKFactor,
  calcExpectedScore,
  calcLadderScoreChange,
  calcProtectionStatus,
  generateLadderResult,
  checkAntiCheat,
  calcPerformanceCoefficient,
  getDisplayRankInfo
};
