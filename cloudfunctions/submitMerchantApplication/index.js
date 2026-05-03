const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/** 与小程序 utils/merchantAgreement.js 中 MERCHANT_AGREEMENT_VERSION 保持同步 */
const CURRENT_MERCHANT_AGREEMENT_VERSION = 'v1';

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { hallName, address, contactName, phone, location, photoUrls, licenseUrl, agreementVersion, agreementAcceptedAt } = event;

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

  if (!agreementVersion || agreementVersion !== CURRENT_MERCHANT_AGREEMENT_VERSION) {
    return { success: false, error: '请先阅读并同意最新版协议，或升级小程序后重试' };
  }
  if (!agreementAcceptedAt || typeof agreementAcceptedAt !== 'string' || !agreementAcceptedAt.trim()) {
    return { success: false, error: '请先勾选同意《商家入驻申请同意条款》后再提交' };
  }
  const acceptedMs = Date.parse(agreementAcceptedAt.trim());
  if (Number.isNaN(acceptedMs)) {
    return { success: false, error: '协议同意时间无效，请返回重新勾选提交' };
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
        agreementVersion: agreementVersion.trim(),
        agreementAcceptedAt: agreementAcceptedAt.trim(),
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
