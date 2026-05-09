const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const { readVenueOperationalMetrics } = require('./venueMetrics');

/** 等价于 a ?? b（兼容无 ?? / ?. 的云函数编译环境） */
function nz(a, b) {
  return a !== undefined && a !== null ? a : b;
}

/**
 * action:
 *   getMyVenue       - 获取商家自己的球房
 *   update           - 修改球房信息
 *   getAllVenues     - 获取所有场地列表（管理员）
 *   updateVenueStatus - 更新场地状态（管理员）
 *   getVenueDetail   - 获取球房详情（管理员）
 *   adminRemoveMerchantVenue - 删除测试商家球房（仅管理员、仅 source=merchant）
 */
exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event;

  try {
    if (action === 'getMyVenue') {
      return await handleGetMyVenue(OPENID);
    }
    if (action === 'update') {
      return await handleUpdate(OPENID, event);
    }
    if (action === 'getAllVenues') {
      return await handleGetAllVenues();
    }
    if (action === 'getVenueDetail') {
      return await handleGetVenueDetail(OPENID, event);
    }
    if (action === 'getVenueDetailData') {
      return await handleGetVenueDetailData(OPENID, event);
    }
    if (action === 'initializeVenueStats') {
      return await handleInitializeVenueStats(OPENID, event);
    }
    if (action === 'updateVenueStatus') {
      return await handleUpdateVenueStatus(OPENID, event);
    }
    if (action === 'adminRemoveMerchantVenue') {
      return await handleAdminRemoveMerchantVenue(OPENID, event);
    }

    return { success: false, error: '未知操作' };
  } catch (e) {
    console.error('manageVenue error:', e);
    return { success: false, error: e.message || '操作失败' };
  }
};

// 获取商家自己的球房
async function handleGetMyVenue(OPENID) {
  const userRes = await db.collection('users')
    .where({ userId: OPENID })
    .limit(1)
    .get();

  if (userRes.data.length === 0) {
    return { success: false, error: '用户不存在，请重新登录' };
  }

  const user = userRes.data[0];
  
  if (!user.merchantVenueId) {
    return { success: false, error: '商家信息未完善，请重新申请入驻' };
  }

  try {
    const venueRes = await db.collection('venues').doc(user.merchantVenueId).get();
    
    if (!venueRes.data) {
      return { success: false, error: '球房信息不存在，请联系客服' };
    }

    const venue = venueRes.data;
    return {
      success: true,
      data: {
        id: venue._id,
        name: venue.name,
        address: venue.address,
        phone: venue.phone,
        openTime: venue.openTime || '09:00',
        closeTime: venue.closeTime || '23:00',
        sportType: venue.sportType || '台球',
        photoUrls: venue.photoUrls || [],
        tags: venue.tags || [],
        status: venue.status
      }
    };
  } catch (e) {
    console.error('Venue query failed:', e);
    return { success: false, error: '球房信息查询失败，请检查商家入驻状态' };
  }
}

// 获取所有场地列表（管理员）- 合并查询三个集合
async function handleGetAllVenues() {
  try {
    // 1. 查询商家入驻待审核申请
    const merchantApps = await db.collection('merchant-applications')
      .where({ status: 'pending' })
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();

    // 2. 查询玩家添加球房待审核申请
    const venueApps = await db.collection('venue-applications')
      .where({ status: 'pending' })
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();

    // 3. 查询所有已入驻球房
    const venuesRes = await db.collection('venues')
      .orderBy('createdAt', 'desc')
      .limit(200)
      .get();

    // 4. 统一格式合并
    const allItems = [];

    // 商家入驻申请
    merchantApps.data.forEach(app => {
      allItems.push({
        id: app._id,
        type: 'merchant_application',
        name: app.hallName || '未知球房',
        address: app.address || '',
        contactName: app.contactName || '',
        phone: app.phone || '',
        photoUrls: app.photoUrls || [],
        licenseUrl: app.licenseUrl || '',
        sportType: '台球',
        source: 'merchant',
        status: 'pending',
        createdAt: app.createdAt,
        updatedAt: app.updatedAt
      });
    });

    // 玩家添加球房申请
    venueApps.data.forEach(app => {
      allItems.push({
        id: app._id,
        type: 'venue_application',
        name: app.name || '未知球房',
        address: app.address || '',
        contactName: '',
        phone: app.phone || '',
        sportType: app.sportType || '台球',
        source: 'venue-add',
        status: 'pending',
        createdAt: app.createdAt,
        updatedAt: app.updatedAt
      });
    });

    // 已入驻/已下线球房（场次/完赛率统一走 stats，见 venueMetrics.js）
    venuesRes.data.forEach(v => {
      const metrics = readVenueOperationalMetrics(v);
      allItems.push({
        id: v._id,
        type: 'venue',
        name: v.name || '未知球房',
        address: v.address || '',
        contactName: v.contactName || '',
        phone: v.phone || '',
        source: v.source === 'venue_add' ? 'venue-add' : (v.source || 'venue-add'),
        status: v.status || 'active',
        approved: v.approved || false,
        matchCount: metrics.matchCount,
        completionRate: metrics.completionRate,
        joinDate: v.createdAt,
        openTime: v.openTime || '09:00',
        closeTime: v.closeTime || '23:00',
        sportType: v.sportType || '台球',
        createdAt: v.createdAt,
        updatedAt: v.updatedAt
      });
    });

    return { success: true, data: { list: allItems, total: allItems.length } };
  } catch (e) {
    console.error('getAllVenues error:', e);
    return { success: false, error: e.message || '获取场地列表失败' };
  }
}

