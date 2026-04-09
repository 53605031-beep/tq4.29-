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
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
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

  onApprove(e) {
    const { name } = e.currentTarget.dataset;
    wx.showToast({ title: `通过 ${name}`, icon: "none" });
  },

  onReject(e) {
    const { name } = e.currentTarget.dataset;
    wx.showToast({ title: `拒绝 ${name}`, icon: "none" });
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
