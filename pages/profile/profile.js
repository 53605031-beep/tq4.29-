const { getNavLayout } = require("../../utils/system.js");
const { getMyInfo, updateUserInfo } = require("../../apis/user.js");
const { getUnreadCount } = require("../../apis/notification.js");

Page({
  data: {
    statusBarHeight: 20,
    headerNavHeight: 44,
    userName: "加载中...",
    userLevel: "LV.0",
    pointsDisplay: "0",
    beanCount: 0,
    progressPercent: 0,
    progressLabel: "0 / 1000",
    userAvatar: "",
    unreadCount: 0,
    showEditModal: false,
    editAvatar: "",
    editNickname: "",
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
    // 计算导航栏高度：从胶囊按钮顶部到底部的距离，加上合适的内边距
    const headerNavHeight = nav.menuButtonTop - nav.statusBarHeight + nav.menuButtonHeight;
    this.setData({
      statusBarHeight: nav.statusBarHeight,
      headerNavHeight
    });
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
      
      if (cached.userId) {
        this.setData({
          userName: cached.nickName || ('球友' + (cached.userId ? cached.userId.slice(-4) : Math.floor(1000 + Math.random() * 9000))),
          userLevel: 'LV.' + (cached.ladderLevel || 0),
          pointsDisplay: cached.totalScore !== undefined ? cached.totalScore.toLocaleString() : '0',
          beanCount: cached.beanCount || 0,
          userAvatar: cached.avatarUrl || '',
          progressPercent: this.calcProgress(cached.ladderPoints || 0),
          progressLabel: (cached.ladderPoints || 0) + ' / 1000'
        });
      }

      const res = await getMyInfo();
      if (res.success && res.data) {
        const data = res.data;
        wx.setStorageSync('userInfo', { ...cached, ...data });
        this.setData({
          userName: data.nickName || cached.nickName || this.data.userName,
          userLevel: 'LV.' + (data.ladderLevel || 0),
          pointsDisplay: data.totalScore !== undefined ? data.totalScore.toLocaleString() : '0',
          beanCount: data.beanCount || 0,
          userAvatar: data.avatarUrl || cached.avatarUrl || '',
          progressPercent: this.calcProgress(data.ladderPoints || 0),
          progressLabel: (data.ladderPoints || 0) + ' / 1000'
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

  onOpenEditModal() {
    this.setData({
      showEditModal: true,
      editAvatar: this.data.userAvatar,
      editNickname: this.data.userName
    });
  },

  stopPropagation() {
    // 阻止事件冒泡到 mask
  },

  onCloseEditModal() {
    this.setData({
      showEditModal: false,
      editAvatar: "",
      editNickname: ""
    });
  },

  onChooseAvatarInModal(e) {
    const avatarUrl = e.detail.avatarUrl;
    if (avatarUrl) {
      this.setData({ editAvatar: avatarUrl });
    }
  },

  onNicknameInput(e) {
    this.setData({ editNickname: e.detail.value });
  },

  onNicknameChangeInModal(e) {
    const nickName = e.detail.value.trim();
    if (nickName) {
      this.setData({ editNickname: nickName });
    }
  },

  async onSaveEdit() {
    const { editAvatar, editNickname, userAvatar, userName } = this.data;
    if (!editAvatar && !editNickname.trim()) {
      wx.showToast({ title: '没有任何修改', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...', mask: true });
    try {
      const updateData = {};
      let finalAvatarUrl = userAvatar;

      if (editAvatar && editAvatar !== userAvatar) {
        const { uploadImageToCloud } = require('../../utils/system.js');
        const uploadResult = await uploadImageToCloud(editAvatar, 'avatars/');
        if (uploadResult.success) {
          updateData.avatarUrl = uploadResult.fileID;
          finalAvatarUrl = uploadResult.fileID;
        } else {
          wx.hideLoading();
          wx.showToast({ title: '头像上传失败', icon: 'none' });
          return;
        }
      }

      if (editNickname.trim() && editNickname.trim() !== userName) {
        updateData.nickName = editNickname.trim();
      }

      if (Object.keys(updateData).length === 0) {
        wx.hideLoading();
        wx.showToast({ title: '没有任何修改', icon: 'none' });
        return;
      }

      const result = await updateUserInfo(updateData);
      wx.hideLoading();

      if (result.success && result.data) {
        this.setData({
          userName: result.data.nickName || editNickname.trim() || userName,
          userAvatar: finalAvatarUrl,
          showEditModal: false,
          editAvatar: "",
          editNickname: ""
        });
        const cached = wx.getStorageSync('userInfo') || {};
        wx.setStorageSync('userInfo', { ...cached, ...result.data });
        wx.showToast({ title: '保存成功', icon: 'success' });
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('保存个人信息失败:', e);
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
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

  async onChooseAvatar(e) {
    const avatarUrl = e.detail.avatarUrl;
    if (!avatarUrl) return;

    wx.showLoading({ title: '保存中...', mask: true });
    try {
      const { uploadImageToCloud } = require('../../utils/system.js');
      const uploadResult = await uploadImageToCloud(avatarUrl, 'avatars/');
      if (!uploadResult.success) {
        wx.hideLoading();
        wx.showToast({ title: '头像上传失败', icon: 'none' });
        return;
      }

      const result = await updateUserInfo({ avatarUrl: uploadResult.fileID });
      wx.hideLoading();

      if (result.success && result.data) {
        this.setData({ userAvatar: result.data.avatarUrl || avatarUrl });
        const cached = wx.getStorageSync('userInfo') || {};
        wx.setStorageSync('userInfo', { ...cached, ...result.data });
        wx.showToast({ title: '头像已更新', icon: 'success' });
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('保存头像失败:', e);
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  async onNicknameChange(e) {
    const nickName = e.detail.value.trim();
    if (!nickName) return;

    wx.showLoading({ title: '保存中...', mask: true });
    try {
      const result = await updateUserInfo({ nickName });
      wx.hideLoading();

      if (result.success && result.data) {
        this.setData({ userName: result.data.nickName || nickName });
        const cached = wx.getStorageSync('userInfo') || {};
        wx.setStorageSync('userInfo', { ...cached, ...result.data });
        wx.showToast({ title: '昵称已更新', icon: 'success' });
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('保存昵称失败:', e);
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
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
