const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { position } = event;
  const today = formatDate(new Date());

  try {
    // 检查冷却时间（1分钟）
    const recentRecords = await db.collection('draw-records')
      .where({
        userId: OPENID
      })
      .orderBy('drawTime', 'desc')
      .limit(1)
      .get();
    
    if (recentRecords.data.length > 0) {
      const lastDrawTime = new Date(recentRecords.data[0].drawTime);
      const cooldownMs = 1 * 60 * 1000;
      const now = new Date();
      const timeDiff = now.getTime() - lastDrawTime.getTime();
      
      if (timeDiff < cooldownMs) {
        const remainingMs = cooldownMs - timeDiff;
        const remainingSec = Math.ceil(remainingMs / 1000);
        return {
          success: false,
          error: `冷却中，请等待 ${remainingSec} 秒`
        };
      }
    }

    // 检查该卡片是否已被抽取
    const cardRes = await db.collection('card-status')
      .where({
        date: today,
        position: position
      })
      .get();

    if (cardRes.data.length === 0) {
      return {
        success: false,
        error: '卡片不存在'
      };
    }

    const card = cardRes.data[0];
    if (card.status === 'taken') {
      return {
        success: false,
        error: '该卡片已被抽取'
      };
    }

    // 执行抽奖：更新卡片状态
    await db.collection('card-status')
      .where({
        date: today,
        position: position
      })
      .update({
        data: {
          status: 'taken',
          takenBy: OPENID,
          takenAt: db.serverDate()
        }
      });

    const drawTime = new Date();
    const nextDrawTime = new Date(drawTime.getTime() + 1 * 60 * 1000);
    const prizeType = card.prizeType || 'point';
    const prizeLabel = card.prizeLabel || '+1积分';

    // 记录抽奖
    await db.collection('draw-records').add({
      data: {
        userId: OPENID,
        date: today,
        position: position,
        content: card.content,
        prizeType: prizeType,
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
      const initialFragments = prizeType === 'fragment' ? 1 : 0;
      const initialPoints = prizeType === 'point' ? 1 : 0;
      await db.collection('users').add({
        data: {
          userId: OPENID,
          nickName: '新用户',
          avatarUrl: '',
          totalDraws: 1,
          totalWins: card.isWinner ? 1 : 0,
          totalScore: initialPoints,
          lotteryFragments: initialFragments,
          vouchers: prizeType === 'grand' || prizeType === 'mid' ? [
            { type: prizeType, label: prizeLabel, obtainedAt: db.serverDate() }
          ] : [],
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      });
      if (prizeType === 'fragment') fragmentsEarned = 1;
      if (prizeType === 'point') pointsEarned = 1;
      if (prizeType === 'grand' || prizeType === 'mid') vouchersEarned = [prizeLabel];
    } else {
      const user = userRes.data[0];
      const currentFragments = user.lotteryFragments || 0;
      const currentVouchers = user.vouchers || [];
      const currentScore = user.totalScore || 0;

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
          currentVouchers.push({ type: 'hour', label: '免1小时台费券', obtainedAt: db.serverDate() });
          updateFields.vouchers = currentVouchers;
          vouchersEarned.push('免1小时台费券（碎片兑换）');
        }
      } else if (prizeType === 'point') {
        updateFields.totalScore = currentScore + 1;
        pointsEarned = 1;
      } else if (prizeType === 'grand' || prizeType === 'mid') {
        currentVouchers.push({ type: prizeType, label: prizeLabel, obtainedAt: db.serverDate() });
        updateFields.vouchers = currentVouchers;
        vouchersEarned.push(prizeLabel);
        updateFields.totalScore = currentScore + 1;
        pointsEarned = 1;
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