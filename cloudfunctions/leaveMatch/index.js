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

    // 检查是否已结束
    if (match.status === 'completed' || match.status === 'cancelled') {
      return { success: false, error: '该球局已结束' };
    }

    // 检查是否是创建者
    if (match.hostId === OPENID) {
      return { success: false, error: '创建者不能退出，请取消球局' };
    }

    // 检查是否已加入
    const players = match.players || [];
    if (!players.some(p => p.userId === OPENID)) {
      return { success: false, error: '您未加入该球局' };
    }

    // 移除玩家
    const remainingPlayers = (match.players || []).filter(p => p.userId !== OPENID);
    const maxPlayers = match.maxPlayers || 2;

    await db.collection('matches').doc(matchId).update({
      data: {
        players: db.command.pull({ userId: OPENID }),
        updatedAt: db.serverDate()
      }
    });

    // 如果剩余人数不足满员，回退为招募中状态
    if (remainingPlayers.length < maxPlayers) {
      await db.collection('matches').doc(matchId).update({
        data: {
          status: 'recruiting',
          updatedAt: db.serverDate()
        }
      });
    }

    return { success: true };
  } catch (e) {
    console.error('leaveMatch error:', e);
    return { success: false, error: e.message || '退出球局失败' };
  }
};
