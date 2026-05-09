const { fetchNearbyGames, fetchOngoingMatch, joinMatchWithHostBusyAck } = require("../../apis/game.js");
const { getNavLayout } = require("../../utils/system.js");
const notificationAPI = require('../../apis/notification.js');

Page({
  data: {
    statusBarHeight: 20,
    matchList: [],
    hasOngoingMatch: false,
    currentMatch: null,
    cardStatus: 'idle',
    myHostedMatch: null,
    monthTitle: '',
    refreshing: false,

    notificationPollingTimer: null,
    lastUnreadCount: 0
  },

  onShow() {
    if (this._loading) {
      console.log('=== home onShow 触发（已防抖拦截）===');
      return;
    }
    console.log('=== home onShow 触发 ===');
    this._loading = true;

    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }

    this.refreshOngoingMatch().catch(err => {
      console.error('onShow refreshOngoingMatch 异常:', err);
    }).finally(() => {
      this._loading = false;
    });
    this.loadMatches();
    this.startNotificationPolling();
  },

  onHide() {
    this.stopNotificationPolling();
  },

  onUnload() {
    this.stopNotificationPolling();
  },

  onLoad() {
    const nav = getNavLayout();
    const now = new Date();
    const month = now.getMonth() + 1;
    this.setData({
      statusBarHeight: nav.statusBarHeight,
      monthTitle: month + '月份'
    });
  },

  startNotificationPolling() {
    this.stopNotificationPolling();
    this.pollNotification();
    this.data.notificationPollingTimer = setInterval(() => {
      this.pollNotification();
    }, 3000);
  },

  stopNotificationPolling() {
    if (this.data.notificationPollingTimer) {
      clearInterval(this.data.notificationPollingTimer);
      this.data.notificationPollingTimer = null;
    }
  },

  async pollNotification() {
    try {
      const res = await notificationAPI.getUnreadCount();
      if (res.success) {
        const count = res.data.count;
        if (count !== this.data.lastUnreadCount) {
          this.setData({ lastUnreadCount: count });
          this.updateNotificationBar(count);
        }
      }
    } catch (e) {
      console.error('轮询通知失败', e);
    }
  },

  updateNotificationBar(count) {
    const notificationBar = this.selectComponent('#notificationBar');
    if (notificationBar && typeof notificationBar.setData === 'function') {
      notificationBar.setData({
        unreadCount: count,
        displayMessage: count > 0 ? `您有 ${count} 条新消息` : ''
      });
    }
  },

  async refreshOngoingMatch() {
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || !userInfo.userId) {
      return;
    }

    try {
      const [ongoingRes, hostedRes] = await Promise.allSettled([
        fetchOngoingMatch(),
        this.fetchMyHostedMatch()
      ]);

      const hostedOk =
        hostedRes.status === 'fulfilled' &&
        hostedRes.value.success &&
        hostedRes.value.data &&
        hostedRes.value.data.id;
      const hostedData = hostedOk ? hostedRes.value.data : null;

      if (ongoingRes.status === 'fulfilled' && ongoingRes.value.success && ongoingRes.value.data && ongoingRes.value.data.id) {
        if (ongoingRes.value.data.status === 'completed' || ongoingRes.value.data.status === 'cancelled') {
          console.log('球局已结束，清除显示');
          this.setData({
            cardStatus: 'idle',
            hasOngoingMatch: false,
            currentMatch: null,
            myHostedMatch: null
          });
          return;
        }
        console.log('进行中球局响应:', JSON.stringify(ongoingRes.value));
        // 方案 B：主卡片点击进 currentMatch（云侧已优先「加入的局」）；仍保留招募中的「我发起的」作弱提示
        this.setData({
          cardStatus: 'ongoing',
          hasOngoingMatch: true,
          currentMatch: ongoingRes.value.data,
          myHostedMatch: hostedData
        });
        return;
      }

      if (hostedRes.status === 'fulfilled' && hostedRes.value.success && hostedRes.value.data && hostedRes.value.data.id) {
        console.log('我发起的球局响应:', JSON.stringify(hostedRes.value));
        this.setData({
          cardStatus: 'waiting-host',
          hasOngoingMatch: false,
          currentMatch: null,
          myHostedMatch: hostedRes.value.data
        });
        return;
      }

      this.setData({
        cardStatus: 'idle',
        hasOngoingMatch: false,
        currentMatch: null,
        myHostedMatch: null
      });
    } catch (err) {
      console.error('刷新球局状态失败:', err);
      this.setData({
        cardStatus: 'idle',
        hasOngoingMatch: false,
        currentMatch: null,
        myHostedMatch: null
      });
    }
  },

  fetchMyHostedMatch() {
    return new Promise((resolve) => {
      wx.cloud.callFunction({
        name: 'myMatch',
        data: { action: 'getHostedRecruiting' }
      }).then(res => {
        if (res.errMsg && res.errMsg.includes('ok') && res.result) {
          resolve(res.result);
        } else {
          resolve({ success: false, data: null });
        }
      }).catch(err => {
        console.error('获取我发起的球局失败:', err);
        resolve({ success: false, data: null });
      });
    });
  },

  loadMatches() {
    console.log('=== loadMatches 开始执行 ===');
    wx.showLoading({ title: '加载中...' });

    return fetchNearbyGames({
      page: 1,
      pageSize: 50
    }).then(res => {
      wx.hideLoading();
      console.log('加载球局列表响应:', res);

      if (res.success && res.data) {
        let list = res.data;
        if (res.data.list) {
          list = res.data.list;
        }
        if (Array.isArray(list)) {
          const filteredList = list.filter(item =>
            item.status !== 'cancelled' && item.status !== 'completed'
          );
          const formattedList = filteredList.map(item => ({
            ...item,
            statusText: this.getStatusText(item.status)
          }));
          this.setData({ matchList: formattedList });
        }
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载球局失败', err);
    });
  },

  getStatusText(status) {
    const map = {
      recruiting: '招募中',
      waiting: '等待开始',
      playing: '进行中',
      pending_settlement: '待结算',
      completed: '已完成',
      cancelled: '已取消'
    };
    return map[status] || status;
  },

  onOngoingMatch() {
    const { cardStatus, currentMatch, myHostedMatch } = this.data;
    
    if (cardStatus === 'ongoing' && currentMatch) {
      wx.navigateTo({ url: `/pages/settlement/settlement?matchId=${currentMatch.id}` });
    } else if (cardStatus === 'waiting-host' && myHostedMatch) {
      wx.navigateTo({ url: `/pages/join-match-detail/join-match-detail?matchId=${myHostedMatch.id}` });
    } else {
      wx.navigateTo({ url: '/pages/post-game/post-game' });
    }
  },

  onPostGame() {
    wx.navigateTo({ url: '/pages/post-game/post-game' });
  },

  onJoinGame(e) {
    const { id } = e.detail;
    const userInfo = wx.getStorageSync('userInfo');

    if (!userInfo || !userInfo.userId) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '加入中...' });

    joinMatchWithHostBusyAck(id).then(res => {
      wx.hideLoading();
      console.log('加入球局结果:', res);

      if (res.success) {
        wx.showToast({ title: '加入成功', icon: 'success' });
        setTimeout(() => {
          this.loadMatches();
          this.refreshOngoingMatch();
        }, 500);
      } else if (!res.cancelled) {
        wx.showToast({ title: res.error || '加入失败', icon: 'none' });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加入球局失败:', err);
      wx.showToast({ title: '加入失败', icon: 'none' });
    });
  },

  onCardDetail(e) {
    const { id } = e.detail;
    wx.navigateTo({ url: `/pages/join-match-detail/join-match-detail?matchId=${id}` });
  },

  onFilterTap() {
    wx.showToast({ title: '筛选功能开发中', icon: 'none' });
  },

  onRefresh() {
    this.setData({ refreshing: true });
    Promise.all([
      this.refreshOngoingMatch(),
      this.loadMatches()
    ]).then(() => {
      this.setData({ refreshing: false });
    }).catch((err) => {
      console.error('下拉刷新异常:', err);
      this.setData({ refreshing: false });
    });
  },

  onNavTap(e) {
    const { address, location } = e.detail;
    
    if (location && location.latitude && location.longitude) {
      wx.openLocation({
        latitude: location.latitude,
        longitude: location.longitude,
        name: address || '球局位置',
        address: address,
        scale: 18
      });
    } else {
      wx.chooseLocation({
        success: (res) => {
          wx.openLocation({
            latitude: res.latitude,
            longitude: res.longitude,
            name: res.name || address || '球局位置',
            address: address || res.address,
            scale: 18
          });
        },
        fail: (err) => {
          if (err.errMsg !== 'chooseLocation:fail cancel') {
            wx.showToast({ title: '打开导航失败', icon: 'none' });
          }
        }
      });
    }
  }
});