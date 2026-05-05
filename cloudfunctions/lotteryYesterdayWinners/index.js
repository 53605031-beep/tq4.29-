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

/** 在北京日历日上加减整数天，返回 YYYY-MM-DD */
function addLotteryCalendarDays(ymd, deltaDays) {
  const [y, mo, da] = ymd.split('-').map(Number);
  const noonUtcMs = Date.UTC(y, mo - 1, da, 4, 0, 0);
  return formatLotteryDate(new Date(noonUtcMs + deltaDays * 86400000));
}

exports.main = async (event, context) => {
  const venueId = event && event.venueId ? String(event.venueId).trim() : '';
  if (!venueId) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }

  const todaySh = formatLotteryDate(new Date());
  const yesterdayStr = addLotteryCalendarDays(todaySh, -1);

  try {
    const legacyNames = ['楚秉杰', '郑宇伯'];
    const winnersRes = await db
      .collection('draw-records')
      .where(
        _.and([
          { venueId },
          { date: yesterdayStr },
          _.or([{ isWinner: true }, { content: _.in(legacyNames) }])
        ])
      )
      .orderBy('drawTime', 'asc')
      .get();

    const winners = await Promise.all(winnersRes.data.map(async (w, idx) => {
      let userName = '神秘玩家';
      let userAvatar = '';
      try {
        const userRes = await db.collection('users').where({ userId: w.userId }).get();
        if (userRes.data.length > 0) {
          userName = userRes.data[0].nickName || '神秘玩家';
          userAvatar = userRes.data[0].avatarUrl || '';
        }
      } catch (e) {
        console.error('获取击打用户信息失败:', e);
      }

      const pl =
        (w.prizeLabel && String(w.prizeLabel).trim()) ||
        (w.content ? `击打「${w.content}」` : '中奖击打');

      return {
        rank: idx + 1,
        userId: w.userId,
        userName: userName,
        userAvatar: userAvatar,
        position: w.position,
        content: w.content,
        drawTime: w.drawTime,
        prizeLabel: pl
      };
    }));

    const avatarCloudIds = [];
    winners.forEach(w => {
      if (w.userAvatar && w.userAvatar.startsWith('cloud:')) avatarCloudIds.push(w.userAvatar);
    });

    if (avatarCloudIds.length > 0) {
      try {
        const uniqueIds = [...new Set(avatarCloudIds)];
        const urlRes = await cloud.getTempFileURL({ fileList: uniqueIds });
        if (urlRes && urlRes.fileList) {
          const cloudIdToUrl = {};
          urlRes.fileList.forEach(item => {
            cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
          });
          winners.forEach(w => {
            if (w.userAvatar && cloudIdToUrl[w.userAvatar]) {
              w.userAvatar = cloudIdToUrl[w.userAvatar];
            }
          });
        }
      } catch (urlErr) {
        console.error('[lotteryYesterdayWinners] 批量转换头像URL失败:', urlErr);
      }
    }

    return {
      success: true,
      data: {
        date: yesterdayStr,
        winners: winners
      }
    };

  } catch (e) {
    console.error('lotteryYesterdayWinners error:', e);
    return { success: false, error: e.message || '获取中奖名单失败' };
  }
};
