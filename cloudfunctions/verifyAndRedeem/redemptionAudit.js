/**
 * 与仓库 `cloudfunctions/utils/redemptionAudit.js` 保持一致；须放在本函数目录内以便上传部署。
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
