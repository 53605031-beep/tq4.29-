const { getNavLayout, uploadImagesToCloud } = require("../../utils/system.js");
const { addProduct, getMyVenue } = require("../../apis/merchant.js");
const app = getApp();

const MAX_PHOTOS = 5;

Page({
  data: {
    statusBarHeight: 20,
    form: {
      name: "",
      mintBeanPrice: "",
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
    try {
      const res = await getMyVenue();
      if (res.success && res.data) {
        this.setData({ venueId: res.data.id });
      } else {
        console.error("获取场馆信息失败", res.error);
        wx.showToast({ title: "球房信息加载失败", icon: "none" });
      }
    } catch (err) {
      console.error("loadVenueId 异常", err);
      wx.showToast({ title: "网络异常，请重试", icon: "none" });
    }
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail;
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
    const appInstance = getApp();
    if (typeof appInstance.checkLogin === "function" && !appInstance.checkLogin()) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }

    try {
      const { form, photoPaths, venueId } = this.data;
      const { name, mintBeanPrice, stock, description } = form;

      if (!venueId) {
        wx.showToast({ title: "球房信息加载失败，请返回重试", icon: "none" });
        return;
      }
      if (!name.trim()) {
        wx.showToast({ title: "请填写商品名称", icon: "none" });
        return;
      }
      if (!mintBeanPrice.trim() || isNaN(Number(mintBeanPrice)) || Number(mintBeanPrice) <= 0) {
        wx.showToast({ title: "请填写正确的薄荷豆价格", icon: "none" });
        return;
      }
      if (!Number.isInteger(Number(mintBeanPrice))) {
        wx.showToast({ title: "薄荷豆价格必须为整数", icon: "none" });
        return;
      }
      if (!stock.trim() || isNaN(Number(stock)) || Number(stock) < 0) {
        wx.showToast({ title: "请填写正确的库存", icon: "none" });
        return;
      }
      if (!Number.isInteger(Number(stock))) {
        wx.showToast({ title: "库存必须为整数", icon: "none" });
        return;
      }

      this.setData({ isSubmitting: true });

      let finalPhotoUrls = [];
      if (photoPaths.length > 0) {
        wx.showLoading({ title: "上传商品图片...", mask: true });
        try {
          const photoResult = await uploadImagesToCloud(photoPaths, 'products/');
          if (photoResult.fileIDs && photoResult.fileIDs.length > 0) {
            finalPhotoUrls = photoResult.fileIDs;
          }
          if (photoResult.errors && photoResult.errors.length > 0) {
            wx.hideLoading();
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
        } catch (uploadErr) {
          wx.hideLoading();
          console.error("图片上传异常", uploadErr);
          wx.showToast({ title: "图片上传失败，请重试", icon: "none" });
          this.setData({ isSubmitting: false });
          return;
        } finally {
          wx.hideLoading();
        }
      }

      await this.doAddProduct(venueId, name, mintBeanPrice, stock, description, finalPhotoUrls);
    } catch (err) {
      console.error("onSubmit 异常", err);
      wx.showToast({ title: "提交失败，请重试", icon: "none" });
      this.setData({ isSubmitting: false });
    }
  },

  async doAddProduct(venueId, name, mintBeanPrice, stock, description, photoUrls) {
    wx.showLoading({ title: "提交中...", mask: true });

    try {
      const priceNum = Number(mintBeanPrice);
      const res = await addProduct(venueId, {
        name: name.trim(),
        price: priceNum,
        mintBeanPrice: priceNum,
        stock: Number(stock),
        description: description.trim(),
        photoUrls
      });

      if (res.success) {
        wx.showToast({ title: "添加成功", icon: "success" });
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        wx.showToast({ title: res.error || "添加失败", icon: "none" });
      }
    } catch (err) {
      console.error("doAddProduct 异常", err);
      wx.showToast({ title: "添加失败，请重试", icon: "none" });
    } finally {
      wx.hideLoading();
      this.setData({ isSubmitting: false });
    }
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  }
});
