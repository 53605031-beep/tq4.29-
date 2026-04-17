const { fetchOngoingMatch } = require("../../apis/game.js");

Page({
  data: {
    matchId: ""
  },

  onLoad(options) {
    this.setData({ matchId: options.matchId || "" });
  },

  onViewDetail() {
    if (!this.data.matchId) {
      wx.showToast({ title: "暂无详情", icon: "none" });
      return;
    }
    fetchOngoingMatch().then((res) => {
      const match = res?.success ? res.data : null;
      if (match && match.status === "waiting") {
        wx.navigateTo({ url: `/pages/match-waiting/match-waiting?matchId=${this.data.matchId}` });
      } else if (match && match.status === "playing") {
        wx.navigateTo({ url: `/pages/settlement/settlement?matchId=${this.data.matchId}` });
      } else {
        wx.navigateTo({ url: `/pages/match-waiting/match-waiting?matchId=${this.data.matchId}` });
      }
    });
  },

  onGoHome() {
    wx.switchTab({ url: "/pages/home/home" });
  }
});
