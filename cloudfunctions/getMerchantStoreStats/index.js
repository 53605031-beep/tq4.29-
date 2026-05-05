/**
 * 店内数据（只读）：当日/近7日抽奖次数、核销笔数、当日奖池是否已生成
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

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

function lastNDistinctLotteryDates(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(formatLotteryDate(new Date(Date.now() - i * 86400000)));
  }
  return out;
}

function beijingDayBoundsUtc(dateStr) {
  const start = new Date(`${dateStr}T00:00:00+08:00`);
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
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

exports.main = async () => {
  const { OPENID } = cloud.getWXContext();

  try {
    const mv = await getMerchantVenueId(OPENID);
    if (mv.error) {
      return { success: false, error: mv.error, code: mv.code };
    }
    const { venueId } = mv;
    const todayStr = formatLotteryDate(new Date());
    const dates7 = lastNDistinctLotteryDates(7);

    const [drawToday, draw7, redeemToday, redeem7, poolCount] = await Promise.all([
      db.collection('draw-records').where({ venueId, date: todayStr }).count(),
      db.collection('draw-records').where({ venueId, date: _.in(dates7) }).count(),
      (async () => {
        const { start, end } = beijingDayBoundsUtc(todayStr);
        try {
          return await db
            .collection('redemption-records')
            .where({
              venueId,
              redeemedAt: _.gte(start).and(_.lt(end))
            })
            .count();
        } catch (e) {
          if (String(e.message || '').includes('not exist') || String(e).includes('-502005')) {
            return { total: 0 };
          }
          throw e;
        }
      })(),
      (async () => {
        const start7 = beijingDayBoundsUtc(dates7[dates7.length - 1]).start;
        try {
          return await db
            .collection('redemption-records')
            .where({
              venueId,
              redeemedAt: _.gte(start7)
            })
            .count();
        } catch (e) {
          if (String(e.message || '').includes('not exist') || String(e).includes('-502005')) {
            return { total: 0 };
          }
          throw e;
        }
      })(),
      db.collection('card-status').where({ venueId, date: todayStr }).count()
    ]);

    const poolExists = (poolCount.total || 0) > 0;
    let poolFirstCreatedAt = null;
    if (poolExists) {
      try {
        const firstRes = await db
          .collection('card-status')
          .where({ venueId, date: todayStr })
          .orderBy('position', 'asc')
          .limit(1)
          .get();
        const doc = firstRes.data && firstRes.data[0];
        if (doc && doc.createdAt != null) {
          poolFirstCreatedAt = doc.createdAt;
        }
      } catch (e0) {
        console.warn('[getMerchantStoreStats] poolFirstCreatedAt', e0);
      }
    }

    return {
      success: true,
      data: {
        lotteryDate: todayStr,
        drawCountToday: drawToday.total || 0,
        drawCountLast7Days: draw7.total || 0,
        redeemCountToday: redeemToday.total || 0,
        redeemCountLast7Days: redeem7.total || 0,
        poolExists,
        poolCardCount: poolCount.total || 0,
        poolFirstCreatedAt
      }
    };
  } catch (e) {
    console.error('[getMerchantStoreStats]', e);
    return { success: false, error: e.message || '查询失败', code: 'SERVER_ERROR' };
  }
};