// 获取球房详情（管理员）
async function handleGetVenueDetail(OPENID, event) {
  const { venueId } = event;

  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }

  const venueRes = await db.collection('venues').doc(venueId).get();
  if (!venueRes.data) {
    return { success: false, error: '球房不存在' };
  }

  const venue = venueRes.data;
  const metrics = readVenueOperationalMetrics(venue);
  return {
    success: true,
    data: {
      id: venue._id,
      name: venue.name || '未知球房',
      address: venue.address || '',
      contactName: venue.contactName || '',
      phone: venue.phone || '',
      photoUrls: venue.photoUrls || [],
      licenseUrl: venue.licenseUrl || '',
      source: venue.source === 'venue_add' ? 'venue-add' : (venue.source || 'venue-add'),
      status: venue.status || 'active',
      matchCount: metrics.matchCount,
      completionRate: metrics.completionRate,
      openTime: venue.openTime || '09:00',
      closeTime: venue.closeTime || '23:00',
      sportType: venue.sportType || '台球',
      createdAt: venue.createdAt,
      updatedAt: venue.updatedAt
    }
  };
}

// 获取球房详细数据（用于详情页）
async function handleGetVenueDetailData(OPENID, event) {
  const { venueId } = event;

  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }

  const venueRes = await db.collection('venues').doc(venueId).get();
  if (!venueRes.data) {
    return { success: false, error: '球房不存在' };
  }

  const venue = venueRes.data;
  const stats = venue.stats || {};
  const metrics = readVenueOperationalMetrics(venue);

  return {
    success: true,
    data: {
      id: venue._id,
      name: nz(venue.name, '未知球房'),
      status: nz(venue.status, 'active'),
      monthlyScore: nz(nz(stats.monthlyScore, venue.monthlyScore), 9.8),
      matchTotal: metrics.matchCount,
      matchTotalGrowth: nz(nz(stats.matchTotalGrowth, venue.matchTotalGrowth), 0),
      completionRate: metrics.completionRate,
      matchFrequency: nz(nz(stats.matchFrequency, venue.matchFrequency), 0),
      avgWaitTime: nz(nz(stats.avgWaitTime, venue.avgWaitTime), 0),
      responseRate: nz(nz(stats.responseRate, venue.responseRate), 0),
      mintBeanRate: nz(nz(stats.mintBeanRate, venue.mintBeanRate), 0),
      avgReputation: nz(nz(stats.avgReputation, venue.avgReputation), 0),
      weeklyRetention: nz(nz(stats.weeklyRetention, venue.weeklyRetention), null),
      adminName: nz(venue.adminName, '陈经理'),
      photoUrl: nz(venue.photoUrl, nz(venue.photoUrls && venue.photoUrls[0], ''))
    }
  };
}

// 更新场地状态（管理员）
async function handleUpdateVenueStatus(OPENID, event) {
  const { venueId, status, offlineReason } = event;

  if (!venueId) {
    return { success: false, error: '缺少场地ID' };
  }

  const validStatuses = ['active', 'inactive', 'closed'];
  if (!validStatuses.includes(status)) {
    return { success: false, error: '无效的状态值' };
  }

  const venueRes = await db.collection('venues').doc(venueId).get();
  if (!venueRes.data) {
    return { success: false, error: '场地不存在' };
  }

  const updateData = {
    status: status,
    updatedAt: db.serverDate(),
    lastStatusChangedBy: OPENID,
    lastStatusChangedAt: db.serverDate()
  };

  if (offlineReason) {
    updateData.offlineReason = offlineReason;
  } else if (status === 'active') {
    updateData.offlineReason = '';
  }

  await db.collection('venues').doc(venueId).update({ data: updateData });

  const statusMap = { active: '营业中', inactive: '已下线', closed: '已关闭' };
  return { success: true, data: { status, statusText: statusMap[status] } };
}

