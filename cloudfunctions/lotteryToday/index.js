const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

exports.main = async (event, context) => {
  const today = formatDate(new Date());

  try {
    // 检查今日配置是否存在，不存在则由 initDaily 创建，这里直接返回现有数据
    const cardsRes = await db.collection('card-status')
      .where({ date: today })
      .orderBy('position', 'asc')
      .get();

    return {
      success: true,
      data: {
        date: today,
        cards: cardsRes.data.map(c => ({
          position: c.position,
          content: c.content,
          cardType: c.isWinner ? 'photo' : 'name',
          isWinner: c.isWinner,
          status: c.status,
          drawnBy: c.takenBy || null
        }))
      }
    };

  } catch (e) {
    console.error('lotteryToday error:', e);
    return { success: false, error: e.message || '获取卡片列表失败' };
  }
};
