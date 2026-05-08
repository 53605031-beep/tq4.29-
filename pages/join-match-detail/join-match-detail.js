const { getNavLayout } = require("../../utils/system.js");
const { getMatchDetail, joinMatchWithHostBusyAck, leaveMatch, cancelMatch } = require("../../apis/game.js");

Page({
  data: {
    statusBarHeight: 20,
    matchId: '',
    match: null,
    isLoading: true,
    isHost: false,
    isJoined: false,
    isActionLoading: false,
    showPlayerModal: false,
    selectedPlayer: null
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
      match.players = match.players.map(p => ({
        ...p,
        frameType: this.getFrameType(p.totalScore || 0)
      }));

      this.setData({
        match: {
          ...match,
          statusText: this.getStatusText(match.status)
        },
        isHost: match.isHost,
        isJoined: match.isJoined,
        showPlayerModal: false,
        selectedPlayer: null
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

  getFrameType(score) {
    if (score >= 2500) return "master";
    if (score >= 2000) return "diamond";
    if (score >= 1500) return "platinum";
    if (score >= 1000) return "gold";
    if (score >= 500) return "silver";
    return "bronze";
  },

  onPlayerTap(e) {
    const { id } = e.currentTarget.dataset;
    const player = this.data.match.players.find(p => p.id === id);
    if (!player) return;

    const MAX_POINTS = 70;
    const progressPercent = Math.min(100, Math.floor(((player.currentMonthPoints || 0) / MAX_POINTS) * 100));
    const playerLevel = this.calculateLevel(player.currentMonthPoints || 0);

    this.setData({
      showPlayerModal: true,
      selectedPlayer: {
        name: player.name,
        avatar: player.avatar,
        frameType: player.frameType,
        level: playerLevel,
        rankName: this.getRankName(player.totalScore || 0),
        winCount: player.winCount || 0,
        loseCount: player.loseCount || 0,
        totalMatches: player.totalMatches || 0,
        winRate: player.winRate || '0%',
        currentMonthPoints: player.currentMonthPoints || 0,
        mintBeans: player.mintBeans || 0,
        maxPoints: MAX_POINTS,
        progressPercent
      }
    });
  },

  onClosePlayerModal() {
    this.setData({
      showPlayerModal: false,
      selectedPlayer: null
    });
  },

  calculateLevel(score) {
    if (score < 1) return 1;
    if (score <= 5) return Math.floor(score * 4) + 1;
    if (score <= 10) return Math.floor((score - 5) * 2) + 21;
    if (score <= 20) return Math.floor(score - 5) + 26;
    if (score <= 30) return Math.floor((score - 20) * 1.5) + 36;
    if (score <= 50) return Math.floor((score - 30) * 2) + 51;
    if (score <= 80) return Math.floor((score - 50) * 1) + 91;
    if (score <= 150) return Math.floor((score - 80) * 0.4) + 121;
    if (score <= 300) return Math.floor((score - 150) * 0.17) + 149;
    if (score <= 800) return Math.floor((score - 300) * 0.04) + 174;
    if (score <= 1500) return Math.floor((score - 800) * 0.02) + 194;
    if (score <= 2500) return Math.floor((score - 1500) * 0.01) + 208;
    return 218;
  },

  getRankName(score) {
    if (score >= 2500) return "大师";
    if (score >= 2000) return "钻石";
    if (score >= 1500) return "铂金";
    if (score >= 1000) return "黄金";
    if (score >= 500) return "白银";
    return "青铜";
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
      const result = await joinMatchWithHostBusyAck(matchId);

      if (result.success) {
        wx.showToast({ title: "加入成功", icon: "success" });
        this.loadMatchDetail(matchId);
      } else if (!result.cancelled) {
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
