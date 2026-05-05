const { login, recordAppLaunch } = require('./apis/user.js');

const { parseVenueIdFromLaunchOptions, persistCurrentVenue } = require('./utils/persistCurrentVenue.js');

/**
 * 从启动 / 扫码唤起参数解析 venueId 并写入 globalData + Storage。
 * 冷启动在 onLaunch，从后台再次被「小程序码」唤起时微信多在 onShow 带上 scene，故两处都要处理（§四.1 最近一次有效扫码覆盖）。
 * @returns {string} 解析到的 venueId，无则返回 ''
 */
function applyScanOrLaunchVenue(app, options) {
  if (!options) return '';
  const launchVid = parseVenueIdFromLaunchOptions(options);
  if (!launchVid) return '';
  const prevId = (app.globalData.currentVenueId || '').trim();
  app.globalData.currentVenueId = launchVid;
  try {
    wx.setStorageSync('currentVenueId', launchVid);
    if (prevId && prevId !== launchVid) {
      app.globalData.currentVenueName = '';
      wx.setStorageSync('currentVenueName', '');
    }
  } catch (e2) {
    console.warn('applyScanOrLaunchVenue storage', e2);
  }
  return launchVid;
}

App({
  onLaunch(options) {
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

    const launchVid = applyScanOrLaunchVenue(this, options);

    this.recordLaunch();
    this.autoLogin().finally(() => {
      if (launchVid) {
        persistCurrentVenue(launchVid, this.globalData.currentVenueName || '').catch(() => {});
      }
      this.hydrateVenueNameFromUserIfNeeded();
    });
  },

  /**
   * 小程序已在运行或从后台被再次唤起时，若本次入口带 scene / query.venueId，须再次覆盖当前店（否则会停留在上次手动换店）。
   */
  onShow(options) {
    const launchVid = applyScanOrLaunchVenue(this, options);
    if (!launchVid) return;
    // 不在此重复 autoLogin：冷启动时 onLaunch 已会登录并 persist；此处仅处理「已在运行/从后台被新码唤起」
    const id = (this.globalData.currentVenueId || '').trim() || launchVid;
    persistCurrentVenue(id, this.globalData.currentVenueName || '').catch(() => {});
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

  /**
   * 本地已有 currentVenueId 但店名为空时，从云 users 上次选店字段补全（避免杀进程重进显示「未命名」）。
   */
  async hydrateVenueNameFromUserIfNeeded() {
    let id = (this.globalData.currentVenueId || '').trim();
    let name = (this.globalData.currentVenueName || '').trim();
    try {
      if (!id) id = (wx.getStorageSync('currentVenueId') || '').trim();
      if (!name) name = (wx.getStorageSync('currentVenueName') || '').trim();
    } catch (e) {
      console.warn('hydrateVenueNameFromUserIfNeeded read storage', e);
    }
    if (!id || name) return;
    try {
      const { getMyInfo } = require('./apis/user.js');
      const r = await getMyInfo();
      if (!r.success || !r.data) return;
      const cid = String(r.data.lastSelectedVenueId || '').trim();
      const cname = String(r.data.lastSelectedVenueName || '').trim();
      if (cid === id && cname) {
        this.globalData.currentVenueName = cname;
        try {
          wx.setStorageSync('currentVenueName', cname);
        } catch (e2) {
          console.warn('hydrateVenueNameFromUserIfNeeded write', e2);
        }
      }
    } catch (e) {
      console.warn('hydrateVenueNameFromUserIfNeeded', e);
    }
  },

  globalData: {}
});
