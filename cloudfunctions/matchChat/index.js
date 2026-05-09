const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId, action, messageId, content } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }

  try {
    switch (action) {
      case 'get':
        return await getChatHistory(matchId, OPENID);
      case 'send':
        return await sendMessage(matchId, OPENID, content);
      default:
        return { success: false, error: '未知操作' };
    }
  } catch (e) {
    console.error('matchChat error:', e);
    return { success: false, error: e.message || '服务器错误' };
  }
};

/**
 * 获取聊天记录
 */
async function getChatHistory(matchId, openId) {
  const chatRes = await db.collection('match-chats')
    .where({ matchId })
    .orderBy('createdAt', 'asc')
    .limit(50)
    .get();

  // 获取每条消息的发送者信息
  const messages = await Promise.all((chatRes.data || []).map(async (msg) => {
    try {
      const userRes = await db.collection('users').where({ userId: msg.senderId }).get();
      if (userRes.data.length > 0) {
        return {
          id: msg._id,
          type: msg.senderId === openId ? 'user' : 'other',
          avatar: userRes.data[0].avatarUrl || '',
          content: msg.content,
          createdAt: msg.createdAt
        };
      }
    } catch (e) {}
    return {
      id: msg._id,
      type: msg.senderId === openId ? 'user' : 'other',
      avatar: '',
      content: msg.content,
      createdAt: msg.createdAt
    };
  }));

  return { success: true, data: messages };
}

/**
 * 发送消息
 */
async function sendMessage(matchId, openId, content) {
  if (!content || !content.trim()) {
    return { success: false, error: '消息内容不能为空' };
  }

  // 检查用户是否在球局中
  const matchRes = await db.collection('matches').doc(matchId).get();
  if (!matchRes.data) {
    return { success: false, error: '球局不存在' };
  }

  const players = matchRes.data.players || [];
  if (!players.some(p => p.userId === openId)) {
    return { success: false, error: '您不在该球局中' };
  }

  // 获取用户信息
  let userInfo = null;
  try {
    const uRes = await db.collection('users').where({ userId: openId }).get();
    if (uRes.data.length > 0) {
      userInfo = uRes.data[0];
    }
  } catch (e) {}

  // 保存消息
  const result = await db.collection('match-chats').add({
    data: {
      matchId,
      senderId: openId,
      senderName: (userInfo && userInfo.nickName) || '神秘玩家',
      senderAvatar: (userInfo && userInfo.avatarUrl) || '',
      content: content.trim(),
      createdAt: db.serverDate()
    }
  });

  return {
    success: true,
    data: {
      id: result._id,
      type: 'user',
      avatar: (userInfo && userInfo.avatarUrl) || '',
      content: content.trim(),
      createdAt: new Date().toISOString()
    }
  };
}
