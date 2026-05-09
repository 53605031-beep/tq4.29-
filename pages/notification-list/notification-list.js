const { getNotifications, markNotificationRead } = require('../../apis/notification.js');

Page({
  data: {
    isLoading: false,
    notificationList: [],
    total: 0,
    page: 1,
    pageSize: 20,
    hasMore: true,
    isEmpty: false,
    loadError: false
  },

  onLoad() {
    wx.setNavigationBarTitle({ title: '消息通知' });
  },

  onShow() {
    this.setData({ page: 1, notificationList: [], loadError: false, isEmpty: false });
    this.loadNotifications(true);
  },

  async loadNotifications(refresh = false) {
    if (this.data.isLoading) return;
    if (!refresh && !this.data.hasMore) return;

    this.setData({ isLoading: true });

    try {
      const page = refresh ? 1 : this.data.page;
      const pageSize = this.data.pageSize;
      const res = await getNotifications(page, pageSize);

      if (res.success && res.data) {
        const list = res.data.list || [];
        const formatted = list.map(item => {
          let iconType = 'notifications';
          let iconColor = '#135da0';

          if (item.type === 'review_approve') {
            iconType = 'check_circle';
            iconColor = '#1e692c';
          } else if (item.type === 'review_reject') {
            iconType = 'cancel';
            iconColor = '#b31b25';
          } else if (item.type === 'chat_message') {
            iconType = 'chat';
            iconColor = '#964300';
          }

          const time = this.formatTime(item.createdAt);
          const isNew = !item.isRead;

          return {
            ...item,
            iconType,
            iconColor,
            time,
            isNew
          };
        });

        const mergedList = this.mergeNotifications(formatted);

        if (refresh) {
          this.setData({
            notificationList: mergedList,
            total: mergedList.length,
            page: 2,
            hasMore: list.length >= pageSize,
            isEmpty: mergedList.length === 0
          });
        } else {
          const allNotifications = [...this.data.notificationList, ...mergedList];
          this.setData({
            notificationList: this.mergeNotifications(allNotifications),
            page: page + 1,
            hasMore: list.length >= pageSize
          });
        }
      } else {
        const msg = res.error || '获取通知失败';
        if (refresh && this.data.notificationList.length === 0) {
          this.setData({ loadError: true, isEmpty: false });
        }
        wx.showToast({ title: msg, icon: 'none' });
      }
    } catch (e) {
      console.error('获取通知失败:', e);
      if (refresh && this.data.notificationList.length === 0) {
        this.setData({ loadError: true, isEmpty: false });
      }
      wx.showToast({ title: '加载失败，请下拉刷新重试', icon: 'none' });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  mergeNotifications(list) {
    const grouped = {};
    list.forEach(item => {
      if (item.type === 'chat_message') {
        const senderName = this.extractSenderName(item.content);
        const matchId = item.relatedId || '';
        const key = `chat_${senderName}_${matchId}`;

        if (!grouped[key]) {
          grouped[key] = item;
        } else {
          const existing = grouped[key];
          const isNewer = this.isNewer(item, existing);
          if (isNewer || existing.isRead) {
            grouped[key] = item;
          }
        }
      } else {
        grouped[`other_${item._id || item.id}`] = item;
      }
    });

    return Object.values(grouped).sort((a, b) => {
      const timeA = new Date((a.createdAt && a.createdAt.$date) || a.createdAt).getTime();
      const timeB = new Date((b.createdAt && b.createdAt.$date) || b.createdAt).getTime();
      return timeB - timeA;
    });
  },

  isNewer(itemA, itemB) {
    const timeA = new Date((itemA.createdAt && itemA.createdAt.$date) || itemA.createdAt).getTime();
    const timeB = new Date((itemB.createdAt && itemB.createdAt.$date) || itemB.createdAt).getTime();
    return timeA > timeB;
  },

  extractSenderName(content) {
    if (!content) return '';
    const match = content.match(/^(.+?)[：:]/);
    if (match && match[1]) {
      return match[1];
    }
    return content;
  },

  formatTime(serverDate) {
    if (!serverDate) return '';
    let ms;
    if (typeof serverDate === 'object') {
      if (serverDate.$date) {
        ms = new Date(serverDate.$date).getTime();
      } else if (serverDate.getTime) {
        ms = serverDate.getTime();
      } else {
        ms = Date.now();
      }
    } else {
      ms = new Date(serverDate).getTime();
    }
    if (isNaN(ms)) return '';
    const date = new Date(ms);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  },

  onNotificationTap(e) {
    const { item } = e.currentTarget.dataset;
    if (!item) return;

    // 标记已读
    const itemId = item._id || item.id;
    this.markAsRead(itemId);

    // 根据类型跳转
    if (item.type === 'review_approve') {
      if (item.relatedType === 'merchant_application' || item.relatedType === 'venue_application') {
        wx.navigateTo({
          url: `/package-merchant/merchant-dashboard/merchant-dashboard`
        });
      }
    } else if (item.type === 'review_reject') {
    } else if (item.type === 'chat_message') {
      wx.navigateTo({
        url: `/pages/chat-dialog/chat-dialog?matchId=${item.relatedId}`
      });
    } else if (item.type === 'system') {
      wx.navigateTo({
        url: `/pages/notice-detail/notice-detail?id=${item.relatedId}`
      });
    }
  },

  async markAsRead(id) {
    if (!id) return;
    // 更新本地状态
    const list = this.data.notificationList.map(item => {
      const itemId = item._id || item.id;
      if (itemId === id) {
        return { ...item, isRead: true, isNew: false };
      }
      return item;
    });
    this.setData({ notificationList: list });

    // 调用云函数标记已读
    try {
      await markNotificationRead(id);
    } catch (e) {
      console.error('标记已读失败:', e);
    }
  },

  onNotificationLongPress(e) {
    const { item } = e.currentTarget.dataset;
    if (!item) return;

    wx.showActionSheet({
      itemList: ['删除通知'],
      itemColor: '#b31b25',
      success: (res) => {
        if (res.tapIndex === 0) {
          this.deleteNotification(item);
        }
      }
    });
  },

  async deleteNotification(item) {
    wx.showLoading({ title: '删除中...', mask: true });

    try {
      const itemId = item._id || item.id;
      if (!itemId) {
        wx.hideLoading();
        wx.showToast({ title: '删除失败', icon: 'none' });
        return;
      }

      const { deleteNotification } = require('../../apis/notification.js');
      const res = await deleteNotification(itemId);

      if (res.success) {
        wx.showToast({ title: '已删除', icon: 'success' });
        this.setData({
          notificationList: this.data.notificationList.filter(n => (n._id || n.id) !== itemId),
          total: this.data.total - 1
        });
      } else {
        wx.showToast({ title: res.error || '删除失败', icon: 'none' });
      }
    } catch (e) {
      console.error('删除通知失败:', e);
      wx.showToast({ title: '删除失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  onPullDownRefresh() {
    this.setData({ page: 1, notificationList: [], loadError: false, isEmpty: false });
    this.loadNotifications(true).finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  onReachBottom() {
    this.loadNotifications(false);
  }
});
