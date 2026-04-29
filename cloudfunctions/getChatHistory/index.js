const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }

  try {
    const chatRes = await db.collection('match-chats')
      .where({ matchId })
      .orderBy('createdAt', 'asc')
      .limit(50)
      .get();

    const messages = chatRes.data || [];

    const filledMessages = await Promise.all(messages.map(async (msg) => {
      try {
        const userRes = await db.collection('users').where({ userId: msg.senderId }).get();
        if (userRes.data.length > 0) {
          return {
            id: msg._id,
            type: msg.senderId === OPENID ? 'user' : 'other',
            senderId: msg.senderId,
            senderName: msg.senderName || userRes.data[0].nickName || '神秘玩家',
            avatar: userRes.data[0].avatarUrl || '',
            content: msg.content,
            createdAt: msg.createdAt
          };
        }
      } catch (e) {
        console.error('获取消息发送者信息失败:', e);
      }
      return {
        id: msg._id,
        type: msg.senderId === OPENID ? 'user' : 'other',
        senderId: msg.senderId,
        senderName: msg.senderName || '神秘玩家',
        avatar: '',
        content: msg.content,
        createdAt: msg.createdAt
      };
    }));

    const avatarCloudIds = [];
    filledMessages.forEach(m => {
      if (m.avatar && m.avatar.startsWith('cloud:')) avatarCloudIds.push(m.avatar);
    });

    if (avatarCloudIds.length > 0) {
      try {
        const uniqueIds = [...new Set(avatarCloudIds)];
        const urlRes = await cloud.getTempFileURL({ fileList: uniqueIds });
        if (urlRes && urlRes.fileList) {
          const cloudIdToUrl = {};
          urlRes.fileList.forEach(item => {
            cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
          });
          filledMessages.forEach(m => {
            if (m.avatar && cloudIdToUrl[m.avatar]) {
              m.avatar = cloudIdToUrl[m.avatar];
            }
          });
        }
      } catch (urlErr) {
        console.error('[getChatHistory] 批量转换头像URL失败:', urlErr);
      }
    }

    return {
      success: true,
      data: filledMessages
    };

  } catch (e) {
    console.error('getChatHistory error:', e);
    return { success: false, error: e.message || '获取聊天记录失败', data: [] };
  }
};
