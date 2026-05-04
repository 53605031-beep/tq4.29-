/**
 * 抽奖冷却毫秒数：默认 8 小时。
 * 测试：集合 lottery-runtime-config，文档建议 _id = default，字段 cooldownMs（数字或可解析为数字的字符串，单位毫秒）。
 * 合法范围 10s～8h；未配置则 8h。若未建 _id=default 的文档，会尝试读该集合内第一条含 cooldownMs 的记录（仅便于测试）。
 */
const DEFAULT_MS = 8 * 60 * 60 * 1000;
const MIN_MS = 10 * 1000;
const MAX_MS = 8 * 60 * 60 * 1000;

function isCollectionMissingError(err) {
  if (!err) return false;
  if (err.errCode === -502005) return true;
  const msg = String(err.message || err.errMsg || err || '');
  return (
    msg.includes('-502005') ||
    msg.includes('not exist') ||
    msg.includes('NOT_EXIST') ||
    msg.includes('ResourceNotFound') ||
    msg.includes('Db or Table not exist')
  );
}

function parseCooldownDoc(doc) {
  if (!doc || doc.cooldownMs == null || doc.cooldownMs === '') return null;
  const ms = Number(doc.cooldownMs);
  if (!Number.isFinite(ms)) return null;
  const v = Math.floor(ms);
  if (v < MIN_MS || v > MAX_MS) return null;
  return v;
}

async function getLotteryCooldownMs(db) {
  try {
    const r = await db.collection('lottery-runtime-config').doc('default').get();
    const fromDoc = parseCooldownDoc(r.data);
    if (fromDoc != null) return fromDoc;
  } catch (e) {
    if (!isCollectionMissingError(e)) {
      console.warn('[getLotteryCooldownMs] doc(default)', e);
    }
  }

  try {
    const alt = await db.collection('lottery-runtime-config').limit(1).get();
    if (alt.data && alt.data.length >= 1) {
      const fromAlt = parseCooldownDoc(alt.data[0]);
      if (fromAlt != null) {
        console.warn(
          '[getLotteryCooldownMs] 使用 lottery-runtime-config 首条记录，建议将配置文档 _id 改为 default:',
          alt.data[0]._id
        );
        return fromAlt;
      }
    }
  } catch (e2) {
    if (!isCollectionMissingError(e2)) {
      console.warn('[getLotteryCooldownMs] fallback list', e2);
    }
  }

  return DEFAULT_MS;
}

module.exports = {
  getLotteryCooldownMs,
  DEFAULT_COOLDOWN_MS: DEFAULT_MS
};
