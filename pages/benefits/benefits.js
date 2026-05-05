const app = getApp();
const userApi = require("../../apis/user.js");
const { persistCurrentVenue } = require("../../utils/persistCurrentVenue.js");
const { resolveVenuePickerSelection } = require("../../utils/venuePickerSelection.js");
const venuePickerKb = require("../../utils/venuePickerKeyboard.js");

Page({
  data: {
    statusBarHeight: 20,
    topBarHeight: 96,
    userAvatar: "",

    venueId: "",
    venueName: "",
    venuePoints: 0,
    globalBeans: 0,
    totalAvailable: 0,
    totalEarned: 0,

    frameList: [],
    productList: [],
    privilegeList: [],

    layoutRows: [],

    activeCategory: 0,
    categories: [
      { id: "all", label: "全部商品", count: 0 },
      { id: "gift", label: "实物礼品", count: 0 },
      { id: "privilege", label: "特权权益", count: 0 }
    ],

    isLoading: true,
    showBeansDetail: false,

    showVenuePicker: false,
    venueList: [],
    venueSearchKeyword: '',
    venuePickerKbPad: 0,
    filteredVenues: []
  },

  onLoad(options) {
    const { statusBarHeight, topBarHeight } = wx.getSystemInfoSync();
    const navHeight = statusBarHeight + 96;
    this.setData({ statusBarHeight, topBarHeight: navHeight });

    const fromQuery = options.venueId ? String(options.venueId).trim() : "";
    const venueId = fromQuery || app.globalData.currentVenueId || "";
    if (venueId) {
      // 禁止 persistCurrentVenue(id, "")：会把 Storage / globalData / 云库店名清空，导致宝库、小游戏显示「未命名球房」
      this.setData({ venueId });
      this.loadData();
    } else {
      wx.showToast({ title: "请先选择球房", icon: "none" });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }
  },

  onShow() {
    if (this.data.venueId) {
      this.loadData();
    }
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  /**
   * @param {{ fromExchange?: boolean }} [opts]
   * @returns {Promise<boolean>} 是否拉取并写入成功
   */
  async loadData(opts = {}) {
    const fromExchange = opts.fromExchange === true;
    if (!this.data.venueId) return false;

    this.setData({ isLoading: true });
    if (!fromExchange) {
      wx.showLoading({ title: "加载中..." });
    }

    try {
      const res = await wx.cloud.callFunction({
        name: "getBenefitsData",
        data: { venueId: this.data.venueId }
      });

      if (!fromExchange) {
        wx.hideLoading();
      }
      if (!res.result) {
        throw new Error("云函数返回为空");
      }
      const result = res.result;
      if (!result.success) {
        if (!fromExchange) {
          wx.showToast({ title: result.error || "加载失败", icon: "none" });
        }
        this.setData({ isLoading: false });
        return false;
      }

      const data = result.data;
      const products = data.productList || [];
      const privileges = data.privilegeList || [];

      const categories = this.data.categories;
      categories[1].count = products.length;
      categories[2].count = privileges.length;
      categories[0].count = products.length + privileges.length;

      const layoutRows = this._layoutRowsForCategory(this.data.activeCategory, products, privileges);

      const cached = wx.getStorageSync('userInfo') || {};
      const resolvedName = (data.venueName != null && String(data.venueName).trim())
        ? String(data.venueName).trim()
        : this.data.venueName || '';
      this.setData({
        venueName: resolvedName || this.data.venueName,
        venuePoints: data.venueBeans,
        globalBeans: data.globalBeans,
        totalAvailable: data.totalAvailable,
        totalEarned: data.totalEarned,
        frameList: data.frameList || [],
        productList: products,
        privilegeList: privileges,
        layoutRows: layoutRows,
        categories: categories,
        userAvatar: cached.avatarUrl || '',
        isLoading: false
      });
      const vid = this.data.venueId;
      if (vid && resolvedName) {
        persistCurrentVenue(vid, resolvedName).catch(() => {});
      }
      return true;
    } catch (err) {
      if (!fromExchange) {
        wx.hideLoading();
        wx.showToast({ title: "网络异常，请重试", icon: "none" });
      }
      console.error("加载福利站数据失败:", err);
      this.setData({ isLoading: false });
      return false;
    }
  },

  _layoutRowsForCategory(activeCategory, products, privileges) {
    let filteredProducts = products;
    let filteredPrivileges = privileges;
    if (activeCategory === 1) {
      filteredPrivileges = [];
    } else if (activeCategory === 2) {
      filteredProducts = [];
    }
    return this._buildLayoutRows(filteredProducts, filteredPrivileges);
  },

  _buildLayoutRows(products, privileges) {
    const rows = [];
    let rowIndex = 1;

    if (products.length > 0) {
      for (let i = 0; i < products.length; i += 2) {
        if (i + 1 < products.length) {
          rows.push({
            id: `row${rowIndex}`,
            type: "pair",
            items: [products[i], products[i + 1]]
          });
        } else {
          rows.push({
            id: `row${rowIndex}`,
            type: "featured",
            item: products[i]
          });
        }
        rowIndex++;
      }
    }

    privileges.forEach(item => {
      rows.push({
        id: `priv${rowIndex}`,
        type: "privilege",
        item: item
      });
      rowIndex++;
    });

    return rows;
  },

  onBack() {
    wx.navigateBack();
  },

  onVenueTap() {
    this.openVenuePicker();
  },

  async openVenuePicker() {
    wx.showLoading({ title: '加载中...', mask: true });
    try {
      const res = await userApi.loadVenuePickerList({});
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this.setData({
          venueList: venues,
          filteredVenues: venues,
          venueSearchKeyword: '',
          venuePickerKbPad: 0,
          showVenuePicker: true
        });
      } else {
        wx.showToast({ title: '加载球房列表失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('openVenuePicker error:', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  onVenuePickerSearchFocus() {
    venuePickerKb.onVenuePickerSearchFocus(this);
  },

  onVenuePickerSearchBlur() {
    venuePickerKb.onVenuePickerSearchBlur(this);
  },

  onVenueSearchInput(e) {
    const raw = e.detail.value != null ? String(e.detail.value) : '';
    this.setData({ venueSearchKeyword: raw });
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    this._venueSearchTimer = setTimeout(() => {
      this.reloadBenefitsVenuePickerList();
    }, 320);
  },

  async reloadBenefitsVenuePickerList() {
    if (!this.data.showVenuePicker) return;
    const kw = (this.data.venueSearchKeyword || '').trim();
    try {
      wx.showLoading({ title: '加载中...', mask: true });
      const res = await userApi.loadVenuePickerList({ keyword: kw });
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this.setData({ venueList: venues, filteredVenues: venues });
      } else {
        wx.showToast({ title: res.error || '加载失败', icon: 'none' });
        this.setData({ venueList: [], filteredVenues: [] });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('reloadBenefitsVenuePickerList', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  async onVenuePickerItemTap(e) {
    const { id, name } = resolveVenuePickerSelection(e, this.data.filteredVenues);
    if (!id) return;
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    venuePickerKb.onVenuePickerSearchBlur(this);
    await persistCurrentVenue(id, name || "");
    this.setData({
      venueId: id,
      venueName: name,
      showVenuePicker: false
    });
    this.loadData();
  },

  onCloseVenuePicker() {
    if (this._venueSearchTimer) clearTimeout(this._venueSearchTimer);
    venuePickerKb.onVenuePickerSearchBlur(this);
    this.setData({ showVenuePicker: false });
  },

  onShowBeansDetail() {
    this.selectComponent('#beansModal').loadDetail();
    this.setData({ showBeansDetail: true });
  },

  onCloseBeansDetail() {
    this.setData({ showBeansDetail: false });
  },

  onCategoryTap(e) {
    const { index } = e.currentTarget.dataset;
    const activeCategory = Number(index);
    const layoutRows = this._layoutRowsForCategory(
      activeCategory,
      this.data.productList,
      this.data.privilegeList
    );
    this.setData({ activeCategory, layoutRows });
  },

  onFrameTap(e) {
    const { id } = e.currentTarget.dataset;
    const frame = this.data.frameList.find(f => f.id === id);
    if (!frame) return;
    if (frame.uniqueOwned) {
      wx.showToast({ title: "您已拥有该相框", icon: "none" });
      return;
    }
    if (frame.stock === 0) {
      wx.showToast({ title: "该相框已兑完", icon: "none" });
      return;
    }
    if (this.data.totalAvailable < frame.price) {
      wx.showToast({ title: "薄荷豆不足", icon: "none" });
      return;
    }
    this.confirmExchange("frame", frame);
  },

  onProductTap(e) {
    const { id } = e.currentTarget.dataset;
    const allProducts = this.data.layoutRows
      .filter(row => row.type === "pair")
      .flatMap(row => row.items);
    const product = allProducts.find(p => p.id === id);
    if (!product) return;
    if (!product.canExchange) {
      wx.showToast({ title: "薄荷豆不足", icon: "none" });
      return;
    }
    this.confirmExchange("product", product);
  },

  onFeaturedExchange(e) {
    const { id } = e.currentTarget.dataset;
    const featured = this.data.layoutRows.find(row => row.type === "featured");
    if (!featured || featured.item.id !== id) return;
    if (!featured.item.canExchange) {
      wx.showToast({ title: "薄荷豆不足", icon: "none" });
      return;
    }
    this.confirmExchange("product", featured.item);
  },

  onPrivilegeTap(e) {
    const { id } = e.currentTarget.dataset;
    const privilege = this.data.privilegeList.find(p => p.id === id);
    if (!privilege) return;
    if (!privilege.canExchange) {
      wx.showToast({ title: "薄荷豆不足", icon: "none" });
      return;
    }
    this.confirmExchange("privilege", privilege);
  },

  confirmExchange(type, item) {
    const name = item.name || item.title;
    const cost = item.points || item.price;
    wx.showModal({
      title: "兑换前必读",
      content:
        `【重要】兑换前务必先与店长确认：商品是否仍有库存、是否可兑、以及到店领取方式。请勿在未与店长沟通的情况下直接兑换。\n\n将消耗 ${cost} 薄荷豆兑换「${name}」。点击下方「确认兑换」即表示您已与店长沟通完毕。`,
      confirmText: "确认兑换",
      cancelText: "稍后再说",
      confirmColor: "#2b66c4",
      success: (res) => {
        if (res.confirm) {
          this.doExchange(type, item);
        }
      }
    });
  },

  async doExchange(type, item) {
    wx.showLoading({ title: "兑换中..." });
    try {
      let itemType = "product";
      if (type === "frame") itemType = "frame";
      else if (type === "privilege") itemType = "privilege";

      const res = await wx.cloud.callFunction({
        name: "exchangeProduct",
        data: {
          itemType: itemType,
          itemId: item.id,
          itemPrice: item.points || item.price,
          venueId: this.data.venueId
        }
      });
      wx.hideLoading();
      if (!res.result) {
        throw new Error("云函数返回为空");
      }
      if (res.result.success) {
        const refreshed = await this.loadData({ fromExchange: true });
        if (!refreshed && res.result.data) {
          const d = res.result.data;
          this.setData({
            venuePoints: d.newVenueBeans,
            globalBeans: d.newGlobalBeans,
            totalAvailable: d.newTotalBeans,
            totalEarned: d.totalEarned || this.data.totalEarned
          });
        }
        wx.showToast({
          title: refreshed ? "兑换成功！" : "兑换成功，列表未刷新，请稍后重新进入本页",
          icon: refreshed ? "success" : "none"
        });
      } else {
        wx.showToast({ title: res.result.error || "兑换失败", icon: "none" });
      }
    } catch (err) {
      wx.hideLoading();
      console.error("兑换异常:", err);
      wx.showToast({ title: "网络异常，请重试", icon: "none" });
    }
  }
});
