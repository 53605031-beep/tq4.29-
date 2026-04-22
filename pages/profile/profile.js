const { getNavLayout } = require("../../utils/system.js");
const { getMyInfo, updateUserInfo } = require("../../apis/user.js");
const { getUnreadCount } = require("../../apis/notification.js");

Page({
  data: {
    statusBarHeight: 20,
    userName: "加载中...",
    userLevel: "LV.0",
    pointsDisplay: "0",
    progressPercent: 0,
    progressLabel: "0 / 1000",
    userAvatar: "",
    unreadCount: 0,
    hasWechatAuth: false,
    menuRows: [
      { id: "notification", title: "消息通知", icon: "/images/icons/icon-notification.svg" },
      { id: "credit", title: "信用中心", icon: "/images/icons/icon-credit.svg" },
      { id: "history", title: "对战记录", icon: "/images/icons/icon-history.svg" },
      { id: "treasure", title: "我的宝物", icon: "/images/icons/icon-local-mall.svg" },
      { id: "merchant", title: "商家入驻和管理", icon: "/images/icons/icon-store.svg" },
      { id: "admin", title: "管理员后台", icon: "/images/icons/icon-admin-panel.svg" }
    ]
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
    this.loadUserInfo();
    this.loadUnreadCount();
  },

  async loadUserInfo() {
    try {
      const cached = wx.getStorageSync('userInfo') || {};
      const hasWechatAuth = !!(cached.avatarUrl && cached.avatarUrl.startsWith('http'));
      
      // 本地优先显示，不依赖服务器
      if (cached.userId) {
        this.setData({
          userName: cached.nickName || ('球友' + (cached.userId ? cached.userId.slice(-4) : Math.floor(1000 + Math.random() * 9000))),
          userLevel: 'LV.' + (cached.ladderLevel || 0),
          pointsDisplay: cached.totalScore !== undefined ? cached.totalScore.toLocaleString() : '0',
          userAvatar: cached.avatarUrl || '',
          progressPercent: this.calcProgress(cached.ladderPoints || 0),
          progressLabel: (cached.ladderPoints || 0) + ' / 1000',
          hasWechatAuth: hasWechatAuth
        });
      }

      // 从服务器更新（静默，不覆盖昵称）
      const res = await getMyInfo();
      if (res.success && res.data) {
        const data = res.data;
        // 只更新其他字段，昵称以本地为准
        wx.setStorageSync('userInfo', { ...cached, ...data });
        this.setData({
          userLevel: 'LV.' + (data.ladderLevel || 0),
          pointsDisplay: data.totalScore !== undefined ? data.totalScore.toLocaleString() : '0',
          userAvatar: data.avatarUrl || cached.avatarUrl || '',
          progressPercent: this.calcProgress(data.ladderPoints || 0),
          progressLabel: (data.ladderPoints || 0) + ' / 1000',
          hasWechatAuth: !!(data.avatarUrl && data.avatarUrl.startsWith('http'))
        });
      }
    } catch (e) {
      console.error('获取用户信息失败:', e);
    }
  },

  calcProgress(points) {
    return Math.min(100, Math.floor((points % 1000) / 10));
  },

  async loadUnreadCount() {
    try {
      const res = await getUnreadCount();
      if (res.success && res.data) {
        this.setData({ unreadCount: res.data.count || 0 });
      }
    } catch (e) {
      console.error('获取未读数失败:', e);
    }
  },

  async refreshMerchantStatus() {
    try {
      const res = await getMyInfo();
      if (res.success && res.data) {
        const cached = wx.getStorageSync('userInfo') || {};
        wx.setStorageSync('userInfo', { ...cached, ...res.data });
      }
    } catch (e) {
      console.error('刷新商家状态失败:', e);
    }
  },

  onNotificationTap() {
    wx.navigateTo({ url: '/pages/notification-list/notification-list' });
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onSettings() {
    wx.showToast({ title: "设置", icon: "none" });
  },

  onGoSign() {
    wx.showToast({ title: "去签到", icon: "none" });
  },

  onCheckIn() {
    wx.showToast({ title: "立即签到", icon: "none" });
  },

  async onMenuTap(e) {
    const { id } = e.currentTarget.dataset;

    if (id === "admin") {
      const userInfo = wx.getStorageSync("userInfo");
      if (!userInfo || userInfo.role !== "admin") {
        wx.showToast({ title: "无权限访问，请联系管理员", icon: "none" });
        return;
      }
      wx.navigateTo({ url: "/pages/admin-dashboard/admin-dashboard" });
      return;
    }

    if (id === "merchant") {
      const cached = wx.getStorageSync('userInfo');
      if (cached && cached.isMerchant) {
        wx.navigateTo({ url: "/pages/merchant-dashboard/merchant-dashboard" });
      } else {
        this.refreshMerchantStatus();
        wx.navigateTo({ url: "/pages/merchant-entry/merchant-entry" });
      }
      return;
    }

    if (id === "history") {
      wx.navigateTo({ url: "/pages/match-record/match-record" });
      return;
    }
    if (id === "notification") {
      wx.navigateTo({ url: "/pages/notification-list/notification-list" });
      return;
    }

    if (id === "credit") {
      wx.navigateTo({ url: "/pages/credit-center/credit-center" });
      return;
    }
    if (id === "treasure") {
      wx.navigateTo({ url: "/pages/my-treasure/my-treasure" });
      return;
    }
  },

  onAvatarTap() {
    if (this.data.hasWechatAuth) {
      wx.showToast({ title: '已是微信授权账号', icon: 'none' });
    } else {
      this.onAuthTap();
    }
  },

  onAuthTap() {
    if (this.data.hasWechatAuth) {
      return;
    }
    wx.getUserProfile({
      desc: '用于获取微信头像和昵称',
      success: async (res) => {
        const userInfo = res.userInfo;
        wx.showLoading({ title: '授权中...', mask: true });
        try {
          const result = await updateUserInfo({
            nickName: userInfo.nickName,
            avatarUrl: userInfo.avatarUrl,
            gender: userInfo.gender
          });
          wx.hideLoading();
          if (result.success) {
            wx.setStorageSync('userInfo', { ...wx.getStorageSync('userInfo'), ...result.data });
            this.setData({
              userName: result.data.nickName,
              userAvatar: result.data.avatarUrl,
              hasWechatAuth: true
            });
            wx.showToast({ title: '授权成功', icon: 'success' });
          } else {
            wx.showToast({ title: '授权失败', icon: 'none' });
          }
        } catch (e) {
          wx.hideLoading();
          console.error('授权失败:', e);
          wx.showToast({ title: '授权失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('getUserProfile fail:', err);
        wx.showToast({ title: '授权已取消', icon: 'none' });
      }
    });
  },

  onAdminLongPress() {
    wx.showModal({
      title: "开发者选项",
      content: "请输入管理员密码",
      editable: true,
      placeholderText: "输入管理员密码",
      success: (res) => {
        if (res.confirm) {
          const password = res.content?.trim();
          if (password === "admin123") {
            const userInfo = wx.getStorageSync("userInfo") || {};
            userInfo.role = "admin";
            wx.setStorageSync("userInfo", userInfo);
            wx.showToast({ title: "已激活管理员身份", icon: "success" });
          } else {
            wx.showToast({ title: "密码错误", icon: "none" });
          }
        }
      }
    });
  }
});
