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
    isCoolingDown: false
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({
      statusBarHeight: nav.statusBarHeight
    });
    this.initLottery();
    this.startCountdownTimer();
  },

  onUnload() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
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

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  },

  async fetchCards() {
    this.setData({ isLoading: true });
    wx.showLoading({ title: '加载中...' });

    try {
      const result = await lotteryApi.fetchTodayCards();

      if (result.success && result.data) {
        this.setData({
          cards: result.data.cards || []
        });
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

    // 获取我的抽奖记录
    try {
      const myWinsResult = await lotteryApi.fetchMyWins();
      if (myWinsResult.success && myWinsResult.data) {
        const today = myWinsResult.data.today || [];
        const todayDraws = today.length;
        this.setData({
          myDraws: today,
          myStats: {
            todayDraws,
            canDraw: todayDraws < 1,
            lastDrawTime: myWinsResult.data.lastDrawTime,
            nextDrawTime: myWinsResult.data.nextDrawTime
          }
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

    // 检查卡片状态
    if (card.status === 'taken') {
      if (card.drawnBy === '我') {
        // 查看自己抽过的卡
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

    // 检查是否可以抽
    if (!this.data.myStats.canDraw) {
      wx.showToast({
        title: '今日已抽取，明天再来',
        icon: 'none'
      });
      return;
    }

    // 执行抽奖
    this.doDraw(card);
  },

  async doDraw(card) {
    wx.showLoading({ title: '抽取中...' });

    try {
      const result = await lotteryApi.drawCard(card.position);

      if (result.success && result.data) {
        const isWinner = result.data.isWinner;
        const drawTime = result.data.drawTime || new Date().toISOString();
        const nextDrawTime = result.data.nextDrawTime;

        const drawResult = {
          position: card.position,
          isWinner,
          content: result.data.content || card.content,
          drawTime: new Date(drawTime)
        };

        const myDraws = [...this.data.myDraws, drawResult];

        this.setData({
          myDraws,
          myStats: {
            todayDraws: 1,
            canDraw: false,
            lastDrawTime: drawTime,
            nextDrawTime
          }
        });
        this.updateCountdown();

        const cards = this.data.cards.map(c => {
          if (c.position === card.position) {
            return { ...c, status: 'taken', drawnBy: '我' };
          }
          return c;
        });
        this.setData({ cards });

        wx.hideLoading();
        this.showCardResult(drawResult, false);

        // 延迟2秒后返回上一页
        setTimeout(() => {
          wx.navigateBack();
        }, 2000);
      } else {
        wx.hideLoading();
        wx.showToast({
          title: result.error || '抽奖失败',
          icon: 'none'
        });
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '抽奖失败，请重试',
        icon: 'none'
      });
      console.error('抽奖失败', err);
    }
  },

  showCardResult(result, isView) {
    const title = result.isWinner ? '🎉 恭喜中奖！' : '✨ 继续加油';
    const content = result.isWinner
      ? `你抽中了${result.content}！`
      : `是${result.content}，下次好运！`;

    wx.showModal({
      title,
      content,
      showCancel: false,
      confirmText: isView ? '知道了' : '太棒了',
      confirmColor: result.isWinner ? '#f59e0b' : '#666666'
    });
  },

  onBack() {
    wx.navigateBack();
  }
});
