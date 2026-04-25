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
    const res = await db.collection('notifications').doc(notificationId).get();
    if (!res.data) {
      return { success: false, error: '通知不存在' };
    }

    // 检查是否是接收者的通知
    const notification = res.data;
    const isRecipient = notification.toUserId === OPENID;
    
    // 如果 toUserId 不匹配，再检查 fromUserId（防止字段不一致）
    if (!isRecipient && notification.fromUserId !== OPENID) {
      return { success: false, error: '无权删除此通知' };
    }

    await db.collection('notifications').doc(notificationId).remove();

    return { success: true };
  } catch (e) {
    console.error('deleteNotification error:', e);
    return { success: false, error: e.message || '删除通知失败' };
  }
};