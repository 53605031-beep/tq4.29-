const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    venueName: "",
    venueAddress: "",
    venuePhone: "",
    startTime: "09:00",
    endTime: "22:00",
    startTimeOptions: ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00", "23:00"],
    endTimeOptions: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00", "23:00", "00:00"],
    facilities: [
      { key: "wifi", label: "免费 WiFi", icon: "/images/icons/icon-wifi.svg", checked: false },
      { key: "parking", label: "停车场", icon: "/images/icons/icon-parking.svg", checked: false },
      { key: "noSmoke", label: "无烟区", icon: "/images/icons/icon-no-smoke.svg", checked: false },
      { key: "ac", label: "空调冷气", icon: "/images/icons/icon-ac.svg", checked: false },
      { key: "food", label: "餐饮供应", icon: "/images/icons/icon-food.svg", checked: false },
      { key: "shower", label: "淋浴设施", icon: "/images/icons/icon-shower.svg", checked: false }
    ],
    photos: [],
    canSubmit: false
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onBack() {
    wx.navigateBack();
  },

  onVenueNameInput(e) {
    this.setData({ venueName: e.detail.value });
    this.checkCanSubmit();
  },

  onVenueAddressInput(e) {
    this.setData({ venueAddress: e.detail.value });
    this.checkCanSubmit();
  },

  onVenuePhoneInput(e) {
    this.setData({ venuePhone: e.detail.value });
    this.checkCanSubmit();
  },

  onStartTimeChange(e) {
    const index = e.detail.value;
    this.setData({ startTime: this.data.startTimeOptions[index] });
  },

  onEndTimeChange(e) {
    const index = e.detail.value;
    this.setData({ endTime: this.data.endTimeOptions[index] });
  },

  onToggleFacility(e) {
    const { index } = e.currentTarget.dataset;
    const facilities = this.data.facilities;
    facilities[index].checked = !facilities[index].checked;
    this.setData({ facilities });
  },

  onAddPhoto() {
    wx.chooseImage({
      count: 9,
      sizeType: ["compressed"],
      sourceType: ["album", "camera"],
      success: (res) => {
        const newPhotos = this.data.photos.concat(res.tempFilePaths);
        this.setData({ photos: newPhotos });
        this.checkCanSubmit();
      }
    });
  },

  onDeletePhoto(e) {
    const { index } = e.currentTarget.dataset;
    const photos = this.data.photos;
    photos.splice(index, 1);
    this.setData({ photos });
    this.checkCanSubmit();
  },

  checkCanSubmit() {
    const canSubmit = !!(
      this.data.venueName.trim() &&
      this.data.venueAddress.trim() &&
      this.data.venuePhone.trim()
    );
    this.setData({ canSubmit });
  },

  onSubmit() {
    if (!this.data.canSubmit) return;
    wx.showLoading({ title: "提交中..." });
    setTimeout(() => {
      wx.hideLoading();
      wx.showToast({ title: "提交成功", icon: "success" });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }, 1000);
  }
});
