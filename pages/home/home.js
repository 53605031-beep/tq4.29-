const { fetchNearbyGames, fetchOngoingMatch, joinMatch } = require("../../apis/game.js");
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
    this.loadMatches();
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  /** 刷新进行中球局状态 */
  refreshOngoingMatch() {
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || !userInfo.userId) return;

    fetchOngoingMatch(userInfo.userId).then(res => {
      if (res.success && res.data && res.data.length > 0) {
        this.setData({ hasOngoingMatch: true });
      } else {
        this.setData({ hasOngoingMatch: false });
      }
    }).catch(() => {
      this.setData({ hasOngoingMatch: false });
    });
  },

  /** 加载附近球局 */
  loadMatches() {
    const userInfo = wx.getStorageSync('userInfo');

    fetchNearbyGames({
      longitude: 0,
      latitude: 0,
      page: 1,
      pageSize: 20
    }).then(res => {
      if (res.success && res.data) {
        const list = (res.data.list || res.data || []).map(item => ({
          ...item,
          statusText: this.getStatusText(item.status)
        }));
        this.setData({ matchList: list });
      }
    }).catch(err => {
      console.error('加载球局失败', err);
    });
  },

  getStatusText(status) {
    const map = {
      recruiting: '招募中',
      ongoing: '进行中',
      pending_settlement: '待结算',
      completed: '已完成',
      cancelled: '已取消'
    };
    return map[status] || status;
  },

  /** 进入正在进行的积分赛 */
  onOngoingMatch() {
    wx.navigateTo({ url: '/pages/settlement/settlement' });
  },

  /** 发布球局 */
  onPostGame() {
    wx.navigateTo({ url: '/pages/post-game/post-game' });
  },

  /** 加入球局 */
  onJoinGame(e) {
    const { id } = e.detail;
    const userInfo = wx.getStorageSync('userInfo');

    if (!userInfo || !userInfo.userId) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '加入中...' });

    joinMatch({ matchId: id, userId: userInfo.userId }).then(res => {
      wx.hideLoading();
      if (res.success) {
        wx.showToast({ title: '加入成功', icon: 'success' });
        this.loadMatches();
        this.refreshOngoingMatch();
      } else {
        wx.showToast({ title: res.error || '加入失败', icon: 'none' });
      }
    }).catch(err => {
      wx.hideLoading();
      wx.showToast({ title: '加入失败', icon: 'none' });
    });
  },

  /** 查看球局详情 */
  onCardDetail(e) {
    const { id } = e.detail;
    wx.navigateTo({ url: `/pages/match-detail/match-detail?id=${id}` });
  },

  /** 筛选 */
  onFilterTap() {
    wx.showToast({ title: '筛选功能开发中', icon: 'none' });
  }
});
