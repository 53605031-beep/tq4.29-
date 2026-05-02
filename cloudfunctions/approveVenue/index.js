const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { OPENID } = wxContext;
  const { applicationId, approved, type, reason } = event;

  // 写入通知（内部函数，直接使用当前上下文的 OPENID）
  async function addNotification(data) {
    const { toUserId, type, title, content, relatedId, relatedType } = data;
    if (!toUserId || !type || !title) {
      console.warn('addNotification 缺少必要参数:', data);
      return { success: false, error: '参数不完整' };
    }
    try {
      await db.collection('notifications').add({
        data: {
          toUserId,
          fromUserId: OPENID,
          type,
          title,
          content: content || '',
          relatedId: relatedId || '',
          relatedType: relatedType || '',
          isRead: false,
          createdAt: db.serverDate()
        }
      });
      return { success: true };
    } catch (e) {
      console.error('写入通知失败:', e);
      return { success: false, error: e.message };
    }
  }

  if (!applicationId) {
    return { success: false, error: '缺少申请ID' };
  }

  try {
    // 商家入驻申请
    if (type === 'merchant') {
      const appRes = await db.collection('merchant-applications').doc(applicationId).get();
      if (!appRes.data) {
        return { success: false, error: '申请不存在' };
      }
      const app = appRes.data;
      if (app.status === 'approved') {
        return { success: false, error: '该申请已审核通过' };
      }
      if (app.status === 'rejected') {
        return { success: false, error: '该申请已被拒绝，请让商家重新提交' };
      }

      await db.collection('merchant-applications').doc(applicationId).update({
        data: {
          status: approved ? 'approved' : 'rejected',
          reviewedAt: db.serverDate(),
          reviewedBy: OPENID,
          rejectReason: reason || '',
          updatedAt: db.serverDate()
        }
      });

      // 发送通知给申请人
      const notificationResult = await addNotification({
        toUserId: app.applicantId,
        type: approved ? 'review_approve' : 'review_reject',
        title: approved ? '商家入驻审核通过' : '商家入驻审核未通过',
        content: approved
          ? `恭喜！您的商家入驻申请已审核通过，球房"${app.hallName}"已成功创建。`
          : `抱歉，您的商家入驻申请未通过审核。原因：${reason || '未说明'}，请重新提交或联系管理员。`,
        relatedId: applicationId,
        relatedType: 'merchant_application'
      });

      let venueId = '';
      if (approved) {
        // 先查是否已有同名同地址的 venue
        const existingVenue = await db.collection('venues')
          .where({ name: app.hallName, address: app.address })
          .limit(1)
          .get();

        if (existingVenue.data.length > 0) {
          // 关联已有 venue，补充商家信息
          venueId = existingVenue.data[0]._id;
          const existingStats = existingVenue.data[0].stats || {};
          await db.collection('venues').doc(venueId).update({
            data: {
              phone: app.phone,
              source: 'merchant',
              merchantApplicationId: applicationId,
              location: app.location || existingVenue.data[0].location || null,
              photoUrls: app.photoUrls || existingVenue.data[0].photoUrls || [],
              approved: true,
              approvedAt: db.serverDate(),
              approvedBy: OPENID,
              stats: existingStats.matchTotal !== undefined ? existingStats : {
                matchTotal: 0,
                matchTotalGrowth: 0,
                completionRate: 0,
                matchFrequency: 0,
                avgWaitTime: 0,
                responseRate: 0,
                mintBeanRate: 0,
                avgReputation: 0,
                weeklyRetention: [0, 0, 0, 0]
              },
              updatedAt: db.serverDate()
            }
          });
        } else {
          // 创建新 venue
          const venueRes = await db.collection('venues').add({
            data: {
              name: app.hallName,
              address: app.address,
              phone: app.phone,
              openTime: '09:00',
              closeTime: '23:00',
              sportType: '台球',
              location: app.location || null,
              photoUrls: app.photoUrls || [],
              tags: [],
              status: 'active',
              source: 'merchant',
              approved: true,
              approvedAt: db.serverDate(),
              approvedBy: OPENID,
              applicantId: app.applicantId,
              merchantApplicationId: applicationId,
              stats: {
                matchTotal: 0,
                matchTotalGrowth: 0,
                completionRate: 0,
                matchFrequency: 0,
                avgWaitTime: 0,
                responseRate: 0,
                mintBeanRate: 0,
                avgReputation: 0,
                weeklyRetention: [0, 0, 0, 0]
              },
              createdAt: db.serverDate(),
              updatedAt: db.serverDate()
            }
          });
          venueId = venueRes._id;
        }

        // 将用户设为商家身份
        await db.collection('users').where({ userId: app.applicantId }).update({
          data: {
            isMerchant: true,
            merchantVenueId: venueId,
            merchantApplicationId: applicationId,
            myVenueIds: db.command.push(venueId),
            updatedAt: db.serverDate()
          }
        });
      }

      return {
        success: true,
        data: {
          applicationId,
          status: approved ? 'approved' : 'rejected',
          venueId,
          notificationSent: notificationResult.success
        }
      };
    }

    // 球房添加申请（来自 add-venue 页面）
    if (type === 'venue') {
      const appRes = await db.collection('venue-applications').doc(applicationId).get();
      if (!appRes.data) {
        return { success: false, error: '申请不存在' };
      }
      const app = appRes.data;
      if (app.status === 'approved') {
        return { success: false, error: '该申请已审核通过' };
      }

      await db.collection('venue-applications').doc(applicationId).update({
        data: {
          status: approved ? 'approved' : 'rejected',
          reviewedAt: db.serverDate(),
          reviewedBy: OPENID,
          rejectReason: reason || '',
          updatedAt: db.serverDate()
        }
      });

      // 发送通知给申请人
      const notificationResult = await addNotification({
        toUserId: app.applicantId,
        type: approved ? 'review_approve' : 'review_reject',
        title: approved ? '球房添加审核通过' : '球房添加审核未通过',
        content: approved
          ? `恭喜！您提交的新球房"${app.name}"已审核通过。`
          : `抱歉，您提交的新球房"${app.name}"未通过审核。原因：${reason || '未说明'}，请重新提交或联系管理员。`,
        relatedId: applicationId,
        relatedType: 'venue_application'
      });

      let venueId = '';
      if (approved) {
        // 先查是否已有同名同地址的 venue
        const existingVenue = await db.collection('venues')
          .where({ name: app.name, address: app.address })
          .limit(1)
          .get();

        if (existingVenue.data.length > 0) {
          // 关联已有 venue
          venueId = existingVenue.data[0]._id;
          const existingStats = existingVenue.data[0].stats || {};
          await db.collection('venues').doc(venueId).update({
            data: {
              phone: app.phone,
              venueApplicationId: applicationId,
              openTime: app.openTime || existingVenue.data[0].openTime || '09:00',
              closeTime: app.closeTime || existingVenue.data[0].closeTime || '23:00',
              sportType: app.sportType || existingVenue.data[0].sportType || '台球',
              location: app.location || existingVenue.data[0].location || null,
              approved: true,
              approvedAt: db.serverDate(),
              approvedBy: OPENID,
              stats: existingStats.matchTotal !== undefined ? existingStats : {
                matchTotal: 0,
                matchTotalGrowth: 0,
                completionRate: 0,
                matchFrequency: 0,
                avgWaitTime: 0,
                responseRate: 0,
                mintBeanRate: 0,
                avgReputation: 0,
                weeklyRetention: [0, 0, 0, 0]
              },
              updatedAt: db.serverDate()
            }
          });
        } else {
          // 创建新 venue
          const venueRes = await db.collection('venues').add({
            data: {
              name: app.name,
              address: app.address,
              phone: app.phone,
              openTime: app.openTime || '09:00',
              closeTime: app.closeTime || '23:00',
              sportType: app.sportType || '台球',
              location: app.location || null,
              photoUrls: [],
              tags: [],
              status: 'active',
              source: 'venue_add',
              approved: true,
              approvedAt: db.serverDate(),
              approvedBy: OPENID,
              applicantId: app.applicantId,
              venueApplicationId: applicationId,
              stats: {
                matchTotal: 0,
                matchTotalGrowth: 0,
                completionRate: 0,
                matchFrequency: 0,
                avgWaitTime: 0,
                responseRate: 0,
                mintBeanRate: 0,
                avgReputation: 0,
                weeklyRetention: [0, 0, 0, 0]
              },
              createdAt: db.serverDate(),
              updatedAt: db.serverDate()
            }
          });
          venueId = venueRes._id;
        }

        // 更新用户 myVenueIds
        await db.collection('users').where({ userId: app.applicantId }).update({
          data: {
            myVenueIds: db.command.push(venueId),
            updatedAt: db.serverDate()
          }
        });
      }

      return {
        success: true,
        data: {
          applicationId,
          status: approved ? 'approved' : 'rejected',
          venueId,
          notificationSent: notificationResult.success
        }
      };
    }

    return { success: false, error: '未知申请类型' };
  } catch (e) {
    console.error('approveVenue error:', e);
    return { success: false, error: e.message || '审核操作失败' };
  }
};
