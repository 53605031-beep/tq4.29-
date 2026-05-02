const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { longitude, latitude } = event;
  const page = event.page || 1;
  const pageSize = event.pageSize || 20;

  try {
    // 获取场馆列表（支持分页），只返回营业中的场地
    const venueRes = await db.collection('venues')
      .where({
        status: 'active',
        approved: true
      })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .orderBy('priority', 'desc')
      .orderBy('name', 'asc')
      .get();

    let venues = venueRes.data;

    // 去重：按名称+地址，保留最新的一条
    venues = deduplicateVenues(venues);

    // 如果有位置信息，计算距离并排序
    if (longitude && latitude) {
      venues = venues.map(v => {
        let distance = null;
        if (v.location && v.location.longitude && v.location.latitude) {
          distance = calculateDistance(
            latitude, longitude,
            v.location.latitude, v.location.longitude
          );
        }
        return {
          id: v._id || v.venueId,
          name: v.name,
          address: v.address || '',
          sportType: v.sportType || '台球',
          openTime: v.openTime || '09:00',
          closeTime: v.closeTime || '23:00',
          priceRange: v.priceRange || '20-50元/小时',
          distance: distance,
          distanceText: distance ? formatDistance(distance) : null,
          imageUrl: v.imageUrl || '',
          tags: v.tags || [],
          location: v.location || null
        };
      });

      // 按距离排序
      venues.sort((a, b) => {
        if (a.distance === null) return 1;
        if (b.distance === null) return -1;
        return a.distance - b.distance;
      });
    } else {
      venues = venues.map(v => ({
        id: v._id || v.venueId,
        name: v.name,
        address: v.address || '',
        sportType: v.sportType || '台球',
        openTime: v.openTime || '09:00',
        closeTime: v.closeTime || '23:00',
        priceRange: v.priceRange || '20-50元/小时',
        distance: null,
        distanceText: null,
        imageUrl: v.imageUrl || '',
        tags: v.tags || [],
        location: v.location || null
      }));
    }

    return {
      success: true,
      data: {
        list: venues,
        page: page,
        pageSize: pageSize,
        hasMore: venues.length === pageSize
      }
    };
  } catch (e) {
    console.error('venueList error:', e);
    return { success: false, error: e.message || '获取场馆列表失败' };
  }
};

// 计算两点间距离（米）
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // 地球半径（米）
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

// 去重：按名称+地址合并，保留最新的一条
function deduplicateVenues(venues) {
  const venueMap = new Map();
  venues.forEach(v => {
    const key = `${(v.name || '').trim()}_${(v.address || '').trim()}`;
    if (!venueMap.has(key) || new Date(v.createdAt || 0) > new Date(venueMap.get(key).createdAt || 0)) {
      venueMap.set(key, v);
    }
  });
  return Array.from(venueMap.values());
}
