/**
 * 当前门店「真源」：与 §四.1 方案 B 一致——显式选店与带 venueId 的入口均写齐三处 + 云 users.lastSelectedVenueId
 * @param {string} venueId
 * @param {string} [venueName]
 * @returns {Promise<{ success: boolean, error?: string }>}
 */
function persistCurrentVenue(venueId, venueName) {
  const id = venueId != null ? String(venueId).trim() : '';
  if (!id) {
    return Promise.resolve({ success: false, error: 'EMPTY_VENUE' });
  }
  const name = venueName != null ? String(venueName) : '';
  try {
    const app = getApp();
    if (app && app.globalData) {
      app.globalData.currentVenueId = id;
      app.globalData.currentVenueName = name;
    }
    wx.setStorageSync('currentVenueId', id);
    wx.setStorageSync('currentVenueName', name);
  } catch (e) {
    console.warn('[persistCurrentVenue] storage', e);
  }
  return wx.cloud
    .callFunction({
      name: 'userInfo',
      data: {
        action: 'setLastSelectedVenue',
        venueId: id,
        venueName: name
      }
    })
    .then((res) => {
      const r = (res && res.result) || {};
      if (r.success === false) {
        console.warn('[persistCurrentVenue] cloud', r.error);
        return { success: false, error: r.error || 'CLOUD_FAIL' };
      }
      return { success: true };
    })
    .catch((e) => {
      console.warn('[persistCurrentVenue] callFunction', e);
      return { success: true, cloudSkipped: true };
    });
}

/**
 * 从 App.onLaunch 的 options 解析 venueId（query.venueId、query.scene、options.scene）
 * scene：① 24 位 hex（常见 Mongo venues._id）；② URL 编码的 JSON `{"venueId":"..."}`；
 * ③ 与微信 getUnlimited 一致的 1～32 位可见字符整段即 venueId（自定义 venues._id / 进店码 scene）
 */
function parseVenueIdFromLaunchOptions(options) {
  if (!options) return '';
  const q = options.query || {};
  if (q.venueId) {
    const v = String(q.venueId).trim();
    if (v) return v;
  }
  const isWxSceneAsVenueId = (s) =>
    s.length >= 1 &&
    s.length <= 32 &&
    /^[a-zA-Z0-9!#$&'()*+,/:;=?@\-._~]+$/.test(s);
  /** 微信原生「场景值」常见为 4 位数字（如 1001、1047），勿误当作自定义 scene 里的 venueId */
  const isLikelyWechatSystemSceneNumber = (s) => {
    if (!/^\d{4}$/.test(s)) return false;
    const n = parseInt(s, 10);
    return n >= 1000 && n <= 12000;
  };
  const tryParseSceneString = (raw) => {
    if (raw === undefined || raw === null) return '';
    const s = String(raw).trim();
    if (!s) return '';
    if (/^[a-f0-9]{24}$/i.test(s)) return s;
    try {
      const dec = decodeURIComponent(s);
      const o = JSON.parse(dec);
      if (o && o.venueId) return String(o.venueId).trim();
    } catch (_) {
      /* ignore */
    }
    if (isLikelyWechatSystemSceneNumber(s)) return '';
    if (isWxSceneAsVenueId(s)) return s;
    return '';
  };
  const fromQueryScene = tryParseSceneString(q.scene);
  if (fromQueryScene) return fromQueryScene;
  return tryParseSceneString(options.scene);
}

module.exports = {
  persistCurrentVenue,
  parseVenueIdFromLaunchOptions
};
