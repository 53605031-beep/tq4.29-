const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    // 并行查询各项统计数据
    const [
      userCountRes,
      venueCountRes,
      pendingMerchantRes,
      pendingVenueRes,
      todayMatchRes,
      todayPointsRes
    ] = await Promise.all([
      // 总用户数
      db.collection('users').count(),
      // 总入驻球房数
      db.collection('venues').where({ status: 'active' }).count(),
      // 待审核商家入驻申请数
      db.collection('merchant-applications').where({ status: 'pending' }).count(),
      // 待审核添加球房申请数
      db.collection('venue-applications').where({ status: 'pending' }).count(),
      // 今日完成比赛数
      (async () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return db.collection('matches')
          .where({
            status: 'completed',
            completedAt: _.gte(today)/*.and(_.lt(tomorrow))*/
          })
          .count();
      })(),
      // 今日交易积分（通过结算产生的积分变化总和，这里用已完成比赛的积分统计近似）
      (async () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return db.collection('matches')
          .where({
            status: 'completed',
            completedAt: _.gte(today)/*.and(_.lt(tomorrow))*/
          })
          .field({ totalPoints: true })
          .get();
      })()
    ]);

    const totalUsers = userCountRes.total || 0;
    const totalVenues = venueCountRes.total || 0;
    const pendingReviews = (pendingMerchantRes.total || 0) + (pendingVenueRes.total || 0);

    // 计算今日完成比赛数
    const todayMatches = todayMatchRes.total || 0;

    // 计算今日积分（所有已完成比赛的 totalPoints 总和）
    let todayPoints = 0;
    if (todayPointsRes && todayPointsRes.data) {
      todayPoints = todayPointsRes.data.reduce((sum, m) => sum + (m.totalPoints || 0), 0);
    }

    return {
      success: true,
      data: {
        totalUsers,
        totalVenues,
        pendingReviews,
        pendingMerchantApps: pendingMerchantRes.total || 0,
        pendingVenueApps: pendingVenueRes.total || 0,
        todayMatches,
        todayPoints
      }
    };
  } catch (e) {
    console.error('adminMetrics error:', e);
    return { success: false, error: e.message || '获取统计数据失败' };
  }
};
