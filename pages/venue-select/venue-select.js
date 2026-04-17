const { getNavLayout } = require("../../utils/system.js");
const { getVenueList } = require("../../apis/user.js");

Page({
  data: {
    statusBarHeight: 20,
    currentTab: 0,
    selectedIndex: -1,
    venues: [],
    isLoading: true
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.loadVenues();
  },

    async loadVenues() {
    this.setData({ isLoading: true });
    const res = await getVenueList({});
    if (res.success && res.data) {
      this.setData({ venues: res.data.list || [] });
    } else {
      wx.showToast({ title: "加载球房失败", icon: "none" });
      this.setData({ venues: [] });
    }
    this.setData({ isLoading: false });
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
    const { selectedIndex, venues } = this.data;
    if (selectedIndex < 0) {
      wx.showToast({ title: "请先选择球房", icon: "none" });
      return;
    }
    const venue = venues[selectedIndex];
    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];
    if (prevPage) {
      prevPage.setData({
        venue: {
          id: venue.id || venue._id || '',
          name: venue.name,
          address: venue.address || ''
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
