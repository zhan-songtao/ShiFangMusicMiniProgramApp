// activityManager/index.js
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();
const _ = db.command;
const { checkTextSecurity } = require('./security.js');

const ACTIVITY_COLLECTION = 'activities';

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data, params } = event;
  
  try {
    switch (action) {
      case 'create':
        return await createActivity(data);
      case 'list':
        // 兼容前端直接在data中传递参数和在data.params中传递参数的两种方式
        return await getActivityList(params || data?.params || data);
      case 'detail':
        return await getActivityDetail(data?.id || params?.id);
      case 'update':
        return await updateActivity(data);
      case 'delete':
        return await deleteActivity(data?.id || params?.id);
      case 'cancel':
        return await cancelActivity(wxContext.OPENID, data);
      default:
        return {
          success: false,
          message: '未知的操作类型'
        };
    }
  } catch (error) {
    console.error('活动管理云函数错误:', error);
    return {
      success: false,
      message: error.message || '服务器错误',
      error: error
    };
  }
};

// 创建活动
async function createActivity(activityData) {
  // 内容安全检查
  const titleOk = await checkTextSecurity(activityData.title);
  const descOk = await checkTextSecurity(activityData.description);
  if (!titleOk || !descOk) {
    throw new Error('内容包含违规信息，请修改后重试');
  }

  const now = new Date();

  if (activityData.image && !isValidFileID(activityData.image)) {
    throw new Error('图片格式不正确，请使用有效的云存储fileID');
  }
  
  const data = {
    ...activityData,
    createTime: now,
    updateTime: now,
    enrolledCount: activityData.enrolledCount || 0, // 初始报名人数为0
    status: activityData.status || 'draft' // 默认草稿状态，需审核通过后发布
  };
  
  // 确保日期字段格式正确
  if (data.date && typeof data.date === 'string') {
    data.date = new Date(data.date);
  }
  
  const result = await db.collection(ACTIVITY_COLLECTION).add({
    data: data
  });
  
  return {
    success: true,
    data: {
      activityId: result._id,
      ...data
    }
  };
}

// 获取活动列表
async function getActivityList(params) {
  // 处理参数：如果params本身就是参数对象，直接解构；如果params是嵌套对象，则从其内部解构
  const { page = 1, pageSize = 10, type, keyword, creatorOpenid } = params || {};
  const skip = (page - 1) * pageSize;

  let query = db.collection(ACTIVITY_COLLECTION);
  let whereConditions = {};

  // 数据隔离：按创建者过滤
  if (creatorOpenid) {
    whereConditions.creatorOpenid = creatorOpenid;
  } else {
    // 公开列表仅展示已审核通过的活跃活动
    whereConditions.auditStatus = 'approved';
    whereConditions.status = 'active';
  }
  
  // 按活动分类筛选 (新版typeCategory优先，兼容旧版type字段)
  if (type && type !== '') {
    var _ = db.command;
    whereConditions = _.and([
      whereConditions,
      _.or([{ typeCategory: type }, { type: type }])
    ]);
  }
  
  // 如果有搜索关键词，则添加搜索条件
  if (keyword) {
    whereConditions = {
      ...whereConditions,
      $or: [
        { title: db.RegExp({ regexp: keyword, options: 'i' }) },
        { description: db.RegExp({ regexp: keyword, options: 'i' }) }
      ]
    };
  }
  
  // 如果有查询条件，则应用where
  if (Object.keys(whereConditions).length > 0) {
    query = query.where(whereConditions);
  }
  
  // 按活动日期倒序排序，最新的日期置顶
  query = query.orderBy('date', 'desc');
  
  // 查询总数
  const countResult = await query.count();
  const total = countResult.total;
  
  // 查询数据
  const records = await query.skip(skip).limit(pageSize).get();
  
  return {
    success: true,
    data: {
      list: records.data,
      total: total,
      page: page,
      pageSize: pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  };
}

// 获取活动详情
async function getActivityDetail(activityId) {
  const result = await db.collection(ACTIVITY_COLLECTION).doc(activityId).get();
  
  if (!result.data) {
    throw new Error('活动不存在');
  }
  
  let activity = result.data;
  
  // 验证图片fileID是否有效，如果无效，保留原始fileID
  // 前端会处理无效fileID的情况，使用默认图片作为fallback
  // 这样前端可以继续尝试获取临时文件链接
  if (!activity.image) {
    activity.image = '';
  }
  
  return {
    success: true,
    data: activity
  };
}

// 更新活动
async function updateActivity(updateData) {
  const { id, ...data } = updateData;

  // 内容安全检查
  if (data.title) {
    const titleOk = await checkTextSecurity(data.title);
    if (!titleOk) throw new Error('标题包含违规信息');
  }
  if (data.description) {
    const descOk = await checkTextSecurity(data.description);
    if (!descOk) throw new Error('描述包含违规信息');
  }

  // 保护敏感状态字段：普通用户不可自行修改 auditStatus
  if (data.auditStatus) delete data.auditStatus;

  data.updateTime = new Date();

  // 验证图片字段格式（如果存在）
  if (data.image && !isValidFileID(data.image)) {
    throw new Error('图片格式不正确，请使用有效的云存储fileID');
  }

  // 确保日期字段格式正确
  if (data.date && typeof data.date === 'string') {
    data.date = new Date(data.date);
  }

  const result = await db.collection(ACTIVITY_COLLECTION).doc(id).update({
    data: data
  });

  // 检查是否更新成功
  if (result.stats.updated === 0) {
    throw new Error('活动不存在或更新失败');
  }

  return {
    success: true,
    message: '活动更新成功',
    updatedCount: result.stats.updated
  };
}

// 主理人主动取消/下架自己的活动
async function cancelActivity(openid, data) {
  var doc = await db.collection(ACTIVITY_COLLECTION).doc(data.id).get();
  if (!doc.data) throw new Error('活动不存在');
  if (doc.data.creatorOpenid !== openid) throw new Error('无权操作此活动');
  if (doc.data.status === 'cancelled') throw new Error('活动已取消');

  await db.collection(ACTIVITY_COLLECTION).doc(data.id).update({
    data: {
      status: 'cancelled',
      cancelTime: new Date(),
      cancelReason: data.reason || '主理人主动取消',
      updateTime: new Date()
    }
  });

  // 写入审核日志
  try {
    await db.collection('audit_logs').add({
      data: {
        type: 'activity',
        targetId: data.id,
        action: 'cancelled',
        operator: openid,
        note: data.reason || '主理人主动取消',
        createTime: new Date()
      }
    });
  } catch (e) {}

  return { success: true, message: '活动已取消' };
}

// 删除活动
async function deleteActivity(activityId) {
  const result = await db.collection(ACTIVITY_COLLECTION).doc(activityId).remove();
  
  // 检查是否删除成功
  if (result.stats.removed === 0) {
    throw new Error('活动不存在或删除失败');
  }
  
  return {
    success: true,
    message: '活动删除成功',
    removedCount: result.stats.removed
  };
}

/**
 * 验证云存储fileID格式
 * @param {String} fileID 云存储文件ID
 * @returns {Boolean} 是否为有效的fileID
 */
function isValidFileID(fileID) {
  // 简单验证fileID格式，实际应用中可能需要更严格的验证
  return typeof fileID === 'string' && fileID.startsWith('cloud://');
}