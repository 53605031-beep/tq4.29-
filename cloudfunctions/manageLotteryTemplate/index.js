/**
 * 商家奖池模板：集合 lottery-pool-templates（一店一份）
 * action: get | save
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function isCollectionMissingError(err) {
  if (!err) return false;
  if (err.errCode === -502005) return true;
  const msg = String(err.message || err.errMsg || err || '');
  return (
    msg.includes('-502005') ||
    msg.includes('not exist') ||
    msg.includes('NOT_EXIST') ||
    msg.includes('ResourceNotFound') ||
    msg.includes('Db or Table not exist')
  );
}

const ALLOWED_EFFECT = new Set([
  'none',
  'point',
  'mint',
  'fragment',
  'discount',
  'drink',
  'grand',
  'mid'
]);

const MAX_DISPLAY = 40;
const MAX_LABEL = 80;

/** 发券类：支持配置有效期策略（与 lotteryDraw / expireDailyVouchers 对齐） */
const VOUCHER_EFFECT_TYPES = new Set(['grand', 'mid', 'discount', 'drink']);

/** 与 lotteryToday 内置 36 张一致，供未配置模板时前端一键载入 */
function legacySuggestionAsTemplateCards() {
  const out = [];
  out.push({
    effectType: 'grand',
    displayContent: '楚秉杰',
    prizeLabel: '免1小时台费券（当日有效）',
    isWinner: true
  });
  out.push({
    effectType: 'mid',
    displayContent: '郑宇伯',
    prizeLabel: '9.9元/小时券',
    isWinner: true
  });
  for (let i = 0; i < 4; i++) {
    out.push({
      effectType: 'discount',
      displayContent: '6折券',
      prizeLabel: '当日6折券',
      isWinner: false
    });
  }
  for (let i = 1; i <= 6; i++) {
    out.push({
      effectType: 'fragment',
      displayContent: `碎片${i}`,
      prizeLabel: `碎片${i}/6`,
      isWinner: false
    });
  }
  for (let i = 0; i < 3; i++) {
    out.push({
      effectType: 'mint',
      displayContent: '薄荷豆',
      prizeLabel: '薄荷豆+1',
      isWinner: false
    });
  }
  for (let i = 0; i < 10; i++) {
    out.push({
      effectType: 'point',
      displayContent: '积分卡',
      prizeLabel: '+1积分',
      isWinner: false
    });
  }
  for (let i = 0; i < 3; i++) {
    out.push({
      effectType: 'drink',
      displayContent: '饮料',
      prizeLabel: '饮料一瓶',
      isWinner: false
    });
  }
  for (let i = 0; i < 8; i++) {
    out.push({
      effectType: 'none',
      displayContent: '谢谢参与',
      prizeLabel: '谢谢参与',
      isWinner: false
    });
  }
  return out;
}

async function getMerchantVenueId(OPENID) {
  const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (!userRes.data.length) return { error: '用户不存在', code: 'NO_USER' };
  const vid = userRes.data[0].merchantVenueId;
  if (!vid || String(vid).trim() === '') {
    return { error: '非商家账号或未绑定球房', code: 'NOT_MERCHANT' };
  }
  return { venueId: String(vid).trim() };
}

function sanitizeCards(raw) {
  if (!Array.isArray(raw)) return { error: 'cards 须为数组' };
  if (raw.length < 20 || raw.length > 100) {
    return { error: '卡片数量须在 20～100 之间' };
  }
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i] || {};
    const effectType = String(c.effectType != null ? c.effectType : 'none')
      .trim()
      .toLowerCase();
    if (!ALLOWED_EFFECT.has(effectType)) {
      return { error: `第 ${i + 1} 张 effectType 不合法，可选：${[...ALLOWED_EFFECT].join('、')}` };
    }
    let displayContent = String(c.displayContent != null ? c.displayContent : '').trim();
    if (!displayContent) displayContent = '谢谢参与';
    if (displayContent.length > MAX_DISPLAY) {
      return { error: `第 ${i + 1} 张 牌面主文案过长（最多 ${MAX_DISPLAY} 字）` };
    }
    let prizeLabel = String(c.prizeLabel != null ? c.prizeLabel : '').trim();
    if (!prizeLabel) prizeLabel = displayContent;
    if (prizeLabel.length > MAX_LABEL) {
      return { error: `第 ${i + 1} 张 副标题过长（最多 ${MAX_LABEL} 字）` };
    }
    const row = {
      effectType,
      displayContent,
      prizeLabel,
      isWinner: !!c.isWinner
    };
    if (VOUCHER_EFFECT_TYPES.has(effectType)) {
      const vpRaw = String(c.validityPolicy != null ? c.validityPolicy : 'validity_same_day')
        .trim()
        .toLowerCase();
      if (vpRaw === 'validity_relative_days') {
        const n = parseInt(c.validityDays, 10);
        if (!Number.isFinite(n) || n < 1 || n > 365) {
          return {
            error: `第 ${i + 1} 张「领取起 N 天」须填写 1～365 的整数`
          };
        }
        row.validityPolicy = 'validity_relative_days';
        row.validityDays = n;
      } else if (vpRaw === 'validity_same_day') {
        row.validityPolicy = 'validity_same_day';
      } else {
        return {
          error: `第 ${i + 1} 张 有效期策略不合法，请使用 validity_same_day 或 validity_relative_days`
        };
      }
    }
    out.push(row);
  }
  return { cards: out };
}

