const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    console.log('adminMetrics 云函数开始执行');
    
    // 1. 直接测试 users 集合
    console.log('查询 users 集合...');
    const userCountRes = await db.collection('users').count();
    console.log('users 集合计数结果:', userCountRes);
    
    // 2. 测试查询用户数据
    console.log('查询用户数据...');
    const userData = await db.collection('users').limit(3).get();
    console.log('用户数据:', userData);
    
    // 3. 基础统计数据
    const venueCountRes = await db.collection('venues').where({ status: 'active' }).count();
    const pendingMerchantRes = await db.collection('merchant-applications').where({ status: 'pending' }).count();
    const pendingVenueRes = await db.collection('venue-applications').where({ status: 'pending' }).count();
    
    // 3.1 待审核商品统计
    let pendingProductsCount = 0;
    try {
      const pendingProductsRes = await db.collection('products').where({ status: 'pending' }).count();
      pendingProductsCount = pendingProductsRes.total || 0;
      console.log('待审核商品统计成功:', { pendingProductsCount });
    } catch (productError) {
      console.error('待审核商品统计失败:', productError);
    }
    
    // 4. 启动次数统计（添加错误处理）
    let todayLaunches = 0;
    let totalLaunches = 0;
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayLaunchesRes = await db.collection('launch-logs')
        .where({ timestamp: _.gte(today) })
        .count();
      todayLaunches = todayLaunchesRes.total || 0;
      
      const totalLaunchesRes = await db.collection('launch-logs').count();
      totalLaunches = totalLaunchesRes.total || 0;
      console.log('启动次数统计成功:', { todayLaunches, totalLaunches });
    } catch (launchError) {
      console.error('启动次数统计失败:', launchError);
      // 即使启动次数统计失败，也继续执行
    }
    
    // 5. 简化的比赛统计
    let todayMatches = 0;
    try {
      const todayMatchRes = await db.collection('matches')
        .where({ status: 'completed' })
        .count();
      todayMatches = todayMatchRes.total || 0;
      console.log('比赛统计成功:', { todayMatches });
    } catch (matchError) {
      console.error('比赛统计失败:', matchError);
      // 即使比赛统计失败，也继续执行
    }

    const totalUsers = userCountRes.total || 0;
    console.log('最终 totalUsers:', totalUsers);

    const totalVenues = venueCountRes.total || 0;
    const pendingReviews = (pendingMerchantRes.total || 0) + (pendingVenueRes.total || 0);

    const result = {
      success: true,
      data: {
        totalUsers,
        totalVenues,
        pendingReviews,
        pendingMerchantApps: pendingMerchantRes.total || 0,
        pendingVenueApps: pendingVenueRes.total || 0,
        todayMatches,
        todayPoints: 0,
        todayLaunches,
        totalLaunches
      }
    };
    
    console.log('返回结果:', result);
    return result;
  } catch (e) {
    console.error('adminMetrics error:', e);
    // 即使出错也返回基本数据
    return {
      success: false,
      error: e.message || '获取统计数据失败',
      data: {
        totalUsers: 0,
        totalVenues: 0,
        pendingReviews: 0,
        pendingMerchantApps: 0,
        pendingVenueApps: 0,
        todayMatches: 0,
        todayPoints: 0,
        todayLaunches: 0,
        totalLaunches: 0
      }
    };
  }
};
