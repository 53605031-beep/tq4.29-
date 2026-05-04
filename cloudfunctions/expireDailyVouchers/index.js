const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

const LOTTERY_TZ = 'Asia/Shanghai';
const SAME_DAY_TYPES = ['grand', 'mid', 'discount', 'drink'];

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

function keepVoucher(v, todayStr) {
  if (!v) return false;
  if (!SAME_DAY_TYPES.includes(v.type)) return true;
  const until =
    v.validUntil != null && String(v.validUntil).length >= 10 ? String(v.validUntil).slice(0, 10) : '';
  if (until) {
    return todayStr <= until;
  }
  if (!v.validDate) return true;
  return v.validDate >= todayStr;
}

/**
 * 每日北京时间 0:10 触发：从 users.vouchers 移除已过「当日」的四类券。
 */
exports.main = async (event, context) => {
  const todayStr = formatLotteryDate(new Date());
  let lastId = null;
  let usersUpdated = 0;
  let vouchersRemoved = 0;
  const batchSize = 200;
  const maxRounds = 500;

  try {
    for (let round = 0; round < maxRounds; round += 1) {
      let query = db.collection('users').orderBy('_id', 'asc').limit(batchSize);
      if (lastId) {
        query = query.where({ _id: _.gt(lastId) });
      }
      const { data } = await query.get();
      if (!data.length) break;

      for (const user of data) {
        lastId = user._id;
        const list = user.vouchers || [];
        if (!list.length) continue;
        const next = list.filter((v) => keepVoucher(v, todayStr));
        if (next.length !== list.length) {
          await db
            .collection('users')
            .doc(user._id)
            .update({
              data: {
                vouchers: next,
                updatedAt: db.serverDate()
              }
            });
          usersUpdated += 1;
          vouchersRemoved += list.length - next.length;
        }
      }

      if (data.length < batchSize) break;
    }

    return {
      success: true,
      data: {
        todayStr,
        usersUpdated,
        vouchersRemoved
      }
    };
  } catch (e) {
    console.error('expireDailyVouchers error:', e);
    return { success: false, error: e.message || '清理失败' };
  }
};
