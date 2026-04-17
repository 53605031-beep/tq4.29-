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
    // 获取聊天记录（最多50条，按时间正序）
    const chatRes = await db.collection('match-chats')
      .where({ matchId })
      .orderBy('createdAt', 'asc')
      .limit(50)
      .get();

    const messages = chatRes.data || [];

    // 填充发送者信息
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

    return {
      success: true,
      data: filledMessages
    };

  } catch (e) {
    console.error('getChatHistory error:', e);
    return { success: false, error: e.message || '获取聊天记录失败', data: [] };
  }
};
