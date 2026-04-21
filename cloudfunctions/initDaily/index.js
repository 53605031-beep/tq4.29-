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

  try {
    // 检查今日配置是否已存在
    const configRes = await db.collection('daily-config').where({ date: today }).count();

    if (configRes.total > 0) {
      return {
        success: true,
        message: '今日配置已存在，无需重复初始化',
        data: { date: today, alreadyExists: true }
      };
    }

    // 尝试原子创建：先 add，失败则说明已被其他请求创建
    try {
      await db.collection('daily-config').add({
        data: {
          date: today,
          winners: [],
          cardCount: 36,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      });
    } catch (addErr) {
      // 如果是因为重复导致的错误，说明已被其他请求创建，直接返回
      if (addErr.errCode === -502005 || (addErr.message && addErr.message.includes('duplicate'))) {
        return {
          success: true,
          message: '今日配置已被其他请求创建',
          data: { date: today, alreadyExists: true }
        };
      }
      throw addErr;
    }

    // 创建今日配置 - 随机选择2个中奖者，随机位置分布
    const winnerPool = ['楚秉杰', '郑宇伯', '赵心童', '梁文博', '杨帆', '刘闯'];
    const shuffled = winnerPool.sort(() => Math.random() - 0.5);
    
    // 随机生成2个中奖位置（1-36）
    const allPositions = Array.from({ length: 36 }, (_, i) => i + 1);
    const shuffledPositions = allPositions.sort(() => Math.random() - 0.5);
    const winnerPositions = [shuffledPositions[0], shuffledPositions[1]];
    
    const winners = [
      { position: winnerPositions[0], name: shuffled[0], avatar: '' },
      { position: winnerPositions[1], name: shuffled[1], avatar: '' }
    ];

    // 更新配置中的 winners
    await db.collection('daily-config').where({ date: today }).update({
      data: { winners: winners, updatedAt: db.serverDate() }
    });

    // 生成36张卡片
    const starNames = getStarNames();
    const batchSize = 10;

    for (let i = 0; i < 36; i += batchSize) {
      const batch = [];

      for (let j = i; j < Math.min(i + batchSize, 36); j++) {
        const pos = j + 1;
        let content, isWinner;

        if (pos === winnerPositions[0]) {
          content = winners[0].name;
          isWinner = true;
        } else if (pos === winnerPositions[1]) {
          content = winners[1].name;
          isWinner = true;
        } else {
          content = starNames[(pos - 1) % starNames.length];
          isWinner = false;
        }

        batch.push({
          date: today,
          position: pos,
          content: content,
          isWinner: isWinner,
          status: 'available',
          takenBy: null,
          takenAt: null,
          createdAt: db.serverDate()
        });
      }

      await db.collection('card-status').add({ data: batch });
    }

    // 清理7天前的过期数据（可选）
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const oldDate = formatDate(sevenDaysAgo);

    await db.collection('daily-config').where({
      date: db.command.lt(oldDate)
    }).remove();

    await db.collection('card-status').where({
      date: db.command.lt(oldDate)
    }).remove();

    return {
      success: true,
      message: '每日初始化完成',
      data: {
        date: today,
        winners: winners,
        cardCount: 36,
        alreadyExists: false
      }
    };

  } catch (e) {
    console.error('initDaily error:', e);
    return {
      success: false,
      error: e.message || '初始化失败'
    };
  }
};
