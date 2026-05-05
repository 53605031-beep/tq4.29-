/**
 * 核销：解析扫码串 redeem:tokenId 或 7～10 位数字短码 → redeem-tokens
 * 校验 sourceVenueId === 商家 merchantVenueId；券未过期、未核销；写 redemption-records；operatorId=OPENID
 * 幂等：同 venueId+voucherId 已有成功流水则直接返回 ALREADY_REDEEMED
 *
 * 云库索引建议（控制台）：redemption-records — venueId + redeemedAt；redeem-tokens — tokenId、shortCode（可选）
 */
const crypto = require('crypto');
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const { verifyRedeemTokenPayload } = require('./redeemTokenCrypto.js');
const { writeRedemptionAudit } = require('./redemptionAudit.js');
const { httpsPostJson } = require('./httpsPostJson.js');

const LOTTERY_TZ = 'Asia/Shanghai';

function formatLotteryDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LOTTERY_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year').value;
  const m = parts.find((p) => p.type === 'month').value;
  const d = parts.find((p) => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

const SAME_DAY_VOUCHER_TYPES = ['grand', 'mid', 'discount', 'drink'];

function isVoucherRedeemed(v) {
  if (!v) return true;
  if (v.redeemed === true) return true;
  if (v.status === 'redeemed') return true;
  return false;
}

function voucherExpired(v, todayStr) {
  if (!v) return true;
  if (SAME_DAY_VOUCHER_TYPES.includes(v.type)) {
    const until =
      v.validUntil != null && String(v.validUntil).length >= 10 ? String(v.validUntil).slice(0, 10) : '';
    if (until) {
      return todayStr > until;
    }
    if (!v.validDate) return false;
    return todayStr > v.validDate;
  }
  return false;
}

async function getMerchantVenueId(OPENID) {
  const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (!userRes.data.length) return { error: '用户不存在', code: 'NO_USER' };
  const vid = userRes.data[0].merchantVenueId;
  if (!vid || String(vid).trim() === '') {
    return { error: '非商家账号或未绑定球房', code: 'NOT_MERCHANT' };
  }
  return { venueId: String(vid).trim() };
}

async function audit(OPENID, venueId, action, code, extra = {}) {
  await writeRedemptionAudit(db, {
    merchantOpenId: OPENID,
    venueId: venueId || '',
    action,
    code,
    voucherId: extra.voucherId != null ? String(extra.voucherId).trim() : '',
    tokenId: extra.tokenId != null ? String(extra.tokenId).trim() : '',
    channel: extra.channel || '',
    detail: extra.detail != null ? String(extra.detail).slice(0, 500) : ''
  });
}

async function loadPartnerRedemptionConfig(venueId) {
  try {
    const res = await db
      .collection('venue-redemption-config')
      .where({ venueId })
      .limit(1)
      .get();
    return res.data[0] || null;
  } catch (e) {
    return null;
  }
}

async function postPartnerWebhook(OPENID, venueId, cfg, payload) {
  const url = String(cfg.webhookUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return;
  const secret = String(cfg.webhookSecret || '').trim();
  const body = {
    event: 'voucher.redeemed',
    venueId,
    at: new Date().toISOString(),
    voucherId: payload.voucherId,
    userId: payload.userId,
    labelSnapshot: payload.labelSnapshot || '',
    typeSnapshot: payload.typeSnapshot || '',
    tokenId: payload.tokenId || ''
  };
  const raw = JSON.stringify(body);
  const headers = {};
  if (secret) {
    headers['X-Webhook-Signature'] = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  }
  try {
    const r = await httpsPostJson(url, raw, headers);
    const ok = r.statusCode >= 200 && r.statusCode < 300;
    await audit(OPENID, venueId, ok ? 'partner_webhook_ok' : 'partner_webhook_http', String(r.statusCode), {
      voucherId: payload.voucherId,
      tokenId: payload.tokenId,
      detail: (r.body || '').slice(0, 400)
    });
  } catch (e) {
    await audit(OPENID, venueId, 'partner_webhook_fail', 'WEBHOOK_ERROR', {
      voucherId: payload.voucherId,
      tokenId: payload.tokenId,
      detail: String(e.message || e).slice(0, 400)
    });
  }
}

function parseRedeemRaw(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return { tokenId: '', shortCode: '' };
  let tokenId = '';
  const lower = raw.toLowerCase();
  if (lower.startsWith('redeem:')) {
    tokenId = raw.slice(7).trim();
  } else {
    const m = raw.match(/redeem:([a-f0-9]+)/i);
    if (m) tokenId = m[1].trim();
  }
  const digits = raw.replace(/\s/g, '');
  const shortCode = /^\d{7,10}$/.test(digits) ? digits : '';
  return { tokenId, shortCode };
}

async function findActiveToken(db, rawInput) {
  const { tokenId, shortCode } = parseRedeemRaw(rawInput);
  if (!tokenId && !shortCode) return null;

  if (tokenId) {
    const res = await db.collection('redeem-tokens').where({ tokenId, used: false }).limit(1).get();
    if (res.data.length) return res.data[0];
  }

  if (shortCode) {
    const res = await db.collection('redeem-tokens').where({ shortCode, used: false }).limit(1).get();
    if (res.data.length) return res.data[0];
  }

  return null;
}

/** 不限 used，用于二次扫码时识别「本店已核销的同一条凭证」 */
async function findAnyTokenByInput(db, rawInput) {
  const { tokenId, shortCode } = parseRedeemRaw(rawInput);
  if (!tokenId && !shortCode) return null;

  if (tokenId) {
    const res = await db.collection('redeem-tokens').where({ tokenId }).limit(1).get();
    if (res.data.length) return res.data[0];
  }

  if (shortCode) {
    const res = await db.collection('redeem-tokens').where({ shortCode }).limit(1).get();
    if (res.data.length) return res.data[0];
  }

  return null;
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const raw = (event && event.raw != null ? String(event.raw) : '').trim();
  const channel =
    event && event.channel === 'manual_code' ? 'manual_code' : 'scan';

  if (!raw) {
    return { success: false, error: '请扫码或输入短码', code: 'BAD_REQUEST' };
  }

  const mv = await getMerchantVenueId(OPENID);
  if (mv.error) {
    return { success: false, error: mv.error, code: mv.code };
  }
  const venueId = mv.venueId;
  const todayStr = formatLotteryDate(new Date());

  try {
    const tokenDoc = await findActiveToken(db, raw);
    if (!tokenDoc) {
      const anyToken = await findAnyTokenByInput(db, raw);
      if (anyToken && anyToken.used === true) {
        if (anyToken.invalidatedReason === 'reissue') {
          return {
            success: false,
            error: '该码已失效，请让顾客重新打开去核销页',
            code: 'TOKEN_INVALIDATED'
          };
        }
        const uVen =
          anyToken.sourceVenueId != null ? String(anyToken.sourceVenueId).trim() : '';
        if (uVen && uVen !== venueId) {
          return {
            success: false,
            error: '该券不属于本店，无法在此核销',
            code: 'VENUE_MISMATCH'
          };
        }
        return {
          success: true,
          code: 'ALREADY_REDEEMED',
          data: {
            message: '该券已在本店核销，无需重复扫码',
            voucherId: anyToken.voucherId != null ? String(anyToken.voucherId).trim() : ''
          }
        };
      }
      await audit(OPENID, venueId, 'redeem_fail', 'TOKEN_NOT_FOUND', { detail: raw.slice(0, 120) });
      return { success: false, error: '无效或已使用的核销凭证', code: 'TOKEN_NOT_FOUND' };
    }

    if (!verifyRedeemTokenPayload(tokenDoc)) {
      await audit(OPENID, venueId, 'redeem_fail', 'TOKEN_SIGNATURE_INVALID', {
        tokenId: tokenDoc.tokenId,
        voucherId: tokenDoc.voucherId
      });
      return { success: false, error: '凭证校验失败', code: 'TOKEN_SIGNATURE_INVALID' };
    }

    const tokenVenue = tokenDoc.sourceVenueId != null ? String(tokenDoc.sourceVenueId).trim() : '';
    if (!tokenVenue || tokenVenue !== venueId) {
      await audit(OPENID, venueId, 'redeem_fail', 'VENUE_MISMATCH', {
        tokenId: tokenDoc.tokenId,
        voucherId: tokenDoc.voucherId,
        detail: `tokenVenue=${tokenVenue}`
      });
      return {
        success: false,
        error: '该券不属于本店，无法在此核销',
        code: 'VENUE_MISMATCH'
      };
    }

    const exp = tokenDoc.expiresAt ? new Date(tokenDoc.expiresAt) : null;
    if (exp && exp.getTime() < Date.now()) {
      await audit(OPENID, venueId, 'redeem_fail', 'TOKEN_EXPIRED', {
        tokenId: tokenDoc.tokenId,
        voucherId: tokenDoc.voucherId
      });
      return { success: false, error: '凭证已过期，请让用户重新出示', code: 'TOKEN_EXPIRED' };
    }

    const customerId = tokenDoc.userId;
    const voucherId = tokenDoc.voucherId != null ? String(tokenDoc.voucherId).trim() : '';
    if (!customerId || !voucherId) {
      await audit(OPENID, venueId, 'redeem_fail', 'BAD_TOKEN', { tokenId: tokenDoc.tokenId });
      return { success: false, error: '凭证数据不完整', code: 'BAD_TOKEN' };
    }

    const dup = await db
      .collection('redemption-records')
      .where({ venueId, voucherId })
      .limit(1)
      .get();
    if (dup.data.length > 0) {
      return {
        success: true,
        code: 'ALREADY_REDEEMED',
        data: { message: '该券已核销', voucherId }
      };
    }

    const custRes = await db.collection('users').where({ userId: customerId }).limit(1).get();
    if (!custRes.data.length) {
      await audit(OPENID, venueId, 'redeem_fail', 'CUSTOMER_NOT_FOUND', {
        voucherId,
        tokenId: tokenDoc.tokenId,
        userId: customerId
      });
      return { success: false, error: '用户不存在', code: 'CUSTOMER_NOT_FOUND' };
    }
    const customer = custRes.data[0];
    const vouchers = customer.vouchers || [];
    const vIdx = vouchers.findIndex((v) => v && String(v.voucherId).trim() === voucherId);
    if (vIdx < 0) {
      await audit(OPENID, venueId, 'redeem_fail', 'VOUCHER_NOT_FOUND', {
        voucherId,
        tokenId: tokenDoc.tokenId,
        userId: customerId
      });
      return { success: false, error: '未找到对应奖券', code: 'VOUCHER_NOT_FOUND' };
    }
    const voucher = vouchers[vIdx];
    if (isVoucherRedeemed(voucher)) {
      return {
        success: true,
        code: 'ALREADY_REDEEMED',
        data: { message: '该券已核销', voucherId }
      };
    }
    if (voucherExpired(voucher, todayStr)) {
      await audit(OPENID, venueId, 'redeem_fail', 'VOUCHER_EXPIRED', { voucherId, tokenId: tokenDoc.tokenId });
      return { success: false, error: '奖券已过期', code: 'VOUCHER_EXPIRED' };
    }
    const vSource =
      voucher.sourceVenueId != null ? String(voucher.sourceVenueId).trim() : '';
    if (vSource && vSource !== venueId) {
      await audit(OPENID, venueId, 'redeem_fail', 'SOURCE_VENUE_MISMATCH', {
        voucherId,
        tokenId: tokenDoc.tokenId,
        detail: `vSource=${vSource}`
      });
      return {
        success: false,
        error: '奖券发放门店与本店不一致，无法核销',
        code: 'SOURCE_VENUE_MISMATCH'
      };
    }

    const tokenDocId = tokenDoc._id;
    const claim = await db
      .collection('redeem-tokens')
      .where({ _id: tokenDocId, used: false })
      .update({
        data: {
          used: true,
          redeemedAt: db.serverDate(),
          redeemedByMerchantOpenId: OPENID
        }
      });

    if (!claim.stats || claim.stats.updated !== 1) {
      await audit(OPENID, venueId, 'redeem_fail', 'TOKEN_CONSUMED', { voucherId, tokenId: tokenDoc.tokenId });
      return { success: false, error: '凭证已被使用', code: 'TOKEN_CONSUMED' };
    }

    let vouchersPersisted = false;
    try {
      const nextVouchers = vouchers.map((v, i) =>
        i === vIdx
          ? {
              ...v,
              redeemed: true,
              status: 'redeemed',
              redeemedAt: db.serverDate(),
              redeemedAtVenueId: venueId
            }
          : v
      );
      await db
        .collection('users')
        .where({ userId: customerId })
        .update({ data: { vouchers: nextVouchers } });
      vouchersPersisted = true;

      await db.collection('redemption-records').add({
        data: {
          venueId,
          voucherId,
          userId: customerId,
          redeemedAt: db.serverDate(),
          operatorId: OPENID,
          channel,
          labelSnapshot: tokenDoc.labelSnapshot || voucher.label || '',
          typeSnapshot: tokenDoc.typeSnapshot || voucher.type || '',
          tokenId: tokenDoc.tokenId || '',
          shortCode: tokenDoc.shortCode || ''
        }
      });

      await audit(OPENID, venueId, 'redeem_success', 'OK', {
        voucherId,
        tokenId: tokenDoc.tokenId,
        userId: customerId,
        channel
      });

      const partnerCfg = await loadPartnerRedemptionConfig(venueId);
      if (partnerCfg && partnerCfg.partnerEnabled) {
        await postPartnerWebhook(OPENID, venueId, partnerCfg, {
          voucherId,
          userId: customerId,
          labelSnapshot: tokenDoc.labelSnapshot || voucher.label || '',
          typeSnapshot: tokenDoc.typeSnapshot || voucher.type || '',
          tokenId: tokenDoc.tokenId || ''
        });
      }
    } catch (innerErr) {
      console.error('[verifyAndRedeem] post-claim failed, try revert user+token', innerErr);
      if (vouchersPersisted) {
        try {
          await db
            .collection('users')
            .where({ userId: customerId })
            .update({ data: { vouchers } });
        } catch (revertUserErr) {
          console.error('[verifyAndRedeem] revert vouchers failed', revertUserErr);
        }
      }
      try {
        await db.collection('redeem-tokens').doc(tokenDocId).update({
          data: {
            used: false,
            redeemedAt: _.remove(),
            redeemedByMerchantOpenId: _.remove()
          }
        });
      } catch (revertErr) {
        console.error('[verifyAndRedeem] revert token failed', revertErr);
      }
      throw innerErr;
    }

    return {
      success: true,
      code: 'OK',
      data: {
        voucherId,
        labelSnapshot: tokenDoc.labelSnapshot || voucher.label || ''
      }
    };
  } catch (e) {
    console.error('[verifyAndRedeem] error:', e);
    return { success: false, error: e.message || '核销失败', code: 'SERVER_ERROR' };
  }
};
