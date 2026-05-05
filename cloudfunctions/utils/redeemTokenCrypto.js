/**
 * 核销短时凭证防篡改：HMAC-SHA256 绑定 tokenId、voucherId、发放店、过期时间、nonce。
 * 在微信云控制台为 **issueRedeemToken / verifyAndRedeem** 配置同名环境变量：
 *   REDEEM_TOKEN_HMAC_SECRET = 随机长字符串（勿提交到仓库）
 * 未配置时：仍签发 nonce / expiresAtMs，但不写有效签名（sigVersion=0），核销端不校验签名，兼容旧环境。
 *
 * 注意：微信上传云函数只打包各函数目录，**运行时代码以** `issueRedeemToken/redeemTokenCrypto.js`、
 * `verifyAndRedeem/redeemTokenCrypto.js` **为准**；改逻辑时请与本文件三处同步。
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

/**
 * @returns {boolean} false 表示明确校验失败（应拒绝核销）
 */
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
