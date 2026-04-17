const notificationAPI = require('../../apis/notification.js');

Component({
  properties: {
    // 是否显示横幅
    visible: {
      type: Boolean,
      value: false
    },
    // 自定义消息文本
    message: {
      type: String,
      value: ''
    },
    // 页面类型：merchant（商家端）、user（用户端）
    pageType: {
      type: String,
      value: 'merchant'
    }
  },

  data: {
    unreadCount: 0,
    displayMessage: ''
  },

  lifetimes: {
    attached() {
      this.getUnreadCount();
    }
  },

  pageLifetimes: {
    show() {
      this.getUnreadCount();
    }
  },

  methods: {
    // 获取未读消息数量
    async getUnreadCount() {
      try {
        const res = await notificationAPI.getUnreadCount();
        if (res.success) {
          const count = res.data.count;
          this.setData({
            unreadCount: count
          });
          this.updateDisplayMessage(count);
        }
      } catch (e) {
        console.error('获取未读数失败', e);
      }
    },

    // 更新显示文案
    updateDisplayMessage(count) {
      let message = '';
      if (this.properties.message) {
        message = this.properties.message;
      } else if (count > 0) {
        message = `您有 ${count} 条新消息`;
      }
      this.setData({
        displayMessage: message
      });
      // 触发属性更新事件
      this.triggerEvent('countUpdate', { count });
    },

    // 点击横幅
    onTapNotification() {
      wx.navigateTo({
        url: '/pages/notification-list/notification-list'
      });
    }
  }
});
