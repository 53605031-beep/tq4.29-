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

    try {
      const res = await getMatchDetail(matchId);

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
    } catch (err) {
      console.error('加载球局详情失败:', err);
      wx.showToast({ title: '加载失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
      this.setData({ isLoading: false });
    }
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
    const { matchId } = this.data;
    wx.navigateTo({
      url: `/pages/chat-dialog/chat-dialog?matchId=${matchId}`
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
    // 登录校验
    const app = getApp();
    if (!app || !app.checkLogin || !app.checkLogin()) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    const failState = app.getLoginFailState ? app.getLoginFailState() : null;
    if (failState && failState.failed) {
      wx.showToast({ title: '登录已失效，请重启小程序', icon: 'none' });
      return;
    }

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

    try {
      const result = await joinMatch(matchId);

      if (result.success) {
        wx.showToast({ title: "加入成功", icon: "success" });
        this.loadMatchDetail(matchId);
      } else {
        wx.showToast({ title: result.error || "加入失败", icon: "none" });
      }
    } catch (err) {
      console.error('加入球局失败:', err);
      wx.showToast({ title: '加入失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
      this.setData({ isActionLoading: false });
    }
  },

  async doLeaveMatch(matchId) {
    this.setData({ isActionLoading: true });
    wx.showLoading({ title: "退出中...", mask: true });

    try {
      const result = await leaveMatch(matchId);

      if (result.success) {
        wx.showToast({ title: "已退出", icon: "success" });
        setTimeout(() => {
          wx.switchTab({ url: "/pages/home/home" });
        }, 1000);
      } else {
        wx.showToast({ title: result.error || "退出失败", icon: "none" });
      }
    } catch (err) {
      console.error('退出球局失败:', err);
      wx.showToast({ title: '退出失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
      this.setData({ isActionLoading: false });
    }
  },

  async doCancelMatch(matchId) {
    this.setData({ isActionLoading: true });
    wx.showLoading({ title: "取消中...", mask: true });

    try {
      const result = await cancelMatch(matchId);

      if (result.success) {
        wx.showToast({ title: "球局已取消", icon: "success" });
        setTimeout(() => {
          wx.switchTab({ url: "/pages/home/home" });
        }, 1000);
      } else {
        wx.showToast({ title: result.error || "取消失败", icon: "none" });
      }
    } catch (err) {
      console.error('取消球局失败:', err);
      wx.showToast({ title: '取消失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
      this.setData({ isActionLoading: false });
    }
  }
});
