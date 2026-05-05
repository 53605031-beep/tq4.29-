const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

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

/**
 * 获取当前用户信息
 */
async function getUserInfo(openId) {
  const userRes = await db.collection('users').where({ userId: openId }).get();
  
  if (userRes.data.length === 0) {
    return null;
  }
  
  let user = userRes.data[0];
  
  // 检查是否需要月度积分重置
  if (user.needsReset) {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const currentMonthPoints = user.currentMonthPoints || 0;
    const historicalMaxPoints = user.historicalMaxPoints || 0;
    const historicalMaxMonth = user.historicalMaxMonth || '';
    
    let newHistoricalMaxPoints = historicalMaxPoints;
    let newHistoricalMaxMonth = historicalMaxMonth;
    
    if (currentMonthPoints > historicalMaxPoints) {
      newHistoricalMaxPoints = currentMonthPoints;
      newHistoricalMaxMonth = currentMonth;
    }
    
    await db.collection('users').where({ userId: openId }).update({
      data: {
        currentMonthPoints: 0,
        currentMonthWins: 0,
        currentMonthLosses: 0,
        currentMonthMultipliedGames: 0,
        needsReset: false,
        historicalMaxPoints: newHistoricalMaxPoints,
        historicalMaxMonth: newHistoricalMaxMonth,
        lastResetMonth: currentMonth,
        updatedAt: db.serverDate()
      }
    });
    
    user = {
      ...user,
      currentMonthPoints: 0,
      currentMonthWins: 0,
      currentMonthLosses: 0,
      currentMonthMultipliedGames: 0,
      needsReset: false,
      historicalMaxPoints: newHistoricalMaxPoints,
      historicalMaxMonth: newHistoricalMaxMonth,
      lastResetMonth: currentMonth
    };
  }
  
  // 如果昵称字段为空，自动生成随机昵称并更新数据库
  let finalNickName = user.nickName;
  if (!finalNickName || !finalNickName.trim()) {
    finalNickName = '球友' + Math.floor(1000 + Math.random() * 9000);
    await db.collection('users')
      .where({ userId: openId })
      .update({ data: { nickName: finalNickName, updatedAt: db.serverDate() } });
  }
  
  const currentMonthPoints = user.currentMonthPoints || 0;
  const currentLevel = calcLevel(currentMonthPoints);
  
  const venueBeansTotal = user.mintBeansByVenue ? 
    Object.values(user.mintBeansByVenue).reduce((sum, val) => sum + (val || 0), 0) : 0;
  const globalBeans = user.mintBeans || 0;
  
  return {
    userId: user.userId,
    nickName: finalNickName,
    avatarUrl: user.avatarUrl || '',
    gender: user.gender || 0,
    totalMatches: user.totalMatches || 0,
    winMatches: user.winMatches || 0,
    totalScore: user.totalScore || 0,
    beanCount: user.beanCount || user.mintBeans || 0,
    ladderLevel: user.ladderLevel || 0,
    ladderPoints: user.ladderPoints || 0,
    isMerchant: user.isMerchant || false,
    merchantVenueId: user.merchantVenueId || '',
    createdAt: user.createdAt,
    currentLevel: currentLevel,
    currentMonthPoints: currentMonthPoints,
    historicalMaxPoints: user.historicalMaxPoints || 0,
    historicalMaxMonth: user.historicalMaxMonth || '',
    mintBeans: globalBeans,
    mintBeansByVenue: user.mintBeansByVenue || {},
    totalMintBeans: globalBeans + venueBeansTotal,
    maxLevel: MAX_LEVEL,
    maxPoints: MAX_POINTS,
    lastCheckInDate: user.lastCheckInDate || '',
    lastSelectedVenueId: user.lastSelectedVenueId || '',
    lastSelectedVenueName: user.lastSelectedVenueName || ''
  };
}

/**
 * 更新用户信息
 */
async function updateUserInfo(openId, updateData) {
  const data = { updatedAt: db.serverDate() };
  
  if (updateData.nickName !== undefined) data.nickName = updateData.nickName;
  if (updateData.avatarUrl !== undefined) data.avatarUrl = updateData.avatarUrl;
  if (updateData.gender !== undefined) data.gender = updateData.gender;
  
  await db.collection('users')
    .where({ userId: openId })
    .update({ data });
    
  return { success: true };
}

/**
 * 持久化用户「上次明确选择的门店」（与客户端 currentVenueId 对齐，供 lotteryMyWins 等兜底）
 */
async function setLastSelectedVenue(openId, venueId, venueName) {
  const id = venueId != null ? String(venueId).trim() : '';
  if (!id) {
    return { success: false, error: 'venueId 不能为空', code: 'BAD_REQUEST' };
  }
  const name = venueName != null ? String(venueName).trim() : '';
  const data = {
    lastSelectedVenueId: id,
    lastSelectedVenueName: name,
    lastSelectedVenueAt: db.serverDate(),
    updatedAt: db.serverDate()
  };
  const userRes = await db.collection('users').where({ userId: openId }).limit(1).get();
  if (!userRes.data.length) {
    return { success: false, error: '用户不存在', code: 'NO_USER' };
  }
  await db.collection('users').where({ userId: openId }).update({ data });
  return { success: true, data: { lastSelectedVenueId: id } };
}

/**
 * 获取指定用户信息（查看他人）
 */
async function getOtherUserInfo(openId) {
  const userRes = await db.collection('users').where({ userId: openId }).get();
  
  if (userRes.data.length === 0) {
    return null;
  }
  
  const user = userRes.data[0];
  return {
    userId: user.userId,
    nickName: user.nickName || '神秘玩家',
    avatarUrl: user.avatarUrl || '',
    totalMatches: user.totalMatches || 0,
    winMatches: user.winMatches || 0,
    totalScore: user.totalScore || 0,
    ladderLevel: user.ladderLevel || 0
  };
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action, userId, updateData } = event;

  try {
    switch (action) {
      case 'get':
        // 获取当前用户信息
        const myInfo = await getUserInfo(OPENID);
        if (!myInfo) {
          return { success: false, error: '用户不存在' };
        }
        return { success: true, data: myInfo };
        
      case 'update':
        // 更新当前用户信息
        await updateUserInfo(OPENID, updateData || {});
        const updatedInfo = await getUserInfo(OPENID);
        return { success: true, data: updatedInfo };

      case 'setLastSelectedVenue': {
        const vid = event && event.venueId != null ? String(event.venueId).trim() : '';
        const vname = event && event.venueName != null ? String(event.venueName) : '';
        return await setLastSelectedVenue(OPENID, vid, vname);
      }
        
      case 'getOther':
        // 获取他人信息
        if (!userId) {
          return { success: false, error: '缺少用户ID' };
        }
        const otherInfo = await getOtherUserInfo(userId);
        if (!otherInfo) {
          return { success: false, error: '用户不存在' };
        }
        return { success: true, data: otherInfo };
        
      default:
        return { success: false, error: '未知操作' };
    }
  } catch (e) {
    console.error('userInfo error:', e);
    return { success: false, error: e.message || '服务器错误' };
  }
};
