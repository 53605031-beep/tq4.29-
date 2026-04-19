const { getNavLayout } = require("../../utils/system.js");
const { createMatch } = require("../../apis/game.js");
const { getVenueList } = require("../../apis/user.js");

// 预加载球房列表（静默后台加载，用户点"选择球房"时已缓存好）
async function preloadVenueCache() {
  const cached = wx.getStorageSync('venueListCache');
  const now = Date.now();
  if (cached && cached.list && cached.list.length > 0 && now - cached.timestamp < 5 * 60 * 1000) {
    return;
  }
  try {
    const res = await getVenueList({});
    if (res.success && res.data) {
      wx.setStorageSync('venueListCache', {
        list: res.data.list || [],
        timestamp: now
      });
    }
  } catch (e) {
    console.error('preloadVenueCache error:', e);
  }
}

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
    // 读取上次选择的球房
    const lastVenue = wx.getStorageSync('lastSelectedVenue');
    if (lastVenue && lastVenue.name) {
      this.setData({ venue: lastVenue });
    }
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
    const { venue } = this.data;
    let url = "/pages/venue-select/venue-select";
    if (venue.id) {
      url += `?venueId=${venue.id}`;
    }
    wx.navigateTo({ url });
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

    const payTypeMap = { 1: 'loser_pays', 2: 'aa', 3: 'host' };
    const sportTypeMap = { 1: '台球', 2: '乒乓球', 3: '羽毛球', 4: '网球' };

    this.setData({ isPublishing: true });

    const now = new Date();
    const [hour, minute] = selectedTimeText.split(':');
    const y = now.getFullYear();
    const mo = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const h = String(parseInt(hour)).padStart(2, '0');
    const mi = String(parseInt(minute)).padStart(2, '0');
    const matchTime = `${y}-${mo}-${d}T${h}:${mi}:00`;

    const res = await createMatch({
      venueId: venue.id || '',
      venueName: venue.name,
      venueAddress: venue.address || '',
      sportType: sportTypeMap[this.data.currentGameType] || '台球',
      gameFormat: currentFormat,
      matchTime: matchTime,
      payType: payTypeMap[currentPayType] || 'aa'
    });

    this.setData({ isPublishing: false });

    if (res.success && res.data?.matchId) {
      wx.setStorageSync('lastSelectedVenue', {
        id: venue.id || '',
        name: venue.name,
        address: venue.address || ''
      });
      wx.showToast({ title: "发布成功", icon: "success" });
      setTimeout(() => {
        wx.redirectTo({ url: `/pages/post-success/post-success?matchId=${res.data.matchId}` });
      }, 1500);
    } else {
      wx.showToast({ title: res.error || "发布失败", icon: "none" });
    }
  }
});
