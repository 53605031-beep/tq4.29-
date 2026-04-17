const { getNavLayout } = require("../../utils/system.js");
const { getMatchDetail, joinMatch } = require("../../apis/game.js");

Page({
  data: {
    statusBarHeight: 20,
    matchId: '',
    match: null,
    isLoading: true,
    isJoining: false
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchDetail(options.matchId);
    }
  },

  async loadMatchDetail(matchId) {
    this.setData({ isLoading: true });
    wx.showLoading({ title: "加载中", mask: true });

    const res = await getMatchDetail(matchId);

    wx.hideLoading();
    this.setData({ isLoading: false });

    if (!res.success) {
      wx.showToast({ title: res.error || "加载失败", icon: "none" });
      return;
    }

    this.setData({ match: res.data });
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onShare() {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ["shareAppMessage", "shareTimeline"]
    });
  },

  onChat() {
    const hostPlayer = this.data.match.players.find(p => p.isHost);
    wx.navigateTo({
      url: `/pages/chat-dialog/chat-dialog?userId=${hostPlayer ? hostPlayer.id : '1'}`
    });
  },

  async onJoin() {
    const { match, matchId } = this.data;
    if (!match || !matchId) return;

    if (match.isJoined) {
      wx.showToast({ title: "您已加入该球局", icon: "none" });
      return;
    }

    wx.showModal({
      title: "确认加入",
      content: "确定要加入此球局吗？",
      success: async (res) => {
        if (res.confirm) {
          this.setData({ isJoining: true });
          wx.showLoading({ title: "加入中...", mask: true });

          const result = await joinMatch(matchId);

          wx.hideLoading();
          this.setData({ isJoining: false });

          if (result.success) {
            wx.showToast({ title: "加入成功", icon: "success" });
            this.loadMatchDetail(matchId);
          } else {
            wx.showToast({ title: result.error || "加入失败", icon: "none" });
          }
        }
      }
    });
  }
});
