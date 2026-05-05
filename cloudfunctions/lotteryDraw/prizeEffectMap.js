/**
 * 【重要】奖品类型 / effectType 规则（云函数 lotteryDraw 运行副本）
 *
 * 须放在本目录：微信云「上传并部署」只打包当前函数文件夹，不能用 ../utils/ 共用一份文件。
 *
 * 【同步】改下面 ALLOWED_EFFECT、accountingPrizeType 等任何逻辑时，必须与下面文件保持完全一致：
 *   cloudfunctions/manageLotteryTemplate/prizeEffectMap.js
 * 否则会出现：商家模板能保存、玩家抽奖/账务却按另一套规则跑。
 *
 * 【部署】改完后务必分别重新「上传并部署」：lotteryDraw、manageLotteryTemplate。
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
