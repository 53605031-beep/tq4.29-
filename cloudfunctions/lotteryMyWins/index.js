const crypto = require('crypto');
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const { getLotteryCooldownMs } = require('./lotteryCooldownMs.js');
const _ = db.command;

/** 抽奖业务日：按北京时间自然日，每天 0:00（北京时间）切换 */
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

function newVoucherId() {
  return 'v_' + crypto.randomBytes(12).toString('hex');
}

function isVoucherRedeemed(v) {
  if (!v) return true;
  if (v.redeemed === true) return true;
  if (v.status === 'redeemed') return true;
  return false;
}

function filterActiveSameDayVouchers(vouchers, todayStr, venueId) {
  const vid = String(venueId).trim();
  return (vouchers || []).filter((v) => {
    if (!v || isVoucherRedeemed(v)) return false;
    const sid =
      v.sourceVenueId != null && String(v.sourceVenueId).trim() !== ''
        ? String(v.sourceVenueId).trim()
        : '';
    if (sid && sid !== vid) return false;
    if (SAME_DAY_VOUCHER_TYPES.includes(v.type)) {
      if (!sid) return false;
      const until =
        v.validUntil != null && String(v.validUntil).length >= 10 ? String(v.validUntil).slice(0, 10) : '';
      if (until) {
        const start =
          v.validDate != null && String(v.validDate).length >= 10 ? String(v.validDate).slice(0, 10) : '';
        if (start) return todayStr >= start && todayStr <= until;
        return todayStr <= until;
      }
      if (!v.validDate) return true;
      return v.validDate >= todayStr;
    }
    return true;
  });
}

/** 全部门店：仍过滤已核销；发券类按 validDate / validUntil；其它保留 */
function filterActiveVouchersAllVenues(vouchers, todayStr) {
  return (vouchers || []).filter((v) => {
    if (!v || isVoucherRedeemed(v)) return false;
    if (SAME_DAY_VOUCHER_TYPES.includes(v.type)) {
      const until =
        v.validUntil != null && String(v.validUntil).length >= 10 ? String(v.validUntil).slice(0, 10) : '';
      if (until) {
        const start =
          v.validDate != null && String(v.validDate).length >= 10 ? String(v.validDate).slice(0, 10) : '';
        if (!start) return todayStr <= until;
        return todayStr >= start && todayStr <= until;
      }
      if (!v.validDate) return false;
      return v.validDate >= todayStr;
    }
    return true;
  });
}

async function ensureVoucherIdsPersisted(userId, vouchers) {
  const list = vouchers || [];
  let changed = false;
  const next = list.map((v) => {
    if (!v || v.voucherId) return v;
    changed = true;
    return { ...v, voucherId: newVoucherId() };
  });
  if (changed) {
    try {
      await db.collection('users').where({ userId }).update({
        data: { vouchers: next }
      });
    } catch (e) {
      console.error('lotteryMyWins ensureVoucherIds update failed', e);
    }
  }
  return next;
}

async function attachVenueNames(vouchers) {
  const ids = [
    ...new Set(
      (vouchers || [])
        .map((v) => (v && v.sourceVenueId ? String(v.sourceVenueId).trim() : ''))
        .filter(Boolean)
    )
  ];
  if (ids.length === 0) {
    return (vouchers || []).map((v) => ({
      ...v,
      sourceVenueName: v.sourceVenueName || ''
    }));
  }
  const nameMap = {};
  const chunkSize = 10;
  try {
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const res = await db
        .collection('venues')
        .where({
          _id: _.in(chunk)
        })
        .get();
      res.data.forEach((doc) => {
        nameMap[doc._id] = doc.name || '';
      });
    }
  } catch (e) {
    console.warn('lotteryMyWins attachVenueNames', e);
  }
  return (vouchers || []).map((v) => ({
    ...v,
    sourceVenueName: v.sourceVenueName || nameMap[v.sourceVenueId] || ''
  }));
}

/** 北京时间当前自然月的 yyyy-mm-dd 起止（用于 draw-records.date 区间） */
function shanghaiMonthDateRange() {
  const todayStr = formatLotteryDate(new Date());
  const [y, mo] = todayStr.split('-').map(Number);
  const start = `${y}-${String(mo).padStart(2, '0')}-01`;
  const lastDay = new Date(y, mo, 0).getDate();
  const end = `${y}-${String(mo).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  let venueId = event && event.venueId ? String(event.venueId).trim() : '';

  const voucherScope =
    event && event.voucherScope === 'all' ? 'all' : 'venue';

  const today = formatLotteryDate(new Date());

  try {
    const usersCollection = db.collection('users');
    const userRes = await usersCollection.where({ userId: OPENID }).get();

    if (!venueId && userRes.data.length > 0) {
      const p = userRes.data[0].lastSelectedVenueId;
      if (p != null && String(p).trim() !== '') {
        venueId = String(p).trim();
      }
    }
    if (!venueId) {
      return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
    }

    const COOLDOWN_MS = await getLotteryCooldownMs(db);
    let lotteryFragments = 0;
    let vouchers = [];
    let totalScore = 0;
    let mintBeans = 0;
    let mintBeansThisMonth = 0;

    if (userRes.data.length > 0) {
      const user = userRes.data[0];
      lotteryFragments = user.lotteryFragments || 0;
      const rawVouchers = await ensureVoucherIdsPersisted(OPENID, user.vouchers || []);
      if (voucherScope === 'all') {
        vouchers = filterActiveVouchersAllVenues(rawVouchers, today);
      } else {
        vouchers = filterActiveSameDayVouchers(rawVouchers, today, venueId);
      }
      vouchers = await attachVenueNames(vouchers);
      totalScore = user.totalScore || 0;
      const globalBeans = user.mintBeans || 0;
      const venueBeansTotal = user.mintBeansByVenue
        ? Object.values(user.mintBeansByVenue).reduce((sum, val) => sum + (val || 0), 0)
        : 0;
      mintBeans = globalBeans + venueBeansTotal;
    }

    const { start: monthStart, end: monthEnd } = shanghaiMonthDateRange();
    try {
      const mintMonthCount = await db
        .collection('draw-records')
        .where({
          userId: OPENID,
          venueId,
          prizeType: 'mint',
          date: _.gte(monthStart).and(_.lte(monthEnd))
        })
        .count();
      mintBeansThisMonth = mintMonthCount.total || 0;
    } catch (countErr) {
      console.warn('lotteryMyWins 统计本月抽奖薄荷豆失败', countErr);
    }

    const recordsRes = await db
      .collection('draw-records')
      .where({
        userId: OPENID,
        venueId,
        date: today
      })
      .orderBy('drawTime', 'desc')
      .limit(10)
      .get();

    const records = recordsRes.data;
    const lastDrawTime = records.length > 0 ? records[0].drawTime : null;

    let nextDrawTime = null;
    if (lastDrawTime) {
      nextDrawTime = new Date(new Date(lastDrawTime).getTime() + COOLDOWN_MS).toISOString();
    }

    return {
      success: true,
      data: {
        voucherScope,
        today: records.map((r) => ({
          position: r.position,
          content: r.content,
          prizeType: r.prizeType || 'point',
          prizeLabel: r.prizeLabel || '+1积分',
          isWinner: r.isWinner,
          drawTime: r.drawTime
        })),
        lastDrawTime,
        nextDrawTime,
        lotteryFragments,
        vouchers,
        totalScore,
        mintBeans,
        mintBeansThisMonth
      }
    };
  } catch (e) {
    console.error('lotteryMyWins error:', e);
    return { success: false, error: e.message || '获取抽奖记录失败' };
  }
};
