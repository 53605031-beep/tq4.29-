const { getNavLayout } = require("../../utils/system.js");
const { createMatch } = require("../../apis/game.js");

Page({
  data: {
    statusBarHeight: 20,
    venue: {
      name: "",
      address: "",
      id: ""
    },
    timeOptions: ["14:00", "14:15", "14:30", "14:45", "15:00", "15:15", "15:30", "15:45", "16:00", "16:15", "16:30", "16:45", "17:00", "17:15", "17:30", "17:45", "18:00", "18:15", "18:30", "18:45", "19:00", "19:15", "19:30", "19:45", "20:00", "20:15", "20:30", "20:45", "21:00", "21:15", "21:30", "21:45", "22:00"],
    selectedTimeIndex: -1,
    selectedTimeText: "",
    currentGameType: 1,
    currentFormat: 5,
    currentPayType: 1,
    canSubmit: false,
    actionHintText: "请先选择球房和时间",
    isPublishing: false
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

  async onPublish() {
    if (!this.data.canSubmit || this.data.isPublishing) return;

    const { venue, selectedTimeText, currentFormat, currentPayType } = this.data;
    if (!venue.name || !selectedTimeText) return;

    const payTypeMap = { 1: 'aa', 2: 'host', 3: 'split' };
    const sportTypeMap = { 1: '台球', 2: '乒乓球', 3: '羽毛球', 4: '网球' };

    this.setData({ isPublishing: true });

    const matchTime = new Date();
    const [hour, minute] = selectedTimeText.split(':');
    matchTime.setHours(parseInt(hour), parseInt(minute), 0, 0);

    const res = await createMatch({
      venueId: venue.id || '',
      venueName: venue.name,
      venueAddress: venue.address || '',
      sportType: sportTypeMap[this.data.currentGameType] || '台球',
      gameFormat: currentFormat,
      matchTime: matchTime.toISOString(),
      payType: payTypeMap[currentPayType] || 'aa'
    });

    this.setData({ isPublishing: false });

    if (res.success && res.data?.matchId) {
      wx.showToast({ title: "发布成功", icon: "success" });
      setTimeout(() => {
        wx.redirectTo({ url: `/pages/post-success/post-success?matchId=${res.data.matchId}` });
      }, 1500);
    } else {
      wx.showToast({ title: res.error || "发布失败", icon: "none" });
    }
  }
});
