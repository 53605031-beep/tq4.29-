const { getNavLayout } = require("../../utils/system.js");

function nz(a, b) {
  return a !== undefined && a !== null ? a : b;
}

Page({
  data: {
    statusBarHeight: 20,
    venueId: '',
    isLoading: true,
    loadError: '',
    venueData: {},
    retentionData: [
      { label: '第1周', value: 45, isCurrent: false },
      { label: '第2周', value: 52, isCurrent: false },
      { label: '第3周', value: 48, isCurrent: false },
      { label: '第4周', value: 55, isCurrent: true }
    ]
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    if (options.venueId) {
      this.setData({ venueId: options.venueId });
      this.loadVenueData(options.venueId);
    } else {
      wx.showToast({ title: '参数错误', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  async loadVenueData(venueId) {
    this.setData({ isLoading: true, loadError: '' });

    try {
      const res = await wx.cloud.callFunction({
        name: "manageVenue",
        data: { action: "getVenueDetailData", venueId }
      });

      if (res.result && res.result.success && res.result.data) {
        const data = res.result.data;
        this.setData({
          venueData: {
            id: data.id,
            name: nz(data.name, '未知球房'),
            status: nz(data.status, 'active'),
            monthlyScore: nz(data.monthlyScore, 9.8),
            matchTotal: nz(data.matchTotal, 0),
            matchTotalGrowth: nz(data.matchTotalGrowth, 0),
            completionRate: data.completionRate !== undefined ? Math.round(data.completionRate) : 0,
            matchFrequency: nz(data.matchFrequency, 0),
            avgWaitTime: nz(data.avgWaitTime, 0),
            responseRate: nz(data.responseRate, 0),
            mintBeanRate: nz(data.mintBeanRate, 0),
            avgReputation: nz(data.avgReputation, 0),
            weeklyRetention: nz(data.weeklyRetention, this.data.retentionData),
            adminName: nz(data.adminName, '陈经理'),
            photoUrl: nz(data.photoUrl, '')
          },
          isLoading: false,
          loadError: ''
        });
      } else {
        const msg =
          (res.result && res.result.error) ||
          '数据加载失败，请稍后重试';
        console.error('loadVenueData 云函数未成功:', res.result);
        this.setData({
          isLoading: false,
          loadError: msg,
          venueData: {}
        });
      }
    } catch (err) {
      console.error('loadVenueData error:', err);
      const msg =
        err.message ||
        err.errMsg ||
        '网络异常，请检查网络后重试';
      this.setData({
        isLoading: false,
        loadError: msg,
        venueData: {}
      });
    }
  },

  onRetryLoad() {
    const vid = this.data.venueId;
    if (!vid) {
      wx.showToast({ title: '参数错误', icon: 'none' });
      return;
    }
    this.loadVenueData(vid);
  },

  onBack() {
    wx.navigateBack({ delta: 1 });
  }
});
