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
      { id: "credit", title: "信用中心", icon: "/images/icons/icon-credit.svg" },
      { id: "history", title: "对战记录", icon: "/images/icons/icon-history.svg" },
      { id: "train", title: "技术训练", icon: "/images/icons/icon-analytics.svg" },
      { id: "merchant", title: "商家入驻和管理", icon: "/images/icons/icon-store.svg" },
      { id: "admin", title: "管理员后台", icon: "/images/icons/icon-admin-panel.svg" }
    ]
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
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
      const userInfo = wx.getStorageSync("userInfo");
      if (!userInfo || userInfo.role !== "admin") {
        wx.showToast({ title: "无权限访问，请联系管理员", icon: "none" });
        return;
      }
      wx.navigateTo({ url: "/pages/admin-dashboard/admin-dashboard" });
      return;
    }
    if (id === "merchant") {
      const merchantInfo = wx.getStorageSync("merchantInfo");
      if (merchantInfo && merchantInfo.hallName) {
        wx.navigateTo({ url: "/pages/merchant-manage/merchant-manage" });
      } else {
        wx.navigateTo({ url: "/pages/merchant-entry/merchant-entry" });
      }
      return;
    }
    if (id === "history") {
      wx.navigateTo({ url: "/pages/match-record/match-record" });
      return;
    }
    if (id === "credit") {
      wx.navigateTo({ url: "/pages/credit-center/credit-center" });
      return;
    }
    if (id === "train") {
      wx.showToast({ title: "技术训练", icon: "none" });
      return;
    }
  },

  // 长按头像激活管理员身份（调试用）
  onAvatarLongPress() {
    wx.showModal({
      title: "开发者选项",
      content: "确定激活管理员身份吗？",
      success: (res) => {
        if (res.confirm) {
          const userInfo = wx.getStorageSync("userInfo") || {};
          userInfo.role = "admin";
          wx.setStorageSync("userInfo", userInfo);
          wx.showToast({ title: "已激活管理员身份", icon: "success" });
        }
      }
    });
  }
});
