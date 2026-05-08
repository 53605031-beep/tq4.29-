const merchantApi = require('../../apis/merchant.js');

const EFFECT_VALUES = ['none', 'point', 'mint', 'fragment', 'discount', 'drink', 'grand', 'mid'];
const EFFECT_LABELS = [
  '谢谢参与',
  '积分',
  '薄荷豆',
  '碎片',
  '折扣券',
  '饮料',
  '当日大奖',
  '当日中奖'
];

const VOUCHER_EFFECT_TYPES = new Set(['grand', 'mid', 'discount', 'drink']);

const VALIDITY_LABELS = ['当日有效', '领取起 N 个自然日'];

function effectIndex(et) {
  const i = EFFECT_VALUES.indexOf(String(et || 'none').trim().toLowerCase());
  return i < 0 ? 0 : i;
}

function isVoucherEffectType(et) {
  return VOUCHER_EFFECT_TYPES.has(String(et || '').trim().toLowerCase());
}

function validityPolicyPickerIndex(policy) {
  return policy === 'validity_relative_days' ? 1 : 0;
}

function decorateCards(cards) {
  return (cards || []).map((c) => {
    const effectType = String(c.effectType || 'none').trim().toLowerCase();
    const showV = isVoucherEffectType(effectType);
    let validityPolicy =
      c.validityPolicy === 'validity_relative_days' ? 'validity_relative_days' : 'validity_same_day';
    let validityDays = parseInt(c.validityDays, 10);
    if (!Number.isFinite(validityDays) || validityDays < 1) validityDays = 7;
    if (validityDays > 365) validityDays = 365;
    if (!showV) {
      validityPolicy = 'validity_same_day';
      validityDays = 7;
    }
    return {
      effectType,
      displayContent: c.displayContent != null ? String(c.displayContent) : '',
      prizeLabel: c.prizeLabel != null ? String(c.prizeLabel) : '',
      isWinner: !!c.isWinner,
      validityPolicy,
      validityDays,
      _effectIdx: effectIndex(c.effectType),
      _validityIdx: showV ? validityPolicyPickerIndex(validityPolicy) : 0,
      _showValidity: showV
    };
  });
}

