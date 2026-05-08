const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/** 数据库中的 Date / ServerDate 等转为毫秒时间戳 */
function timeFieldToMillis(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && !Number.isNaN(v)) return v;
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'object' && typeof v.getTime === 'function') return v.getTime();
  const n = new Date(v).getTime();
  return Number.isNaN(n) ? null : n;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }

  try {
    const matchRes = await db.collection('matches').doc(matchId).get();

    if (!matchRes.data) {
      return { success: false, error: '球局不存在' };
    }

    const match = matchRes.data;
    const players = match.players || [];

    const playersDetail = await Promise.all(players.map(async (p) => {
      try {
        const userRes = await db.collection('users').where({ userId: p.userId }).get();
        if (userRes.data.length > 0) {
          const u = userRes.data[0];
          const winCount = u.winMatches || 0;
          const loseCount = (u.totalMatches || 0) - winCount;
          const totalMatches = u.totalMatches || 0;
          const winRate = totalMatches > 0 ? ((winCount / totalMatches) * 100).toFixed(1) + '%' : '0%';
          
          return {
            id: p.userId,
            name: u.nickName || '神秘玩家',
            avatar: u.avatarUrl || '',
            isHost: p.userId === match.hostId,
            confirmed: p.confirmed || false,
            totalScore: u.totalScore || 0,
            winCount,
            loseCount,
            totalMatches,
            winRate,
            currentMonthPoints: u.currentMonthPoints || 0,
            historicalMaxPoints: u.historicalMaxPoints || 0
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

    let venueInfo = { name: match.venueName, address: match.venueAddress };
    let pointsRule = { winPoints: 3, losePoints: 1, winMintBeans: 15, loseMintBeans: 5 };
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
          if (venueRes.data.pointsRule) {
            pointsRule = {
              winPoints: venueRes.data.pointsRule.winPoints || 3,
              losePoints: venueRes.data.pointsRule.losePoints || 1,
              winMintBeans: venueRes.data.pointsRule.winMintBeans || 15,
              loseMintBeans: venueRes.data.pointsRule.loseMintBeans || 5
            };
          }
        }
      } catch (e) {}
    }

    const matchDate = new Date(match.matchTime);
    const startTime = `${matchDate.getHours().toString().padStart(2, '0')}:${matchDate.getMinutes().toString().padStart(2, '0')} 开始`;

    // 本局实际开始（进入 playing 时写入的 startTime），用于结算页「本局时长」；与展示用 startTime 字符串无关
    const playingStartedAtMs = timeFieldToMillis(match.startTime);
    const durationStartMs =
      playingStartedAtMs != null
        ? playingStartedAtMs
        : match.matchTime
          ? new Date(match.matchTime).getTime()
          : null;

    const payModeMap = {
      'aa': 'AA制',
      'loser_pays': '负方付费',
      'host': '我请客'
    };
    const payModeText = payModeMap[match.payType] || 'AA制';

    const formatText = `抢${match.gameFormat || 5}局`;

    const avatarCloudIds = [];
    playersDetail.forEach(p => {
      if (p.avatar && p.avatar.startsWith('cloud:')) avatarCloudIds.push(p.avatar);
    });

    if (avatarCloudIds.length > 0) {
      try {
        const uniqueIds = [...new Set(avatarCloudIds)];
        const urlRes = await cloud.getTempFileURL({ fileList: uniqueIds });
        if (urlRes && urlRes.fileList) {
          const cloudIdToUrl = {};
          urlRes.fileList.forEach(item => {
            cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
          });
          playersDetail.forEach(p => {
            if (p.avatar && cloudIdToUrl[p.avatar]) {
              p.avatar = cloudIdToUrl[p.avatar];
            }
          });
        }
      } catch (urlErr) {
        console.error('[matchDetail] 批量转换头像URL失败:', urlErr);
      }
    }

    return {
      success: true,
      data: {
        id: match._id,
        venueName: venueInfo.name,
        address: venueInfo.address,
        mapImage: venueInfo.mapImage || '/images/map-placeholder.svg',
        location: match.venueLocation || match.location || null,
        matchTime: match.matchTime,
        matchStartTime: match.matchTime ? new Date(match.matchTime).getTime() : Date.now(),
        durationStartMs,
        startTime: startTime,
        gameType: match.sportType || '台球',
        sportType: match.sportType || '台球',
        format: formatText,
        gameFormat: match.gameFormat || 5,
        winPoints: pointsRule.winPoints,
        losePoints: pointsRule.losePoints,
        winMintBeans: pointsRule.winMintBeans,
        loseMintBeans: pointsRule.loseMintBeans,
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
