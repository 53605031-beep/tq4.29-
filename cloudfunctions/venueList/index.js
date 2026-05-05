const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGE_SIZE = 100;

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

exports.main = async (event, context) => {
  const { longitude, latitude } = event || {};
  const page = event.page || 1;
  let pageSize = parseInt(event.pageSize, 10);
  if (!Number.isFinite(pageSize) || pageSize < 1) {
    pageSize = DEFAULT_PAGE_SIZE;
  }
  pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, pageSize));

  const keywordRaw = event && event.keyword != null ? String(event.keyword).trim() : '';

  try {
    const coll = db.collection('venues');
    let query;
    if (keywordRaw) {
      const kw = escapeRegex(keywordRaw);
      const reg = db.RegExp({ regexp: kw, options: 'i' });
      query = coll.where(
        _.and([{ status: 'active' }, { approved: true }, _.or([{ name: reg }, { address: reg }])])
      );
    } else {
      query = coll.where({
        status: 'active',
        approved: true
      });
    }

    const venueRes = await query
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .orderBy('priority', 'desc')
      .orderBy('name', 'asc')
      .get();

    const rawLen = venueRes.data.length;
    let venues = venueRes.data;

    venues = deduplicateVenues(venues);

    if (longitude && latitude) {
      venues = venues.map((v) => {
        let distance = null;
        if (v.location && v.location.longitude && v.location.latitude) {
          distance = calculateDistance(
            latitude,
            longitude,
            v.location.latitude,
            v.location.longitude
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
          distance,
          distanceText: distance ? formatDistance(distance) : null,
          imageUrl: v.imageUrl || '',
          tags: v.tags || [],
          location: v.location || null
        };
      });

      venues.sort((a, b) => {
        if (a.distance === null) return 1;
        if (b.distance === null) return -1;
        return a.distance - b.distance;
      });
    } else {
      venues = venues.map((v) => ({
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
        page,
        pageSize,
        hasMore: rawLen === pageSize
      }
    };
  } catch (e) {
    console.error('venueList error:', e);
    return { success: false, error: e.message || '获取场馆列表失败' };
  }
};

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg) {
  return deg * (Math.PI / 180);
}

function formatDistance(meters) {
  if (meters < 1000) {
    return Math.round(meters) + 'm';
  }
  return (meters / 1000).toFixed(1) + 'km';
}

function deduplicateVenues(venues) {
  const venueMap = new Map();
  venues.forEach((v) => {
    const key = `${(v.name || '').trim()}_${(v.address || '').trim()}`;
    if (
      !venueMap.has(key) ||
      new Date(v.createdAt || 0) > new Date(venueMap.get(key).createdAt || 0)
    ) {
      venueMap.set(key, v);
    }
  });
  return Array.from(venueMap.values());
}
