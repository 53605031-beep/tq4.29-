const { getNavLayout } = require("../../utils/system.js");

const MERCHANT_LOGOS = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCXSTL1gn2D-hiRlwNm8chI8PI7Sy3_4_BeikGrMDAzDpEbtIQPKGKlaloxaHSBKDj6o2M-m1H0TcuAQB88iRx6IgiZFyo4cIXOjfIMrb-4kwGxeLhWJM775KmpKuh1s4xI1r8RA4PEpix6ts2Wz9aY3KTHjGRXlp0qkNd7coEfqL0iXXq5TvyzYCGxIBkxv0jOrJ5JOA7xzIYShzNCXsZv81_Jb_-1oGAc6-LzTgBSVK5dZcR1Kj4C1H4z8BJUZmX7jfaBhDWvCcqN",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCPL2ONAQtr4nmqqBP3ckyRLfgShdVVIKKO5nF5SeF0LzyuvX96I9rnZ8ZQRy43CUpE0XIxw5G1WolrEnWy-1DCK1IDNtL9H7TCC-ujF_lRm5NS6A-uaqtXzcEpUtNS6PuSptLYcpDfz8teCOmRxsMTVWQJ1zAvlM1PrTjql91Ie9U1VLBGtBShlsTO6T9nSet3GK5LA4j7an60FgZhxjZZNas5NFES6v5tGt94krkauPjbGtTd4jWSfTYLtu99N9NvWIM8Vo43nZXA",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBYiuZQlIGSP5Zr8SC_Fxuwoh55LXYmgXkUyiopkwTzIef73PkSed-t7NNoM852WbinugSGXQgXqygVrj_mZwrxyGZbb-oqMMCcEMN6CxGKv1-NpEzRbzuAXXdcXdGrHfc8LSyDgRMuBK_4DMwOC7D64LsFN1iYoJb8im0mABTwJfpsEwWllMrKv2j2dafq-XP0o3D_oE_KQwJM2FgYZlfwiPviXdZ5G4d_17RUvRDmLhO_QF6F8eiD8QeUm6-vRkXoTWsAEY9umoU2"
];

