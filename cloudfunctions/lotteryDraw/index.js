const crypto = require('crypto');
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const { getLotteryCooldownMs } = require('./lotteryCooldownMs.js');
const { accountingPrizeType } = require('./prizeEffectMap.js');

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

/** 与积分赛一致：积分卡 / 大奖档 同时加 totalScore 与个人中心「本月积分」 */
function ladderPointsDelta(prizeType) {
  if (prizeType === 'point' || prizeType === 'grand' || prizeType === 'mid') return 1;
  return 0;
}

function newVoucherId() {
  return 'v_' + crypto.randomBytes(12).toString('hex');
}

/** 北京日历日 + delta（自然日，可为负） */
function addLotteryCalendarDays(ymd, deltaDays) {
  const s = String(ymd || '').slice(0, 10);
  const t = new Date(`${s}T12:00:00+08:00`);
  if (Number.isNaN(t.getTime())) return s;
  t.setDate(t.getDate() + deltaDays);
  return formatLotteryDate(t);
}

/**
 * 发券类：按卡上的 validityPolicy 写入 validDate / validUntil，供核销与定时清理
 * validity_same_day：仅业务当日；relative：领取当日起 N 个自然日（含领取日）
 */
function buildLotteryVoucher(venueId, type, labelText, db, card) {
  const validDate = formatLotteryDate(new Date());
  const policy =
    card && card.validityPolicy === 'validity_relative_days' ? 'validity_relative_days' : 'validity_same_day';
  let label = labelText || '';

  if (policy === 'validity_same_day') {
    if (label && !label.includes('当日有效')) {
      label = `${label}（当日有效）`;
    }
    return {
      voucherId: newVoucherId(),
      type,
      label,
      validDate,
      validityPolicy: 'validity_same_day',
      obtainedAt: db.serverDate(),
      sourceVenueId: venueId
    };
  }

  let n = parseInt(card && card.validityDays, 10);
  if (!Number.isFinite(n) || n < 1) n = 7;
  if (n > 365) n = 365;
  const validUntil = addLotteryCalendarDays(validDate, n - 1);
  const hint = `领取起${n}个自然日有效`;
  if (label && !label.includes('自然日')) {
    label = `${label}（${hint}，至${validUntil}）`;
  } else if (!label) {
    label = `${hint}（至${validUntil}）`;
  }
  return {
    voucherId: newVoucherId(),
    type,
    label,
    validDate,
    validUntil,
    validityPolicy: 'validity_relative_days',
    validityDays: n,
    obtainedAt: db.serverDate(),
    sourceVenueId: venueId
  };
}

