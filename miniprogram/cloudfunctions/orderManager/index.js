const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { action, data } = event;

  try {
    switch (action) {
      case 'create':
        return await createOrder(openid, data);
      case 'list':
        return await getOrders(openid, data);
      case 'detail':
        return await getOrderDetail(data);
      case 'cancel':
        return await cancelOrder(data);
      default:
        return { success: false, message: '未知的操作类型' };
    }
  } catch (error) {
    console.error('订单管理云函数错误:', error);
    return { success: false, message: error.message || '服务器错误' };
  }
};

async function createOrder(openid, data) {
  const { activityId, amount, activityTitle } = data;
  if (!activityId) throw new Error('缺少活动ID');

  const now = new Date();
  const result = await db.collection('orders').add({
    data: {
      userId: openid,
      activityId,
      activityTitle: activityTitle || '',
      amount: amount || 0,
      status: 'pending',
      createTime: now,
      updateTime: now
    }
  });

  return {
    success: true,
    data: { orderId: result._id, status: 'pending' }
  };
}

async function getOrders(openid, params) {
  const { page = 1, pageSize = 10, status } = params || {};
  const skip = (page - 1) * pageSize;

  let query = db.collection('orders').where({ userId: openid });
  if (status) query = query.where({ status });

  const countResult = await query.count();
  const records = await query
    .orderBy('createTime', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  return {
    success: true,
    data: {
      list: records.data,
      total: countResult.total,
      page,
      pageSize,
      totalPages: Math.ceil(countResult.total / pageSize)
    }
  };
}

async function getOrderDetail(data) {
  const result = await db.collection('orders').doc(data.id).get();
  if (!result.data) throw new Error('订单不存在');
  return { success: true, data: result.data };
}

async function cancelOrder(data) {
  await db.collection('orders').doc(data.id).update({
    data: { status: 'cancelled', updateTime: new Date() }
  });
  return { success: true, message: '订单已取消' };
}
