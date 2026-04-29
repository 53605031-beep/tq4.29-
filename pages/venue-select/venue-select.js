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
    const res = await getVenueList({});
    wx.hideLoading();
    const venues = res.success && res.data ? (res.data.list || []) : [];
    this.setData({ venues, isLoading: false });

    if (res.success && res.data) {
      const { currentVenueId } = this.data;
      if (currentVenueId) {
        const idx = venues.findIndex(v => (v.id || v._id) === currentVenueId);
        if (idx >= 0) {
          this.setData({ selectedIndex: idx });
          return;
        }
      }
    } else {
      wx.showToast({ title: "加载球房失败", icon: "none" });
      this.setData({ venues: [] });
    }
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
    const { selectedIndex, venues, scene } = this.data;
    if (selectedIndex < 0) {
      wx.showToast({ title: "请先选择球房", icon: "none" });
      return;
    }
    const venue = venues[selectedIndex];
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

  onAddVenue() {
    wx.navigateTo({ url: "/pages/add-venue/add-venue" });
  },

  onRefresh() {
    this.loadVenues();
  }
});
