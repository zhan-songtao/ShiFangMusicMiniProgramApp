Page({
  data: {
    stats: { total: 0, published: 0, pending: 0, ended: 0 },
    activeTab: 'all',
    tabs: [
      { key: 'all', label: '全部' },
      { key: 'pending', label: '审核中' },
      { key: 'published', label: '已发布' },
      { key: 'ended', label: '已结束' },
      { key: 'draft', label: '草稿' }
    ],
    activities: [],
    filteredList: [],
    loading: true,
    showFloat: true
  },

  onLoad: function() { this.loadActivities(); },

  onShow: function() {
    if (!this.data.loading) this.loadActivities();
  },

  onPullDownRefresh: function() {
    this.loadActivities().then(function() {
      wx.stopPullDownRefresh();
      wx.showToast({ title: '已更新最新活动', icon: 'success', duration: 1500 });
    });
  },

  async loadActivities() {
    var self = this; self.setData({ loading: true });
    try {
      var openid = wx.getStorageSync('openid') || '';
      var res = await wx.cloud.callFunction({ name: 'activityManager', data: { action: 'list', data: { page: 1, pageSize: 50, creatorOpenid: openid } } });
      if (res.result && res.result.success) {
        var list = (res.result.data.list || []).map(function(a) {
          return {
            id: a._id, title: a.title, image: a.image,
            date: self.formatDate(a.date),
            timeRange: self.formatTime(a.time, a.endTime),
            location: a.location, enrolledCount: a.enrolledCount || 0,
            status: a.status, auditStatus: a.auditStatus || 'approved',
            type: a.type, description: a.description,
            rawDate: a.date
          };
        });
        // Sort: upcoming first, ended last
        list.sort(function(a, b) {
          var da = self.parseDate(a.rawDate);
          var db = self.parseDate(b.rawDate);
          if (!da && !db) return 0;
          if (!da) return 1;
          if (!db) return -1;
          return da - db;
        });
        var counts = { total: list.length, published: 0, pending: 0, ended: 0, draft: 0 };
        list.forEach(function(a) {
          if (a.auditStatus === 'pending') counts.pending++;
          else if (a.status === 'active') counts.published++;
          else if (a.status === 'closed' || a.status === 'ended') counts.ended++;
          else if (a.status === 'draft') counts.draft++;
        });
        self.setData({ activities: list, stats: counts, loading: false });
        self.filterList();
      } else { self.setData({ loading: false }); }
    } catch (e) { self.setData({ loading: false }); }
  },

  switchTab: function(e) {
    this.setData({ activeTab: e.currentTarget.dataset.key }, this.filterList);
  },

  filterList: function() {
    var tab = this.data.activeTab;
    var list = this.data.activities;
    if (tab === 'pending') list = list.filter(function(a) { return a.auditStatus === 'pending'; });
    else if (tab === 'published') list = list.filter(function(a) { return a.status === 'active' && a.auditStatus !== 'pending'; });
    else if (tab === 'ended') list = list.filter(function(a) { return a.status === 'closed' || a.status === 'ended'; });
    else if (tab === 'draft') list = list.filter(function(a) { return a.status === 'draft'; });
    this.setData({ filteredList: list });
  },

  goDetail: function(e) {
    wx.navigateTo({ url: '/pages/activity-detail/activity-detail?id=' + e.currentTarget.dataset.id });
  },

  goPublish: function() {
    wx.navigateTo({ url: '/pages/publish-activity/publish-activity' });
  },

  cancelActivity: function(e) {
    var self = this; var id = e.currentTarget.dataset.id;
    wx.showModal({ title: '取消活动', content: '确定要取消该活动吗？取消后将不会在首页展示。', success: function(r) {
      if (!r.confirm) return;
      wx.cloud.callFunction({ name: 'activityManager', data: { action: 'cancel', data: { id: id, reason: '主理人主动取消' } } }).then(function(res) {
        if (res.result && res.result.success) { wx.showToast({ title: '已取消', icon: 'success' }); self.loadActivities(); }
        else { wx.showToast({ title: res.result.message || '取消失败', icon: 'none' }); }
      }).catch(function() { wx.showToast({ title: '取消失败', icon: 'none' }); });
    }});
  },

  deleteActivity: function(e) {
    var self = this; var id = e.currentTarget.dataset.id;
    wx.showModal({ title: '删除活动', content: '确定删除该活动吗？此操作不可撤销。', success: function(r) {
      if (!r.confirm) return;
      wx.cloud.callFunction({ name: 'activityManager', data: { action: 'delete', data: { id: id } } }).then(function(res) {
        if (res.result && res.result.success) { wx.showToast({ title: '已删除', icon: 'success' }); self.loadActivities(); }
        else { wx.showToast({ title: '删除失败', icon: 'none' }); }
      });
    }});
  },

  onScroll: function(e) {
    // Hide float button while scrolling
    var show = e.detail.scrollTop < 100;
    if (show !== this.data.showFloat) this.setData({ showFloat: show });
  },

  goBack: function() { wx.navigateBack(); },

  // Parse any date format into a Date object
  parseDate: function(val) {
    if (!val) return null;
    if (typeof val === 'object') {
      if (val._seconds) return new Date(val._seconds * 1000);
      if (val.getTime) return val;
    }
    if (typeof val === 'string') {
      // ISO format: 2026-07-11T00:00:00.000Z
      var d = new Date(val);
      if (!isNaN(d.getTime())) return d;
      // Plain date: 2026-07-11
      var parts = val.split('-');
      if (parts.length === 3) return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    }
    return null;
  },

  // Format date for list display: 2026.07.11（周六）
  formatDate: function(val) {
    var d = this.parseDate(val);
    if (!d) return val || '';
    var weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    var wd = weekdays[d.getDay()];
    return y + '.' + m + '.' + day + '（' + wd + '）';
  },

  // Format time range for display: 19:00 - 21:00
  formatTime: function(time, endTime) {
    var t = time || '';
    var et = endTime || '';
    if (t && et) return t + ' - ' + et;
    if (t) return t;
    return '';
  }
});
