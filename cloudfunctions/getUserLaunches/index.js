const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const $ = db.command.aggregate;

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

exports.main = async (event, context) => {
  try {
    const today = formatDate(new Date());
    const limit = event.limit || 100;

    // 1. 从 launch-logs 聚合统计每个用户的总启动次数和最后登录时间
    const totalLaunchesAgg = await db.collection('launch-logs')
      .aggregate()
      .group({
        _id: '$userId',
        totalLaunches: $.sum(1),
        lastLaunch: $.max('$timestamp')
      })
      .sort({ totalLaunches: -1 })
      .end();

    const totalMap = {};
    const allUserIds = [];
    (totalLaunchesAgg.list || []).forEach(item => {
      totalMap[item._id] = item;
      allUserIds.push(item._id);
    });

    // 2. 从 launch-logs 聚合统计每个用户的今日启动次数
    const todayLaunchesAgg = await db.collection('launch-logs')
      .aggregate()
      .match({ date: today })
      .group({
        _id: '$userId',
        todayLaunches: $.sum(1)
      })
      .end();

    const todayMap = {};
    (todayLaunchesAgg.list || []).forEach(item => {
      todayMap[item._id] = item.todayLaunches;
    });

    // 3. 查询 users 集合获取用户昵称和头像
    const usersRes = await db.collection('users')
      .where({
        userId: _.in(allUserIds)
      })
      .limit(500)
      .get();

    const userMap = {};
    (usersRes.data || []).forEach(u => {
      userMap[u.userId] = u;
    });

    // 4. 合并数据并排序
    const formattedUsers = Object.keys(totalMap)
      .map(userId => {
        const total = totalMap[userId];
        const user = userMap[userId] || {};
        return {
          userId: userId,
          nickName: user.nickName || '未知用户',
          avatarUrl: user.avatarUrl || '',
          launchCount: total.totalLaunches || 0,
          todayLaunches: todayMap[userId] || 0,
          totalLaunches: total.totalLaunches || 0,
          lastLaunch: total.lastLaunch ? new Date(total.lastLaunch).toLocaleString() : '从未启动'
        };
      })
      .sort((a, b) => b.totalLaunches - a.totalLaunches)
      .slice(0, limit);

    return {
      success: true,
      data: {
        users: formattedUsers,
        totalUsers: formattedUsers.length
      }
    };

  } catch (e) {
    console.error('getUserLaunches error:', e);
    return { success: false, error: e.message || '获取用户启动次数失败' };
  }
};
