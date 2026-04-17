const { getNavLayout, uploadImagesToCloud } = require("../../utils/system.js");
const { addProduct, getMyVenue } = require("../../apis/merchant.js");

const MAX_PHOTOS = 5;

Page({
  data: {
    statusBarHeight: 20,
    form: {
      name: "",
      category: "",
      price: "",
      stock: "",
      description: ""
    },
    photoPaths: [],
    isSubmitting: false,
    venueId: ""
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.loadVenueId();
  },

  async loadVenueId() {
    const res = await getMyVenue();
    if (res.success && res.data) {
      this.setData({ venueId: res.data.id });
    }
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail.value;
    this.setData({ [`form.${field}`]: value });
  },

  onChoosePhotos() {
    const { photoPaths } = this.data;
    const remain = MAX_PHOTOS - photoPaths.length;
    if (remain <= 0) {
      wx.showToast({ title: "最多5张", icon: "none" });
      return;
    }
    wx.chooseImage({
      count: remain,
      sizeType: ["compressed"],
      sourceType: ["album", "camera"],
      success: (res) => {
        const next = [...photoPaths, ...res.tempFilePaths].slice(0, MAX_PHOTOS);
        this.setData({ photoPaths: next });
      }
    });
  },

  onRemovePhoto(e) {
    const { index } = e.currentTarget.dataset;
    const { photoPaths } = this.data;
    this.setData({
      photoPaths: photoPaths.filter((_, i) => i !== index)
    });
  },

  async onSubmit() {
    const { form, photoPaths, venueId } = this.data;
    const { name, category, price, stock, description } = form;

    if (!name.trim()) {
      wx.showToast({ title: "请填写商品名称", icon: "none" });
      return;
    }
    if (!price.trim() || isNaN(Number(price)) || Number(price) <= 0) {
      wx.showToast({ title: "请填写正确的价格", icon: "none" });
      return;
    }
    if (!stock.trim() || isNaN(Number(stock)) || Number(stock) < 0) {
      wx.showToast({ title: "请填写正确的库存", icon: "none" });
      return;
    }

    this.setData({ isSubmitting: true });

    let finalPhotoUrls = photoPaths;
    if (photoPaths.length > 0) {
      wx.showLoading({ title: "上传商品图片...", mask: true });
      const photoResult = await uploadImagesToCloud(photoPaths, 'products/');
      wx.hideLoading();
      if (photoResult.success && photoResult.fileIDs && photoResult.fileIDs.length > 0) {
        finalPhotoUrls = photoResult.fileIDs;
      } else if (photoResult.errors && photoResult.errors.length > 0) {
        const confirmed = await new Promise(resolve => {
          wx.showModal({
            title: "部分图片上传失败",
            content: photoResult.errors[0] + "，是否继续提交？",
            success: (r) => resolve(r.confirm)
          });
        });
        if (!confirmed) {
          this.setData({ isSubmitting: false });
          return;
        }
      }
    }

    await this.doAddProduct(venueId, name, category, price, stock, description, finalPhotoUrls);
  },

  async doAddProduct(venueId, name, category, price, stock, description, photoUrls) {
    wx.showLoading({ title: "提交中...", mask: true });

    const res = await addProduct(venueId, {
      name: name.trim(),
      category: category.trim(),
      price: Number(price),
      stock: Number(stock),
      description: description.trim(),
      photoUrls
    });

    wx.hideLoading();
    this.setData({ isSubmitting: false });

    if (res.success) {
      wx.showToast({ title: "添加成功", icon: "success" });
      setTimeout(() => wx.navigateBack(), 1500);
    } else {
      wx.showToast({ title: res.error || "添加失败", icon: "none" });
    }
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  }
});
