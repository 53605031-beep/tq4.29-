const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/**
 * action:
 *   getMyVenue  - 获取商家自己的球房
 *   update      - 修改球房信息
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

    return { success: false, error: '未知操作' };
  } catch (e) {
    console.error('manageVenue error:', e);
    return { success: false, error: e.message || '操作失败' };
  }
};

// 获取商家自己的球房
async function handleGetMyVenue(OPENID) {
  const res = await db.collection('venues')
    .where({ applicantId: OPENID, approved: true })
    .limit(1)
    .get();

  if (res.data.length === 0) {
    return { success: false, error: '未找到已审核通过的球房' };
  }

  const venue = res.data[0];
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