function formatCooldownMessage(remainingMs) {
  if (remainingMs <= 0) return '冷却中，请稍后再试';
  const hours = Math.floor(remainingMs / 3600000);
  const minutes = Math.max(1, Math.ceil((remainingMs % 3600000) / 60000));
  if (hours > 0) {
    return `冷却中，约 ${hours} 小时 ${minutes} 分钟后可再抽`;
  }
  return `冷却中，约 ${minutes} 分钟后可再抽`;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { position } = event;
  const venueId = event && event.venueId ? String(event.venueId).trim() : '';
  if (!venueId) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }

  const today = formatLotteryDate(new Date());

  try {
    const COOLDOWN_MS = await getLotteryCooldownMs(db);

    const recentRecords = await db.collection('draw-records')
      .where({
        userId: OPENID,
        venueId
      })
      .orderBy('drawTime', 'desc')
      .limit(1)
      .get();

    if (recentRecords.data.length > 0) {
      const lastDrawTime = new Date(recentRecords.data[0].drawTime);
      const now = new Date();
      const timeDiff = now.getTime() - lastDrawTime.getTime();

      if (timeDiff < COOLDOWN_MS) {
        const remainingMs = COOLDOWN_MS - timeDiff;
        return {
          success: false,
          error: formatCooldownMessage(remainingMs)
        };
      }
    }

    // 使用事务检查并更新卡片状态（防止并发竞态条件）
    let card;
    const transaction = await db.startTransaction();
    try {
      const cardRes = await transaction.collection('card-status')
        .where({
          date: today,
          venueId,
          position: position,
          status: 'available'
        })
        .get();

      if (cardRes.data.length === 0) {
        await transaction.rollback();
        return {
          success: false,
          error: '卡片不存在或已被抽取'
        };
      }

      card = cardRes.data[0];

      // 使用 update 的 where 条件作为原子操作（双重保护）
      const updateRes = await transaction.collection('card-status')
        .where({
          date: today,
          venueId,
          position: position,
          status: 'available'
        })
        .update({
          data: {
            status: 'taken',
            takenBy: OPENID,
            takenAt: db.serverDate()
          }
        });

      // 如果更新影响行数为0，说明被其他请求抢先了
      if (updateRes.stats.updated === 0) {
        await transaction.rollback();
        return {
          success: false,
          error: '卡片已被抽取'
        };
      }

      await transaction.commit();
    } catch (e) {
      await transaction.rollback();
      throw e;
    }

    const drawTime = new Date();
    const nextDrawTime = new Date(drawTime.getTime() + COOLDOWN_MS);
    const prizeType = accountingPrizeType(card);
    const prizeLabel = card.prizeLabel || '+1积分';
    const effectTypeRaw = String(
      card.effectType != null ? card.effectType : card.prizeType || 'none'
    )
      .trim()
      .toLowerCase();

    // 记录抽奖
    await db.collection('draw-records').add({
      data: {
        userId: OPENID,
        venueId,
        date: today,
        position: position,
        content: card.content,
        prizeType: prizeType,
        effectType: effectTypeRaw,
        prizeLabel: prizeLabel,
        isWinner: card.isWinner,
        drawTime: drawTime.toISOString(),
        createdAt: db.serverDate()
      }
    });

    // 更新用户数据：积分、碎片、券包
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    const isNewUser = userRes.data.length === 0;
    let fragmentsEarned = 0;
    let vouchersEarned = [];
    let pointsEarned = 0;
    let newFragments = 0;

    if (isNewUser) {
      const finalNickName = '球友' + Math.floor(1000 + Math.random() * 9000);
      const initialFragments = prizeType === 'fragment' ? 1 : 0;
      const ladderDelta = ladderPointsDelta(prizeType);
      const initialMintBeans = prizeType === 'mint' ? 1 : 0;
      const initialVouchers = [];
      if (prizeType === 'grand' || prizeType === 'mid') {
        initialVouchers.push(buildLotteryVoucher(venueId, prizeType, prizeLabel, db, card));
      } else if (prizeType === 'discount') {
        initialVouchers.push(
          buildLotteryVoucher(venueId, 'discount', prizeLabel || '当日6折券', db, card)
        );
      } else if (prizeType === 'drink') {
        initialVouchers.push(buildLotteryVoucher(venueId, 'drink', prizeLabel || '饮料一瓶', db, card));
      }
      await db.collection('users').add({
        data: {
          userId: OPENID,
          nickName: finalNickName,
          avatarUrl: '',
          gender: 0,
          totalDraws: 1,
          totalWins: card.isWinner ? 1 : 0,
          totalScore: ladderDelta,
          currentMonthPoints: ladderDelta,
          mintBeans: initialMintBeans,
          lotteryFragments: initialFragments,
          vouchers: initialVouchers,
          ladderLevel: 0,
          ladderPoints: 0,
          totalMatches: 0,
          winMatches: 0,
          myMatches: [],
          friends: [],
          todayLaunches: 0,
          totalLaunches: 0,
          lastLaunchAt: null,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      });
      if (prizeType === 'fragment') fragmentsEarned = 1;
      if (ladderDelta > 0) pointsEarned = ladderDelta;
      if (prizeType === 'discount') vouchersEarned = [prizeLabel || '当日6折券'];
      if (prizeType === 'mint') vouchersEarned = ['薄荷豆+1'];
      if (prizeType === 'drink') vouchersEarned = [prizeLabel || '饮料一瓶'];
      if (prizeType === 'grand' || prizeType === 'mid') vouchersEarned = [prizeLabel];
    } else {
      const user = userRes.data[0];
      const currentFragments = user.lotteryFragments || 0;
      const currentVouchers = user.vouchers || [];
      const currentScore = user.totalScore || 0;
      const ladderDelta = ladderPointsDelta(prizeType);

      const updateFields = {
        totalDraws: _.inc(1),
        updatedAt: db.serverDate()
      };

      if (card.isWinner) {
        updateFields.totalWins = _.inc(1);
      }

      // 处理奖品
      if (prizeType === 'fragment') {
        newFragments = currentFragments + 1;
        updateFields.lotteryFragments = newFragments;
        fragmentsEarned = 1;

        // 集齐6张碎片自动兑换1小时券
        if (newFragments >= 6) {
          updateFields.lotteryFragments = newFragments - 6;
          currentVouchers.push({
            voucherId: newVoucherId(),
            type: 'hour',
            label: '免1小时台费券',
            obtainedAt: db.serverDate(),
            sourceVenueId: venueId
          });
          updateFields.vouchers = currentVouchers;
          vouchersEarned.push('免1小时台费券（碎片兑换）');
        }
      } else if (prizeType === 'point') {
        updateFields.totalScore = currentScore + 1;
        pointsEarned = 1;
      } else if (prizeType === 'discount') {
        currentVouchers.push(buildLotteryVoucher(venueId, 'discount', prizeLabel || '当日6折券', db, card));
        updateFields.vouchers = currentVouchers;
        vouchersEarned.push(prizeLabel || '当日6折券');
      } else if (prizeType === 'mint') {
        updateFields.mintBeans = (user.mintBeans || 0) + 1;
        vouchersEarned.push('薄荷豆+1');
      } else if (prizeType === 'drink') {
        currentVouchers.push(buildLotteryVoucher(venueId, 'drink', prizeLabel || '饮料一瓶', db, card));
        updateFields.vouchers = currentVouchers;
        vouchersEarned.push(prizeLabel || '饮料一瓶');
      } else if (prizeType === 'none') {
        // 谢谢参与，无奖励
      } else if (prizeType === 'grand' || prizeType === 'mid') {
        currentVouchers.push(buildLotteryVoucher(venueId, prizeType, prizeLabel, db, card));
        updateFields.vouchers = currentVouchers;
        vouchersEarned.push(prizeLabel);
        updateFields.totalScore = currentScore + 1;
        pointsEarned = 1;
      }

      if (ladderDelta > 0) {
        updateFields.currentMonthPoints = (user.currentMonthPoints || 0) + ladderDelta;
      }

      await db.collection('users')
        .where({ userId: OPENID })
        .update({ data: updateFields });
    }

    return {
      success: true,
      data: {
        position: position,
        content: card.content,
        prizeType: prizeType,
        prizeLabel: prizeLabel,
        isWinner: card.isWinner,
        drawTime: drawTime.toISOString(),
        nextDrawTime: nextDrawTime.toISOString(),
        fragmentsEarned,
        vouchersEarned,
        pointsEarned
      }
    };

  } catch (e) {
    console.error('lotteryDraw error:', e);
    return { success: false, error: e.message || '抽奖失败，请稍后重试' };
  }
};
