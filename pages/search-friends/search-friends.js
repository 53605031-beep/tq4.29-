const { getNavLayout } = require("../../utils/system.js");

Page({
  data: {
    statusBarHeight: 20,
    searchKey: "",
    recentSearches: ["羽毛球双打", "王嘉尔", "静安体育馆", "网球新手", "周末约球"],
    hotPlayers: [
      { name: "林间风", rankName: "钻石段位", rankType: "secondary", skill: "擅长：羽毛球、乒乓球", avatar: "/images/avatar-placeholder-1.svg", verified: true },
      { name: "甜心网球手", rankName: "黄金段位", rankType: "tertiary", skill: "活跃于：卢湾体育中心", avatar: "/images/avatar-placeholder-2.svg", verified: false },
      { name: "球场指挥官", rankName: "大师段位", rankType: "secondary", skill: "擅长：篮球、足球", avatar: "/images/avatar-placeholder-1.svg", verified: false },
      { name: "小艾同学", rankName: "白银段位", rankType: "default", skill: "每日晨跑打卡中", avatar: "/images/avatar-placeholder-2.svg", verified: false }
    ]
  },

  onLoad(options) {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
  },

  onBack() {
    wx.navigateBack();
  },

  onSearchInput(e) {
    this.setData({ searchKey: e.detail.value });
  },

  onSearchConfirm() {
    const { searchKey } = this.data;
    if (!searchKey.trim()) return;
    wx.showToast({ title: "搜索: " + searchKey, icon: "none" });
  },

  onClearAll() {
    this.setData({ recentSearches: [] });
  },

  onTagTap(e) {
    const { value } = e.currentTarget.dataset;
    this.setData({ searchKey: value });
    wx.showToast({ title: "搜索: " + value, icon: "none" });
  },

  onAddFriend() {
    wx.showToast({ title: "添加好友", icon: "none" });
  },

  onMore() {
    wx.showToast({ title: "更多选项", icon: "none" });
  }
});