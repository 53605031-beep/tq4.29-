const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { venueId, venueName, venueAddress, venueLocation, sportType, gameFormat, matchTime, payType, notes } = event;

  try {
    // 检查用户是否已有参与中的球局（只能同时参与一个）
    const existingMatchRes = await db.collection('matches').where({
      players: db.command.elemMatch({
        userId: OPENID
      }),
      status: db.command.in(['recruiting', 'playing', 'waiting'])
    }).limit(1).get();
    if (existingMatchRes.data.length > 0) {
      return { success: false, error: '您已有参与中的球局，请先结束当前球局' };
    }

    // 获取当前用户信息
    let userInfo = null;
    try {
      const uRes = await db.collection('users').where({ userId: OPENID }).get();
      if (uRes.data && uRes.data.length > 0) {
        userInfo = uRes.data[0];
      }
    } catch (e) {
      console.warn('获取用户信息失败，继续使用默认信息:', e.message);
    }

    // 创建球局
    const matchData = {
      hostId: OPENID,
      hostInfo: {
        name: userInfo?.nickName || '神秘玩家',
        avatar: userInfo?.avatarUrl || ''
      },
      venueId: venueId || '',
      venueName: venueName || '未知球房',
      venueAddress: venueAddress || '',
      venueLocation: venueLocation || null,
      sportType: sportType || '台球',
      gameFormat: gameFormat || 5,
      matchTime: matchTime || new Date().toISOString(),
      payType: payType || 'aa',
      notes: notes || '',
      status: 'recruiting',
      maxPlayers: 2,
      players: [
        {
          userId: OPENID,
          nickName: userInfo?.nickName || '神秘玩家',
          avatarUrl: userInfo?.avatarUrl || '',
          joinedAt: db.serverDate(),
          confirmed: true
        }
      ],
      createdAt: db.serverDate(),
      updatedAt: db.serverDate()
    };

    const result = await db.collection('matches').add({ data: matchData });

    return {
      success: true,
      data: {
        matchId: result._id,
        status: 'recruiting'
      }
    };
  } catch (e) {
    console.error('createMatch error:', e);
    return { success: false, error: e.message || '创建球局失败' };
  }
};
