const merchantApi = require("../../apis/merchant.js");

Page({
  data: {
    partnerEnabled: false,
    webhookUrl: "",
    webhookSecretInput: "",
    hasWebhookSecret: false,
    clearSecret: false,
    saving: false
  },

  async onLoad() {
    const v = await merchantApi.getMyVenue();
    if (!v.success || !v.data) {
      wx.showToast({ title: v.error || "非商家", icon: "none" });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }
    await this.loadCfg();
  },

  async loadCfg() {
    wx.showLoading({ title: "加载中...", mask: true });
    try {
      const r = await merchantApi.getVenueRedemptionPartnerConfig();
      wx.hideLoading();
      if (!r.success || !r.data) {
        wx.showToast({ title: r.error || "加载失败", icon: "none" });
        return;
      }
      this.setData({
        partnerEnabled: !!r.data.partnerEnabled,
        webhookUrl: r.data.webhookUrl || "",
        hasWebhookSecret: !!r.data.hasWebhookSecret,
        webhookSecretInput: "",
        clearSecret: false
      });
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: "加载失败", icon: "none" });
    }
  },

  onPartnerSwitch(e) {
    this.setData({ partnerEnabled: !!(e.detail && e.detail.value) });
  },

  onUrlInput(e) {
    this.setData({ webhookUrl: e.detail.value != null ? String(e.detail.value) : "" });
  },

  onSecretInput(e) {
    this.setData({ webhookSecretInput: e.detail.value != null ? String(e.detail.value) : "" });
  },

  onClearSwitch(e) {
    this.setData({ clearSecret: !!(e.detail && e.detail.value) });
  },

  async onSave() {
    if (this.data.saving) return;
    this.setData({ saving: true });
    wx.showLoading({ title: "保存中...", mask: true });
    try {
      const r = await merchantApi.saveVenueRedemptionPartnerConfig({
        partnerEnabled: this.data.partnerEnabled,
        webhookUrl: this.data.webhookUrl.trim(),
        webhookSecret: this.data.webhookSecretInput.trim(),
        clearWebhookSecret: this.data.clearSecret
      });
      wx.hideLoading();
      this.setData({ saving: false });
      if (!r.success) {
        wx.showToast({ title: r.error || "保存失败", icon: "none" });
        return;
      }
      wx.showToast({ title: "已保存", icon: "success" });
      await this.loadCfg();
    } catch (e) {
      wx.hideLoading();
      this.setData({ saving: false });
      wx.showToast({ title: "保存失败", icon: "none" });
    }
  }
});
