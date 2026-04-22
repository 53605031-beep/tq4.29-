const { getNavLayout } = require("../../utils/system.js");
const lotteryApi = require("../../apis/lottery.js");

Page({
  data: {
    statusBarHeight: 20,
    vouchers: [],
    lotteryFragments: 0,
    totalScore: 0
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.loadTreasures();
  },

  onShow() {
    this.loadTreasures();
  },

  async loadTreasures() {
    wx.showLoading({ title: '加载中...' });
    try {
      const res = await lotteryApi.fetchMyWins();
      if (res.success && res.data) {
        const vouchers = res.data.vouchers || [];
        const lotteryFragments = res.data.lotteryFragments || 0;
        const totalScore = res.data.totalScore || 0;
        this.setData({ vouchers, lotteryFragments, totalScore });
      }
    } catch (e) {
      console.error('加载宝物失败', e);
    } finally {
      wx.hideLoading();
    }
  },

  onBack() {
    wx.navigateBack();
  }
});
