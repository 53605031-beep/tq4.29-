const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const { cancelAllStaleRecruitingMatches } = require('./matchExpiry');

/**
 * 自动取消过期招募中球局（定时兜底）
 * 规则与 createMatch/joinMatch 惰性纠正、matchList 过滤一致，见 utils/matchExpiry.js
 */
exports.main = async (event, context) => {
  try {
    const { cancelledCount, cancelledIds } = await cancelAllStaleRecruitingMatches(db);

    if (cancelledCount === 0) {
      return {
        success: true,
        data: {
          cancelledCount: 0,
          message: '没有过期球局需要处理'
        }
      };
    }

    console.log(`自动取消 ${cancelledCount} 个过期球局`);

    return {
      success: true,
      data: {
        cancelledCount,
        cancelledIds,
        message: `成功取消 ${cancelledCount} 个过期球局`
      }
    };
  } catch (e) {
    console.error('autoCancelExpiredMatches error:', e);
    return {
      success: false,
      error: e.message || '自动取消过期球局失败'
    };
  }
};
