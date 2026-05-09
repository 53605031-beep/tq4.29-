Component({
  properties: {
    visible: { type: Boolean, value: false }
  },

  data: {
    totalBeans: 0,
    globalBeans: 0,
    venueDetails: []
  },

  methods: {
    async loadDetail() {
      wx.showLoading({ title: "加载中..." });
      try {
        const res = await wx.cloud.callFunction({
          name: "getUserVenueBeans",
          data: {}
        });
        wx.hideLoading();
        if (res.result && res.result.success) {
          this.setData({
            totalBeans: res.result.data.totalBeans || 0,
            globalBeans: res.result.data.globalBeans || 0,
            venueDetails: res.result.data.venueDetails || []
          });
        } else {
          wx.showToast({ title: (res.result && res.result.error) || "加载失败", icon: "none" });
        }
      } catch (e) {
        wx.hideLoading();
        console.error("加载薄荷豆明细失败:", e);
        wx.showToast({ title: "网络异常", icon: "none" });
      }
    },

    onClose() {
      this.triggerEvent("close");
    },

    stopPropagation() {}
  }
});
