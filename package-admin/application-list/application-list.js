const { getNavLayout } = require("../../utils/system.js");
const { getMerchantApplications, approveVenue } = require("../../apis/user.js");

Page({
  data: {
    statusBarHeight: 20,
    currentTab: 0,
    updateTag: "",
    merchantApps: [],
    venueApps: [],
    isLoading: true,
    expandedId: null,
    tabTypes: ['merchant', 'venue'],
    tabLabels: ['商家入驻', '添加球房'],
    actionType: 'merchant'
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    const tab = parseInt(options.tab || '0');
    this.setData({ currentTab: tab, actionType: this.data.tabTypes[tab] });
    this.loadAll();
  },

  onShow() {
    this.loadAll();
  },

  onPullDownRefresh() {
    this.loadAll().finally(() => wx.stopPullDownRefresh());
  },

  async loadAll() {
    this.setData({ isLoading: true });

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    this.setData({ updateTag: timeStr });

    const [merchantRes, venueRes] = await Promise.all([
      getMerchantApplications({ type: 'merchant' }),
      getMerchantApplications({ type: 'venue' })
    ]);

    const formatDate = (dt) => {
      if (!dt) return { date: '--', time: '--' };
      const d = new Date(dt);
      return {
        date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      };
    };

    const merchantApps = ((merchantRes.success && merchantRes.data && merchantRes.data.list) || []).map(app => {
      const t = formatDate(app.createdAt);
      return {
        key: app.id,
        type: 'merchant',
        name: app.hallName || app.name || '未填写',
        address: app.address || '未填写',
        contactName: app.contactName || '未填写',
        phone: app.phone || '未填写',
        photoUrls: app.photoUrls || [],
        licenseUrl: app.licenseUrl || '',
        status: app.status,
        date: t.date,
        time: t.time,
        region: this.extractRegion(app.address)
      };
    });

    const venueApps = ((venueRes.success && venueRes.data && venueRes.data.list) || []).map(app => {
      const t = formatDate(app.createdAt);
      return {
        key: app.id,
        type: 'venue',
        name: app.name || '未填写',
        address: app.address || '未填写',
        phone: app.phone || '未填写',
        status: app.status,
        date: t.date,
        time: t.time,
        region: this.extractRegion(app.address)
      };
    });

    this.setData({ merchantApps, venueApps, isLoading: false });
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
    this.setData({
      currentTab: index,
      actionType: this.data.tabTypes[index],
      expandedId: null
    });
  },

  onToggleExpand(e) {
    const { key } = e.currentTarget.dataset;
    if (this.data.expandedId === key) {
      this.setData({ expandedId: null });
    } else {
      this.setData({ expandedId: key });
    }
  },

  onViewDetail(e) {
    const { key, type } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/package-admin/application-detail/application-detail?id=${key}&type=${type}`
    });
  },

  async onApprove(e) {
    const { key } = e.currentTarget.dataset;
    const list = this.data.currentTab === 0 ? this.data.merchantApps : this.data.venueApps;
    const app = list.find(a => a.key === key);
    if (!app) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要通过"${app.name}"的申请吗？`,
      success: resolve
    }));
    if (!res.confirm) return;

    wx.showLoading({ title: '处理中...', mask: true });
    const result = await approveVenue(key, true, this.data.actionType);
    wx.hideLoading();

    if (result.success) {
      wx.showToast({ title: '已通过', icon: 'success' });
      this.setData({ expandedId: null });
      this.loadAll();
    } else {
      wx.showToast({ title: result.error || '操作失败', icon: 'none' });
    }
  },

  async onReject(e) {
    const { key } = e.currentTarget.dataset;
    const list = this.data.currentTab === 0 ? this.data.merchantApps : this.data.venueApps;
    const app = list.find(a => a.key === key);
    if (!app) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要拒绝"${app.name}"的申请吗？`,
      success: resolve
    }));
    if (!res.confirm) return;

    wx.showLoading({ title: '处理中...', mask: true });
    const result = await approveVenue(key, false, this.data.actionType);
    wx.hideLoading();

    if (result.success) {
      wx.showToast({ title: '已拒绝', icon: 'success' });
      this.setData({ expandedId: null });
      this.loadAll();
    } else {
      wx.showToast({ title: result.error || '操作失败', icon: 'none' });
    }
  },

  onCall(e) {
    const { phone } = e.currentTarget.dataset;
    if (!phone || phone === '未填写') {
      wx.showToast({ title: '暂无联系方式', icon: 'none' });
      return;
    }
    wx.makePhoneCall({ phoneNumber: String(phone) });
  },

  onMenuTap() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  },

  onRefresh() {
    this.setData({ expandedId: null });
    this.loadAll();
  }
});
