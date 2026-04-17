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

    this.setData({ isSubmitting: true });
    wx.showLoading({ title: "添加中...", mask: true });

    const res = await addVenue({
      name: this.data.venueName.trim(),
      address: this.data.venueAddress.trim(),
      latitude: this.data.latitude,
      longitude: this.data.longitude,
      sportType: "台球",
      autoApproved: true
    });

    wx.hideLoading();
    this.setData({ isSubmitting: false });

    if (res.success) {
      wx.showToast({ title: "添加成功，球房已上线", icon: "none", duration: 2000 });
      setTimeout(() => {
        // 获取页面栈
        const pages = getCurrentPages();
        // 找到选择球房页面（上一页）
        const prevPage = pages[pages.length - 2];
        // 如果上一页有 onRefresh 方法，则调用
        if (prevPage && prevPage.onRefresh) {
          prevPage.onRefresh();
        }
        wx.navigateBack();
      }, 2000);
    } else {
      wx.showToast({ title: res.error || "添加失败", icon: "none" });
    }
  }
});
