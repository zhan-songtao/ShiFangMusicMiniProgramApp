const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { action, data } = event;

  try {
    switch (action) {
      case 'list':
        return await getMessages(openid, data);
      case 'detail':
        return await getMessageDetail(data);
      case 'markRead':
        return await markAsRead(data);
      case 'send':
        return await sendMessage(data);
      default:
        return { success: false, message: '未知的操作类型' };
    }
  } catch (error) {
    console.error('消息管理云函数错误:', error);
    return { success: false, message: error.message || '服务器错误' };
  }
};

async function getMessages(openid, params) {
  const { page = 1, pageSize = 20, type } = params || {};
  const skip = (page - 1) * pageSize;

  var where = { userId: openid };
  if (type) where.type = type;

  const countResult = await db.collection('messages')
    .where(where)
    .count();

  const records = await db.collection('messages')
    .where(where)
    .orderBy('createTime', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  const formatted = records.data.map(msg => ({
    ...msg,
    createTime: formatDate(msg.createTime)
  }));

  return {
    success: true,
    data: {
      list: formatted,
      total: countResult.total,
      page,
      pageSize,
      totalPages: Math.ceil(countResult.total / pageSize)
    }
  };
}

async function getMessageDetail(data) {
  const result = await db.collection('messages').doc(data.id).get();
  if (!result.data) throw new Error('消息不存在');
  return { success: true, data: result.data };
}

async function markAsRead(data) {
  await db.collection('messages').doc(data.id).update({
    data: { isRead: true, updateTime: new Date() }
  });
  return { success: true, message: '已标记为已读' };
}

async function sendMessage(data) {
  const { userId, type, title, content } = data;
  const now = new Date();
  const result = await db.collection('messages').add({
    data: {
      userId,
      type: type || 'system',
      title,
      content,
      isRead: false,
      createTime: now,
      updateTime: now
    }
  });
  return { success: true, data: { messageId: result._id } };
}

function formatDate(date) {
  if (!date) return '';
  if (typeof date === 'object' && date._seconds) date = new Date(date._seconds * 1000);
  else if (typeof date === 'string') date = new Date(date);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${h}:${min}`;
}
