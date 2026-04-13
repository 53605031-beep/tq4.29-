Page({
  data: {
    currentCategory: 'all',
    categories: [
      { id: 'all', name: '全部商品' },
      { id: 'peripheral', name: '周边礼品' },
      { id: 'course', name: '兴趣课程' },
      { id: 'discount', name: '限时折扣' }
    ],
    currentBilliardRoom: {
      name: '星爵台球俱乐部（五角场店）'
    },
    totalPointsStr: '5,800',
    currentPointsStr: '580',
    productList: [
      {
        id: 1,
        title: '专业碳纤维羽毛球拍',
        description: '轻量化设计，进攻利器',
        pointsStr: '2,400',
        image: '/images/product1.png',
        isHot: true,
        featured: false
      },
      {
        id: 2,
        title: '冥想瑜伽进阶课程',
        description: '名师授课，身心合一',
        pointsStr: '1,200',
        image: '/images/product2.png',
        isHot: false,
        featured: false
      },
      {
        id: 3,
        title: '限定款运动连帽衫',
        description: '约球联名款，独家发售',
        pointsStr: '4,800',
        image: '/images/product3.png',
        isHot: false,
        featured: true
      },
      {
        id: 4,
        title: '智能运动恒温水壶',
        description: '精准控温，长效保温',
        pointsStr: '850',
        image: '/images/product4.png',
        isHot: false,
        featured: false
      },
      {
        id: 5,
        title: '耐磨赛事级足球',
        description: '专业脚感，动力十足',
        pointsStr: '1,580',
        image: '/images/product5.png',
        isHot: false,
        featured: false
      }
    ]
  },

  onLoad() {
    this.loadProducts();
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  loadProducts() {
    // 商品数据已在 data 中定义
  },

  selectVenue() {
    wx.showToast({ title: '选择球房功能开发中', icon: 'none' });
  },

  onCategoryTap(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ currentCategory: id });
  },

  goToProduct(e) {
    wx.showToast({ title: '商品详情开发中', icon: 'none' });
  }
});
