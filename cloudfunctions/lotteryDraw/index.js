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
    // 检查冷却时间（2秒 - 测试用）
    const recentRecords = await db.collection('draw-records')
      .where({
        userId: OPENID
      })
      .orderBy('drawTime', 'desc')
      .limit(1)
      .get();
    
    if (recentRecords.data.length > 0) {
      const lastDrawTime = new Date(recentRecords.data[0].drawTime);
      const cooldownMs = 2 * 1000;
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

    // 使用事务检查并更新卡片状态（防止并发竞态条件）
    let card;
    const transaction = await db.startTransaction();
    try {
      const cardRes = await transaction.collection('card-status')
        .where({
          date: today,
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
    const nextDrawTime = new Date(drawTime.getTime() + 2 * 1000);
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
      const finalNickName = '球友' + Math.floor(1000 + Math.random() * 9000);
      const initialFragments = prizeType === 'fragment' ? 1 : 0;
      const initialPoints = prizeType === 'point' ? 1 : 0;
      const initialMintBeans = prizeType === 'mint' ? 1 : 0;
      const initialVouchers = [];
      if (prizeType === 'grand' || prizeType === 'mid') {
        initialVouchers.push({ type: prizeType, label: prizeLabel, obtainedAt: db.serverDate() });
      } else if (prizeType === 'discount') {
        initialVouchers.push({ type: 'discount', label: '当日6折券', obtainedAt: db.serverDate() });
      } else if (prizeType === 'drink') {
        initialVouchers.push({ type: 'drink', label: '饮料一瓶', obtainedAt: db.serverDate() });
      }
      await db.collection('users').add({
        data: {
          userId: OPENID,
          nickName: finalNickName,
          avatarUrl: '',
          gender: 0,
          totalDraws: 1,
          totalWins: card.isWinner ? 1 : 0,
          totalScore: initialPoints,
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
      if (prizeType === 'point') pointsEarned = 1;
      if (prizeType === 'discount') vouchersEarned = ['当日6折券'];
      if (prizeType === 'mint') vouchersEarned = ['薄荷豆+1'];
      if (prizeType === 'drink') vouchersEarned = ['饮料一瓶'];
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
      } else if (prizeType === 'discount') {
        currentVouchers.push({ type: 'discount', label: '当日6折券', obtainedAt: db.serverDate() });
        updateFields.vouchers = currentVouchers;
        vouchersEarned.push('当日6折券');
      } else if (prizeType === 'mint') {
        updateFields.mintBeans = (user.mintBeans || 0) + 1;
        vouchersEarned.push('薄荷豆+1');
      } else if (prizeType === 'drink') {
        currentVouchers.push({ type: 'drink', label: '饮料一瓶', obtainedAt: db.serverDate() });
        updateFields.vouchers = currentVouchers;
        vouchersEarned.push('饮料一瓶');
      } else if (prizeType === 'none') {
        // 谢谢参与，无奖励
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
