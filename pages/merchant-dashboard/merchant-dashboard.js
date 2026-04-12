const { getNavLayout } = require("../../utils/system.js");

const PRODUCT_ICONS = {
  poolCue:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuBvUXRWpDOnVz5w3poSa7l2gJloh60gPYzle85qvojt3u7XVsNABnu6QwAKx8nzx7dEo4LYADr-O5vQkSGHM1OUeR0aNVBoQZKE8ztweFTpY8ccpFogOeDOpgd_qk650Rv3yBWsao2CUYFPS9yGbnfL7GBrsuMgx3ncXtWKuj4LOUS7Qble-wKXGBGbtg76g2FseBxO3BksTpL5G54YUEY_XFqdW1_p4lUcoST60og8pbTBhiojxgWuH6fDev5B8xeAsyV3MCKFIU7h",
  chalk:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuDM44EZyDYSrtcjhX2EnM_JsddzOVVNVl97ajsKggXvjCTfAar0ieV79TD51rjerxDkwtwQH_GKFdQ5fCL6XG2lXrXKoJh6LCbmrY8oc2Q2gYsc7vtVhdKM5W5f7_QVRETn0qI0sXy06BJJ9RySMsPWmkBej6cBlvvOfEMWmruZ-X_rBEfaJDGuAPY_UgnJNghSkt9c5j6eel28bsaLOLCn7Bc-h04mx8WQjHhKX48AJsAj-NPAVqoaJh5vzj_bVn8xIFMYky-NahI-",
  glove:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuD_FhLmCuCYC79iBaWCjNhGALFYOLTwHKDLfPBNIUhA5C8fYJytcKsWuEv2RDH52VMizgwE3L582_ar1Oi0XLmMSkbHrUkRBQByPI1bKD-0zQlaxKwsxV5ibwB1ZiTHslDTY8VtUOW4H1DT3fZ_NfIvHKWJxouwNe0F37DIi2TWFbULJ8aO3sUR16A3hAP7LPZ5Mhnz8UcCYxg3Lu9nt5D5Ev4Ie6ghRODsnTuO23Gs6K1KtXBA_MK6t6dbXMYBhHenwPZ80wJIcZYE",
  cleaner:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuA6kKyWWu8KNj4b_tfvHTRI55bMZ5PCE2dLOwxJP-UKw3p1OrQ1injHkyvIK4hHXmfJWqIGEMtnW2vfxvrOroWsPwYL-EA_XqHRsqpxODf68XiKSgFckBnFDw2nT1tjK48TIThOnsafN5x3YYsNVIcrGaw5ZMBDsIXq7Oo5DIzF7Sa_GoK5BWVIrflLnOzuIvKsBxe_L6nkb5s3HYuFUW5K4qCQoeJtn8ach1FzgzPmEwFFzGyu89Nub0lBRK4s5wg5OxMuiyIlUX7d"
};

Page({
  data: {
    statusBarHeight: 20,

    hallName: "星爵台球竞技馆",
    hallAddress: "朝阳区工体北路11号 3层",
    hallHours: "10:00 - 02:00",

    inventoryValue: "42,850.00",
    productCount: "24",

    products: [
      {
        id: "p1",
        name: "星爵定制枫木球杆",
        price: "12,000",
        category: "球杆器材",
        stock: 12,
        stockText: "件",
        inStock: true,
        isOut: false,
        img: PRODUCT_ICONS.poolCue
      },
      {
        id: "p2",
        name: "专业级防滑巧克粉",
        price: "500",
        category: "消耗配件",
        stock: 150,
        stockText: "件",
        inStock: true,
        isOut: false,
        img: PRODUCT_ICONS.chalk
      },
      {
        id: "p3",
        name: "三指透气专业手套",
        price: "1,800",
        category: "缺货",
        stock: 0,
        stockText: "件",
        inStock: false,
        isOut: true,
        img: PRODUCT_ICONS.glove
      },
      {
        id: "p4",
        name: "纳米级球体清洗液",
        price: "2,500",
        category: "护理用品",
        stock: 42,
        stockText: "件",
        inStock: true,
        isOut: false,
        img: PRODUCT_ICONS.cleaner
      }
    ],

    userAvatar:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBlT4S32SCNlopIn-MzxQ6xZxNW_HOFQzBYBkqmnzque8Rj4ogzZzVAeWZ5H-1yLjzwmVP06HNQFOrUfMzCw4gXaY8sIOAC-s22mSH15UeqsKxHZuwOznbeWWIbdYVUixEvGPKi3yO8gDIfnA7MmlcsY9f8BkwyyFnvRegBqsFDp758Af8yMKvFtpDpM2QQkooWsSbFRhDgt-6xls-5OvHpthp8kM4oSk649xj7iJo-tJsXacq00ujs5fe6p7w6j0amEmNksGxSz8i6"
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    const merchantInfo = wx.getStorageSync("merchantInfo");
    if (merchantInfo && merchantInfo.hallName) {
      this.setData({
        hallName: merchantInfo.hallName,
        hallAddress: merchantInfo.address || "",
        hallHours: merchantInfo.hours || "10:00 - 02:00"
      });
    }
  },

  onNotifyTap() {
    wx.showToast({ title: "暂无新通知", icon: "none" });
  },

  onEditProduct(e) {
    const { id } = e.currentTarget.dataset;
    wx.showToast({ title: `编辑商品 ID: ${id}`, icon: "none" });
  },

  onToggleProduct(e) {
    const { id } = e.currentTarget.dataset;
    const { products } = this.data;
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return;
    const target = products[idx];
    const updated = target.inStock;
    products[idx] = { ...target, inStock: !updated };
    this.setData({ products });
  },

  onAddProduct() {
    wx.showToast({ title: "新增商品", icon: "none" });
  },

  onSearchInput(e) {
    const { value } = e.detail.value;
    wx.showToast({ title: `搜索: ${value}`, icon: "none" });
  },

  onNavHome() {
    wx.switchTab({ url: "/pages/home/home" });
  },

  onNavAudit() {
    wx.showToast({ title: "审核", icon: "none" });
  },

  onNavManage() {
    wx.showToast({ title: "管理", icon: "none" });
  },

  onNavProfile() {
    wx.switchTab({ url: "/pages/profile/profile" });
  },

  onBack() {
    wx.navigateBack({ fail: () => {} });
  }
});
