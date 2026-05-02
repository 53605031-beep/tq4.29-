const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/**
 * action:
 *   add      - 新增商品
 *   update   - 修改商品
 *   delete   - 删除商品
 *   list     - 获取商品列表
 *   get      - 获取单个商品
 */
exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event;

  try {
    if (action === 'add') {
      return await handleAdd(OPENID, event);
    }
    if (action === 'update') {
      return await handleUpdate(OPENID, event);
    }
    if (action === 'delete') {
      return await handleDelete(OPENID, event);
    }
    if (action === 'list') {
      return await handleList(OPENID, event);
    }
    if (action === 'get') {
      return await handleGet(OPENID, event);
    }

    return { success: false, error: '未知操作' };
  } catch (e) {
    console.error('manageProduct error:', e);
    return { success: false, error: e.message || '操作失败' };
  }
};

// 新增商品
async function handleAdd(OPENID, event) {
  const { venueId, name, category, price, stock, description, photoUrls } = event;

  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }
  if (!name || !name.trim()) {
    return { success: false, error: '请填写商品名称' };
  }
  if (price === undefined || price === null || isNaN(Number(price))) {
    return { success: false, error: '请填写正确的价格' };
  }
  if (stock === undefined || stock === null || isNaN(Number(stock))) {
    return { success: false, error: '请填写正确的库存' };
  }

  const venueRes = await db.collection('venues').doc(venueId).get();
  if (!venueRes.data) {
    return { success: false, error: '球房不存在' };
  }

  // 验证商家身份：通过用户信息中的 merchantVenueId
  const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (userRes.data.length === 0 || !userRes.data[0].merchantVenueId) {
    return { success: false, error: '无权操作，请先完成商家入驻' };
  }
  if (userRes.data[0].merchantVenueId !== venueId) {
    return { success: false, error: '无权操作此球房的商品' };
  }

  // 使用随机后缀避免同一秒内添加商品时ID冲突
  const productId = `product_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const result = await db.collection('products').add({
    data: {
      productId: productId,
      venueId,
      name: name.trim(),
      category: (category || '').trim(),
      mintBeanPrice: Number(price),
      price: Number(price),
      stock: Number(stock),
      description: (description || '').trim(),
      photoUrls: photoUrls || [],
      status: 'approved',
      reviewStatus: 'approved',
      reviewNote: '',
      inStock: true,
      deleted: false,
      createdAt: db.serverDate(),
      updatedAt: db.serverDate()
    }
  });

  return {
    success: true,
    data: { productId: productId }
  };
}

// 修改商品
async function handleUpdate(OPENID, event) {
  const { productId, name, category, price, mintBeanPrice, stock, description, photoUrls, inStock } = event;

  if (!productId) {
    return { success: false, error: '缺少商品ID' };
  }

  const productRes = await db.collection('products').doc(productId).get();
  if (!productRes.data) {
    return { success: false, error: '商品不存在' };
  }
  const product = productRes.data;

  // 验证商家身份：通过用户信息中的 merchantVenueId
  const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (userRes.data.length === 0 || !userRes.data[0].merchantVenueId) {
    return { success: false, error: '无权操作' };
  }
  if (userRes.data[0].merchantVenueId !== product.venueId) {
    return { success: false, error: '无权操作此商品' };
  }

  const updateData = { updatedAt: db.serverDate() };
  if (name !== undefined) updateData.name = name.trim();
  if (category !== undefined) updateData.category = (category || '').trim();
  if (price !== undefined) updateData.price = Number(price);
  if (mintBeanPrice !== undefined) updateData.mintBeanPrice = Number(mintBeanPrice);
  if (stock !== undefined) updateData.stock = Number(stock);
  if (description !== undefined) updateData.description = (description || '').trim();
  if (photoUrls !== undefined) updateData.photoUrls = photoUrls;
  if (inStock !== undefined) updateData.inStock = Boolean(inStock);

  await db.collection('products').doc(productId).update({ data: updateData });

  return { success: true, data: { productId } };
}

// 删除商品
async function handleDelete(OPENID, event) {
  const { productId } = event;
  if (!productId) {
    return { success: false, error: '缺少商品ID' };
  }

  const productRes = await db.collection('products').doc(productId).get();
  if (!productRes.data) {
    return { success: false, error: '商品不存在' };
  }

  const venueRes = await db.collection('venues').doc(productRes.data.venueId).get();
  if (!venueRes.data || venueRes.data.applicantId !== OPENID) {
    return { success: false, error: '无权操作此商品' };
  }

  await db.collection('products').doc(productId).update({
    data: { deleted: true, updatedAt: db.serverDate() }
  });

  return { success: true };
}

// 获取商品列表
async function handleList(OPENID, event) {
  const { venueId, page = 1, pageSize = 20, keyword = '' } = event;

  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }

  // 验证商家身份：通过用户信息中的 merchantVenueId
  const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (userRes.data.length === 0 || !userRes.data[0].merchantVenueId) {
    return { success: false, error: '无权查看' };
  }
  if (userRes.data[0].merchantVenueId !== venueId) {
    return { success: false, error: '无权查看此球房的商品' };
  }

  const where = { venueId, deleted: false };
  const skip = (page - 1) * pageSize;

  let query = db.collection('products').where(where);

  if (keyword && keyword.trim()) {
    query = query.where({
      venueId,
      deleted: false,
      name: db.RegExp({ regexp: keyword.trim(), options: 'i' })
    });
  }

  const res = await query
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  const list = res.data.map(p => formatProduct(p));

  // 统计在架商品数和库存总值
  const allRes = await db.collection('products').where({ venueId, deleted: false }).get();
  const inStockCount = allRes.data.filter(p => p.inStock).length;
  const totalValue = allRes.data.reduce((sum, p) => sum + p.price * p.stock, 0);

  return {
    success: true,
    data: {
      list,
      page,
      pageSize,
      hasMore: list.length === pageSize,
      stats: {
        inStockCount,
        totalValue
      }
    }
  };
}

// 获取单个商品
async function handleGet(OPENID, event) {
  const { productId } = event;
  if (!productId) {
    return { success: false, error: '缺少商品ID' };
  }

  const productRes = await db.collection('products').doc(productId).get();
  if (!productRes.data) {
    return { success: false, error: '商品不存在' };
  }
  const product = productRes.data;

  // 验证商家身份：通过用户信息中的 merchantVenueId
  const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
  if (userRes.data.length === 0 || !userRes.data[0].merchantVenueId) {
    return { success: false, error: '无权查看' };
  }
  if (userRes.data[0].merchantVenueId !== product.venueId) {
    return { success: false, error: '无权查看此商品' };
  }

  return { success: true, data: formatProduct(product) };
}

function formatProduct(p) {
  return {
    id: p._id,
    venueId: p.venueId,
    name: p.name,
    category: p.category || '',
    price: p.price,
    mintBeanPrice: p.mintBeanPrice || p.price,
    stock: p.stock,
    description: p.description || '',
    photoUrls: p.photoUrls || [],
    inStock: p.inStock !== false,
    isOut: p.stock <= 0,
    hot: p.hot || false,
    limited: p.limited || false,
    createdAt: p.createdAt
  };
}
