const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTime(date) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { status, statuses, page = 1, pageSize = 20, includeJoined = false } = event;

  try {
    // 计算过期阈值（当前时间 + 30分钟缓冲）
    const expireThreshold = new Date(new Date().getTime() + 30 * 60 * 1000);
    const expireThresholdStr = `${expireThreshold.getFullYear()}-${String(expireThreshold.getMonth() + 1).padStart(2, '0')}-${String(expireThreshold.getDate()).padStart(2, '0')}T${String(expireThreshold.getHours()).padStart(2, '0')}:${String(expireThreshold.getMinutes()).padStart(2, '0')}:00`;

    // 构建查询条件
    let where = {};
    if (status) {
      where.status = status;
    }

    // 构建基础查询
    let baseQuery = db.collection('matches');
    
    // 构建状态过滤条件（AND逻辑）
    let statusConditions = [];
    
    if (statuses && Array.isArray(statuses) && statuses.length > 0) {
      // 对于招募中状态的球局，过滤掉已过期的
      statuses.forEach(s => {
        if (s === 'recruiting') {
          // 招募中：只显示未过期的球局（比赛时间 > 过期阈值）
          statusConditions.push({
            status: 'recruiting',
            matchTime: db.command.gt(expireThresholdStr)
          });
        } else {
          statusConditions.push({ status: s });
        }
      });
    } else if (status) {
      statusConditions.push({ status });
    } else {
      // 没有指定状态时，默认排除 cancelled 和 completed
      statusConditions.push({
        status: db.command.nin(['cancelled', 'completed'])
      });
    }

    // 组合查询条件
    let whereCondition = db.command.or(...statusConditions);
    
    // 如果 includeJoined 为 true，则额外过滤：只返回我参与的球局
    if (includeJoined === true) {
      whereCondition = db.command.and([
        whereCondition,
        { players: db.command.elemMatch({ userId: OPENID }) }
      ]);
    }

    const query = baseQuery
      .where(whereCondition)
      .orderBy('matchTime', 'asc')
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    // 获取约局列表
    const matchRes = await query.get();

    // 过期过滤（针对未指定 statuses 的默认查询）
    let filteredMatches = matchRes.data;
    if (!statuses && !status) {
      filteredMatches = matchRes.data.filter(m => {
        if (m.status === 'recruiting' && m.matchTime <= expireThresholdStr) {
          return false;
        }
        return true;
      });
    }

    // 获取当前用户信息（用于判断是否参与）
    let userInfo = null;
    try {
      const uRes = await db.collection('users').where({ userId: OPENID }).get();
      if (uRes.data.length > 0) {
        userInfo = uRes.data[0];
      }
    } catch (e) {}

    // 处理列表数据（使用过滤后的数据）
    const list = await Promise.all(filteredMatches.map(async (m) => {
      // 获取场馆信息
      let venueName = m.venueName || '未知球房';
      let venueAddress = m.venueAddress || '';
      
      if (m.venueId) {
        try {
          const venueRes = await db.collection('venues').doc(m.venueId).get();
          if (venueRes.data) {
            venueName = venueRes.data.name || venueName;
            venueAddress = venueRes.data.address || venueAddress;
          }
        } catch (e) {}
      }

      // 获取发起者信息：优先从 players 数组取，再 Fallback 到创建时存的 hostInfo
      let hostInfo = { name: '神秘玩家', avatar: '' };
      try {
        if (m.players && m.players.length > 0) {
          const hostPlayer = m.players.find(p => p.userId === m.hostId);
          if (hostPlayer) {
            hostInfo = {
              name: hostPlayer.nickName || '神秘玩家',
              avatar: hostPlayer.avatarUrl || ''
            };
          }
        }
        // Fallback：如果 players 里找不到，尝试用创建时存的 hostInfo
        if (!hostInfo.avatar && m.hostInfo) {
          hostInfo = {
            name: m.hostInfo.name || '神秘玩家',
            avatar: m.hostInfo.avatar || ''
          };
        }
      } catch (e) {}

      // 判断状态标签
      let tagPrimary = { text: '招募中', type: 'tertiary' };
      let tagSecondary = { text: '招募中', type: 'green' };
      let isExpired = false;
      
      if (m.status === 'waiting') {
        tagPrimary = { text: '等待中', type: 'tertiary' };
        tagSecondary = { text: '等待中', type: 'green' };
        isExpired = m.matchTime <= expireThresholdStr;
      } else if (m.status === 'playing') {
        tagPrimary = { text: '进行中', type: 'hot' };
        tagSecondary = { text: '进行中', type: 'orange' };
      } else if (m.status === 'completed') {
        tagPrimary = { text: '已结束', type: 'default' };
        tagSecondary = { text: '已结束', type: 'default' };
      } else if (m.status === 'pending_settlement') {
        tagPrimary = { text: '待结算', type: 'default' };
        tagSecondary = { text: '待结算', type: 'default' };
      } else if (m.status === 'recruiting') {
        // 招募中但已过期的（用户参与的球局会显示）
        isExpired = m.matchTime <= expireThresholdStr;
        if (isExpired) {
          tagPrimary = { text: '已过期', type: 'default' };
          tagSecondary = { text: '已过期', type: 'default' };
        }
      }

      // 计算距离文本
      let distanceText = '';
      if (event.longitude && event.latitude && m.location) {
        const dist = calculateDistance(
          event.latitude, event.longitude,
          m.location.latitude, m.location.longitude
        );
        distanceText = formatDistance(dist) + ' · 距离最近';
      }

      // 计算时间显示
      const matchDate = new Date(m.matchTime);
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      let timeText = formatTime(matchDate);
      if (formatDate(matchDate) === formatDate(today)) {
        timeText = '今日 ' + timeText;
      } else if (formatDate(matchDate) === formatDate(tomorrow)) {
        timeText = '明日 ' + timeText;
      } else {
        timeText = formatDate(matchDate) + ' ' + timeText;
      }

      // 计算参与人数
      const players = m.players || [];
      const needPlayers = Math.max(0, (m.maxPlayers || 2) - players.length);
      const isFull = players.length >= (m.maxPlayers || 2);

      // 计算人数显示文本
      let needText = '';
      if (isFull) {
        needText = '已满员';
      } else if (needPlayers === 0) {
        needText = '招募中';
      } else {
        needText = '缺' + needPlayers + '人';
      }

      return {
          id: m._id,
          tagPrimary,
          tagSecondary,
          distanceText,
          title: venueName,
          address: venueAddress,
          location: m.venueLocation || m.location || null,
          timeText,
          needText,
          totalSlots: m.maxPlayers || 2,
          currentPlayers: players.length,
          isFull,
          sportType: m.sportType || '台球',
          gameFormat: m.gameFormat || 5,
          payType: m.payType || 'aa',
          status: m.status,
          isExpired,
          host: hostInfo,
          players: players.map(p => ({
            id: p.userId,
            name: p.nickName || '玩家',
            avatar: p.avatarUrl || '',
            isHost: p.userId === m.hostId
          })),
          isJoined: players.some(p => p.userId === OPENID),
          isHost: m.hostId === OPENID
        };
    }));
    
    // 收集所有头像 URL 并批量解析云存储权限
    const allAvatarUrls = [];
    list.forEach(item => {
      if (item.host.avatar) allAvatarUrls.push(item.host.avatar);
      item.players.forEach(p => { if (p.avatar) allAvatarUrls.push(p.avatar); });
    });
    const cloudMapping = await resolveCloudUrls(cloud, allAvatarUrls);

    // 将 cloud:// URL 替换为可公开访问的临时 HTTPS URL
    list.forEach(item => {
      if (cloudMapping[item.host.avatar]) item.host.avatar = cloudMapping[item.host.avatar];
      item.players.forEach(p => {
        if (cloudMapping[p.avatar]) p.avatar = cloudMapping[p.avatar];
      });
    });

    console.log('matchList 返回数据:', list.map(i => ({id: i.id, status: i.status})));

    return {
      success: true,
      data: {
        list,
        page,
        pageSize,
        hasMore: list.length === pageSize
      }
    };
  } catch (e) {
    console.error('matchList error:', e);
    return { success: false, error: e.message || '获取约局列表失败' };
  }
};

// 计算两点间距离（米）
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg) {
  return deg * (Math.PI / 180);
}

function formatDistance(meters) {
  if (meters < 1000) {
    return Math.round(meters) + 'm';
  } else {
    return (meters / 1000).toFixed(1) + 'km';
  }
}

// 批量解析云存储 URL 为临时 HTTPS URL
async function resolveCloudUrls(cloud, urlList) {
  const cloudUrls = urlList.filter(u => u && u.startsWith('cloud://'));
  if (cloudUrls.length === 0) return {};

  const uniqueUrls = [...new Set(cloudUrls)];
  const tempRes = await cloud.getTempFileURL({ fileList: uniqueUrls });
  const mapping = {};
  (tempRes.fileList || []).forEach(item => {
    if (item.status === 0 && item.tempFileURL) {
      mapping[item.fileID] = item.tempFileURL;
    }
  });
  return mapping;
}
