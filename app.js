App({
  onLaunch() {
    // 初始化用户信息，默认角色为普通用户
    const userInfo = wx.getStorageSync("userInfo");
    if (!userInfo) {
      wx.setStorageSync("userInfo", { role: "user" });
    }
  },
  globalData: {}
});
