/**
 * 通知相关接口封装 - 云开发版本
 * 一张一张来 通知系统
 */

let _cloudReady = false;

function callCloudFunction(name, data = {}) {
  if (!_cloudReady) {
    wx.cloud.init({ env: 'cloud1-8g68z6qh2f1ad65e', traceUser: true });
    _cloudReady = true;
  }
  return wx.cloud.callFunction({
    name: name,
    data: data
  });
}

/**
 * 获取通知列表
 */
async function getNotifications(page = 1, pageSize = 20) {
  try {
    const res = await callCloudFunction('getNotifications', { page, pageSize });
    if (res.errMsg && res.errMsg.includes('ok')) {
      if (res.result && res.result.success) {
        return { success: true, data: res.result.data };
      }
      return { success: false, error: (res.result && res.result.error) || '获取通知列表失败' };
    }
    return { success: false, error: res.errMsg || '获取通知列表失败' };
  } catch (e) {
    console.error('getNotifications error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取未读通知数量
 */
async function getUnreadCount() {
  try {
    const res = await callCloudFunction('getUnreadCount', {});
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.errMsg || '获取未读数失败' };
  } catch (e) {
    console.error('getUnreadCount error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 标记单条通知为已读
 */
async function markNotificationRead(notificationId) {
  try {
    const res = await callCloudFunction('markNotificationRead', { notificationId });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true };
    }
    return { success: false, error: res.errMsg || '标记已读失败' };
  } catch (e) {
    console.error('markNotificationRead error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 删除单条通知
 */
async function deleteNotification(notificationId) {
  try {
    const res = await callCloudFunction('deleteNotification', { notificationId });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true };
    }
    return { success: false, error: res.errMsg || '删除通知失败' };
  } catch (e) {
    console.error('deleteNotification error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  deleteNotification
};
