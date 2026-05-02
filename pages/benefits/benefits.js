const app = getApp();
const { getVenueList } = require("../../apis/user.js");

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
    filteredVenues: []
  },

  onLoad(options) {
    const { statusBarHeight, topBarHeight } = wx.getSystemInfoSync();
    const navHeight = statusBarHeight + 96;
    this.setData({ statusBarHeight, topBarHeight: navHeight });

    const venueId = options.venueId || app.globalData.currentVenueId || "";
    if (venueId) {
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

  async loadData() {
    if (!this.data.venueId) return;

    this.setData({ isLoading: true });
    wx.showLoading({ title: "加载中..." });

    try {
      const res = await wx.cloud.callFunction({
        name: "getBenefitsData",
        data: { venueId: this.data.venueId }
      });

      wx.hideLoading();
      if (!res.result) {
        throw new Error("云函数返回为空");
      }
      const result = res.result;
      if (!result.success) {
        wx.showToast({ title: result.error || "加载失败", icon: "none" });
        this.setData({ isLoading: false });
        return;
      }

      const data = result.data;
      const products = data.productList || [];
      const privileges = data.privilegeList || [];

      const categories = this.data.categories;
      categories[1].count = products.length;
      categories[2].count = privileges.length;
      categories[0].count = products.length + privileges.length;

      const layoutRows = this._buildLayoutRows(products, privileges);

      const cached = wx.getStorageSync('userInfo') || {};
      this.setData({
        venueName: data.venueName || this.data.venueName,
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
    } catch (err) {
      wx.hideLoading();
      console.error("加载福利站数据失败:", err);
      wx.showToast({ title: "网络异常，请重试", icon: "none" });
      this.setData({ isLoading: false });
    }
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
      const res = await getVenueList({});
      wx.hideLoading();
      if (res.success && res.data) {
        const venues = res.data.list || [];
        this.setData({
          venueList: venues,
          filteredVenues: venues,
          venueSearchKeyword: '',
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

  onVenueSearchInput(e) {
    const keyword = e.detail.value.trim().toLowerCase();
    const { venueList } = this.data;
    if (!keyword) {
      this.setData({ venueSearchKeyword: '', filteredVenues: venueList });
    } else {
      const filtered = venueList.filter(v =>
        (v.name || '').toLowerCase().includes(keyword) ||
        (v.address || '').toLowerCase().includes(keyword)
      );
      this.setData({ venueSearchKeyword: keyword, filteredVenues: filtered });
    }
  },

  onVenuePickerItemTap(e) {
    const { id, name, address } = e.currentTarget.dataset;
    this.setData({
      venueId: id,
      venueName: name,
      showVenuePicker: false
    });
    this.loadData();
  },

  onCloseVenuePicker() {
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
    const products = this.data.productList;
    const privileges = this.data.privilegeList;
    
    let filteredProducts = products;
    let filteredPrivileges = privileges;
    
    if (activeCategory === 1) {
      filteredPrivileges = [];
    } else if (activeCategory === 2) {
      filteredProducts = [];
    }
    
    const layoutRows = this._buildLayoutRows(filteredProducts, filteredPrivileges);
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
    wx.showModal({
      title: "确认兑换",
      content: `确定消耗 ${item.points || item.price} 薄荷豆兑换「${name}」吗？`,
      confirmText: "确认兑换",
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
        const data = res.result.data;
        this.setData({
          venuePoints: data.newVenueBeans,
          globalBeans: data.newGlobalBeans,
          totalAvailable: data.newTotalBeans,
          totalEarned: data.totalEarned || this.data.totalEarned
        });

        if (type === "privilege") {
          const privilegeList = this.data.privilegeList.map(p => {
            if (p.id === item.id) {
              return { ...p, canExchange: false };
            }
            return p;
          });
          this.setData({ privilegeList });
          const layoutRows = this._buildLayoutRows(this.data.productList, privilegeList);
          this.setData({ layoutRows });
        } else if (type === "frame") {
          const frameList = this.data.frameList.map(f => {
            if (f.id === item.id) {
              return { ...f, uniqueOwned: true, stock: f.stock - 1 };
            }
            return f;
          });
          this.setData({ frameList });
        } else {
          const layoutRows = this.data.layoutRows.map(row => {
            if (row.type === "pair") {
              const items = row.items.map(p => {
                if (p.id === item.id) {
                  return { ...p, canExchange: false };
                }
                return p;
              });
              return { ...row, items };
            }
            if (row.type === "featured" && row.item.id === item.id) {
              return { ...row, item: { ...row.item, canExchange: false } };
            }
            return row;
          });
          this.setData({ layoutRows });
        }

        wx.showToast({ title: "兑换成功！", icon: "success" });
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
