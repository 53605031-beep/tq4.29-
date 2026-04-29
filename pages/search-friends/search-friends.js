const { getNavLayout } = require("../../utils/system.js");
const userApi = require("../../apis/user.js");

const HISTORY_KEY = 'search_history';
const MAX_HISTORY = 10;

Page({
  data: {
    statusBarHeight: 20,
    searchKey: "",
    recentSearches: [],
    hotPlayers: [],
    searchResults: [],
    isSearching: false,
    hasSearched: false,
    showPlayerModal: false,
    selectedPlayer: null
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.loadSearchHistory();
    this.loadHotPlayers();
  },

  onShow() {
    this.loadSearchHistory();
  },

  loadSearchHistory() {
    try {
      const history = wx.getStorageSync(HISTORY_KEY) || [];
      this.setData({ recentSearches: history });
    } catch (e) {
      console.error('[search-friends] 读取搜索历史失败:', e);
    }
  },

  saveSearchHistory(keyword) {
    try {
      let history = wx.getStorageSync(HISTORY_KEY) || [];
      history = history.filter(item => item !== keyword);
      history.unshift(keyword);
      if (history.length > MAX_HISTORY) {
        history = history.slice(0, MAX_HISTORY);
      }
      wx.setStorageSync(HISTORY_KEY, history);
      this.setData({ recentSearches: history });
    } catch (e) {
      console.error('[search-friends] 保存搜索历史失败:', e);
    }
  },

  async loadHotPlayers() {
    try {
      const res = await userApi.getRecommendedPlayers();
      if (res.success && res.data) {
        const players = res.data.map(p => ({
          id: p.userId,
          name: p.nickName,
          rankName: this.getRankName(p.ladderLevel),
          rankType: this.getRankType(p.ladderLevel),
          skill: this.getSkillDesc(p),
          avatar: p.avatarUrl || '/images/avatar-placeholder-1.svg',
          frameType: this.getFrameType(p.totalScore || 0),
          winCount: p.winMatches || 0,
          loseCount: p.loseCount || 0,
          totalMatches: p.totalMatches || 0,
          winRate: p.winRate || '0%',
          historicalMaxPoints: p.historicalMaxPoints || 0,
          verified: p.totalMatches > 0,
          friendStatus: 'none'
        }));
        this.setData({ hotPlayers: players });
        this.checkAllFriendStatus(players);
      }
    } catch (e) {
      console.error('[search-friends] 获取热门球友失败:', e);
    }
  },

  getRankName(level) {
    if (level >= 5) return '大师段位';
    if (level >= 4) return '钻石段位';
    if (level >= 3) return '黄金段位';
    if (level >= 2) return '白银段位';
    return '新手球友';
  },

  getRankType(level) {
    if (level >= 4) return 'secondary';
    if (level >= 2) return 'tertiary';
    return 'default';
  },

  getFrameType(score) {
    if (score >= 2500) return "master";
    if (score >= 2000) return "diamond";
    if (score >= 1500) return "platinum";
    if (score >= 1000) return "gold";
    if (score >= 500) return "silver";
    return "bronze";
  },

  getSkillDesc(player) {
    if (player.totalMatches > 0) {
      return `胜场 ${player.winMatches} | 总场次 ${player.totalMatches}`;
    }
    return '新加入球友圈';
  },

  async checkAllFriendStatus(players) {
    for (let i = 0; i < players.length; i++) {
      try {
        const res = await userApi.checkFriendStatus(players[i].id);
        if (res.success) {
          const key = `hotPlayers[${i}].friendStatus`;
          this.setData({ [key]: res.data.status });
        }
      } catch (e) {
        console.error(`[search-friends] 检查好友状态失败: ${players[i].id}`, e);
      }
    }
  },

  onBack() {
    wx.navigateBack();
  },

  onSearchInput(e) {
    this.setData({ searchKey: e.detail.value });
  },

  async onSearchConfirm() {
    const { searchKey } = this.data;
    if (!searchKey.trim()) return;

    this.saveSearchHistory(searchKey.trim());
    this.performSearch(searchKey.trim());
  },

  async performSearch(keyword) {
    this.setData({ isSearching: true, hasSearched: true });
    try {
      const res = await userApi.searchUsers({ keyword, page: 1, pageSize: 20 });
      if (res.success && res.data) {
        const results = res.data.users.map(u => ({
        id: u.userId,
        name: u.nickName,
        rankName: this.getRankName(u.ladderLevel),
        rankType: this.getRankType(u.ladderLevel),
        skill: this.getSkillDesc(u),
        avatar: u.avatarUrl || '/images/avatar-placeholder-1.svg',
        frameType: this.getFrameType(u.totalScore || 0),
        winCount: u.winMatches || 0,
        loseCount: u.loseCount || 0,
        totalMatches: u.totalMatches || 0,
        winRate: u.winRate || '0%',
        historicalMaxPoints: u.historicalMaxPoints || 0,
        verified: u.totalMatches > 0,
        friendStatus: 'none'
      }));
        this.setData({ searchResults: results });
        this.checkAllFriendStatus(results);
      } else {
        wx.showToast({ title: res.error || '搜索失败', icon: 'none' });
      }
    } catch (e) {
      console.error('[search-friends] 搜索失败:', e);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
    } finally {
      this.setData({ isSearching: false });
    }
  },

  onClearAll() {
    try {
      wx.removeStorageSync(HISTORY_KEY);
      this.setData({ recentSearches: [] });
      wx.showToast({ title: '已清除', icon: 'success' });
    } catch (e) {
      console.error('[search-friends] 清除搜索历史失败:', e);
    }
  },

  onTagTap(e) {
    const { value } = e.currentTarget.dataset;
    this.setData({ searchKey: value });
    this.saveSearchHistory(value);
    this.performSearch(value);
  },

  async onAddFriend(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) {
      wx.showToast({ title: '用户信息异常', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '发送中...' });
    try {
      const res = await userApi.sendFriendRequest(id);
      wx.hideLoading();
      if (res.success) {
        wx.showToast({ title: '好友请求已发送', icon: 'success' });
        const { hotPlayers, searchResults } = this.data;
        const updatePlayerStatus = (list) => {
          return list.map(p => {
            if (p.id === id) {
              return { ...p, friendStatus: 'pending' };
            }
            return p;
          });
        };
        this.setData({
          hotPlayers: updatePlayerStatus(hotPlayers),
          searchResults: updatePlayerStatus(searchResults)
        });
      } else {
        wx.showToast({ title: res.error || '发送失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('[search-friends] 添加好友失败:', e);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
    }
  },

  onPlayerCardTap(e) {
    const { id } = e.currentTarget.dataset;
    if (id) {
      wx.navigateTo({ url: `/pages/user-profile/user-profile?id=${id}` });
    }
  },

  onSearchVenue() {
    wx.switchTab({ url: '/pages/venues/venues' });
  },

  onMore() {
    wx.showActionSheet({
      itemList: ['通过球友号搜索'],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.showModal({
            title: '球友号搜索',
            editable: true,
            placeholderText: '请输入球友号',
            success: (modalRes) => {
              if (modalRes.confirm && modalRes.content) {
                this.setData({ searchKey: modalRes.content });
                this.saveSearchHistory(modalRes.content);
                this.performSearch(modalRes.content);
              }
            }
          });
        }
      }
    });
  },

  onAvatarTap(e) {
    const { id } = e.currentTarget.dataset;
    const allPlayers = [...this.data.searchResults, ...this.data.hotPlayers];
    const player = allPlayers.find(p => p.id === id);
    if (!player) return;

    const MAX_POINTS = 70;
    const progressPercent = Math.min(100, Math.floor(((player.totalScore || 0) / MAX_POINTS) * 100));
    const playerLevel = this.calculateLevel(player.totalScore || 0);

    this.setData({
      showPlayerModal: true,
      selectedPlayer: {
        name: player.name,
        avatar: player.avatar,
        frameType: player.frameType,
        level: playerLevel,
        rankName: player.rankName,
        winCount: player.winCount || 0,
        loseCount: player.loseCount || 0,
        totalMatches: player.totalMatches || 0,
        winRate: player.winRate || '0%',
        currentMonthPoints: player.totalScore || 0,
        historicalMaxPoints: player.historicalMaxPoints || 0,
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
  }
});