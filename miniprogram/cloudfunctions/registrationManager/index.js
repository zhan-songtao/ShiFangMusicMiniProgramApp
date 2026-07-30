// registrationManager/index.js
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();
const _ = db.command;

// 集合名称
const REGISTRATION_COLLECTION = 'registrations';
const ACTIVITY_COLLECTION = 'activities';

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data, ...restParams } = event;
  
  try {
    switch (action) {
      case 'create':
        return await createRegistration(data, wxContext.OPENID);
      case 'userList':
      case 'getUserRegistrations': // 兼容新的action名称
        return await getUserRegistrations(wxContext.OPENID, data);
      case 'activityList':
        // activityList动作参数直接从event获取，不需要嵌套在data中
        return await getActivityRegistrations(restParams);
      case 'update':
        return await updateRegistration(data, wxContext.OPENID);
      case 'cancel':
      case 'cancelRegistration': // 兼容新的action名称
        return await cancelRegistration(data.id || data.registrationId, wxContext.OPENID);
      case 'check':
        return await checkRegistration(data.activityId, wxContext.OPENID);
      default:
        return {
          success: false,
          message: '未知的操作类型'
        };
    }
  } catch (error) {
    console.error('报名管理云函数错误:', error);
    return {
      success: false,
      message: error.message || '服务器错误',
      error: error
    };
  }
};

