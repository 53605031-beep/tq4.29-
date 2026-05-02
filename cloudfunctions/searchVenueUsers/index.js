const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

/**
 * 搜索在指定球房打过球的用户
 * 入参：venueId, keyword（昵称关键词）
 * 返回：匹配的用户列表
 */
exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { venueId, keyword } = event;

  if (!venueId) {
    return { success: false, error: '缺少球房ID' };
  }

  try {
    // 验证商家权限
    const userRes = await db.collection('users')
      .where({ userId: OPENID })
      .field({ merchantVenueId: true })
      .limit(1)
      .get();
    if (userRes.data.length === 0 || !userRes.data[0].merchantVenueId) {
      return { success: false, error: '无权操作，请先完成商家入驻' };
    }
    if (userRes.data[0].merchantVenueId !== venueId) {
      return { success: false, error: '无权查看此球房的数据' };
    }

    // 查询该球房的所有比赛记录
    const matchesQuery = { venueId };
    const matchesRes = await db.collection('matches')
      .where(matchesQuery)
      .limit(1000)
      .get();

    if (matchesRes.data.length === 0) {
      return { success: true, data: [] };
    }

    // 提取所有参与过该球房比赛的用户ID
    const userIdSet = new Set();
    matchesRes.data.forEach(match => {
      if (match.players && Array.isArray(match.players)) {
        match.players.forEach(p => {
          if (p.userId) {
            userIdSet.add(p.userId);
          }
        });
      }
    });

    const userIds = Array.from(userIdSet);

    let queryCondition = { userId: _.in(userIds) };
    if (keyword && keyword.trim()) {
      const escapedKeyword = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      queryCondition.nickName = db.RegExp({
        regexp: escapedKeyword,
        options: 'i'
      });
    }

    // 查询用户信息
    const usersRes = await db.collection('users')
      .where(queryCondition)
      .limit(50)
      .get();

    // 处理头像云文件ID
    const cloudAvatarUrls = [];
    const users = usersRes.data.map(u => {
      let avatarUrl = u.avatarUrl || '/images/icons/icon-person.svg';
      if (avatarUrl.startsWith('cloud://')) {
        cloudAvatarUrls.push(avatarUrl);
      }
      return {
        userId: u.userId,
        nickName: u.nickName || '未知用户',
        avatarUrl: avatarUrl,
        _isCloudAvatar: avatarUrl.startsWith('cloud://')
      };
    });

    // 转换云文件ID为临时链接
    if (cloudAvatarUrls.length > 0) {
      try {
        const uniqueUrls = [...new Set(cloudAvatarUrls)];
        const tempUrlRes = await cloud.getTempFileURL({
          fileList: uniqueUrls
        });
        if (tempUrlRes.fileList) {
          const cloudIdToUrl = {};
          tempUrlRes.fileList.forEach(item => {
            cloudIdToUrl[item.fileID] = item.tempFileURL || item.download_url || item.fileID;
          });
          users.forEach(u => {
            if (u._isCloudAvatar && cloudIdToUrl[u.avatarUrl]) {
              u.avatarUrl = cloudIdToUrl[u.avatarUrl];
            }
            delete u._isCloudAvatar;
          });
        }
      } catch (e) {
        console.error('转换头像临时链接失败:', e);
        users.forEach(u => delete u._isCloudAvatar);
      }
    }

    return {
      success: true,
      data: users
    };

  } catch (e) {
    console.error('searchVenueUsers error:', e);
    return { success: false, error: e.message || '搜索失败' };
  }
};
