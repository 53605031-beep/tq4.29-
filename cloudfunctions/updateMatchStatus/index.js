const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

/**
 * 允许的状态流转：
 * recruiting → waiting → playing → completed
 * recruiting/waiting → cancelled（仅创建者可取消）
 */

// 合法的状态列表
const VALID_STATUSES = ['recruiting', 'waiting', 'playing', 'completed', 'cancelled'];

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { matchId, status } = event;

  if (!matchId) {
    return { success: false, error: '缺少球局ID' };
  }
  if (!status || !VALID_STATUSES.includes(status)) {
    return { success: false, error: '无效的状态值' };
  }

  try {
    // 获取球局信息
    const matchRes = await db.collection('matches').doc(matchId).get();
    if (!matchRes.data) {
      return { success: false, error: '球局不存在' };
    }

    const match = matchRes.data;
    const currentStatus = match.status;

    // 验证状态流转是否合法
    const allowedTransitions = {
      recruiting: ['waiting', 'cancelled'],
      waiting: ['playing', 'cancelled'],
      playing: ['completed'],
      completed: [],
      cancelled: []
    };

    if (!allowedTransitions[currentStatus] || !allowedTransitions[currentStatus].includes(status)) {
      return {
        success: false,
        error: `状态不允许从 ${currentStatus} 流转到 ${status}`
      };
    }

    // 取消操作仅创建者可执行
    if (status === 'cancelled' && match.hostId !== OPENID) {
      return { success: false, error: '只有创建者可以取消球局' };
    }

    // 进行中状态变更需要是参与者
    if (['waiting', 'playing'].includes(status) && currentStatus !== status) {
      const players = match.players || [];
      const isParticipant = players.some(p => p.userId === OPENID);
      if (!isParticipant) {
        return { success: false, error: '您不是该球局参与者，无权操作' };
      }
    }

    // 执行状态更新
    const updateData = {
      status: status,
      updatedAt: db.serverDate()
    };

    // 进入 playing 时记录开始时间
    if (status === 'playing') {
      updateData.startTime = db.serverDate();
    }

    // 进入 completed 时记录结束时间
    if (status === 'completed') {
      updateData.endTime = db.serverDate();
    }

    // 球房统计：成局（仅走 updateMatchStatus 的 completed、且未在 submitResult 中记过时）
    if (status === 'completed' && match.venueId && !match.venueStatsCompletionApplied) {
      try {
        const vRes = await db.collection('venues').doc(match.venueId).get();
        if (vRes.data) {
          const st = vRes.data.stats || {};
          const matchTotal = (st.matchTotal || 0) + 1;
          const matchesPlayed = Math.max(st.matchesPlayed || 0, 1);
          const completionRate = Math.round((100 * matchTotal) / Math.max(1, matchesPlayed));
          await db.collection('venues').doc(match.venueId).update({
            data: {
              'stats.matchTotal': matchTotal,
              'stats.completionRate': completionRate,
              updatedAt: db.serverDate()
            }
          });
          updateData.venueStatsCompletionApplied = true;
        }
      } catch (e) {
        console.error('updateMatchStatus venue completed stats', match.venueId, e && e.message);
      }
    }

    await db.collection('matches').doc(matchId).update({ data: updateData });

    // 球房统计：进入 playing 时增加「开局」计数（满员直开 / 到场开局见 joinMatch、confirmArrival）
    if (status === 'playing' && match.venueId) {
      try {
        await db.collection('venues').doc(match.venueId).update({
          data: {
            'stats.matchesPlayed': _.inc(1),
            updatedAt: db.serverDate()
          }
        });
      } catch (e) {
        console.error('updateMatchStatus venue matchesPlayed', match.venueId, e && e.message);
      }
    }

    return {
      success: true,
      data: {
        matchId,
        previousStatus: currentStatus,
        currentStatus: status
      }
    };

  } catch (e) {
    console.error('updateMatchStatus error:', e);
    return { success: false, error: e.message || '更新状态失败' };
  }
};
