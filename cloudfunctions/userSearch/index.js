const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { keyword, page = 1, pageSize = 10 } = event;

  try {
    if (!keyword || !keyword.trim()) {
      return { success: false, error: '搜索关键词不能为空' };
    }

    const searchKey = keyword.trim();
    const skip = (page - 1) * pageSize;

    const whereCondition = _.or([
      { nickName: db.RegExp({ regexp: searchKey, options: 'i' }) },
      { userId: searchKey }
    ]);

    const countRes = await db.collection('users').where(whereCondition).count();
    
    const userRes = await db.collection('users')
      .where(whereCondition)
      .skip(skip)
      .limit(pageSize)
      .orderBy('totalMatches', 'desc')
      .get();

    const users = userRes.data
      .filter(u => u.userId !== OPENID)
      .map(u => {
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

    return {
      success: true,
      data: {
        users,
        total: Math.max(0, countRes.total - 1),
        page,
        pageSize
      }
    };
  } catch (e) {
    console.error('userSearch error:', e);
    return { success: false, error: e.message || '服务器错误' };
  }
};
