// announcementManager/index.js
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();
const _ = db.command;

// 公告表名
const ANNOUNCEMENT_COLLECTION = 'announcements';

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  
  try {
    switch (action) {
      case 'create':
        return await createAnnouncement(data);
      case 'list':
        return await getAnnouncementList(data);
      case 'detail':
        return await getAnnouncementDetail(data.id);
      case 'update':
        return await updateAnnouncement(data);
      case 'delete':
        return await deleteAnnouncement(data.id);
      default:
        return {
          success: false,
          message: '未知的操作类型'
        };
    }
  } catch (error) {
    console.error('公告管理云函数错误:', error);
    return {
      success: false,
      message: error.message || '服务器错误',
      error: error
    };
  }
};

// 创建公告
async function createAnnouncement(announcementData) {
  // 添加创建时间和更新时间
  const now = new Date();
  const data = {
    ...announcementData,
    createTime: now,
    updateTime: now,
    isTop: announcementData.isTop || false, // 是否置顶
    status: announcementData.status || 'active' // 默认为激活状态
  };
  
  const result = await db.collection(ANNOUNCEMENT_COLLECTION).add({
    data: data
  });
  
  return {
    success: true,
    data: {
      announcementId: result._id,
      ...data
    }
  };
}

// 获取公告列表
async function getAnnouncementList(params) {
  const { page = 1, pageSize = 20, keyword } = params;
  const skip = (page - 1) * pageSize;
  
  // 构建查询条件
  let query = db.collection(ANNOUNCEMENT_COLLECTION);
  
  // 如果提供了关键词，则进行模糊搜索
  if (keyword) {
    query = query.where({
      title: db.RegExp({
        regexp: keyword,
        options: 'i',
      })
    });
  }
  
  // 按置顶状态和创建时间排序（置顶的在前，创建时间新的在前）
  query = query.orderBy('isTop', 'desc').orderBy('createTime', 'desc');
  
  // 查询总数
  const countResult = await query.count();
  const total = countResult.total;
  
  // 查询数据
  const records = await query.skip(skip).limit(pageSize).get();
  
  // 格式化时间
  const formattedAnnouncements = records.data.map(announcement => {
    // 转换日期格式为更友好的显示方式
    if (announcement.createTime) {
      announcement.createTime = formatDate(announcement.createTime);
    }
    return announcement;
  });
  
  return {
    success: true,
    data: {
      list: formattedAnnouncements,
      total: total,
      page: page,
      pageSize: pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  };
}

// 获取公告详情
async function getAnnouncementDetail(announcementId) {
  const result = await db.collection(ANNOUNCEMENT_COLLECTION).doc(announcementId).get();
  
  if (!result.data) {
    throw new Error('公告不存在');
  }
  
  // 格式化时间
  const announcement = result.data;
  if (announcement.createTime) {
    announcement.createTime = formatDate(announcement.createTime);
  }
  
  return {
    success: true,
    data: announcement
  };
}

// 更新公告
async function updateAnnouncement(updateData) {
  const { id, ...data } = updateData;
  
  // 添加更新时间
  data.updateTime = new Date();
  
  await db.collection(ANNOUNCEMENT_COLLECTION).doc(id).update({
    data: data
  });
  
  return {
    success: true,
    message: '公告更新成功'
  };
}

// 删除公告
async function deleteAnnouncement(announcementId) {
  await db.collection(ANNOUNCEMENT_COLLECTION).doc(announcementId).remove();
  
  return {
    success: true,
    message: '公告删除成功'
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
  
  return `${year}-${month}-${day}`;
}