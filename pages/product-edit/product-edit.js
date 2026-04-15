Page({
  data: {
    productId: '',
    productImage: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAIkJeZYodyrBKzeww0nv5L5Q_-4rBro8OsIF3sayqbHa5o3EArgeaUJvpjMd7FoqaDtAtowQaxXyJ991gvDOat3G_sa87Z2bLqqRF8WhCpFpYsPPEpWXgQ3loRSipgyDpcQDUkH_Jnmrk-ecuAdLxTTB8siIRKxKVAaEHke4d34DN909Z2D9ylBe_MaIZ7_I4ldCakz1LEjSBGwHUp3ldHuwyZp-ZnXW1Ec3qxF4OocPboHJDAmKS8WMYTs1-1SMO943gm5L-FInHf',
    productName: '幻影碳素职业球杆',
    productDesc: '型号: PH-2024 Pro',
    points: '2800',
    stock: '12',
    status: 'on'
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ productId: options.id });
      this.loadProductDetail(options.id);
    }
  },

  async loadProductDetail(id) {
    // 实际项目中调用接口获取商品详情
    // const res = await fetch('/apis/merchant/product/detail', { id });
    // this.setData({ ...res.data });
  },

  onBack() {
    wx.navigateBack();
  },

  onChooseImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({ productImage: res.tempFilePaths[0] });
      }
    });
  },

  onNameInput(e) {
    this.setData({ productName: e.detail.value });
  },

  onDescInput(e) {
    this.setData({ productDesc: e.detail.value });
  },

  onPointsInput(e) {
    this.setData({ points: e.detail.value });
  },

  onStockInput(e) {
    this.setData({ stock: e.detail.value });
  },

  onStatusChange(e) {
    const { status } = e.currentTarget.dataset;
    this.setData({ status });
  },

  onDelete() {
    wx.showModal({
      title: '确认删除',
      content: '确定要删除该商品吗？此操作不可撤销。',
      confirmColor: '#b31b25',
      success: (res) => {
        if (res.confirm) {
          this.deleteProduct();
        }
      }
    });
  },

  async deleteProduct() {
    // 实际项目中调用接口删除商品
    // await fetch('/apis/merchant/product/delete', { id: this.data.productId });
    wx.showToast({ title: '删除成功', icon: 'success' });
    setTimeout(() => {
      wx.navigateBack();
    }, 1500);
  },

  onSave() {
    if (!this.data.productName) {
      wx.showToast({ title: '请输入商品名称', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...' });

    // 实际项目中调用接口保存
    // const res = await fetch('/apis/merchant/product/save', {
    //   id: this.data.productId,
    //   name: this.data.productName,
    //   desc: this.data.productDesc,
    //   points: this.data.points,
    //   stock: this.data.stock,
    //   status: this.data.status,
    //   image: this.data.productImage
    // });

    setTimeout(() => {
      wx.hideLoading();
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }, 800);
  }
});