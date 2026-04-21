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
  const { status, statuses, page = 1, pageSize = 20, includeJoined = true } = event;

  try {
    // 构建查询条件
    let where = {};
    if (status) {
      where.status = status;
    }

    // 构建基础查询：statuses 条件 + players 条件（or）
    let baseQuery = db.collection('matches');
    const orConditions = [];

    if (statuses && Array.isArray(statuses) && statuses.length > 0) {
      statuses.forEach(s => orConditions.push({ status: s }));
    } else if (status) {
      orConditions.push({ status });
    } else {
      // 没有指定状态时，默认排除 cancelled 和 completed
      orConditions.push({
        status: db.command.nin(['cancelled', 'completed'])
      });
    }

    orConditions.push({ players: db.command.elemMatch({ userId: OPENID }) });

    const query = baseQuery
      .where(db.command.or(...orConditions))
      .orderBy('matchTime', 'asc')
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    // 获取约局列表
    const matchRes = await query.get();

    // 获取当前用户信息（用于判断是否参与）
    let userInfo = null;
    try {
      const uRes = await db.collection('users').where({ userId: OPENID }).get();
      if (uRes.data.length > 0) {
        userInfo = uRes.data[0];
      }
    } catch (e) {}

    // 处理列表数据
    const list = await Promise.all(matchRes.data.map(async (m) => {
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

      // 获取创建者信息
      let hostInfo = { name: '神秘玩家', avatar: '' };
      try {
        const hostRes = await db.collection('users').where({ userId: m.hostId }).get();
        if (hostRes.data.length > 0) {
          hostInfo = {
            name: hostRes.data[0].nickName || '神秘玩家',
            avatar: hostRes.data[0].avatarUrl || ''
          };
        }
      } catch (e) {}

      // 判断状态标签
      let tagPrimary = { text: '招募中', type: 'tertiary' };
      let tagSecondary = { text: '招募中', type: 'green' };
      
      if (m.status === 'waiting') {
        tagPrimary = { text: '等待中', type: 'tertiary' };
        tagSecondary = { text: '等待中', type: 'green' };
      } else if (m.status === 'playing') {
        tagPrimary = { text: '进行中', type: 'hot' };
        tagSecondary = { text: '进行中', type: 'orange' };
      } else if (m.status === 'completed') {
        tagPrimary = { text: '已结束', type: 'default' };
        tagSecondary = { text: '已结束', type: 'default' };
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
