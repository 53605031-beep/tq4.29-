const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { toUserId, type, title, content, relatedId, relatedType } = event;

  if (!toUserId) {
    return { success: false, error: '缺少目标用户ID' };
  }
  if (!type) {
    return { success: false, error: '缺少通知类型' };
  }
  if (!title) {
    return { success: false, error: '缺少通知标题' };
  }

  // 通知类型：review_approve / review_reject / chat_message / system
  const validTypes = ['review_approve', 'review_reject', 'chat_message', 'system'];
  if (!validTypes.includes(type)) {
    return { success: false, error: '无效的通知类型' };
  }

  try {
    const result = await db.collection('notifications').add({
      data: {
        toUserId,
        fromUserId: OPENID,
        type,
        title: title.trim(),
        content: content || '',
        relatedId: relatedId || '',
        relatedType: relatedType || '',
        isRead: false,
        createdAt: db.serverDate()
      }
    });

    return {
      success: true,
      data: {
        id: result._id
      }
    };
  } catch (e) {
    console.error('addNotification error:', e);
    return { success: false, error: e.message || '写入通知失败' };
  }
};
