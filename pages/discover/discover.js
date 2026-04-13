Page({
  data: {},

  onLoad() {},

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  onCardTap(e) {
    const index = e.currentTarget.dataset.index;
    const names = ['每日抽奖', '训练营', '人人赛', '每日游戏'];
    wx.showToast({ title: names[index], icon: 'none' });
  },

  onBannerTap() {
    wx.showToast({ title: '热门活动', icon: 'none' });
  }
});
