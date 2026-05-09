const { getNavLayout } = require("../../utils/system.js");
const gameApi = require('../../apis/game.js');

Page({
  data: {
    statusBarHeight: 20,

    matchId: '',

    chatUser: {
      id: '',
      name: '加载中...',
      avatar: '/images/avatar-placeholder-1.svg',
      status: 'online'
    },

    matchInfo: {
      venueName: '加载中...',
      dateTime: '',
      format: ''
    },

    timeStamp: '',
    messages: [],
    inputValue: '',
    isSending: false,
    scrollToId: '',
    scrollTimer: null,

    lastMessageCount: 0,
    pollingTimer: null,
    pollingInterval: 1000,
    isActive: false,

    quickPhrases: ['好的', '稍等', '马上到', '几点见？', 'OK', '到了'],

    isLoadingMatchInfo: true
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchInfo(options.matchId);
      this.loadChatHistory(options.matchId);
    }
    this.setData({ isActive: true });
  },

  onShow() {
    this.setData({ isActive: true });
    this.startPolling();
  },

  onHide() {
    this.setData({ isActive: false });
    this.startBackgroundPolling();
    this._clearScrollTimer();
  },

  onUnload() {
    this.setData({ isActive: false });
    this.stopPolling();
    this._clearScrollTimer();
  },

  async loadMatchInfo(matchId) {
    wx.showLoading({ title: '加载中', mask: true });

    try {
      const res = await gameApi.getMatchDetail(matchId);
      if (!res.success) {
        wx.showToast({ title: res.error || '加载失败', icon: 'none' });
        this.setData({ isLoadingMatchInfo: false });
        return;
      }

      const detail = res.data;
      const players = detail.players || [];
      const cachedUser = wx.getStorageSync('userInfo');
      const myOpenId = (cachedUser && cachedUser.userId) || '';

      const otherPlayer = players.find(p => p.id !== myOpenId) || players[0] || {};

      this.setData({
        chatUser: {
          id: otherPlayer.id || '',
          name: otherPlayer.name || '对方',
          avatar: otherPlayer.avatar || '/images/avatar-placeholder-1.svg',
          status: 'online'
        },
        matchInfo: {
          venueName: detail.venueName || '',
          dateTime: detail.startTime || '',
          format: detail.format || ''
        },
        isLoadingMatchInfo: false
      });
    } catch (err) {
      console.error('加载球局信息失败:', err);
      wx.showToast({ title: '加载失败，请重试', icon: 'none' });
      this.setData({ isLoadingMatchInfo: false });
    } finally {
      wx.hideLoading();
    }
  },

  async loadChatHistory(matchId) {
    wx.showLoading({ title: '加载中...', mask: true });

    try {
      const res = await gameApi.getChatHistory(matchId);

      if (res.success) {
        const msgs = res.data || [];
        const now = new Date();
        this.setData({
          messages: msgs,
          timeStamp: `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`,
          lastMessageCount: msgs.length
        });
        this.scrollToBottom();
      }
    } catch (err) {
      console.error('加载聊天历史失败:', err);
      wx.showToast({ title: '加载失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  startPolling() {
    this.stopPolling();
    this.pollingTimer = setInterval(() => {
      this.refreshMessages();
    }, this.data.pollingInterval);
  },

  startBackgroundPolling() {
    this.stopPolling();
    this.pollingTimer = setInterval(() => {
      this.refreshMessages();
    }, 8000);
  },

  stopPolling() {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
  },

  async refreshMessages() {
    if (!this.data.matchId) return;

    try {
      const res = await gameApi.getChatHistory(this.data.matchId);
      if (res.success) {
        const newMsgs = res.data ? res.data : [];
        if (newMsgs.length !== this.data.lastMessageCount) {
          this.setData({
            messages: newMsgs,
            lastMessageCount: newMsgs.length
          });
          this.scrollToBottom();
        }
      }
    } catch (err) {
      console.error('轮询消息失败:', err);
    }
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: '/pages/home/home' });
      }
    });
  },

  onInfo() {
    const { matchId } = this.data;
    if (matchId) {
      wx.navigateTo({
        url: `/pages/match-waiting/match-waiting?matchId=${matchId}`
      });
    }
  },

  onScrollUpper() {
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value });
  },

  async onSend() {
    if (this.data.isSending) return;

    const content = this.data.inputValue.trim();
    if (!content) return;

    const { matchId } = this.data;
    if (!matchId) return;

    const tempId = 'tmp_' + Date.now();
    const sendUser = wx.getStorageSync('userInfo');
    const newMessage = {
      id: tempId,
      type: 'user',
      avatar: (sendUser && sendUser.avatarUrl) || '/images/avatar-placeholder-2.svg',
      content: content
    };

    this.setData({
      messages: [...this.data.messages, newMessage],
      inputValue: '',
      isSending: true,
      lastMessageCount: this.data.lastMessageCount + 1
    });

    this.scrollToBottom();

    try {
      const res = await gameApi.sendMessage(matchId, content);

      const msgs = [...this.data.messages];
      const tempIndex = msgs.findIndex(m => m.id === tempId);

      if (res.success) {
        if (tempIndex !== -1) {
          msgs[tempIndex] = { ...res.data, id: res.data.id || tempId };
        }
        this.setData({ messages: msgs, isSending: false });
      } else {
        if (tempIndex !== -1) {
          msgs[tempIndex] = { ...msgs[tempIndex], failed: true };
        }
        this.setData({ messages: msgs, isSending: false });
        wx.showToast({ title: res.error || '发送失败', icon: 'none' });
      }

      this.scrollToBottom();
    } catch (err) {
      console.error('发送消息异常:', err);
      const msgs = [...this.data.messages];
      const tempIndex = msgs.findIndex(m => m.id === tempId);
      if (tempIndex !== -1) {
        msgs[tempIndex] = { ...msgs[tempIndex], failed: true };
      }
      this.setData({ messages: msgs, isSending: false });
      wx.showToast({ title: '发送失败，请重试', icon: 'none' });
    }
  },

  scrollToBottom() {
    if (this.scrollTimer) clearTimeout(this.scrollTimer);
    this.scrollTimer = setTimeout(() => {
      this.setData({ scrollToId: 'msg-bottom' });
    }, 150);
  },

  onAddFile() {
    wx.chooseMessageFile({
      count: 1,
      success: () => {
        wx.showToast({ title: '文件功能暂未开放', icon: 'none' });
      }
    });
  },

  onVoice() {
    wx.showToast({ title: '语音功能暂未开放', icon: 'none' });
  },

  onQuickPhrase(e) {
    const phrase = e.currentTarget.dataset.phrase;
    if (!phrase) return;
    this.setData({ inputValue: phrase });
    this.onSend();
  },

  _clearScrollTimer() {
    if (this.scrollTimer) {
      clearTimeout(this.scrollTimer);
      this.scrollTimer = null;
    }
  },

  onSaveChat() {
    const msgs = this.data.messages;
    if (!msgs || msgs.length === 0) {
      wx.showToast({ title: '暂无聊天记录', icon: 'none' });
      return;
    }

    const today = new Date();
    const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;
    const lines = [`【${this.data.chatUser.name}】的聊天记录 · ${dateStr}`, ''];

    msgs.forEach(msg => {
      const name = msg.type === 'user' ? '我' : msg.senderName;
      const time = this.formatTime(msg.createdAt);
      lines.push(`${name} [${time}]`);
      lines.push(msg.content);
      lines.push('');
    });

    const text = lines.join('\n');

    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: '已复制到剪贴板', icon: 'success' });
      },
      fail: () => {
        wx.showToast({ title: '复制失败，请重试', icon: 'none' });
      }
    });
  },

  formatTime(dateObj) {
    if (!dateObj) return '';
    let d;
    if (typeof dateObj === 'string' || typeof dateObj === 'number') {
      d = new Date(dateObj);
    } else if (dateObj.$date) {
      d = new Date(dateObj.$date);
    } else {
      d = new Date();
    }
    const h = d.getHours().toString().padStart(2, '0');
    const m = d.getMinutes().toString().padStart(2, '0');
    return `${h}:${m}`;
  }
});