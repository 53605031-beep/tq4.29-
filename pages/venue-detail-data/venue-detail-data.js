const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    venueId: '',
    isLoading: true,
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
    this.setData({ isLoading: true });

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
            name: data.name ?? '未知球房',
            status: data.status ?? 'active',
            monthlyScore: data.monthlyScore ?? 9.8,
            matchTotal: data.matchTotal ?? 0,
            matchTotalGrowth: data.matchTotalGrowth ?? 0,
            completionRate: data.completionRate !== undefined ? Math.round(data.completionRate) : 0,
            matchFrequency: data.matchFrequency ?? 0,
            avgWaitTime: data.avgWaitTime ?? 0,
            responseRate: data.responseRate ?? 0,
            mintBeanRate: data.mintBeanRate ?? 0,
            avgReputation: data.avgReputation ?? 0,
            weeklyRetention: data.weeklyRetention ?? this.data.retentionData,
            adminName: data.adminName ?? '陈经理',
            photoUrl: data.photoUrl ?? ''
          },
          isLoading: false
        });
      } else {
        this.loadMockData();
      }
    } catch (err) {
      console.error('loadVenueData error:', err);
      this.loadMockData();
    }
  },

  loadMockData() {
    this.setData({
      venueData: {
        id: this.data.venueId,
        name: '星辰台球俱乐部',
        status: 'active',
        monthlyScore: 9.8,
        matchTotal: 0,
        matchTotalGrowth: 0,
        completionRate: 0,
        matchFrequency: 0,
        avgWaitTime: 0,
        responseRate: 0,
        mintBeanRate: 0,
        avgReputation: 0,
        weeklyRetention: this.data.retentionData,
        adminName: '陈经理',
        photoUrl: ''
      },
      isLoading: false
    });
  },

  onBack() {
    wx.navigateBack({ delta: 1 });
  }
});
