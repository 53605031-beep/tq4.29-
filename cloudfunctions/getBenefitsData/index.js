const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { venueId } = event;

  if (!venueId) {
    return {
      success: false,
      error: '缺少球房 ID 参数'
    };
  }

  try {
    const userRes = await db.collection('users').where({ userId: OPENID }).get();

    if (userRes.data.length === 0) {
      return {
        success: false,
        error: '用户不存在'
      };
    }

    const user = userRes.data[0];

    // 获取双余额
    const venueBeans = (user.mintBeansByVenue && user.mintBeansByVenue[venueId]) || 0;
    const globalBeans = user.mintBeans || 0;
    const totalAvailable = venueBeans + globalBeans;

    // 计算累计获得的薄荷豆总数（球房专属 + 全局）
    const venueBeansTotal = user.mintBeansByVenue ? Object.values(user.mintBeansByVenue).reduce((sum, val) => sum + (val || 0), 0) : 0;
    const totalEarned = venueBeansTotal + globalBeans;

    // 获取已拥有的相框列表
    const ownedFrames = user.ownedFrames || [];

    // 查询该球房的相框列表
    const framesRes = await db.collection('benefits-frames')
      .where({ venueId: venueId })
      .orderBy('stock', 'asc')
      .get();

    const frameList = framesRes.data.map(frame => ({
      id: frame.frameId,
      name: frame.name,
      image: frame.image,
      price: frame.price,
      stock: frame.stock,
      uniqueOwned: ownedFrames.includes(frame.frameId),
      canExchange: totalAvailable >= frame.price
    }));

    // 查询该球房的商品列表（只读取审核通过的）
    const productsRes = await db.collection('products')
      .where({
        venueId: venueId,
        status: 'approved',
        deleted: false
      })
      .orderBy('price', 'asc')
      .get();

    const productList = productsRes.data.map(product => ({
      id: product.productId,
      image: product.photoUrls && product.photoUrls.length > 0 ? product.photoUrls[0] : '',
      hot: product.hot || false,
      title: product.title || product.name,
      desc: product.desc || product.description || '',
      points: product.mintBeanPrice || product.price,
      canExchange: totalAvailable >= (product.mintBeanPrice || product.price),
      limited: product.limited || false
    }));

    // 查询球房信息
    let venueName = '未知球房';
    try {
      const venueRes = await db.collection('venues').doc(venueId).get();
      if (venueRes.data) {
        venueName = venueRes.data.name || '未知球房';
      } else {
        const venueRes2 = await db.collection('venues').where({ _id: venueId }).get();
        if (venueRes2.data.length > 0) {
          venueName = venueRes2.data[0].name || '未知球房';
        }
      }
    } catch (e) {
      console.warn('获取球房名称失败:', e);
      try {
        const venueRes3 = await db.collection('venues').where({ _id: venueId }).get();
        if (venueRes3.data.length > 0) {
          venueName = venueRes3.data[0].name || '未知球房';
        }
      } catch (e2) {
        console.warn('获取球房名称失败 (retry):', e2);
      }
    }

    return {
      success: true,
      data: {
        venueId: venueId,
        venueName: venueName,
        venueBeans: venueBeans,
        globalBeans: globalBeans,
        totalAvailable: totalAvailable,
        totalEarned: totalEarned,
        frameList: frameList,
        productList: productList
      }
    };

  } catch (e) {
    console.error('getBenefitsData error:', e);
    return { success: false, error: e.message || '获取数据失败，请稍后重试' };
  }
};
