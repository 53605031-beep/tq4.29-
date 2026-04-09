const { fetchNearbyGames } = require("../../apis/game.js");
const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    matchList: []
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.loadMatches();
  },

  /** 拉取附近约局列表 */
  loadMatches() {
    wx.showLoading({ title: "加载中", mask: true });
    fetchNearbyGames()
      .then((list) => {
        this.setData({ matchList: list });
      })
      .catch(() => {
        wx.showToast({ title: "加载失败", icon: "none" });
      })
      .finally(() => {
        wx.hideLoading();
      });
  },

  onOngoingMatch() {
    wx.showToast({ title: "进入积分赛结算", icon: "none" });
  },

  onPostGame() {
    wx.showToast({ title: "发布球局", icon: "none" });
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
    wx.showToast({ title: "详情 " + id, icon: "none" });
  }
});
