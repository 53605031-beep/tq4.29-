const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { nickName, avatarUrl, gender } = event;

  // 查询用户是否已存在
  const userRes = await db.collection('users').where({ userId: OPENID }).get();

  if (userRes.data.length === 0) {
    // 新用户：创建记录
    await db.collection('users').add({
      data: {
        userId: OPENID,
        nickName: nickName || '新用户',
        avatarUrl: avatarUrl || '',
        gender: gender || 0,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate(),
        // 统计字段
        totalMatches: 0,
        winMatches: 0,
        totalScore: 0,
        ladderLevel: 0,
        ladderPoints: 0,
        // 约局相关
        myMatches: [],
        friends: []
      }
    });

    return {
      success: true,
      data: {
        isNew: true,
        userId: OPENID,
        nickName: nickName || '新用户',
        avatarUrl: avatarUrl || '',
        totalMatches: 0,
        winMatches: 0,
        totalScore: 0,
        ladderLevel: 0,
        ladderPoints: 0
      }
    };
  } else {
    // 老用户：更新信息
    const updateData = { updatedAt: db.serverDate() };
    if (nickName) updateData.nickName = nickName;
    if (avatarUrl) updateData.avatarUrl = avatarUrl;
    if (gender !== undefined) updateData.gender = gender;

    await db.collection('users')
      .where({ userId: OPENID })
      .update({ data: updateData });

    const user = userRes.data[0];
    return {
      success: true,
      data: {
        isNew: false,
        userId: OPENID,
        nickName: user.nickName || nickName || '用户',
        avatarUrl: user.avatarUrl || avatarUrl || '',
        totalMatches: user.totalMatches || 0,
        winMatches: user.winMatches || 0,
        totalScore: user.totalScore || 0,
        ladderLevel: user.ladderLevel || 0,
        ladderPoints: user.ladderPoints || 0
      }
    };
  }
};
