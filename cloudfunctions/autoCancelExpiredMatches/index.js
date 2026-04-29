const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/**
 * 自动取消过期球局定时任务
 * 每天凌晨 2:00 执行
 * 将比赛时间已过 30 分钟、状态仍为 recruiting 的球局改为 cancelled
 */
exports.main = async (event, context) => {
  try {
    // 计算过期阈值（当前时间 - 30分钟，即超过当前时间 30 分钟就算过期）
    const expireThreshold = new Date(new Date().getTime() - 30 * 60 * 1000);
    const expireThresholdStr = `${expireThreshold.getFullYear()}-${String(expireThreshold.getMonth() + 1).padStart(2, '0')}-${String(expireThreshold.getDate()).padStart(2, '0')}T${String(expireThreshold.getHours()).padStart(2, '0')}:${String(expireThreshold.getMinutes()).padStart(2, '0')}:00`;

    // 查询过期招募球局
    const expiredMatches = await db.collection('matches')
      .where({
        status: 'recruiting',
        matchTime: db.command.lt(expireThresholdStr)
      })
      .get();

    if (expiredMatches.data.length === 0) {
      return {
        success: true,
        data: {
          cancelledCount: 0,
          message: '没有过期球局需要处理'
        }
      };
    }

    // 批量更新为已取消
    const ids = expiredMatches.data.map(m => m._id);
    
    for (const id of ids) {
      await db.collection('matches').doc(id).update({
        data: {
          status: 'cancelled',
          cancelledReason: '超时无人加入自动取消',
          cancelledAt: db.serverDate()
        }
      });
    }

    console.log(`自动取消 ${ids.length} 个过期球局`);

    return {
      success: true,
      data: {
        cancelledCount: ids.length,
        cancelledIds: ids,
        message: `成功取消 ${ids.length} 个过期球局`
      }
    };
  } catch (e) {
    console.error('autoCancelExpiredMatches error:', e);
    return {
      success: false,
      error: e.message || '自动取消过期球局失败'
    };
  }
};