const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { notificationId } = event;

  if (!notificationId) {
    return { success: false, error: '缺少通知ID' };
  }

  try {
    await db.collection('notifications').doc(notificationId).update({
      data: {
        isRead: true
      }
    });

    return { success: true };
  } catch (e) {
    console.error('markNotificationRead error:', e);
    return { success: false, error: e.message || '标记已读失败' };
  }
};
