Page({
  data: {
    productList: [
      {
        id: 1,
        name: '星爵定制枫木球杆',
        price: '12,000',
        stock: 12,
        category: '球杆器材',
        onSale: true,
        image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBvUXRWpDOnVz5w3poSa7l2gJloh60gPYzle85qvojt3u7XVsNABnu6QwAKx8nzx7dEo4LYADr-O5vQkSGHM1OUeR0aNVBoQZKE8ztweFTpY8ccpFogOeDOpgd_qk650Rv3yBWsao2CUYFPS9yGbnfL7GBrsuMgx3ncXtWKuj4LOUS7Qble-wKXGBGbtg76g2FseBxO3BksTpL5G54YUEY_XFqdW1_p4lUcoST60og8pbTBhiojxgWuH6fDev5B8xeAsyV3MCKFIU7h'
      },
      {
        id: 2,
        name: '专业级防滑巧克粉',
        price: '500',
        stock: 150,
        category: '消耗配件',
        onSale: true,
        image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDM44EZyDYSrtcjhX2EnM_JsddzOVVNVl97ajsKggXvjCTfAar0ieV79TD51rjerxDkwtwQH_GKFdQ5fCL6XG2lXrXKoJh6LCbmrY8oc2Q2gYsc7vtVhdKM5W5f7_QVRETn0qI0sXy06BJJ9RySMsPWmkBej6cBlvvOfEMWmruZ-X_rBEfaJDGuAPY_UgnJNghSkt9c5j6eel28bsaLOLCn7Bc-h04mx8WQjHhKX48AJsAj-NPAVqoaJh5vzj_bVn8xIFMYky-NahI-'
      },
      {
        id: 3,
        name: '三指透气专业手套',
        price: '1,800',
        stock: 0,
        category: '缺货',
        onSale: false,
        image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD_FhLmCuCYC79iBaWCjNhGALFYOLTwHKDLfPBNIUhA5C8fYJytcKsWuEv2RDH52VMizgwE3L582_ar1Oi0XLmMSkbHrUkRBQByPI1bKD-0zQlaxKwsxV5ibwB1ZiTHslDTY8VtUOW4H1DT3fZ_NfIvHKWJxouwNe0F37DIi2TWFbULJ8aO3sUR16A3hAP7LPZ5Mhnz8UcCYxg3Lu9nt5D5Ev4Ie6ghRODsnTuO23Gs6K1KtXBA_MK6t6dbXMYBhHenwPZ80wJIcZYE'
      },
      {
        id: 4,
        name: '纳米级球体清洗液',
        price: '2,500',
        stock: 42,
        category: '护理用品',
        onSale: true,
        image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA6kKyWWu8KNj4b_tfvHTRI55bMZ5PCE2dLOwxJP-UKw3p1OrQ1injHkyvIK4hHXmfJWqIGEMtnW2vfxvrOroWsPwYL-EA_XqHRsqpxODf68XiKSgFckBnFDw2nT1tjK48TIThOnsafN5x3YYsNVIcrGaw5ZMBDsIXq7Oo5DIzF7Sa_GoK5BWVIrflLnOzuIvKsBxe_L6nkb5s3HYuFUW5K4qCQoeJtn8ach1FzgzPmEwFFzGyu89Nub0lBRK4s5wg5OxMuiyIlUX7d'
      }
    ]
  },

  onLoad() {
    this.loadProductList();
  },

  loadProductList() {
    // 实际项目中调用接口获取商品列表
    // const res = await fetch('/apis/merchant/product/list');
  },

  onSwitchChange(e) {
    const { id } = e.currentTarget.dataset;
    const { value } = e.detail;
    const productList = this.data.productList.map(item => {
      if (item.id === id) {
        return { ...item, onSale: value };
      }
      return item;
    });
    this.setData({ productList });
    // 实际项目中调用接口更新上下架状态
    // await fetch('/apis/merchant/product/switch', { id, onSale: value });
  },

  onEditProduct(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/product-edit/product-edit?id=${id}`
    });
  },

  onAddProduct() {
    wx.navigateTo({
      url: '/pages/product-edit/product-edit'
    });
  },

  onSearch(e) {
    const { value } = e.detail;
    // 实际项目中调用接口搜索商品
    // const res = await fetch('/apis/merchant/product/search', { keyword: value });
  }
});
