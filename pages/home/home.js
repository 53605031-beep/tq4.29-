const { fetchNearbyGames, fetchOngoingMatch, joinMatch } = require("../../apis/game.js");
const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    matchList: [],
    hasOngoingMatch: false,
    currentMatch: null,
    // 蓝色主卡片状态：idle-无球局 | waiting-host-发起的没人进 | ongoing-参与的人满了
    cardStatus: 'idle',
    myHostedMatch: null,  // 我发起的招募中的球局
    monthTitle: '',
    refreshing: false
  },

  onShow() {
    console.log('=== home onShow 触发 ===');
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    this.refreshOngoingMatch();
    this.loadMatches();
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

  /** 刷新进行中球局状态和详情 */
  refreshOngoingMatch() {
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || !userInfo.userId) return;

    // 先获取用户参与的球局，根据结果决定是否获取发起的球局
    fetchOngoingMatch().then(ongoingRes => {
      console.log('进行中球局响应:', JSON.stringify(ongoingRes));

      // 状态一：进行中的球局（人满了）
      if (ongoingRes.success && ongoingRes.data && ongoingRes.data.id) {
        // 额外检查：如果状态是 completed 或 cancelled，不显示卡片
        if (ongoingRes.data.status === 'completed' || ongoingRes.data.status === 'cancelled') {
          console.log('球局已结束，清除显示');
          this.setData({
            cardStatus: 'idle',
            hasOngoingMatch: false,
            currentMatch: null,
            myHostedMatch: null
          });
          return;
        }
        this.setData({
          cardStatus: 'ongoing',
          hasOngoingMatch: true,
          currentMatch: ongoingRes.data,
          myHostedMatch: null
        });
        return;
      }

      // 没有参与的球局，查询我发起的（一人一局规则：参与优先于发起）
      this.fetchMyHostedMatch().then(hostedRes => {
        console.log('我发起的球局响应:', JSON.stringify(hostedRes));

        // 状态二：我发起的球局没人进（等待中）
        if (hostedRes.success && hostedRes.data && hostedRes.data.id) {
          this.setData({
            cardStatus: 'waiting-host',
            hasOngoingMatch: false,
            currentMatch: null,
            myHostedMatch: hostedRes.data
          });
          return;
        }

        // 状态三：没有球局
        this.setData({
          cardStatus: 'idle',
          hasOngoingMatch: false,
          currentMatch: null,
          myHostedMatch: null
        });
      }).catch(err => {
        console.error('刷新球局状态失败:', err);
        this.setData({
          cardStatus: 'idle',
          hasOngoingMatch: false,
          currentMatch: null,
          myHostedMatch: null
        });
      });
    });
  },

  /** 获取我发起的招募中的球局 */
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

  /** 加载球局列表（附近的招募中+进行中） */
  loadMatches() {
    console.log('=== loadMatches 开始执行 ===');
    wx.showLoading({ title: '加载中...' });

    // 获取附近的招募中+进行中球局
    fetchNearbyGames({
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
          // 前端兜底：过滤掉 cancelled/completed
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

  /** 进入正在进行的积分赛 */
  onOngoingMatch() {
    const { cardStatus, currentMatch, myHostedMatch } = this.data;
    
    if (cardStatus === 'ongoing' && currentMatch) {
      // 状态三：进入进行中的球局结算页面
      wx.navigateTo({ url: `/pages/settlement/settlement?matchId=${currentMatch.id}` });
    } else if (cardStatus === 'waiting-host' && myHostedMatch) {
      // 状态二：进入我发起的球局详情
      wx.navigateTo({ url: `/pages/join-match-detail/join-match-detail?matchId=${myHostedMatch.id}` });
    } else {
      // 状态一：去发布或加入
      wx.navigateTo({ url: '/pages/post-game/post-game' });
    }
  },

  /** 发布球局 */
  onPostGame() {
    wx.navigateTo({ url: '/pages/post-game/post-game' });
  },

  /** 加入球局 */
  onJoinGame(e) {
    const { id } = e.detail;
    const userInfo = wx.getStorageSync('userInfo');

    if (!userInfo || !userInfo.userId) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '加入中...' });

    // 只传 matchId，云函数内部用 OPENID 识别用户
    joinMatch(id).then(res => {
      wx.hideLoading();
      console.log('加入球局结果:', res);

      if (res.success) {
        wx.showToast({ title: '加入成功', icon: 'success' });
        // 延迟刷新，确保云函数写入完成
        setTimeout(() => {
          this.loadMatches();
          this.refreshOngoingMatch();
        }, 500);
      } else {
        wx.showToast({ title: res.error || '加入失败', icon: 'none' });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加入球局失败:', err);
      wx.showToast({ title: '加入失败', icon: 'none' });
    });
  },

  /** 查看球局详情 */
  onCardDetail(e) {
    const { id } = e.detail;
    wx.navigateTo({ url: `/pages/join-match-detail/join-match-detail?matchId=${id}` });
  },

  /** 筛选 */
  onFilterTap() {
    wx.showToast({ title: '筛选功能开发中', icon: 'none' });
  },

  /** 下拉刷新 */
  onRefresh() {
    this.setData({ refreshing: true });
    this.refreshOngoingMatch();
    this.loadMatches();
    // 延迟关闭刷新状态，等待数据加载完成
    setTimeout(() => {
      this.setData({ refreshing: false });
    }, 800);
  },

  /** 查看导航 */
  onNavTap(e) {
    const { address, location } = e.detail;
    
    if (location && location.latitude && location.longitude) {
      // 有经纬度，直接打开地图
      wx.openLocation({
        latitude: location.latitude,
        longitude: location.longitude,
        name: address || '球局位置',
        address: address,
        scale: 18
      });
    } else {
      // 没有经纬度，使用搜索地址功能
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
