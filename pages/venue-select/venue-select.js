const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    currentTab: 0,
    selectedIndex: 0,
    venues: [
      {
        id: 1,
        name: "星爵台球俱乐部",
        address: "朝阳区建国路88号SOHO现代城",
        distance: "1.2km",
        status: "active",
        image: "/images/venues/venue-1.png"
      },
      {
        id: 2,
        name: "乔氏台球旗舰店",
        address: "海淀区中关村大街15号",
        distance: "3.5km",
        status: "",
        image: "/images/venues/venue-2.png"
      },
      {
        id: 3,
        name: "丁俊晖台球俱乐部",
        address: "东城区王府井大街2号",
        distance: "4.8km",
        status: "busy",
        image: "/images/venues/venue-3.png"
      }
    ]
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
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
    const venue = this.data.venues[this.data.selectedIndex];
    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];
    prevPage.setData({
      venue: {
        name: venue.name,
        address: venue.address
      }
    });
    wx.navigateBack();
  },

  onAddVenue() {
    wx.navigateTo({ url: "/pages/add-venue/add-venue" });
  }
});
