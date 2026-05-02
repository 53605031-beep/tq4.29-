const { getNavLayout } = require("../../utils/system.js");
const { getMerchantApplications, approveVenue, getAdminMetrics, getUserLaunches } = require("../../apis/user.js");
const { getAllVenues, updateVenueStatus } = require("../../apis/admin.js");

Page({
  data: {
    statusBarHeight: 20,
    currentTab: 0,
    currentSubTab: 0,
    updateTag: "最后更新: --:--",
    merchantApps: [],
    venueApps: [],
    userLaunches: [],
    isLoading: true,
    isMetricsLoading: true,

    pendingProducts: [],
    isLoadingProducts: false,

    privileges: [],
    isLoadingVirtual: false,

    allVenues: [],
    filteredVenues: [],
    isVenuesLoading: false,
    venueStatusFilter: '',

    metrics: {
      totalUsers: 0,
      totalVenues: 0,
      pendingReviews: 0,
      pendingMerchantApps: 0,
      pendingVenueApps: 0,
      pendingProducts: 0,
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
    this.loadPendingProducts();
    this.loadVirtualProducts();
  },

  onShow() {
    this.loadMetrics();
    this.loadAll();
    this.loadPendingProducts();
    this.loadVirtualProducts();
    this.loadAllVenues();
  },

  async loadAllVenues() {
    this.setData({ isVenuesLoading: true });
    try {
      const res = await getAllVenues();
      if (res.success && res.data) {
        const venues = (res.data.list || []).map(v => {
          const statusMap = { active: '营业中', inactive: '已下架', closed: '已关闭' };
          const sourceMap = { merchant: '商户入驻', venue_add: '用户添加' };
          return {
            id: v.id,
            name: v.name,
            address: v.address,
            phone: v.phone,
            status: v.status,
            statusText: statusMap[v.status] || '未知',
            source: v.source,
            sourceText: sourceMap[v.source] || '未知',
            approved: v.approved,
            sportType: v.sportType,
            openTime: v.openTime,
            closeTime: v.closeTime,
            createdAt: v.createdAt
          };
        });
        this.setData({
          allVenues: venues,
          filteredVenues: venues,
          isVenuesLoading: false
        });
      } else {
        this.setData({ allVenues: [], filteredVenues: [], isVenuesLoading: false });
      }
    } catch (e) {
      console.error('loadAllVenues error:', e);
      this.setData({ allVenues: [], filteredVenues: [], isVenuesLoading: false });
    }
  },

  onVenueFilter(e) {
    const { status } = e.currentTarget.dataset;
    const { allVenues } = this.data;
    if (!status || status === '') {
      this.setData({ venueStatusFilter: '', filteredVenues: allVenues });
    } else {
      const filtered = allVenues.filter(v => v.status === status);
      this.setData({ venueStatusFilter: status, filteredVenues: filtered });
    }
  },

  async onSwitchVenueStatus(e) {
    const { id } = e.currentTarget.dataset;
    const venue = this.data.allVenues.find(v => v.id === id);
    if (!venue) return;

    const statusOptions = [
      { label: '营业中', value: 'active' },
      { label: '已下架', value: 'inactive' },
      { label: '已关闭', value: 'closed' }
    ];

    wx.showActionSheet({
      itemList: statusOptions.map(o => o.label),
      success: async (res) => {
        const newStatus = statusOptions[res.tapIndex].value;
        const statusMap = { active: '营业中', inactive: '已下架', closed: '已关闭' };

        wx.showModal({
          title: '确认切换状态',
          content: `确定要将「${venue.name}」的状态切换为「${statusMap[newStatus]}」吗？`,
          confirmText: '确认',
          confirmColor: '#07c160',
          success: async (modalRes) => {
            if (modalRes.confirm) {
              wx.showLoading({ title: '处理中...', mask: true });
              const result = await updateVenueStatus(id, newStatus);
              wx.hideLoading();

              if (result.success) {
                wx.showToast({ title: '状态已更新', icon: 'success' });
                this.loadAllVenues();
              } else {
                wx.showToast({ title: result.error || '操作失败', icon: 'none' });
              }
            }
          }
        });
      }
    });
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

  async loadPendingProducts() {
    this.setData({ isLoadingProducts: true });
    try {
      const res = await wx.cloud.callFunction({
        name: "adminReviewProduct",
        data: { action: "getPendingList" }
      });
      wx.hideLoading();
      if (res.result && res.result.success) {
        const products = (res.result.data || []).map(p => {
          const d = p.createdAt ? new Date(p.createdAt) : new Date();
          return {
            productId: p.productId,
            name: p.name,
            category: p.category,
            venueName: p.venueName || '未知球房',
            mintBeanPrice: p.mintBeanPrice || p.price || 0,
            stock: p.stock || 0,
            photoUrls: p.photoUrls || [],
            date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
            time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
          };
        });
        this.setData({
          pendingProducts: products,
          isLoadingProducts: false
        });
      } else {
        this.setData({ pendingProducts: [], isLoadingProducts: false });
      }
    } catch (e) {
      console.error('loadPendingProducts error:', e);
      this.setData({ pendingProducts: [], isLoadingProducts: false });
    }
  },

  async loadVirtualProducts() {
    this.setData({ isLoadingVirtual: true });
    try {
      const res = await wx.cloud.callFunction({
        name: "managePrivilege",
        data: { action: "list" }
      });
      if (res.result && res.result.success) {
        this.setData({
          privileges: res.result.data || [],
          isLoadingVirtual: false
        });
      } else {
        this.setData({ privileges: [], isLoadingVirtual: false });
      }
    } catch (e) {
      console.error('loadVirtualProducts error:', e);
      this.setData({ privileges: [], isLoadingVirtual: false });
    }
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
    this.setData({ currentTab: Number(index) });
  },

  onSwitchSubTab(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ currentSubTab: Number(index) });
  },

  async onApprove(e) {
    const { key, type } = e.currentTarget.dataset;
    const list = type === 'merchant' ? this.data.merchantApps : this.data.venueApps;
    const app = list.find(a => a.key === key);
    if (!app) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要通过"${app.name}"的申请吗？`,
      success: resolve
    }));
    if (!res.confirm) return;

    wx.showLoading({ title: '处理中...', mask: true });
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
    const { key, type } = e.currentTarget.dataset;
    const list = type === 'merchant' ? this.data.merchantApps : this.data.venueApps;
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

  async onApproveProduct(e) {
    const { id } = e.currentTarget.dataset;
    const product = this.data.pendingProducts.find(p => p.productId === id);
    if (!product) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要通过"${product.name}"的上架申请吗？`,
      confirmText: '通过',
      confirmColor: '#07c160',
      success: resolve
    }));
    if (!res.confirm) return;

    wx.showLoading({ title: '处理中...', mask: true });
    try {
      const cloudRes = await wx.cloud.callFunction({
        name: "adminReviewProduct",
        data: {
          action: "approve",
          productId: id
        }
      });
      wx.hideLoading();
      if (cloudRes.result && cloudRes.result.success) {
        wx.showToast({ title: '审核通过', icon: 'success' });
        this.loadPendingProducts();
      } else {
        wx.showToast({ title: cloudRes.result?.error || '操作失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('onApproveProduct error:', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
    }
  },

  async onRejectProduct(e) {
    const { id } = e.currentTarget.dataset;
    const product = this.data.pendingProducts.find(p => p.productId === id);
    if (!product) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '驳回商品',
      content: `确定要驳回"${product.name}"的上架申请吗？\n\n如有驳回原因，请填写：`,
      confirmText: '确定驳回',
      confirmColor: '#e54d42',
      editable: true,
      placeholderText: '请输入驳回原因（选填）',
      success: resolve
    }));
    if (res.confirm) {
      const reason = res.content?.trim() || '';
      wx.showLoading({ title: '处理中...', mask: true });
      try {
        const cloudRes = await wx.cloud.callFunction({
          name: "adminReviewProduct",
          data: {
            action: "reject",
            productId: id,
            reason: reason
          }
        });
        wx.hideLoading();
        if (cloudRes.result && cloudRes.result.success) {
          wx.showToast({ title: '已驳回', icon: 'success' });
          this.loadPendingProducts();
        } else {
          wx.showToast({ title: cloudRes.result?.error || '操作失败', icon: 'none' });
        }
      } catch (err) {
        wx.hideLoading();
        console.error('onRejectProduct error:', err);
        wx.showToast({ title: '网络异常，请重试', icon: 'none' });
      }
    }
  },

  onViewProductDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.showToast({ title: "商品详情功能开发中", icon: "none" });
  },

  onProductSearchTap() {
    wx.showToast({ title: "搜索功能开发中", icon: "none" });
  },

  onProductFilterTap() {
    wx.showToast({ title: "筛选功能开发中", icon: "none" });
  },

  onAddVirtualProduct() {
    wx.navigateTo({
      url: "/pages/privilege-add/privilege-add"
    });
  },

  onMenuTap() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  },

  onViewDetail(e) {
    const { key } = e.currentTarget.dataset;
    const tab = this.data.currentSubTab;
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
