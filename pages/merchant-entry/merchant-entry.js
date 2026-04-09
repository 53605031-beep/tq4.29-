const { getNavLayout } = require("../../utils/system.js");

const HEADER_AVATAR =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuC798BcCcHzmP3JB3gCZXljrVo9KldnLBNU_Vr1Nd2msxPA7BpwPGOiom4WzETl3F26kmABKkK_W8CCGAM2G-JmobkeHqkfRvQmTGi7NSiqBf_8cs2f62XF5BunuRVOoPj_C4iaCU0S7ehGVXe42apxIQDCMiodr-F3jptlXpLknOUdaJaYtMXlc-IlTPO-QOAec2I4UPZV-vWVw-IbJSbYp7Q59xxonRSQsJbYnfekwg87_S18TwMxCFHbJVZGWOxftT4EpyWaMniA";

const HERO_AVATAR_1 =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCwQHn3D6gb4VXQRwpdw-Mte9noTTIkCo8v3Bf39oLSV7pC_1Kot-XuDSk2q47rt-tmTa1BX2UfkT5mu2-e7rMv4WCer8f5K7RwSCyi2T0lPmgViKCW8qyYCG5mcCLKyEpRy4BhuqAo4yDQ_PuLHKqkEszm7txxrJGWl8TPwzPMyggP6H3uYJL9ksP5CzqL9pyd9goSOzLSCDfhhoo_6J_hJY_c0uPLY4kuwgbywlZt_UIGyw7o4-IUrjyc8Md0QOcrf6yHO9OW-jju";

const HERO_AVATAR_2 =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAGT9gg0xjf_UfACSWeHNI6EDdwlROMt-s_t1HAmkYqIsA_DasYtvboHyghtN90txQAwZevopYjoYsv8q33mH1994WvdlLVAUi60dK21kWTQHNi1mv4tclkpQydQT0l5g772Vzx2UO_BmxD6VaDLR6B-DuSWKDAoODcTeqVNIKTdRAg5JP5RSEn-X_CzLFZSt9g0cGIvtp8a1eJgsEGPwsqMxICVrDM2L6vBCo2EyRS-G2zcMYqKGh0lHHCt_l4dyJ_SzGCKdGzetzy";

const POOL_BG =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBR2Grgx7r1k2VLhAshIenFL8MYorqCiwfxsl7arO0Ou_GQGg36DbzTkd5fTmcvah8iCtwXAZGK0QzJn2sobm3LGVTtFg0xJeOP6wTKoyQhzP7psyz4AiylJMfiaBW7HDkQ_asXxTp8niI2KrCzX10JottrYdZlSfAul--627hyXNEI9b8l8hWs83e55bQrrz2e9R5dS8ZTiz6Nfh52r-pnVd5_ExVugQApWVVCTUpYPLm2dTZxHM_ev3wNFlLQFFs6-X4bpCkwraye";

const MAX_PHOTOS = 5;

Page({
  data: {
    statusBarHeight: 20,
    headerAvatar: HEADER_AVATAR,
    heroAvatar1: HERO_AVATAR_1,
    heroAvatar2: HERO_AVATAR_2,
    poolBg: POOL_BG,
    form: {
      hallName: "",
      address: "",
      contactName: "",
      phone: ""
    },
    photoPaths: [],
    licensePath: ""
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

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail;
    this.setData({
      [`form.${field}`]: value
    });
  },

  onChoosePhotos() {
    const { photoPaths } = this.data;
    const remain = MAX_PHOTOS - photoPaths.length;
    if (remain <= 0) {
      wx.showToast({ title: "最多5张", icon: "none" });
      return;
    }
    wx.chooseImage({
      count: remain,
      sizeType: ["compressed"],
      sourceType: ["album", "camera"],
      success: (res) => {
        const next = [...photoPaths, ...res.tempFilePaths].slice(0, MAX_PHOTOS);
        this.setData({ photoPaths: next });
      }
    });
  },

  onChooseLicense() {
    wx.chooseImage({
      count: 1,
      sizeType: ["compressed"],
      sourceType: ["album", "camera"],
      success: (res) => {
        const path = res.tempFilePaths[0];
        if (path) {
          this.setData({ licensePath: path });
        }
      }
    });
  },

  onRemovePhoto(e) {
    const { index } = e.currentTarget.dataset;
    const { photoPaths } = this.data;
    const next = photoPaths.filter((_, i) => i !== index);
    this.setData({ photoPaths: next });
  },

  onSubmit() {
    const { hallName, address, contactName, phone } = this.data.form;
    if (!hallName.trim()) {
      wx.showToast({ title: "请填写球房名称", icon: "none" });
      return;
    }
    if (!address.trim()) {
      wx.showToast({ title: "请填写详细地址", icon: "none" });
      return;
    }
    if (!contactName.trim()) {
      wx.showToast({ title: "请填写负责人姓名", icon: "none" });
      return;
    }
    if (!phone.trim()) {
      wx.showToast({ title: "请填写联系电话", icon: "none" });
      return;
    }
    wx.showToast({ title: "提交成功", icon: "success" });
  },

  onNavHome() {
    wx.switchTab({ url: "/pages/home/home" });
  },

  onNavAudit() {
    wx.showToast({ title: "当前页面", icon: "none" });
  },

  onNavMerchant() {
    wx.showToast({ title: "商户", icon: "none" });
  },

  onNavProfile() {
    wx.switchTab({ url: "/pages/profile/profile" });
  }
});
