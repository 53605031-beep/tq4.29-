const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }

  try {
    // 获取球局信息
    const matchRes = await db.collection('matches').doc(matchId).get();
    
    if (!matchRes.data) {
      return { success: false, error: '球局不存在' };
    }

    const match = matchRes.data;

    // 检查球局状态
    if (match.status !== 'recruiting') {
      return { success: false, error: '该球局已不在招募中' };
    }

    // 检查是否已满员
    const players = match.players || [];
    if (players.length >= (match.maxPlayers || 2)) {
      return { success: false, error: '该球局已满员' };
    }

    // 检查是否已加入
    if (players.some(p => p.userId === OPENID)) {
      return { success: false, error: '您已加入该球局' };
    }

    // 获取当前用户信息
    let userInfo = null;
    try {
      const uRes = await db.collection('users').where({ userId: OPENID }).get();
      if (uRes.data.length > 0) {
        userInfo = uRes.data[0];
      }
    } catch (e) {}

    // 添加玩家
    const newPlayer = {
      userId: OPENID,
      nickName: userInfo?.nickName || '神秘玩家',
      avatarUrl: userInfo?.avatarUrl || '',
      joinedAt: db.serverDate(),
      confirmed: false
    };

    await db.collection('matches').doc(matchId).update({
      data: {
        players: db.command.push([newPlayer]),
        updatedAt: db.serverDate()
      }
    });

    // 如果满员，更新状态为 waiting
    const updatedMatch = await db.collection('matches').doc(matchId).get();
    if (updatedMatch.data.players.length >= (updatedMatch.data.maxPlayers || 2)) {
      await db.collection('matches').doc(matchId).update({
        data: {
          status: 'waiting',
          updatedAt: db.serverDate()
        }
      });
    }

    return {
      success: true,
      data: {
        matchId,
        status: players.length + 1 >= (match.maxPlayers || 2) ? 'waiting' : 'recruiting',
        playersCount: players.length + 1
      }
    };
  } catch (e) {
    console.error('joinMatch error:', e);
    return { success: false, error: e.message || '加入球局失败' };
  }
};
