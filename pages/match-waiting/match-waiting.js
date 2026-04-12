Page({
  data: {
    venue: '水晶宫台球俱乐部',
    matchId: 'M20260412001',
    countdown: '19:59',
    playerA: {
      name: '张三',
      avatar: '/images/avatar-placeholder-1.svg'
    }
  },

  onLoad(options) {
    if (options.matchId) {
      this.setData({ matchId: options.matchId });
    }
    this.initCountdown();
  },

  initCountdown() {
    let totalSeconds = 19 * 60 + 59;
    this.countdownTimer = setInterval(() => {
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
    }, 1000);
  },

  onCancelMatch() {
    wx.showModal({
      title: '提示',
      content: '确定取消当前球局？',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '已取消', icon: 'success' });
          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        }
      }
    });
  },

  onBack() {
    wx.navigateBack();
  }
});
