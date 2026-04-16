const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    currentTab: 0,
    tabs: ["球房霸榜", "胜率榜", "参赛榜"],
    podium: [
      {
        rank: 2,
        name: "林书豪",
        score: "2,850",
        avatar: "/images/avatar-placeholder-1.svg",
        bgHeight: 96
      },
      {
        rank: 1,
        name: "王小明",
        score: "3,120",
        avatar: "/images/avatar-placeholder-2.svg",
        bgHeight: 144
      },
      {
        rank: 3,
        name: "赵丽华",
        score: "2,680",
        avatar: "/images/avatar-placeholder-1.svg",
        bgHeight: 80
      }
    ],
    list: [
      { rank: 4, name: "陈大力", score: "2,450", winRate: "78.5%", winCount: 28, loseCount: 8, rankName: "大师 III", rankType: "tertiary", avatar: "/images/avatar-placeholder-2.svg" },
      { rank: 5, name: "张美美", score: "2,320", winRate: "74.2%", winCount: 22, loseCount: 9, rankName: "大师 II", rankType: "secondary", avatar: "/images/avatar-placeholder-1.svg" },
      { rank: 6, name: "李思远", score: "2,180", winRate: "69.8%", winCount: 18, loseCount: 10, rankName: "精英 I", rankType: "default", avatar: "/images/avatar-placeholder-2.svg" },
      { rank: 7, name: "周杰", score: "2,050", winRate: "65.5%", winCount: 15, loseCount: 11, rankName: "精英 I", rankType: "default", avatar: "/images/avatar-placeholder-1.svg" }
    ],
    myRank: {
      rank: 128,
      name: "阿伟",
      score: "1,240",
      winRate: "52.3%",
      rankName: "黄金 I 段位",
      avatar: "/images/avatar-placeholder-2.svg"
    }
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onBack() {
    wx.navigateBack();
  },

  onSwitchTab(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ currentTab: index });
  },

  onSearch() {
    wx.navigateTo({ url: "/pages/search-friends/search-friends" });
  },

  onHelp() {
    wx.showToast({ title: "天梯说明", icon: "none" });
  }
});
