const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const { isRecruitingStale } = require('./matchExpiry');

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event;

  try {
    switch (action) {
      case 'getOngoing':
        return await getOngoingMatch(OPENID);
      case 'getHostedRecruiting':
        return await getHostedRecruitingMatch(OPENID);
      case 'getAll':
        return await getAllMatches(OPENID);
      case 'getHistory':
        return await getMatchHistory(OPENID);
      default:
        return { success: false, error: '未知操作' };
    }
  } catch (e) {
    console.error('myMatch error:', e);
    return { success: false, error: e.message || '服务器错误' };
  }
};

async function resolveCloudUrls(cloud, urlList) {
  const cloudUrls = urlList.filter(u => u && u.startsWith('cloud://'));
  if (cloudUrls.length === 0) return {};
  const uniqueUrls = [...new Set(cloudUrls)];
  const tempRes = await cloud.getTempFileURL({ fileList: uniqueUrls });
  const mapping = {};
  (tempRes.fileList || []).forEach(item => {
    if (item.status === 0 && item.tempFileURL) mapping[item.fileID] = item.tempFileURL;
  });
  return mapping;
}

function applyCloudMapping(obj, mapping) {
  if (obj.avatar && mapping[obj.avatar]) obj.avatar = mapping[obj.avatar];
}

/**
 * 多场并存时：优先「加入的局」（非房主），其次才是自己发起且已进入后续状态的局；
 * 同侧再按 playing > waiting > recruiting。
 */
function pickPrimaryOngoingMatch(openId, rows) {
  const isHostRecruitingOrWaiting = (m) =>
    m.hostId === openId && (m.status === 'recruiting' || m.status === 'waiting');

  const candidates = (rows || []).filter((m) => !isHostRecruitingOrWaiting(m));
  if (candidates.length === 0) {
    return null;
  }

  const statusRank = { playing: 3, waiting: 2, recruiting: 1 };
  candidates.sort((a, b) => {
    const aJoined = a.hostId !== openId ? 1 : 0;
    const bJoined = b.hostId !== openId ? 1 : 0;
    if (bJoined !== aJoined) {
      return bJoined - aJoined;
    }
    return (statusRank[b.status] || 0) - (statusRank[a.status] || 0);
  });
  return candidates[0];
}

/**
 * 获取当前用户进行中的球局
 */
async function getOngoingMatch(openId) {
  const matchRes = await db.collection('matches')
    .where({
      players: db.command.elemMatch({
        userId: openId
      }),
      status: db.command.in(['recruiting', 'waiting', 'playing'])
    })
    .limit(20)
    .get();

  const match = pickPrimaryOngoingMatch(openId, matchRes.data);
  if (!match) {
    return { success: true, data: null };
  }

  // 获取其他玩家信息
  const otherPlayers = (match.players || [])
    .filter(p => p.userId !== openId);

  const playersInfo = await Promise.all(otherPlayers.map(async p => {
    try {
      const userRes = await db.collection('users').where({ userId: p.userId }).get();
      if (userRes.data.length > 0) {
        return {
          name: userRes.data[0].nickName || '神秘玩家',
          avatar: userRes.data[0].avatarUrl || ''
        };
      }
    } catch (e) {
      console.error('获取玩家信息失败:', e);
    }
    return { name: '神秘玩家', avatar: '' };
  }));

  // 获取当前用户自己的信息
  let myInfo = { name: '我', avatar: '' };
  try {
    const myRes = await db.collection('users').where({ userId: openId }).get();
    if (myRes.data.length > 0) {
      myInfo = {
        name: myRes.data[0].nickName || '我',
        avatar: myRes.data[0].avatarUrl || ''
      };
    }
  } catch (e) {
    console.error('获取当前用户信息失败:', e);
  }

  const cloudUrls = [
    myInfo.avatar,
    ...playersInfo.map(p => p.avatar)
  ];
  const mapping = await resolveCloudUrls(cloud, cloudUrls);
  applyCloudMapping(myInfo, mapping);
  playersInfo.forEach(p => applyCloudMapping(p, mapping));

  return {
    success: true,
    data: {
      id: match._id,
      status: match.status,
      venue: match.venueName || '未知球房',
      matchTime: match.matchTime,
      sportType: match.sportType || '台球',
      gameFormat: match.gameFormat || 5,
      playerA: playersInfo[0] || { name: '待加入', avatar: '' },
      playerB: myInfo
    }
  };
}

/**
 * 获取用户发起的招募中的球局
 */
async function getHostedRecruitingMatch(openId) {
  const matchRes = await db.collection('matches')
    .where({
      hostId: openId,
      status: db.command.in(['recruiting', 'waiting'])
    })
    .orderBy('matchTime', 'asc')
    .limit(1)
    .get();

  if (matchRes.data.length === 0) {
    return { success: true, data: null };
  }

  const match = matchRes.data[0];

  // 招募中且已超过统一超时规则：不展示主卡片（与列表 / createMatch 惰性取消一致）
  if (isRecruitingStale(match.matchTime, match.status)) {
    return { success: true, data: null };
  }

  const players = match.players || [];
  const playersForReturn = players.map(p => ({
    id: p.userId,
    name: p.nickName || '玩家',
    avatar: p.avatarUrl || '',
    isHost: p.userId === match.hostId
  }));

  // 解析云存储头像 URL
  const cloudUrls = [playersForReturn.map(p => p.avatar)];
  const mapping = await resolveCloudUrls(cloud, cloudUrls.flat());
  playersForReturn.forEach(p => applyCloudMapping(p, mapping));

  return {
    success: true,
    data: {
      id: match._id,
      tagPrimary: { text: '招募中', type: 'tertiary' },
      tagSecondary: { text: '招募中', type: 'green' },
      distanceText: '',
      title: match.venueName || '未知球房',
      address: match.venueAddress || '',
      location: match.venueLocation || match.location || null,
      timeText: match.matchTime,
      needText: '缺' + Math.max(0, (match.maxPlayers || 2) - players.length) + '人',
      totalSlots: match.maxPlayers || 2,
      currentPlayers: players.length,
      isFull: players.length >= (match.maxPlayers || 2),
      sportType: match.sportType || '台球',
      gameFormat: match.gameFormat || 5,
      payType: match.payType || 'aa',
      status: match.status,
      host: { name: '我', avatar: '' },
      players: playersForReturn,
      isJoined: true,
      isHost: true
    }
  };
}

/**
 * 获取用户所有球局
 */
async function getAllMatches(openId) {
  const matchRes = await db.collection('matches')
    .where({
      players: db.command.elemMatch({
        userId: openId
      })
    })
    .orderBy('matchTime', 'desc')
    .limit(50)
    .get();

  const list = matchRes.data.map(m => ({
    id: m._id,
    status: m.status,
    venueName: m.venueName,
    matchTime: m.matchTime,
    sportType: m.sportType,
    gameFormat: m.gameFormat,
    isHost: m.hostId === openId
  }));

  return { success: true, data: { list } };
}

/**
 * 获取历史球局
 */
async function getMatchHistory(openId) {
  const matchRes = await db.collection('matches')
    .where({
      players: db.command.elemMatch({
        userId: openId
      }),
      status: db.command.in(['completed', 'cancelled'])
    })
    .orderBy('matchTime', 'desc')
    .limit(20)
    .get();

  const list = matchRes.data.map(m => ({
    id: m._id,
    status: m.status,
    venueName: m.venueName,
    matchTime: m.matchTime,
    sportType: m.sportType,
    gameFormat: m.gameFormat,
    result: m.result || null
  }));

  return { success: true, data: { list } };
}
