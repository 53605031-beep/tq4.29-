const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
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

function filterActiveSameDayVouchers(vouchers, todayStr, venueId) {
  const vid = String(venueId).trim();
  return (vouchers || []).filter((v) => {
    if (!v) return false;
    const sid =
      v.sourceVenueId != null && String(v.sourceVenueId).trim() !== ''
        ? String(v.sourceVenueId).trim()
        : '';
    if (sid && sid !== vid) return false;
    if (SAME_DAY_VOUCHER_TYPES.includes(v.type)) {
      if (!sid) return false;
      if (!v.validDate) return true;
      return v.validDate >= todayStr;
    }
    return true;
  });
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
  const venueId = event && event.venueId ? String(event.venueId).trim() : '';
  if (!venueId) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }

  const today = formatLotteryDate(new Date());
  const COOLDOWN_MS = 8 * 60 * 60 * 1000;

  try {
    // 获取用户信息（碎片数量、券包、积分）
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    let lotteryFragments = 0;
    let vouchers = [];
    let totalScore = 0;
    let mintBeans = 0;
    let mintBeansThisMonth = 0;

    if (userRes.data.length > 0) {
      const user = userRes.data[0];
      lotteryFragments = user.lotteryFragments || 0;
      vouchers = filterActiveSameDayVouchers(user.vouchers || [], today, venueId);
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

    // 获取今日抽奖记录（最多10条）
    const recordsRes = await db.collection('draw-records')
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
        today: records.map(r => ({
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
