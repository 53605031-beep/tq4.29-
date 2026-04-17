const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { type, status, page = 1, pageSize = 20, myOnly = false } = event;

  try {
    const where = {};
    if (status) {
      where.status = status;
    }

    const skip = (page - 1) * pageSize;

    if (type === 'merchant') {
      // 只有明确要求查看当前用户申请时才加此限制（用于 merchant-entry 页面检查自己的申请）
      if (myOnly) {
        where.applicantId = OPENID;
      }
      const res = await db.collection('merchant-applications')
        .where(where)
        .orderBy('createdAt', 'desc')
        .skip(skip)
        .limit(pageSize)
        .get();

      const list = res.data.map(app => ({
        id: app._id,
        type: 'merchant',
        name: app.hallName,
        hallName: app.hallName,
        address: app.address,
        contactName: app.contactName,
        phone: app.phone,
        photoUrls: app.photoUrls || [],
        licenseUrl: app.licenseUrl || '',
        status: app.status,
        createdAt: app.createdAt
      }));

      return { success: true, data: { list, page, pageSize, hasMore: list.length === pageSize } };
    }

    if (type === 'venue') {
      const res = await db.collection('venue-applications')
        .where(where)
        .orderBy('createdAt', 'desc')
        .skip(skip)
        .limit(pageSize)
        .get();

      const list = res.data.map(app => ({
        id: app._id,
        type: 'venue',
        name: app.name,
        address: app.address,
        phone: app.phone,
        status: app.status,
        submittedBy: app.submittedBy,
        createdAt: app.createdAt
      }));

      return { success: true, data: { list, page, pageSize, hasMore: list.length === pageSize } };
    }

    return { success: false, error: '缺少类型参数' };
  } catch (e) {
    console.error('getMerchantApplications error:', e);
    return { success: false, error: e.message || '获取申请列表失败' };
  }
};
