const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  
  try {
    const userRes = await db.collection('users').where({ userId: OPENID }).get();
    if (userRes.data.length === 0) {
      return { success: false, error: '用户不存在' };
    }
    
    const merchantVenueId = userRes.data[0].merchantVenueId;
    if (!merchantVenueId) {
      return { success: false, error: '当前用户不是商家' };
    }

    const productsRes = await db.collection('products')
      .where({ venueId: merchantVenueId, deleted: false })
      .orderBy('createdAt', 'desc')
      .get();

    const products = productsRes.data.map(p => ({
      _id: p._id,
      productId: p.productId,
      name: p.name,
      status: p.status,
      inStock: p.inStock,
      deleted: p.deleted,
      venueId: p.venueId,
      createdAt: p.createdAt
    }));

    const productIdMap = {};
    const duplicates = [];
    
    products.forEach(p => {
      if (productIdMap[p.productId]) {
        duplicates.push({
          productId: p.productId,
          items: [productIdMap[p.productId], p]
        });
      } else {
        productIdMap[p.productId] = p;
      }
    });

    return {
      success: true,
      data: {
        venueId: merchantVenueId,
        total: products.length,
        duplicates: duplicates,
        hasDuplicates: duplicates.length > 0,
        products: products
      }
    };
  } catch (e) {
    console.error('checkProducts error:', e);
    return { success: false, error: e.message };
  }
};
