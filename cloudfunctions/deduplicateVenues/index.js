const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    const allVenues = await db.collection('venues').get();
    const venues = allVenues.data;

    const venueMap = new Map();
    const idsToDelete = [];

    venues.forEach(v => {
      const key = `${(v.name || '').trim()}_${(v.address || '').trim()}`;
      if (venueMap.has(key)) {
        const existing = venueMap.get(key);
        const existingDate = new Date(existing.createdAt || 0).getTime();
        const currentDate = new Date(v.createdAt || 0).getTime();
        
        if (currentDate > existingDate) {
          idsToDelete.push(existing._id);
          venueMap.set(key, v);
        } else {
          idsToDelete.push(v._id);
        }
      } else {
        venueMap.set(key, v);
      }
    });

    if (idsToDelete.length === 0) {
      return {
        success: true,
        data: { deleted: 0, kept: venues.length, message: '没有重复数据' }
      };
    }

    const batchSize = 50;
    let deletedCount = 0;
    for (let i = 0; i < idsToDelete.length; i += batchSize) {
      const batch = idsToDelete.slice(i, i + batchSize);
      const tasks = batch.map(id => db.collection('venues').doc(id).remove());
      const results = await Promise.all(tasks);
      deletedCount += results.filter(r => r.stats && r.stats.removed > 0).length;
    }

    return {
      success: true,
      data: {
        deleted: deletedCount,
        kept: venueMap.size,
        message: `已删除 ${deletedCount} 条重复数据，保留 ${venueMap.size} 条`
      }
    };
  } catch (e) {
    console.error('deduplicateVenues error:', e);
    return { success: false, error: e.message || '清理失败' };
  }
};
