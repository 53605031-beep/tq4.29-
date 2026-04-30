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

async function initDailyCards(today) {
  // 先检查今日卡片数据是否已存在（防止并发初始化导致重复）
  console.log(`检查 ${today} 的卡片数据...`);
  const existingRes = await db.collection('card-status').where({ date: today }).count();
  
  if (existingRes.total > 0) {
    console.log(`${today} 的卡片数据已存在，跳过初始化`);
    return;
  }
  
  console.log(`初始化 ${today} 的卡片数据...`);
  
  const cardContents = [];
  
  cardContents.push({ content: '楚秉杰', prizeType: 'grand', prizeLabel: '免1小时台费券（当日有效）', isWinner: true });
  cardContents.push({ content: '郑宇伯', prizeType: 'mid', prizeLabel: '9.9元/小时券', isWinner: true });
  
  for (let i = 1; i <= 6; i++) {
    cardContents.push({ content: `碎片${i}`, prizeType: 'fragment', prizeLabel: `碎片${i}/6`, isWinner: false });
  }
  
  const fillerNames = getStarNames();
  for (let i = 0; i < 28; i++) {
    cardContents.push({ content: fillerNames[i % fillerNames.length], prizeType: 'point', prizeLabel: '+1积分', isWinner: false });
  }
  
  for (let i = cardContents.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cardContents[i], cardContents[j]] = [cardContents[j], cardContents[i]];
  }
  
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

  return cardContents;
}

exports.main = async (event, context) => {
  const today = formatDate(new Date());

  try {
    let cardsRes = await db.collection('card-status')
      .where({ date: today })
      .orderBy('position', 'asc')
      .get();

    // 如果今天数据不存在，自动初始化
    if (!cardsRes.data || cardsRes.data.length === 0) {
      console.log('今日卡片数据不存在，自动初始化...');
      await initDailyCards(today);
      
      cardsRes = await db.collection('card-status')
        .where({ date: today })
        .orderBy('position', 'asc')
        .get();
    } else if (event.forceReset) {
      // 强制重置：清除今天的数据并重新初始化（测试用）
      console.log('强制重置今日卡片数据...');
      await db.collection('card-status')
        .where({ date: today })
        .remove();
      await initDailyCards(today);
      
      cardsRes = await db.collection('card-status')
        .where({ date: today })
        .orderBy('position', 'asc')
        .get();
    }

    const cards = cardsRes.data;
    
    const takenByOpenIds = [...new Set(cards.filter(c => c.takenBy).map(c => c.takenBy))];
    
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
