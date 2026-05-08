const { getNavLayout } = require('../../utils/system.js');
const { persistCurrentVenue } = require('../../utils/persistCurrentVenue.js');
const lotteryApi = require('../../apis/lottery.js');
const userApi = require('../../apis/user.js');
const { resolveVenuePickerSelection } = require('../../utils/venuePickerSelection.js');
const venuePickerKb = require('../../utils/venuePickerKeyboard.js');

function getVenueId() {
  try {
    const app = getApp();
    const g = app && app.globalData && app.globalData.currentVenueId;
    const s = wx.getStorageSync('currentVenueId');
    const raw = g || s || '';
    return raw ? String(raw).trim() : '';
  } catch (e) {
    console.warn('my-treasure getVenueId', e);
    return '';
  }
}

function getVenueDisplayName() {
  try {
    const app = getApp();
    const g = app && app.globalData && app.globalData.currentVenueName;
    const s = wx.getStorageSync('currentVenueName');
    const raw = g || s || '';
    return raw ? String(raw).trim() : '';
  } catch (e) {
    return '';
  }
}

function formatObtainedAt(v) {
  if (!v || v.obtainedAt == null) return '';
  const o = v.obtainedAt;
  if (typeof o === 'string') return o;
  try {
    const d = new Date(o);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    const hh = `${d.getHours()}`.padStart(2, '0');
    const mm = `${d.getMinutes()}`.padStart(2, '0');
    return `${y}-${m}-${day} ${hh}:${mm}`;
  } catch (e) {
    return '';
  }
}

const LOTTERY_VOUCHER_TYPES = ['grand', 'mid', 'discount', 'drink'];

function formatVoucherValidityHint(v) {
  if (!v || !LOTTERY_VOUCHER_TYPES.includes(v.type)) return '';
  const until =
    v.validUntil != null && String(v.validUntil).length >= 10 ? String(v.validUntil).slice(0, 10) : '';
  if (until) {
    const n = v.validityDays != null && v.validityDays !== '' ? String(v.validityDays) : '';
    const nPart = n ? `领取起 ${n} 个自然日` : '领取起多自然日';
    return `${nPart}内有效 · 最晚 ${until}（过期自动失效）`;
  }
  return '当日有效 · 未使用次日 0 点自动失效';
}