// 创建报名记录
async function createRegistration(registrationData, openid) {
  // 检查是否已经报名（只检查已确认和待确认状态的记录）
  const existingRegistration = await db.collection(REGISTRATION_COLLECTION)
    .where({
      activityId: registrationData.activityId,
      openid: openid,
      status: _.in(['confirmed', 'pending']) // 只检查已确认和待确认的报名
    })
    .get();
  
  if (existingRegistration.data.length > 0) {
    throw new Error('您已经报名过该活动');
  }
  
  // 检查活动是否存在且有效
  const activity = await db.collection(ACTIVITY_COLLECTION)
    .doc(registrationData.activityId)
    .get();
  
  if (!activity.data) {
    throw new Error('活动不存在');
  }
  
  // 活动状态检查：允许 active 和 ongoing，closed 禁止报名
  if (activity.data.status === 'closed') {
    throw new Error('活动已结束');
  }
  // 日期检查：活动日期已过则禁止报名
  if (activity.data.date) {
    const actDate = new Date(activity.data.date);
    const today = new Date();
    const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const actDay = new Date(actDate.getFullYear(), actDate.getMonth(), actDate.getDate());
    if (actDay < todayDate) {
      throw new Error('活动已结束');
    }
  }
  
  // 检查活动人数是否已满
  if (activity.data.maxParticipants && activity.data.enrolledCount >= activity.data.maxParticipants) {
    throw new Error('活动报名人数已满');
  }
  
  // 开启事务
  const transaction = await db.startTransaction();
  
  try {
    // 创建报名记录
    const now = new Date();
    const registrationResult = await transaction.collection(REGISTRATION_COLLECTION).add({
      data: {
        ...registrationData,
        openid: openid,
        createTime: now,
        updateTime: now,
        status: 'confirmed' // 默认为确认状态
      }
    });
    
    // 更新活动报名人数
    await transaction.collection(ACTIVITY_COLLECTION)
      .doc(registrationData.activityId)
      .update({
        data: {
          enrolledCount: _.inc(1),
          updateTime: now
        }
      });
    
    // 提交事务
    await transaction.commit();

    // 发送报名成功消息
    await sendNotification(openid, 'activity', '报名成功', `您已成功报名活动"${activity.data.title}"，请准时参加！`);

    return {
      success: true,
      data: {
        registrationId: registrationResult._id,
        ...registrationData,
        status: 'confirmed'
      }
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

// 获取用户的报名历史
async function getUserRegistrations(openid, params) {
  const { page = 1, pageSize = 10, status } = params;
  const skip = (page - 1) * pageSize;
  
  // 构建查询条件
  let query = db.collection(REGISTRATION_COLLECTION)
    .where({
      openid: openid
    });
  
  // 如果指定了状态，则按状态筛选
  if (status) {
    query = query.where({
      status: status
    });
  }
  
  // 按创建时间倒序排序
  query = query.orderBy('createTime', 'desc');
  
  // 查询总数
  const countResult = await query.count();
  const total = countResult.total;
  
  // 查询数据
  const records = await query.skip(skip).limit(pageSize).get();
  
  // 格式化时间并获取活动详细信息
  const formattedRegistrations = await Promise.all(records.data.map(async reg => {
    // 转换日期格式为更友好的显示方式
    if (reg.createTime) {
      reg.createTime = formatDate(reg.createTime);
    }
    
    // 获取活动详细信息
    let activityTitle = '';
    let activityDate = '';
    let activityLocation = '';
    let activityImage = '';
    let activityExists = false;

    try {
      const activity = await db.collection(ACTIVITY_COLLECTION)
        .doc(reg.activityId)
        .get();

      if (activity.data) {
        activityExists = true;
        activityTitle = activity.data.title || '';
        activityDate = activity.data.date || '';
        activityLocation = activity.data.location || '';
        activityImage = activity.data.image || '';

        if (activityDate) {
          activityDate = formatDate(activityDate);
        }
      }
    } catch (error) {
      console.error(`获取活动${reg.activityId}详情失败:`, error);
    }

    // 跳过已删除的活动
    if (!activityExists && !activityTitle) return null;

    reg.activityTitle = activityTitle;
    reg.activityDate = activityDate;
    reg.activityLocation = activityLocation;
    reg.activityImage = activityImage;

    return reg;
  }));
  
  // 过滤已删除的活动
  var validList = formattedRegistrations.filter(function(r) { return r !== null; });

  return {
    success: true,
    data: {
      list: validList,
      total: validList.length,
      page: page,
      pageSize: pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  };
}

// 获取活动的报名用户列表
async function getActivityRegistrations(params) {
  const { activityId, page = 1, pageSize = 10 } = params;
  const skip = (page - 1) * pageSize;
  
  // 查询总数，只统计未取消的报名记录
  const countResult = await db.collection(REGISTRATION_COLLECTION)
    .where({
      activityId: activityId,
      status: _.in(['confirmed', 'pending']) // 只统计确认和待确认状态的记录
    })
    .count();
  
  const total = countResult.total;
  
  // 查询数据，只返回未取消的报名记录
  const records = await db.collection(REGISTRATION_COLLECTION)
    .where({
      activityId: activityId,
      status: _.in(['confirmed', 'pending']) // 只返回确认和待确认状态的记录
    })
    .orderBy('createTime', 'asc')
    .skip(skip)
    .limit(pageSize)
    .get();
  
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

// 更新报名记录
async function updateRegistration(updateData, openid) {
  const { id, ...data } = updateData;

  // 验证报名记录所有权
  const record = await db.collection(REGISTRATION_COLLECTION).doc(id).get();
  if (!record.data || record.data.openid !== openid) {
    throw new Error('报名记录不存在或无权操作');
  }

  data.updateTime = new Date();
  await db.collection(REGISTRATION_COLLECTION).doc(id).update({
    data: data
  });

  return {
    success: true,
    message: '报名记录更新成功'
  };
}

// 取消报名
async function cancelRegistration(registrationId, openid) {
  // 开启事务
  const transaction = await db.startTransaction();
  
  try {
    // 查找报名记录，只有非取消状态的才能取消
    const registrationResult = await transaction.collection(REGISTRATION_COLLECTION)
      .where({
        _id: registrationId,
        openid: openid,
        status: _.neq('cancelled')
      })
      .get();
    
    if (registrationResult.data.length === 0) {
      await transaction.rollback();
      throw new Error('报名记录不存在或已被取消');
    }
    
    const registration = registrationResult.data[0];
    
    // 更新报名状态为已取消
    await transaction.collection(REGISTRATION_COLLECTION)
      .doc(registrationId)
      .update({
        data: {
          status: 'cancelled',
          updateTime: new Date()
        }
      });
    
    // 减少活动报名人数
    await transaction.collection(ACTIVITY_COLLECTION)
      .doc(registration.activityId)
      .update({
        data: {
          enrolledCount: _.inc(-1),
          updateTime: new Date()
        }
      });
    
    // 提交事务
    await transaction.commit();

    // 发送取消报名消息
    const activity = await db.collection(ACTIVITY_COLLECTION).doc(registration.activityId).get();
    await sendNotification(openid, 'activity', '报名已取消', `您已取消报名活动"${activity.data?.title || '未知活动'}"`);

    return {
      success: true,
      message: '取消报名成功'
    };
  } catch (error) {
    // 回滚事务
    await transaction.rollback();
    throw error;
  }
}

// 检查用户是否已经报名活动
async function checkRegistration(activityId, openid) {
  console.log('检查报名状态:', { activityId, openid });
  
  const result = await db.collection(REGISTRATION_COLLECTION)
    .where({
      activityId: activityId,
      openid: openid,
      status: _.in(['confirmed', 'pending']) // 只检查已确认和待确认的报名，排除已取消状态
    })
    .get();
  
  console.log('报名状态检查结果:', { isRegistered: result.data.length > 0, registration: result.data[0] });
  
  return {
    success: true,
    data: {
      isRegistered: result.data.length > 0,
      registration: result.data.length > 0 ? result.data[0] : null
    }
  };
}

/**
 * 格式化日期
 */
function formatDate(date) {
  if (!date) return '';
  
  // 处理云数据库的时间戳
  if (typeof date === 'object' && date._seconds) {
    date = new Date(date._seconds * 1000);
  } else if (typeof date === 'string') {
    date = new Date(date);
  }
  
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

async function sendNotification(userId, type, title, content) {
  try {
    const now = new Date();
    await db.collection('messages').add({
      data: { userId, type, title, content, isRead: false, createTime: now, updateTime: now }
    });
  } catch (error) {
    console.error('发送消息通知失败:', error);
  }
}