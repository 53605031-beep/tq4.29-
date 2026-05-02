const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

async function resolveCloudUrls(fileIds) {
  if (!fileIds || fileIds.length === 0) return fileIds || [];
  const cloudIds = fileIds.filter(f => f && (f.startsWith('cloud://') || f.startsWith('cloud:')));
  if (cloudIds.length === 0) return fileIds;
  try {
    const res = await cloud.getTempFileURL({ fileList: cloudIds });
    const urlMap = {};
    if (res && res.fileList) {
      for (const item of res.fileList) {
        if (item.status === 0) {
          urlMap[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
        } else {
          urlMap[item.fileID] = item.fileID;
        }
      }
    }
    return fileIds.map(f => {
      if (!f) return '';
      return urlMap[f] || f;
    });
  } catch (e) {
    console.error('resolveCloudUrls error:', e);
    return fileIds;
  }
}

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

    const venueBeans = (user.mintBeansByVenue && user.mintBeansByVenue[venueId]) || 0;
    const globalBeans = user.mintBeans || 0;
    const totalAvailable = venueBeans + globalBeans;

    const venueBeansTotal = user.mintBeansByVenue ? Object.values(user.mintBeansByVenue).reduce((sum, val) => sum + (val || 0), 0) : 0;
    const totalEarned = venueBeansTotal + globalBeans;

    const ownedFrames = user.ownedFrames || [];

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

    const productsRes = await db.collection('products')
      .where({
        venueId: venueId,
        status: 'approved',
        deleted: false,
        inStock: true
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
      limited: product.limited || false,
      type: 'product'
    }));

    const globalProductsRes = await db.collection('global-products')
      .where({
        status: 'approved',
        deleted: false
      })
      .orderBy('price', 'asc')
      .get();

    const privilegeList = globalProductsRes.data.map(item => ({
      id: item._id,
      image: item.photoUrls && item.photoUrls.length > 0 ? item.photoUrls[0] : (item.image || ''),
      hot: item.hot || false,
      title: item.name,
      desc: item.description || '',
      points: item.price,
      canExchange: totalAvailable >= item.price,
      limited: true,
      tag: item.tag || '特权',
      type: 'privilege'
    }));

    let venueName = '未知球房';
    try {
      const venueRes = await db.collection('venues').doc(venueId).get();
      if (venueRes.data) {
        venueName = venueRes.data.name || '未知球房';
      }
    } catch (e) {
      try {
        const venueRes3 = await db.collection('venues').where({ _id: venueId }).get();
        if (venueRes3.data.length > 0) {
          venueName = venueRes3.data[0].name || '未知球房';
        }
      } catch (e2) {
        console.warn('获取球房名称失败:', e2);
      }
    }

    const allImageUrls = [
      ...productList.map(p => p.image).filter(Boolean),
      ...privilegeList.map(p => p.image).filter(Boolean),
      ...frameList.map(f => f.image).filter(Boolean)
    ];
    const resolvedUrls = await resolveCloudUrls(allImageUrls);

    let urlIdx = 0;
    const productCount = productList.filter(p => p.image).length;
    const privilegeCount = privilegeList.filter(p => p.image).length;
    const frameCount = frameList.filter(f => f.image).length;

    productList.forEach(p => {
      if (p.image) {
        p.image = resolvedUrls[urlIdx++];
      }
    });
    privilegeList.forEach(p => {
      if (p.image) {
        p.image = resolvedUrls[urlIdx++];
      }
    });
    frameList.forEach(f => {
      if (f.image) {
        f.image = resolvedUrls[urlIdx++];
      }
    });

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
        productList: productList,
        privilegeList: privilegeList
      }
    };

  } catch (e) {
    console.error('getBenefitsData error:', e);
    return { success: false, error: e.message || '获取数据失败，请稍后重试' };
  }
};
