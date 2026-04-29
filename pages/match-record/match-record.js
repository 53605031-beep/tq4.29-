const { getNavLayout } = require("../../utils/system.js");
const { getMatchRecord } = require("../../apis/matchRecord.js");

Page({
  data: {
    statusBarHeight: 20,
    isLoading: true,
    stats: {
      totalMatches: "0",
      winRate: "0",
      wins: "0",
      losses: "0"
    },
    matchList: [],
    hasData: false,
    showPlayerModal: false,
    selectedPlayer: null
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.fetchMatchRecord();
  },

  onShow() {
    this.fetchMatchRecord();
  },

  async fetchMatchRecord() {
    this.setData({ isLoading: true });
    try {
      console.log('[match-record] 开始获取对战记录...');
      const res = await getMatchRecord();
      console.log('[match-record] 云函数返回:', JSON.stringify(res));
      
      if (res.success && res.data) {
        console.log('[match-record] 统计数据:', res.data.stats);
        console.log('[match-record] 比赛列表数量:', (res.data.matchList || []).length);
        console.log('[match-record] 比赛列表详情:', JSON.stringify(res.data.matchList));
        
        this.setData({
          isLoading: false,
          stats: res.data.stats || this.data.stats,
          matchList: this.addFrameType(res.data.matchList || []),
          hasData: (res.data.matchList || []).length > 0
        });
      } else {
        console.error('[match-record] 获取失败:', res.error);
        this.setData({ isLoading: false, hasData: false });
      }
    } catch (e) {
      console.error('[matchRecord] 获取数据失败:', e);
      this.setData({ isLoading: false, hasData: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onFilter() {
    wx.showToast({ title: "筛选功能开发中", icon: "none" });
  },

  onMatchDetail(e) {
    const { id, matchid } = e.currentTarget.dataset;
    const matchId = matchid || id;
    if (matchId) {
      wx.navigateTo({ url: `/pages/match-detail/match-detail?matchId=${matchId}` });
    }
  },

  onAvatarError(e) {
    const index = e.currentTarget.dataset.index;
    if (index !== undefined) {
      const key = `matchList[${index}].opponentAvatar`;
      this.setData({ [key]: "/images/profile-avatar-placeholder.svg" });
    }
  },

  onAvatarTap(e) {
    const index = e.currentTarget.dataset.index;
    const item = this.data.matchList[index];
    if (!item) return;
    const MAX_POINTS = 70;
    const progressPercent = Math.min(100, Math.floor(((item.opponentCurrentMonthPoints || 0) / MAX_POINTS) * 100));
    const opponentLevel = this.calculateLevel(item.opponentCurrentMonthPoints || 0);
    this.setData({
      showPlayerModal: true,
      selectedPlayer: {
        name: item.opponentName,
        avatar: item.opponentAvatar,
        frameType: item.frameType,
        level: opponentLevel,
        rankName: this.getRankName(item.opponentTotalScore || 0),
        winCount: item.opponentWinCount || 0,
        loseCount: item.opponentLoseCount || 0,
        totalMatches: item.opponentTotalMatches || 0,
        winRate: item.opponentWinRate || '0%',
        currentMonthPoints: item.opponentCurrentMonthPoints || 0,
        historicalMaxPoints: item.opponentHistoricalMaxPoints || 0,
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

  addFrameType(matchList) {
    return matchList.map(item => {
      const score = item.opponentTotalScore || 0;
      return {
        ...item,
        frameType: this.getFrameType(score)
      };
    });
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
