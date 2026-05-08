const { getNavLayout } = require("../../utils/system.js");
const userApi = require("../../apis/user.js");
const { persistCurrentVenue } = require("../../utils/persistCurrentVenue.js");
const venuePickerKb = require("../../utils/venuePickerKeyboard.js");
const app = getApp();

Page({
  data: {
    statusBarHeight: 20,
    currentTab: 0,
    selectedIndex: -1,
    currentVenueId: '',
    venues: [],
    filteredVenues: [],
    venueSearchKeyword: '',
    venuePickerKbPad: 0,
    isLoading: true,
    scene: ''
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.setData({ 
      currentVenueId: options.venueId || '',
      scene: options.scene || ''
    });
    this.loadVenues();
  },

  async loadVenues() {
    const kw = (this.data.venueSearchKeyword || '').trim();
    this.setData({ isLoading: true });
    wx.showLoading({ title: '加载中...', mask: true });
    const res = await userApi.loadVenuePickerList({ keyword: kw });
    wx.hideLoading();
    const venues = res.success && res.data ? res.data.list || [] : [];
    const filteredVenues = venues;
    this.setData({ venues, filteredVenues, isLoading: false });

    if (res.success && res.data) {
      const { currentVenueId } = this.data;
      if (currentVenueId) {
        const idx = filteredVenues.findIndex((v) => (v.id || v._id) === currentVenueId);
        if (idx >= 0) {
          this.setData({ selectedIndex: idx });
          return;
        }
      }
    } else {
      wx.showToast({ title: '加载球房失败', icon: 'none' });
      this.setData({ venues: [], filteredVenues: [] });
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
    this.setData({ venueSearchKeyword: raw, selectedIndex: -1 });
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    this._venueSearchTimer = setTimeout(() => {
      this.loadVenues();
    }, 320);
  },

  onBack() {
    venuePickerKb.onVenuePickerSearchBlur(this);
    wx.navigateBack();
  },

  onUnload() {
    venuePickerKb.onVenuePickerSearchBlur(this);
  },

  onSwitchTab(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ currentTab: index });
  },

  onSelectVenue(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ selectedIndex: index });
  },

  async onConfirm() {
    venuePickerKb.onVenuePickerSearchBlur(this);
    const { selectedIndex, filteredVenues, scene } = this.data;
    const list = filteredVenues && filteredVenues.length ? filteredVenues : this.data.venues;
    if (selectedIndex < 0) {
      wx.showToast({ title: '请先选择球房', icon: 'none' });
      return;
    }
    const venue = list[selectedIndex];
    const venueId = venue.id || venue._id || '';
    const venueName = venue.name || '';

    await persistCurrentVenue(venueId, venueName);

    if (scene === 'benefits') {
      wx.redirectTo({
        url: `/pages/benefits/benefits?venueId=${venueId}`
      });
      return;
    }

    if (scene === 'newtu') {
      wx.redirectTo({ url: '/package-lottery/new-tu/new-tu' });
      return;
    }

    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];
    if (prevPage) {
      prevPage.setData({
        venue: {
          id: venueId,
          name: venueName,
          address: venue.address || '',
          location: venue.location || null
        }
      });
    }
    wx.navigateBack();
  },

  onRefresh() {
    this.loadVenues();
  }
});
