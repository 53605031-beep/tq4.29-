const merchantApi = require('../../apis/merchant.js');

function parseRedeemedAtToDate(t) {
  if (t == null || t === '') return null;
  if (t instanceof Date) return Number.isNaN(t.getTime()) ? null : t;
  if (typeof t === 'number' && Number.isFinite(t)) {
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof t === 'string') {
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof t === 'object') {
    if (typeof t.getTime === 'function') {
      const d = t;
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof t.seconds === 'number') {
      const d = new Date(t.seconds * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof t._seconds === 'number') {
      const d = new Date(t._seconds * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (t.$date != null) {
      const inner = t.$date;
      const d = new Date(typeof inner === 'number' ? inner : String(inner));
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (t.type === 'date' && t.value != null) {
      const d = new Date(t.value);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

function formatRedeemedAt(row) {
  const d = parseRedeemedAtToDate(row && row.redeemedAt);
  if (!d) return '';
  try {
    const y = d.getFullYear();
    const m = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    const hh = `${d.getHours()}`.padStart(2, '0');
    const mm = `${d.getMinutes()}`.padStart(2, '0');
    return `${y}-${m}-${day} ${hh}:${mm}`;
  } catch (e) {
    return '';
  }
}

Page({
  data: {
    hallName: '',
    list: [],
    loading: false,
    showManual: false,
    manualCode: '',
    redeeming: false
  },

  onShow() {
    this.bootstrap();
  },

  async bootstrap() {
    const v = await merchantApi.getMyVenue();
    if (!v.success || !v.data) {
      wx.showToast({ title: v.error || '非商家或未绑定球房', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }
    this.setData({ hallName: v.data.name || '本店' });
    await this.loadList();
  },

  async loadList() {
    this.setData({ loading: true });
    try {
      const res = await merchantApi.listMerchantRedemptions(1, 50);
      if (!res.success) {
        throw new Error(res.error || '加载失败');
      }
      const raw = (res.data && res.data.list) || [];
      const list = raw.map((row, i) => ({
        ...row,
        _key: row._id || `r-${i}`,
        timeText: formatRedeemedAt(row),
        channelText: row.channel === 'manual_code' ? '手输短码' : '扫码'
      }));
      this.setData({ list });
    } catch (e) {
      console.error('[merchant-redemption] list', e);
      wx.showToast({ title: e.message || '加载失败', icon: 'none' });
      this.setData({ list: [] });
    } finally {
      this.setData({ loading: false });
    }
  },

  onScanTap() {
    wx.scanCode({
      onlyFromCamera: false,
      scanType: ['qrCode', 'barCode'],
      success: (res) => {
        const raw = res && res.result != null ? String(res.result) : '';
        if (!raw) {
          wx.showToast({ title: '未识别到内容', icon: 'none' });
          return;
        }
        this.submitRedeem(raw, 'scan');
      },
      fail: (err) => {
        if (err && err.errMsg && err.errMsg.includes('cancel')) return;
        console.warn('scanCode', err);
        wx.showToast({ title: '扫码失败', icon: 'none' });
      }
    });
  },

  onOpenManual() {
    this.setData({ showManual: true, manualCode: '' });
  },

  onCloseManual() {
    this.setData({ showManual: false, manualCode: '' });
  },

  onManualInput(e) {
    this.setData({ manualCode: e.detail.value != null ? String(e.detail.value) : '' });
  },

  onConfirmManual() {
    const raw = (this.data.manualCode || '').trim();
    if (!raw) {
      wx.showToast({ title: '请输入短码', icon: 'none' });
      return;
    }
    this.submitRedeem(raw, 'manual_code');
  },

  async submitRedeem(raw, channel) {
    if (this.data.redeeming) {
      wx.showToast({ title: '请稍候…', icon: 'none' });
      return;
    }
    this.setData({ redeeming: true });
    wx.showLoading({ title: '核销中…', mask: true });
    try {
      const res = await merchantApi.verifyAndRedeem(raw, channel);
      wx.hideLoading();
      this.setData({ redeeming: false });

      if (!res.success) {
        // 与 hideLoading 错开，避免失败提示被吞；略延长便于看清
        setTimeout(() => {
          wx.showToast({
            title: res.error || '核销失败',
            icon: 'none',
            duration: 2800
          });
        }, 220);
        return;
      }

      this.setData({ showManual: false, manualCode: '' });
      // 先拉列表再 Toast：避免紧跟 setData 把提示「闪没」；已核销用更长停留时间便于看清
      await this.loadList();

      if (res.code === 'ALREADY_REDEEMED') {
        const tip =
          (res.data && res.data.message) || '该券已核销，无需重复操作';
        wx.showToast({
          title: tip,
          icon: 'none',
          duration: 2800
        });
      } else {
        wx.showToast({ title: '核销成功', icon: 'success', duration: 2000 });
      }
    } catch (e) {
      wx.hideLoading();
      this.setData({ redeeming: false });
      console.error('[merchant-redemption] redeem', e);
      setTimeout(() => {
        wx.showToast({ title: e.message || '核销失败', icon: 'none', duration: 2800 });
      }, 220);
    }
  },

  onPullDownRefresh() {
    this.loadList().finally(() => wx.stopPullDownRefresh());
  }
});
