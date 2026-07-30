Page({
  data: {
    profile: null,
    stats: { activities: 0, pending: 0, enrolled: 0, favorites: 0 },
    recentActivities: [],
    loading: true
  },

  onLoad: function() {
    this.loadData();
  },

  onShow: function() {
    if (!this.data.loading) this.loadStats();
  },

  async loadData() {
    var self = this;
    self.setData({ loading: true });
    try {
      var [statusRes, actRes] = await Promise.all([
        wx.cloud.callFunction({ name: 'entryManager', data: { action: 'status' } }),
        wx.cloud.callFunction({ name: 'activityManager', data: { action: 'list', data: { page: 1, pageSize: 5, creatorOpenid: wx.getStorageSync('openid') || '' } } })
      ]);
      if (statusRes.result && statusRes.result.success && statusRes.result.data) {
        self.setData({ profile: statusRes.result.data });
      }
      if (actRes.result && actRes.result.success) {
        var myOpenid = wx.getStorageSync('openid') || '';
        var list = (actRes.result.data.list || []).slice(0, 5).map(function(a) {
          return {
            id: a._id, title: a.title, image: a.image,
            dateFormatted: self.formatDate(a.date),
            timeRange: self.formatTimeRange(a.time, a.endTime),
            location: a.location, enrolledCount: a.enrolledCount || 0,
            status: a.status, auditStatus: a.auditStatus,
            organizer: a.organizer || '拾方音乐',
            isOwn: a.creatorOpenid === myOpenid
          };
        });
        self.setData({ recentActivities: list, loading: false });
      } else {
        self.setData({ loading: false });
      }
      self.loadStats();
    } catch (e) {
      self.setData({ loading: false });
    }
  },

  async loadStats() {
    try {
      var res = await wx.cloud.callFunction({ name: 'activityManager', data: { action: 'list', data: { page: 1, pageSize: 1, creatorOpenid: wx.getStorageSync('openid') || '' } } });
      if (res.result && res.result.success) {
        this.setData({ 'stats.activities': res.result.data.total || 0 });
      }
    } catch (e) {}
  },

  goDetail: function(e) { wx.navigateTo({ url: '/pages/activity-detail/activity-detail?id=' + e.currentTarget.dataset.id }); },
  goPublish: function() { wx.navigateTo({ url: '/pages/publish-activity/publish-activity' }); },
  goActivities: function() { wx.navigateTo({ url: '/pages/my-activities/my-activities' }); },
  goDrafts: function() { wx.navigateTo({ url: '/pages/draft-box/draft-box' }); },
  goProfile: function() { wx.navigateTo({ url: '/pages/edit-profile/edit-profile' }); },
  goMessages: function() { wx.switchTab({ url: '/pages/messages/messages' }); },
  goEntryStatus: function() { wx.navigateTo({ url: '/pages/entry-status/entry-status' }); },
  goEntryHistory: function() { wx.navigateTo({ url: '/pages/entry-history/entry-history' }); },
  goBack: function() { wx.navigateBack(); },

  formatDate: function(val) {
    if (!val) return '';
    var d;
    if (typeof val === 'object' && val._seconds) d = new Date(val._seconds * 1000);
    else if (typeof val === 'string') d = new Date(val);
    else d = val;
    if (!d || isNaN(d.getTime())) {
      var parts = (val || '').split('T')[0].split('-');
      if (parts.length === 3) d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    }
    if (!d || isNaN(d.getTime())) return val || '';
    var wd = ['周日','周一','周二','周三','周四','周五','周六'];
    return d.getFullYear() + '.' + String(d.getMonth()+1).padStart(2,'0') + '.' + String(d.getDate()).padStart(2,'0') + '（' + wd[d.getDay()] + '）';
  },

  formatTimeRange: function(t, et) {
    if (t && et) return t + ' - ' + et;
    if (t) return t;
    return '';
  }
});
