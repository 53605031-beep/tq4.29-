const { getNavLayout } = require("../../utils/system.js");
const { getVenueList } = require("../../apis/user.js");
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
    this.setData({ isLoading: true });
    wx.showLoading({ title: '加载中...', mask: true });
    const res = await getVenueList({ page: 1, pageSize: 100 });
    wx.hideLoading();
    const venues = res.success && res.data ? (res.data.list || []) : [];
    const keyword = (this.data.venueSearchKeyword || '').trim().toLowerCase();
    const filteredVenues = !keyword
      ? venues
      : venues.filter(
          (v) =>
            (v.name || '').toLowerCase().includes(keyword) ||
            (v.address || '').toLowerCase().includes(keyword)
        );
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

  onVenueSearchInput(e) {
    const raw = (e.detail.value || '').trim();
    const keyword = raw.toLowerCase();
    const { venues } = this.data;
    if (!keyword) {
      this.setData({ venueSearchKeyword: '', filteredVenues: venues, selectedIndex: -1 });
      return;
    }
    const filtered = venues.filter(
      (v) =>
        (v.name || '').toLowerCase().includes(keyword) ||
        (v.address || '').toLowerCase().includes(keyword)
    );
    this.setData({ venueSearchKeyword: raw, filteredVenues: filtered, selectedIndex: -1 });
  },

  onBack() {
    wx.navigateBack();
  },

  onSwitchTab(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ currentTab: index });
  },

  onSelectVenue(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ selectedIndex: index });
  },

  onConfirm() {
    const { selectedIndex, filteredVenues, scene } = this.data;
    const list = filteredVenues && filteredVenues.length ? filteredVenues : this.data.venues;
    if (selectedIndex < 0) {
      wx.showToast({ title: '请先选择球房', icon: 'none' });
      return;
    }
    const venue = list[selectedIndex];
    const venueId = venue.id || venue._id || '';
    const venueName = venue.name || '';

    app.globalData.currentVenueId = venueId;
    app.globalData.currentVenueName = venueName;
    wx.setStorageSync('currentVenueId', venueId);
    wx.setStorageSync('currentVenueName', venueName);

    if (scene === 'benefits') {
      wx.redirectTo({
        url: `/pages/benefits/benefits?venueId=${venueId}`
      });
      return;
    }

    if (scene === 'newtu') {
      wx.redirectTo({ url: '/pages/new-tu/new-tu' });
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
