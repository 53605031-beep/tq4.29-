const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/**
 * 每日签到云函数
 * 每日签到获得 +1 薄荷豆
 * 每人每天只能签到一次
 */
exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext();
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    // 查询用户信息
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    if (userRes.data.length === 0) {
      return { success: false, error: '用户不存在' };
    }
    
    const user = userRes.data[0];
    const lastCheckInDate = user.lastCheckInDate || '';
    
    // 检查今天是否已经签到过
    if (lastCheckInDate === today) {
      return { success: false, error: '今日已签到' };
    }
    
    // 更新用户签到记录和薄荷豆
    await db.collection('users').where({ userId: OPENID }).update({
      data: {
        mintBeans: db.command.inc(1),
        lastCheckInDate: today,
        updatedAt: db.serverDate()
      }
    });
    
    return {
      success: true,
      data: {
        mintBeans: (user.mintBeans || 0) + 1,
        lastCheckInDate: today,
        reward: 1
      }
    };
    
  } catch (e) {
    console.error('dailyCheckIn error:', e);
    return { success: false, error: e.message || '签到失败' };
  }
};
