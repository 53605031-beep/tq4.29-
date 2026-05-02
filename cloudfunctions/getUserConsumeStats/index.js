const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

/**
 * 查询用户在指定球房和时间段内的消费统计数据
 * 入参：venueId, userId, startDate, endDate
 * 返回：消费时长、到店次数、平均时长、胜场、负场
 */
exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { venueId, userId, startDate, endDate } = event;

  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }
  if (!userId) {
    return { success: false, error: '缺少用户ID' };
  }
  if (!startDate || !endDate) {
    return { success: false, error: '请指定查询时间段' };
  }

  try {
    // 验证商家权限
    const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
    if (userRes.data.length === 0 || !userRes.data[0].merchantVenueId) {
      return { success: false, error: '无权操作，请先完成商家入驻' };
    }
    if (userRes.data[0].merchantVenueId !== venueId) {
      return { success: false, error: '无权查看此球房的数据' };
    }

    // 解析日期
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return { success: false, error: '日期格式不正确' };
    }
    if (start > end) {
      return { success: false, error: '开始日期不能晚于结束日期' };
    }
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    // 查询该用户在此球房和时间段内的球局记录
    const matchesRes = await db.collection('matches')
      .where({
        venueId: venueId,
        players: _.elemMatch({ userId: userId }),
        status: 'completed',
        startTime: _.gte(start).and(_.lte(end))
      })
      .limit(1000)
      .get();

    const matches = matchesRes.data;
    const matchCount = matches.length;

    if (matchCount === 0) {
      // 查询用户基本信息
      const userInfoRes = await db.collection('users').where({ userId: userId }).limit(1).get();
      let userInfo = { nickName: '未知用户', avatarUrl: '' };
      if (userInfoRes.data.length > 0) {
        userInfo = {
          nickName: userInfoRes.data[0].nickName || '未知用户',
          avatarUrl: userInfoRes.data[0].avatarUrl || ''
        };
      }
      return {
        success: true,
        data: {
          user: userInfo,
          totalDuration: 0,
          visitCount: 0,
          avgDuration: 0,
          winCount: 0,
          loseCount: 0,
          matchCount: 0
        }
      };
    }

    // 计算总消费时长（秒）
    let totalDuration = 0;
    matches.forEach(match => {
      if (match.startTime && match.endTime) {
        const startTime = new Date(match.startTime).getTime();
        const endTime = new Date(match.endTime).getTime();
        const duration = Math.floor((endTime - startTime) / 1000);
        if (duration > 0) {
          totalDuration += duration;
        }
      }
    });

    // 到店次数 = 完成的球局数
    const visitCount = matchCount;

    // 平均每次时长（秒）
    const avgDuration = visitCount > 0 ? Math.floor(totalDuration / visitCount) : 0;

    // 查询胜负记录
    const matchResultsRes = await db.collection('match-results')
      .where({
        matchId: _.in(matches.map(m => m._id)),
        $or: [{ winnerId: userId }, { loserId: userId }]
      })
      .get();

    let winCount = 0;
    let loseCount = 0;
    matchResultsRes.data.forEach(result => {
      if (result.winnerId === userId) {
        winCount++;
      } else if (result.loserId === userId) {
        loseCount++;
      }
    });

    // 查询用户基本信息
    const userInfoRes = await db.collection('users').where({ userId: userId }).limit(1).get();
    let userInfo = { nickName: '未知用户', avatarUrl: '' };
    if (userInfoRes.data.length > 0) {
      userInfo = {
        nickName: userInfoRes.data[0].nickName || '未知用户',
        avatarUrl: userInfoRes.data[0].avatarUrl || ''
      };
    }

    // 如果头像是云文件ID，转换为临时链接
    let finalAvatarUrl = userInfo.avatarUrl;
    if (userInfo.avatarUrl && userInfo.avatarUrl.startsWith('cloud://')) {
      try {
        const tempUrlRes = await cloud.getTempFileURL({
          fileList: [userInfo.avatarUrl]
        });
        if (tempUrlRes.fileList && tempUrlRes.fileList.length > 0) {
          finalAvatarUrl = tempUrlRes.fileList[0].tempFileURL || userInfo.avatarUrl;
        }
      } catch (e) {
        console.error('转换头像临时链接失败:', e);
      }
    }

    return {
      success: true,
      data: {
        user: {
          nickName: userInfo.nickName,
          avatarUrl: finalAvatarUrl
        },
        totalDuration: totalDuration,
        visitCount: visitCount,
        avgDuration: avgDuration,
        winCount: winCount,
        loseCount: loseCount,
        matchCount: matchCount
      }
    };

  } catch (e) {
    console.error('getUserConsumeStats error:', e);
    return { success: false, error: e.message || '查询失败' };
  }
};
