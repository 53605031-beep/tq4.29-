/**
 * 门店合作方核销配置：集合 venue-redemption-config（每店一条或按 venueId 查询）
 * action: get | save
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

async function getMerchantVenueId(OPENID) {
  const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (!userRes.data.length) return { error: '用户不存在', code: 'NO_USER' };
  const vid = userRes.data[0].merchantVenueId;
  if (!vid || String(vid).trim() === '') {
    return { error: '非商家账号或未绑定球房', code: 'NOT_MERCHANT' };
  }
  return { venueId: String(vid).trim() };
}

function isMissingCollection(err) {
  if (!err) return false;
  if (err.errCode === -502005) return true;
  const s = String(err.message || err.errMsg || err || '');
  return s.includes('-502005') || s.includes('not exist') || s.includes('NOT_EXIST');
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const action = event && event.action ? String(event.action) : 'get';

  const mv = await getMerchantVenueId(OPENID);
  if (mv.error) {
    return { success: false, error: mv.error, code: mv.code };
  }
  const { venueId } = mv;

  try {
    if (action === 'get') {
      let doc = null;
      try {
        const res = await db.collection('venue-redemption-config').where({ venueId }).limit(1).get();
        doc = res.data[0] || null;
      } catch (e) {
        if (!isMissingCollection(e)) throw e;
      }
      return {
        success: true,
        data: {
          venueId,
          partnerEnabled: !!(doc && doc.partnerEnabled),
          webhookUrl: (doc && doc.webhookUrl) || '',
          hasWebhookSecret: !!(doc && doc.webhookSecret)
        }
      };
    }

    if (action === 'save') {
      const partnerEnabled = !!(event && event.partnerEnabled);
      const webhookUrl = event && event.webhookUrl != null ? String(event.webhookUrl).trim().slice(0, 800) : '';
      const webhookSecret =
        event && event.webhookSecret != null ? String(event.webhookSecret).trim() : '';
      const clearWebhookSecret = !!(event && event.clearWebhookSecret);

      if (webhookUrl && !/^https?:\/\//i.test(webhookUrl)) {
        return { success: false, error: 'Webhook 须为 http(s) 完整 URL', code: 'BAD_URL' };
      }

      let existing = null;
      try {
        const ex = await db.collection('venue-redemption-config').where({ venueId }).limit(1).get();
        existing = ex.data[0] || null;
      } catch (e) {
        if (!isMissingCollection(e)) throw e;
      }

      const data = {
        venueId,
        partnerEnabled,
        webhookUrl,
        updatedAt: db.serverDate()
      };

      if (webhookSecret) {
        data.webhookSecret = webhookSecret;
      } else if (clearWebhookSecret && existing) {
        data.webhookSecret = _.remove();
      }

      if (existing && existing._id) {
        await db.collection('venue-redemption-config').doc(existing._id).update({ data });
      } else {
        await db.collection('venue-redemption-config').add({ data });
      }

      return { success: true, data: { venueId, partnerEnabled, webhookUrl } };
    }

    return { success: false, error: '未知 action', code: 'BAD_REQUEST' };
  } catch (e) {
    console.error('[manageVenueRedemptionConfig]', e);
    return { success: false, error: e.message || '保存失败', code: 'SERVER_ERROR' };
  }
};
