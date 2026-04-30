const { getNavLayout, resolveCloudFileIds } = require("../../utils/system.js");
const { getMyVenue, getProductList, updateProduct, deleteProduct } = require("../../apis/merchant.js");

const PRODUCT_ICONS = {
  poolCue:
    "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png",
  chalk:
    "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png",
  glove:
    "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png",
  cleaner:
    "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png"
};

Page({
  data: {
    statusBarHeight: 20,

    venue: null,
    hallName: "加载中...",
    hallAddress: "",
    hallHours: "",

    inventoryValue: "0.00",
    productCount: "0",

    products: [],
    allProducts: [],
    isLoading: false,
    isEmpty: false,
    page: 1,
    pageSize: 20,
    hasMore: false,

    searchKeyword: "",

    isAddressExpanded: false,

    userAvatar:
      "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png"
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onShow() {
    this.loadVenueInfo();
  },

  async loadVenueInfo() {
    this.setData({ isLoading: true });
    wx.showLoading({ title: "加载中...", mask: true });

    const res = await getMyVenue();
    wx.hideLoading();

    if (res.success && res.data) {
      this.setData({
        venue: res.data,
        hallName: res.data.name,
        hallAddress: res.data.address,
        hallHours: `${res.data.openTime} - ${res.data.closeTime}`
      });
      wx.setStorageSync("merchantInfo", { venueId: res.data.id, hallName: res.data.name });
      this.loadProducts();
    } else {
      wx.showToast({ title: "加载球房信息失败", icon: "none" });
      setTimeout(() => {
        wx.navigateBack();
      }, 2000);
    }
  },

  async loadProducts(keyword = "") {
    const { venue } = this.data;
    if (!venue) return;

    this.setData({ isLoading: true, isEmpty: false });
    wx.showLoading({ title: "加载商品...", mask: true });

    const res = await getProductList(venue.id, {
      page: 1,
      pageSize: 100,
      keyword
    });

    wx.hideLoading();
    this.setData({ isLoading: false });

    if (res.success && res.data) {
      const { list, stats } = res.data;
      const productsWithImages = await this._resolveProductImages(list);
      this.setData({
        products: productsWithImages,
        allProducts: productsWithImages,
        isEmpty: list.length === 0,
        inventoryValue: this.formatPrice(stats.totalValue),
        productCount: String(stats.inStockCount)
      });
    } else {
      this.setData({ products: [], isEmpty: true });
    }
  },

  onSearchInput(e) {
    const { value } = e.detail;
    this.setData({ searchKeyword: value });
    this.loadProducts(value);
  },

  async onToggleProduct(e) {
    const { id } = e.currentTarget.dataset;
    const { products } = this.data;
    const idx = products.findIndex(p => p.id === id);
    if (idx === -1) return;

    const target = products[idx];
    const newInStock = !target.inStock;

    const res = await updateProduct(id, { inStock: newInStock });
    if (res.success) {
      const updated = [...products];
      updated[idx] = { ...target, inStock: newInStock };
      this.setData({ products: updated });
      wx.showToast({
        title: newInStock ? "上架成功" : "下架成功",
        icon: "success"
      });
      // 重新统计
      setTimeout(() => this.loadProducts(this.data.searchKeyword), 500);
    } else {
      wx.showToast({ title: res.error || "操作失败", icon: "none" });
    }
  },

  onEditProduct(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/product-edit/product-edit?id=${id}`
    });
  },

  onAddProduct() {
    wx.navigateTo({
      url: "/pages/product-add/product-add"
    });
  },

  async onDeleteProduct(e) {
    const { id } = e.currentTarget.dataset;
    const res = await wx.showModal({
      title: "确认删除",
      content: "删除后无法恢复，确定要删除该商品吗？",
      confirmText: "删除",
      confirmColor: "#fb5151"
    });

    if (!res.confirm) return;

    wx.showLoading({ title: "删除中...", mask: true });
    const result = await deleteProduct(id);
    wx.hideLoading();

    if (result.success) {
      wx.showToast({ title: "删除成功", icon: "success" });
      this.loadProducts(this.data.searchKeyword);
    } else {
      wx.showToast({ title: result.error || "删除失败", icon: "none" });
    }
  },

  onNotifyTap() {
    wx.showToast({ title: "暂无新通知", icon: "none" });
  },

  onNavHome() {
    wx.switchTab({ url: "/pages/home/home" });
  },

  onNavAudit() {
    wx.showToast({ title: "审核", icon: "none" });
  },

  onNavManage() {
    wx.showToast({ title: "当前页面", icon: "none" });
  },

  onNavProfile() {
    wx.switchTab({ url: "/pages/profile/profile" });
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  },

  onToggleTitle() {
    const { hallName } = this.data;
    if (hallName && hallName.length > 12) {
      wx.showModal({
        title: "球房名称",
        content: hallName,
        showCancel: false,
        confirmText: "知道了"
      });
    }
  },

  onToggleAddress() {
    this.setData({ isAddressExpanded: !this.data.isAddressExpanded });
  },

  async _resolveProductImages(products) {
    if (!products || products.length === 0) return [];

    const imageUrls = products.map(p => {
      if (p.photoUrls && p.photoUrls.length > 0) {
        return p.photoUrls[0];
      }
      return '';
    });

    const validImages = imageUrls.filter(Boolean);
    if (validImages.length === 0) {
      return products.map(p => ({ ...p, img: '' }));
    }

    const resolved = await resolveCloudFileIds(validImages);

    let idx = 0;
    return products.map((p, i) => {
      const img = imageUrls[i] ? resolved[idx++] : '';
      return { ...p, img, stockText: p.isOut ? '已售罄' : '件' };
    });
  },

  onPullDownRefresh() {
    this.loadVenueInfo().finally(() => wx.stopPullDownRefresh());
  },

  formatPrice(val) {
    if (!val && val !== 0) return "0.00";
    return Number(val).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
});
