const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getStarNames() {
  return [
    '丁俊晖', '赵心童', '梁文博', '傅家俊', '颜丙涛',
    '特朗普', '马斯克', '马云', '马化腾', '雷军',
    '周杰伦', '刘德华', '成龙', '姚明', '林丹',
    '爱因斯坦', '牛顿', '居里夫人', '贝多芬', '莎士比亚',
    '孔子', '老子', '李世民', '诸葛亮', '秦始皇',
    '普京', '奥巴马', '拜登', '扎克伯格', '比尔盖茨',
    '巴菲特', '李嘉诚', '王健林', '许家印'
  ];
}

exports.main = async (event, context) => {
  const today = formatDate(new Date());

  // 检查今日配置是否存在，不存在则创建
  const configRes = await db.collection('daily-config').where({ date: today }).get();

  if (configRes.data.length === 0) {
    // 创建今日配置
    const winners = [
      { position: 1, name: '楚秉杰', avatar: '' },
      { position: 2, name: '郑宇伯', avatar: '' }
    ];

    await db.collection('daily-config').add({
      data: {
        date: today,
        winners: winners,
        cardCount: 36,
        createdAt: db.serverDate()
      }
    });

    // 创建36张卡片
    const starNames = getStarNames();
    const batchSize = 10;
    for (let i = 0; i < 36; i += batchSize) {
      const batch = [];
      for (let j = i; j < Math.min(i + batchSize, 36); j++) {
        const pos = j + 1;
        let content, isWinner;
        if (pos === 1) {
          content = '楚秉杰';
          isWinner = true;
        } else if (pos === 2) {
          content = '郑宇伯';
          isWinner = true;
        } else {
          content = starNames[pos - 3] || starNames[(pos - 3) % starNames.length];
          isWinner = false;
        }

        // 前6张模拟被其他用户抽取
        const otherUsers = ['张三', '李四', '王五', '赵六', '钱七', '孙八'];
        const isTaken = pos <= 8 && pos > 2;
        const takenBy = isTaken ? otherUsers[pos - 3] : null;

        batch.push({
          date: today,
          position: pos,
          content: content,
          isWinner: isWinner,
          status: isTaken ? 'taken' : 'available',
          takenBy: takenBy,
          takenAt: isTaken ? db.serverDate() : null,
          createdAt: db.serverDate()
        });
      }
      await db.collection('card-status').add({ data: batch });
    }
  }

  // 获取卡片列表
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
};
