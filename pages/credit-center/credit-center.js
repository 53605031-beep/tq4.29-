const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,

    creditScore: "95",
    creditLabel: "信用极好",

    levelName: "诚信先锋",
    influenceLevel: "Lv.8 资深球友",

    creditFactors: [
      { icon: "/images/icons/icon-badge.svg", label: "身份认证", progress: 100 },
      { icon: "/images/icons/icon-history-edu.svg", label: "履约记录", progress: 85 },
      { icon: "/images/icons/icon-diversity.svg", label: "社交行为", progress: 92 }
    ],

    medals: [
      { icon: "/images/icons/icon-medal-gold.svg", name: "守时达人", unlocked: true },
      { icon: "/images/icons/icon-medal-blue.svg", name: "球品如金", unlocked: true },
      { icon: "/images/icons/icon-medal-green.svg", name: "诚信先锋", unlocked: true },
      { icon: null, name: "待解锁", unlocked: false }
    ],

    creditHistory: [
      { reason: "准时到达球馆", time: "2026-04-10 14:30", change: "+2", type: "add" },
      { reason: "违约取消对局", time: "2026-04-08 10:15", change: "-5", type: "minus" },
      { reason: "完成身份实名认证", time: "2026-04-01 16:45", change: "+10", type: "add" }
    ]
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/profile/profile" });
      }
    });
  },

  onSettings() {
    wx.showToast({ title: "设置", icon: "none" });
  }
});
