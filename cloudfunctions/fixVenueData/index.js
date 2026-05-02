const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  try {
    // 查询所有缺少 approved 或 status 字段的 venue 记录
    const allVenues = await db.collection('venues').get();

    const toFix = allVenues.data.filter(v => {
      return v.approved === undefined || v.approved === false || !v.status;
    });

    if (toFix.length === 0) {
      return { success: true, data: { fixed: 0, message: '无需修复的数据' } };
    }

    let fixedCount = 0;
    const errors = [];

    for (const venue of toFix) {
      try {
        const updateData = {
          updatedAt: db.serverDate()
        };

        if (venue.approved === undefined || venue.approved === false) {
          updateData.approved = true;
          updateData.approvedAt = db.serverDate();
        }

        if (!venue.status) {
          updateData.status = 'active';
        }

        await db.collection('venues').doc(venue._id).update({
          data: updateData
        });

        fixedCount++;
      } catch (e) {
        errors.push({ id: venue._id, name: venue.name, error: e.message });
      }
    }

    return {
      success: true,
      data: {
        total: toFix.length,
        fixed: fixedCount,
        errors: errors.length > 0 ? errors : null,
        message: `共修复 ${fixedCount}/${toFix.length} 条场地数据`
      }
    };
  } catch (e) {
    console.error('fixVenueData error:', e);
    return { success: false, error: e.message || '数据修复失败' };
  }
};
