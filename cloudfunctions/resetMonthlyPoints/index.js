const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/**
 * 每月积分重置云函数（定时任务）
 * 每月 1 日 0 点触发，标记所有用户需要重置积分
 * 用户下次登录时检测到标记，执行实际重置
 */
exports.main = async (event, context) => {
  try {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    console.log('[resetMonthlyPoints] 开始执行月度积分重置标记，月份:', currentMonth);
    
    const usersRes = await db.collection('users').get();
    let updatedCount = 0;
    
    for (const user of usersRes.data) {
      const currentMonthPoints = user.currentMonthPoints || 0;
      const historicalMaxPoints = user.historicalMaxPoints || 0;
      const historicalMaxMonth = user.historicalMaxMonth || '';
      const lastResetMonth = user.lastResetMonth || '';
      
      if (lastResetMonth === currentMonth) {
        continue;
      }
      
      let newHistoricalMaxPoints = historicalMaxPoints;
      let newHistoricalMaxMonth = historicalMaxMonth;
      
      if (currentMonthPoints > historicalMaxPoints) {
        newHistoricalMaxPoints = currentMonthPoints;
        newHistoricalMaxMonth = currentMonth;
      }
      
      await db.collection('users').where({ userId: user.userId }).update({
        data: {
          needsReset: true,
          historicalMaxPoints: newHistoricalMaxPoints,
          historicalMaxMonth: newHistoricalMaxMonth,
          updatedAt: db.serverDate()
        }
      });
      
      updatedCount++;
    }
    
    console.log('[resetMonthlyPoints] 重置标记完成，共标记', updatedCount, '个用户');
    
    return {
      success: true,
      data: {
        updatedCount,
        currentMonth
      }
    };
    
  } catch (e) {
    console.error('[resetMonthlyPoints] error:', e);
    return { success: false, error: e.message || '重置标记失败' };
  }
};
