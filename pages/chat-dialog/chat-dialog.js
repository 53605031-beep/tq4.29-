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
    isTyping: false,
    scrollTimer: null
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    if (options.matchId) {
      this.setData({ matchId: options.matchId });
      this.loadMatchInfo(options.matchId);
      this.loadChatHistory(options.matchId);
    }
  },

  async loadMatchInfo(matchId) {
    const res = await gameApi.getMatchDetail(matchId);
    if (!res.success) return;

    const detail = res.data;
    const players = detail.players || [];
    const myOpenId = wx.getStorageSync('userInfo')?.userId || '';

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
      }
    });
  },

  async loadChatHistory(matchId) {
    wx.showLoading({ title: '加载中...', mask: true });

    const res = await gameApi.getChatHistory(matchId);

    wx.hideLoading();

    if (res.success) {
      const msgs = res.data || [];
      const now = new Date();
      this.setData({
        messages: msgs,
        timeStamp: `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
      });
      this.scrollToBottom();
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
    // 暂不支持历史消息加载
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value });
  },

  async onSend() {
    const content = this.data.inputValue.trim();
    if (!content) return;

    const { matchId } = this.data;
    if (!matchId) return;

    const tempId = 'tmp_' + Date.now();
    const newMessage = {
      id: tempId,
      type: 'user',
      avatar: wx.getStorageSync('userInfo')?.avatarUrl || '/images/avatar-placeholder-2.svg',
      content: content
    };

    this.setData({
      messages: [...this.data.messages, newMessage],
      inputValue: '',
      isTyping: true
    });

    this.scrollToBottom();

    const res = await gameApi.sendMessage(matchId, content);

    const msgs = [...this.data.messages];
    const tempIndex = msgs.findIndex(m => m.id === tempId);

    if (res.success) {
      if (tempIndex !== -1) {
        msgs[tempIndex] = { ...res.data, id: res.data.id || tempId };
      }
      this.setData({ messages: msgs, isTyping: false });
    } else {
      if (tempIndex !== -1) {
        msgs[tempIndex] = { ...msgs[tempIndex], failed: true };
      }
      this.setData({ messages: msgs, isTyping: false });
      wx.showToast({ title: res.error || '发送失败', icon: 'none' });
    }

    this.scrollToBottom();
  },

  scrollToBottom() {
    if (this.scrollTimer) clearTimeout(this.scrollTimer);
    this.scrollTimer = setTimeout(() => {
      wx.pageScrollTo && wx.pageScrollTo({ scrollTop: 99999, duration: 200 });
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
