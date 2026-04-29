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

module.exports = {
  getMyVenue,
  updateVenue,
  getProductList,
  getProduct,
  addProduct,
  updateProduct,
  deleteProduct
};