Page({
  data: {
    statusBarHeight: 20,
    vouchers: [],
    lotteryFragments: 0,
    mintBeans: 0,
    mintBeansThisMonth: 0,
    voucherScopeIndex: 0,
    voucherScopeLabels: ['当前店', '全部门店'],
    currentVenueName: '',
    currentVenueId: '',
    noVenueHint: false,
    voucherLoadError: '',
    showVenuePicker: false,
    venueList: [],
    filteredVenues: [],
    venueSearchKeyword: '',
    venuePickerKbPad: 0
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.syncVenueUi();
    this.loadTreasures();
  },

  onShow() {
    this.syncVenueUi();
    this.loadTreasures();
  },

  syncVenueUi() {
    const currentVenueId = getVenueId();
    let name = getVenueDisplayName();
    if (currentVenueId && !name) {
      name = '未命名球房';
    }
    const voucherScopeLabels =
      name && currentVenueId
        ? [`只看主场券（${name}）`, '全部门店']
        : ['未设主场', '全部门店'];
    this.setData({
      currentVenueId,
      currentVenueName: name,
      voucherScopeLabels,
      noVenueHint: !currentVenueId
    });
  },

  onVoucherScopeChange(e) {
    const idx = parseInt(e.detail.value, 10);
    if (Number.isNaN(idx) || idx === this.data.voucherScopeIndex) return;
    this.setData({ voucherScopeIndex: idx });
    this.loadTreasures();
  },

  async loadTreasures() {
    const vid = getVenueId();
    if (!vid) {
      this.setData({
        vouchers: [],
        voucherLoadError: 'NO_VENUE',
        lotteryFragments: 0,
        mintBeans: 0,
        mintBeansThisMonth: 0
      });
      return;
    }

    wx.showLoading({ title: '加载中...' });
    try {
      const scope = this.data.voucherScopeIndex === 1 ? 'all' : 'venue';
      const res = await lotteryApi.fetchMyWins({ voucherScope: scope });
      if (!res.success) {
        this.setData({
          voucherLoadError: res.code || res.error || '加载失败',
          vouchers: []
        });
        if (res.code === 'NO_VENUE') {
          wx.showToast({ title: '请先选择球房', icon: 'none' });
        }
        return;
      }
      if (res.data) {
        const raw = res.data.vouchers || [];
        const vouchers = raw.map((v, index) => ({
          ...v,
          _key: v.voucherId ? String(v.voucherId) : `v-${index}`,
          obtainedAtText: formatObtainedAt(v),
          validityHint: formatVoucherValidityHint(v),
          sourceLine:
            v.sourceVenueName && String(v.sourceVenueName).trim()
              ? `来源：${v.sourceVenueName}`
              : v.sourceVenueId
                ? '来源：门店券'
                : ''
        }));
        const lotteryFragments = res.data.lotteryFragments || 0;
        const mintBeans = res.data.mintBeans != null ? res.data.mintBeans : 0;
        const mintBeansThisMonth =
          res.data.mintBeansThisMonth != null ? res.data.mintBeansThisMonth : 0;
        this.setData({
          vouchers,
          lotteryFragments,
          mintBeans,
          mintBeansThisMonth,
          voucherLoadError: ''
        });
      }
    } catch (e) {
      console.error('加载宝物失败', e);
      this.setData({ voucherLoadError: e.message || '错误', vouchers: [] });
    } finally {
      wx.hideLoading();
    }
  },

  onBack() {
    venuePickerKb.onVenuePickerSearchBlur(this);
    wx.navigateBack();
  },

  onUnload() {
    venuePickerKb.onVenuePickerSearchBlur(this);
  },

  onGoSelectVenue() {
    this.openVenuePicker();
  },

  async openVenuePicker() {
    if (this._openingVenuePicker) return;
    this._openingVenuePicker = true;
    wx.showLoading({ title: '加载中...', mask: true });
    try {
      const res = await userApi.loadVenuePickerList({});
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this.setData({
          venueList: venues,
          filteredVenues: venues,
          venueSearchKeyword: '',
          venuePickerKbPad: 0,
          showVenuePicker: true
        });
      } else {
        wx.showToast({ title: '加载球房列表失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('my-treasure openVenuePicker', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this._openingVenuePicker = false;
    }
  },

  onVenuePickerSearchFocus() {
    venuePickerKb.onVenuePickerSearchFocus(this);
  },

  onVenuePickerSearchBlur() {
    venuePickerKb.onVenuePickerSearchBlur(this);
  },

  onVenueSearchInput(e) {
    const raw = e.detail.value != null ? String(e.detail.value) : '';
    this.setData({ venueSearchKeyword: raw });
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    this._venueSearchTimer = setTimeout(() => {
      this.reloadTreasureVenuePickerList();
    }, 320);
  },

  async reloadTreasureVenuePickerList() {
    if (!this.data.showVenuePicker) return;
    const kw = (this.data.venueSearchKeyword || '').trim();
    try {
      wx.showLoading({ title: '加载中...', mask: true });
      const res = await userApi.loadVenuePickerList({ keyword: kw });
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this.setData({ venueList: venues, filteredVenues: venues });
      } else {
        wx.showToast({ title: res.error || '加载失败', icon: 'none' });
        this.setData({ venueList: [], filteredVenues: [] });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('reloadTreasureVenuePickerList', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  async onVenuePickerItemTap(e) {
    const { id, name } = resolveVenuePickerSelection(e, this.data.filteredVenues);
    if (!id) return;
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    venuePickerKb.onVenuePickerSearchBlur(this);
    await persistCurrentVenue(id, name || '');
    this.setData({
      showVenuePicker: false,
      venueSearchKeyword: ''
    });
    this.syncVenueUi();
    this.loadTreasures();
  },

  onCloseVenuePicker() {
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    venuePickerKb.onVenuePickerSearchBlur(this);
    this.setData({ showVenuePicker: false, venueSearchKeyword: '' });
  },

  onGoLottery() {
    wx.navigateTo({ url: '/package-lottery/new-tu/new-tu' });
  },

  onUseVoucher(e) {
    const id = e.currentTarget.dataset.voucherId;
    if (!id) {
      wx.showToast({ title: '券数据异常', icon: 'none' });
      return;
    }
    const vid = getVenueId();
    const q = `voucherId=${encodeURIComponent(id)}${vid ? `&venueId=${encodeURIComponent(vid)}` : ''}`;
    wx.navigateTo({
      url: `/pages/voucher-redeem/voucher-redeem?${q}`
    });
  }
});
