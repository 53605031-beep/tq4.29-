const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    games: [
      { id: 1, name: '谁是卧底', players: 1280, thumb: '/images/icons/icon-gamepad.svg' },
      { id: 2, name: '你画我猜', players: 856, thumb: '/images/icons/icon-gamepad.svg' },
      { id: 3, name: '抢凳子大赛', players: 642, thumb: '/images/icons/icon-gamepad.svg' }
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
