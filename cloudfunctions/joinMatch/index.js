const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const {
  cancelStaleRecruitingForOpenId,
  isRecruitingStale,
  markStaleRecruitingCancelled
} = require('./matchExpiry');

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }

  try {
    await cancelStaleRecruitingForOpenId(db, OPENID);

    // 获取球局信息
    const matchRes = await db.collection('matches').doc(matchId).get();
    
    if (!matchRes.data) {
      return { success: false, error: '球局不存在' };
    }

    const match = matchRes.data;

    if (isRecruitingStale(match.matchTime, match.status)) {
      try {
        await markStaleRecruitingCancelled(db, matchId);
      } catch (e) {
        console.warn('joinMatch stale target cancel', e && e.message);
      }
      return { success: false, error: '该球局已过期' };
    }

    // 验证场地状态
    if (match.venueId) {
      const venueRes = await db.collection('venues').doc(match.venueId).get();
      if (venueRes.data) {
        if (venueRes.data.status === 'inactive') {
          return { success: false, error: '该球房已暂停营业，请联系发起人' };
        }
        if (venueRes.data.status === 'closed') {
          return { success: false, error: '该球房已关闭，请联系发起人处理' };
        }
      }
    }

    // 检查球局状态
    if (match.status !== 'recruiting') {
      return { success: false, error: '该球局已不在招募中' };
    }

    // 检查是否已满员
    const players = match.players || [];
    if (players.length >= (match.maxPlayers || 2)) {
      return { success: false, error: '该球局已满员' };
    }

    // 检查是否已加入
    if (players.some(p => p.userId === OPENID)) {
      return { success: false, error: '您已加入该球局' };
    }

    // 检查用户是否已有参与中的球局（只能同时参与一个）
    const existingMatchRes = await db.collection('matches').where({
      players: db.command.elemMatch({
        userId: OPENID
      }),
      status: db.command.in(['recruiting', 'playing', 'waiting'])
    }).limit(1).get();
    if (existingMatchRes.data.length > 0) {
      return { success: false, error: '您已有参与中的球局，请先结束当前球局' };
    }

    // 获取当前用户信息
    let userInfo = null;
    try {
      const uRes = await db.collection('users').where({ userId: OPENID }).get();
      if (uRes.data && uRes.data.length > 0) {
        userInfo = uRes.data[0];
      }
    } catch (e) {
      console.warn('获取用户信息失败，继续使用默认信息:', e.message);
    }

    // 添加玩家
    const newPlayer = {
      userId: OPENID,
      nickName: userInfo?.nickName || '神秘玩家',
      avatarUrl: userInfo?.avatarUrl || '',
      joinedAt: db.serverDate(),
      confirmed: false
    };

    await db.collection('matches').doc(matchId).update({
      data: {
        players: db.command.push([newPlayer]),
        updatedAt: db.serverDate()
      }
    });

    // 如果满员，更新状态为 playing（满员即开始）
    const updatedMatch = await db.collection('matches').doc(matchId).get();
    if (updatedMatch.data.players.length >= (updatedMatch.data.maxPlayers || 2)) {
      await db.collection('matches').doc(matchId).update({
        data: {
          status: 'playing',
          updatedAt: db.serverDate()
        }
      });
      if (updatedMatch.data.venueId) {
        try {
          await db.collection('venues').doc(updatedMatch.data.venueId).update({
            data: {
              'stats.matchesPlayed': _.inc(1),
              updatedAt: db.serverDate()
            }
          });
        } catch (e) {
          console.error('joinMatch venue matchesPlayed', updatedMatch.data.venueId, e && e.message);
        }
      }
    }

    return {
      success: true,
      data: {
        matchId,
        status: players.length + 1 >= (match.maxPlayers || 2) ? 'playing' : 'recruiting',
        playersCount: players.length + 1
      }
    };
  } catch (e) {
    console.error('joinMatch error:', e);
    return { success: false, error: e.message || '加入球局失败' };
  }
};
