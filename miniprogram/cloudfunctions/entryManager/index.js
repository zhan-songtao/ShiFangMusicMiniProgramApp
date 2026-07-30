const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { action, data } = event;

  try {
    switch (action) {
      case 'apply':
        return await submitApplication(openid, data);
      case 'status':
        return await getStatus(openid);
      case 'list':
        return await listApplications(event.adminToken);
      case 'review':
        return await reviewApplication(event.adminToken, data);
      case 'withdraw':
        return await withdrawApplication(openid, data);
      case 'myHistory':
        return await getMyHistory(openid);
      case 'banOrganizer':
        return await banOrganizer(event.adminToken, data);
      default:
        return { success: false, message: '未知操作' };
    }
  } catch (e) {
    return { success: false, message: e.message };
  }
};

async function submitApplication(openid, data) {
  const coll = db.collection('entry_applications');
  // 仅阻止 pending/approved 状态重复提交
  var existing = await coll.where({ openid, status: db.command.in(['pending', 'approved']) }).get();
  if (existing.data.length > 0) {
    return { success: false, message: '已有进行中的申请' };
  }

  // 查找是否有被驳回的记录，有则更新，无则新建
  var rejected = await coll.where({ openid, status: 'rejected' }).orderBy('createTime', 'desc').limit(1).get();
  var now = new Date();
  var appData = {
    openid,
    type: data.type || 'host',
    name: data.name,
    avatar: data.avatar || '',
    intro: data.intro || '',
    bankName: data.bankName || '',
    bankAccount: data.bankAccount || '',
    bankHolder: data.bankHolder || '',
    proofImages: data.proofImages || [],
    status: 'pending',
    reviewNote: '',
    updateTime: now
  };

  if (rejected.data.length > 0) {
    await coll.doc(rejected.data[0]._id).update({ data: appData });
  } else {
    appData.createTime = now;
    await coll.add({ data: appData });
  }

  return { success: true, message: '申请已提交' };
}

async function getStatus(openid) {
  const coll = db.collection('entry_applications');
  const res = await coll.where({ openid }).orderBy('createTime', 'desc').limit(1).get();
  if (res.data.length === 0) {
    return { success: true, data: null };
  }
  return { success: true, data: res.data[0] };
}

async function listApplications(adminToken) {
  if (!adminToken) return { success: false, message: '无权限' };
  var res = await db.collection('entry_applications').orderBy('createTime', 'desc').limit(50).get();
  return { success: true, data: res.data };
}

async function reviewApplication(adminToken, data) {
  if (!adminToken) return { success: false, message: '无权限' };
  var coll = db.collection('entry_applications');
  await coll.doc(data.id).update({
    data: { status: data.status, reviewNote: data.note || '', updateTime: new Date() }
  });
  return { success: true, message: '审核完成' };
}

async function withdrawApplication(openid, data) {
  var coll = db.collection('entry_applications');
  var doc = await coll.doc(data.id).get();
  if (!doc.data || doc.data.openid !== openid) return { success: false, message: '无权操作' };
  if (doc.data.status !== 'pending') return { success: false, message: '当前状态不可撤回' };
  await coll.doc(data.id).update({ data: { status: 'withdrawn', updateTime: new Date() } });
  return { success: true, message: '已撤回' };
}

async function getMyHistory(openid) {
  // Fetch entry applications
  var entryRes = await db.collection('entry_applications')
    .where({ openid: openid })
    .orderBy('createTime', 'desc')
    .limit(50)
    .get();

  // Fetch realname auth records
  var realnameRes = await db.collection('realname_auth')
    .where({ uid: openid })
    .orderBy('createTime', 'desc')
    .limit(50)
    .get();

  var history = [];

  (entryRes.data || []).forEach(function(item) {
    history.push({
      _id: item._id,
      type: 'organizer',
      typeName: '主理人认证',
      status: item.status || 'pending',
      createTime: item.createTime,
      updateTime: item.updateTime,
      reviewNote: item.reviewNote || '',
      data: item
    });
  });

  (realnameRes.data || []).forEach(function(item) {
    history.push({
      _id: item._id,
      type: 'realname',
      typeName: '实名认证',
      status: item.status || 'pending',
      createTime: item.createTime,
      updateTime: item.updateTime,
      reviewNote: item.reviewNote || '',
      data: item
    });
  });

  // Sort by createTime descending
  history.sort(function(a, b) {
    var ta = a.createTime || '';
    var tb = b.createTime || '';
    if (typeof ta === 'object' && ta._seconds) ta = new Date(ta._seconds * 1000);
    if (typeof tb === 'object' && tb._seconds) tb = new Date(tb._seconds * 1000);
    return new Date(tb).getTime() - new Date(ta).getTime();
  });

  return { success: true, data: history };
}

// Ban or unban an organizer
async function banOrganizer(adminToken, data) {
  if (!adminToken) return { success: false, message: '无权限' };
  var coll = db.collection('entry_applications');
  var app = await coll.doc(data.id).get();
  if (!app.data) return { success: false, message: '申请不存在' };

  await coll.doc(data.id).update({
    data: {
      organizerStatus: data.banned ? 'banned' : 'active',
      banReason: data.reason || '',
      banTime: data.banned ? new Date() : null,
      updateTime: new Date()
    }
  });

  // audit log
  try {
    await db.collection('audit_logs').add({
      data: {
        type: 'organizer',
        targetId: data.id,
        action: data.banned ? 'banned' : 'unbanned',
        operator: 'admin',
        note: data.reason || '',
        createTime: new Date()
      }
    });
  } catch (e) {}

  return { success: true, message: data.banned ? '已禁用主理人权限' : '已恢复主理人权限' };
}
