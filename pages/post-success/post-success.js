const { getMatchDetail } = require("../../apis/game.js");

Page({
  data: {
    matchId: "",
    statusBarHeight: 20,
    shareCardData: {
      dateText: "今日",
      timeText: "--:--",
      formatText: "赛制：中式8球 抢7局",
      venueName: "待选场馆",
      playersText: "已报 1/2 人 (缺1人)"
    }
  },

  onLoad(options) {
    this.setData({ matchId: options.matchId || "" });
    this.getSystemInfo();
    this.loadMatchData();
  },

  getSystemInfo() {
    const systemInfo = wx.getSystemInfoSync();
    this.setData({ statusBarHeight: systemInfo.statusBarHeight || 20 });
  },

  async loadMatchData() {
    const matchId = this.data.matchId;
    if (!matchId) return;

    const res = await getMatchDetail(matchId);
    if (res.success && res.data) {
      const match = res.data;
      const now = new Date();
      const matchTime = match.matchTime ? new Date(match.matchTime) : now;
      const isToday = matchTime.toDateString() === now.toDateString();

      const month = String(matchTime.getMonth() + 1).padStart(2, "0");
      const day = String(matchTime.getDate()).padStart(2, "0");
      const hours = String(matchTime.getHours()).padStart(2, "0");
      const minutes = String(matchTime.getMinutes()).padStart(2, "0");

      const dateText = isToday ? "今日" : `${month}月${day}日`;
      const timeText = `${hours}:${minutes}`;

      const sportType = match.sportType || "中式8球";
      const gameFormat = match.gameFormat || 7;
      const formatText = `赛制：${sportType} 抢${gameFormat}局`;

      const venueName = match.venueName || "待选场馆";

      const currentPlayers = match.players ? match.players.length : 1;
      const maxPlayers = match.maxPlayers || 2;
      const remaining = maxPlayers - currentPlayers;
      const playersText = remaining > 0
        ? `已报 ${currentPlayers}/${maxPlayers} 人 (缺${remaining}人)`
        : `已满 ${maxPlayers}/${maxPlayers} 人`;

      this.setData({
        shareCardData: { dateText, timeText, formatText, venueName, playersText }
      });
    }
  },

  onShareAppMessage() {
    const { matchId } = this.data;
    return {
      title: "来打球吧！我在等球友加入",
      path: matchId
        ? `/pages/join-match-detail/join-match-detail?matchId=${matchId}`
        : `/pages/home/home`
    };
  },

  onViewDetail() {
    if (!this.data.matchId) {
      wx.showToast({ title: "暂无详情", icon: "none" });
      return;
    }
    getMatchDetail(this.data.matchId).then((res) => {
      const match = res && res.success ? res.data : null;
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
