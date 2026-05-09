const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action, targetUserId } = event;

  try {
    switch (action) {
      case 'send':
        return await sendFriendRequest(OPENID, targetUserId);
      case 'check':
        return await checkFriendStatus(OPENID, targetUserId);
      case 'getRecommended':
        return await getRecommendedPlayers(OPENID);
      default:
        return { success: false, error: '未知操作' };
    }
  } catch (e) {
    console.error('friendRequest error:', e);
    return { success: false, error: e.message || '服务器错误' };
  }
};

async function sendFriendRequest(fromUserId, toUserId) {
  if (!toUserId) {
    return { success: false, error: '目标用户ID不能为空' };
  }

  if (fromUserId === toUserId) {
    return { success: false, error: '不能添加自己为好友' };
  }

  const toUserRes = await db.collection('users').where({ userId: toUserId }).get();
  if (toUserRes.data.length === 0) {
    return { success: false, error: '目标用户不存在' };
  }

  const fromUserRes = await db.collection('users').where({ userId: fromUserId }).get();
  const fromUser = fromUserRes.data[0];
  const fromNickName = (fromUser && fromUser.nickName) || '神秘球友';
  const fromAvatar = (fromUser && fromUser.avatarUrl) || '';

  const toUser = toUserRes.data[0];
  const toFriends = toUser.friends || [];
  const toRequests = toUser.friendRequests || [];
  const toSentRequests = toUser.sentRequests || [];

  const alreadyFriend = toFriends.some(f => f.userId === fromUserId);
  if (alreadyFriend) {
    return { success: false, error: '你们已经是好友了' };
  }

  const alreadyRequested = toRequests.some(r => r.fromUserId === fromUserId && r.status === 'pending');
  if (alreadyRequested) {
    return { success: false, error: '好友请求已发送，等待对方确认' };
  }

  const alreadySent = toSentRequests.some(r => r.toUserId === toUserId && r.status === 'pending');
  if (alreadySent) {
    return { success: false, error: '好友请求已发送，等待对方确认' };
  }

  await db.collection('users').where({ userId: toUserId }).update({
    data: {
      friendRequests: _.push([{
        fromUserId,
        fromNickName,
        fromAvatar,
        status: 'pending',
        createdAt: db.serverDate()
      }]),
      updatedAt: db.serverDate()
    }
  });

  await db.collection('users').where({ userId: fromUserId }).update({
    data: {
      sentRequests: _.push([{
        toUserId,
        toNickName: toUser.nickName || '神秘球友',
        toAvatar: toUser.avatarUrl || '',
        status: 'pending',
        createdAt: db.serverDate()
      }]),
      updatedAt: db.serverDate()
    }
  });

  return { success: true, data: { message: '好友请求已发送' } };
}

async function checkFriendStatus(myUserId, targetUserId) {
  if (!targetUserId) {
    return { success: false, error: '目标用户ID不能为空' };
  }

  const targetRes = await db.collection('users').where({ userId: targetUserId }).get();
  if (targetRes.data.length === 0) {
    return { success: false, error: '目标用户不存在' };
  }

  const myRes = await db.collection('users').where({ userId: myUserId }).get();
  const myUser = myRes.data[0];
  const targetUser = targetRes.data[0];

  const myFriends = (myUser.friends || []).map(f => f.userId);
  const targetFriends = (targetUser.friends || []).map(f => f.userId);

  if (myFriends.includes(targetUserId) && targetFriends.includes(myUserId)) {
    return { success: true, data: { status: 'friend' } };
  }

  const myRequests = myUser.friendRequests || [];
  const mySentRequests = myUser.sentRequests || [];
  const targetRequests = targetUser.friendRequests || [];
  const targetSentRequests = targetUser.sentRequests || [];

  const pendingReceived = myRequests.some(r => r.fromUserId === targetUserId && r.status === 'pending');
  if (pendingReceived) {
    return { success: true, data: { status: 'received' } };
  }

  const pendingSent = mySentRequests.some(r => r.toUserId === targetUserId && r.status === 'pending');
  if (pendingSent) {
    return { success: true, data: { status: 'pending' } };
  }

  const targetPendingSent = targetSentRequests.some(r => r.toUserId === myUserId && r.status === 'pending');
  if (targetPendingSent) {
    return { success: true, data: { status: 'received' } };
  }

  return { success: true, data: { status: 'none' } };
}

async function getRecommendedPlayers(myUserId) {
  const allUsers = await db.collection('users')
    .where({ userId: _.neq(myUserId) })
    .orderBy('totalMatches', 'desc')
    .limit(10)
    .get();

  const users = allUsers.data.map(u => {
    const winCount = u.winMatches || 0;
    const loseCount = (u.totalMatches || 0) - winCount;
    const totalMatches = u.totalMatches || 0;
    const winRate = totalMatches > 0 ? ((winCount / totalMatches) * 100).toFixed(1) + '%' : '0%';
    
    return {
      userId: u.userId,
      nickName: u.nickName || '神秘玩家',
      avatarUrl: u.avatarUrl || '',
      totalMatches,
      winMatches: winCount,
      loseCount,
      winRate,
      totalScore: u.totalScore || 0,
      historicalMaxPoints: u.historicalMaxPoints || u.totalScore || 0,
      currentMonthPoints: u.currentMonthPoints || u.totalScore || 0,
      ladderLevel: u.ladderLevel || 0,
      ladderPoints: u.ladderPoints || 0
    };
  });

  return { success: true, data: users };
}
