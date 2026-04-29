const { getNavLayout, uploadImagesToCloud } = require("../../utils/system.js");
const { getProduct, updateProduct } = require("../../apis/merchant.js");

const MAX_PHOTOS = 5;

Page({
  data: {
    statusBarHeight: 20,
    productId: "",
    form: {
      name: "",
      category: "",
      price: "",
      mintBeanPrice: "",
      stock: "",
      description: "",
      inStock: true
    },
    photoPaths: [],
    originalPhotoUrls: [],
    isSubmitting: false,
    isLoading: false
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    if (options.id) {
      this.setData({ productId: options.id });
      this.loadProduct(options.id);
    } else {
      wx.showToast({ title: "参数错误", icon: "none" });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  async loadProduct(id) {
    this.setData({ isLoading: true });
    wx.showLoading({ title: "加载中...", mask: true });

    const res = await getProduct(id);
    wx.hideLoading();
    this.setData({ isLoading: false });

    if (res.success && res.data) {
      const p = res.data;
      this.setData({
        form: {
          name: p.name,
          category: p.category || "",
          price: String(p.price),
          mintBeanPrice: String(p.mintBeanPrice || p.price || ""),
          stock: String(p.stock),
          description: p.description || "",
          inStock: p.inStock
        },
        photoPaths: p.photoUrls || [],
        originalPhotoUrls: p.photoUrls || []
      });
    } else {
      wx.showToast({ title: "加载失败", icon: "none" });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail.value;
    this.setData({ [`form.${field}`]: value });
  },

  onToggleInStock(e) {
    this.setData({ "form.inStock": e.detail.value });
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
    const { form, photoPaths, productId } = this.data;
    const { name, category, price, mintBeanPrice, stock, description, inStock } = form;

    if (!name.trim()) {
      wx.showToast({ title: "请填写商品名称", icon: "none" });
      return;
    }
    if (!price.trim() || isNaN(Number(price)) || Number(price) <= 0) {
      wx.showToast({ title: "请填写正确的价格", icon: "none" });
      return;
    }
    if (!mintBeanPrice.trim() || isNaN(Number(mintBeanPrice)) || Number(mintBeanPrice) <= 0) {
      wx.showToast({ title: "请填写正确的薄荷豆价格", icon: "none" });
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

    await this.doUpdateProduct(productId, name, category, price, stock, description, finalPhotoUrls, inStock);
  },

  async doUpdateProduct(productId, name, category, price, stock, description, photoUrls, inStock) {
    wx.showLoading({ title: "保存中...", mask: true });

    const res = await updateProduct(productId, {
      name: name.trim(),
      category: category.trim(),
      price: Number(price),
      mintBeanPrice: Number(mintBeanPrice),
      stock: Number(stock),
      description: description.trim(),
      photoUrls,
      inStock
    });

    wx.hideLoading();
    this.setData({ isSubmitting: false });

    if (res.success) {
      wx.showToast({ title: "保存成功", icon: "success" });
      setTimeout(() => wx.navigateBack(), 1500);
    } else {
      wx.showToast({ title: res.error || "保存失败", icon: "none" });
    }
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  }
});
