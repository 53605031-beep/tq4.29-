const { getNavLayout } = require("../../utils/system.js");
const { getMerchantApplications, approveVenue } = require("../../apis/user.js");

Page({
  data: {
    statusBarHeight: 20,
    application: null,
    isLoading: true,
    previewIndex: 0,
    showPhotoPreview: false,
    isVenueDetail: false,
    showApproveRejectButtons: false
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    const { id, type } = options;
    if (id && type) {
      this.setData({ appId: id, appType: type });
      this.loadApplication(id, type);
    } else {
      wx.showToast({ title: '参数错误', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  async loadApplication(id, type) {
    this.setData({ isLoading: true });

    // 判断是球房详情还是申请详情
    if (type === 'venue_detail') {
      // 球房详情：查询 venues 集合
      await this.loadVenueDetail(id);
    } else {
      // 申请详情：查询申请记录
      await this.loadApplicationDetail(id, type);
    }

    this.setData({ isLoading: false });
  },

  async loadVenueDetail(id) {
    try {
      const res = await wx.cloud.callFunction({
        name: "manageVenue",
        data: { action: "getVenueDetail", venueId: id }
      });

      if (res.result && res.result.success && res.result.data) {
        const venue = res.result.data;
        const photoUrls = venue.photoUrls || [];

        this.setData({
          isVenueDetail: true,
          showApproveRejectButtons: false,
          application: {
            id: venue.id,
            type: venue.source === 'merchant' ? 'merchant' : 'venue',
            name: venue.name || '未知球房',
            address: venue.address || '未填写',
            contactName: venue.contactName || '未填写',
            phone: venue.phone || '未填写',
            photoUrls: photoUrls,
            licenseUrl: venue.licenseUrl || '',
            allPhotos: photoUrls,
            status: venue.status,
            createdAt: this.formatDate(venue.createdAt),
            region: this.extractRegion(venue.address),
            matchCount: venue.matchCount || 0,
            completionRate: venue.completionRate ? Math.round(venue.completionRate) : 0,
            openTime: venue.openTime || '09:00',
            closeTime: venue.closeTime || '23:00',
            sportType: venue.sportType || '台球',
            source: venue.source || 'venue-add'
          }
        });
      } else {
        wx.showToast({ title: '球房信息获取失败', icon: 'none' });
      }
    } catch (err) {
      console.error('loadVenueDetail error:', err);
      wx.showToast({ title: '获取球房信息失败', icon: 'none' });
    }
  },

  async loadApplicationDetail(id, type) {
    const res = await getMerchantApplications({ type });

    if (res.success && res.data && res.data.list) {
      const app = res.data.list.find(item => item.id === id);
      if (app) {
        const photoUrls = app.photoUrls || [];
        const allPhotos = app.licenseUrl ? [app.licenseUrl, ...photoUrls] : photoUrls;

        this.setData({
          isVenueDetail: false,
          showApproveRejectButtons: app.status === 'pending',
          application: {
            id: app.id,
            type: app.type,
            name: app.hallName || app.name || '未填写',
            address: app.address || '未填写',
            contactName: app.contactName || '未填写',
            phone: app.phone || '未填写',
            photoUrls: photoUrls,
            licenseUrl: app.licenseUrl || '',
            allPhotos: allPhotos,
            status: app.status,
            createdAt: this.formatDate(app.createdAt),
            region: this.extractRegion(app.address)
          }
        });
      } else {
        wx.showToast({ title: '申请不存在或已处理', icon: 'none' });
      }
    } else {
      wx.showToast({ title: '获取申请信息失败', icon: 'none' });
    }
  },

  formatDate(dt) {
    if (!dt) return '--';
    const d = new Date(dt);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  },

  extractRegion(address) {
    if (!address) return '未知';
    const regions = ['朝阳区', '海淀区', '东城区', '西城区', '丰台区', '石景山区', '通州区', '大兴区'];
    for (const r of regions) {
      if (address.includes(r)) return r;
    }
    return '其他';
  },

  onPreviewPhoto(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ previewIndex: index, showPhotoPreview: true });
  },

  onClosePreview() {
    this.setData({ showPhotoPreview: false });
  },

  onPreviewChange(e) {
    this.setData({ previewIndex: e.detail.current });
  },

  onCall() {
    const { phone } = this.data.application;
    if (!phone || phone === '未填写') {
      wx.showToast({ title: '暂无联系方式', icon: 'none' });
      return;
    }
    wx.makePhoneCall({ phoneNumber: String(phone) });
  },

  async onApprove() {
    const { application } = this.data;
    if (!application) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要通过"${application.name}"的入驻申请吗？`,
      success: resolve
    }));
    if (!res.confirm) return;

    wx.showLoading({ title: '处理中...', mask: true });
    const result = await approveVenue(application.id, true, application.type);
    wx.hideLoading();

    if (result.success) {
      if (result.data && result.data.notificationSent) {
        wx.showToast({ title: '已通过，通知已发送', icon: 'success' });
      } else {
        wx.showModal({
          title: '已通过',
          content: '通知发送失败，请手动联系商家告知审核结果。',
          showCancel: false,
          confirmText: '我知道了'
        });
      }
      setTimeout(() => wx.navigateBack(), 1500);
    } else {
      wx.showToast({ title: result.error || '操作失败', icon: 'none' });
    }
  },

  async onReject() {
    const { application } = this.data;
    if (!application) return;

    const res = await new Promise(resolve => wx.showModal({
      title: '审核确认',
      content: `确定要拒绝"${application.name}"的入驻申请吗？`,
      success: resolve
    }));
    if (!res.confirm) return;

    wx.showLoading({ title: '处理中...', mask: true });
    const result = await approveVenue(application.id, false, application.type);
    wx.hideLoading();

    if (result.success) {
      if (result.data && result.data.notificationSent) {
        wx.showToast({ title: '已拒绝，通知已发送', icon: 'success' });
      } else {
        wx.showModal({
          title: '已拒绝',
          content: '通知发送失败，请手动联系商家告知审核结果。',
          showCancel: false,
          confirmText: '我知道了'
        });
      }
      setTimeout(() => wx.navigateBack(), 1500);
    } else {
      wx.showToast({ title: result.error || '操作失败', icon: 'none' });
    }
  },

  onMenuTap() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  }
});
