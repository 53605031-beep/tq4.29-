const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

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

function getStarNames() {
  return [];
}

/**
 * 奖池结构版本：若调整 cardContents 种类/数量，请 +1，
 * 以便在「当日尚无人抽过」时自动替换旧奖池（旧数据无此字段视为 v0）。
 * v3：每条 `card-status` 带 `venueId`（一店一池）。
 */
const POOL_SCHEMA_VERSION = 3;

async function removeLegacyPoolWithoutVenue(today) {
  try {
    await db.collection('card-status')
      .where(
        _.and([
          { date: today },
          _.or([
            { venueId: _.exists(false) },
            { venueId: null },
            { venueId: '' }
          ])
        ])
      )
      .remove();
  } catch (e) {
    console.warn('lotteryToday removeLegacyPoolWithoutVenue', today, e);
  }
}

async function initDailyCards(venueId, today) {
  // 先检查今日该店卡片数据是否已存在（防止并发初始化导致重复）
  console.log(`检查 ${today} venue=${venueId} 的卡片数据...`);
  const existingRes = await db.collection('card-status').where({ date: today, venueId }).count();

  if (existingRes.total > 0) {
    console.log(`${today} venue=${venueId} 的卡片数据已存在，跳过初始化`);
    return;
  }

  console.log(`初始化 ${today} venue=${venueId} 的卡片数据...`);
  
  const cardContents = [];
  
  // 大奖层：2 张（5.56%）
  cardContents.push({ content: '楚秉杰', prizeType: 'grand', prizeLabel: '免1小时台费券（当日有效）', isWinner: true });
  cardContents.push({ content: '郑宇伯', prizeType: 'mid', prizeLabel: '9.9元/小时券', isWinner: true });
  
  // 折扣券层：4 张（11.11%）
  for (let i = 0; i < 4; i++) {
    cardContents.push({ content: '6折券', prizeType: 'discount', prizeLabel: '当日6折券', isWinner: false });
  }
  
  // 碎片层：6 张（16.67%）
  for (let i = 1; i <= 6; i++) {
    cardContents.push({ content: `碎片${i}`, prizeType: 'fragment', prizeLabel: `碎片${i}/6`, isWinner: false });
  }
  
  // 薄荷豆层：3 张（8.33%）
  for (let i = 0; i < 3; i++) {
    cardContents.push({ content: '薄荷豆', prizeType: 'mint', prizeLabel: '薄荷豆+1', isWinner: false });
  }
  
  // 积分卡层：10 张（27.78%）
  for (let i = 0; i < 10; i++) {
    cardContents.push({ content: '积分卡', prizeType: 'point', prizeLabel: '+1积分', isWinner: false });
  }
  
  // 饮料层：3 张（8.33%）
  for (let i = 0; i < 3; i++) {
    cardContents.push({ content: '饮料', prizeType: 'drink', prizeLabel: '饮料一瓶', isWinner: false });
  }
  
  // 谢谢参与：8 张（22.22%）
  for (let i = 0; i < 8; i++) {
    cardContents.push({ content: '谢谢参与', prizeType: 'none', prizeLabel: '谢谢参与', isWinner: false });
  }
  
  // Fisher-Yates 洗牌算法打乱顺序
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
        venueId,
        position: j + 1,
        content: cardItem.content,
        prizeType: cardItem.prizeType,
        prizeLabel: cardItem.prizeLabel,
        isWinner: cardItem.isWinner,
        schemaVersion: POOL_SCHEMA_VERSION,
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
  const venueId = event && event.venueId ? String(event.venueId).trim() : '';
  if (!venueId) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }

  const today = formatLotteryDate(new Date());

  try {
    await removeLegacyPoolWithoutVenue(today);

    let cardsRes = await db.collection('card-status')
      .where({ date: today, venueId })
      .orderBy('position', 'asc')
      .get();

    const poolDocs = cardsRes.data || [];
    const takenCount = poolDocs.filter((c) => c.status === 'taken').length;
    const first = poolDocs[0];
    const schemaOk =
      poolDocs.length === 36 &&
      first &&
      String(first.venueId || '') === venueId &&
      Number(first.schemaVersion) === POOL_SCHEMA_VERSION;
    const incomplete = poolDocs.length > 0 && poolDocs.length < 36;
    const shouldRepairLegacy =
      takenCount === 0 && poolDocs.length > 0 && (!schemaOk || incomplete);

    if (event.forceReset) {
      console.log('强制重置今日卡片数据...', { venueId, today });
      await db.collection('card-status')
        .where({ date: today, venueId })
        .remove();
      await initDailyCards(venueId, today);
      cardsRes = await db.collection('card-status')
        .where({ date: today, venueId })
        .orderBy('position', 'asc')
        .get();
    } else if (shouldRepairLegacy) {
      console.log('奖池非当前版本或张数不足 36，且无人抽取，自动清空并重建', {
        today,
        venueId,
        count: poolDocs.length,
        schemaVersion: first && first.schemaVersion,
        incomplete
      });
      await db.collection('card-status')
        .where({ date: today, venueId })
        .remove();
      await initDailyCards(venueId, today);
      cardsRes = await db.collection('card-status')
        .where({ date: today, venueId })
        .orderBy('position', 'asc')
        .get();
    } else if (poolDocs.length === 0) {
      console.log('今日卡片数据不存在，自动初始化...', { venueId, today });
      await initDailyCards(venueId, today);
      cardsRes = await db.collection('card-status')
        .where({ date: today, venueId })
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
