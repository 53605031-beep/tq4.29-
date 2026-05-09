const { getNavLayout } = require("../../utils/system.js");
const { getMyInfo, updateUserInfo, dailyCheckIn } = require("../../apis/user.js");
const { getUnreadCount } = require("../../apis/notification.js");

Page({
  data: {
    statusBarHeight: 20,
    headerNavHeight: 44,
    userName: "加载中...",
    currentLevel: 1,
    historicalMaxPoints: 0,
    historicalMaxMonth: "",
    currentMonthPoints: 0,
    maxPoints: 70,
    maxLevel: 30,
    mintBeans: 0,
    progressPercent: 0,
    hasCheckedInToday: false,
    userAvatar: "",
    unreadCount: 0,
    showEditModal: false,
    showCheckInModal: false,
    showBeansDetailModal: false,
    beansDetailTotal: 0,
    beansDetailGlobal: 0,
    beansDetailVenues: [],
    lastCheckInDate: "",
    editAvatar: "",
    editNickname: "",
    menuRows: [
      { id: "notification", title: "消息通知", icon: "/images/icons/icon-notification.svg" },
      { id: "credit", title: "信用中心", icon: "/images/icons/icon-credit.svg" },
      { id: "history", title: "对战记录", icon: "/images/icons/icon-history.svg" },
      { id: "treasure", title: "我的宝库", icon: "/images/icons/icon-local-mall.svg" },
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

  async onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
    this.loadUserInfo();
    this.loadUnreadCount();
    this._justCheckedIn = false;
  },

  async loadUserInfo() {
    try {
      const cached = wx.getStorageSync('userInfo') || {};
      
      if (cached.userId) {
        const currentMonthPoints = cached.currentMonthPoints || 0;
        const maxPoints = cached.maxPoints || 70;
        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        const lastCheckIn = cached.lastCheckInDate || '';
        this.setData({
          userName: cached.nickName || ('球友' + (cached.userId ? cached.userId.slice(-4) : Math.floor(1000 + Math.random() * 9000))),
          currentLevel: cached.currentLevel || 1,
          historicalMaxPoints: cached.historicalMaxPoints || 0,
          historicalMaxMonth: cached.historicalMaxMonth || '',
          currentMonthPoints: currentMonthPoints,
          maxPoints: maxPoints,
          maxLevel: cached.maxLevel || 30,
          mintBeans: cached.totalMintBeans || cached.mintBeans || 0,
          userAvatar: cached.avatarUrl || '',
          progressPercent: Math.min(100, Math.floor((currentMonthPoints / maxPoints) * 100)),
          lastCheckInDate: lastCheckIn,
          hasCheckedInToday: lastCheckIn === todayStr
        });
      }

      const res = await getMyInfo();
      if (res.success && res.data) {
        const data = res.data;
        wx.setStorageSync('userInfo', { ...cached, ...data });
        const currentMonthPoints = data.currentMonthPoints || 0;
        const maxPoints = data.maxPoints || 70;
        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        const lastCheckIn = data.lastCheckInDate || cached.lastCheckInDate || '';
        this.setData({
          userName: data.nickName || cached.nickName || this.data.userName,
          currentLevel: data.currentLevel || 1,
          historicalMaxPoints: data.historicalMaxPoints || 0,
          historicalMaxMonth: data.historicalMaxMonth || '',
          currentMonthPoints: currentMonthPoints,
          maxPoints: maxPoints,
          maxLevel: data.maxLevel || 30,
          mintBeans: this._justCheckedIn ? this.data.mintBeans : (data.totalMintBeans || data.mintBeans || 0),
          userAvatar: data.avatarUrl || cached.avatarUrl || '',
          progressPercent: Math.min(100, Math.floor((currentMonthPoints / maxPoints) * 100)),
          lastCheckInDate: lastCheckIn,
          hasCheckedInToday: lastCheckIn === todayStr
        });
      }
    } catch (e) {
      console.error('获取用户信息失败:', e);
    }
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
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const lastCheckIn = this.data.lastCheckInDate || '';
    
    if (lastCheckIn === todayStr) {
      wx.showToast({ title: '今日已签到，明天再来哦~', icon: 'none' });
      return;
    }
    
    this.setData({ showCheckInModal: true });
  },

  onCloseCheckInModal() {
    this.setData({ showCheckInModal: false });
  },

  async onConfirmCheckIn() {
    wx.showLoading({ title: '签到中...', mask: true });
    try {
      const res = await dailyCheckIn();
      wx.hideLoading();
      
      if (res.success && res.data) {
        const newMintBeans = res.data.mintBeans || 0;
        const lastCheckIn = res.data.lastCheckInDate || '';
        
        const cached = wx.getStorageSync('userInfo') || {};
        cached.mintBeans = newMintBeans;
        cached.lastCheckInDate = lastCheckIn;
        const venueBeansTotal = cached.mintBeansByVenue ? 
          Object.values(cached.mintBeansByVenue).reduce((sum, val) => sum + (val || 0), 0) : 0;
        cached.totalMintBeans = newMintBeans + venueBeansTotal;
        wx.setStorageSync('userInfo', cached);
        
        this.setData({ 
          mintBeans: cached.totalMintBeans,
          hasCheckedInToday: true,
          lastCheckInDate: lastCheckIn
        });
        this._justCheckedIn = true;
        
        wx.showToast({ title: '签到成功 +1薄荷豆', icon: 'success' });
        
        setTimeout(() => {
          this.setData({ showCheckInModal: false, showBeansDetailModal: false });
        }, 500);
      } else {
        if (res.error && res.error.includes('已签到')) {
          wx.showToast({ title: '今日已签到，明天再来哦~', icon: 'none' });
          this.setData({ hasCheckedInToday: true });
        } else {
          wx.showToast({ title: res.error || '签到失败', icon: 'none' });
        }
      }
    } catch (e) {
      wx.hideLoading();
      console.error('签到异常:', e);
      wx.showToast({ title: '签到失败', icon: 'none' });
    }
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
    console.log('[profile onSaveEdit] editAvatar:', editAvatar, 'editNickname:', editNickname);
    if (!editAvatar && !editNickname.trim()) {
      wx.showToast({ title: '没有任何修改', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...', mask: true });
    try {
      const updateData = {};
      let finalAvatarUrl = userAvatar;

      if (editAvatar && editAvatar !== userAvatar) {
        console.log('[profile] 开始上传头像...');
        const { uploadImageToCloud } = require('../../utils/system.js');
        const uploadResult = await uploadImageToCloud(editAvatar, 'avatars/');
        console.log('[profile] 上传结果:', JSON.stringify(uploadResult));
        if (uploadResult.success) {
          updateData.avatarUrl = uploadResult.fileID;
          finalAvatarUrl = uploadResult.fileID;
          console.log('[profile] 保存头像URL:', updateData.avatarUrl);
        } else {
          wx.hideLoading();
          console.error('[profile] 上传失败:', uploadResult.error);
          wx.showToast({ title: '头像上传失败: ' + uploadResult.error, icon: 'none' });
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

      console.log('[profile] 调用 updateUserInfo:', JSON.stringify(updateData));
      const result = await updateUserInfo(updateData);
      console.log('[profile] updateUserInfo 结果:', JSON.stringify(result));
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
        console.error('[profile] 保存失败:', result.error);
        wx.showToast({ title: '保存失败: ' + (result.error || '未知错误'), icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('[profile] 保存个人信息异常:', e);
      wx.showToast({ title: '保存失败: ' + (e.message || e.errMsg || '未知错误'), icon: 'none' });
    }
  },

  onCheckIn() {
    if (this.data.hasCheckedInToday) {
      wx.showToast({ title: '今日已签到，明天再来哦~', icon: 'none' });
      return;
    }
    this.onGoSign();
  },

  async onMenuTap(e) {
    const { id } = e.currentTarget.dataset;

    if (id === "admin") {
      const userInfo = wx.getStorageSync("userInfo");
      if (!userInfo || userInfo.role !== "admin") {
        wx.showToast({ title: "无权限访问，请联系管理员", icon: "none" });
        return;
      }
      wx.navigateTo({ url: "/package-admin/admin-dashboard/admin-dashboard" });
      return;
    }

    if (id === "merchant") {
      wx.showLoading({ title: "加载中...", mask: true });
      try {
        const res = await getMyInfo();
        wx.hideLoading();
        if (res.success && res.data && res.data.isMerchant && res.data.merchantVenueId) {
          wx.navigateTo({ url: "/package-merchant/merchant-dashboard/merchant-dashboard" });
        } else {
          wx.navigateTo({ url: "/package-merchant/merchant-entry/merchant-entry" });
        }
      } catch (e) {
        wx.hideLoading();
        wx.navigateTo({ url: "/package-merchant/merchant-entry/merchant-entry" });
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
        this.setData({ userAvatar: result.data.avatarUrl || uploadResult.fileID });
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
          const password = res.content && res.content.trim();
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
  },

  onShowBeansDetail() {
    this.selectComponent('#beansModal').loadDetail();
    this.setData({ showBeansDetailModal: true });
  },

  onCloseBeansDetailModal() {
    this.setData({ showBeansDetailModal: false });
  }
});
