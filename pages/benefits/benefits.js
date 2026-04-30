const app = getApp();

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
    layoutRows: [],

    activeCategory: 0,
    categories: [
      { id: "all", label: "全部商品", count: 0 },
      { id: "gift", label: "周边礼品", count: 0 },
      { id: "sale", label: "限时折扣", count: 0 },
      { id: "frame", label: "限量相框", count: 0 }
    ],

    isLoading: true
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

  loadData() {
    if (!this.data.venueId) return;

    this.setData({ isLoading: true });
    wx.showLoading({ title: "加载中..." });

    wx.cloud.callFunction({
      name: "getBenefitsData",
      data: { venueId: this.data.venueId }
    }).then(res => {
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
      const productList = data.productList || [];

      const layoutRows = [];
      let rowIndex = 1;

      for (let i = 0; i < productList.length; i += 2) {
        if (i + 1 < productList.length) {
          layoutRows.push({
            id: `row${rowIndex}`,
            type: "pair",
            items: [productList[i], productList[i + 1]]
          });
        } else {
          layoutRows.push({
            id: `row${rowIndex}`,
            type: "featured",
            item: productList[i]
          });
        }
        rowIndex++;
      }

      const categories = this.data.categories;
      categories[0].count = productList.length;
      categories[3].count = data.frameList ? data.frameList.length : 0;

      const cached = wx.getStorageSync('userInfo') || {};
      this.setData({
        venueName: data.venueName || this.data.venueName,
        venuePoints: data.venueBeans,
        globalBeans: data.globalBeans,
        totalAvailable: data.totalAvailable,
        totalEarned: data.totalEarned,
        frameList: data.frameList || [],
        layoutRows: layoutRows,
        categories: categories,
        userAvatar: cached.avatarUrl || '',
        isLoading: false
      });
    }).catch(err => {
      wx.hideLoading();
      console.error("加载福利站数据失败:", err);
      wx.showToast({ title: "网络异常，请重试", icon: "none" });
      this.setData({ isLoading: false });
    });
  },

  onBack() {
    wx.navigateBack();
  },

  onVenueTap() {
    wx.navigateTo({
      url: "/pages/venue-select/venue-select?scene=benefits"
    });
  },

  onCategoryTap(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ activeCategory: Number(index) });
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
    this.confirmExchange("featured", featured.item);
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
      const itemType = type === "frame" ? "frame" : "product";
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

        if (itemType === "frame") {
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
