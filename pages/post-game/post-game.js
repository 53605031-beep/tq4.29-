const { getNavLayout } = require("../../utils/system.js");
const { createMatch } = require("../../apis/game.js");
const { getVenueListMerged } = require("../../apis/user.js");

// 预加载球房列表（静默后台加载，用户点"选择球房"时已缓存好）
async function preloadVenueCache() {
  const cached = wx.getStorageSync('venueListCache');
  const now = Date.now();
  if (cached && cached.list && cached.list.length > 0 && now - cached.timestamp < 5 * 60 * 1000) {
    return;
  }
  try {
    const res = await getVenueListMerged({});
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
      id: "",
      location: null
    },
    timeOptions: [],
    timeValues: [],
    selectedTimeIndex: -1,
    selectedTimeText: "",
    selectedMatchTime: "",
    currentGameType: 1,
    /** 可选局数：抢 2～7 局 */
    formatOptions: [2, 3, 4, 5, 6, 7],
    currentFormat: 5,
    currentPayType: 1,
    canSubmit: false,
    actionHintText: "请先选择球房和时间",
    isPublishing: false
  },

  async onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    // 读取上次选择的球房，并验证是否仍然有效
    const lastVenue = wx.getStorageSync('lastSelectedVenue');
    if (lastVenue && lastVenue.name && lastVenue.id) {
      const isValid = await this.validateCachedVenue(lastVenue.id);
      if (isValid) {
        this.setData({ venue: lastVenue });
      } else {
        wx.removeStorageSync('lastSelectedVenue');
        wx.showToast({ title: '上次选择的球房已下架，请重新选择', icon: 'none' });
      }
    }

    // 初始化时间选项
    this.initTimeOptions();
    this.checkCanSubmit();
  },

  async validateCachedVenue(venueId) {
    try {
      const res = await getVenueListMerged({});
      if (res.success && res.data && res.data.list) {
        return res.data.list.some(v => (v.id || v._id) === venueId);
      }
      return false;
    } catch (e) {
      console.error('validateCachedVenue error:', e);
      return false;
    }
  },

  initTimeOptions() {
    const now = new Date();
    let curH = now.getHours();
    let curM = now.getMinutes();
    let startM = Math.ceil(curM / 15) * 15;
    if (startM >= 60) {
      curH += 1;
      startM = 0;
    }
    let t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), curH, startM, 0, 0);
    if (t.getTime() < now.getTime()) {
      t = new Date(t.getTime() + 15 * 60 * 1000);
    }

    const end = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const y0 = now.getFullYear();
    const mo0 = now.getMonth();
    const d0 = now.getDate();

    const timeOptions = [];
    const timeValues = [];

    const slotMs = 15 * 60 * 1000;
    while (t.getTime() <= end.getTime()) {
      const isOtherDay = t.getFullYear() !== y0 || t.getMonth() !== mo0 || t.getDate() !== d0;
      const prefix = isOtherDay ? "明天" : "今天";
      const hh = String(t.getHours()).padStart(2, "0");
      const mm = String(t.getMinutes()).padStart(2, "0");
      timeOptions.push(`${prefix} ${hh}:${mm}`);

      const y = t.getFullYear();
      const mo = String(t.getMonth() + 1).padStart(2, "0");
      const d = String(t.getDate()).padStart(2, "0");
      timeValues.push(`${y}-${mo}-${d}T${hh}:${mm}:00`);

      t = new Date(t.getTime() + slotMs);
    }

    this.setData({
      timeOptions,
      timeValues,
      selectedTimeIndex: -1,
      selectedTimeText: "",
      selectedMatchTime: ""
    });
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onShow() {
    this.checkCanSubmit();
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
    const index = Number(e.detail.value);
    const { timeOptions, timeValues } = this.data;
    if (index >= 0 && timeOptions[index]) {
      this.setData({
        selectedTimeIndex: index,
        selectedTimeText: timeOptions[index],
        selectedMatchTime: timeValues[index] || ""
      });
      this.checkCanSubmit();
    }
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

    // 登录校验
    const app = getApp();
    if (!app || !app.checkLogin || !app.checkLogin()) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    // 检查登录失败状态
    const failState = app.getLoginFailState ? app.getLoginFailState() : null;
    if (failState && failState.failed) {
      wx.showToast({ title: '登录已失效，请重启小程序', icon: 'none' });
      return;
    }

    const { venue, selectedTimeText, selectedMatchTime, currentFormat, currentPayType } = this.data;
    if (!venue.name || !selectedTimeText) return;

    const payTypeMap = { 1: 'loser_pays', 2: 'aa', 3: 'host' };
    const sportTypeMap = { 1: '台球', 2: '乒乓球', 3: '羽毛球', 4: '网球' };

    this.setData({ isPublishing: true });

    let matchTime = selectedMatchTime;
    if (!matchTime) {
      const now = new Date();
      const part = (selectedTimeText || "").replace(/^今天\s+|^明天\s+/, "");
      const [hour, minute] = part.split(":");
      const y = now.getFullYear();
      const mo = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      const h = String(parseInt(hour, 10)).padStart(2, "0");
      const mi = String(parseInt(minute, 10)).padStart(2, "0");
      matchTime = `${y}-${mo}-${d}T${h}:${mi}:00`;
    }

    const res = await createMatch({
      venueId: venue.id || '',
      venueName: venue.name,
      venueAddress: venue.address || '',
      venueLocation: venue.location || null,
      sportType: sportTypeMap[this.data.currentGameType] || '台球',
      gameFormat: currentFormat,
      matchTime: matchTime,
      payType: payTypeMap[currentPayType] || 'aa'
    });

    this.setData({ isPublishing: false });

    if (res.success && res.data && res.data.matchId) {
      wx.setStorageSync('lastSelectedVenue', {
        id: venue.id || '',
        name: venue.name,
        address: venue.address || '',
        location: venue.location || null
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
