const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const allVenues = await db.collection('venues').get();
    const venues = allVenues.data;

    const venueMap = new Map();
    const duplicates = [];

    venues.forEach(v => {
      const key = `${(v.name || '').trim()}_${(v.address || '').trim()}`;
      if (venueMap.has(key)) {
        duplicates.push({ key, keep: venueMap.get(key), remove: v });
      } else {
        venueMap.set(key, v);
      }
    });

    if (duplicates.length === 0) {
      // 没有重复数据，给所有 venues 补充 source 字段
      const needSource = venues.filter(v => !v.source);
      for (const v of needSource) {
        const source = v.merchantApplicationId ? 'merchant' : (v.venueApplicationId ? 'venue_add' : 'legacy');
        await db.collection('venues').doc(v._id).update({
          data: { source, updatedAt: db.serverDate() }
        });
      }
      return {
        success: true,
        data: { deleted: 0, merged: 0, updated: needSource.length, message: '没有重复数据，已补充 source 字段' }
      };
    }

    let mergedCount = 0;
    let deletedCount = 0;

    for (const dup of duplicates) {
      const { keep, remove } = dup;

      // 合并数据：优先保留有 phone 的记录
      const keepHasPhone = keep.phone && keep.phone.trim();
      const removeHasPhone = remove.phone && remove.phone.trim();
      let finalKeep = keep;
      let finalRemove = remove;

      if (!keepHasPhone && removeHasPhone) {
        finalKeep = remove;
        finalRemove = keep;
      }

      // 合并 photoUrls
      const mergedPhotos = [...(finalKeep.photoUrls || []), ...(finalRemove.photoUrls || [])].filter(Boolean);
      // 合并 tags
      const mergedTags = [...new Set([...(finalKeep.tags || []), ...(finalRemove.tags || [])])];

      // 更新保留的记录
      await db.collection('venues').doc(finalKeep._id).update({
        data: {
          phone: finalKeep.phone || finalRemove.phone || '',
          source: finalKeep.merchantApplicationId ? 'merchant' : 'venue_add',
          merchantApplicationId: finalKeep.merchantApplicationId || finalRemove.merchantApplicationId || '',
          venueApplicationId: finalKeep.venueApplicationId || finalRemove.venueApplicationId || '',
          applicantId: finalKeep.applicantId || finalRemove.applicantId,
          photoUrls: mergedPhotos,
          tags: mergedTags,
          updatedAt: db.serverDate()
        }
      });

      // 更新 users 表：把指向被删除 venue 的引用改为保留的 venue
      await db.collection('users').where({ merchantVenueId: finalRemove._id }).update({
        data: { merchantVenueId: finalKeep._id, updatedAt: db.serverDate() }
      });

      // 删除被合并的记录
      await db.collection('venues').doc(finalRemove._id).remove();
      deletedCount++;
      mergedCount++;
    }

    // 给剩余的 venues 补充 source 字段
    const remainingVenues = await db.collection('venues').get();
    let updatedCount = 0;
    for (const v of remainingVenues.data) {
      if (!v.source) {
        const source = v.merchantApplicationId ? 'merchant' : (v.venueApplicationId ? 'venue_add' : 'legacy');
        await db.collection('venues').doc(v._id).update({
          data: { source, updatedAt: db.serverDate() }
        });
        updatedCount++;
      }
    }

    return {
      success: true,
      data: {
        deleted: deletedCount,
        merged: mergedCount,
        updated: updatedCount,
        message: `已合并 ${mergedCount} 组重复数据，删除 ${deletedCount} 条，补充 ${updatedCount} 个 source 字段`
      }
    };
  } catch (e) {
    console.error('deduplicateVenues error:', e);
    return { success: false, error: e.message || '清理失败' };
  }
};
