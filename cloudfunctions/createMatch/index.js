const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const { cancelStaleRecruitingForOpenId } = require('./matchExpiry');

const ACTIVE_MATCH_STATUSES = ['recruiting', 'playing', 'waiting'];

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { venueId, venueName, venueAddress, venueLocation, sportType, gameFormat, matchTime, payType, notes } = event;

  try {
    let resolvedFormat = 5;
    if (gameFormat !== undefined && gameFormat !== null && gameFormat !== '') {
      const n = parseInt(String(gameFormat), 10);
      if (Number.isNaN(n) || n < 2 || n > 7) {
        return { success: false, error: '局数须在 2～7 之间' };
      }
      resolvedFormat = n;
    }

    await cancelStaleRecruitingForOpenId(db, OPENID);

    const hostedRes = await db.collection('matches').where({
      hostId: OPENID,
      status: _.in(ACTIVE_MATCH_STATUSES)
    }).limit(1).get();
    if (hostedRes.data.length > 0) {
      return { success: false, error: '您已有发布的球局，请先结束或取消后再发布' };
    }

    // 验证场地是否存在且状态正常
    if (venueId) {
      const venueRes = await db.collection('venues').doc(venueId).get();
      if (!venueRes.data) {
        return { success: false, error: '选择的球房已不存在，请重新选择' };
      }
      if (venueRes.data.status !== 'active') {
        const statusMap = { inactive: '已下架', closed: '已关闭' };
        const statusText = statusMap[venueRes.data.status] || '状态异常';
        return { success: false, error: `该球房${statusText}，请选择其他球房` };
      }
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
        name: (userInfo && userInfo.nickName) || '神秘玩家',
        avatar: (userInfo && userInfo.avatarUrl) || ''
      },
      venueId: venueId || '',
      venueName: venueName || '未知球房',
      venueAddress: venueAddress || '',
      venueLocation: venueLocation || null,
      sportType: sportType || '台球',
      gameFormat: resolvedFormat,
      matchTime: matchTime || new Date().toISOString(),
      payType: payType || 'aa',
      notes: notes || '',
      status: 'recruiting',
      maxPlayers: 2,
      players: [
        {
          userId: OPENID,
          nickName: (userInfo && userInfo.nickName) || '神秘玩家',
          avatarUrl: (userInfo && userInfo.avatarUrl) || '',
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
