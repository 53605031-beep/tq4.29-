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
      if (result.success && result.data) {
        const canDraw = result.data.canDraw !== false;
        const lastDrawTime = result.data.lastDrawTime;
        
        if (!lastDrawTime) {
          this.setData({ showLotteryBadge: true });
          return;
        }
        
        const now = new Date().getTime();
        const lastDraw = new Date(lastDrawTime).getTime();
        const cooldownMs = 2 * 1000;
        
        if (now - lastDraw >= cooldownMs) {
          this.setData({ showLotteryBadge: true });
        } else {
          this.setData({ showLotteryBadge: false });
        }
      }
    } catch (err) {
      console.error('检查抽奖状态失败', err);
    }
  },

  onDailyLottery() {
    wx.navigateTo({
      url: '/pages/lottery/lottery'
    });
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
