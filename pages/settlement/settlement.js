const gameApi = require('../../apis/game.js');
const { getNavLayout } = require('../../utils/system.js');

Page({
  data: {
    statusBarHeight: 20,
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
    matchStartTime: 0,
    playerAPointsChange: '+0',
    playerBPointsChange: '+0',
    playerABeansChange: '+0',
    playerBBeansChange: '+0',

    scoreSubmitted: false,

    showLevelUp: false,
    levelUpData: {
      oldLevel: 1,
      newLevel: 1,
      oldPoints: 0,
      newPoints: 0
    }
  },

  _durationTimer: null,

  onLoad(options) {
    console.log('Settlement page loaded with options:', options);
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchDetail(options.matchId);
    } else {
      this.initDots();
      this.calcScoreChange();
    }
  },

  onUnload() {
    this._clearDurationTimer();
  },

  onShow() {
    if (this.data.matchId && this.data.matchStartTime && !this.data.scoreSubmitted) {
      this._startDurationTimer();
    }
  },

  onHide() {
    this._clearDurationTimer();
  },

  _parseTimeToMs(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number' && !Number.isNaN(v)) return v;
    const n = new Date(v).getTime();
    return Number.isNaN(n) ? null : n;
  },

  _clearDurationTimer() {
    if (this._durationTimer) {
      clearInterval(this._durationTimer);
      this._durationTimer = null;
    }
  },

  _startDurationTimer() {
    this._clearDurationTimer();
    const { matchStartTime } = this.data;
    if (!matchStartTime) return;

    const updateDuration = () => {
      const elapsed = Math.max(0, Date.now() - matchStartTime);
      this.setData({ duration: this.formatDuration(elapsed) });
    };

    updateDuration();
    this._durationTimer = setInterval(updateDuration, 1000);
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
      const r = detail.result;
      const scoreFromResult = (playerId) => {
        if (!r || !playerId) return 0;
        if (r.winnerId === playerId) return Number(r.winnerScore) || 0;
        return Number(r.loserScore) || 0;
      };

      const playerAData = players[0] ? {
        name: players[0].name,
        avatar: players[0].avatar || '/images/avatar-placeholder-1.svg',
        isWinner: !!(r && r.winnerId === players[0].id),
        score: scoreFromResult(players[0].id),
        maxScore: detail.gameFormat || 7,
        id: players[0].id,
        frameType: this.getFrameType(players[0].totalScore || 0)
      } : this.data.playerA;

      const playerBData = players[1] ? {
        name: players[1].name,
        avatar: players[1].avatar || '/images/avatar-placeholder-2.svg',
        isWinner: !!(r && r.winnerId === players[1].id),
        score: scoreFromResult(players[1].id),
        maxScore: detail.gameFormat || 7,
        id: players[1].id,
        frameType: this.getFrameType(players[1].totalScore || 0)
      } : this.data.playerB;

      const durationAnchorMs = this._parseTimeToMs(detail.durationStartMs);
      const fallbackMs = this._parseTimeToMs(detail.matchStartTime);
      const matchStartTime =
        durationAnchorMs != null
          ? durationAnchorMs
          : fallbackMs != null
            ? fallbackMs
            : Date.now();

      this.setData({
        venue: detail.venueName || '未知场馆',
        matchDetail: detail,
        matchStartTime,
        maxScore: detail.gameFormat || 7,
        playerA: playerAData,
        playerB: playerBData
      }, () => {
        this.initDots();
        this.calcScoreChange();
        this.refreshPointsPreview();
        this._startDurationTimer();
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
    const maxScore = this.data.maxScore;

    const newPlayerA = {
      ...this.data.playerA,
      score: player === 'A' ? Math.min(Math.max(score, 0), maxScore) : this.data.playerA.score
    };
    const newPlayerB = {
      ...this.data.playerB,
      score: player === 'B' ? Math.min(Math.max(score, 0), maxScore) : this.data.playerB.score
    };

    // 根据新分数重新计算胜负
    newPlayerA.isWinner = newPlayerA.score > newPlayerB.score;
    newPlayerB.isWinner = newPlayerB.score > newPlayerA.score;
    if (newPlayerA.score === newPlayerB.score) {
      newPlayerA.isWinner = false;
      newPlayerB.isWinner = false;
    }

    this.setData({ playerA: newPlayerA, playerB: newPlayerB }, () => {
      this.initDots();
      this.calcScoreChange();
      this.refreshPointsPreview();
    });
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

    this.setData({ playerA: newPlayerA, playerB: newPlayerB }, () => {
      this.initDots();
      this.calcScoreChange();
      this.refreshPointsPreview();
    });
  },

  calcScoreChange() {
    const { playerA, playerB } = this.data;
    if (playerA.score === playerB.score) {
      this.setData({
        playerAPointsChange: '+0',
        playerBPointsChange: '+0',
        playerABeansChange: '+0',
        playerBBeansChange: '+0'
      });
      return;
    }
    const playerAWin = playerA.score > playerB.score;
    this.setData({
      playerAPointsChange: playerAWin ? '+6' : '+2',
      playerBPointsChange: playerAWin ? '+2' : '+6',
      playerABeansChange: playerAWin ? '+15' : '+5',
      playerBBeansChange: playerAWin ? '+5' : '+15'
    });
  },

  async refreshPointsPreview() {
    const { playerA, playerB } = this.data;
    if (playerA.score === playerB.score) return;
    if (!playerA.id || !playerB.id) return;

    try {
      const playerAWin = playerA.score > playerB.score;
      const winnerId = playerAWin ? playerA.id : playerB.id;
      const loserId = playerAWin ? playerB.id : playerA.id;

      const res = await gameApi.getPointsPreview(winnerId, loserId);
      if (res && res.success) {
        const { winnerPoints, loserPoints } = res.data;
        this.setData({
          playerAPointsChange: playerAWin ? `+${winnerPoints}` : `+${loserPoints}`,
          playerBPointsChange: playerAWin ? `+${loserPoints}` : `+${winnerPoints}`
        });
      }
    } catch (err) {
      console.error('refreshPointsPreview error:', err);
    }
  },

  // 点击圆点增加分数
  onDotTap(e) {
    const { player, num } = e.currentTarget.dataset;
    const { playerA, playerB } = this.data;

    const newPlayerA = { ...playerA };
    const newPlayerB = { ...playerB };

    if (player === 'A') {
      newPlayerA.score = num;
    } else {
      newPlayerB.score = num;
    }

    newPlayerA.isWinner = newPlayerA.score > newPlayerB.score;
    newPlayerB.isWinner = newPlayerB.score > newPlayerA.score;
    if (newPlayerA.score === newPlayerB.score) {
      newPlayerA.isWinner = false;
      newPlayerB.isWinner = false;
    }

    this.setData({ playerA: newPlayerA, playerB: newPlayerB }, () => {
      this.initDots();
      this.calcScoreChange();
      this.refreshPointsPreview();
    });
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
        const resData = result.data && result.data.result;
        if (!resData) {
          console.error('submitResult success but missing result.data.result', result);
          wx.showToast({ title: '返回数据异常，请重试', icon: 'none' });
          return;
        }

        this._clearDurationTimer();

        this.setData({
          scoreSubmitted: true,
          playerA: { ...playerA, isWinner: playerAWin },
          playerB: { ...playerB, isWinner: !playerAWin }
        });
        const currentUserId = this.getCurrentUserId();
        let isLevelUp = false;
        let levelUpData = {};

        if (currentUserId === resData.winnerId && resData.winnerNewLevel > resData.winnerOldLevel) {
          isLevelUp = true;
          levelUpData = {
            oldLevel: resData.winnerOldLevel,
            newLevel: resData.winnerNewLevel,
            oldPoints: resData.winnerOldPoints,
            newPoints: resData.winnerNewPoints
          };
        } else if (currentUserId === resData.loserId && resData.loserNewLevel > resData.loserOldLevel) {
          isLevelUp = true;
          levelUpData = {
            oldLevel: resData.loserOldLevel,
            newLevel: resData.loserNewLevel,
            oldPoints: resData.loserOldPoints,
            newPoints: resData.loserNewPoints
          };
        }

        if (isLevelUp) {
          this.setData({
            showLevelUp: true,
            levelUpData
          });

          setTimeout(() => {
            wx.switchTab({ url: '/pages/home/home' });
          }, 3000);
        } else {
          wx.showToast({ title: '结算成功', icon: 'success' });

          setTimeout(() => {
            wx.switchTab({ url: '/pages/home/home' });
          }, 1500);
        }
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
  },

  onPlayerTap(e) {
    const { player } = e.currentTarget.dataset;
    const playerData = player === 'A' ? this.data.playerA : this.data.playerB;
    if (!playerData || !playerData.id) return;

    const MAX_POINTS = 70;
    const progressPercent = Math.min(100, Math.floor(((playerData.currentMonthPoints || 0) / MAX_POINTS) * 100));
    const playerLevel = this.calculateLevel(playerData.currentMonthPoints || 0);

    this.setData({
      showPlayerModal: true,
      selectedPlayer: {
        name: playerData.name,
        avatar: playerData.avatar,
        frameType: playerData.frameType,
        level: playerLevel,
        rankName: this.getRankName(playerData.totalScore || 0),
        winCount: playerData.winCount || 0,
        loseCount: playerData.loseCount || 0,
        totalMatches: playerData.totalMatches || 0,
        winRate: playerData.winRate || '0%',
        currentMonthPoints: playerData.currentMonthPoints || 0,
        mintBeans: playerData.mintBeans || 0,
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

  onLevelUpClose() {
    this.setData({
      showLevelUp: false
    });
  },

  getCurrentUserId() {
    const app = getApp();
    if (app && app.globalData && app.globalData.userInfo) {
      return app.globalData.userInfo.userId || '';
    }
    const cached = wx.getStorageSync('userInfo');
    return cached ? (cached.userId || cached.openId || '') : '';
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

  formatDuration(ms) {
    if (ms == null || Number.isNaN(ms) || ms < 0) return '--:--';
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  },

  getFrameType(score) {
    if (score >= 2500) return "master";
    if (score >= 2000) return "diamond";
    if (score >= 1500) return "platinum";
    if (score >= 1000) return "gold";
    if (score >= 500) return "silver";
    return "bronze";
  }
});
