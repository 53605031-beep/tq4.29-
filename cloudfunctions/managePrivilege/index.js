const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action, privilegeId, data } = event;

  const userRes = await db.collection('users').where({ userId: OPENID }).get();
  if (userRes.data.length === 0) {
    return { success: false, error: '用户不存在' };
  }

  const user = userRes.data[0];
  if (!user.isAdmin && user.role !== 'admin') {
    return { success: false, error: '无权限操作' };
  }

  try {
    switch (action) {
      case 'list': {
        const res = await db.collection('global-products')
          .orderBy('createdAt', 'desc')
          .get();
        return { success: true, data: res.data };
      }

      case 'create': {
        const { name, description, price, stock, photoUrls, inStock, tag } = data;
        if (!name || !price) {
          return { success: false, error: '名称和价格为必填' };
        }

        const privilege = {
          name: name.trim(),
          description: description ? description.trim() : '',
          price: Number(price),
          stock: Number(stock) || 0,
          photoUrls: photoUrls || [],
          image: photoUrls && photoUrls[0] ? photoUrls[0] : '',
          inStock: inStock !== false,
          tag: tag || '特权',
          type: 'privilege',
          status: 'approved',
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        };

        const addRes = await db.collection('global-products').add({ data: privilege });
        return { success: true, data: { productId: addRes._id, ...privilege } };
      }

      case 'update': {
        if (!privilegeId) {
          return { success: false, error: '缺少特权权益ID' };
        }
        const updateData = { ...data, updatedAt: db.serverDate() };
        await db.collection('global-products').doc(privilegeId).update({ data: updateData });
        return { success: true };
      }

      case 'delete': {
        if (!privilegeId) {
          return { success: false, error: '缺少特权权益ID' };
        }
        await db.collection('global-products').doc(privilegeId).remove();
        return { success: true };
      }

      default:
        return { success: false, error: '未知操作' };
    }
  } catch (e) {
    console.error('managePrivilege error:', e);
    return { success: false, error: e.message || '操作失败' };
  }
};
