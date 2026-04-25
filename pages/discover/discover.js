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
    wx.navigateTo({
      url: '/pages/lottery/lottery'
    });
  },

  onTrainingCamp() {
    wx.navigateTo({
      url: '/pages/training-camp/training-camp'
    });
  },

  onEveryoneMatch() {
    wx.showToast({ title: '人人赛', icon: 'none' });
  },

  onDailyGame() {
    wx.navigateTo({
      url: '/pages/new-tu/new-tu'
    });
  },

  onCommunity() {
    wx.showToast({ title: '社区', icon: 'none' });
  },

  onLadderRank() {
    wx.navigateTo({
      url: '/pages/ladder-rank/ladder-rank'
    });
  },

  onBenefits() {
    wx.navigateTo({
      url: '/pages/benefits/benefits'
    });
  },

  onUserTap() {
    wx.showToast({ title: '个人中心', icon: 'none' });
  },

  onNotifyTap() {
    wx.showToast({ title: '通知中心', icon: 'none' });
  }
});
