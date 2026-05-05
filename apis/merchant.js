/**
 * 商家管理相关接口
 * 一张一张来 商家后台系统
 */

function callCloud(name, data = {}) {
  return wx.cloud.callFunction({ name, data });
}

/**
 * 获取商家自己的球房信息
 */
async function getMyVenue() {
  try {
    const res = await callCloud('manageVenue', { action: 'getMyVenue' });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.result.error || '获取失败' };
  } catch (e) {
    console.error('getMyVenue error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 更新球房信息
 */
async function updateVenue(venueId, data) {
  try {
    const res = await callCloud('manageVenue', { action: 'update', venueId, ...data });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true };
    }
    return { success: false, error: res.result.error || '更新失败' };
  } catch (e) {
    console.error('updateVenue error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取商品列表
 */
async function getProductList(venueId, options = {}) {
  try {
    const res = await callCloud('manageProduct', {
      action: 'list',
      venueId,
      ...options
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.result.error || '获取失败' };
  } catch (e) {
    console.error('getProductList error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 获取单个商品
 */
async function getProduct(productId) {
  try {
    const res = await callCloud('manageProduct', { action: 'get', productId });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true, data: res.result.data };
    }
    return { success: false, error: res.result.error || '获取失败' };
  } catch (e) {
    console.error('getProduct error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 新增商品
 */
async function addProduct(venueId, data) {
  try {
    const res = await callCloud('manageProduct', {
      action: 'add',
      venueId,
      ...data
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const result = res.result;
      if (result && result.success === false) {
        return { success: false, error: result.error || '新增失败' };
      }
      return { success: true, data: result.data };
    }
    return { success: false, error: res.result.error || '新增失败' };
  } catch (e) {
    console.error('addProduct error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 更新商品
 */
async function updateProduct(productId, data) {
  try {
    const res = await callCloud('manageProduct', {
      action: 'update',
      productId,
      ...data
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true };
    }
    return { success: false, error: res.result.error || '更新失败' };
  } catch (e) {
    console.error('updateProduct error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 删除商品
 */
async function deleteProduct(productId) {
  try {
    const res = await callCloud('manageProduct', { action: 'delete', productId });
    if (res.errMsg && res.errMsg.includes('ok')) {
      return { success: true };
    }
    return { success: false, error: res.result.error || '删除失败' };
  } catch (e) {
    console.error('deleteProduct error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 核销（店员）：传扫码/粘贴完整串或短码
 * @param {string} raw
 * @param {'scan'|'manual_code'} [channel]
 */
async function verifyAndRedeem(raw, channel = 'scan') {
  try {
    const res = await callCloud('verifyAndRedeem', {
      raw: String(raw || '').trim(),
      channel: channel === 'manual_code' ? 'manual_code' : 'scan'
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '核销失败', code: r.code };
      }
      return { success: true, data: r.data, code: r.code };
    }
    return { success: false, error: res.errMsg || '核销失败' };
  } catch (e) {
    console.error('verifyAndRedeem error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 本店兑奖流水
 */
async function listMerchantRedemptions(page = 1, pageSize = 20) {
  try {
    const res = await callCloud('listMerchantRedemptions', { page, pageSize });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '查询失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '查询失败' };
  } catch (e) {
    console.error('listMerchantRedemptions error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 本店抽奖流水（draw-records）
 */
async function listMerchantDrawRecords(page = 1, pageSize = 20) {
  try {
    const res = await callCloud('merchantDrawRecords', { page, pageSize });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '查询失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '查询失败' };
  } catch (e) {
    console.error('listMerchantDrawRecords error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 奖池模板：读
 */
async function getLotteryTemplate() {
  try {
    const res = await callCloud('manageLotteryTemplate', { action: 'get' });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '获取失败' };
  } catch (e) {
    console.error('getLotteryTemplate error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 奖池模板：保存（cards 每项 effectType / displayContent / prizeLabel / isWinner；发券类另含 validityPolicy、validityDays）
 */
async function saveLotteryTemplate(cards) {
  try {
    const res = await callCloud('manageLotteryTemplate', { action: 'save', cards });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '保存失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '保存失败' };
  } catch (e) {
    console.error('saveLotteryTemplate error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 店内数据（只读）
 */
async function getMerchantStoreStats() {
  try {
    const res = await callCloud('getMerchantStoreStats', {});
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '获取失败' };
  } catch (e) {
    console.error('getMerchantStoreStats error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 生成本店「进店」无限小程序码（scene 为 venueId，与 app 启动解析一致）
 * @param {{ envVersion?: 'release'|'trial'|'develop', page?: string }} [opts]
 */
/**
 * 合作方核销：读配置（不返回 webhookSecret 明文）
 */
async function getVenueRedemptionPartnerConfig() {
  try {
    const res = await callCloud('manageVenueRedemptionConfig', { action: 'get' });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '获取失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '获取失败' };
  } catch (e) {
    console.error('getVenueRedemptionPartnerConfig error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

/**
 * 合作方核销：保存配置
 * @param {{ partnerEnabled?: boolean, webhookUrl?: string, webhookSecret?: string, clearWebhookSecret?: boolean }} data
 */
async function saveVenueRedemptionPartnerConfig(data = {}) {
  try {
    const res = await callCloud('manageVenueRedemptionConfig', {
      action: 'save',
      partnerEnabled: data.partnerEnabled,
      webhookUrl: data.webhookUrl,
      webhookSecret: data.webhookSecret,
      clearWebhookSecret: data.clearWebhookSecret
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '保存失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '保存失败' };
  } catch (e) {
    console.error('saveVenueRedemptionPartnerConfig error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

async function getVenueEntryWxacode(opts = {}) {
  try {
    const res = await callCloud('getVenueEntryWxacode', {
      envVersion: opts.envVersion,
      page: opts.page
    });
    if (res.errMsg && res.errMsg.includes('ok')) {
      const r = res.result || {};
      if (r.success === false) {
        return { success: false, error: r.error || '生成失败', code: r.code };
      }
      return { success: true, data: r.data };
    }
    return { success: false, error: res.errMsg || '生成失败' };
  } catch (e) {
    console.error('getVenueEntryWxacode error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  getMyVenue,
  updateVenue,
  getProductList,
  getProduct,
  addProduct,
  updateProduct,
  deleteProduct,
  verifyAndRedeem,
  listMerchantRedemptions,
  listMerchantDrawRecords,
  getLotteryTemplate,
  saveLotteryTemplate,
  getMerchantStoreStats,
  getVenueRedemptionPartnerConfig,
  saveVenueRedemptionPartnerConfig,
  getVenueEntryWxacode
};
