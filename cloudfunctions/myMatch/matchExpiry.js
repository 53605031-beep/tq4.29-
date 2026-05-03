/**
 * 招募中超时规则（本文件在 createMatch / joinMatch / matchList / myMatch / autoCancelExpiredMatches 各目录各有一份，修改时请同步）
 * @see 项目说明：微信云函数按目录上传，不宜用上级目录 require 公共模块
 */
const RECRUITING_STALE_MINUTES = 30;

const STALE_RECRUITING_CANCEL_REASON = '超时无人加入自动取消';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getRecruitingStaleThresholdStr(now = new Date()) {
  const d = new Date(now.getTime() - RECRUITING_STALE_MINUTES * 60 * 1000);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`;
}

function isRecruitingStale(matchTime, status, now = new Date()) {
  if (status !== 'recruiting' || matchTime == null || matchTime === '') {
    return false;
  }
  const thresholdStr = getRecruitingStaleThresholdStr(now);
  return matchTime < thresholdStr;
}

async function markStaleRecruitingCancelled(db, matchId) {
  await db.collection('matches').doc(matchId).update({
    data: {
      status: 'cancelled',
      cancelledReason: STALE_RECRUITING_CANCEL_REASON,
      cancelledAt: db.serverDate(),
      updatedAt: db.serverDate()
    }
  });
}

async function cancelStaleRecruitingForOpenId(db, openId) {
  const _ = db.command;
  const thresholdStr = getRecruitingStaleThresholdStr();
  const res = await db
    .collection('matches')
    .where({
      status: 'recruiting',
      matchTime: _.lt(thresholdStr),
      players: _.elemMatch({ userId: openId })
    })
    .get();

  let n = 0;
  for (const row of res.data) {
    try {
      await markStaleRecruitingCancelled(db, row._id);
      n += 1;
    } catch (e) {
      console.warn('cancelStaleRecruitingForOpenId skip', row._id, e && e.message);
    }
  }
  return n;
}

async function cancelAllStaleRecruitingMatches(db) {
  const _ = db.command;
  const thresholdStr = getRecruitingStaleThresholdStr();
  const res = await db
    .collection('matches')
    .where({
      status: 'recruiting',
      matchTime: _.lt(thresholdStr)
    })
    .get();

  const cancelledIds = [];
  for (const row of res.data) {
    try {
      await markStaleRecruitingCancelled(db, row._id);
      cancelledIds.push(row._id);
    } catch (e) {
      console.warn('cancelAllStaleRecruitingMatches skip', row._id, e && e.message);
    }
  }
  return { cancelledCount: cancelledIds.length, cancelledIds };
}

module.exports = {
  RECRUITING_STALE_MINUTES,
  STALE_RECRUITING_CANCEL_REASON,
  getRecruitingStaleThresholdStr,
  isRecruitingStale,
  markStaleRecruitingCancelled,
  cancelStaleRecruitingForOpenId,
  cancelAllStaleRecruitingMatches
};
