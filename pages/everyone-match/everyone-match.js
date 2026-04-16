const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    matches: [
      { id: 1, name: '周末台球争霸赛', time: '周六 14:00', prize: '500' },
      { id: 2, name: '晚间快速赛', time: '每日 20:00', prize: '200' },
      { id: 3, name: '新���法手训练赛', time: '周日 10:00', prize: '100' }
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
