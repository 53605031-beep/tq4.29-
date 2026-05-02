const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    const productsRes = await db.collection('products')
      .where({ deleted: false })
      .orderBy('createdAt', 'desc')
      .get();

    const products = productsRes.data.map(p => ({
      productId: p.productId,
      _id: p._id,
      name: p.name,
      venueId: p.venueId,
      status: p.status,
      inStock: p.inStock,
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
