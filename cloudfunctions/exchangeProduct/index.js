const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { itemType, itemId, itemPrice, venueId } = event;

  if (!itemType || !itemId || !itemPrice || !venueId) {
    return {
      success: false,
      error: '参数不完整'
    };
  }

  const transaction = await db.startTransaction();
  try {
    const userRes = await transaction.collection('users').where({ userId: OPENID }).get();

    if (userRes.data.length === 0) {
      await transaction.rollback();
      return {
        success: false,
        error: '用户不存在'
      };
    }

    const user = userRes.data[0];

    const venueBeans = (user.mintBeansByVenue && user.mintBeansByVenue[venueId]) || 0;
    const globalBeans = user.mintBeans || 0;
    const totalAvailable = venueBeans + globalBeans;

    if (totalAvailable < itemPrice) {
      await transaction.rollback();
      return {
        success: false,
        error: '薄荷豆不足'
      };
    }

    let productRes;
    if (itemType === 'frame') {
      productRes = await transaction.collection('benefits-frames')
        .where({
          frameId: itemId,
          venueId: venueId,
          stock: _.gt(0)
        })
        .get();
    } else if (itemType === 'privilege') {
      productRes = await transaction.collection('global-products')
        .where({
          _id: itemId,
          status: 'approved',
          stock: _.gt(0),
          inStock: true
        })
        .get();
    } else {
      productRes = await transaction.collection('products')
        .where({
          productId: itemId,
          venueId: venueId,
          stock: _.gt(0),
          inStock: true
        })
        .get();
    }

    if (productRes.data.length === 0) {
      await transaction.rollback();
      return {
        success: false,
        error: '商品不存在或库存不足'
      };
    }

    const product = productRes.data[0];

    // 校验前端传入的价格是否与数据库一致，防止恶意低价兑换
    const dbPrice = product.mintBeanPrice || product.price;
    if (Number(itemPrice) !== Number(dbPrice)) {
      await transaction.rollback();
      return {
        success: false,
        error: '商品价格已变动，请重新下单'
      };
    }

    if (itemType === 'frame') {
      const ownedFrames = user.ownedFrames || [];
      if (ownedFrames.includes(itemId)) {
        await transaction.rollback();
        return {
          success: false,
          error: '您已拥有该相框'
        };
      }
    }

    const updateRes = await transaction.collection(
      itemType === 'frame' ? 'benefits-frames' : 
      itemType === 'privilege' ? 'global-products' : 'products'
    )
      .where(
        itemType === 'frame' ? {
          frameId: itemId,
          venueId: venueId,
          stock: _.gt(0)
        } : 
        itemType === 'privilege' ? {
          _id: itemId,
          status: 'approved',
          stock: _.gt(0),
          inStock: true
        } : {
          productId: itemId,
          venueId: venueId,
          stock: _.gt(0),
          inStock: true
        }
      )
      .update({
        data: {
          stock: _.inc(-1)
        }
      });

    if (updateRes.stats.updated === 0) {
      await transaction.rollback();
      return {
        success: false,
        error: '库存不足，兑换失败'
      };
    }

    let venueBeansDeduct = Math.min(venueBeans, itemPrice);
    let globalBeansDeduct = itemPrice - venueBeansDeduct;
    
    const newVenueBeans = venueBeans - venueBeansDeduct;
    const newGlobalBeans = globalBeans - globalBeansDeduct;
    const newTotal = newVenueBeans + newGlobalBeans;
    
    const venueBeansTotal = user.mintBeansByVenue ? Object.values(user.mintBeansByVenue).reduce((sum, val) => sum + (val || 0), 0) : 0;
    const totalEarned = venueBeansTotal + globalBeans - itemPrice;

    const userUpdateData = {
      updatedAt: db.serverDate()
    };

    if (venueId && venueBeansDeduct > 0) {
      userUpdateData['mintBeansByVenue.' + venueId] = _.inc(-venueBeansDeduct);
    }
    
    if (globalBeansDeduct > 0) {
      userUpdateData.mintBeans = _.inc(-globalBeansDeduct);
    }

    if (itemType === 'frame') {
      userUpdateData.ownedFrames = _.push(itemId);
    } else {
      userUpdateData.exchangedProducts = _.push({
        productId: itemId,
        venueId: venueId,
        exchangedAt: db.serverDate(),
        price: itemPrice
      });
    }

    await transaction.collection('users')
      .where({ userId: OPENID })
      .update({ data: userUpdateData });

    await transaction.collection('exchange-logs').add({
      data: {
        userId: OPENID,
        venueId: venueId,
        itemType: itemType,
        itemId: itemId,
        price: itemPrice,
        exchangedAt: db.serverDate()
      }
    });

    await transaction.commit();

    return {
      success: true,
      data: {
        newVenueBeans: newVenueBeans,
        newGlobalBeans: newGlobalBeans,
        newTotalBeans: newTotal,
        totalEarned: totalEarned,
        itemType: itemType,
        itemId: itemId
      }
    };
  } catch (e) {
    await transaction.rollback();
    console.error('exchangeProduct error:', e);
    return { success: false, error: e.message || '兑换失败，请稍后重试' };
  }
};
