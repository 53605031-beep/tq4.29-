const { getNavLayout } = require("../../utils/system.js");

const OPPONENT_AVATARS = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCRl0y8FH0KPB-uzVHFHyw7Vi1Kq-71npdstC3R-d3fgAjxk1fGwr1VfdXumucSPRHvLH4w6IQHvS24xs3RalIzlHG-5NOv4hiDAVNx3NTkHrJ8-l61zu2b46aUGuaodIcATvMhZCWMbMeuBTvPj9YsiZKr0n5ddU0bGXi0M4pBF72uJmc3K68tx9RFQwpIFAxDbukxsJLUXR001YAAUTN7sNZDflOTjpSJWXQhlrAMdHC6qAhs4eR4xMdeMj9BINwHlh9eV0LWhZfG",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCYpNG_CR7w5NbkkvltCQxrZdzDsAkE2i-rWXFWoIpcFcVtZoAd35-gS2vqN4d76pU181FAZIgZRgiwm2DQs2PRlOg1lReihIMeBIfS1Sd1ebmfIDSFTZxmbTGNmOH4y8rsmNOYkvsbDwvbD7j8GL_uyEHAlqRewUvWYu1_jDi8pTfcFztDLnGLTw-MCGPDIPzfNtZyU2ikQ4c6q31ZX3lQgaqpldSmAAs-lREfXBKitbXOCaBZNP7cMV_6PYO6wS98Moe9Y2L_sYsv",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDWjCRkW6MP0KfIeGq3OF6f8TtSe7wsH8OPd_LhQ0ZwjVz7XD25xoS1y-wpxQLJLBL-nrKx7R7pmaDfmc-Az7tPnp_Kw0BXe93BgtW8oQOX2_2gERufP0ufHWvKvB9W-aepgFNUUR_TCHJvihIm8R9bxL5v4EFz_U9xBAnEkSwTfne6RJf2yBkYGgyNyGRWVyX4SmhSkdAIBWSr3f2FnWlMN33E52MMcTnxExibtbqr0xn7xhLWNJTUms7YHuc-iJcL4bzEqKoU0_U6"
];

Page({
  data: {
    statusBarHeight: 20,
    stats: {
      totalMatches: "128",
      winRate: "68.5",
      wins: "88",
      losses: "40"
    },
    matchList: [
      {
        id: "m1",
        opponentName: "林更新 (L.G.X)",
        opponentAvatar: OPPONENT_AVATARS[0],
        venueName: "星爵台球俱乐部",
        result: "win",
        points: "420",
        matchTime: "2026-04-03 14:30"
      },
      {
        id: "m2",
        opponentName: "陈陈 (Chen.C)",
        opponentAvatar: OPPONENT_AVATARS[1],
        venueName: "皇冠桌球汇",
        result: "lose",
        points: "500",
        matchTime: "2026-04-01 19:15"
      },
      {
        id: "m3",
        opponentName: "王力 (Hammer.W)",
        opponentAvatar: OPPONENT_AVATARS[2],
        venueName: "星爵台球俱乐部",
        result: "win",
        points: "280",
        matchTime: "2026-03-28 21:00"
      }
    ]
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onFilter() {
    wx.showToast({ title: "筛选", icon: "none" });
  },

  onMatchDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.showToast({ title: "查看对局详情", icon: "none" });
  }
});
