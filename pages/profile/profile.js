Page({
  data: {
    userInfo: {
      avatarUrl: '/images/default-avatar.png',
      nickname: '球友',
      levelText: 'LV.24',
      credits: 100,
      pointsStr: '1,250',
      title: '黄金球员'
    },
    taskProgress: {
      current: 850,
      total: 1000
    },
    taskProgressPercent: 85
  },

  onLoad() {
    const { current, total } = this.data.taskProgress;
    this.setData({
      taskProgressPercent: Math.min(100, Math.round((current / total) * 100))
    });
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
  },

  goBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/home/home' });
    }
  },

  goToRanking() {
    wx.navigateTo({
      url: '/pages/ranking/ranking'
    });
  },

  goToMatchHistory() {
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || userInfo.role !== 'admin') {
      wx.showToast({ title: '对战记录功能开发中', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: '/pages/match-record/match-record'
    });
  },

  goToTraining() {
    wx.showToast({ title: '技术训练功能开发中', icon: 'none' });
  },

  goToMerchantApply() {
    wx.navigateTo({
      url: '/pages/merchant-entry/merchant-entry'
    });
  },

  goToAdmin() {
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || userInfo.role !== 'admin') {
      wx.showToast({ title: '无权限访问，请联系管理员', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: '/pages/admin-dashboard/admin-dashboard'
    });
  },

  goToSettings() {
    wx.showToast({
      title: '设置功能开发中',
      icon: 'none'
    });
  },

  doCheckin() {
    wx.showToast({
      title: '签到成功 +10积分',
      icon: 'success'
    });
  }
});
