/**
 * 核销审计：仅云函数写入。集合 redemption-audit-log（需在控制台创建；不存在时静默跳过）。
 */

function isMissingCollection(err) {
  if (!err) return false;
  if (err.errCode === -502005) return true;
  const s = String(err.message || err.errMsg || err || '');
  return s.includes('-502005') || s.includes('not exist') || s.includes('NOT_EXIST');
}

async function writeRedemptionAudit(db, row) {
  try {
    await db.collection('redemption-audit-log').add({
      data: {
        ...row,
        createdAt: db.serverDate()
      }
    });
  } catch (e) {
    if (isMissingCollection(e)) {
      console.warn('[redemptionAudit] 集合 redemption-audit-log 未创建，跳过审计写入');
      return;
    }
    console.warn('[redemptionAudit] 写入失败', e);
  }
}

module.exports = {
  writeRedemptionAudit
};
