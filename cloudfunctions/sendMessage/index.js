const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 写入通知
async function addNotification(data) {
  const { toUserId, type, title, content, relatedId, relatedType } = data;
  try {
    await db.collection('notifications').add({
      data: {
        toUserId,
        type,
        title,
        content: content || '',
        relatedId: relatedId || '',
        relatedType: relatedType || '',
        isRead: false,
        createdAt: db.serverDate()
      }
    });
  } catch (e) {
    console.error('写入通知失败:', e);
  }
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId, content } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }
  if (!content || !content.trim()) {
    return { success: false, error: '消息内容不能为空' };
  }

  const trimmedContent = content.trim();

  // 限制消息最大长度
  if (trimmedContent.length > 500) {
    return { success: false, error: '消息内容不能超过500字' };
  }

  try {
    // 验证球局存在
    const matchRes = await db.collection('matches').doc(matchId).get();
    if (!matchRes.data) {
      return { success: false, error: '球局不存在' };
    }

    const players = matchRes.data.players || [];
    const isParticipant = players.some(p => p.userId === OPENID);
    if (!isParticipant) {
      return { success: false, error: '您不在该球局中，无法发送消息' };
    }

    // 获取用户信息
    let userInfo = null;
    try {
      const uRes = await db.collection('users').where({ userId: OPENID }).get();
      if (uRes.data.length > 0) {
        userInfo = uRes.data[0];
      }
    } catch (e) {
      console.error('获取用户信息失败:', e);
    }

    const senderName = userInfo?.nickName || '神秘玩家';
    const senderAvatar = userInfo?.avatarUrl || '';

    // 保存消息
    const result = await db.collection('match-chats').add({
      data: {
        matchId,
        senderId: OPENID,
        senderName,
        senderAvatar,
        content: trimmedContent,
        createdAt: db.serverDate()
      }
    });

    // 通知其他参与者（排除自己）
    const otherPlayers = players.filter(p => p.userId !== OPENID);
    for (const player of otherPlayers) {
      await addNotification({
        toUserId: player.userId,
        type: 'chat_message',
        title: '新球局消息',
        content: `${senderName}：${trimmedContent.length > 30 ? trimmedContent.slice(0, 30) + '...' : trimmedContent}`,
        relatedId: matchId,
        relatedType: 'match_chat'
      });
    }

    return {
      success: true,
      data: {
        id: result._id,
        type: 'user',
        senderId: OPENID,
        senderName,
        avatar: senderAvatar,
        content: trimmedContent,
        createdAt: new Date().toISOString()
      }
    };

  } catch (e) {
    console.error('sendMessage error:', e);
    return { success: false, error: e.message || '发送消息失败' };
  }
};
