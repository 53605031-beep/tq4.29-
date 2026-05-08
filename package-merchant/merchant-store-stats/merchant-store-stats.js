const merchantApi = require('../../apis/merchant.js');

function formatCloudTime(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'string') {
    const t = v.slice(0, 16).replace('T', ' ');
    return t || v;
  }
  const sec = v.seconds != null ? v.seconds : v._seconds;
  if (typeof sec === 'number') {
    const d = new Date(sec * 1000);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    const hh = `${d.getHours()}`.padStart(2, '0');
    const mm = `${d.getMinutes()}`.padStart(2, '0');
    return `${y}-${m}-${day} ${hh}:${mm}`;
  }
  return '';
}

Page({
  data: {
    hallName: '',
    loading: true,
    stats: null
  },

  onShow() {
    this.bootstrap();
  },

  async bootstrap() {
    const v = await merchantApi.getMyVenue();
    if (!v.success || !v.data) {
      wx.showToast({ title: v.error || '非商家或未绑定球房', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }
    this.setData({ hallName: v.data.name || '本店' });
    await this.loadStats();
  },

  async loadStats() {
    this.setData({ loading: true });
    try {
      const r = await merchantApi.getMerchantStoreStats();
      if (!r.success) {
        throw new Error(r.error || '加载失败');
      }
      const raw = r.data || null;
      const stats = raw
        ? {
            ...raw,
            poolFirstCreatedText: formatCloudTime(raw.poolFirstCreatedAt)
          }
        : null;
      this.setData({ stats });
    } catch (e) {
      console.error('[merchant-store-stats]', e);
      wx.showToast({ title: e.message || '加载失败', icon: 'none' });
      this.setData({ stats: null });
    } finally {
      this.setData({ loading: false });
    }
  },

  onPullDownRefresh() {
    this.loadStats().finally(() => wx.stopPullDownRefresh());
  }
});
