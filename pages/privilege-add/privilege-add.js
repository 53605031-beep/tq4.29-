Page({
  data: {
    statusBarHeight: 20,
    topBarHeight: 96,
    form: {
      name: "",
      description: "",
      price: "",
      stock: "",
      photoUrls: [],
      tag: "特权"
    },
    submitting: false
  },

  onLoad() {
    const { statusBarHeight, topBarHeight } = wx.getSystemInfoSync();
    this.setData({ statusBarHeight, topBarHeight: statusBarHeight + 96 });
  },

  onBack() {
    wx.navigateBack();
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({ [`form.${field}`]: e.detail.value });
  },

  onChoosePhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        this.uploadImage(tempFilePath);
      }
    });
  },

  onDeletePhoto(e) {
    const { index } = e.currentTarget.dataset;
    const photoUrls = [...this.data.form.photoUrls];
    photoUrls.splice(index, 1);
    this.setData({ "form.photoUrls": photoUrls });
  },

  async uploadImage(filePath) {
    wx.showLoading({ title: "上传中...", mask: true });
    const timestamp = Date.now();
    const ext = filePath.split(".").pop();
    const cloudPath = `privileges/${timestamp}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    try {
      const cloudRes = await wx.cloud.uploadFile({ cloudPath, filePath });
      const photoUrls = [...this.data.form.photoUrls, cloudRes.fileID];
      this.setData({ "form.photoUrls": photoUrls });
      wx.showToast({ title: "上传成功", icon: "success" });
    } catch (err) {
      wx.showToast({ title: "上传失败", icon: "none" });
    } finally {
      wx.hideLoading();
    }
  },

  async onSubmit() {
    const { name, price, stock, description, photoUrls, tag } = this.data.form;

    if (!name.trim()) {
      wx.showToast({ title: "请输入权益名称", icon: "none" });
      return;
    }
    if (name.length > 30) {
      wx.showToast({ title: "权益名称不能超过30个字符", icon: "none" });
      return;
    }
    if (!price || isNaN(Number(price)) || Number(price) <= 0) {
      wx.showToast({ title: "请输入有效的薄荷豆价格", icon: "none" });
      return;
    }
    if (!Number.isInteger(Number(price))) {
      wx.showToast({ title: "价格必须为整数", icon: "none" });
      return;
    }
    if (!stock || isNaN(Number(stock)) || Number(stock) < 0) {
      wx.showToast({ title: "请输入有效的库存数量", icon: "none" });
      return;
    }
    if (!Number.isInteger(Number(stock))) {
      wx.showToast({ title: "库存必须为整数", icon: "none" });
      return;
    }

    if (this.data.submitting) return;
    this.setData({ submitting: true });

    wx.showLoading({ title: "发布中...", mask: true });

    try {
      const priceNum = Number(price);
      const stockNum = Number(stock);
      const res = await wx.cloud.callFunction({
        name: "managePrivilege",
        data: {
          action: "create",
          data: {
            name: name.trim(),
            description: description ? description.trim() : "",
            price: priceNum,
            stock: stockNum,
            inStock: stockNum > 0,
            photoUrls: photoUrls || [],
            tag: tag || "特权"
          }
        }
      });

      wx.hideLoading();
      this.setData({ submitting: false });

      if (res.result && res.result.success) {
        wx.showToast({ title: "发布成功！", icon: "success" });
        setTimeout(() => {
          wx.navigateBack();
        }, 1000);
      } else {
        wx.showToast({ title: (res.result && res.result.error) || "发布失败", icon: "none" });
      }
    } catch (err) {
      wx.hideLoading();
      this.setData({ submitting: false });
      console.error("发布特权权益异常:", err);
      wx.showToast({ title: "网络异常，请重试", icon: "none" });
    }
  }
});
