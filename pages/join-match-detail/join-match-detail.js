const { getNavLayout } = require("../../utils/system.js");
const { getMatchDetail, joinMatch, leaveMatch, cancelMatch } = require("../../apis/game.js");

Page({
  data: {
    statusBarHeight: 20,
    matchId: '',
    match: null,
    isLoading: true,
    isHost: false,
    isJoined: false,
    isActionLoading: false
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

    const match = res.data;

    this.setData({
      match: {
        ...match,
        statusText: this.getStatusText(match.status)
      },
      isHost: match.isHost,
      isJoined: match.isJoined
    });
  },

  getStatusText(status) {
    const map = {
      recruiting: '待开赛 · 等待选手入场',
      waiting: '待开赛 · 等待选手入场',
      playing: '对战中 · 比赛中',
      pending_settlement: '待结算 · 等待确认',
      completed: '已结束 · 完成结算',
      cancelled: '已取消'
    };
    return map[status] || '待开赛 · 等待选手入场';
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onChat() {
    const hostPlayer = (this.data.match.players || []).find(p => p.isHost);
    wx.navigateTo({
      url: `/pages/chat-dialog/chat-dialog?userId=${hostPlayer ? hostPlayer.id : '1'}`
    });
  },

  /** 查看导航 */
  onNav() {
    const { match } = this.data;
    if (!match) return;

    const location = match.location;
    const address = match.address || '';
    const venueName = match.venueName || '球局位置';

    if (location && location.latitude && location.longitude) {
      // 有经纬度，直接打开地图
      wx.openLocation({
        latitude: location.latitude,
        longitude: location.longitude,
        name: venueName,
        address: address,
        scale: 18
      });
    } else {
      // 没有经纬度，使用搜索地址功能
      wx.chooseLocation({
        success: (res) => {
          wx.openLocation({
            latitude: res.latitude,
            longitude: res.longitude,
            name: res.name || venueName,
            address: address || res.address,
            scale: 18
          });
        },
        fail: (err) => {
          if (err.errMsg !== 'chooseLocation:fail cancel') {
            wx.showToast({ title: '打开导航失败', icon: 'none' });
          }
        }
      });
    }
  },

  async onExit() {
    const { match, matchId, isHost, isJoined } = this.data;
    if (!match || !matchId) return;

    if (isHost) {
      wx.showModal({
        title: '确认取消',
        content: '确定要取消此球局吗？取消后球局将关闭',
        confirmText: '确定取消',
        confirmColor: '#b31b25',
        success: async (res) => {
          if (res.confirm) {
            await this.doCancelMatch(matchId);
          }
        }
      });
    } else if (isJoined) {
      wx.showModal({
        title: '确认退出',
        content: '确定要退出此球局吗？',
        confirmText: '确定退出',
        confirmColor: '#b31b25',
        success: async (res) => {
          if (res.confirm) {
            await this.doLeaveMatch(matchId);
          }
        }
      });
    } else {
      wx.showModal({
        title: '确认加入',
        content: '确定要加入此球局吗？',
        success: async (res) => {
          if (res.confirm) {
            await this.doJoinMatch(matchId);
          }
        }
      });
    }
  },

  async doJoinMatch(matchId) {
    this.setData({ isActionLoading: true });
    wx.showLoading({ title: "加入中...", mask: true });

    const result = await joinMatch(matchId);

    wx.hideLoading();
    this.setData({ isActionLoading: false });

    if (result.success) {
      wx.showToast({ title: "加入成功", icon: "success" });
      this.loadMatchDetail(matchId);
    } else {
      wx.showToast({ title: result.error || "加入失败", icon: "none" });
    }
  },

  async doLeaveMatch(matchId) {
    this.setData({ isActionLoading: true });
    wx.showLoading({ title: "退出中...", mask: true });

    const result = await leaveMatch(matchId);

    wx.hideLoading();
    this.setData({ isActionLoading: false });

    if (result.success) {
      wx.showToast({ title: "已退出", icon: "success" });
      setTimeout(() => {
        wx.switchTab({ url: "/pages/home/home" });
      }, 1000);
    } else {
      wx.showToast({ title: result.error || "退出失败", icon: "none" });
    }
  },

  async doCancelMatch(matchId) {
    this.setData({ isActionLoading: true });
    wx.showLoading({ title: "取消中...", mask: true });

    const result = await cancelMatch(matchId);

    wx.hideLoading();
    this.setData({ isActionLoading: false });

    if (result.success) {
      wx.showToast({ title: "球局已取消", icon: "success" });
      setTimeout(() => {
        wx.switchTab({ url: "/pages/home/home" });
      }, 1000);
    } else {
      wx.showToast({ title: result.error || "取消失败", icon: "none" });
    }
  }
});
