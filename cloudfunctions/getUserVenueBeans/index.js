const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  try {
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    if (userRes.data.length === 0) {
      return { success: false, error: '用户不存在' };
    }

    const user = userRes.data[0];
    const globalBeans = user.mintBeans || 0;
    const mintBeansByVenue = user.mintBeansByVenue || {};

    const venueIds = Object.keys(mintBeansByVenue).filter(
      venueId => (mintBeansByVenue[venueId] || 0) > 0
    );

    const venueDetails = [];
    if (venueIds.length > 0) {
      const venuesRes = await db.collection('venues').where({
        _id: db.command.in(venueIds)
      }).get();

      const venueMap = {};
      venuesRes.data.forEach(v => {
        venueMap[v._id] = v.name || '未知球房';
      });

      venueIds.forEach(venueId => {
        venueDetails.push({
          venueId: venueId,
          venueName: venueMap[venueId] || '未知球房',
          beans: mintBeansByVenue[venueId] || 0
        });
      });

      venueDetails.sort((a, b) => b.beans - a.beans);
    }

    return {
      success: true,
      data: {
        globalBeans: globalBeans,
        venueDetails: venueDetails,
        totalBeans: globalBeans + venueDetails.reduce((sum, v) => sum + v.beans, 0)
      }
    };
  } catch (e) {
    console.error('getUserVenueBeans error:', e);
    return { success: false, error: e.message || '获取明细失败' };
  }
};
