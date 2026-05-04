const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const page = Math.max(1, parseInt(event && event.page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, parseInt(event && event.pageSize, 10) || 20));

  try {
    const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
    if (!userRes.data.length) {
      return { success: false, error: '用户不存在', code: 'NO_USER' };
    }
    const merchantVenueId = userRes.data[0].merchantVenueId;
    if (!merchantVenueId || String(merchantVenueId).trim() === '') {
      return { success: false, error: '非商家账号或未绑定球房', code: 'NOT_MERCHANT' };
    }
    const venueId = String(merchantVenueId).trim();

    const res = await db
      .collection('redemption-records')
      .where({ venueId })
      .orderBy('redeemedAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      success: true,
      data: {
        list: res.data || [],
        page,
        pageSize
      }
    };
  } catch (e) {
    console.error('[listMerchantRedemptions]', e);
    return { success: false, error: e.message || '查询失败' };
  }
};
