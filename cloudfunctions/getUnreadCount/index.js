const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  try {
    const res = await db.collection('notifications')
      .where({ toUserId: OPENID, isRead: false })
      .count();

    return {
      success: true,
      data: {
        count: res.total
      }
    };
  } catch (e) {
    console.error('getUnreadCount error:', e);
    return { success: false, error: e.message || '获取未读数失败' };
  }
};
