// 积分赛结算页面
Page({
  data: {
    venue: '水晶宫台球俱乐部',
    playerA: {
      name: '张三',
      avatar: '/images/avatar-placeholder-1.svg',
      isWinner: true,
      score: 4,
      maxScore: 7
    },
    playerB: {
      name: '李四',
      avatar: '/images/avatar-placeholder-2.svg',
      isWinner: false,
      score: 3,
      maxScore: 7
    },
    duration: '42:15',
    scoreChange: '+12'
  },

  onLoad() {
    this.initDots();
  },

  initDots() {
    const { playerA, playerB } = this.data;
    this.setData({
      playerADots: this.generateDots(playerA.score, playerA.maxScore),
      playerBDots: this.generateDots(playerB.score, playerB.maxScore)
    });
  },

  generateDots(score, max) {
    const dots = [];
    for (let i = 1; i <= max; i++) {
      dots.push({
        num: i,
        filled: i <= score
      });
    }
    return dots;
  },

  onConfirmSettlement() {
    wx.showModal({
      title: '提示',
      content: '确认结算本局对局？',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '结算成功',
            icon: 'success',
            duration: 1500,
            success: () => {
              setTimeout(() => {
                wx.navigateBack();
              }, 1500);
            }
          });
        }
      }
    });
  },

  onBack() {
    wx.navigateBack();
  },

  onHome() {
    wx.switchTab({
      url: '/pages/index/index'
    });
  }
});
