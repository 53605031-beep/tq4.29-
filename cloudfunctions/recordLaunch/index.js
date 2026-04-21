const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const today = formatDate(new Date());

  try {
    // 检查用户是否存在
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    if (userRes.data.length === 0) {
      return { success: false, error: '用户不存在' };
    }

    // 记录启动日志
    await db.collection('launch-logs').add({
      data: {
        userId: OPENID,
        date: today,
        timestamp: db.serverDate(),
        createdAt: db.serverDate()
      }
    });

    // 更新用户今日启动次数
    const user = userRes.data[0];
    const todayLaunches = (user.todayLaunches || 0) + 1;
    const totalLaunches = (user.totalLaunches || 0) + 1;

    await db.collection('users').where({ userId: OPENID }).update({
      data: {
        todayLaunches,
        totalLaunches,
        lastLaunchAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });

    return {
      success: true,
      data: {
        todayLaunches,
        totalLaunches
      }
    };

  } catch (e) {
    console.error('recordLaunch error:', e);
    return { success: false, error: e.message || '记录启动失败' };
  }
};