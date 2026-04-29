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

    // 检查总余额是否充足
    if (totalAvailable < itemPrice) {
      return {
        success: false,
        error: '薄荷豆不足'
      };
    }

    // 使用事务执行兑换操作
    const transaction = await db.startTransaction();
    try {
      // 检查商品是否存在且库存充足
      let productRes;
      if (itemType === 'frame') {
        productRes = await transaction.collection('benefits-frames')
          .where({
            frameId: itemId,
            venueId: venueId,
            stock: _.gt(0)
          })
          .get();
      } else {
        productRes = await transaction.collection('products')
          .where({
            productId: itemId,
            venueId: venueId,
            stock: _.gt(0)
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

      // 检查用户是否已经拥有该相框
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

      // 扣减库存
      const updateRes = await transaction.collection(itemType === 'frame' ? 'benefits-frames' : 'products')
        .where({
          [itemType === 'frame' ? 'frameId' : 'productId']: itemId,
          venueId: venueId,
          stock: _.gt(0)
        })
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

      // 优先扣除球房专属薄荷豆，不够再扣全局薄荷豆
      let venueBeansDeduct = Math.min(venueBeans, itemPrice);
      let globalBeansDeduct = itemPrice - venueBeansDeduct;
      
      const newVenueBeans = venueBeans - venueBeansDeduct;
      const newGlobalBeans = globalBeans - globalBeansDeduct;
      const newTotal = newVenueBeans + newGlobalBeans;

      // 构建更新数据
      const userUpdateData = {
        updatedAt: db.serverDate()
      };

      if (venueId) {
        const mintBeansByVenue = user.mintBeansByVenue || {};
        userUpdateData['mintBeansByVenue.' + venueId] = newVenueBeans;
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

      // 记录兑换日志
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

      // 计算累计获得的薄荷豆总数（球房专属 + 全局）
      const venueBeansTotal = user.mintBeansByVenue ? Object.values(user.mintBeansByVenue).reduce((sum, val) => sum + val, 0) : 0;
      const globalBeansTotal = user.mintBeans || 0;
      const totalEarned = venueBeansTotal + globalBeansTotal + itemPrice;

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
      throw e;
    }
  } catch (e) {
    console.error('exchangeProduct error:', e);
    return { success: false, error: e.message || '兑换失败，请稍后重试' };
  }
};
