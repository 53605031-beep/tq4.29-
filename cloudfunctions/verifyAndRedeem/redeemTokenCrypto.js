/**
 * 与仓库 `cloudfunctions/utils/redeemTokenCrypto.js` 保持一致；须放在本函数目录内以便上传部署。
 */
const crypto = require('crypto');

function getRedeemHmacSecret() {
  return String(process.env.REDEEM_TOKEN_HMAC_SECRET || '').trim();
}

function buildCanonical({ tokenId, voucherId, sourceVenueId, expiresAtMs, nonce }) {
  const vid = voucherId != null ? String(voucherId).trim() : '';
  const sv = sourceVenueId != null ? String(sourceVenueId).trim() : '';
  const ms = Number(expiresAtMs);
  const n = nonce != null ? String(nonce).trim() : '';
  return [String(tokenId || '').trim(), vid, sv, Number.isFinite(ms) ? String(ms) : '', n].join('|');
}

function signRedeemTokenPayload(parts) {
  const secret = getRedeemHmacSecret();
  if (!secret) {
    return { payloadSig: '', sigVersion: 0 };
  }
  const canonical = buildCanonical(parts);
  const payloadSig = crypto.createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
  return { payloadSig, sigVersion: 1 };
}

function verifyRedeemTokenPayload(doc) {
  const secret = getRedeemHmacSecret();
  if (!secret) return true;
  if (!doc || doc.sigVersion !== 1 || !doc.payloadSig) {
    return true;
  }
  const expiresAtMs =
    doc.expiresAtMs != null && Number.isFinite(Number(doc.expiresAtMs))
      ? Number(doc.expiresAtMs)
      : doc.expiresAt
        ? new Date(doc.expiresAt).getTime()
        : NaN;
  const expected = signRedeemTokenPayload({
    tokenId: doc.tokenId,
    voucherId: doc.voucherId,
    sourceVenueId: doc.sourceVenueId,
    expiresAtMs,
    nonce: doc.nonce
  }).payloadSig;
  try {
    const a = Buffer.from(String(doc.payloadSig), 'hex');
    const b = Buffer.from(String(expected), 'hex');
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch (e) {
    return false;
  }
}

module.exports = {
  signRedeemTokenPayload,
  verifyRedeemTokenPayload,
  getRedeemHmacSecret
};
