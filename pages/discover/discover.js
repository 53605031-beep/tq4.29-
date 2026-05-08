const { getNavLayout } = require("../../utils/system.js");
const lotteryApi = require("../../apis/lottery.js");
const app = getApp();

Page({
  data: {
    statusBarHeight: 20,
    showLotteryBadge: false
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
    this.checkLotteryStatus();
  },

  async checkLotteryStatus() {
    try {
      const result = await lotteryApi.fetchMyWins();
      if (!result.success || !result.data) {
        this.setData({ showLotteryBadge: false });
        return;
      }
      const lastDrawTime = result.data.lastDrawTime;
      const nextDrawTime = result.data.nextDrawTime;

      if (!lastDrawTime || !nextDrawTime) {
        this.setData({ showLotteryBadge: true });
        return;
      }

      const now = Date.now();
      const nextTs = new Date(nextDrawTime).getTime();
      if (now >= nextTs) {
        this.setData({ showLotteryBadge: true });
      } else {
        this.setData({ showLotteryBadge: false });
      }
    } catch (err) {
      console.error('检查抽奖状态失败', err);
    }
  },

  onTrainingCamp() {
    wx.showToast({
      title: '敬请期待',
      icon: 'none'
    });
  },

  onEveryoneMatch() {
    wx.showToast({ title: '人人赛', icon: 'none' });
  },

  onDailyGame() {
    let vid = (app.globalData.currentVenueId || '').trim();
    try {
      if (!vid) vid = (wx.getStorageSync('currentVenueId') || '').trim();
    } catch (e) {
      console.warn('discover onDailyGame read venue', e);
    }
    if (!vid) {
      wx.navigateTo({
        url: '/pages/venue-select/venue-select?scene=newtu'
      });
      return;
    }
    if (vid && !app.globalData.currentVenueId) {
      app.globalData.currentVenueId = vid;
      try {
        app.globalData.currentVenueName = wx.getStorageSync('currentVenueName') || '';
      } catch (e2) {
        app.globalData.currentVenueName = '';
      }
    }
    wx.navigateTo({
      url: '/package-lottery/new-tu/new-tu'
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
    const venueId = app.globalData.currentVenueId || '';
    if (venueId) {
      wx.navigateTo({
        url: `/pages/benefits/benefits?venueId=${venueId}`
      });
    } else {
      wx.navigateTo({
        url: '/pages/venue-select/venue-select?scene=benefits'
      });
    }
  },

  onUserTap() {
    wx.showToast({ title: '个人中心', icon: 'none' });
  },

  onNotifyTap() {
    wx.showToast({ title: '通知中心', icon: 'none' });
  }
});
