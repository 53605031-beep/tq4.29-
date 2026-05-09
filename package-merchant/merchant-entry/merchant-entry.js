const { getNavLayout, uploadImagesToCloud } = require("../../utils/system.js");
const { MERCHANT_AGREEMENT_VERSION } = require("../../utils/merchantAgreement.js");
const { submitMerchantApplication, getMyInfo, getMerchantApplications } = require("../../apis/user.js");

const MAX_PHOTOS = 5;

Page({
  data: {
    statusBarHeight: 20,
    headerAvatar: "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png",
    heroAvatar1: "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png",
    heroAvatar2: "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png",
    poolBg: "https://pic.imgdb.cn/item/64f1a1b994daga9d3a2e6a8f.png",
    form: {
      hallName: "",
      address: "",
      contactName: "",
      phone: "",
      location: null
    },
    photoPaths: [],
    licensePath: "",
    isSubmitting: false,
    agreementAccepted: false
  },

  onLoad() {
    const nav = getNavLayout();
    this.setData({ statusBarHeight: nav.statusBarHeight });
    this.checkMerchantStatus();
  },

  async checkMerchantStatus() {
    try {
      const [infoRes, appsRes] = await Promise.all([getMyInfo(), getMerchantApplications({ type: 'merchant', myOnly: true })]);

      if (infoRes.success && infoRes.data) {
        if (infoRes.data.isMerchant) {
          wx.redirectTo({ url: "/package-merchant/merchant-dashboard/merchant-dashboard" });
          return;
        }
      }

      if (appsRes.success && appsRes.data && appsRes.data.list && appsRes.data.list.length > 0) {
        const list = appsRes.data.list;
        
        // 优先检查是否有待审核的申请
        const pendingApp = list.find(a => a.status === 'pending');
        if (pendingApp) {
          wx.showModal({
            title: '已有待审核申请',
            content: `您的球房"${pendingApp.hallName}"正在审核中，请耐心等待`,
            showCancel: false,
            confirmText: '我知道了',
            complete: () => wx.navigateBack()
          });
          return;
        }
        
        // 检查是否有被拒绝的申请（仅提示，不阻止继续填写）
        const rejectedApp = list.find(a => a.status === 'rejected');
        if (rejectedApp) {
          wx.showToast({
            title: '上次申请未通过，请重新填写',
            icon: 'none',
            duration: 3000
          });
          return;
        }
      }
    } catch (err) {
      console.error('检查商家状态异常:', err);
      // 异常时静默处理，允许用户继续填写表单
    }
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail;

    this._inputDraft = this._inputDraft || {};
    this._inputDraft[field] = value;

    if (this._inputTimer) clearTimeout(this._inputTimer);
    this._inputTimer = setTimeout(() => {
      if (this._inputDraft) {
        const draft = this._inputDraft;
        this._inputDraft = null;
        Object.keys(draft).forEach(key => {
          if (this.data.form[key] !== draft[key]) {
            this.setData({ [`form.${key}`]: draft[key] });
          }
        });
      }
    }, 300);
  },

  onToggleAgreement() {
    this.setData({ agreementAccepted: !this.data.agreementAccepted });
  },

  onOpenAgreement() {
    wx.navigateTo({ url: "/package-merchant/merchant-agreement/merchant-agreement" });
  },

  onChooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        if (!res || !res.name) return;
        this.setData({
          "form.address": res.address || "",
          "form.hallName": this.data.form.hallName || res.name,
          "form.location": {
            longitude: res.longitude,
            latitude: res.latitude
          }
        });
      },
      fail: (err) => {
        if (err.errMsg && err.errMsg.indexOf("cancel") === -1) {
          wx.showToast({ title: "定位失败，请检查权限", icon: "none" });
        }
      }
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

  async onSubmit() {
    if (this._inputTimer) {
      clearTimeout(this._inputTimer);
      if (this._inputDraft) {
        Object.keys(this._inputDraft).forEach(key => {
          if (this.data.form[key] !== this._inputDraft[key]) {
            this.setData({ [`form.${key}`]: this._inputDraft[key] });
          }
        });
        this._inputDraft = null;
      }
    }

    const { hallName, address, contactName, phone, location } = this.data.form;
    if (!hallName.trim()) {
      wx.showToast({ title: "请填写球房名称", icon: "none" });
      return;
    }
    if (!address.trim()) {
      wx.showToast({ title: "请点击地图选择球房位置", icon: "none" });
      return;
    }
    if (!location || !location.longitude || !location.latitude) {
      wx.showToast({ title: "请点击地图选择球房位置", icon: "none" });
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
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(phone.trim())) {
      wx.showToast({ title: "手机号格式不正确，请重新填写", icon: "none" });
      return;
    }
    if (!this.data.agreementAccepted) {
      wx.showToast({ title: "请先阅读并同意《商家入驻申请同意条款》", icon: "none" });
      return;
    }

    if (this.data.isSubmitting) return;
    this.setData({ isSubmitting: true });

    let finalPhotoUrls = this.data.photoPaths;
    let finalLicenseUrl = this.data.licensePath;

    try {
      // 上传球房照片
      if (this.data.photoPaths.length > 0) {
        wx.showLoading({ title: "上传球房照片...", mask: true });
        try {
          const photoResult = await uploadImagesToCloud(this.data.photoPaths, 'venues/photos/');
          if (photoResult.success && photoResult.fileIDs && photoResult.fileIDs.length > 0) {
            finalPhotoUrls = photoResult.fileIDs;
          } else if (photoResult.errors && photoResult.errors.length > 0) {
            const confirmed = await new Promise(resolve => {
              wx.showModal({
                title: "部分图片上传失败",
                content: photoResult.errors[0] + "，是否继续提交？",
                success: (r) => resolve(r.confirm)
              });
            });
            if (!confirmed) {
              return;
            }
          }
        } finally {
          wx.hideLoading();
        }
      }

      // 上传营业执照
      if (this.data.licensePath) {
        wx.showLoading({ title: "上传营业执照...", mask: true });
        try {
          const licenseResult = await uploadImagesToCloud([this.data.licensePath], 'venues/licenses/');
          if (licenseResult.success && licenseResult.fileIDs && licenseResult.fileIDs.length > 0) {
            finalLicenseUrl = licenseResult.fileIDs[0];
          } else {
            const confirmed = await new Promise(resolve => {
              wx.showModal({
                title: "营业执照上传失败",
                content: "是否继续提交？",
                success: (r) => resolve(r.confirm)
              });
            });
            if (!confirmed) {
              return;
            }
          }
        } finally {
          wx.hideLoading();
        }
      }

      // 统一调用提交
      await this.doSubmit(hallName, address, contactName, phone, location, finalPhotoUrls, finalLicenseUrl);
    } finally {
      this.setData({ isSubmitting: false });
    }
  },

  async doSubmit(hallName, address, contactName, phone, location, photoUrls, licenseUrl) {
    wx.showLoading({ title: "提交中...", mask: true });

    try {
      const res = await submitMerchantApplication({
        hallName: hallName.trim(),
        address: address.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        location: location || null,
        photoUrls,
        licenseUrl,
        agreementVersion: MERCHANT_AGREEMENT_VERSION,
        agreementAcceptedAt: new Date().toISOString()
      });

      if (res && res.success) {
        wx.showToast({ title: "提交成功，请等待管理员审核", icon: "none", duration: 3000 });
        setTimeout(() => {
          wx.navigateBack();
        }, 2000);
      } else {
        const msg = res && res.error ? res.error : "提交失败，请重试";
        wx.showModal({
          title: "提交失败",
          content: msg,
          showCancel: false,
          confirmText: "我知道了"
        });
      }
    } catch (err) {
      console.error('提交商家申请失败:', err);
      wx.showToast({ title: '提交失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  onMenuTap() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: "/pages/profile/profile" });
      }
    });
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
