const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/**
 * 获取当前用户信息
 */
async function getUserInfo(openId) {
  const userRes = await db.collection('users').where({ userId: openId }).get();
  
  if (userRes.data.length === 0) {
    return null;
  }
  
  const user = userRes.data[0];
  
  // 如果昵称字段为空，自动生成随机昵称并更新数据库
  let finalNickName = user.nickName;
  if (!finalNickName || !finalNickName.trim()) {
    finalNickName = '球友' + Math.floor(1000 + Math.random() * 9000);
    await db.collection('users')
      .where({ userId: openId })
      .update({ data: { nickName: finalNickName, updatedAt: db.serverDate() } });
  }
  
  return {
    userId: user.userId,
    nickName: finalNickName,
    avatarUrl: user.avatarUrl || '',
    gender: user.gender || 0,
    totalMatches: user.totalMatches || 0,
    winMatches: user.winMatches || 0,
    totalScore: user.totalScore || 0,
    beanCount: user.beanCount || 0,
    ladderLevel: user.ladderLevel || 0,
    ladderPoints: user.ladderPoints || 0,
    isMerchant: user.isMerchant || false,
    createdAt: user.createdAt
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
