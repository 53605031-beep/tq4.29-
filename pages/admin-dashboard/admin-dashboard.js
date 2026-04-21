const { getNavLayout } = require("../../utils/system.js");
const { getMerchantApplications, approveVenue, getAdminMetrics, getUserLaunches } = require("../../apis/user.js");

Page({
  data: {
    statusBarHeight: 20,
    currentTab: 0,
    updateTag: "最后更新: --:--",
    merchantApps: [],
    venueApps: [],
    userLaunches: [],
    isLoading: true,
    isMetricsLoading: true,
    metrics: {
      totalUsers: 0,
      totalVenues: 0,
      pendingReviews: 0,
      pendingMerchantApps: 0,
      pendingVenueApps: 0,
      todayMatches: 0,
      todayPoints: 0,
      todayLaunches: 0,
      totalLaunches: 0
    }
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.loadMetrics();
    this.loadAll();
    this.loadUserLaunches();
  },

  async loadMetrics() {
    this.setData({ isMetricsLoading: true });
    try {
      const res = await getAdminMetrics();
      if (res.success && res.data) {
        this.setData({ metrics: res.data });
      }
    } catch (e) {
      console.error('loadMetrics error:', e);
    } finally {
      this.setData({ isMetricsLoading: false });
    }
  },

  async loadUserLaunches() {
    try {
      const res = await getUserLaunches();
      if (res.success && res.data) {
        this.setData({ userLaunches: res.data.users });
      }
    } catch (e) {
      console.error('loadUserLaunches error:', e);
    }
  },

  async loadAll() {
    this.setData({ isLoading: true });

    const [merchantRes, venueRes] = await Promise.all([
      getMerchantApplications({ type: 'merchant', status: 'pending' }),
      getMerchantApplications({ type: 'venue', status: 'pending' })
    ]);

    const formatDate = (dt) => {
      if (!dt) return { date: '--', time: '--' };
      const d = new Date(dt);
      return {
        date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      };
    };

    const merchantApps = (merchantRes.success && merchantRes.data?.list || []).map((app, i) => {
      const t = formatDate(app.createdAt);
      return {
        key: app.id,
        name: app.hallName || app.name || '未知商家',
        address: app.address || '',
        contactName: app.contactName || '',
        phone: app.phone || '',
        photoUrls: app.photoUrls || [],
        licenseUrl: app.licenseUrl || '',
        status: app.status,
        date: t.date,
        time: t.time,
        region: this.extractRegion(app.address)
      };
    });

    const venueApps = (venueRes.success && venueRes.data?.list || []).map((app, i) => {
      const t = formatDate(app.createdAt);
      return {
        key: app.id,
        name: app.name || app.hallName || '未知球房',
        address: app.address || '',
        phone: app.phone || '',
        status: app.status,
        date: t.date,
        time: t.time,
        region: this.extractRegion(app.address)
      };
    });

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    this.setData({
      merchantApps,
      venueApps,
      updateTag: `最后更新: ${timeStr}`,
      isLoading: false
    });
  },

  extractRegion(address) {
    if (!address) return '未知';
    const regions = ['朝阳区', '海淀区', '东城区', '西城区', '丰台区', '石景山区', '通州区', '大兴区'];
    for (const r of regions) {
      if (address.includes(r)) return r;
    }
    return '其他';
  },

  onSwitchTab(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ currentTab: index });
  },

  async onApprove(e) {
    const { key } = e.currentTarget.dataset;
    const tab = this.data.currentTab;
    const list = tab === 0 ? this.data.merchantApps : this.data.venueApps;
    const app = list.find(a => a.key === key);
    if (!app) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要通过"${app.name}"的申请吗？`,
      success: resolve
    }));
    if (!res.confirm) return;

    wx.showLoading({ title: '处理中...', mask: true });
    const type = tab === 0 ? 'merchant' : 'venue';
    const result = await approveVenue(key, true, type);
    wx.hideLoading();

    if (result.success) {
      wx.showToast({ title: '已通过', icon: 'success' });
      this.loadMetrics();
      this.loadAll();
    } else {
      wx.showToast({ title: result.error || '操作失败', icon: 'none' });
    }
  },

  async onReject(e) {
    const { key } = e.currentTarget.dataset;
    const tab = this.data.currentTab;
    const list = tab === 0 ? this.data.merchantApps : this.data.venueApps;
    const app = list.find(a => a.key === key);
    if (!app) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '拒绝申请',
      content: `确定要拒绝"${app.name}"的入驻申请吗？\n\n如有拒绝原因，请填写：`,
      confirmText: '确定拒绝',
      confirmColor: '#e54d42',
      editable: true,
      placeholderText: '请输入拒绝原因（选填）',
      success: resolve
    }));
    if (res.confirm) {
      const reason = res.content?.trim() || '';
      wx.showLoading({ title: '处理中...', mask: true });
      const type = tab === 0 ? 'merchant' : 'venue';
      const result = await approveVenue(key, false, type, reason);
      wx.hideLoading();

      if (result.success) {
        wx.showToast({ title: '已拒绝', icon: 'success' });
        this.loadMetrics();
        this.loadAll();
      } else {
        wx.showToast({ title: result.error || '操作失败', icon: 'none' });
      }
    }
  },

  onMenuTap() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  },

  onViewDetail(e) {
    const { key } = e.currentTarget.dataset;
    const tab = this.data.currentTab;
    const type = tab === 0 ? 'merchant' : 'venue';
    wx.navigateTo({
      url: `/pages/application-detail/application-detail?id=${key}&type=${type}`
    });
  },

  onSearchTap() {
    wx.showToast({ title: "搜索功能开发中", icon: "none" });
  },

  onFilterTap() {
    wx.showToast({ title: "筛选功能开发中", icon: "none" });
  },

  onNoticeMore() {
    wx.showToast({ title: "阅读完整条例", icon: "none" });
  },

  onToolExport() {
    wx.showToast({ title: "导出功能开发中", icon: "none" });
  },

  onToolNotify() {
    wx.showToast({ title: "通知功能开发中", icon: "none" });
  }
});
