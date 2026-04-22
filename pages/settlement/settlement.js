const gameApi = require('../../apis/game.js');

Page({
  data: {
    venue: '加载中...',
    matchId: '',
    matchDetail: null,
    maxScore: 7,

    playerA: {
      name: '加载中...',
      avatar: '/images/avatar-placeholder-1.svg',
      isWinner: false,
      score: 0,
      maxScore: 7,
      id: ''
    },
    playerB: {
      name: '加载中...',
      avatar: '/images/avatar-placeholder-2.svg',
      isWinner: false,
      score: 0,
      maxScore: 7,
      id: ''
    },

    playerADots: [],
    playerBDots: [],

    duration: '--:--',
    scoreChange: '+0',

    scoreSubmitted: false
  },

  onLoad(options) {
    console.log('Settlement page loaded with options:', options);
    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchDetail(options.matchId);
    } else {
      this.initDots();
    }
  },

  async loadMatchDetail(matchId) {
    wx.showLoading({ title: '加载中...', mask: true });

    try {
      const res = await gameApi.getMatchDetail(matchId);

      if (!res.success) {
        wx.showToast({ title: res.error || '加载失败', icon: 'none' });
        return;
      }

      const detail = res.data;

      // 如果已结算，直接提示并返回
      if (detail.status === 'completed') {
        wx.showToast({ title: '该球局已结算', icon: 'none' });
        setTimeout(() => {
          wx.switchTab({ url: '/pages/home/home' });
        }, 1500);
        return;
      }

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
      }, () => {
        this.initDots();
      });
    } catch (err) {
      console.error('加载球局详情失败:', err);
      wx.showToast({ title: '加载失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  initDots() {
    const { playerA, playerB } = this.data;
    // 从玩家数据中获取 maxScore
    const maxScore = playerA.maxScore || 7;
    console.log('initDots called:', { playerA, playerB, maxScore });
    const dotsA = this.generateDots(playerA.score, maxScore);
    const dotsB = this.generateDots(playerB.score, maxScore);
    console.log('Generated dots:', { dotsA, dotsB });
    this.setData({
      playerADots: dotsA,
      playerBDots: dotsB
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
    const { playerA, playerB } = this.data;
    const maxScore = playerA.maxScore || 7;

    // 默认比分：胜者抢到一半+1，负者抢到一半-1
    const winScore = Math.ceil(maxScore / 2);
    const loseScore = Math.max(0, Math.floor(maxScore / 2) - 1);

    const newPlayerA = {
      ...playerA,
      isWinner: player === 'A',
      score: player === 'A' ? winScore : loseScore
    };
    const newPlayerB = {
      ...playerB,
      isWinner: player === 'B',
      score: player === 'B' ? winScore : loseScore
    };

    this.setData({ playerA: newPlayerA, playerB: newPlayerB });
    this.initDots();
  },

  // 点击圆点增加分数
  onDotTap(e) {
    const { player, num } = e.currentTarget.dataset;
    const { playerA, playerB } = this.data;

    // 更新点击玩家的分数
    const newPlayerA = { ...playerA };
    const newPlayerB = { ...playerB };

    if (player === 'A') {
      newPlayerA.score = num;
    } else {
      newPlayerB.score = num;
    }

    // 自动判断胜负：分数高的获胜
    newPlayerA.isWinner = newPlayerA.score > newPlayerB.score;
    newPlayerB.isWinner = newPlayerB.score > newPlayerA.score;
    // 如果分数相同，都不是胜者
    if (newPlayerA.score === newPlayerB.score) {
      newPlayerA.isWinner = false;
      newPlayerB.isWinner = false;
    }

    this.setData({ playerA: newPlayerA, playerB: newPlayerB });
    this.initDots();
  },

  async onConfirmSettlement() {
    if (this.data.scoreSubmitted) {
      wx.showToast({ title: '已提交过', icon: 'none' });
      return;
    }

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

    // 校验 matchDetail 是否已加载（Bug 3: 加载失败后禁止结算）
    if (!this.data.matchDetail) {
      wx.showToast({ title: '球局信息加载失败，请返回重试', icon: 'none' });
      return;
    }

    // 如果球局已结算，直接返回
    if (this.data.matchDetail && this.data.matchDetail.status === 'completed') {
      wx.showToast({ title: '该球局已结算', icon: 'none' });
      return;
    }

    const { playerA, playerB, matchId } = this.data;

    // 校验玩家ID是否存在（Bug 1: 玩家ID校验）
    if (!playerA.id || !playerB.id) {
      wx.showToast({ title: '玩家信息未加载，请返回重试', icon: 'none' });
      return;
    }

    // 处理平局场景（Bug 1: 平局处理）
    if (playerA.score === playerB.score) {
      wx.showToast({ title: '当前为平局，请调整比分后再确认', icon: 'none' });
      return;
    }

    // 自动根据分数判断胜负：分数高的获胜
    const playerAWin = playerA.score > playerB.score;
    const winnerId = playerAWin ? playerA.id : playerB.id;
    const loserId = playerAWin ? playerB.id : playerA.id;
    const winnerScore = playerAWin ? playerA.score : playerB.score;
    const loserScore = playerAWin ? playerB.score : playerA.score;

    const modalRes = await new Promise((resolve) => {
      wx.showModal({
        title: '确认结算',
        content: `${playerA.name} ${playerA.score} : ${playerB.score} ${playerB.name}\n确认结算本局对局？`,
        success: (res) => resolve(res)
      });
    });

    if (!modalRes.confirm) return;

    wx.showLoading({ title: '提交中...', mask: true });

    try {
      const result = await gameApi.submitResult(matchId, {
        winnerId,
        loserId,
        winnerScore,
        loserScore
      });

      if (result.success) {
        const points = result.data?.result || {};

        this.setData({
          scoreChange: `+${points.winnerPoints || 0}`,
          scoreSubmitted: true,
          // 结算后更新胜负状态
          playerA: { ...playerA, isWinner: playerAWin },
          playerB: { ...playerB, isWinner: !playerAWin }
        });

        wx.showToast({ title: '结算成功', icon: 'success' });

        setTimeout(() => {
          // 使用 switchTab 返回首页，确保数据刷新
          wx.switchTab({ url: '/pages/home/home' });
        }, 1500);
      } else {
        wx.showToast({ title: result.error || '结算失败', icon: 'none' });
      }
    } catch (err) {
      console.error('提交结算失败:', err);
      wx.showToast({ title: '结算失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  onBack() {
    wx.navigateBack();
  },

  onHome() {
    wx.switchTab({ url: '/pages/home/home' });
  }
});
