const { fetchNearbyGames, fetchOngoingMatch } = require("../../apis/game.js");

Page({
  data: {
    matchList: [
      {
        id: 1,
        statusClass: 'active',
        statusText: '活跃中',
        recruiting: true,
        distance: '1.2km · 距离最近',
        venueName: '乐动·奥森羽毛球中心',
        time: '19:00 - 21:00',
        needCount: '缺2人',
        totalCount: 8
      },
      {
        id: 2,
        statusClass: 'hot',
        statusText: '热门局',
        recruiting: false,
        distance: '3.5km · 绝佳口碑',
        venueName: '王者台球俱乐部（国贸店）',
        time: '20:30 - 23:00',
        needCount: '缺1人',
        totalCount: 4
      },
      {
        id: 3,
        statusClass: 'regular',
        statusText: '常规局',
        recruiting: true,
        distance: '0.8km · 步行可达',
        venueName: '静安网球中心·5号场',
        time: '明天 10:00',
        needCount: '缺3人',
        totalCount: 4
      }
    ],
    hasOngoingMatch: false
  },

  onLoad() {
    this.loadMatches();
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },

  refreshOngoingMatch() {
    fetchOngoingMatch().then((match) => {
      this.setData({ hasOngoingMatch: !!match });
    }).catch(() => {
      this.setData({ hasOngoingMatch: false });
    });
  },

  loadMatches() {
    wx.showLoading({ title: "加载中", mask: true });
    Promise.all([fetchNearbyGames(), fetchOngoingMatch()])
      .then(([list, match]) => {
        if (list && list.length > 0) {
          this.setData({ matchList: list });
        }
        this.setData({ hasOngoingMatch: !!match });
      })
      .catch(() => {
        // 使用默认数据
      })
      .finally(() => {
        wx.hideLoading();
      });
  },

  goToMatchDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/match-detail/match-detail?id=' + id
    });
  },

  goToPublish() {
    wx.navigateTo({
      url: '/pages/post-game/post-game'
    });
  },

  goToSettlement() {
    fetchOngoingMatch().then((match) => {
      if (!match) {
        wx.showToast({ title: '暂无进行中的球局', icon: 'none' });
        return;
      }
      if (match.status === 'waiting') {
        wx.navigateTo({ url: '/pages/match-waiting/match-waiting?matchId=' + match.id });
      } else if (match.status === 'playing') {
        wx.navigateTo({ url: '/pages/settlement/settlement?matchId=' + match.id });
      }
    });
  },

  showFilter() {
    wx.showToast({ title: '筛选功能开发中', icon: 'none' });
  }
});
