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

/** 无模板时的内置 36 张（与历史现网一致）；有模板时为商家配置 N 张 */
const POOL_SCHEMA_LEGACY = 3;
const POOL_SCHEMA_TEMPLATE = 4;

const VOUCHER_EFFECT_TYPES = new Set(['grand', 'mid', 'discount', 'drink']);

async function removeLegacyPoolWithoutVenue(today) {
  try {
    await db
      .collection('card-status')
      .where(
        _.and([
          { date: today },
          _.or([{ venueId: _.exists(false) }, { venueId: null }, { venueId: '' }])
        ])
      )
      .remove();
  } catch (e) {
    console.warn('lotteryToday removeLegacyPoolWithoutVenue', today, e);
  }
}

async function loadTemplateCardDefinitions(venueId) {
  try {
    const res = await db.collection('lottery-pool-templates').where({ venueId }).limit(1).get();
    if (!res.data.length) return null;
    const doc = res.data[0];
    if (doc.enabled === false) return null;
    const raw = doc.cards;
    if (!Array.isArray(raw) || raw.length < 20 || raw.length > 100) return null;
    return raw.map((card) => {
      const effectType = String(card.effectType != null ? card.effectType : 'none')
        .trim()
        .toLowerCase();
      const displayContent =
        String(card.displayContent != null ? card.displayContent : '').trim() || '谢谢参与';
      const prizeLabel =
        String(card.prizeLabel != null ? card.prizeLabel : '').trim() || displayContent;
      const base = {
        content: displayContent,
        prizeType: effectType,
        prizeLabel,
        isWinner: !!card.isWinner,
        effectType
      };
      if (!VOUCHER_EFFECT_TYPES.has(effectType)) return base;
      const vp =
        card.validityPolicy === 'validity_relative_days' ? 'validity_relative_days' : 'validity_same_day';
      if (vp === 'validity_relative_days') {
        let n = parseInt(card.validityDays, 10);
        if (!Number.isFinite(n) || n < 1) n = 7;
        if (n > 365) n = 365;
        return { ...base, validityPolicy: 'validity_relative_days', validityDays: n };
      }
      return { ...base, validityPolicy: 'validity_same_day' };
    });
  } catch (e) {
    const msg = String(e.message || e.errMsg || e);
    if (msg.includes('not exist') || msg.includes('-502005') || msg.includes('NOT_EXIST')) {
      console.warn('lotteryToday lottery-pool-templates 不可用，走内置奖池', e);
      return null;
    }
    throw e;
  }
}

function buildLegacy36Contents() {
  const cardContents = [];
  cardContents.push({
    content: '楚秉杰',
    prizeType: 'grand',
    prizeLabel: '免1小时台费券（当日有效）',
    isWinner: true,
    effectType: 'grand'
  });
  cardContents.push({
    content: '郑宇伯',
    prizeType: 'mid',
    prizeLabel: '9.9元/小时券',
    isWinner: true,
    effectType: 'mid'
  });
  for (let i = 0; i < 4; i++) {
    cardContents.push({
      content: '6折券',
      prizeType: 'discount',
      prizeLabel: '当日6折券',
      isWinner: false,
      effectType: 'discount'
    });
  }
  for (let i = 1; i <= 6; i++) {
    cardContents.push({
      content: `碎片${i}`,
      prizeType: 'fragment',
      prizeLabel: `碎片${i}/6`,
      isWinner: false,
      effectType: 'fragment'
    });
  }
  for (let i = 0; i < 3; i++) {
    cardContents.push({
      content: '薄荷豆',
      prizeType: 'mint',
      prizeLabel: '薄荷豆+1',
      isWinner: false,
      effectType: 'mint'
    });
  }
  for (let i = 0; i < 10; i++) {
    cardContents.push({
      content: '积分卡',
      prizeType: 'point',
      prizeLabel: '+1积分',
      isWinner: false,
      effectType: 'point'
    });
  }
  for (let i = 0; i < 3; i++) {
    cardContents.push({
      content: '饮料',
      prizeType: 'drink',
      prizeLabel: '饮料一瓶',
      isWinner: false,
      effectType: 'drink'
    });
  }
  for (let i = 0; i < 8; i++) {
    cardContents.push({
      content: '谢谢参与',
      prizeType: 'none',
      prizeLabel: '谢谢参与',
      isWinner: false,
      effectType: 'none'
    });
  }
  return cardContents;
}

async function getPoolBuildSpec(venueId) {
  const tpl = await loadTemplateCardDefinitions(venueId);
  if (tpl) {
    return { n: tpl.length, schemaVersion: POOL_SCHEMA_TEMPLATE, definitions: tpl };
  }
  return {
    n: 36,
    schemaVersion: POOL_SCHEMA_LEGACY,
    definitions: buildLegacy36Contents()
  };
}

