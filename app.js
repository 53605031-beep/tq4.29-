const { login, recordAppLaunch } = require('./apis/user.js');

App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloud1-8g68z6qh2f1ad65e',
        traceUser: true,
        timeout: 10000 // 增加到 10 秒
      });
    }

    try {
      const vid = wx.getStorageSync('currentVenueId');
      const vname = wx.getStorageSync('currentVenueName');
      this.globalData.currentVenueId = vid ? String(vid).trim() : '';
      this.globalData.currentVenueName = vname ? String(vname) : '';
    } catch (e) {
      console.warn('恢复 currentVenue 失败', e);
      this.globalData.currentVenueId = '';
      this.globalData.currentVenueName = '';
    }

    this.autoLogin();
    this.recordLaunch();
  },

  /**
   * 全局登录状态检查
   * @returns {boolean} 已登录返回 true，未登录返回 false
   */
  checkLogin() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo && userInfo.userId) {
      return true;
    }
    return false;
  },

  /**
   * 获取登录失败状态
   * @returns {Object|null} 登录失败信息，未失败返回 null
   */
  getLoginFailState() {
    return wx.getStorageSync('loginFailState') || null;
  },

  /**
   * 自动登录（带重试机制）
   */
  async autoLogin() {
    const maxRetries = 3;
    let retryCount = 0;
    let lastError = null;

    while (retryCount < maxRetries) {
      try {
        // 前端不再传递随机昵称，由云函数统一生成
        const result = await login({ nickName: '', avatarUrl: '', gender: 0 });

        if (result.success) {
          console.log('登录成功:', JSON.stringify(result.data));
          // 登录成功，清除失败状态
          wx.removeStorageSync('loginFailState');
          return;
        }

        lastError = result.error || '登录失败';
        console.error(`登录失败（第 ${retryCount + 1} 次）:`, lastError);
        retryCount++;

        if (retryCount < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
        }
      } catch (e) {
        lastError = e.message || '登录异常';
        console.error(`登录异常（第 ${retryCount + 1} 次）:`, e);
        retryCount++;

        if (retryCount < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
        }
      }
    }

    // 登录失败，记录状态并提示用户
    wx.setStorageSync('loginFailState', {
      failed: true,
      error: lastError,
      timestamp: Date.now(),
      retryCount: maxRetries
    });

    wx.showToast({
      title: '登录失败，请重启小程序',
      icon: 'none',
      duration: 3000
    });

    console.error('登录失败，已重试', maxRetries, '次:', lastError);
  },

  recordLaunch() {
    recordAppLaunch().catch(e => {
      console.error('记录启动失败:', e);
    });
  },

  globalData: {}
});
