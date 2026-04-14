const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    venue: {
      name: "乔氏台球会馆 (高新店)",
      address: "高新区科技路10号华奥大厦2层"
    },
    timeOptions: ["14:00", "14:15", "14:30", "14:45", "15:00", "15:15", "15:30", "15:45", "16:00", "16:15", "16:30", "16:45", "17:00", "17:15", "17:30", "17:45", "18:00", "18:15", "18:30", "18:45", "19:00", "19:15", "19:30", "19:45", "20:00", "20:15", "20:30", "20:45", "21:00", "21:15", "21:30", "21:45", "22:00"],
    selectedTimeIndex: 2,
    selectedTimeText: "14:30",
    currentGameType: 1,
    currentFormat: 5,
    currentPayType: 1,
    canSubmit: false,
    actionHintText: "请先选择球房和时间"
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.checkCanSubmit();
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onSwitchVenue() {
    wx.navigateTo({ url: "/pages/venue-select/venue-select" });
  },

  onTimeChange(e) {
    const index = e.detail.value;
    this.setData({
      selectedTimeIndex: index,
      selectedTimeText: this.data.timeOptions[index]
    });
    this.checkCanSubmit();
  },

  onSelectGameType(e) {
    const { type } = e.currentTarget.dataset;
    this.setData({ currentGameType: parseInt(type) });
  },

  onSelectFormat(e) {
    const { format } = e.currentTarget.dataset;
    this.setData({ currentFormat: parseInt(format) });
    this.checkCanSubmit();
  },

  onSelectPayType(e) {
    const { type } = e.currentTarget.dataset;
    this.setData({ currentPayType: parseInt(type) });
  },

  checkCanSubmit() {
    const hasVenue = !!this.data.venue.name;
    const hasTime = this.data.selectedTimeText !== "";
    const canSubmit = hasVenue && hasTime;
    this.setData({
      canSubmit,
      actionHintText: canSubmit ? "" : "请先选择球房和时间"
    });
  },

  onPublish() {
    if (!this.data.canSubmit) return;
    const matchId = "M" + Date.now();
    wx.showToast({ title: "发布成功", icon: "success" });
    setTimeout(() => {
      wx.redirectTo({ url: `/pages/post-success/post-success?matchId=${matchId}` });
    }, 1000);
  }
});