Page({
  data: {
    hallName: '',
    hasTemplate: false,
    disabled: false,
    cards: [],
    effectLabels: EFFECT_LABELS,
    validityLabels: VALIDITY_LABELS,
    saving: false,
    loading: true
  },

  onShow() {
    this.bootstrap();
  },

  async bootstrap() {
    const v = await merchantApi.getMyVenue();
    if (!v.success || !v.data) {
      wx.showToast({ title: v.error || '非商家或未绑定球房', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }
    this.setData({ hallName: v.data.name || '本店', loading: true });
    await this.loadTemplate();
  },

  async loadTemplate() {
    try {
      const r = await merchantApi.getLotteryTemplate();
      if (!r.success) {
        throw new Error(r.error || '加载失败');
      }
      const d = r.data || {};
      let cards = [];
      if (d.hasTemplate && Array.isArray(d.cards) && d.cards.length) {
        cards = decorateCards(d.cards);
      } else if (Array.isArray(d.suggestionCards) && d.suggestionCards.length) {
        cards = decorateCards(d.suggestionCards);
      }
      this.setData({
        hasTemplate: !!d.hasTemplate,
        disabled: !!d.disabled,
        cards,
        loading: false
      });
    } catch (e) {
      console.error('[merchant-lottery-config]', e);
      wx.showToast({ title: e.message || '加载失败', icon: 'none' });
      this.setData({ cards: [], loading: false });
    }
  },

  onPickEffect(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    if (Number.isNaN(idx)) return;
    const j = Number(e.detail.value);
    const et = EFFECT_VALUES[j] || 'none';
    const cards = this.data.cards.slice();
    if (!cards[idx]) return;
    const row = cards[idx];
    const showV = isVoucherEffectType(et);
    let validityPolicy = row.validityPolicy || 'validity_same_day';
    let validityDays = parseInt(row.validityDays, 10);
    if (!Number.isFinite(validityDays) || validityDays < 1) validityDays = 7;
    if (validityDays > 365) validityDays = 365;
    if (!showV) {
      validityPolicy = 'validity_same_day';
      validityDays = 7;
    }
    cards[idx] = {
      ...row,
      effectType: et,
      _effectIdx: j,
      _showValidity: showV,
      validityPolicy,
      validityDays,
      _validityIdx: showV ? validityPolicyPickerIndex(validityPolicy) : 0
    };
    this.setData({ cards });
  },

  onPickValidity(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    if (Number.isNaN(idx)) return;
    const j = Number(e.detail.value);
    const policy = j === 1 ? 'validity_relative_days' : 'validity_same_day';
    const cards = this.data.cards.slice();
    const row = cards[idx];
    if (!row || !row._showValidity) return;
    let validityDays = parseInt(row.validityDays, 10);
    if (!Number.isFinite(validityDays) || validityDays < 1) validityDays = 7;
    if (validityDays > 365) validityDays = 365;
    cards[idx] = {
      ...row,
      validityPolicy: policy,
      _validityIdx: j,
      validityDays
    };
    this.setData({ cards });
  },

  onValidityDaysInput(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    if (Number.isNaN(idx)) return;
    const raw = e.detail.value != null ? String(e.detail.value) : '';
    const cards = this.data.cards.slice();
    if (!cards[idx]) return;
    let n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 1) {
      n = 1;
    }
    if (n > 365) n = 365;
    cards[idx] = { ...cards[idx], validityDays: n };
    this.setData({ cards });
  },

  onDisplayInput(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const v = e.detail.value != null ? String(e.detail.value) : '';
    const cards = this.data.cards.slice();
    if (!cards[idx]) return;
    cards[idx] = { ...cards[idx], displayContent: v };
    this.setData({ cards });
  },

  onLabelInput(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const v = e.detail.value != null ? String(e.detail.value) : '';
    const cards = this.data.cards.slice();
    if (!cards[idx]) return;
    cards[idx] = { ...cards[idx], prizeLabel: v };
    this.setData({ cards });
  },

  onWinnerChange(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const on = !!e.detail.value;
    const cards = this.data.cards.slice();
    if (!cards[idx]) return;
    cards[idx] = { ...cards[idx], isWinner: on };
    this.setData({ cards });
  },

  onAddCard() {
    if (this.data.cards.length >= 100) {
      wx.showToast({ title: '最多 100 张', icon: 'none' });
      return;
    }
    const cards = this.data.cards.concat([
      {
        effectType: 'none',
        displayContent: '谢谢参与',
        prizeLabel: '谢谢参与',
        isWinner: false,
        validityPolicy: 'validity_same_day',
        validityDays: 7,
        _effectIdx: 0,
        _validityIdx: 0,
        _showValidity: false
      }
    ]);
    this.setData({ cards });
  },

  onRemoveLast() {
    if (this.data.cards.length <= 20) {
      wx.showToast({ title: '至少保留 20 张', icon: 'none' });
      return;
    }
    const cards = this.data.cards.slice(0, -1);
    this.setData({ cards });
  },

  async onReloadSuggestion() {
    wx.showLoading({ title: '载入中…', mask: true });
    try {
      const r = await merchantApi.getLotteryTemplate();
      wx.hideLoading();
      if (!r.success) {
        throw new Error(r.error || '失败');
      }
      const d = r.data || {};
      const sug = d.suggestionCards || [];
      if (!sug.length) {
        wx.showToast({ title: '无建议数据', icon: 'none' });
        return;
      }
      this.setData({ cards: decorateCards(sug) });
      wx.showToast({ title: '已载入建议 36 张', icon: 'none' });
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: e.message || '失败', icon: 'none' });
    }
  },

  async onSave() {
    if (this.data.saving) return;
    const n = this.data.cards.length;
    if (n < 20 || n > 100) {
      wx.showToast({ title: '须 20～100 张', icon: 'none' });
      return;
    }
    const payload = this.data.cards.map((c) => {
      const row = {
        effectType: c.effectType,
        displayContent: (c.displayContent || '').trim(),
        prizeLabel: (c.prizeLabel || '').trim(),
        isWinner: !!c.isWinner
      };
      if (isVoucherEffectType(c.effectType)) {
        row.validityPolicy =
          c.validityPolicy === 'validity_relative_days' ? 'validity_relative_days' : 'validity_same_day';
        if (row.validityPolicy === 'validity_relative_days') {
          let n = parseInt(c.validityDays, 10);
          if (!Number.isFinite(n) || n < 1) n = 7;
          if (n > 365) n = 365;
          row.validityDays = n;
        }
      }
      return row;
    });
    this.setData({ saving: true });
    wx.showLoading({ title: '保存中…', mask: true });
    try {
      const r = await merchantApi.saveLotteryTemplate(payload);
      if (!r.success) {
        throw new Error(r.error || '保存失败');
      }
      wx.showToast({ title: '已保存', icon: 'success' });
      this.setData({ hasTemplate: true });
    } catch (e) {
      wx.showToast({ title: e.message || '保存失败', icon: 'none' });
    } finally {
      wx.hideLoading();
      this.setData({ saving: false });
    }
  }
});
