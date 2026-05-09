const { getNavLayout, uploadImagesToCloud } = require("../../utils/system.js");

const MAX_PHOTOS = 3;
const TYPE_OPTIONS = ["相框/头像框", "聊天名片背景", "分享卡特效", "排行榜装饰"];

Page({
  data: {
    statusBarHeight: 20,
    form: {
      name: "",
      type: "",
      price: "",
      stock: "",
      description: ""
    },
    typeIndex: 0,
    typeOptions: TYPE_OPTIONS,
    photoPaths: [],
    maxPhotos: MAX_PHOTOS,
    isSubmitting: false
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail;
    this.setData({ [`form.${field}`]: value });
  },

  onTypeChange(e) {
    const { value } = e.detail;
    this.setData({
      typeIndex: Number(value),
      "form.type": TYPE_OPTIONS[Number(value)]
    });
  },

  onChoosePhotos() {
    const { photoPaths } = this.data;
    const remain = MAX_PHOTOS - photoPaths.length;
    if (remain <= 0) {
      wx.showToast({ title: "最多3张", icon: "none" });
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
    const { form, photoPaths } = this.data;
    const { name, type, price, stock, description } = form;

    if (!name.trim()) {
      wx.showToast({ title: "请填写商品名称", icon: "none" });
      return;
    }
    if (!type) {
      wx.showToast({ title: "请选择商品类型", icon: "none" });
      return;
    }
    if (!price.trim() || isNaN(Number(price)) || Number(price) <= 0) {
      wx.showToast({ title: "请填写正确的薄荷豆价格", icon: "none" });
      return;
    }
    if (!stock.trim() || isNaN(Number(stock)) || Number(stock) < 0) {
      wx.showToast({ title: "请填写正确的库存", icon: "none" });
      return;
    }

    this.setData({ isSubmitting: true });

    let finalPhotoUrls = [];
    if (photoPaths.length > 0) {
      wx.showLoading({ title: "上传图片...", mask: true });
      const photoResult = await uploadImagesToCloud(photoPaths, 'virtual-products/');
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

    await this.doAddProduct(name, type, price, stock, description, finalPhotoUrls);
  },

  async doAddProduct(name, type, price, stock, description, photoUrls) {
    wx.showLoading({ title: "提交中...", mask: true });

    try {
      const res = await wx.cloud.callFunction({
        name: "manageVirtualProduct",
        data: {
          action: "add",
          name: name.trim(),
          type: type,
          price: Number(price),
          stock: Number(stock),
          description: description.trim(),
          photoUrls: photoUrls
        }
      });

      wx.hideLoading();
      this.setData({ isSubmitting: false });

      if (res.result && res.result.success) {
        wx.showToast({ title: "发布成功", icon: "success" });
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        wx.showToast({ title: (res.result && res.result.error) || "发布失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('doAddProduct error:', e);
      this.setData({ isSubmitting: false });
      wx.showToast({ title: "网络异常，请重试", icon: "none" });
    }
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  }
});
