const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, data, adminToken } = event;
  if (!adminToken) return { success: false, message: '无权限' };

  // Verify admin (simplified - reuse login's verify)
  const admin = await db.collection('users').where({ adminToken, userType: 'admin' }).get();
  if (!admin.data.length) return { success: false, message: '无权限' };
  const adminName = admin.data[0].nickName || '管理员';

  switch (action) {
    case 'realnameStats': return realnameStats();
    case 'realnameList': return realnameList(data);
    case 'realnameDetail': return realnameDetail(data.id);
    case 'realnameReview': return realnameReview(data, adminName);
    case 'organizerStats': return organizerStats();
    case 'organizerList': return organizerList(data);
    case 'organizerDetail': return organizerDetail(data.id);
    case 'organizerReview': return organizerReview(data, adminName);
    case 'auditLogs': return auditLogs(data);
    case 'dashboard': return dashboard();
    case 'activityStats': return activityStats();
    case 'activityList': return activityList(data);
    case 'activityReview': return activityReview(data, adminName);
    case 'activityBan': return activityBan(data, adminName);
    default: return { success: false, message: '未知操作' };
  }
};

async function realnameStats() {
  const coll = db.collection('realname_auth');
  const [pending, approved, rejected, total] = await Promise.all([
    coll.where({ status: 'pending' }).count(),
    coll.where({ status: 'approved' }).count(),
    coll.where({ status: 'rejected' }).count(),
    coll.count()
  ]);
  const today = new Date(new Date().setHours(0,0,0,0));
  const todayCount = await coll.where({ submitTime: _.gte(today) }).count();
  return { success: true, data: { pending: pending.total, approved: approved.total, rejected: rejected.total, total: total.total, today: todayCount.total } };
}

async function realnameList(data) {
  var { page = 1, pageSize = 20, status, keyword } = data || {};
  var query = db.collection('realname_auth');
  var where = {};
  if (status) where.status = status;
  if (keyword) {
    where.$or = [{ realName: db.RegExp({ regexp: keyword, options: 'i' }) }, { uid: db.RegExp({ regexp: keyword, options: 'i' }) }];
  }
  if (Object.keys(where).length) query = query.where(where);
  var total = (await query.count()).total;
  var list = (await query.orderBy('submitTime', 'desc').skip((page-1)*pageSize).limit(pageSize).get()).data;
  return { success: true, data: { list, total, page, pageSize } };
}

async function realnameDetail(id) {
  var doc = (await db.collection('realname_auth').doc(id).get()).data;
  if (!doc) return { success: false, message: '不存在' };
  // Get user info
  var userOpenid = doc.openid || doc.uid;
  var user = (await db.collection('users').where({ openid: userOpenid }).get()).data[0] || {};
  doc.userInfo = { nickName: user.nickName, avatarUrl: user.avatarUrl, registerTime: user.createTime };
  // Get history
  var history = (await db.collection('realname_auth').where({ uid: doc.uid }).orderBy('submitTime','desc').get()).data;
  doc.history = history;
  return { success: true, data: doc };
}

async function realnameReview(data, adminName) {
  var { id, status, reason } = data;
  if (!id || !status) return { success: false, message: '参数错误' };
  if (status === 'rejected' && !reason) return { success: false, message: '驳回必须填写原因' };
  var now = new Date();
  await db.collection('realname_auth').doc(id).update({ data: { status, rejectReason: reason || '', auditTime: now, auditAdmin: adminName, updateTime: now } });
  // Log
  await db.collection('audit_logs').add({ data: { type: 'realname', targetId: id, operator: adminName, result: status, remark: reason || '', createTime: now } });
  // Send message
  var auth = (await db.collection('realname_auth').doc(id).get()).data;
  if (auth) {
    await db.collection('messages').add({ data: { userId: auth.uid, type: 'system', title: status === 'approved' ? '实名认证已通过' : '实名认证未通过', content: status === 'approved' ? '恭喜！您的实名认证已通过。' : '您的实名认证未通过。原因：' + (reason || '未说明'), isRead: false, createTime: now } });
  }
  return { success: true, message: '审核完成' };
}

// Organizer (主理人入驻)
async function organizerStats() {
  var coll = db.collection('entry_applications');
  var [pending, approved, rejected, total] = await Promise.all([
    coll.where({ status: 'pending' }).count(), coll.where({ status: 'approved' }).count(),
    coll.where({ status: 'rejected' }).count(), coll.count()
  ]);
  return { success: true, data: { pending: pending.total, approved: approved.total, rejected: rejected.total, total: total.total } };
}

async function organizerList(data) {
  var { page = 1, pageSize = 20, status, keyword } = data || {};
  var query = db.collection('entry_applications');
  var where = {};
  if (status) where.status = status;
  if (keyword) where.$or = [{ name: db.RegExp({ regexp: keyword, options: 'i' }) }, { openid: db.RegExp({ regexp: keyword, options: 'i' }) }];
  if (Object.keys(where).length) query = query.where(where);
  var total = (await query.count()).total;
  var list = (await query.orderBy('createTime', 'desc').skip((page-1)*pageSize).limit(pageSize).get()).data;
  return { success: true, data: { list, total, page, pageSize } };
}

