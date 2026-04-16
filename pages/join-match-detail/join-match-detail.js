const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    match: {
      venueName: "乔氏台球会馆（高新店）",
      address: "高新区科技路10号海星城市广场B座",
      mapImage: "/images/map-placeholder.svg",
      startTime: "14:30 开始",
      gameType: "中式八球",
      format: "抢5局",
      winScore: 420,
      loseScore: 500,
      payMode: "AA制（约15-25元/小时）",
      settlement: "结束后局长统一结算",
      currentPlayers: 1,
      totalPlayers: 2,
      tips: "温馨提示：提前10分钟到场，取消需提前2小时告知。败方付台费。",
      players: [
        {
          id: "1",
          name: "林一",
          avatar: "/images/avatar-placeholder-1.svg",
          isHost: true
        }
      ]
    }
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchDetail(options.matchId);
    }
  },

  loadMatchDetail(matchId) {
    wx.showLoading({ title: "加载中", mask: true });

    setTimeout(() => {
      this.setData({
        match: {
          venueName: "乔氏台球会馆（高新店）",
          address: "高新区科技路10号海星城市广场B座",
          mapImage: "/images/map-placeholder.svg",
          startTime: "14:30 开始",
          gameType: "中式八球",
          format: "抢5局",
          winScore: 420,
          loseScore: 500,
          payMode: "AA制（约15-25元/小时）",
          settlement: "结束后局长统一结算",
          currentPlayers: 1,
          totalPlayers: 2,
          tips: "温馨提示：提前10分钟到场，取消需提前2小时告知。败方付台费。",
          players: [
            {
              id: "1",
              name: "林一",
              avatar: "/images/avatar-placeholder-1.svg",
              isHost: true
            }
          ]
        }
      });
      wx.hideLoading();
    }, 300);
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

  onJoin() {
    wx.showModal({
      title: "确认加入",
      content: "确定要加入此球局吗？",
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: "加入成功", icon: "success" });
        }
      }
    });
  }
});
