const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, productId, reason } = event;

  try {
    switch (action) {
      case 'getPendingList': {
        const productsRes = await db.collection('products')
          .where({ status: 'pending' })
          .orderBy('createdAt', 'desc')
          .get();

        const venueIds = [...new Set(productsRes.data.map(p => p.venueId))];
        const venueRes = await db.collection('venues')
          .where({ id: _.in(venueIds) })
          .get();

        const venueMap = {};
        venueRes.data.forEach(v => { venueMap[v.id] = v.name; });

        const list = productsRes.data.map(p => ({
          ...p,
          venueName: venueMap[p.venueId] || '未知球房'
        }));

        return { success: true, data: list };
      }

      case 'approve': {
        if (!productId) {
          return { success: false, error: '缺少商品ID' };
        }

        const updateRes = await db.collection('products')
          .where({ productId: productId, status: 'pending' })
          .update({
            data: {
              status: 'approved',
              reviewStatus: 'approved',
              reviewedAt: db.serverDate(),
              updatedAt: db.serverDate()
            }
          });

        if (updateRes.stats.updated === 0) {
          return { success: false, error: '商品不存在或状态已变更' };
        }

        return { success: true, message: '审核通过' };
      }

      case 'reject': {
        if (!productId) {
          return { success: false, error: '缺少商品ID' };
        }

        const updateRes = await db.collection('products')
          .where({ productId: productId, status: 'pending' })
          .update({
            data: {
              status: 'rejected',
              reviewStatus: 'rejected',
              reviewNote: reason || '',
              reviewedAt: db.serverDate(),
              updatedAt: db.serverDate()
            }
          });

        if (updateRes.stats.updated === 0) {
          return { success: false, error: '商品不存在或状态已变更' };
        }

        return { success: true, message: '已驳回' };
      }

      default:
        return { success: false, error: '未知操作' };
    }
  } catch (e) {
    console.error('adminReviewProduct error:', e);
    return { success: false, error: e.message || '操作失败，请稍后重试' };
  }
};
