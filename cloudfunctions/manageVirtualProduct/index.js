const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, frameId, name, type, price, stock, description, photoUrls } = event;

  try {
    switch (action) {
      case 'list': {
        const framesRes = await db.collection('benefits-frames')
          .orderBy('createdAt', 'desc')
          .get();

        return { success: true, data: framesRes.data };
      }

      case 'add': {
        if (!name || !price || stock === undefined) {
          return { success: false, error: '参数不完整' };
        }

        const frameId = `frame_${Date.now()}`;

        const addRes = await db.collection('benefits-frames').add({
          data: {
            frameId: frameId,
            name: name.trim(),
            type: type || '相框/头像框',
            image: (photoUrls && photoUrls.length > 0) ? photoUrls[0] : '',
            photoUrls: photoUrls || [],
            price: Number(price),
            stock: Number(stock),
            description: description ? description.trim() : '',
            createdAt: db.serverDate(),
            updatedAt: db.serverDate()
          }
        });

        return { success: true, data: { frameId: frameId } };
      }

      case 'update': {
        if (!frameId) {
          return { success: false, error: '缺少商品ID' };
        }

        const updateData = { updatedAt: db.serverDate() };
        if (name !== undefined) updateData.name = name;
        if (price !== undefined) updateData.price = Number(price);
        if (stock !== undefined) updateData.stock = Number(stock);
        if (description !== undefined) updateData.description = description;
        if (photoUrls !== undefined) {
          updateData.image = photoUrls[0] || '';
          updateData.photoUrls = photoUrls;
        }

        await db.collection('benefits-frames')
          .where({ frameId: frameId })
          .update({ data: updateData });

        return { success: true };
      }

      case 'delete': {
        if (!frameId) {
          return { success: false, error: '缺少商品ID' };
        }

        await db.collection('benefits-frames')
          .where({ frameId: frameId })
          .remove();

        return { success: true };
      }

      default:
        return { success: false, error: '未知操作' };
    }
  } catch (e) {
    console.error('manageVirtualProduct error:', e);
    return { success: false, error: e.message || '操作失败，请稍后重试' };
  }
};
