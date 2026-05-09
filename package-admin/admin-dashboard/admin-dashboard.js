const { getNavLayout } = require("../../utils/system.js");
const { approveVenue, getAdminMetrics } = require("../../apis/user.js");

Page({
  data: {
    statusBarHeight: 20,
    currentTopTab: 'merchant',
    currentApplicationTab: 'all',
    currentFilter: 'all',
    searchKeyword: '',
    isSearchFocus: false,
    isLoading: false,
    isProcessing: false,

    allItems: [],
    applications: [],
    venues: [],
    filteredItems: [],
    filteredApplications: [],
    filteredVenues: [],

    statsData: {
      avgProcessTime: 4.2,
      processTimeTrend: 15.2,
      activePercent: 72,
      pendingPercent: 18,
      offlinePercent: 10
    },

    chartData: [60, 45, 55, 40, 80, 35, 50]
  },

  onLoad() {
    this._hasLoaded = false;
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this._checkAdminPermission();
  },

  onShow() {
    if (!this._hasLoaded) return;
    this.loadMerchants();
    this.loadStats();
  },

  _checkAdminPermission() {
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || userInfo.role !== 'admin') {
      wx.showToast({ title: '无权访问', icon: 'none' });
      setTimeout(() => wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/home/home' }) }), 1500);
      return;
    }
    this._hasLoaded = true;
    this.loadMerchants();
    this.loadStats();
  },

  onBack() {
    wx.navigateBack({ delta: 1 });
  },

  async loadMerchants() {
    this.setData({ isLoading: true });

    try {
      const res = await wx.cloud.callFunction({
        name: "manageVenue",
        data: { action: "getAllVenues" }
      });

      let items = [];
      
      if (res.errMsg && res.errMsg.includes('ok') && res.result && res.result.success && res.result.data && res.result.data.list) {
        items = res.result.data.list.map(m => {
          const statusMap = {
            'pending': 'pending',
            'approved': 'active',
            'rejected': 'offline',
            'closed': 'offline',
            'active': 'active',
            'inactive': 'offline'
          };

          const status = statusMap[m.status] || 'pending';

          return {
            id: m.id,
            type: m.type || 'venue',
            name: m.name || '未知球房',
            address: m.address || '暂无地址',
            contactName: m.contactName || '',
            phone: m.phone || '',
            source: m.source || 'venue-add',
            status: status,
            photoUrls: m.photoUrls || [],
            licenseUrl: m.licenseUrl || '',
            sportType: m.sportType || '台球',
            matchCount: m.matchCount || 0,
            completionRate: m.completionRate ? Math.round(m.completionRate) : 0,
            joinDate: m.createdAt ? this.formatDate(m.createdAt) : '--',
            offlineReason: m.offlineReason || m.status === 'inactive' ? '暂时下线' : '',
            createdAt: m.createdAt,
            updatedAt: m.updatedAt
          };
        });
      }

      // 如果云函数没返回数据或者数据太少，使用mock数据
      if (items.length === 0) {
        this.loadFromLocal();
      } else {
        const applications = items.filter(i => i.status === 'pending');
        const venues = items.filter(i => i.status !== 'pending');

        this.setData({
          allItems: items,
          applications: applications,
          venues: venues,
          isLoading: false
        });

        this.applyFilters();
      }
    } catch (e) {
      console.error('loadMerchants error:', e);
      this.loadFromLocal();
    }
  },

  loadFromLocal() {
    const mockItems = [
      {
        id: 'mock_app_1',
        type: 'merchant_application',
        name: '星辰台球俱乐部',
        address: '上海市浦东新区张江高科技园区',
        contactName: '张三',
        phone: '138****1234',
        source: 'merchant',
        status: 'pending',
        photoUrls: [],
        licenseUrl: '',
        matchCount: 0,
        completionRate: 0,
        joinDate: '--',
        offlineReason: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'mock_app_2',
        type: 'venue_application',
        name: '社区台球室',
        address: '广州市天河区体育西路',
        contactName: '',
        phone: '135****9999',
        source: 'venue-add',
        status: 'pending',
        sportType: '台球',
        matchCount: 0,
        completionRate: 0,
        joinDate: '--',
        offlineReason: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'mock_venue_1',
        type: 'venue',
        name: '乔氏台球会馆',
        address: '北京市朝阳区建国路88号',
        contactName: '李四',
        phone: '139****5678',
        source: 'merchant',
        status: 'active',
        matchCount: 128,
        completionRate: 92,
        joinDate: '2023-08-15',
        offlineReason: '',
        createdAt: new Date('2023-08-15').toISOString()
      },
      {
        id: 'mock_venue_2',
        type: 'venue',
        name: '黑八经典球房',
        address: '北京市海淀区中关村大街66号',
        contactName: '王五',
        phone: '136****9012',
        source: 'venue-add',
        status: 'offline',
        matchCount: 56,
        completionRate: 78,
        joinDate: '2023-05-20',
        offlineReason: '因装修暂时下线',
        createdAt: new Date('2023-05-20').toISOString()
      }
    ];

    const applications = mockItems.filter(i => i.status === 'pending');
    const venues = mockItems.filter(i => i.status !== 'pending');

    this.setData({
      allItems: mockItems,
      applications: applications,
      venues: venues,
      isLoading: false
    });

    this.applyFilters();
  },

  async loadStats() {
    try {
      const res = await getAdminMetrics();
      if (res.success && res.data) {
        const total = (res.data.totalVenues || 0) || 1;
        const active = Math.round((res.data.activeVenues || 0) / total * 100) || 72;
        const pending = Math.round((res.data.pendingReviews || 0) / total * 100) || 18;
        const offline = Math.max(0, 100 - active - pending);

        this.setData({
          'statsData.activePercent': active >= 0 ? active : 72,
          'statsData.pendingPercent': pending >= 0 ? pending : 18,
          'statsData.offlinePercent': offline >= 0 ? offline : 10
        });
      }
    } catch (e) {
      console.error('loadStats error:', e);
    }
  },

  applyFilters() {
    const { applications, venues, currentApplicationTab, currentFilter, searchKeyword } = this.data;

    let filteredApplications = [...applications];
    if (currentApplicationTab === 'merchant') {
      filteredApplications = filteredApplications.filter(a => a.source === 'merchant');
    } else if (currentApplicationTab === 'venue') {
      filteredApplications = filteredApplications.filter(a => a.source === 'venue-add');
    }

    let filteredVenues = [...venues];
    if (currentFilter !== 'all') {
      filteredVenues = filteredVenues.filter(v => v.status === currentFilter);
    }

    if (searchKeyword && searchKeyword.trim()) {
      const keyword = searchKeyword.trim().toLowerCase();
      filteredApplications = filteredApplications.filter(a =>
        a.name.toLowerCase().includes(keyword) ||
        a.address.toLowerCase().includes(keyword)
      );
      filteredVenues = filteredVenues.filter(v =>
        v.name.toLowerCase().includes(keyword) ||
        v.address.toLowerCase().includes(keyword)
      );
    }

    this.setData({
      filteredApplications: filteredApplications,
      filteredVenues: filteredVenues,
      filteredItems: [...filteredApplications, ...filteredVenues]
    });
  },

  onSwitchTopTab(e) {
    const { tab } = e.currentTarget.dataset;
    wx.showToast({ title: `${tab}功能开发中`, icon: 'none' });
  },

  onNotifyTap() {
    wx.navigateTo({ url: '/pages/notification-list/notification-list' });
  },

  onAddMerchant() {
    wx.navigateTo({ url: '/pages/add-venue/add-venue' });
  },

  async onInitStats() {
    const res = await wx.showModal({
      title: '初始化数据',
      content: '将为所有缺少 stats 字段的球房初始化统计数据。是否继续？',
      confirmText: '确认',
      cancelText: '取消',
    });

    if (!res.confirm) return;

    wx.showLoading({ title: '初始化中...', mask: true });

    try {
      const result = await wx.cloud.callFunction({
        name: 'manageVenue',
        data: { action: 'initializeVenueStats' }
      });

      wx.hideLoading();

      if (result.result && result.result.success) {
        const data = result.result.data;
        wx.showModal({
          title: '初始化完成',
          content: data.message,
          showCancel: false,
          confirmText: '好的'
        });
      } else {
        wx.showToast({ title: (result.result && result.result.error) || '初始化失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('onInitStats error:', err);
      wx.showToast({ title: '网络异常', icon: 'none' });
    }
  },

  onApplicationTabChange(e) {
    const { tab } = e.currentTarget.dataset;
    this.setData({ currentApplicationTab: tab });
    this.applyFilters();
  },

  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
    this.debounceFilter();
  },

  debounceFilter() {
    if (this._filterTimer) {
      clearTimeout(this._filterTimer);
    }
    this._filterTimer = setTimeout(() => {
      this.applyFilters();
    }, 300);
  },

  onSearchFocus() {
    this.setData({ isSearchFocus: true });
  },

  onSearchBlur() {
    this.setData({ isSearchFocus: false });
  },

  onFilterChange(e) {
    const { filter } = e.currentTarget.dataset;
    this.setData({ currentFilter: filter });
    this.applyFilters();
  },

  async onApproveApplication(e) {
    if (this.data.isProcessing) return;

    const { id } = e.currentTarget.dataset;
    const application = this.data.applications.find(a => a.id === id);
    if (!application) return;

    this.setData({ isProcessing: true });

    const appType = application.type === 'merchant_application' ? 'merchant' : 'venue';
    const appTypeName = appType === 'merchant' ? '商家入驻' : '玩家添加球房';

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要通过"${application.name}"的${appTypeName}申请吗？`,
      confirmText: '通过审核',
      confirmColor: '#07c160',
      success: resolve
    }));

    if (!res.confirm) {
      this.setData({ isProcessing: false });
      return;
    }

    wx.showLoading({ title: '处理中...', mask: true });

    try {
      const result = await approveVenue(id, true, appType);
      wx.hideLoading();

      if (result.success) {
        wx.showToast({ title: '审核通过', icon: 'success' });
        this.loadMerchants();
        this.loadStats();
      } else {
        wx.showToast({ title: result.error || '操作失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('onApproveApplication error:', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
    } finally {
      this.setData({ isProcessing: false });
    }
  },

  async onRejectApplication(e) {
    if (this.data.isProcessing) return;

    const { id } = e.currentTarget.dataset;
    const application = this.data.applications.find(a => a.id === id);
    if (!application) return;

    this.setData({ isProcessing: true });

    const appType = application.type === 'merchant_application' ? 'merchant' : 'venue';

    const res = await new Promise(resolve => wx.showModal({
      title: '驳回申请',
      content: `确定要驳回"${application.name}"的申请吗？`,
      confirmText: '确定驳回',
      confirmColor: '#e54d42',
      editable: true,
      placeholderText: '请输入驳回原因（选填）',
      success: resolve
    }));

    if (!res.confirm) {
      this.setData({ isProcessing: false });
      return;
    }

    const reason = (res.content && res.content.trim()) || '';

    wx.showLoading({ title: '处理中...', mask: true });

    try {
      const result = await wx.cloud.callFunction({
        name: "approveVenue",
        data: {
          applicationId: id,
          approved: false,
          type: appType,
          reason: reason
        }
      });

      wx.hideLoading();

      if (result.result && result.result.success) {
        wx.showToast({ title: '已驳回', icon: 'success' });
        this.loadMerchants();
        this.loadStats();
      } else {
        wx.showToast({ title: (result.result && result.result.error) || '操作失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('onRejectApplication error:', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
    } finally {
      this.setData({ isProcessing: false });
    }
  },

  onVenueCardTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/venue-detail-data/venue-detail-data?venueId=${id}`
    });
  },

  onMoreApplication(e) {
    const { id } = e.currentTarget.dataset;
    const application = this.data.applications.find(a => a.id === id);
    if (!application) return;

    const appType = application.type === 'merchant_application' ? 'merchant' : 'venue';

    wx.showActionSheet({
      itemList: ['查看详情', '联系申请人'],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.navigateTo({
            url: `/package-admin/application-detail/application-detail?id=${id}&type=${appType}`
          });
        } else if (res.tapIndex === 1) {
          if (application.phone) {
            wx.makePhoneCall({ phoneNumber: application.phone });
          } else {
            wx.showToast({ title: '暂无联系方式', icon: 'none' });
          }
        }
      }
    });
  },

  onMoreVenue(e) {
    const { id } = e.currentTarget.dataset;
    const venue = this.data.venues.find(v => v.id === id);
    if (!venue) return;

    const isMerchantVenue = venue.source === 'merchant';
    let itemList;
    if (isMerchantVenue) {
      itemList =
        venue.status === 'active'
          ? ['查看详情', '下线球房', '删除测试商家', '联系球房']
          : ['查看详情', '重新上线', '删除测试商家', '联系球房'];
    } else {
      itemList =
        venue.status === 'active'
          ? ['查看详情', '下线球房', '联系球房']
          : ['查看详情', '重新上线', '联系球房'];
    }

    wx.showActionSheet({
      itemList,
      success: (res) => {
        const idx = res.tapIndex;
        if (idx === 0) {
          wx.navigateTo({
            url: `/package-admin/application-detail/application-detail?id=${id}&type=venue_detail`
          });
          return;
        }
        if (isMerchantVenue) {
          if (idx === 1) {
            if (venue.status === 'active') {
              this.onOfflineVenue({ currentTarget: { dataset: { id } } });
            } else {
              this.onReactivateVenue({ currentTarget: { dataset: { id } } });
            }
          } else if (idx === 2) {
            this.onDeleteTestMerchantVenue(venue);
          } else if (idx === 3) {
            if (venue.phone) {
              wx.makePhoneCall({ phoneNumber: venue.phone });
            } else {
              wx.showToast({ title: '暂无联系方式', icon: 'none' });
            }
          }
        } else {
          if (idx === 1) {
            if (venue.status === 'active') {
              this.onOfflineVenue({ currentTarget: { dataset: { id } } });
            } else {
              this.onReactivateVenue({ currentTarget: { dataset: { id } } });
            }
          } else if (idx === 2) {
            if (venue.phone) {
              wx.makePhoneCall({ phoneNumber: venue.phone });
            } else {
              wx.showToast({ title: '暂无联系方式', icon: 'none' });
            }
          }
        }
      }
    });
  },

  onDeleteTestMerchantVenue(venue) {
    if (this.data.isProcessing) return;
    if (!venue || venue.source !== 'merchant') {
      wx.showToast({ title: '仅支持删除商家入驻球房', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '删除测试商家数据',
      content: `将删除球房「${venue.name}」并解除商家绑定；商品会软删除（不在前台展示）；历史约局仍保留。此操作不可恢复，确定删除？`,
      confirmText: '确定删除',
      confirmColor: '#e54d42',
      success: async (res) => {
        if (!res.confirm) return;
        this.setData({ isProcessing: true });
        wx.showLoading({ title: '处理中...', mask: true });
        try {
          const result = await wx.cloud.callFunction({
            name: 'manageVenue',
            data: { action: 'adminRemoveMerchantVenue', venueId: venue.id }
          });
          wx.hideLoading();
          if (result.result && result.result.success) {
            wx.showToast({ title: '已删除', icon: 'success' });
            this.loadMerchants();
            this.loadStats();
          } else {
            wx.showToast({
              title: (result.result && result.result.error) || '删除失败',
              icon: 'none',
              duration: 3000
            });
          }
        } catch (err) {
          wx.hideLoading();
          console.error('onDeleteTestMerchantVenue', err);
          wx.showToast({ title: '网络异常', icon: 'none' });
        } finally {
          this.setData({ isProcessing: false });
        }
      }
    });
  },

  async onOfflineVenue(e) {
    if (this.data.isProcessing) return;

    const { id } = e.currentTarget.dataset;
    const venue = this.data.venues.find(v => v.id === id);
    if (!venue) return;

    this.setData({ isProcessing: true });

    const res = await new Promise(resolve => wx.showModal({
      title: '下线球房',
      content: `确定要将"${venue.name}"下线吗？下线后用户将无法看到该球房。`,
      confirmText: '确认下线',
      confirmColor: '#e54d42',
      editable: true,
      placeholderText: '请输入下线原因（选填）',
      success: resolve
    }));

    if (!res.confirm) {
      this.setData({ isProcessing: false });
      return;
    }

    const reason = (res.content && res.content.trim()) || '';

    wx.showLoading({ title: '处理中...', mask: true });

    try {
      const result = await wx.cloud.callFunction({
        name: "manageVenue",
        data: {
          action: "updateVenueStatus",
          venueId: id,
          status: 'inactive',
          offlineReason: reason
        }
      });

      wx.hideLoading();

      if (result.result && result.result.success) {
        wx.showToast({ title: '已下线', icon: 'success' });
        this.loadMerchants();
        this.loadStats();
      } else {
        wx.showToast({ title: (result.result && result.result.error) || '操作失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('onOfflineVenue error:', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
    } finally {
      this.setData({ isProcessing: false });
    }
  },

  async onReactivateVenue(e) {
    if (this.data.isProcessing) return;

    const { id } = e.currentTarget.dataset;
    const venue = this.data.venues.find(v => v.id === id);
    if (!venue) return;

    this.setData({ isProcessing: true });

    const res = await new Promise(resolve => wx.showModal({
      title: '重新上线',
      content: `确定要重新上线"${venue.name}"吗？`,
      confirmText: '重新上线',
      confirmColor: '#07c160',
      success: resolve
    }));

    if (!res.confirm) {
      this.setData({ isProcessing: false });
      return;
    }

    wx.showLoading({ title: '处理中...', mask: true });

    try {
      const result = await wx.cloud.callFunction({
        name: "manageVenue",
        data: { action: "updateVenueStatus", venueId: id, status: 'active' }
      });

      wx.hideLoading();

      if (result.result && result.result.success) {
        wx.showToast({ title: '已重新上线', icon: 'success' });
        this.loadMerchants();
        this.loadStats();
      } else {
        wx.showToast({ title: (result.result && result.result.error) || '操作失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('onReactivateVenue error:', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none' });
    } finally {
      this.setData({ isProcessing: false });
    }
  },

  formatDate(dateStr) {
    if (!dateStr) return '--';
    const d = new Date(dateStr);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  onUnload() {
    if (this._filterTimer) {
      clearTimeout(this._filterTimer);
    }
  }
});
