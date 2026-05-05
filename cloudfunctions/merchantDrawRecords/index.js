/**
 * 商家：本店 draw-records 抽奖流水（分页）
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const page = Math.max(1, parseInt(event && event.page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, parseInt(event && event.pageSize, 10) || 20));

  try {
    const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
    if (!userRes.data.length) {
      return { success: false, error: '用户不存在', code: 'NO_USER' };
    }
    const merchantVenueId = userRes.data[0].merchantVenueId;
    if (!merchantVenueId || String(merchantVenueId).trim() === '') {
      return { success: false, error: '非商家账号或未绑定球房', code: 'NOT_MERCHANT' };
    }
    const venueId = String(merchantVenueId).trim();

    const res = await db
      .collection('draw-records')
      .where({ venueId })
      .orderBy('drawTime', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    const rows = res.data || [];
    const userIds = [...new Set(rows.map((r) => r.userId).filter(Boolean))];
    const nickMap = {};
    const chunk = 20;
    for (let i = 0; i < userIds.length; i += chunk) {
      const slice = userIds.slice(i, i + chunk);
      if (!slice.length) break;
      try {
        const ur = await db
          .collection('users')
          .where({ userId: _.in(slice) })
          .get();
        (ur.data || []).forEach((u) => {
          nickMap[u.userId] = u.nickName || '';
        });
      } catch (e) {
        console.warn('[merchantDrawRecords] batch nick', e);
      }
    }

    const list = rows.map((r, idx) => ({
      _id: r._id,
      _key: r._id || `d-${idx}`,
      userId: r.userId,
      userNick: nickMap[r.userId] || '',
      date: r.date,
      position: r.position,
      content: r.content,
      prizeLabel: r.prizeLabel,
      prizeType: r.prizeType,
      isWinner: !!r.isWinner,
      drawTime: r.drawTime
    }));

    return {
      success: true,
      data: {
        list,
        page,
        pageSize,
        hasMore: list.length === pageSize
      }
    };
  } catch (e) {
    console.error('[merchantDrawRecords]', e);
    return { success: false, error: e.message || '查询失败' };
  }
};
