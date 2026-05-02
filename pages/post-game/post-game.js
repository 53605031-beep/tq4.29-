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
      id: "",
      location: null
    },
    timeOptions: [],
    selectedTimeIndex: -1,
    selectedTimeText: "",
    currentGameType: 1,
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
      const res = await getVenueList({});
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
    let currentHour = now.getHours();
    let currentMinute = now.getMinutes();
    
    // 向上取整到下一个15分钟
    let startMinute = Math.ceil(currentMinute / 15) * 15;
    
    // 如果分钟数取整后超过60，小时+1
    if (startMinute >= 60) {
      currentHour += 1;
      startMinute = 0;
    }
    
    const timeOptions = [];
    
    // 计算总分钟数（从0:00开始）
    let startTotalMinutes = currentHour * 60 + startMinute;
    const endTotalMinutes = 23 * 60 + 45; // 23:45
    
    // 如果已经超过23:45，从0:00开始生成到23:45
    if (startTotalMinutes > endTotalMinutes) {
      startTotalMinutes = 0;
    }
    
    // 从起始时间开始，每隔15分钟生成一个选项
    for (let totalMin = startTotalMinutes; totalMin <= endTotalMinutes; totalMin += 15) {
      const h = Math.floor(totalMin / 60);
      const m = totalMin % 60;
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      timeOptions.push(timeStr);
    }
    
    // 生成时间选项，不自动选中
    this.setData({
      timeOptions,
      selectedTimeIndex: -1,
      selectedTimeText: ""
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
    const index = e.detail.value;
    if (index >= 0 && this.data.timeOptions[index]) {
      this.setData({
        selectedTimeIndex: index,
        selectedTimeText: this.data.timeOptions[index]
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
      venueLocation: venue.location || null,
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
