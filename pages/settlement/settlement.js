const gameApi = require('../../apis/game.js');

Page({
  data: {
    venue: '加载中...',
    matchId: '',
    matchDetail: null,

    playerA: {
      name: '加载中...',
      avatar: '/images/avatar-placeholder-1.svg',
      isWinner: false,
      score: 0,
      maxScore: 7
    },
    playerB: {
      name: '加载中...',
      avatar: '/images/avatar-placeholder-2.svg',
      isWinner: false,
      score: 0,
      maxScore: 7
    },

    duration: '--:--',
    scoreChange: '+0',

    scoreSubmitted: false
  },

  onLoad(options) {
    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchDetail(options.matchId);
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
    const players = detail.players || [];

    this.setData({
      venue: detail.venueName || '未知场馆',
      matchDetail: detail,
      maxScore: detail.gameFormat || 7,

      playerA: players[0] ? {
        name: players[0].name,
        avatar: players[0].avatar || '/images/avatar-placeholder-1.svg',
        isWinner: detail.result?.winnerId === players[0].id,
        score: detail.result?.winnerId === players[0].id
          ? (detail.result?.winnerScore || 0)
          : (detail.result?.loserScore || 0),
        maxScore: detail.gameFormat || 7,
        id: players[0].id
      } : this.data.playerA,

      playerB: players[1] ? {
        name: players[1].name,
        avatar: players[1].avatar || '/images/avatar-placeholder-2.svg',
        isWinner: detail.result?.winnerId === players[1].id,
        score: detail.result?.winnerId === players[1].id
          ? (detail.result?.winnerScore || 0)
          : (detail.result?.loserScore || 0),
        maxScore: detail.gameFormat || 7,
        id: players[1].id
      } : this.data.playerB
    });

    this.initDots();
  },

  initDots() {
    const { playerA, playerB, maxScore } = this.data;
    this.setData({
      playerADots: this.generateDots(playerA.score, maxScore),
      playerBDots: this.generateDots(playerB.score, maxScore)
    });
  },

  generateDots(score, max) {
    const dots = [];
    for (let i = 1; i <= max; i++) {
      dots.push({ num: i, filled: i <= score });
    }
    return dots;
  },

  onScoreChange(e) {
    const player = e.currentTarget.dataset.player;
    const score = parseInt(e.detail.value) || 0;
    const key = player === 'A' ? 'playerA' : 'playerB';
    const otherKey = player === 'A' ? 'playerB' : 'playerA';
    const maxScore = this.data.maxScore;

    this.setData({
      [key]: { ...this.data[key], score: Math.min(Math.max(score, 0), maxScore) }
    });

    this.initDots();
  },

  onSetWinner(e) {
    const player = e.currentTarget.dataset.player;
    const { playerA, playerB, maxScore } = this.data;

    const newPlayerA = {
      ...playerA,
      isWinner: player === 'A',
      score: player === 'A' ? Math.min(playerA.score || 1, maxScore) : 0
    };
    const newPlayerB = {
      ...playerB,
      isWinner: player === 'B',
      score: player === 'B' ? Math.min(playerB.score || 1, maxScore) : 0
    };

    this.setData({ playerA: newPlayerA, playerB: newPlayerB });
    this.initDots();
  },

  async onConfirmSettlement() {
    if (this.data.scoreSubmitted) {
      wx.showToast({ title: '已提交过', icon: 'none' });
      return;
    }

    const { playerA, playerB, matchId } = this.data;

    const winnerId = playerA.isWinner ? playerA.id : playerB.id;
    const loserId = playerA.isWinner ? playerB.id : playerA.id;
    const winnerScore = playerA.isWinner ? playerA.score : playerB.score;
    const loserScore = playerA.isWinner ? playerB.score : playerA.score;

    const modalRes = await new Promise((resolve) => {
      wx.showModal({
        title: '确认结算',
        content: '确认结算本局对局？',
        success: (res) => resolve(res)
      });
    });

    if (!modalRes.confirm) return;

    wx.showLoading({ title: '提交中...', mask: true });

    const result = await gameApi.submitResult(matchId, {
      winnerId,
      loserId,
      winnerScore,
      loserScore
    });

    wx.hideLoading();

    if (result.success) {
      const points = result.data?.result || {};
      this.setData({
        scoreChange: `+${points.winnerPoints || 0}`,
        scoreSubmitted: true
      });

      wx.showToast({ title: '结算成功', icon: 'success' });

      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    } else {
      wx.showToast({ title: result.error || '结算失败', icon: 'none' });
    }
  },

  onBack() {
    wx.navigateBack();
  },

  onHome() {
    wx.switchTab({ url: '/pages/home/home' });
  }
});