async function initDailyCards(venueId, today) {
  console.log(`检查 ${today} venue=${venueId} 的卡片数据...`);
  const existingRes = await db.collection('card-status').where({ date: today, venueId }).count();

  if (existingRes.total > 0) {
    console.log(`${today} venue=${venueId} 的卡片数据已存在，跳过初始化`);
    return;
  }

  const spec = await getPoolBuildSpec(venueId);
  const cardContents = [...spec.definitions];
  console.log(`初始化 ${today} venue=${venueId} 奖池，张数=${cardContents.length} schema=${spec.schemaVersion}`);

  for (let i = cardContents.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cardContents[i], cardContents[j]] = [cardContents[j], cardContents[i]];
  }

  const batchSize = 10;
  const total = cardContents.length;
  for (let i = 0; i < total; i += batchSize) {
    const batch = [];
    for (let j = i; j < Math.min(i + batchSize, total); j++) {
      const cardItem = cardContents[j];
      const row = {
        date: today,
        venueId,
        position: j + 1,
        content: cardItem.content,
        prizeType: cardItem.prizeType,
        prizeLabel: cardItem.prizeLabel,
        effectType: cardItem.effectType || cardItem.prizeType,
        isWinner: cardItem.isWinner,
        schemaVersion: spec.schemaVersion,
        status: 'available',
        takenBy: null,
        takenAt: null,
        createdAt: db.serverDate()
      };
      if (VOUCHER_EFFECT_TYPES.has(cardItem.effectType || cardItem.prizeType)) {
        row.validityPolicy =
          cardItem.validityPolicy === 'validity_relative_days'
            ? 'validity_relative_days'
            : 'validity_same_day';
        if (row.validityPolicy === 'validity_relative_days') {
          let n = parseInt(cardItem.validityDays, 10);
          if (!Number.isFinite(n) || n < 1) n = 7;
          if (n > 365) n = 365;
          row.validityDays = n;
        }
      }
      batch.push(row);
    }
    await db.collection('card-status').add({ data: batch });
  }
}

exports.main = async (event, context) => {
  const venueId = event && event.venueId ? String(event.venueId).trim() : '';
  if (!venueId) {
    return { success: false, error: '请先选择球房', code: 'NO_VENUE' };
  }

  const today = formatLotteryDate(new Date());

  try {
    await removeLegacyPoolWithoutVenue(today);

    let cardsRes = await db
      .collection('card-status')
      .where({ date: today, venueId })
      .orderBy('position', 'asc')
      .get();

    const poolDocs = cardsRes.data || [];
    const takenCount = poolDocs.filter((c) => c.status === 'taken').length;
    const first = poolDocs[0];

    const spec = await getPoolBuildSpec(venueId);
    const expectedN = spec.n;
    const expectedSchema = spec.schemaVersion;
    const schemaOk =
      poolDocs.length === expectedN &&
      first &&
      String(first.venueId || '') === venueId &&
      Number(first.schemaVersion) === expectedSchema;
    const incomplete = poolDocs.length > 0 && poolDocs.length < expectedN;
    const shouldRepair =
      takenCount === 0 && poolDocs.length > 0 && (!schemaOk || incomplete);

    if (event.forceReset) {
      console.log('强制重置今日卡片数据...', { venueId, today });
      await db
        .collection('card-status')
        .where({ date: today, venueId })
        .remove();
      await initDailyCards(venueId, today);
      cardsRes = await db
        .collection('card-status')
        .where({ date: today, venueId })
        .orderBy('position', 'asc')
        .get();
    } else if (shouldRepair) {
      console.log('奖池与当前模板/内置规格不一致且无人抽取，自动清空并重建', {
        today,
        venueId,
        count: poolDocs.length,
        expectedN,
        schemaVersion: first && first.schemaVersion,
        incomplete
      });
      await db
        .collection('card-status')
        .where({ date: today, venueId })
        .remove();
      await initDailyCards(venueId, today);
      cardsRes = await db
        .collection('card-status')
        .where({ date: today, venueId })
        .orderBy('position', 'asc')
        .get();
    } else if (poolDocs.length === 0) {
      console.log('今日卡片数据不存在，自动初始化...', { venueId, today });
      await initDailyCards(venueId, today);
      cardsRes = await db
        .collection('card-status')
        .where({ date: today, venueId })
        .orderBy('position', 'asc')
        .get();
    }

    const cards = cardsRes.data;

    const takenByOpenIds = [...new Set(cards.filter((c) => c.takenBy).map((c) => c.takenBy))];

    let nickNameMap = {};
    if (takenByOpenIds.length > 0) {
      const usersRes = await db
        .collection('users')
        .where({
          userId: _.in(takenByOpenIds)
        })
        .field({ userId: true, nickName: true })
        .get();

      usersRes.data.forEach((u) => {
        nickNameMap[u.userId] = u.nickName || '未知用户';
      });
    }

    return {
      success: true,
      data: {
        date: today,
        cards: cards.map((c) => ({
          position: c.position,
          content: c.content,
          prizeType: c.prizeType || c.effectType || 'point',
          prizeLabel: c.prizeLabel || '+1积分',
          cardType: c.isWinner ? 'photo' : 'name',
          isWinner: c.isWinner,
          status: c.status,
          drawnBy: c.takenBy ? nickNameMap[c.takenBy] || '未知用户' : null
        }))
      }
    };
  } catch (e) {
    console.error('lotteryToday error:', e);
    return { success: false, error: e.message || '获取卡片列表失败' };
  }
};
