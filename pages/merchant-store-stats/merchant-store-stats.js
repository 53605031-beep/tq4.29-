const merchantApi = require('../../apis/merchant.js');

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
      this.setData({ stats: r.data || null });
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
