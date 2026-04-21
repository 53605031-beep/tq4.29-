const { login, recordAppLaunch } = require('./apis/user.js');

App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloud1-8g68z6qh2f1ad65e',
        traceUser: true,
      });
    }

    this.autoLogin();
    this.recordLaunch();
  },

  autoLogin() {
    const nickName = '球友' + Math.floor(1000 + Math.random() * 9000);
    console.log('开始自动登录，随机昵称:', nickName);
    
    login({ nickName, avatarUrl: '', gender: 0 })
      .then(result => {
        console.log('登录结果:', JSON.stringify(result));
        if (result.success) {
          const userInfo = wx.getStorageSync('userInfo');
          console.log('保存的用户信息:', JSON.stringify(userInfo));
        } else {
          console.error('登录失败:', result.error);
        }
      })
      .catch(e => {
        console.error('登录异常:', e);
      });
  },

  recordLaunch() {
    recordAppLaunch().catch(e => {
      console.error('记录启动失败:', e);
    });
  },

  globalData: {}
});
