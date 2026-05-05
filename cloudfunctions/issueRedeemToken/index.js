const crypto = require('crypto');
const cloud = require('wx-server-sdk');
const QRCode = require('qrcode');
const { signRedeemTokenPayload } = require('./redeemTokenCrypto.js');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const TOKEN_TTL_MS = 15 * 60 * 1000;

function isCollectionMissingError(err) {
  if (!err) return false;
  if (err.errCode === -502005) return true;
  const msg = String(err.message || err.errMsg || '');
  return (
    msg.includes('-502005') ||
    msg.includes('not exist') ||
    msg.includes('NOT_EXIST') ||
    msg.includes('ResourceNotFound')
  );
}

function randomTokenId() {
  return crypto.randomBytes(16).toString('hex');
}

function randomNonce() {
  return crypto.randomBytes(12).toString('hex');
}

async function invalidatePreviousTokens(userId, voucherId) {
  try {
    await db
      .collection('redeem-tokens')
      .where({
        userId,
        voucherId,
        used: false
      })
      .update({
        data: {
          used: true,
          invalidatedAt: db.serverDate(),
          invalidatedReason: 'reissue'
        }
      });
  } catch (e) {
    if (isCollectionMissingError(e)) {
      console.log('[issueRedeemToken] redeem-tokens 集合尚未创建，跳过作废旧凭证');
      return;
    }
    throw e;
  }
}

async function genUniqueShortCode() {
  for (let attempt = 0; attempt < 12; attempt++) {
    const code = String(Math.floor(10000000 + Math.random() * 90000000));
    try {
      const hit = await db
        .collection('redeem-tokens')
        .where({
          shortCode: code,
          used: false
        })
        .count();
      if ((hit.total || 0) === 0) return code;
    } catch (e) {
      if (isCollectionMissingError(e)) {
        return code;
      }
      console.warn('issueRedeemToken shortCode check', e);
    }
  }
  return `R${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 10)}`;
}

function isVoucherRedeemed(v) {
  if (!v) return true;
  if (v.redeemed === true) return true;
  if (v.status === 'redeemed') return true;
  return false;
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const voucherId = event && event.voucherId ? String(event.voucherId).trim() : '';
  if (!voucherId) {
    return { success: false, error: '缺少券标识', code: 'BAD_REQUEST' };
  }

  try {
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    if (!userRes.data.length) {
      return { success: false, error: '用户不存在', code: 'NO_USER' };
    }
    const user = userRes.data[0];
    const vouchers = user.vouchers || [];
    const idx = vouchers.findIndex((v) => v && String(v.voucherId).trim() === voucherId);
    if (idx < 0) {
      return { success: false, error: '未找到该券', code: 'VOUCHER_NOT_FOUND' };
    }
    const voucher = vouchers[idx];
    if (isVoucherRedeemed(voucher)) {
      return { success: false, error: '该券已核销', code: 'ALREADY_REDEEMED' };
    }

    let sourceVenueId =
      voucher.sourceVenueId != null && String(voucher.sourceVenueId).trim() !== ''
        ? String(voucher.sourceVenueId).trim()
        : '';
    const clientVenueId =
      event && event.venueId != null && String(event.venueId).trim() !== ''
        ? String(event.venueId).trim()
        : '';

    if (!sourceVenueId) {
      if (!clientVenueId) {
        return {
          success: false,
          error: '券缺少发放门店，请在宝库选好主场后再试',
          code: 'NO_SOURCE_VENUE'
        };
      }
      sourceVenueId = clientVenueId;
      try {
        const patched = vouchers.map((v, i) =>
          i === idx ? { ...v, sourceVenueId: clientVenueId } : v
        );
        await db.collection('users').where({ userId: OPENID }).update({
          data: { vouchers: patched }
        });
      } catch (patchErr) {
        console.warn('[issueRedeemToken] 回填 sourceVenueId 失败（仍继续签发）', patchErr);
      }
    } else if (clientVenueId && clientVenueId !== sourceVenueId) {
      // 券上已有真源发放店：以券为准，忽略与当前主场不一致的入参
    }

    const now = Date.now();
    const expiresAt = new Date(now + TOKEN_TTL_MS);
    const expiresAtMs = expiresAt.getTime();

    await invalidatePreviousTokens(OPENID, voucherId);

    const tokenId = randomTokenId();
    const nonce = randomNonce();
    const shortCode = await genUniqueShortCode();
    const qrPayload = `redeem:${tokenId}`;
    const { payloadSig, sigVersion } = signRedeemTokenPayload({
      tokenId,
      voucherId,
      sourceVenueId,
      expiresAtMs,
      nonce
    });

    await db.collection('redeem-tokens').add({
      data: {
        tokenId,
        nonce,
        expiresAtMs,
        payloadSig,
        sigVersion,
        userId: OPENID,
        voucherId,
        sourceVenueId,
        labelSnapshot: voucher.label || '',
        typeSnapshot: voucher.type || '',
        shortCode,
        qrPayload,
        used: false,
        expiresAt,
        createdAt: db.serverDate()
      }
    });

    let qrImageBase64 = '';
    try {
      qrImageBase64 = await QRCode.toDataURL(qrPayload, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 240,
        color: { dark: '#1a365dff', light: '#ffffffff' }
      });
    } catch (qrErr) {
      console.error('issueRedeemToken QR generate', qrErr);
    }

    return {
      success: true,
      data: {
        tokenId,
        shortCode,
        qrPayload,
        qrImageBase64,
        expiresAt: expiresAt.toISOString(),
        ttlMinutes: Math.floor(TOKEN_TTL_MS / 60000),
        labelSnapshot: voucher.label || '',
        sourceVenueId
      }
    };
  } catch (e) {
    console.error('issueRedeemToken error:', e);
    return { success: false, error: e.message || '签发失败' };
  }
};
