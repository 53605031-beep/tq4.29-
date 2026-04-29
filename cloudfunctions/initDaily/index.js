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

    // 先清理当天可能存在的残留卡片数据（防止并发初始化导致重复）
    console.log(`清理 ${today} 的卡片数据...`);
    await db.collection('card-status').where({ date: today }).remove();

    // 创建今日配置 - 36张卡片：1大奖+1中奖+6碎片+28积分卡
    const cardContents = [];
    
    // 大奖：楚秉杰 - 免1小时台费券
    cardContents.push({ content: '楚秉杰', prizeType: 'grand', prizeLabel: '免1小时台费券（当日有效）', isWinner: true });
    
    // 中奖：郑宇伯 - 9.9元/小时券
    cardContents.push({ content: '郑宇伯', prizeType: 'mid', prizeLabel: '9.9元/小时券', isWinner: true });
    
    // 6张碎片
    for (let i = 1; i <= 6; i++) {
      cardContents.push({ content: `碎片${i}`, prizeType: 'fragment', prizeLabel: `碎片${i}/6`, isWinner: false });
    }
    
    // 28张积分卡
    const fillerNames = getStarNames();
    for (let i = 0; i < 28; i++) {
      cardContents.push({ content: fillerNames[i % fillerNames.length], prizeType: 'point', prizeLabel: '+1积分', isWinner: false });
    }
    
    // Fisher-Yates 随机洗牌算法
    for (let i = cardContents.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cardContents[i], cardContents[j]] = [cardContents[j], cardContents[i]];
    }
    
    // 随机选择2个中奖位置用于 winners 配置
    const allPositions = Array.from({ length: 36 }, (_, i) => i + 1);
    const shuffledPositions = allPositions.sort(() => Math.random() - 0.5);
    const grandPrizePos = shuffledPositions[0];
    const midPrizePos = shuffledPositions[1];
    
    const winners = [
      { position: grandPrizePos, name: '楚秉杰', avatar: '' },
      { position: midPrizePos, name: '郑宇伯', avatar: '' }
    ];
    
    // 更新配置中的 winners
    await db.collection('daily-config').where({ date: today }).update({
      data: { winners: winners, updatedAt: db.serverDate() }
    });
    
    // 按洗牌后的顺序写入1-36位置
    const batchSize = 10;
    for (let i = 0; i < 36; i += batchSize) {
      const batch = [];
      
      for (let j = i; j < Math.min(i + batchSize, 36); j++) {
        const cardItem = cardContents[j];
        
        batch.push({
          date: today,
          position: j + 1,
          content: cardItem.content,
          prizeType: cardItem.prizeType,
          prizeLabel: cardItem.prizeLabel,
          isWinner: cardItem.isWinner,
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
