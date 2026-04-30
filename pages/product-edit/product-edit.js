const { getNavLayout, uploadImagesToCloud, resolveCloudFileIds } = require("../../utils/system.js");
const { getProduct, updateProduct } = require("../../apis/merchant.js");

const MAX_PHOTOS = 5;

Page({
  data: {
    statusBarHeight: 20,
    productId: "",
    form: {
      name: "",
      mintBeanPrice: "",
      stock: "",
      description: "",
      inStock: true
    },
    photoPaths: [],
    cloudUrls: [],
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
      const cloudUrls = p.photoUrls || [];
      const displayPaths = await this._resolveDisplayImages(cloudUrls);
      this.setData({
        form: {
          name: p.name,
          mintBeanPrice: String(p.mintBeanPrice || p.price || ""),
          stock: String(p.stock),
          description: p.description || "",
          inStock: p.inStock
        },
        photoPaths: displayPaths,
        cloudUrls: cloudUrls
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
    const { photoPaths, cloudUrls } = this.data;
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
        const newPaths = [...photoPaths, ...res.tempFilePaths].slice(0, MAX_PHOTOS);
        const newCloudUrls = [...cloudUrls];
        for (let i = photoPaths.length; i < newPaths.length; i++) {
          newCloudUrls.push("");
        }
        this.setData({ photoPaths: newPaths, cloudUrls: newCloudUrls.slice(0, MAX_PHOTOS) });
      }
    });
  },

  onRemovePhoto(e) {
    const { index } = e.currentTarget.dataset;
    const { photoPaths, cloudUrls } = this.data;
    this.setData({
      photoPaths: photoPaths.filter((_, i) => i !== index),
      cloudUrls: cloudUrls.filter((_, i) => i !== index)
    });
  },

  async onSubmit() {
    const { form, photoPaths, cloudUrls, productId } = this.data;
    const { name, mintBeanPrice, stock, description, inStock } = form;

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

    const existingCloudUrls = cloudUrls.filter(u => u && u.startsWith("cloud://"));
    const newLocalPaths = photoPaths.filter(p => !p.startsWith("cloud://") && !p.startsWith("http://") && !p.startsWith("https://"));

    let finalPhotoUrls = [...existingCloudUrls];

    if (newLocalPaths.length > 0) {
      wx.showLoading({ title: "上传商品图片...", mask: true });
      try {
        const photoResult = await uploadImagesToCloud(newLocalPaths, 'products/');
        if (photoResult.success && photoResult.fileIDs && photoResult.fileIDs.length > 0) {
          finalPhotoUrls = [...existingCloudUrls, ...photoResult.fileIDs];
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

    await this.doUpdateProduct(productId, name, mintBeanPrice, stock, description, finalPhotoUrls, inStock);
  },

  async _resolveDisplayImages(cloudUrls) {
    if (!cloudUrls || cloudUrls.length === 0) return [];
    return resolveCloudFileIds(cloudUrls);
  },

  async doUpdateProduct(productId, name, mintBeanPrice, stock, description, photoUrls, inStock) {
    wx.showLoading({ title: "保存中...", mask: true });

    const priceNum = Number(mintBeanPrice);
    const res = await updateProduct(productId, {
      name: name.trim(),
      price: priceNum,
      mintBeanPrice: priceNum,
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
