/**
 * 奖池 effectType —— 仓库内【参考副本】，线上云函数不会加载本文件。
 *
 * 线上实际运行的是（须与这里逻辑保持一致，改规则要三处一起核对）：
 *   cloudfunctions/lotteryDraw/prizeEffectMap.js
 *   cloudfunctions/manageLotteryTemplate/prizeEffectMap.js
 *
 * 【必读】只改本文件不会生效；必须同步改上述两个文件，并分别重新部署 lotteryDraw、manageLotteryTemplate。
 *
 * accountingPrizeType：账务与冷却用的「等价类型」（如 manual_display_only → none）。
 */

const ALLOWED_EFFECT = new Set([
  'none',
  'point',
  'mint',
  'fragment',
  'discount',
  'drink',
  'grand',
  'mid',
  'manual_display_only'
]);

function accountingPrizeType(card) {
  const raw = card && (card.effectType != null ? card.effectType : card.prizeType);
  const t = String(raw != null ? raw : 'none')
    .trim()
    .toLowerCase();
  if (t === 'manual_display_only') return 'none';
  return t || 'none';
}

module.exports = {
  ALLOWED_EFFECT,
  accountingPrizeType
};
