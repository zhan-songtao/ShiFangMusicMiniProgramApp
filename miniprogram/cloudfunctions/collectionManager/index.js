// collectionManager/index.js
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const collection = db.collection('collections');
const activities = db.collection('activities');

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { action, data } = event;

  try {
    switch (action) {
      // 检查是否已收藏
      case 'check': {
        const { activityId } = data;
        if (!activityId) {
          return {
            success: false,
            message: '缺少活动ID'
          };
        }

        const result = await collection.where({
          openid: openid,
          activityId: activityId,
          isActive: true
        }).get();

        return {
          success: true,
          data: {
            isCollected: result.data.length > 0
          }
        };
      }

      // 创建收藏记录
      case 'create': {
        const { activityId, activity } = data;
        if (!activityId) {
          return {
            success: false,
            message: '缺少活动ID'
          };
        }

        // 先检查是否已收藏
        const checkResult = await collection.where({
          openid: openid,
          activityId: activityId,
          isActive: true
        }).get();

        if (checkResult.data.length > 0) {
          return {
            success: false,
            message: '已收藏'
          };
        }

        // 如果没有传递activity信息，从数据库获取
        let activityInfo = activity;
        if (!activityInfo) {
          const activityResult = await activities.doc(activityId).get();
          activityInfo = activityResult.data;
        }

        // 创建收藏记录
        const result = await collection.add({
          data: {
            openid: openid,
            activityId: activityId,
            activityTitle: activityInfo.title,
            activityDate: activityInfo.date,
            activityTime: activityInfo.time,
            activityLocation: activityInfo.location,
            activityType: activityInfo.type,
            image: activityInfo.image,
            isActive: true,
            createTime: new Date(),
            updateTime: new Date()
          }
        });

        return {
          success: true,
          data: {
            collectionId: result._id
          }
        };
      }

      // 取消收藏
      case 'cancel': {
        const { collectionId, activityId } = data;

        if (!collectionId && !activityId) {
          return {
            success: false,
            message: '缺少收藏ID或活动ID'
          };
        }

        let filter = { openid: openid, isActive: true };
        if (collectionId) {
          filter._id = collectionId;
        } else if (activityId) {
          filter.activityId = activityId;
        }

        const result = await collection.where(filter).update({
          data: {
            isActive: false,
            updateTime: new Date()
          }
        });

        return {
          success: true,
          data: {
            updated: result.stats.updated > 0
          }
        };
      }

      // 获取收藏列表
      case 'list': {
        const { page = 1, pageSize = 10 } = data.params || {};
        const skip = (page - 1) * pageSize;

        // 获取总数量
        const countResult = await collection.where({
          openid: openid,
          isActive: true
        }).count();

        // 获取列表数据
        const listResult = await collection.where({
          openid: openid,
          isActive: true
        })
          .orderBy('createTime', 'desc')
          .skip(skip)
          .limit(pageSize)
          .get();

        return {
          success: true,
          data: {
            list: listResult.data,
            total: countResult.total,
            page: page,
            pageSize: pageSize,
            totalPages: Math.ceil(countResult.total / pageSize)
          }
        };
      }

      default:
        return {
          success: false,
          message: '未知操作'
        };
    }
  } catch (error) {
    console.error('collectionManager error:', error);
    return {
      success: false,
      message: error.message || '服务器错误',
      error: error
    };
  }
};