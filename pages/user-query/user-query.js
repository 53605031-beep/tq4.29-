const { getNavLayout } = require("../../utils/system.js");
const { getMyVenue } = require("../../apis/merchant.js");

Page({
  data: {
    statusBarHeight: 20,
    venueId: "",
    timeMode: "month",
    selectedMonth: "",
    startDate: "",
    endDate: "",
    searchKeyword: "",
    venueUsers: [],
    showUserList: false,
    selectedUser: null,
    isSubmitting: false,
    showResult: false,
    resultData: null
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this._initMonth();
    this.loadVenueId();
  },

  _initMonth() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    this.setData({ selectedMonth: `${year}-${month}` });
  },

  async loadVenueId() {
    try {
      const res = await getMyVenue();
      if (res.success && res.data) {
        this.setData({ venueId: res.data.id });
      } else {
        wx.showToast({ title: "球房信息加载失败", icon: "none" });
      }
    } catch (err) {
      console.error("loadVenueId 异常", err);
      wx.showToast({ title: "网络异常，请重试", icon: "none" });
    }
  },

  onSwitchTimeMode(e) {
    const { mode } = e.currentTarget.dataset;
    this.setData({ timeMode: mode });
  },

  onMonthChange(e) {
    this.setData({ selectedMonth: e.detail.value });
  },

  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value });
  },

  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value });
  },

  onSearchInput(e) {
    const { value } = e.detail;
    this.setData({ searchKeyword: value });
  },

  async onSearchFocus() {
    const { venueUsers, showUserList } = this.data;
    if (!showUserList && venueUsers.length === 0) {
      this.setData({ isLoadingUsers: true });
      await this._loadVenueUsers('');
      this.setData({ isLoadingUsers: false });
    }
  },

  async _loadVenueUsers(keyword) {
    const { venueId } = this.data;
    if (!venueId) return;

    wx.showLoading({ title: "加载中...", mask: true });
    try {
      const res = await wx.cloud.callFunction({
        name: "searchVenueUsers",
        data: {
          venueId,
          keyword: keyword ? keyword.trim() : ''
        }
      });
      wx.hideLoading();

      if (res.result && res.result.success) {
        this.setData({
          venueUsers: res.result.data || [],
          showUserList: true
        });
      } else {
        this.setData({ venueUsers: [], showUserList: true });
        wx.showToast({ title: (res.result && res.result.error) || "搜索失败", icon: "none" });
      }
    } catch (err) {
      wx.hideLoading();
      console.error("加载用户列表异常", err);
      wx.showToast({ title: "搜索失败，请重试", icon: "none" });
    }
  },

  async onSearch() {
    const { searchKeyword, venueId } = this.data;
    if (!venueId) {
      wx.showToast({ title: "球房信息加载失败", icon: "none" });
      return;
    }
    await this._loadVenueUsers(searchKeyword);
  },

  onSelectUser(e) {
    const { id } = e.currentTarget.dataset;
    const { venueUsers } = this.data;
    const user = venueUsers.find(u => u.userId === id);
    if (user) {
      this.setData({ selectedUser: user, showUserList: false });
    }
  },

  onClearUser() {
    this.setData({ selectedUser: null });
  },

  async onSubmit() {
    const { venueId, timeMode, selectedMonth, startDate, endDate, selectedUser, isSubmitting } = this.data;

    if (isSubmitting) return;

    if (!venueId) {
      wx.showToast({ title: "球房信息加载失败，请返回重试", icon: "none" });
      return;
    }

    if (!selectedUser) {
      wx.showToast({ title: "请选择要查询的用户", icon: "none" });
      return;
    }

    this.setData({ showResult: false, resultData: null });

    let finalStartDate, finalEndDate;
    if (timeMode === "month") {
      if (!selectedMonth) {
        wx.showToast({ title: "请选择月份", icon: "none" });
        return;
      }
      finalStartDate = `${selectedMonth}-01`;
      const [year, month] = selectedMonth.split("-");
      const lastDay = new Date(Number(year), Number(month), 0).getDate();
      finalEndDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
    } else {
      if (!startDate || !endDate) {
        wx.showToast({ title: "请选择完整的时间范围", icon: "none" });
        return;
      }
      if (startDate > endDate) {
        wx.showToast({ title: "开始日期不能晚于结束日期", icon: "none" });
        return;
      }
      finalStartDate = startDate;
      finalEndDate = endDate;
    }

    this.setData({ isSubmitting: true });
    wx.showLoading({ title: "查询中...", mask: true });

    try {
      const res = await wx.cloud.callFunction({
        name: "getUserConsumeStats",
        data: {
          venueId,
          userId: selectedUser.userId,
          startDate: finalStartDate,
          endDate: finalEndDate
        }
      });
      wx.hideLoading();

      if (res.result && res.result.success) {
        const data = res.result.data;
        const durationText = this._formatDuration(data.totalDuration);
        const avgDurationText = this._formatDuration(data.avgDuration);

        this.setData({
          showResult: true,
          resultData: {
            user: data.user,
            totalDuration: data.totalDuration,
            visitCount: data.visitCount,
            avgDuration: data.avgDuration,
            winCount: data.winCount,
            loseCount: data.loseCount,
            durationText,
            avgDurationText
          }
        });
      } else {
        wx.showToast({ title: (res.result && res.result.error) || "查询失败", icon: "none" });
      }
    } catch (err) {
      wx.hideLoading();
      console.error("查询异常", err);
      wx.showToast({ title: "查询失败，请重试", icon: "none" });
    } finally {
      this.setData({ isSubmitting: false });
    }
  },

  _formatDuration(seconds) {
    if (!seconds || seconds <= 0) return "0分钟";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return minutes > 0 ? `${hours}小时${minutes}分` : `${hours}小时`;
    }
    return `${minutes}分钟`;
  },

  onCloseResult() {
    this.setData({ showResult: false });
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/profile/profile" }) });
  }
});
