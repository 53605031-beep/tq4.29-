const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    chatUser: {
      id: "1",
      name: "林一",
      avatar: "/images/avatar-placeholder-1.svg",
      status: "online"
    },
    matchInfo: {
      venueName: "乔氏台球会馆",
      dateTime: "今日 14:30",
      format: "抢5局"
    },
    timeStamp: "14:02",
    messages: [
      {
        id: "1",
        type: "other",
        avatar: "/images/avatar-placeholder-1.svg",
        content: "你好，球局已确认在14:30，到时见！"
      },
      {
        id: "2",
        type: "user",
        avatar: "/images/avatar-placeholder-2.svg",
        content: "收到！我已经快到了，门口见。"
      },
      {
        id: "3",
        type: "other",
        avatar: "/images/avatar-placeholder-1.svg",
        content: "好的。我穿一件蓝色的运动衫，在球馆大厅的休息区等你。"
      }
    ],
    inputValue: "",
    isTyping: false
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    if (options.userId) {
      this.setData({ chatUserId: options.userId });
      this.loadChatHistory(options.userId);
    }
  },

  loadChatHistory(userId) {
    wx.showLoading({ title: "加载中", mask: true });

    setTimeout(() => {
      wx.hideLoading();
    }, 300);
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/home/home" });
      }
    });
  },

  onInfo() {
    wx.showToast({ title: "查看详情", icon: "none" });
  },

  onScrollUpper() {
    this.loadMoreMessages();
  },

  loadMoreMessages() {
    console.log("加载更多消息...");
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value });
  },

  onSend() {
    const content = this.data.inputValue.trim();
    if (!content) return;

    const newMessage = {
      id: "msg_" + Date.now(),
      type: "user",
      avatar: "/images/avatar-placeholder-2.svg",
      content: content
    };

    const messages = [...this.data.messages, newMessage];
    this.setData({
      messages: messages,
      inputValue: "",
      isTyping: true
    });

    this.scrollToBottom();

    setTimeout(() => {
      this.receiveReply();
    }, 1500);
  },

  receiveReply() {
    const replyMessage = {
      id: "msg_" + Date.now(),
      type: "other",
      avatar: "/images/avatar-placeholder-1.svg",
      content: "收到，等你！"
    };

    this.setData({
      messages: [...this.data.messages, replyMessage],
      isTyping: false
    });

    this.scrollToBottom();
  },

  scrollToBottom() {
    setTimeout(() => {
      this.selectComponent(".main-scroll")?.scrollIntoView?.();
    }, 100);
  },

  onAddFile() {
    wx.chooseMessageFile({
      count: 1,
      success: (res) => {
        wx.showToast({ title: "文件已选择", icon: "none" });
      }
    });
  },

  onVoice() {
    wx.showToast({ title: "语音功能", icon: "none" });
  }
});