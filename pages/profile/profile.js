const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    userName: "球友",
    userLevel: "LV.24",
    pointsDisplay: "1,250",
    progressPercent: 85,
    progressLabel: "850 / 1000",
    menuRows: [
      { id: "rank", title: "排行榜", icon: "/images/icons/icon-leaderboard.svg" },
      { id: "history", title: "对战记录", icon: "/images/icons/icon-history.svg" },
      { id: "train", title: "技术训练", icon: "/images/icons/icon-analytics.svg" },
      { id: "merchant", title: "商家入驻", icon: "/images/icons/icon-store.svg" },
      { id: "admin", title: "管理员后台", icon: "/images/icons/icon-admin-panel.svg" }
    ]
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onSettings() {
    wx.showToast({ title: "设置", icon: "none" });
  },

  onGoSign() {
    wx.showToast({ title: "去签到", icon: "none" });
  },

  onCheckIn() {
    wx.showToast({ title: "立即签到", icon: "none" });
  },

  onMenuTap(e) {
    const { id } = e.currentTarget.dataset;
    if (id === "admin") {
      wx.navigateTo({ url: "/pages/admin-dashboard/admin-dashboard" });
      return;
    }
    if (id === "merchant") {
      wx.navigateTo({ url: "/pages/merchant-entry/merchant-entry" });
      return;
    }
    wx.showToast({ title: id, icon: "none" });
  }
});