async function assertUserIsAdmin(OPENID) {
  const res = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (!res.data.length) {
    return { ok: false, error: '用户不存在' };
  }
  const user = res.data[0];
  if (user.role === 'admin' || user.isAdmin === true) {
    return { ok: true };
  }
  return { ok: false, error: '仅管理员可执行此操作' };
}

/**
 * 删除「商家入驻」测试球房：软删商品、解除商家身份、物理删除 venues；历史 matches 保留。
 */
async function handleAdminRemoveMerchantVenue(OPENID, event) {
  const admin = await assertUserIsAdmin(OPENID);
  if (!admin.ok) {
    return { success: false, error: admin.error };
  }

  const { venueId } = event;
  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }

  const venueRes = await db.collection('venues').doc(venueId).get();
  if (!venueRes.data) {
    return { success: false, error: '球房不存在' };
  }
  const venue = venueRes.data;
  if (venue.source !== 'merchant') {
    return {
      success: false,
      error: '仅可删除「商家入驻」来源的球房；玩家添加的球房请使用下线，勿物理删除'
    };
  }

  const activeRes = await db.collection('matches')
    .where({
      venueId,
      status: db.command.in(['recruiting', 'waiting', 'playing'])
    })
    .limit(1)
    .get();

  if (activeRes.data.length > 0) {
    return {
      success: false,
      error: '该球房仍有进行中的约局，请先结束或取消后再删除'
    };
  }

  try {
    await db.collection('products').where({ venueId }).update({
      data: {
        deleted: true,
        updatedAt: db.serverDate()
      }
    });
  } catch (e) {
    console.error('adminRemoveMerchantVenue products', e);
    return { success: false, error: '软删商品失败：' + (e.message || '请稍后重试') };
  }

  try {
    await db.collection('users').where({ merchantVenueId: venueId }).update({
      data: {
        isMerchant: false,
        merchantVenueId: '',
        merchantApplicationId: '',
        updatedAt: db.serverDate()
      }
    });
  } catch (e) {
    console.error('adminRemoveMerchantVenue users', e);
    return { success: false, error: '解除商家身份失败，已中止删除' };
  }

  try {
    await db.collection('venues').doc(venueId).remove();
  } catch (e) {
    console.error('adminRemoveMerchantVenue venue remove', e);
    return { success: false, error: e.message || '删除球房失败' };
  }

  return { success: true, data: { venueId } };
}

// 批量初始化已有球房的 stats 字段（管理员操作，一次性执行）
async function handleInitializeVenueStats(OPENID, event) {
  const { cloneDefaultVenueStats } = require('./venueMetrics');
  try {
    const res = await db.collection('venues').get();
    const venues = res.data || [];
    let updatedCount = 0;
    let skippedCount = 0;

    for (const venue of venues) {
      if (!venue.stats || venue.stats.matchTotal === undefined) {
        await db.collection('venues').doc(venue._id).update({
          data: {
            stats: cloneDefaultVenueStats(),
            updatedAt: db.serverDate()
          }
        });
        updatedCount++;
      } else {
        skippedCount++;
      }
    }

    return {
      success: true,
      data: {
        total: venues.length,
        updated: updatedCount,
        skipped: skippedCount,
        message: `共 ${venues.length} 个球房，初始化 ${updatedCount} 个，跳过 ${skippedCount} 个（已有 stats）`
      }
    };
  } catch (e) {
    console.error('initializeVenueStats error:', e);
    return { success: false, error: e.message || '初始化失败' };
  }
}

// 修改球房信息
async function handleUpdate(OPENID, event) {
  const { venueId, name, address, phone, openTime, closeTime, sportType, tags } = event;

  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }

  const venueRes = await db.collection('venues').doc(venueId).get();
  if (!venueRes.data) {
    return { success: false, error: '球房不存在' };
  }
  if (venueRes.data.applicantId !== OPENID) {
    return { success: false, error: '无权操作此球房' };
  }

  const updateData = { updatedAt: db.serverDate() };
  if (name !== undefined) updateData.name = name.trim();
  if (address !== undefined) updateData.address = address.trim();
  if (phone !== undefined) updateData.phone = phone.trim();
  if (openTime !== undefined) updateData.openTime = openTime;
  if (closeTime !== undefined) updateData.closeTime = closeTime;
  if (sportType !== undefined) updateData.sportType = sportType;
  if (tags !== undefined) updateData.tags = tags;

  await db.collection('venues').doc(venueId).update({ data: updateData });

  return { success: true };
}
