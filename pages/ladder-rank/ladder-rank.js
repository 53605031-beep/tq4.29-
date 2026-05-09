const { getNavLayout } = require("../../utils/system.js");
const { persistCurrentVenue } = require("../../utils/persistCurrentVenue.js");

const { getLadderRanking } = require("../../apis/ladder.js");
const userApi = require("../../apis/user.js");
const { resolveVenuePickerSelection } = require("../../utils/venuePickerSelection.js");
const venuePickerKb = require("../../utils/venuePickerKeyboard.js");

const DEFAULT_AVATAR = "/images/profile-avatar-placeholder.svg";

const MAX_LEVEL = 30;
const MAX_POINTS = 70;

function calcLevel(points) {
  if (points <= 0) return 1;
  if (points >= MAX_POINTS) return MAX_LEVEL;
  if (points >= 66) return 29;
  if (points >= 62) return 28;
  if (points >= 58) return 27;
  if (points >= 54) return 26;
  if (points >= 50) return 25;
  if (points >= 46) return 24;
  if (points >= 42) return 23;
  if (points >= 38) return 22;
  if (points >= 34) return 21;
  if (points >= 32) return 20;
  if (points >= 30) return 19;
  if (points >= 28) return 18;
  if (points >= 26) return 17;
  if (points >= 24) return 16;
  if (points >= 22) return 15;
  if (points >= 20) return 14;
  if (points >= 18) return 13;
  if (points >= 16) return 12;
  if (points >= 14) return 11;
  if (points >= 13) return 10;
  if (points >= 12) return 9;
  if (points >= 11) return 8;
  if (points >= 10) return 7;
  if (points >= 9) return 6;
  if (points >= 8) return 5;
  if (points >= 7) return 4;
  if (points >= 6) return 3;
  if (points >= 5) return 2;
  return 1;
}

