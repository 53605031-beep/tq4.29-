const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { nickName, avatarUrl, gender } = event;

  console.log('userLogin 收到参数:', { OPENID, nickName, avatarUrl, gender });

  try {
    // 查询用户是否已存在
    const userRes = await db.collection('users').where({ userId: OPENID }).get();

    if (userRes.data.length === 0) {
      // 新用户：创建记录
      const finalNickName = nickName && nickName.trim() ? nickName : '球友' + Math.floor(1000 + Math.random() * 9000);
      
      await db.collection('users').add({
        data: {
          userId: OPENID,
          nickName: finalNickName,
          avatarUrl: avatarUrl || '',
          gender: gender || 0,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate(),
          totalMatches: 0,
          winMatches: 0,
          totalScore: 0,
          ladderLevel: 0,
          ladderPoints: 0,
          myMatches: [],
          friends: [],
          todayLaunches: 0,
          totalLaunches: 0,
          lastLaunchAt: null
        }
      });

      return {
        success: true,
        data: {
          isNew: true,
          userId: OPENID,
          nickName: finalNickName,
          avatarUrl: avatarUrl || '',
          totalMatches: 0,
          winMatches: 0,
          totalScore: 0,
          ladderLevel: 0,
          ladderPoints: 0
        }
      };
    } else {
      // 老用户
      const user = userRes.data[0];
      // 如果昵称是默认值，重新生成
      let finalNickName = user.nickName;
      if (!finalNickName || finalNickName === '新用户' || finalNickName === '用户') {
        finalNickName = nickName && nickName.trim() ? nickName : '球友' + Math.floor(1000 + Math.random() * 9000);
        await db.collection('users').where({ userId: OPENID }).update({
          data: { nickName: finalNickName, updatedAt: db.serverDate() }
        });
      }

      return {
        success: true,
        data: {
          isNew: false,
          userId: OPENID,
          nickName: finalNickName,
          avatarUrl: user.avatarUrl || avatarUrl || '',
          totalMatches: user.totalMatches || 0,
          winMatches: user.winMatches || 0,
          totalScore: user.totalScore || 0,
          ladderLevel: user.ladderLevel || 0,
          ladderPoints: user.ladderPoints || 0
        }
      };
    }
  } catch (e) {
    console.error('userLogin error:', e);
    return { success: false, error: e.message };
  }
};
