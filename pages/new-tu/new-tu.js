const { getNavLayout } = require("../../utils/system.js");
const { bumpProfileAfterLotteryDraw } = require("../../utils/bumpProfileAfterLotteryDraw.js");
const lotteryApi = require("../../apis/lottery.js");
const { getVenueList } = require("../../apis/user.js");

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
    subPrizeText: '今天手气王就是你！',
    drawsExpanded: false,
    showPrizeModal: false,
    currentVenueId: '',
    currentVenueName: '',
    showVenuePicker: false,
    venueList: [],
    filteredVenues: [],
    venueSearchKeyword: ''
  },

  _isDrawing: false,
  _isDestroyed: false,
  countdownTimer: null,
  cardPollingTimer: null,
  flipAudio: null,
  winAudio: null,

  async onLoad() {
    const app = getApp();
    let vid = (app.globalData && app.globalData.currentVenueId) || '';
    try {
      if (!vid) vid = wx.getStorageSync('currentVenueId') || '';
    } catch (e) {
      console.warn('new-tu read venue', e);
    }
    vid = vid ? String(vid).trim() : '';
    if (vid) {
      if (!app.globalData.currentVenueId) app.globalData.currentVenueId = vid;
      if (app.globalData.currentVenueName === undefined || app.globalData.currentVenueName === '') {
        try {
          app.globalData.currentVenueName = wx.getStorageSync('currentVenueName') || '';
        } catch (e2) {
          app.globalData.currentVenueName = '';
        }
      }
    }

    this._lastVenueId = vid;

    const nav = getNavLayout();
    this.syncVenueTitle();
    this.setData({ statusBarHeight: nav.statusBarHeight, isLoading: !!vid });
    this.initAudio();
    this.startCountdownTimer();

    if (vid) {
      this.initLottery();
      this.startCardPolling();
    } else {
      this.setData({ isLoading: false });
      await this.openVenuePicker();
    }
  },

  onHide() {
    this.stopCardPolling();
  },

  async onShow() {
    this.syncVenueTitle();
    const app = getApp();
    let id = (app.globalData && app.globalData.currentVenueId) || '';
    try {
      if (!id) id = wx.getStorageSync('currentVenueId') || '';
    } catch (e) {
      console.warn('new-tu onShow read venue', e);
    }
    const idTrim = id ? String(id).trim() : '';
    if (!idTrim) {
      this.stopCardPolling();
      if (!this.data.showVenuePicker && !this._openingVenuePicker) {
        await this.openVenuePicker();
      }
      return;
    }
    if (idTrim !== this._lastVenueId) {
      this._lastVenueId = idTrim;
      this.setData({ isLoading: true });
      await this.initLottery({ skipPrizeIntro: true });
      if (!this._isDestroyed) {
        this.startCardPolling();
      }
      return;
    }
    if (!this.data.isLoading) {
      this.startCardPolling();
    }
  },

  syncVenueTitle() {
    const app = getApp();
    let name = (app.globalData && app.globalData.currentVenueName) || '';
    let id = (app.globalData && app.globalData.currentVenueId) || '';
    try {
      if (!name) name = wx.getStorageSync('currentVenueName') || '';
      if (!id) id = wx.getStorageSync('currentVenueId') || '';
    } catch (e) {
      console.warn('syncVenueTitle storage', e);
    }
    id = id ? String(id).trim() : '';
    name = name ? String(name).trim() : '';
    if (app.globalData) {
      if (id && !app.globalData.currentVenueId) app.globalData.currentVenueId = id;
      if (name && !app.globalData.currentVenueName) app.globalData.currentVenueName = name;
    }
    this.setData({ currentVenueId: id, currentVenueName: name });
  },

  onTapChangeVenue() {
    this.openVenuePicker();
  },

  async openVenuePicker() {
    if (this._openingVenuePicker) return;
    this._openingVenuePicker = true;
    wx.showLoading({ title: '加载中...', mask: true });
    try {
      const res = await getVenueList({ page: 1, pageSize: 100 });
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this._fullVenueList = venues.slice();
        this.setData({
          venueList: venues,
          filteredVenues: venues,
          venueSearchKeyword: '',
          showVenuePicker: true
        });
      } else {
        wx.showToast({ title: '加载球房列表失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('openVenuePicker', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this._openingVenuePicker = false;
    }
  },

  onVenueSearchInput(e) {
    const raw = e.detail.value != null ? String(e.detail.value) : '';
    const keyword = raw.trim().toLowerCase();
    const list =
      this._fullVenueList && this._fullVenueList.length
        ? this._fullVenueList
        : this.data.venueList || [];
    if (!keyword) {
      this.setData({ venueSearchKeyword: raw, filteredVenues: list });
      return;
    }
    const filtered = list.filter(
      (v) =>
        (v.name || '').toLowerCase().includes(keyword) ||
        (v.address || '').toLowerCase().includes(keyword)
    );
    this.setData({ venueSearchKeyword: raw, filteredVenues: filtered });
  },

  onVenuePickerItemTap(e) {
    const { id, name } = e.currentTarget.dataset;
    if (!id) return;
    const app = getApp();
    app.globalData.currentVenueId = id;
    app.globalData.currentVenueName = name || '';
    try {
      wx.setStorageSync('currentVenueId', id);
      wx.setStorageSync('currentVenueName', name || '');
    } catch (err) {
      console.warn('new-tu persist venue', err);
    }
    const skipIntro = !!this._hadInitializedLottery;
    this._lastVenueId = id;
    this.setData({
      showVenuePicker: false,
      venueSearchKeyword: '',
      isLoading: true
    });
    this.syncVenueTitle();
    this.initLottery({ skipPrizeIntro: skipIntro }).then(() => {
      if (!this._isDestroyed) {
        this.startCardPolling();
      }
    });
  },

  onCloseVenuePicker() {
    const app = getApp();
    let id = (app.globalData && app.globalData.currentVenueId) || '';
    try {
      if (!id) id = wx.getStorageSync('currentVenueId') || '';
    } catch (e) {
      console.warn('onCloseVenuePicker read venue', e);
    }
    id = id ? String(id).trim() : '';
    if (!id) {
      wx.navigateBack();
      return;
    }
    this.setData({ showVenuePicker: false, venueSearchKeyword: '' });
  },

  onUnload() {
    this._isDestroyed = true;
    this.stopCardPolling();
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.flipAudio) {
      this.flipAudio.destroy();
      this.flipAudio = null;
    }
    if (this.winAudio) {
      this.winAudio.destroy();
      this.winAudio = null;
    }
  },

  initAudio() {
    try {
      this.flipAudio = wx.createInnerAudioContext();
      this.flipAudio.src = '/sounds/card-flip.wav';
      this.flipAudio.autoplay = false;

      this.winAudio = wx.createInnerAudioContext();
      this.winAudio.src = '/sounds/win-celebrate.wav';
      this.winAudio.autoplay = false;

      const logAudioErr = (tag, err) => {
        console.warn(tag, err && typeof err === 'object' ? err : String(err));
      };
      this.flipAudio.onError((err) => logAudioErr('翻转音效加载失败', err));
      this.winAudio.onError((err) => logAudioErr('胜利音效加载失败', err));
    } catch (e) {
      console.warn('初始化音频失败', e);
    }
  },

  playFlipSound() {
    try {
      if (this.flipAudio && this.flipAudio.play) {
        this.flipAudio.seek && this.flipAudio.seek(0);
        this.flipAudio.play();
      }
    } catch (e) {
      console.warn('播放翻牌音效失败', e);
    }
  },

  playWinSound() {
    try {
      if (this.winAudio && this.winAudio.play) {
        this.winAudio.seek && this.winAudio.seek(0);
        this.winAudio.play();
      }
    } catch (e) {
      console.warn('播放胜利音效失败', e);
    }
  },

  async initLottery(options = {}) {
    const skipPrizeIntro = !!options.skipPrizeIntro;
    wx.showLoading({ title: '加载中...' });
    try {
      await Promise.all([
        this.fetchTodayCards(),
        this.fetchMyStats(),
        this.fetchYesterdayWinners()
      ]);
    } catch (err) {
      console.error('初始化失败', err);
    } finally {
      if (this._isDestroyed) return;
      this.setData({ isLoading: false });
      wx.hideLoading();
      if (!skipPrizeIntro) {
        this.showPrizeIntroModal();
      }
      this._hadInitializedLottery = true;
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

  startCardPolling() {
    this.stopCardPolling();
    this.cardPollingTimer = setInterval(() => {
      if (this.data.myStats.canDraw) {
        this.fetchTodayCardsOnly();
      }
    }, 15000);
  },

  stopCardPolling() {
    if (this.cardPollingTimer) {
      clearInterval(this.cardPollingTimer);
      this.cardPollingTimer = null;
    }
  },

  async fetchTodayCardsOnly() {
    try {
      const result = await lotteryApi.fetchTodayCards();
      if (this._isDestroyed) return;
      if (result.success && result.data) {
        const newCards = result.data.cards || [];
        const oldCards = this.data.cards;
        if (!oldCards || oldCards.length === 0) {
          this.setData({ cards: newCards });
          return;
        }
        const mergedCards = oldCards.map(oldCard => {
          const newCard = newCards.find(c => c.position === oldCard.position);
          if (newCard && newCard.status === 'taken') {
            if (oldCard.drawnBy !== '我') {
              return newCard;
            }
            return oldCard;
          }
          return oldCard;
        });
        const hasChanged = JSON.stringify(mergedCards) !== JSON.stringify(oldCards);
        if (hasChanged) {
          this.setData({ cards: mergedCards });
        }
      }
    } catch (err) {
      console.error('轮询卡片失败', err);
    }
  },

  updateCountdown() {
    if (this._isDestroyed) return;
    const { nextDrawTime, canDraw } = this.data.myStats;
    if (canDraw) {
      this.setData({ countdownText: '现在可抽', isCoolingDown: false });
      return;
    }
    const text = this.formatCountdown(nextDrawTime);
    this.setData({ countdownText: text, isCoolingDown: true });
    if (text === '现在可抽') {
      this.setData({ isCoolingDown: false, myStats: { ...this.data.myStats, canDraw: true } });
      this.updateCoolingStatusOnly();
    }
  },

  updateCoolingStatusOnly() {
    this.fetchMyStatsOnly();
    this.fetchTodayCardsOnly();
  },

  async fetchMyStatsOnly() {
    try {
      const myStatsResult = await lotteryApi.fetchMyWins();
      if (this._isDestroyed) return;
      if (myStatsResult.success && myStatsResult.data) {
        const today = myStatsResult.data.today || [];
        const lastDrawTime = myStatsResult.data.lastDrawTime;
        const nextDrawTime = myStatsResult.data.nextDrawTime;
        const lotteryFragments = myStatsResult.data.lotteryFragments || 0;
        const totalScore = myStatsResult.data.totalScore || 0;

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
      }
    } catch (err) {
      console.error('获取我的统计信息失败', err);
    }
  },

  formatCountdown(nextDrawTime) {
    if (!nextDrawTime) return '现在可抽';
    const now = Date.now();
    const target = new Date(nextDrawTime).getTime();
    const diff = target - now;
    if (diff <= 0) return '现在可抽';
    const totalSec = Math.floor(diff / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    if (min >= 60) {
      const hours = Math.floor(min / 60);
      const remainMin = min % 60;
      return `${hours}小时${remainMin}分`;
    }
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  },

  async fetchTodayCards() {
    try {
      const result = await lotteryApi.fetchTodayCards();
      if (this._isDestroyed) return;
      if (result.success && result.data) {
        const cards = result.data.cards || [];
        this.setData({ cards });
      } else {
        wx.showToast({ title: result.error || '获取卡片失败', icon: 'none' });
      }
    } catch (err) {
      console.error('获取卡片失败', err);
      wx.showToast({ title: '获取卡片失败', icon: 'none' });
    }
  },

  async fetchMyStats() {
    try {
      const result = await lotteryApi.fetchMyWins();
      if (this._isDestroyed) return;
      if (result.success && result.data) {
        const today = result.data.today || [];
        const lastDrawTime = result.data.lastDrawTime;
        const nextDrawTime = result.data.nextDrawTime;
        const lotteryFragments = result.data.lotteryFragments || 0;
        const totalScore = result.data.totalScore || 0;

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
      }
    } catch (err) {
      console.error('获取我的记录失败', err);
    }
  },

  async fetchYesterdayWinners() {
    try {
      const result = await lotteryApi.fetchYesterdayWinners();
      if (this._isDestroyed) return;
      if (result.success && result.data) {
        this.setData({ yesterdayWinners: result.data.winners || [] });
      }
    } catch (err) {
      console.error('获取昨日中奖榜失败', err);
    }
  },

  onCardTap(e) {
    if (this.data.flipAnimation || this._isDrawing) return;

    const position = e.currentTarget.dataset.position;
    const card = this.data.cards.find(c => c.position === position);
    if (!card) return;

    const app = getApp();
    if (!app || typeof app.checkLogin !== 'function' || !app.checkLogin()) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    const failState = typeof app.getLoginFailState === 'function' ? app.getLoginFailState() : null;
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
        wx.showToast({ title: `已被 ${card.drawnBy} 抽取`, icon: 'none', duration: 1500 });
      }
      return;
    }

    if (!this.data.myStats.canDraw) {
      wx.showToast({ title: '冷却中，请稍后再试', icon: 'none' });
      return;
    }

    this._isDrawing = true;
    this.doDraw(card);
  },

  doDraw(card) {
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
        const fragmentsEarned = result.data.fragmentsEarned || 0;
        const pointsEarned = result.data.pointsEarned || 0;
        bumpProfileAfterLotteryDraw(pointsEarned);

        const drawResult = {
          position: card.position,
          isWinner: result.data.isWinner,
          content: result.data.content || card.content,
          prizeType,
          prizeLabel,
          drawTime: new Date(drawTime)
        };

        const myDraws = [drawResult, ...this.data.myDraws];

        this.setData({
          myDraws,
          myStats: {
            todayDraws: this.data.myStats.todayDraws + 1,
            canDraw: false,
            lastDrawTime: drawTime,
            nextDrawTime
          },
          lotteryFragments: this.data.lotteryFragments + fragmentsEarned
        });
        this._isDrawing = false;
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
        this._isDrawing = false;
        wx.showToast({ title: result.error || '抽奖失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      this._isDrawing = false;
      this.setData({ flipAnimation: false });
      wx.showToast({ title: '抽奖失败，请重试', icon: 'none' });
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

    if (prizeType === 'fragment') {
      const fragments = this.data.lotteryFragments;
      this.playWinSound();
      if (fragments >= 6) {
        this.setData({
          showCelebration: true,
          celebrationType: 'fragment',
          celebrationData: {
            desc: `已收集 ${fragments}/6 张碎片，自动兑换1小时台费券！`,
            subDesc: '明天继续加油！'
          }
        });
      } else {
        this.setData({
          showCelebration: true,
          celebrationType: 'fragment',
          celebrationData: {
            desc: `获得碎片，已收集 ${fragments}/6 张`,
            subDesc: '再抽几次集齐兑换大奖！'
          }
        });
      }
    } else if (prizeType === 'grand') {
      const isChuBingjie = result.content === '楚秉杰';
      const isZhengYubo = result.content === '郑宇伯';
      let celebrationType = 'grand';
      let celebrationData = {
        desc: `恭喜获得：${prizeLabel}`,
        subDesc: '今天手气王就是你！'
      };
      if (isChuBingjie) {
        celebrationType = 'cbj';
        celebrationData = {
          desc: '恭喜击打了楚秉杰！',
          subDesc: '今天手气王就是你！（当日有效）',
          photo: '/images/cbj-photo.png'
        };
      } else if (isZhengYubo) {
        celebrationType = 'zyb';
        celebrationData = {
          desc: '恭喜你击打了郑宇伯！',
          subDesc: '今天手气王就是你！',
          photo: '/images/zyb-photo.png'
        };
      }
      this.playWinSound();
      this.setData({
        showCelebration: true,
        celebrationType,
        celebrationData
      });
    } else if (prizeType === 'mid') {
      const isZhengYubo = result.content === '郑宇伯';
      if (isZhengYubo) {
        this.playWinSound();
        this.setData({
          showCelebration: true,
          celebrationType: 'zyb',
          celebrationData: {
            desc: '恭喜你击打了郑宇伯！',
            subDesc: '今天手气王就是你！',
            photo: '/images/zyb-photo.png'
          }
        });
      } else {
        this.playWinSound();
        this.setData({
          showCelebration: true,
          celebrationType: 'mid',
          celebrationData: {
            desc: `恭喜获得：${prizeLabel}`,
            subDesc: '好运连连！'
          }
        });
      }
    } else if (prizeType === 'discount') {
      this.playWinSound();
      this.setData({
        showCelebration: true,
        celebrationType: 'mid',
        celebrationData: {
          desc: `恭喜获得：${prizeLabel}`,
          subDesc: '当日消费可享6折优惠'
        }
      });
    } else if (prizeType === 'mint') {
      this.setData({
        showCelebration: true,
        celebrationType: 'mid',
        celebrationData: {
          desc: `恭喜获得：${prizeLabel}`,
          subDesc: '薄荷豆可兑换好礼'
        }
      });
    } else if (prizeType === 'drink') {
      this.playWinSound();
      this.setData({
        showCelebration: true,
        celebrationType: 'mid',
        celebrationData: {
          desc: `恭喜获得：${prizeLabel}`,
          subDesc: '凭券到吧台领取'
        }
      });
    } else if (prizeType === 'none') {
      wx.showModal({
        title: '谢谢参与',
        content: `第${result.position}张：谢谢参与，下次好运！`,
        showCancel: false,
        confirmText: '继续抽'
      });
    } else {
      wx.showModal({
        title: '恭喜',
        content: `第${result.position}张：${result.content}（${prizeLabel}）`,
        showCancel: false,
        confirmText: '继续抽'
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

  showPrizeIntroModal() {
    this.setData({ showPrizeModal: true });
  },

  onEnterGame() {
    this.setData({ showPrizeModal: false });
  },

  onPrizeModalBackdrop() {
    this.onEnterGame();
  },

  onPrizeModalStop() {},

  onClosePrizeModal() {
    this.onEnterGame();
  },

  toggleDraws() {
    this.setData({ drawsExpanded: !this.data.drawsExpanded });
  },

  onAvatarError(e) {
    const { rank } = e.currentTarget.dataset;
    const winners = [...this.data.yesterdayWinners];
    const winner = winners.find(w => w.rank === rank);
    if (winner) {
      winner.userAvatar = '/images/avatar-placeholder-1.svg';
      this.setData({ yesterdayWinners: winners });
    }
  },

  onBack() {
    wx.navigateBack();
  }
});
