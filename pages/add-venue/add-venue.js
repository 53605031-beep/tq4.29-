const { getNavLayout } = require("../../utils/system.js");
const { addVenue } = require("../../apis/user.js");

Page({
  data: {
    statusBarHeight: 20,
    venueName: "",
    venueAddress: "",
    latitude: "",
    longitude: "",
    canSubmit: false,
    isSubmitting: false
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onBack() {
    wx.navigateBack();
  },

  onChooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        if (!res || !res.name) return;
        this.setData({
          venueName: res.name || "",
          venueAddress: res.address || "",
          latitude: res.latitude || "",
          longitude: res.longitude || ""
        });
        this.checkCanSubmit();
      },
      fail: (err) => {
        if (err.errMsg && err.errMsg.indexOf("cancel") === -1) {
          wx.showToast({ title: "定位失败，请检查权限", icon: "none" });
        }
      }
    });
  },

  checkCanSubmit() {
    const canSubmit = !!(
      this.data.venueAddress.trim()
    );
    this.setData({ canSubmit });
  },

  async onSubmit() {
    if (!this.data.canSubmit || this.data.isSubmitting) return;

    const venueName = this.data.venueName.trim();
    const venueAddress = this.data.venueAddress.trim();

    this.setData({ isSubmitting: true });
    wx.showLoading({ title: "检查中...", mask: true });

    const cached = wx.getStorageSync('venueListCache');
    const now = Date.now();
    let venueList = [];
    if (cached && cached.list && now - cached.timestamp < 5 * 60 * 1000) {
      venueList = cached.list;
    } else {
      const { getVenueListMerged } = require("../../apis/user.js");
      try {
        const res = await getVenueListMerged({});
        if (res.success && res.data) {
          venueList = res.data.list || [];
          wx.setStorageSync('venueListCache', { list: venueList, timestamp: now });
        }
      } catch (e) {
        console.error('checkDuplicate error:', e);
      }
    }

    const isDuplicate = venueList.some(v =>
      v.name === venueName || (v.address && v.address.includes(venueAddress))
    );

    if (isDuplicate) {
      wx.hideLoading();
      this.setData({ isSubmitting: false });
      wx.showModal({
        title: "球房已存在",
        content: `「${venueName}」已在球房列表中，请直接选择使用。`,
        showCancel: false
      });
      return;
    }

    wx.showLoading({ title: "添加中...", mask: true });

    const { addVenue } = require("../../apis/user.js");
    const res = await addVenue({
      name: venueName,
      address: venueAddress,
      latitude: this.data.latitude,
      longitude: this.data.longitude,
      sportType: "台球",
      autoApproved: true
    });

    wx.hideLoading();
    this.setData({ isSubmitting: false });

    if (res.success) {
      wx.showToast({ title: "添加成功，球房已上线", icon: "success", duration: 2000 });
      setTimeout(() => {
        const pages = getCurrentPages();
        const prevPage = pages[pages.length - 2];
        if (prevPage && prevPage.onRefresh) {
          prevPage.onRefresh();
        }
        wx.navigateBack();
      }, 1500);
    } else {
      wx.showToast({ title: res.error || "添加失败", icon: "none" });
    }
  }
});