Page({
  data: {
    statusBarHeight: 20,
    updateTag: "最后更新: 14:30",
    metrics: {
      totalUsers: "12,840",
      totalVenues: "856",
      pendingReviews: "42",
      todayPoints: "45,210"
    },
    merchants: [
      {
        key: "m1",
        name: "星爵台球竞技馆",
        id: "ID: SHOP-29401",
        date: "2023-11-20",
        time: "14:20:15",
        region: "朝阳区",
        logo: MERCHANT_LOGOS[0]
      },
      {
        key: "m2",
        name: "动力源泉网球中心",
        id: "ID: SHOP-88219",
        date: "2023-11-20",
        time: "11:05:42",
        region: "海淀区",
        logo: MERCHANT_LOGOS[1]
      },
      {
        key: "m3",
        name: "锦绣羽毛球会馆",
        id: "ID: SHOP-44102",
        date: "2023-11-19",
        time: "17:55:00",
        region: "西城区",
        logo: MERCHANT_LOGOS[2]
      }
    ],
    adminAvatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuAbNBQ6BdCLK1HrCY8udlumYdptwj1vRgqsRbW-tuNQIv4ixdmH_WEt3Imtpx6XR8VlrzogSS01S-p3QwMBDZvAkiV_Sef09p63QAOKWMrhSnj_9n4jdbN-yJm30zgIyHPWXIIVECoZ2Pl08lWL4vIghriJNdo1FSxVDz22rOeKBa8k1aaDgIOUOT2_3tzpSPPBSLi51Wqp-GCAyZupot1ZlPcsagS99FStWN8aWtxYIicxwISOp_9QIruclS6L-iHteCyF3atYNTxw"
  },

  onLoad() {
    // 检查用户是否为管理员
    const userInfo = wx.getStorageSync("userInfo");
    if (!userInfo || userInfo.role !== "admin") {
      wx.showToast({ title: "无权限访问管理员后台", icon: "none" });
      wx.navigateBack({
        fail: () => {
          wx.switchTab({ url: "/pages/profile/profile" });
        }
      });
      return;
    }

    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });

    // 读取本地存储的待审核商家申请
    this.loadPendingMerchants();
  },

  // 读取待审核商家列表
  loadPendingMerchants() {
    const merchantInfo = wx.getStorageSync("merchantInfo");
    const pendingList = [];

    // 如果有待审核的商家申请，加入列表
    if (merchantInfo && merchantInfo.hallName && !merchantInfo.approved) {
      const date = new Date(merchantInfo.approvedAt || Date.now());
      pendingList.push({
        key: "pending_1",
        name: merchantInfo.hallName,
        id: "ID: SHOP-" + Math.floor(Math.random() * 90000 + 10000),
        date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
        time: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`,
        region: "本地",
        logo: MERCHANT_LOGOS[0]
      });
    }

    // 合并模拟数据和真实数据
    const allMerchants = [...pendingList, ...this.data.merchants];
    const pendingCount = pendingList.length;

    this.setData({
      merchants: allMerchants,
      'metrics.pendingReviews': String(parseInt(this.data.metrics.pendingReviews) + pendingCount)
    });
  },

  // 审核通过
  onApprove(e) {
    const { name } = e.currentTarget.dataset;
    const merchantInfo = wx.getStorageSync("merchantInfo");

    // 如果是通过本地存储的申请
    if (merchantInfo && merchantInfo.hallName === name) {
      wx.showModal({
        title: "审核确认",
        content: `确定要通过"${name}"的入驻申请吗？`,
        success: (res) => {
          if (res.confirm) {
            // 审核通过，修改状态
            merchantInfo.approved = true;
            merchantInfo.approvedAt = Date.now();
            wx.setStorageSync("merchantInfo", merchantInfo);

            wx.showToast({ title: "已通过申请", icon: "success" });

            // 从列表移除
            const merchants = this.data.merchants.filter(m => m.name !== name);
            this.setData({
              merchants,
              'metrics.pendingReviews': String(Math.max(0, parseInt(this.data.metrics.pendingReviews) - 1))
            });
          }
        }
      });
    } else {
      wx.showToast({ title: `通过 ${name}`, icon: "none" });
    }
  },

  // 审核拒绝
  onReject(e) {
    const { name } = e.currentTarget.dataset;
    const merchantInfo = wx.getStorageSync("merchantInfo");

    // 如果是拒绝本地存储的申请
    if (merchantInfo && merchantInfo.hallName === name) {
      wx.showModal({
        title: "审核确认",
        content: `确定要拒绝"${name}"的入驻申请吗？`,
        success: (res) => {
          if (res.confirm) {
            // 拒绝后删除申请记录
            wx.removeStorageSync("merchantInfo");

            wx.showToast({ title: "已拒绝申请", icon: "none" });

            // 从列表移除
            const merchants = this.data.merchants.filter(m => m.name !== name);
            this.setData({
              merchants,
              'metrics.pendingReviews': String(Math.max(0, parseInt(this.data.metrics.pendingReviews) - 1))
            });
          }
        }
      });
    } else {
      wx.showToast({ title: `拒绝 ${name}`, icon: "none" });
    }
  },

  onMenuTap() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/profile/profile" });
      }
    });
  },

  onSearchTap() {
    wx.showToast({ title: "搜索", icon: "none" });
  },

  onFilterTap() {
    wx.showToast({ title: "筛选", icon: "none" });
  },

  onNoticeMore() {
    wx.showToast({ title: "阅读完整条例", icon: "none" });
  },

  onToolExport() {
    wx.showToast({ title: "导出今日报表", icon: "none" });
  },

  onToolNotify() {
    wx.showToast({ title: "批量发送通知", icon: "none" });
  },

  onNavHome() {
    wx.showToast({ title: "首页", icon: "none" });
  },

  onNavAudit() {
    wx.showToast({ title: "审核", icon: "none" });
  },

  onNavVenue() {
    wx.showToast({ title: "球房", icon: "none" });
  },

  onNavProfile() {
    wx.navigateBack();
  },

  onPageBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/profile/profile" });
      }
    });
  }
});
