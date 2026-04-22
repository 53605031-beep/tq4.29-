const { getNavLayout } = require("../../utils/system.js");
const lotteryApi = require("../../apis/lottery.js");

Page({
  data: {
    statusBarHeight: 20,
    today: '',
    cards: [],
    myDraws: [],
    myStats: {
      todayDraws: 0,
      canDraw: true,
      nextDrawTime: null
    },
    yesterdayWinners: [],
    isLoading: true,
    countdownText: '现在可抽',
    isCoolingDown: false,
    lotteryFragments: 0,
    totalScore: 0,
    selectedCardIndex: 0,
    flipAnimation: false,
    flipCardData: null,
    showCelebration: false,
    celebrationType: '',
    celebrationData: null,
    prizeText: '今日 1 张免1小时台费券，1 张9.9元/小时券',
    subPrizeText: '今天手气王就是你！'
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.initLottery();
    this.startCountdownTimer();
    this.initAudio();
  },

  onUnload() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
    if (this.flipAudio) {
      this.flipAudio.destroy();
    }
    if (this.winAudio) {
      this.winAudio.destroy();
    }
  },

  initAudio() {
    try {
      this.flipAudio = wx.createInnerAudioContext();
      this.flipAudio.src = '/sounds/card-flip.wav';

      this.winAudio = wx.createInnerAudioContext();
      this.winAudio.src = '/sounds/win-celebrate.wav';
    } catch (e) {
      console.warn('音效初始化失败', e);
    }
  },

  playFlipSound() {
    if (this.flipAudio) {
      this.flipAudio.stop();
      this.flipAudio.seek(0);
      this.flipAudio.play();
    }
  },

  playWinSound() {
    if (this.winAudio) {
      this.winAudio.stop();
      this.winAudio.seek(0);
      this.winAudio.play();
    }
  },

  startCountdownTimer() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
    this.updateCountdown();
    this.countdownTimer = setInterval(() => {
      this.updateCountdown();
    }, 1000);
  },

  updateCountdown() {
    const { nextDrawTime, canDraw } = this.data.myStats;
    if (canDraw) {
      this.setData({ countdownText: '现在可抽', isCoolingDown: false });
      return;
    }
    const text = this.formatCountdown(nextDrawTime);
    this.setData({ countdownText: text, isCoolingDown: true });
    if (text === '现在可抽') {
      this.setData({ isCoolingDown: false });
      this.refreshData();
    }
  },

  onShow() {
    this.refreshData();
  },

  initLottery() {
    const now = new Date();
    const today = this.formatDate(now);
    this.setData({ today });
    this.refreshData();
  },

  refreshData() {
    this.fetchCards();
    this.fetchYesterdayWinners();
  },

  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  formatCountdown(targetTime) {
    if (!targetTime) return '等待中...';

    const now = Date.now();
    const target = new Date(targetTime).getTime();
    const diff = target - now;

    if (diff <= 0) return '现在可抽';

    const minutes = Math.floor(diff / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    if (minutes > 0) {
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `00:${String(seconds).padStart(2, '0')}`;
  },

  async fetchCards() {
    this.setData({ isLoading: true });
    wx.showLoading({ title: '加载中...' });

    try {
      const result = await lotteryApi.fetchTodayCards();

      if (result.success && result.data) {
        const cards = result.data.cards || [];
        this.setData({ cards });
      } else {
        wx.showToast({
          title: result.error || '获取卡片失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('获取卡片失败', err);
      wx.showToast({
        title: '获取卡片失败',
        icon: 'none'
      });
    } finally {
      wx.hideLoading();
    }

    try {
      const myWinsResult = await lotteryApi.fetchMyWins();
      if (myWinsResult.success && myWinsResult.data) {
        const today = myWinsResult.data.today || [];
        const lastDrawTime = myWinsResult.data.lastDrawTime;
        const nextDrawTime = myWinsResult.data.nextDrawTime;
        const lotteryFragments = myWinsResult.data.lotteryFragments || 0;
        const totalScore = myWinsResult.data.totalScore || 0;

        let canDraw = true;
        if (lastDrawTime && nextDrawTime) {
          const now = Date.now();
          const nextTime = new Date(nextDrawTime).getTime();
          canDraw = now >= nextTime;
        }

        this.setData({
          myDraws: today,
          myStats: {
            todayDraws: today.length,
            canDraw,
            lastDrawTime,
            nextDrawTime
          },
          lotteryFragments,
          totalScore
        });
        this.updateCountdown();
      }
    } catch (err) {
      console.error('获取我的抽奖记录失败', err);
    }

    this.setData({ isLoading: false });
  },

  async fetchYesterdayWinners() {
    try {
      const result = await lotteryApi.fetchYesterdayWinners();

      if (result.success && result.data) {
        this.setData({ yesterdayWinners: result.data.winners || [] });
      }
    } catch (err) {
      console.error('获取昨日中奖名单失败', err);
    }
  },

  onCardTap(e) {
    const position = e.currentTarget.dataset.position;
    const card = this.data.cards.find(c => c.position === position);

    if (!card) return;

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

    if (card.status === 'taken') {
      if (card.drawnBy === '我') {
        const myDraw = this.data.myDraws.find(d => d.position === position);
        if (myDraw) {
          this.showCardResult(myDraw, true);
        }
      } else {
        wx.showToast({
          title: `已被 ${card.drawnBy} 抽取`,
          icon: 'none',
          duration: 1500
        });
      }
      return;
    }

    if (!this.data.myStats.canDraw) {
      wx.showToast({
        title: '冷却中，请稍后再试',
        icon: 'none'
      });
      return;
    }

    this.doDraw(card);
  },

  async doDraw(card) {
    this.playFlipSound();
    this.setData({
      flipAnimation: true,
      flipCardData: card
    });

    setTimeout(() => {
      this.startDrawProcess(card);
    }, 600);
  },

  async startDrawProcess(card) {
    wx.showLoading({ title: '抽取中...' });

    try {
      const result = await lotteryApi.drawCard(card.position);

      wx.hideLoading();
      this.setData({ flipAnimation: false });

      if (result.success && result.data) {
        const prizeType = result.data.prizeType || 'point';
        const prizeLabel = result.data.prizeLabel || '+1积分';
        const drawTime = result.data.drawTime || new Date().toISOString();
        const nextDrawTime = result.data.nextDrawTime;

        const drawResult = {
          position: card.position,
          isWinner: result.data.isWinner,
          content: result.data.content || card.content,
          prizeType,
          prizeLabel,
          drawTime: new Date(drawTime)
        };

        const myDraws = [...this.data.myDraws, drawResult];

        this.setData({
          myDraws,
          myStats: {
            todayDraws: this.data.myStats.todayDraws + 1,
            canDraw: false,
            lastDrawTime: drawTime,
            nextDrawTime
          }
        });
        this.updateCountdown();

        const cards = this.data.cards.map(c => {
          if (c.position === card.position) {
            return { ...c, status: 'taken', drawnBy: '我', content: drawResult.content, prizeType, prizeLabel };
          }
          return c;
        });
        this.setData({ cards });

        this.showCardResult(drawResult, false, result.data);
      } else {
        wx.showToast({
          title: result.error || '抽奖失败',
          icon: 'none'
        });
      }
    } catch (err) {
      wx.hideLoading();
      this.setData({ flipAnimation: false });
      wx.showToast({
        title: '抽奖失败，请重试',
        icon: 'none'
      });
      console.error('抽奖失败', err);
    }
  },

  showCardResult(result, isView, drawData = {}) {
    const prizeType = result.prizeType || (result.isWinner ? 'grand' : 'point');
    const prizeLabel = result.prizeLabel || '';

    if (isView) {
      wx.showModal({
        title: '我的卡片',
        content: `第${result.position}张：${result.content}（${prizeLabel}）`,
        showCancel: false,
        confirmText: '知道了'
      });
      return;
    }

    if (prizeType === 'grand') {
      this.playWinSound();
      wx.vibrateLong();
      this.setData({
        showCelebration: true,
        celebrationType: 'grand',
        celebrationData: result
      });
    } else if (prizeType === 'mid') {
      this.playWinSound();
      wx.vibrateShort();
      this.setData({
        showCelebration: true,
        celebrationType: 'mid',
        celebrationData: result
      });
    } else if (prizeType === 'fragment') {
      wx.vibrateShort();
      const fragments = this.data.lotteryFragments;
      const msg = fragments >= 6
        ? `碎片${result.content}！恭喜集齐6张，自动兑换1小时台费券！`
        : `获得${result.content}，已收集${fragments}/6张`;

      wx.showModal({
        title: '🧩 碎片收集',
        content: msg,
        showCancel: false,
        confirmText: '继续加油',
        confirmColor: '#f59e0b'
      });
    } else {
      wx.showToast({
        title: `+1积分，继续加油！`,
        icon: 'success',
        duration: 1500
      });
    }
  },

  onCelebrationClose() {
    this.setData({ showCelebration: false });
  },

  onCelebrationToTreasure() {
    this.setData({ showCelebration: false });
    wx.navigateTo({ url: '/pages/my-treasure/my-treasure' });
  },

  onBack() {
    wx.navigateBack();
  }
});
