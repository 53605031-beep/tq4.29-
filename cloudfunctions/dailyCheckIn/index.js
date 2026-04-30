const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext();
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    const transaction = await db.startTransaction();
    try {
      const userRes = await transaction.collection('users').where({ userId: OPENID }).get();
      if (userRes.data.length === 0) {
        await transaction.rollback();
        return { success: false, error: '用户不存在' };
      }
      
      const user = userRes.data[0];
      const lastCheckInDate = user.lastCheckInDate || '';
      
      if (lastCheckInDate === today) {
        await transaction.rollback();
        return { success: false, error: '今日已签到' };
      }
      
      await transaction.collection('users').where({ userId: OPENID }).update({
        data: {
          mintBeans: db.command.inc(1),
          lastCheckInDate: today,
          updatedAt: db.serverDate()
        }
      });
      
      const updatedUserRes = await transaction.collection('users').where({ userId: OPENID }).get();
      const updatedUser = updatedUserRes.data[0];
      
      await transaction.commit();
      
      return {
        success: true,
        data: {
          mintBeans: updatedUser.mintBeans || 0,
          lastCheckInDate: today,
          reward: 1
        }
      };
      
    } catch (e) {
      await transaction.rollback();
      throw e;
    }
    
  } catch (e) {
    console.error('dailyCheckIn error:', e);
    return { success: false, error: e.message || '签到失败' };
  }
};
