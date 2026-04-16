const { fetchNearbyGames, fetchOngoingMatch } = require("../../apis/game.js");
const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    matchList: [],
    hasOngoingMatch: false
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    this.refreshOngoingMatch();
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.loadMatches();
  },

  /** 刷新进行中球局状态 */
  refreshOngoingMatch() {
    fetchOngoingMatch().then((match) => {
      this.setData({ hasOngoingMatch: !!match });
    });
  },

  /** 拉取附近约局列表 */
  loadMatches() {
    wx.showLoading({ title: "加载中", mask: true });
    Promise.all([fetchNearbyGames(), fetchOngoingMatch()])
      .then(([list, match]) => {
        this.setData({
          matchList: list,
          hasOngoingMatch: !!match
        });
      })
      .catch(() => {
        wx.showToast({ title: "加载失败", icon: "none" });
      })
      .finally(() => {
        wx.hideLoading();
      });
  },

  onOngoingMatch() {
    fetchOngoingMatch().then((match) => {
      if (!match) {
        wx.showToast({ title: "暂无���行中的球局", icon: "none" });
        return;
      }
      if (match.status === "waiting") {
        wx.navigateTo({ url: `/pages/match-waiting/match-waiting?matchId=${match.id}` });
      } else if (match.status === "playing") {
        wx.navigateTo({ url: `/pages/settlement/settlement?matchId=${match.id}` });
      }
    });
  },

  onPostGame() {
    wx.navigateTo({ url: "/pages/post-game/post-game" });
  },

  onFilterTap() {
    wx.showToast({ title: "筛选列表", icon: "none" });
  },

  onJoinGame(e) {
    const { id } = e.detail;
    wx.showToast({ title: "加入球局 " + id, icon: "none" });
  },

  onCardDetail(e) {
    const { id } = e.detail;
    wx.navigateTo({ url: `/pages/join-match-detail/join-match-detail?matchId=${id}` });
  }
});
