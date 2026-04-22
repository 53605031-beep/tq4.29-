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
  const today = formatDate(new Date());

  try {
    // 检查今日配置是否存在，不存在则由 initDaily 创建，这里直接返回现有数据
    const cardsRes = await db.collection('card-status')
      .where({ date: today })
      .orderBy('position', 'asc')
      .get();

    const cards = cardsRes.data;
    
    // 批量收集所有抽取者的openid
    const takenByOpenIds = [...new Set(cards.filter(c => c.takenBy).map(c => c.takenBy))];
    
    // 查询这些openid对应的用户昵称
    let nickNameMap = {};
    if (takenByOpenIds.length > 0) {
      const usersRes = await db.collection('users')
        .where({
          userId: _.in(takenByOpenIds)
        })
        .field({ userId: true, nickName: true })
        .get();
      
      usersRes.data.forEach(u => {
        nickNameMap[u.userId] = u.nickName || '未知用户';
      });
    }
    
    return {
      success: true,
      data: {
        date: today,
        cards: cards.map(c => ({
          position: c.position,
          content: c.content,
          prizeType: c.prizeType || 'point',
          prizeLabel: c.prizeLabel || '+1积分',
          cardType: c.isWinner ? 'photo' : 'name',
          isWinner: c.isWinner,
          status: c.status,
          drawnBy: c.takenBy ? (nickNameMap[c.takenBy] || '未知用户') : null
        }))
      }
    };

  } catch (e) {
    console.error('lotteryToday error:', e);
    return { success: false, error: e.message || '获取卡片列表失败' };
  }
};
