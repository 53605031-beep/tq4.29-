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
    const players = match.players || [];

    // 获取所有玩家详情
    const playersDetail = await Promise.all(players.map(async (p) => {
      try {
        const userRes = await db.collection('users').where({ userId: p.userId }).get();
        if (userRes.data.length > 0) {
          return {
            id: p.userId,
            name: userRes.data[0].nickName || '神秘玩家',
            avatar: userRes.data[0].avatarUrl || '',
            isHost: p.userId === match.hostId,
            confirmed: p.confirmed || false
          };
        }
      } catch (e) {}
      return {
        id: p.userId,
        name: p.nickName || '神秘玩家',
        avatar: p.avatarUrl || '',
        isHost: p.userId === match.hostId,
        confirmed: p.confirmed || false
      };
    }));

    // 获取场馆信息
    let venueInfo = { name: match.venueName, address: match.venueAddress };
    if (match.venueId) {
      try {
        const venueRes = await db.collection('venues').doc(match.venueId).get();
        if (venueRes.data) {
          venueInfo = {
            name: venueRes.data.name || match.venueName,
            address: venueRes.data.address || match.venueAddress,
            location: venueRes.data.location,
            mapImage: venueRes.data.mapImage || '/images/map-placeholder.svg'
          };
        }
      } catch (e) {}
    }

    // 格式化时间
    const matchDate = new Date(match.matchTime);
    const startTime = `${matchDate.getHours().toString().padStart(2, '0')}:${matchDate.getMinutes().toString().padStart(2, '0')} 开始`;

    // 计算支付方式描述
    const payModeMap = {
      'aa': 'AA制',
      'loser_pays': '负方付费',
      'host': '我请客'
    };
    const payModeText = payModeMap[match.payType] || 'AA制';

    // 计算比赛类型文字
    const formatText = `抢${match.gameFormat || 5}局`;

    return {
      success: true,
      data: {
        id: match._id,
        venueName: venueInfo.name,
        address: venueInfo.address,
        mapImage: venueInfo.mapImage || '/images/map-placeholder.svg',
        location: match.venueLocation || match.location || null,
        matchTime: match.matchTime,
        startTime: startTime,
        gameType: match.sportType || '台球',
        sportType: match.sportType || '台球',
        format: formatText,
        gameFormat: match.gameFormat || 5,
        winScore: 0,
        loseScore: 0,
        payModeText: payModeText,
        settlement: '结束后统一结算',
        currentPlayers: players.length,
        totalPlayers: match.maxPlayers || 2,
        maxPlayers: match.maxPlayers || 2,
        players: playersDetail,
        tips: match.notes || '温馨提示：提前10分钟到场，取消需提前2小时告知。',
        status: match.status,
        isJoined: players.some(p => p.userId === OPENID),
        isHost: match.hostId === OPENID,
        canJoin: match.status === 'recruiting' && !players.some(p => p.userId === OPENID) && players.length < (match.maxPlayers || 2)
      }
    };
  } catch (e) {
    console.error('matchDetail error:', e);
    return { success: false, error: e.message || '获取详情失败' };
  }
};
