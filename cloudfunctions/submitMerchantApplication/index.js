const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { hallName, address, contactName, phone, location, photoUrls, licenseUrl } = event;

  if (!hallName || !hallName.trim()) {
    return { success: false, error: '请填写球房名称' };
  }
  if (!address || !address.trim()) {
    return { success: false, error: '请通过地图选择球房位置' };
  }
  if (!location || !location.longitude || !location.latitude) {
    return { success: false, error: '请通过地图选择球房位置' };
  }
  if (!contactName || !contactName.trim()) {
    return { success: false, error: '请填写负责人姓名' };
  }
  if (!phone || !phone.trim()) {
    return { success: false, error: '请填写联系电话' };
  }

  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phoneRegex.test(phone.trim())) {
    return { success: false, error: '手机号格式不正确' };
  }

  try {
    // 检查是否已有待审核或已通过的申请
    const existing = await db.collection('merchant-applications')
      .where({ hallName: hallName.trim(), address: address.trim() })
      .get();

    if (existing.data.length > 0) {
      const app = existing.data[0];
      if (app.status === 'approved') {
        return { success: false, error: '该球房已入驻，请联系管理员' };
      }
      if (app.status === 'pending') {
        return { success: false, error: '该球房已有待审核的申请，请耐心等待' };
      }
    }

    const result = await db.collection('merchant-applications').add({
      data: {
        hallName: hallName.trim(),
        address: address.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        location: location || null,
        photoUrls: photoUrls || [],
        licenseUrl: licenseUrl || '',
        applicantId: OPENID,
        status: 'pending',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });

    return {
      success: true,
      data: {
        applicationId: result._id,
        status: 'pending'
      }
    };
  } catch (e) {
    console.error('submitMerchantApplication error:', e);
    return { success: false, error: e.message || '提交失败，请重试' };
  }
};
