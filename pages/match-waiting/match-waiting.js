const gameApi = require('../../apis/game.js');

Page({
  data: {
    venue: '加载中...',
    matchId: '',
    status: '',

    playerA: {
      name: '加载中...',
      avatar: '/images/avatar-placeholder-1.svg'
    },

    countdown: '',
    countdownTimer: null,

    matchDetail: null
  },

  onLoad(options) {
    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchDetail(options.matchId);
    }
  },

  onUnload() {
    if (this.data.countdownTimer) {
      clearInterval(this.data.countdownTimer);
    }
  },

  async loadMatchDetail(matchId) {
    wx.showLoading({ title: '加载中...', mask: true });

    const res = await gameApi.getMatchDetail(matchId);

    wx.hideLoading();

    if (!res.success) {
      wx.showToast({ title: res.error || '加载失败', icon: 'none' });
      return;
    }

    const detail = res.data;

    this.setData({
      venue: detail.venueName || (detail.venue && detail.venue.name) || '未知场馆',
      status: detail.status,
      matchDetail: detail,

      playerA: detail.players && detail.players[0] ? {
        name: detail.players[0].name,
        avatar: detail.players[0].avatar || '/images/avatar-placeholder-1.svg'
      } : this.data.playerA
    });

    if (detail.status === 'waiting') {
      this.initCountdown(20 * 60);
    }
  },

  initCountdown(seconds) {
    let totalSeconds = seconds;

    const tick = () => {
      if (totalSeconds <= 0) {
        clearInterval(this.countdownTimer);
        wx.showToast({ title: '等待超时', icon: 'none' });
        return;
      }
      totalSeconds--;
      const min = Math.floor(totalSeconds / 60);
      const sec = totalSeconds % 60;
      this.setData({
        countdown: `${min}:${sec.toString().padStart(2, '0')}`
      });
    };

    tick();
    this.countdownTimer = setInterval(tick, 1000);
  },

  async onConfirmArrival() {
    const { matchId } = this.data;
    if (!matchId) return;

    const res = await new Promise((resolve) => {
      wx.showModal({
        title: '确认到场',
        content: '确认已到达场馆？',
        success: (modalRes) => {
          if (modalRes.confirm) {
            resolve(true);
          } else {
            resolve(false);
          }
        }
      });
    });

    if (!res) return;

    wx.showLoading({ title: '提交中...', mask: true });

    const result = await gameApi.confirmArrival(matchId);

    wx.hideLoading();

    if (result.success) {
      const data = result.data || {};
      wx.showToast({ title: '确认成功', icon: 'success' });

      if (data.statusChanged) {
        setTimeout(() => {
          wx.navigateTo({
            url: `/pages/settlement/settlement?matchId=${matchId}`
          });
        }, 1500);
      } else {
        setTimeout(() => {
          this.loadMatchDetail(matchId);
        }, 1500);
      }
    } else {
      wx.showToast({ title: result.error || '确认失败', icon: 'none' });
    }
  },

  onCancelMatch() {
    const { matchId, status } = this.data;

    wx.showModal({
      title: '提示',
      content: '确定取消当前球局？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '取消中...', mask: true });

          const result = await gameApi.updateMatchStatus(matchId, 'cancelled');

          wx.hideLoading();

          if (result.success) {
            wx.showToast({ title: '已取消', icon: 'success' });
            setTimeout(() => {
              wx.navigateBack();
            }, 1500);
          } else {
            wx.showToast({ title: result.error || '取消失败', icon: 'none' });
          }
        }
      }
    });
  },

  onBack() {
    wx.navigateBack();
  }
});
