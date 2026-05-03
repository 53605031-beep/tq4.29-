const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { name, address, latitude, longitude, sportType, autoApproved } = event;

  if (!address || !address.trim()) {
    return { success: false, error: '请选择球房位置' };
  }

  try {
    // 检查是否已存在相同名称的球房
    const existingVenue = await db.collection('venues').where({
      name: (name || '').trim()
    }).get();

    if (existingVenue.data && existingVenue.data.length > 0) {
      return { success: false, error: `球房「${(name || '').trim()}」已存在，请直接选择使用` };
    }

    // autoApproved 为 true 时，直接通过
    const status = autoApproved ? 'approved' : 'pending';

    const venueData = {
      name: (name || '').trim(),
      address: address.trim(),
      sportType: sportType || '台球',
      applicantId: OPENID,
      submittedBy: 'add-venue',
      status: status,
      location: (longitude && latitude) ? {
        longitude: parseFloat(longitude),
        latitude: parseFloat(latitude)
      } : null,
      createdAt: db.serverDate(),
      updatedAt: db.serverDate()
    };

    const result = await db.collection('venue-applications').add({
      data: venueData
    });

    // 如果是自动审核通过，同时在 venues 集合中创建记录
    if (autoApproved) {
      // 默认 stats 与 manageVenue/venueMetrics.js 中 cloneDefaultVenueStats 保持一致（便于列表/详情统一读 stats）
      await db.collection('venues').add({
        data: {
          name: venueData.name,
          address: venueData.address,
          sportType: venueData.sportType,
          location: venueData.location,
          ownerId: OPENID,
          applicantId: OPENID,
          applicationId: result._id,
          source: 'venue_add',
          status: 'active',
          approved: true,
          approvedAt: db.serverDate(),
          approvedBy: OPENID,
          stats: {
            matchesPlayed: 0,
            matchTotal: 0,
            matchTotalGrowth: 0,
            completionRate: 0,
            matchFrequency: 0,
            avgWaitTime: 0,
            responseRate: 0,
            mintBeanRate: 0,
            avgReputation: 0,
            weeklyRetention: [0, 0, 0, 0]
          },
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      });
    }

    return {
      success: true,
      data: {
        applicationId: result._id,
        status: status,
        autoApproved: !!autoApproved
      }
    };
  } catch (e) {
    console.error('addVenue error:', e);
    return { success: false, error: e.message || '添加失败，请重试' };
  }
};
