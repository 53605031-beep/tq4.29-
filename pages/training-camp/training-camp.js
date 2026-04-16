const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    courses: [
      { id: 1, name: '台球基础姿势与握杆', lessons: 8, thumb: '/images/icons/icon-school.svg' },
      { id: 2, name: '瞄准技巧精讲', lessons: 12, thumb: '/images/icons/icon-school.svg' },
      { id: 3, name: '力量控制与走位', lessons: 10, thumb: '/images/icons/icon-school.svg' }
    ]
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({
      statusBarHeight: nav.statusBarHeight
    });
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  onBackTap() {
    wx.navigateBack();
  }
});