async function organizerDetail(id) {
  console.log('organizerDetail called with id:', id);
  var doc = (await db.collection('entry_applications').doc(id).get()).data;
  console.log('organizerDetail doc keys:', Object.keys(doc || {}));
  if (!doc) return { success: false, message: '不存在' };
  var userOpenid = doc.openid || doc.uid;
  var user = (await db.collection('users').where({ openid: userOpenid }).get()).data[0] || {};
  doc.userInfo = { nickName: user.nickName, avatarUrl: user.avatarUrl, registerTime: user.createTime };
  return { success: true, data: doc };
}

async function organizerReview(data, adminName) {
  console.log('organizerReview received:', JSON.stringify(data));
  var id = data.id, status = data.status, reason = data.reason || '';
  if (!id || !status) { console.log('Missing id or status, data:', JSON.stringify(data)); return { success: false, message: '参数错误' }; }
  if (status === 'rejected' && !reason) return { success: false, message: '驳回必须填写原因' };
  var now = new Date();
  await db.collection('entry_applications').doc(id).update({ data: { status, rejectReason: reason || '', auditTime: now, auditAdmin: adminName, updateTime: now } });
  await db.collection('audit_logs').add({ data: { type: 'organizer', targetId: id, operator: adminName, result: status, remark: reason || '', createTime: now } });
  var auth = (await db.collection('entry_applications').doc(id).get()).data;
  if (auth) {
    var msgTitle = status === 'approved' ? '主理人认证已通过' : '主理人认证未通过';
    var msgContent = status === 'approved' ? '恭喜！您的主理人认证已通过，现在可以发布活动啦！' : '您的主理人认证未通过。原因：' + (reason || '未说明') + '。请修改后重新提交。';
    await db.collection('messages').add({ data: { userId: auth.openid || auth.uid, type: 'system', title: msgTitle, content: msgContent, isRead: false, createTime: now } });
  }
  return { success: true, message: '审核完成' };
}

async function auditLogs(data) {
  var { page = 1, pageSize = 20, type } = data || {};
  var query = db.collection('audit_logs');
  if (type) query = query.where({ type });
  var total = (await query.count()).total;
  var list = (await query.orderBy('createTime', 'desc').skip((page-1)*pageSize).limit(pageSize).get()).data;
  return { success: true, data: { list, total, page, pageSize } };
}

async function dashboard() {
  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var [rnPending, rnToday, orgPending, orgToday, logsToday] = await Promise.all([
    db.collection('realname_auth').where({ status: 'pending' }).count(),
    db.collection('realname_auth').where({ submitTime: _.gte(today) }).count(),
    db.collection('entry_applications').where({ status: 'pending' }).count(),
    db.collection('entry_applications').where({ createTime: _.gte(today) }).count(),
    db.collection('audit_logs').where({ createTime: _.gte(today) }).count()
  ]);
  return { success: true, data: { rnPending: rnPending.total, rnToday: rnToday.total, orgPending: orgPending.total, orgToday: orgToday.total, logsToday: logsToday.total } };
}

// Activity audit
async function activityStats() {
  var coll = db.collection('activities');
  var [pending, approved, rejected, total] = await Promise.all([
    coll.where({ auditStatus: 'pending' }).count(),
    coll.where({ auditStatus: 'approved' }).count(),
    coll.where({ auditStatus: 'rejected' }).count(),
    coll.where({ auditStatus: _.exists(true) }).count()
  ]);
  return { success: true, data: { pending: pending.total, approved: approved.total, rejected: rejected.total, total: total.total } };
}

async function activityList(data) {
  var { page = 1, pageSize = 20, status, keyword } = data || {};
  var query = db.collection('activities');
  var where = {};
  if (status) { where.auditStatus = status; }
  if (keyword) where.title = db.RegExp({ regexp: keyword, options: 'i' });
  if (Object.keys(where).length) query = query.where(where);
  var total = (await query.count()).total;
  var list = (await query.orderBy('createTime', 'desc').skip((page-1)*pageSize).limit(pageSize).get()).data;
  return { success: true, data: { list, total, page, pageSize } };
}

async function activityReview(data, adminName) {
  var { id, status, reason } = data;
  if (!id || !status) return { success: false, message: '参数错误' };
  var now = new Date();
  await db.collection('activities').doc(id).update({
    data: { auditStatus: status, auditReason: reason || '', auditTime: now, auditAdmin: adminName, status: status === 'approved' ? 'active' : 'draft' }
  });
  await db.collection('audit_logs').add({ data: { type: 'activity', targetId: id, operator: adminName, result: status, remark: reason || '', createTime: now } });
  return { success: true, message: '审核完成' };
}

async function activityBan(data, adminName) {
  var { id, banned, reason } = data;
  if (!id) return { success: false, message: '参数错误' };
  var now = new Date();
  await db.collection('activities').doc(id).update({
    data: {
      auditStatus: banned ? 'banned' : 'approved',
      status: banned ? 'banned' : 'active',
      banReason: banned ? (reason || '') : '',
      banTime: banned ? now : null,
      banAdmin: banned ? adminName : '',
      updateTime: now
    }
  });
  await db.collection('audit_logs').add({
    data: {
      type: 'activity',
      targetId: id,
      action: banned ? 'banned' : 'unbanned',
      operator: adminName,
      remark: reason || '',
      createTime: now
    }
  });
  return { success: true, message: banned ? '已禁止该活动展示' : '已恢复该活动展示' };
}
