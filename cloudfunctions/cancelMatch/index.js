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
    const matchRes = await db.collection('matches').doc(matchId).get();

    if (!matchRes.data) {
      return { success: false, error: '球局不存在' };
    }

    const match = matchRes.data;

    if (match.status === 'completed' || match.status === 'cancelled') {
      return { success: false, error: '该球局已结束' };
    }

    if (match.hostId !== OPENID) {
      return { success: false, error: '只有局长可以取消球局' };
    }

    await db.collection('matches').doc(matchId).update({
      data: {
        status: 'cancelled',
        updatedAt: db.serverDate()
      }
    });

    return { success: true };
  } catch (e) {
    console.error('cancelMatch error:', e);
    return { success: false, error: e.message || '取消球局失败' };
  }
};
