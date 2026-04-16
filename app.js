const { login } = require('./apis/user.js');

App({
  onLaunch() {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloud1-8g68z6qh2f1ad65e',
        traceUser: true,
      });
    }

    // 启动时自动登录
    this.doLogin();
  },

  /**
   * 自动登录
   */
  doLogin() {
    wx.login({
      success: () => {
        // 获取微信用户信息
        wx.getUserProfile({
          desc: '用于完善用户资料',
          success: (res) => {
            const userInfo = res.userInfo;
            login({
              nickName: userInfo.nickName,
              avatarUrl: userInfo.avatarUrl,
              gender: userInfo.gender
            }).then(result => {
              if (result.success) {
                console.log('用户登录成功', result.data.isNew ? '(新用户)' : '(老用户)');
              } else {
                console.error('登录失败:', result.error);
              }
            });
          },
          fail: () => {
            // 用户拒绝授权，也进行匿名登录
            login({}).then(result => {
              if (result.success) {
                console.log('匿名登录成功');
              }
            });
          }
        });
      }
    });
  },

  globalData: {}
});
