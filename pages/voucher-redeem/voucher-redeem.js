const redeemApi = require('../../apis/redeem.js');

Page({
  data: {
    loading: true,
    errorMsg: '',
    shortCode: '',
    qrImageSrc: '',
    expiresAtText: '',
    labelSnapshot: '',
    qrPayload: ''
  },

  onLoad(options) {
    const voucherId = options.voucherId ? String(options.voucherId).trim() : '';
    let venueId = options.venueId ? String(options.venueId).trim() : '';
    if (!venueId) {
      try {
        const app = getApp();
        venueId = (app.globalData && app.globalData.currentVenueId) || '';
        if (!venueId) venueId = wx.getStorageSync('currentVenueId') || '';
      } catch (e) {
        console.warn('voucher-redeem venue', e);
      }
    }
    venueId = venueId ? String(venueId).trim() : '';
    if (!voucherId) {
      this.setData({
        loading: false,
        errorMsg: '缺少券信息，请返回宝库重试'
      });
      return;
    }
    this.loadToken(voucherId, venueId);
  },

  async loadToken(voucherId, venueId) {
    this.setData({ loading: true, errorMsg: '' });
    wx.showLoading({ title: '生成凭证…' });
    try {
      const res = await redeemApi.issueRedeemToken(voucherId, venueId);
      if (!res.success) {
        throw new Error(res.error || '签发失败');
      }
      const d = res.data || {};
      let qrImageSrc = '';
      if (d.qrImageBase64 && typeof d.qrImageBase64 === 'string') {
        qrImageSrc = d.qrImageBase64.startsWith('data:')
          ? d.qrImageBase64
          : `data:image/png;base64,${d.qrImageBase64}`;
      }
      const exp = d.expiresAt ? new Date(d.expiresAt) : null;
      const expiresAtText = exp
        ? `${exp.getHours().toString().padStart(2, '0')}:${exp.getMinutes().toString().padStart(2, '0')} 前有效`
        : '';
      this.setData({
        loading: false,
        shortCode: d.shortCode || '',
        qrImageSrc,
        expiresAtText,
        labelSnapshot: d.labelSnapshot || '',
        qrPayload: d.qrPayload || ''
      });
    } catch (e) {
      console.error('[voucher-redeem]', e);
      this.setData({
        loading: false,
        errorMsg: e.message || '加载失败'
      });
      wx.showToast({ title: e.message || '加载失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  onCopyShortCode() {
    const c = this.data.shortCode;
    if (!c) return;
    wx.setClipboardData({
      data: c,
      success: () => {
        wx.showToast({ title: '短码已复制', icon: 'success' });
      }
    });
  },

  onCopyPayload() {
    const p = this.data.qrPayload;
    if (!p) return;
    wx.setClipboardData({
      data: p,
      success: () => {
        wx.showToast({ title: '核销串已复制', icon: 'success' });
      }
    });
  },

  onDone() {
    wx.navigateBack();
  }
});