async function handleGet(OPENID) {
  const mv = await getMerchantVenueId(OPENID);
  if (mv.error) return { success: false, error: mv.error, code: mv.code };
  const { venueId } = mv;

  let res;
  try {
    res = await db.collection('lottery-pool-templates').where({ venueId }).limit(1).get();
  } catch (e) {
    if (isCollectionMissingError(e)) {
      console.warn('[manageLotteryTemplate] lottery-pool-templates 集合不存在，返回建议模板', e);
      return {
        success: true,
        data: {
          hasTemplate: false,
          venueId,
          cards: [],
          collectionMissing: true,
          suggestionCards: legacySuggestionAsTemplateCards()
        }
      };
    }
    throw e;
  }
  if (!res.data.length) {
    return {
      success: true,
      data: {
        hasTemplate: false,
        venueId,
        cards: [],
        suggestionCards: legacySuggestionAsTemplateCards()
      }
    };
  }
  const doc = res.data[0];
  if (doc.enabled === false) {
    return {
      success: true,
      data: {
        hasTemplate: false,
        venueId,
        disabled: true,
        cards: [],
        suggestionCards: legacySuggestionAsTemplateCards()
      }
    };
  }
  return {
    success: true,
    data: {
      hasTemplate: true,
      venueId,
      cards: doc.cards || [],
      cardCount: doc.cardCount || (doc.cards && doc.cards.length) || 0,
      updatedAt: doc.updatedAt || null
    }
  };
}

async function handleSave(OPENID, event) {
  const mv = await getMerchantVenueId(OPENID);
  if (mv.error) return { success: false, error: mv.error, code: mv.code };
  const { venueId } = mv;

  const sanitized = sanitizeCards(event && event.cards);
  if (sanitized.error) {
    return { success: false, error: sanitized.error, code: 'VALIDATION' };
  }
  const { cards } = sanitized;
  const now = db.serverDate();
  const payload = {
    venueId,
    enabled: true,
    cardCount: cards.length,
    cards,
    updatedAt: now,
    updatedBy: OPENID
  };

  let existing;
  try {
    existing = await db.collection('lottery-pool-templates').where({ venueId }).limit(1).get();
  } catch (e) {
    if (isCollectionMissingError(e)) {
      return {
        success: false,
        error:
          '数据库中尚未创建集合 lottery-pool-templates。请打开微信开发者工具 → 云开发 → 数据库 → 添加集合，名称填 lottery-pool-templates，保存后再点「保存模板」。',
        code: 'COLLECTION_NOT_CREATED'
      };
    }
    throw e;
  }
  if (existing.data.length) {
    await db.collection('lottery-pool-templates').doc(existing.data[0]._id).update({
      data: payload
    });
  } else {
    await db.collection('lottery-pool-templates').add({
      data: {
        ...payload,
        createdAt: now
      }
    });
  }

  return { success: true, data: { cardCount: cards.length } };
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const action = event && event.action ? String(event.action) : '';

  try {
    if (action === 'get') {
      return await handleGet(OPENID);
    }
    if (action === 'save') {
      return await handleSave(OPENID, event);
    }
    return { success: false, error: '未知 action，使用 get 或 save', code: 'BAD_REQUEST' };
  } catch (e) {
    console.error('[manageLotteryTemplate]', e);
    return { success: false, error: e.message || '操作失败', code: 'SERVER_ERROR' };
  }
};