Page({
  data: {
    statusBarHeight: 20,
    showRuleModal: true,
    currentTab: 0,
    tabs: ["本店积分", "本店胜率", "本店抽奖"],
    currentVenueId: "",
    currentVenueName: "",
    ladderFootnote: "按当前球房本月小游戏抽奖记录统计，不做全站总榜",
    ladderNoVenue: false,
    isLoading: false,
    isRefreshing: false,
    podium: [],
    list: [],
    myRank: null,
    hasData: false,
    showOpponentModal: false,
    selectedOpponent: null,
    showVenuePicker: false,
    venueList: [],
    filteredVenues: [],
    venueSearchKeyword: "",
    venuePickerKbPad: 0
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.syncVenueBar();
    this.fetchLadderData();
  },

  onShow() {
    this.syncVenueBar();
    this.fetchLadderData();
  },

  syncVenueBar() {
    let vid = "";
    let name = "";
    try {
      const app = getApp();
      vid = (app.globalData && app.globalData.currentVenueId) || "";
      name = (app.globalData && app.globalData.currentVenueName) || "";
    } catch (e) {
      console.warn("ladder syncVenue", e);
    }
    try {
      if (!vid) vid = wx.getStorageSync("currentVenueId") || "";
      if (!name) name = wx.getStorageSync("currentVenueName") || "";
    } catch (e2) {
      console.warn("ladder storage", e2);
    }
    vid = vid ? String(vid).trim() : "";
    name = name ? String(name).trim() : "";
    if (vid && !name) name = "当前球房";
    this.setData({ currentVenueId: vid, currentVenueName: name });
  },

  async openVenuePicker() {
    if (this._openingVenuePicker) return;
    this._openingVenuePicker = true;
    wx.showLoading({ title: "加载中...", mask: true });
    try {
      const res = await userApi.loadVenuePickerList({});
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this.setData({
          venueList: venues,
          filteredVenues: venues,
          venueSearchKeyword: "",
          venuePickerKbPad: 0,
          showVenuePicker: true
        });
      } else {
        wx.showToast({ title: "加载球房列表失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      console.error("ladder openVenuePicker", e);
      wx.showToast({ title: "加载失败", icon: "none" });
    } finally {
      this._openingVenuePicker = false;
    }
  },

  onVenuePickerSearchFocus() {
    venuePickerKb.onVenuePickerSearchFocus(this);
  },

  onVenuePickerSearchBlur() {
    venuePickerKb.onVenuePickerSearchBlur(this);
  },

  onVenueSearchInput(e) {
    const raw = e.detail.value != null ? String(e.detail.value) : "";
    this.setData({ venueSearchKeyword: raw });
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    this._venueSearchTimer = setTimeout(() => {
      this.reloadLadderVenuePickerList();
    }, 320);
  },

  async reloadLadderVenuePickerList() {
    if (!this.data.showVenuePicker) return;
    const kw = (this.data.venueSearchKeyword || "").trim();
    try {
      wx.showLoading({ title: "加载中...", mask: true });
      const res = await userApi.loadVenuePickerList({ keyword: kw });
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this.setData({ venueList: venues, filteredVenues: venues });
      } else {
        wx.showToast({ title: res.error || "加载失败", icon: "none" });
        this.setData({ venueList: [], filteredVenues: [] });
      }
    } catch (e) {
      wx.hideLoading();
      console.error("reloadLadderVenuePickerList", e);
      wx.showToast({ title: "加载失败", icon: "none" });
    }
  },

  async onVenuePickerItemTap(e) {
    const { id, name } = resolveVenuePickerSelection(e, this.data.filteredVenues);
    if (!id) return;
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    venuePickerKb.onVenuePickerSearchBlur(this);
    await persistCurrentVenue(id, name || "");
    this.setData({
      showVenuePicker: false,
      venueSearchKeyword: "",
      isLoading: true
    });
    this.syncVenueBar();
    this.fetchLadderData();
  },

  onCloseVenuePicker() {
    const app = getApp();
    let id = (app.globalData && app.globalData.currentVenueId) || "";
    try {
      if (!id) id = wx.getStorageSync("currentVenueId") || "";
    } catch (e) {
      console.warn("ladder onCloseVenuePicker read venue", e);
    }
    id = id ? String(id).trim() : "";
    if (!id) {
      wx.navigateBack();
      return;
    }
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    venuePickerKb.onVenuePickerSearchBlur(this);
    this.setData({ showVenuePicker: false, venueSearchKeyword: "" });
  },

  onPullDownRefresh() {
    this.setData({ isRefreshing: true });
    this.fetchLadderData(() => {
      this.setData({ isRefreshing: false });
      wx.stopPullDownRefresh();
    });
  },

  onBack() {
    venuePickerKb.onVenuePickerSearchBlur(this);
    wx.navigateBack();
  },

  onUnload() {
    venuePickerKb.onVenuePickerSearchBlur(this);
  },

  onSwitchTab(e) {
    const { index } = e.currentTarget.dataset;
    if (index === this.data.currentTab) return;
    this.setData({ currentTab: index });
    this.fetchLadderData();
  },

  onSearch() {
    wx.navigateTo({ url: "/pages/search-friends/search-friends" });
  },

  onHelp() {
    this.setData({ showRuleModal: true });
  },

  onCloseRuleModal() {
    this.setData({ showRuleModal: false });
  },

  stopPropagation() {},

  onAvatarError(e) {
    const index = e.currentTarget.dataset.index;
    if (index !== undefined) {
      const key = `list[${index}].avatar`;
      this.setData({ [key]: DEFAULT_AVATAR });
    }
  },

  onMyRankTap() {
    wx.navigateTo({ url: "/pages/match-record/match-record" });
  },

  onRankItemTap(e) {
    const { index } = e.currentTarget.dataset;
    const item = this.data.list[index];
    if (!item) return;
    this.showOpponentInfo(item);
  },

  onPodiumItemTap(e) {
    const { index } = e.currentTarget.dataset;
    const item = this.data.podium[index];
    if (!item) return;
    this.showOpponentInfo(item);
  },

  showOpponentInfo(opponent) {
    this.setData({
      showOpponentModal: true,
      selectedOpponent: opponent
    });
  },

  onCloseOpponentModal() {
    this.setData({
      showOpponentModal: false,
      selectedOpponent: null
    });
  },

  onOpponentAvatarError(e) {
    this.setData({ 'selectedOpponent.avatar': DEFAULT_AVATAR });
  },

  async fetchLadderData(callback) {
    this.setData({ isLoading: true });

    const tabType = this.data.currentTab === 0 ? "score" : this.data.currentTab === 1 ? "winRate" : "matchCount";
    const venueId = this.data.currentVenueId || "";

    try {
      if (!venueId) {
        this.setData({
          isLoading: false,
          hasData: false,
          ladderNoVenue: true,
          podium: [],
          list: [],
          myRank: null
        });
        wx.showToast({ title: "请先选择球房", icon: "none" });
        if (callback) callback();
        return;
      }

      this.setData({ ladderNoVenue: false });

      const res = await getLadderRanking(tabType, venueId);

      if (!res || !res.success) {
        throw new Error((res && res.error) || "获取天梯排名失败");
      }

      const { podium, list, myRank } = this.processData(res.data, tabType);

      this.setData({
        isLoading: false,
        ladderNoVenue: false,
        podium,
        list,
        myRank,
        hasData: podium.length > 0 || list.length > 0
      });

      if (callback) callback();
    } catch (error) {
      console.error("[LadderRank] 获取数据失败:", error);
      this.setData({
        isLoading: false,
        hasData: false,
        ladderNoVenue: false
      });
      wx.showToast({ title: "加载失败，请重试", icon: "none" });
      if (callback) callback();
    }
  },

  processData(data, tabType) {
    const allUsers = (data && data.users) || [];
    const currentUser = (data && data.currentUser) || null;

    console.log('[LadderRank] 原始数据:', JSON.stringify(allUsers.slice(0, 3), null, 2));

    const podium = allUsers.slice(0, 3).map((item, index) => ({
      rank: index + 1,
      name: item.nickName || "未知用户",
      score: this.formatNumber(item.totalScore || 0),
      avatar: item.avatarUrl || DEFAULT_AVATAR,
      winCount: item.winCount || 0,
      loseCount: item.loseCount || 0,
      totalMatches: (item.winCount || 0) + (item.loseCount || 0),
      winRate: item.winRate || "0%",
      currentMonthPoints: item.totalScore || 0,
      mintBeans: item.mintBeans || 0,
      currentLevel: calcLevel(item.totalScore || 0),
      maxPoints: MAX_POINTS,
      progressPercent: Math.min(100, Math.floor(((item.totalScore || 0) / MAX_POINTS) * 100)),
      rankName: this.getRankName(item.totalScore || 0),
      rankType: this.getRankType(item.totalScore || 0),
      frameType: this.getFrameType(item.totalScore || 0),
      userId: item.userId || ""
    }));

    console.log('[LadderRank] 领奖台数据:', JSON.stringify(podium.map(p => ({ name: p.name, avatar: p.avatar })), null, 2));

    const list = allUsers.slice(3, 20).map((item, index) => ({
      rank: index + 4,
      name: item.nickName || "未知用户",
      score: this.formatNumber(item.totalScore || 0),
      avatar: item.avatarUrl || DEFAULT_AVATAR,
      winCount: item.winCount || 0,
      loseCount: item.loseCount || 0,
      totalMatches: (item.winCount || 0) + (item.loseCount || 0),
      winRate: item.winRate || "0%",
      currentMonthPoints: item.totalScore || 0,
      mintBeans: item.mintBeans || 0,
      currentLevel: calcLevel(item.totalScore || 0),
      maxPoints: MAX_POINTS,
      progressPercent: Math.min(100, Math.floor(((item.totalScore || 0) / MAX_POINTS) * 100)),
      rankName: this.getRankName(item.totalScore || 0),
      rankType: this.getRankType(item.totalScore || 0),
      frameType: this.getFrameType(item.totalScore || 0),
      userId: item.userId || "",
      rankTrend: item.rankTrend && typeof item.rankTrend === "object" ? item.rankTrend : null
    }));

    const myRank = currentUser ? {
      rank: currentUser.rank || 0,
      name: currentUser.nickName || "未知用户",
      score: this.formatNumber(currentUser.currentMonthPoints || 0),
      avatar: currentUser.avatarUrl || DEFAULT_AVATAR,
      winRate: currentUser.winRate || "0%",
      rankName: this.getRankName(currentUser.currentMonthPoints || 0),
      frameType: this.getFrameType(currentUser.currentMonthPoints || 0),
      currentLevel: currentUser.currentLevel || 1,
      currentMonthPoints: currentUser.currentMonthPoints || 0,
      mintBeans: currentUser.mintBeans || 0,
      historicalMaxMonth: currentUser.historicalMaxMonth || '',
      maxPoints: MAX_POINTS,
      progressPercent: Math.min(100, Math.floor(((currentUser.currentMonthPoints || 0) / MAX_POINTS) * 100))
    } : {
      rank: 0,
      name: "暂未参与",
      score: "0",
      avatar: DEFAULT_AVATAR,
      winRate: "0%",
      rankName: "青铜",
      frameType: "bronze",
      currentLevel: 1,
      currentMonthPoints: 0,
      mintBeans: 0,
      historicalMaxMonth: '',
      maxPoints: MAX_POINTS,
      progressPercent: 0
    };

    return { podium, list, myRank };
  },

  async resolveAllAvatarUrls(podium, list, myRank) {
    const allAvatars = [
      ...podium.map(p => p.avatar),
      ...list.map(l => l.avatar),
      myRank ? myRank.avatar : ''
    ];

    console.log('[LadderRank] 开始转换头像URL:', JSON.stringify(allAvatars.slice(0, 5)));
    const resolved = await resolveAvatarUrls(allAvatars);
    console.log('[LadderRank] 转换后头像URL:', JSON.stringify(resolved.slice(0, 5)));
    let idx = 0;
    podium.forEach(p => { p.avatar = resolved[idx++]; });
    list.forEach(l => { l.avatar = resolved[idx++]; });
    if (myRank && resolved[idx]) { myRank.avatar = resolved[idx]; }
  },

  formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  },

  getFrameType(score) {
    if (score >= 2500) return "master";
    if (score >= 2000) return "diamond";
    if (score >= 1500) return "platinum";
    if (score >= 1000) return "gold";
    if (score >= 500) return "silver";
    return "bronze";
  },

  getRankName(score) {
    if (score >= 2500) return "大师";
    if (score >= 2000) return "钻石";
    if (score >= 1500) return "铂金";
    if (score >= 1000) return "黄金";
    if (score >= 500) return "白银";
    return "青铜";
  },

  getRankType(score) {
    if (score >= 2500) return "tertiary";
    if (score >= 2000) return "secondary";
    return "default";
  }
});
