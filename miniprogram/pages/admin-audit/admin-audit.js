Page({
  data: {
    activeTab: 'realname',
    stats: { pending: 0, approved: 0, rejected: 0, total: 0, today: 0 },
    list: [], total: 0, page: 1,
    filterStatus: '', keyword: '',
    loading: false, showDetail: false, detailData: null,
    reviewAction: '', reviewReason: '', reviewReasons: [], canSubmit: false,
    badges: { rn: 0, org: 0, act: 0 },
    logs: [], logsTotal: 0
  },

  loadBadges: function() {
    var self = this;
    var token = wx.getStorageSync('adminToken');
    Promise.all([
      wx.cloud.callFunction({ name: 'auditManager', data: { action: 'realnameStats', adminToken: token } }),
      wx.cloud.callFunction({ name: 'auditManager', data: { action: 'organizerStats', adminToken: token } }),
      wx.cloud.callFunction({ name: 'auditManager', data: { action: 'activityStats', adminToken: token } })
    ]).then(function(results) {
      self.setData({ badges: {
        rn: (results[0].result && results[0].result.data && results[0].result.data.pending) || 0,
        org: (results[1].result && results[1].result.data && results[1].result.data.pending) || 0,
        act: (results[2].result && results[2].result.data && results[2].result.data.pending) || 0
      }});
    });
  },

  onLoad: function() {
    if (!wx.getStorageSync('adminToken')) { wx.navigateBack(); return; }
    this.loadBadges();
    this.loadData();
  },

  switchTab: function(e) { this.setData({ activeTab: e.currentTarget.dataset.tab, page: 1, list: [] }, this.loadData); },

  loadData: function() {
    var tab = this.data.activeTab;
    if (tab === 'realname') this.loadRealname();
    else if (tab === 'organizer') this.loadOrganizer();
    else if (tab === 'activity') this.loadActivity();
    else this.loadLogs();
  },

  loadActivity: function() {
    var self = this; self.setData({ loading: true });
    wx.cloud.callFunction({ name: 'auditManager', data: { action: 'activityStats', adminToken: wx.getStorageSync('adminToken') } }).then(function(r) {
      if (r.result && r.result.success) self.setData({ stats: r.result.data });
    });
    wx.cloud.callFunction({ name: 'auditManager', data: { action: 'activityList', adminToken: wx.getStorageSync('adminToken'), data: { page: self.data.page, status: self.data.filterStatus, keyword: self.data.keyword } } }).then(function(r) {
      if (r.result && r.result.success) self.setData({ list: r.result.data.list, total: r.result.data.total, loading: false });
      else self.setData({ loading: false });
    });
  },

  loadRealname: function() {
    var self = this; self.setData({ loading: true });
    wx.cloud.callFunction({ name: 'auditManager', data: { action: 'realnameStats', adminToken: wx.getStorageSync('adminToken') } }).then(function(r) {
      if (r.result && r.result.success) self.setData({ stats: r.result.data });
    });
    wx.cloud.callFunction({ name: 'auditManager', data: { action: 'realnameList', adminToken: wx.getStorageSync('adminToken'), data: { page: self.data.page, status: self.data.filterStatus, keyword: self.data.keyword } } }).then(function(r) {
      if (r.result && r.result.success) self.setData({ list: r.result.data.list, total: r.result.data.total, loading: false });
      else self.setData({ loading: false });
    });
  },

  loadOrganizer: function() {
    var self = this; self.setData({ loading: true });
    wx.cloud.callFunction({ name: 'auditManager', data: { action: 'organizerStats', adminToken: wx.getStorageSync('adminToken') } }).then(function(r) {
      if (r.result && r.result.success) self.setData({ stats: r.result.data });
    });
    wx.cloud.callFunction({ name: 'auditManager', data: { action: 'organizerList', adminToken: wx.getStorageSync('adminToken'), data: { page: self.data.page, status: self.data.filterStatus, keyword: self.data.keyword } } }).then(function(r) {
      if (r.result && r.result.success) self.setData({ list: r.result.data.list, total: r.result.data.total, loading: false });
      else self.setData({ loading: false });
    });
  },

  loadLogs: function() {
    var self = this; self.setData({ loading: true });
    wx.cloud.callFunction({ name: 'auditManager', data: { action: 'auditLogs', adminToken: wx.getStorageSync('adminToken'), data: { page: self.data.page } } }).then(function(r) {
      if (r.result && r.result.success) self.setData({ logs: r.result.data.list, logsTotal: r.result.data.total, loading: false });
      else self.setData({ loading: false });
    });
  },

  onFilter: function(e) { this.setData({ filterStatus: e.currentTarget.dataset.status, page: 1 }, this.loadData); },
  onSearch: function(e) { this.setData({ keyword: e.detail.value }); },
  doSearch: function() { this.setData({ page: 1 }, this.loadData); },

  onViewDetail: function(e) {
    var self = this; var id = e.currentTarget.dataset.id; var tab = self.data.activeTab;
    console.log('onViewDetail id:', id, 'tab:', tab);
    if (tab === 'activity') {
      // Activity review: direct approve/reject
      wx.showActionSheet({ itemList: ['通过', '驳回'], success: function(r) {
        var status = r.tapIndex === 0 ? 'approved' : 'rejected';
        if (status === 'rejected') {
          wx.showModal({ title: '驳回原因', editable: true, placeholderText: '请输入驳回原因', success: function(m) {
            if (m.confirm) self.doReview(tab, id, status, m.content);
          }});
        } else {
          wx.showModal({ title: '确认', content: '确认通过该活动审核？', success: function(m) { if (m.confirm) self.doReview(tab, id, status, ''); } });
        }
      }});
      return;
    }
    var action = tab === 'realname' ? 'realnameDetail' : 'organizerDetail';
    wx.cloud.callFunction({ name: 'auditManager', data: { action: action, adminToken: wx.getStorageSync('adminToken'), data: { id: id } } }).then(function(r) {
      if (r.result && r.result.success) {
        var reasons = tab === 'realname'
          ? ['身份证模糊','身份证过期','姓名不一致','人脸不匹配','资料涉嫌伪造','其它']
          : ['能力证明不足','图片不清晰','涉嫌盗图','资料不完整','银行卡异常','信息不一致','其它'];
        self.setData({ showDetail: true, detailData: r.result.data, reviewReasons: reasons, reviewAction: '', reviewReason: '' });
      }
    });
  },

  doReview: function(tab, id, status, reason) {
    var self = this;
    var action = tab === 'realname' ? 'realnameReview' : tab === 'organizer' ? 'organizerReview' : 'activityReview';
    wx.cloud.callFunction({ name: 'auditManager', data: { action: action, adminToken: wx.getStorageSync('adminToken'), data: { id: id, status: status, reason: reason } } }).then(function(res) {
      if (res.result && res.result.success) { wx.showToast({ title: '审核完成', icon: 'success' }); self.loadData(); }
      else { wx.showToast({ title: res.result.message, icon: 'none' }); }
    });
  },

  closeDetail: function() { this.setData({ showDetail: false, reviewAction: '', reviewReason: '', canSubmit: false }); },
  stopBubble: function() {},
  updateCanSubmit: function() {
    var a = this.data.reviewAction;
    var ok = false;
    if (a === 'approved') ok = true;
    else if (a === 'rejected') ok = this.data.reviewReason && this.data.reviewReason.length >= 2;
    this.setData({ canSubmit: ok });
  },
  selectAction: function(e) {
    this.setData({ reviewAction: e.currentTarget.dataset.action, reviewReason: '' }, this.updateCanSubmit);
  },
  selectReason: function(e) {
    this.setData({ reviewReason: e.currentTarget.dataset.reason }, this.updateCanSubmit);
  },
  onReasonInput: function(e) {
    this.setData({ reviewReason: e.detail.value }, this.updateCanSubmit);
  },

  submitReview: function() {
    var self = this;
    if (!self.data.canSubmit) {
      wx.showToast({ title: '请选择审核结果并填写原因', icon: 'none' }); return;
    }

    // Capture values before async modal
    var reviewAction = self.data.reviewAction;
    var reviewReason = self.data.reviewReason || '';
    var detailId = self.data.detailData._id;
    var tab = self.data.activeTab;

    var msg = reviewAction === 'approved'
      ? '确定审核通过吗？审核完成后不可撤销。'
      : '确定驳回该申请吗？';
    wx.showModal({ title: '确认审核', content: msg, success: function(r) {
      if (!r.confirm) return;
      var action = tab === 'realname' ? 'realnameReview' : 'organizerReview';
      wx.showLoading({ title: '提交中' });
      var auditData = { id: detailId, status: reviewAction, reason: reviewReason };
      console.log('提交审核:', auditData);
      wx.cloud.callFunction({ name: 'auditManager', data: { action: action, adminToken: wx.getStorageSync('adminToken'), data: auditData } }).then(function(res) {
        wx.hideLoading();
        if (res.result && res.result.success) {
          wx.showToast({ title: '审核完成', icon: 'success' });
          self.setData({ showDetail: false, reviewAction: '', reviewReason: '', canSubmit: false });
          self.loadData();
        } else { wx.showToast({ title: res.result.message || '操作失败', icon: 'none' }); }
      }).catch(function() { wx.hideLoading(); wx.showToast({ title: '操作失败', icon: 'none' }); });
    }});
  },

  banActivity: function() {
    var self = this;
    var detailId = self.data.detailData._id;
    var isBanned = self.data.detailData.auditStatus === 'banned';
    var action = isBanned ? '取消禁止' : '禁止展示';
    var msg = isBanned ? '确定恢复该活动的首页展示吗？' : '确定禁止该活动在首页展示吗？';
    wx.showModal({ title: action + '活动', content: msg, success: function(r) {
      if (!r.confirm) return;
      wx.showLoading({ title: '处理中' });
      wx.cloud.callFunction({
        name: 'auditManager',
        data: {
          action: 'activityBan',
          adminToken: wx.getStorageSync('adminToken'),
          data: { id: detailId, banned: !isBanned, reason: '管理员操作' }
        }
      }).then(function(res) {
        wx.hideLoading();
        if (res.result && res.result.success) {
          wx.showToast({ title: res.result.message, icon: 'success' });
          self.setData({ showDetail: false, reviewAction: '', reviewReason: '', canSubmit: false });
          self.loadData();
        } else { wx.showToast({ title: res.result.message || '操作失败', icon: 'none' }); }
      }).catch(function() { wx.hideLoading(); wx.showToast({ title: '操作失败', icon: 'none' }); });
    }});
  },

  previewImage: function(e) { wx.previewImage({ urls: [e.currentTarget.dataset.url], current: e.currentTarget.dataset.url }); }
});
