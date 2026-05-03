const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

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
    const players = match.players || [];

    // 验证用户是否在球局参与者中
    const playerIndex = players.findIndex(p => p.userId === OPENID);
    if (playerIndex === -1) {
      return { success: false, error: '您不在该球局中' };
    }

    // 检查是否已确认过
    if (players[playerIndex].confirmed) {
      return { success: false, error: '您已确认过到场' };
    }

    // 检查球局状态：只有在 waiting 或 playing 才能确认到场
    if (!['waiting', 'playing'].includes(match.status)) {
      return { success: false, error: '当前状态不允许确认到场' };
    }

    // 更新确认状态
    const updatedPlayers = players.map(p => {
      if (p.userId === OPENID) {
        return { ...p, confirmed: true, confirmedAt: db.serverDate() };
      }
      return p;
    });

    await db.collection('matches').doc(matchId).update({
      data: {
        players: updatedPlayers,
        updatedAt: db.serverDate()
      }
    });

    // 检查是否双方都已确认，如果都确认了则自动将状态改为 playing
    const allConfirmed = updatedPlayers.every(p => p.confirmed);
    if (allConfirmed && match.status === 'waiting') {
      await db.collection('matches').doc(matchId).update({
        data: {
          status: 'playing',
          startTime: db.serverDate(),
          updatedAt: db.serverDate()
        }
      });
      if (match.venueId) {
        try {
          await db.collection('venues').doc(match.venueId).update({
            data: {
              'stats.matchesPlayed': _.inc(1),
              updatedAt: db.serverDate()
            }
          });
        } catch (e) {
          console.error('confirmArrival venue matchesPlayed', match.venueId, e && e.message);
        }
      }
      return {
        success: true,
        data: {
          matchId,
          confirmed: true,
          allConfirmed: true,
          statusChanged: true,
          newStatus: 'playing'
        }
      };
    }

    return {
      success: true,
      data: {
        matchId,
        confirmed: true,
        allConfirmed: false,
        statusChanged: false
      }
    };

  } catch (e) {
    console.error('confirmArrival error:', e);
    return { success: false, error: e.message || '确认到场失败' };
  }
};
