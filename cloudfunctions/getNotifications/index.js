const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { page = 1, pageSize = 20 } = event;

  try {
    const countRes = await db.collection('notifications')
      .where({ toUserId: OPENID })
      .count();

    const skip = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(pageSize));
    const listRes = await db.collection('notifications')
      .where({ toUserId: OPENID })
      .orderBy('createdAt', 'desc')
      .skip(skip)
      .limit(Math.max(1, Math.min(Number(pageSize), 50)))
      .get();

    const list = (listRes.data || []).map(item => ({
      _id: item._id,
      type: item.type || 'system',
      title: item.title || '',
      content: item.content || '',
      relatedId: item.relatedId || '',
      relatedType: item.relatedType || '',
      isRead: !!item.isRead,
      createdAt: item.createdAt
    }));

    return {
      success: true,
      data: {
        list,
        total: countRes.total || 0,
        page: Number(page),
        pageSize: Number(pageSize)
      }
    };
  } catch (e) {
    console.error('getNotifications error:', e);
    return { success: false, error: e.message || '获取通知失败' };
  }
};
