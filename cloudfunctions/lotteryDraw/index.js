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
    // 检查今日抽奖次数（每人每天最多1次）
    const todayRecords = await db.collection('draw-records')
      .where({
        userId: OPENID,
        date: today
      })
      .count();

    if (todayRecords.total >= 1) {
      return {
        success: false,
        error: '今日已抽取'
      };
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
    const nextDrawTime = new Date(drawTime.getTime() + 9 * 60 * 60 * 1000);

    // 记录抽奖
    await db.collection('draw-records').add({
      data: {
        userId: OPENID,
        date: today,
        position: position,
        content: card.content,
        isWinner: card.isWinner,
        drawTime: drawTime.toISOString(),
        createdAt: db.serverDate()
      }
    });

    // 更新用户统计
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    if (userRes.data.length === 0) {
      await db.collection('users').add({
        data: {
          userId: OPENID,
          nickName: '新用户',
          avatarUrl: '',
          totalDraws: 1,
          totalWins: card.isWinner ? 1 : 0,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      });
    } else {
      const updateFields = {
        totalDraws: _.inc(1),
        updatedAt: db.serverDate()
      };
      if (card.isWinner) {
        updateFields.totalWins = _.inc(1);
      }
      await db.collection('users')
        .where({ userId: OPENID })
        .update({
          data: updateFields
        });
    }

    return {
      success: true,
      data: {
        position: position,
        content: card.content,
        isWinner: card.isWinner,
        drawTime: drawTime.toISOString(),
        nextDrawTime: nextDrawTime.toISOString()
      }
    };

  } catch (e) {
    console.error('lotteryDraw error:', e);
    return { success: false, error: e.message || '抽奖失败，请稍后重试' };
  }
};