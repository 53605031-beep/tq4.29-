const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20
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

  onDailyLottery() {
    wx.showToast({ title: '每日抽奖', icon: 'none' });
  },

  onTrainingCamp() {
    wx.showToast({ title: '台球训练营', icon: 'none' });
  },

  onEveryoneMatch() {
    wx.showToast({ title: '人人赛', icon: 'none' });
  },

  onDailyGame() {
    wx.showToast({ title: '每日游戏', icon: 'none' });
  },

  onCommunity() {
    wx.showToast({ title: '社区', icon: 'none' });
  },

  onLadderRank() {
    wx.navigateTo({
      url: '/pages/ladder-rank/ladder-rank'
    });
  },

  onUserTap() {
    wx.showToast({ title: '个人中心', icon: 'none' });
  },

  onNotifyTap() {
    wx.showToast({ title: '通知中心', icon: 'none' });
  }
});
